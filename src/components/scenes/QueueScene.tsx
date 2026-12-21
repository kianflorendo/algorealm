import { useEffect, useState, type ComponentType } from 'react';

export type QueueCameraView = 'road' | 'side' | 'overhead' | 'orbit';

type QueueSceneProps = { items: number[] };
type QueueSceneCanvasProps = QueueSceneProps & {
  view: QueueCameraView;
  zoomRequest: { id: number; factor: number };
  onUserOrbit: () => void;
  onWebGLStatusChange: (unavailable: boolean) => void;
};

const cameraViews: { id: Exclude<QueueCameraView, 'orbit'>; label: string }[] = [
  { id: 'road', label: 'Road' },
  { id: 'side', label: 'Side' },
  { id: 'overhead', label: 'Top' },
];

/**
 * Light wrapper that keeps Three.js out of the initial JavaScript.
 * The heavy scene (QueueSceneCanvas: Three.js + the shared scene hook) is downloaded on demand,
 * in the browser only, so the controls and inspector become interactive without waiting for it.
 */
export default function QueueScene({ items }: QueueSceneProps) {
  const [Canvas, setCanvas] = useState<ComponentType<QueueSceneCanvasProps> | null>(null);
  const [failed, setFailed] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [view, setView] = useState<QueueCameraView>('road');
  const [zoomRequest, setZoomRequest] = useState({ id: 0, factor: 1 });

  function requestZoom(factor: number) {
    setZoomRequest((request) => ({ id: request.id + 1, factor }));
  }

  useEffect(() => {
    let active = true;
    import('./QueueSceneCanvas')
      .then((module) => {
        if (active) setCanvas(() => module.default);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const canvas = Canvas ? (
    <Canvas
      items={items}
      view={view}
      zoomRequest={zoomRequest}
      onUserOrbit={() => setView('orbit')}
      onWebGLStatusChange={setWebglUnavailable}
    />
  ) : (
    <div className="queue-scene" data-webgl={failed ? 'unavailable' : 'available'} aria-hidden="true" />
  );

  return (
    <>
      {canvas}
      {Canvas && !failed && !webglUnavailable && (
        <>
          <div className="queue-view-controls" role="group" aria-label="3D road camera and zoom controls">
            {cameraViews.map((cameraView) => (
              <button
                aria-pressed={view === cameraView.id}
                className="queue-view-button"
                key={cameraView.id}
                onClick={() => setView(cameraView.id)}
                type="button"
              >
                {cameraView.label}
              </button>
            ))}
            <span className="queue-view-divider" aria-hidden="true" />
            <button className="queue-view-button queue-view-zoom" onClick={() => requestZoom(1.25)} aria-label="Zoom out" type="button">−</button>
            <button className="queue-view-button queue-view-zoom" onClick={() => requestZoom(0.8)} aria-label="Zoom in" type="button">+</button>
          </div>
          <span className="queue-view-hint" aria-hidden="true">Drag to orbit · wheel/pinch to zoom</span>
        </>
      )}
      {failed && (
        <div className="webgl-fallback" role="status">
          3D preview unavailable on this device. Use the queue controls and inspector to keep playing.
        </div>
      )}
    </>
  );
}
