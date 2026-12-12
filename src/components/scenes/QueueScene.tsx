import { useEffect, useState, type ComponentType } from 'react';

type QueueSceneProps = { items: number[] };

/**
 * Light wrapper that keeps Three.js out of the initial JavaScript.
 * The heavy scene (QueueSceneCanvas: Three.js + the shared scene hook) is downloaded on demand,
 * in the browser only, so the controls and inspector become interactive without waiting for it.
 */
export default function QueueScene({ items }: QueueSceneProps) {
  const [Canvas, setCanvas] = useState<ComponentType<QueueSceneProps> | null>(null);
  const [failed, setFailed] = useState(false);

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

  if (Canvas) return <Canvas items={items} />;
  return (
    <>
      <div className="queue-scene" data-webgl={failed ? 'unavailable' : 'available'} aria-hidden="true" />
      {failed && (
        <div className="webgl-fallback" role="status">
          3D preview unavailable on this device. Use the queue controls and inspector below.
        </div>
      )}
    </>
  );
}