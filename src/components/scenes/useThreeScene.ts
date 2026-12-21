import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/** Everything a scene needs to build itself. Handed to the scene's setup function. */
export type SceneContext = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  /** Ask for one redraw. Cheap to call many times: calls in the same frame are merged. */
  requestRender: () => void;
  /** True when the visitor's system asks for reduced motion. Skip or shorten animations. */
  prefersReducedMotion: boolean;
};

/** What a scene gives back to the hook (scenes can add their own methods, e.g. setItems). */
export type SceneController = {
  /** Optional per-frame update for animated scenes. Return true to keep animating. */
  tick?: (timeMs: number) => boolean;
  /** Optional hook called whenever the host resizes, before the frame is redrawn. */
  onResize?: (aspect: number) => void;
  /** Free anything the scene created that is not attached to the scene graph. */
  dispose?: () => void;
};

export type SceneOptions = {
  background?: THREE.ColorRepresentation;
  transparentBackground?: boolean;
  fov?: number;
  cameraPosition?: readonly [number, number, number];
  lookAt?: readonly [number, number, number];
  shadows?: boolean;
  maxPixelRatio?: number;
  onWebGLStatusChange?: (unavailable: boolean) => void;
};

/** Disposes the geometries, materials, and canvas textures of every mesh, line, point set, and sprite under root. */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (object instanceof THREE.Sprite) {
      object.material.map?.dispose();
      object.material.dispose();
      return;
    }
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Points)) return;
    object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if ('map' in material && material.map instanceof THREE.Texture) {
        material.map.dispose();
      }
      material.dispose();
    }
  });
}

/**
 * Shared Three.js lifecycle for every AlgoRealm scene.
 *
 * It creates the renderer, camera and scene, keeps them sized to the host element,
 * draws only when something changed (or a scene asks to keep animating), pauses while
 * the host is off-screen, survives a lost WebGL context, and cleans everything up on unmount.
 * If WebGL is not available it sets data-webgl="unavailable" on the host and does nothing else.
 *
 * Usage: call it first in the component, then talk to the scene through the returned ref.
 */
export function useThreeScene<C extends SceneController>(
  hostRef: { readonly current: HTMLDivElement | null },
  setup: (context: SceneContext) => C,
  options: SceneOptions = {},
): { readonly current: C | null } {
  const controllerRef = useRef<C | null>(null);
  const setupRef = useRef(setup);
  const optionsRef = useRef(options);
  setupRef.current = setup;
  optionsRef.current = options;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const {
      background,
      transparentBackground = false,
      fov = 38,
      cameraPosition = [0, 6.2, 10],
      lookAt = [0, 0, 0],
      shadows = false,
      maxPixelRatio = 1.5,
    } = optionsRef.current;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: transparentBackground });
    } catch {
      host.dataset.webgl = 'unavailable';
      optionsRef.current.onWebGLStatusChange?.(true);
      return;
    }
    host.dataset.webgl = 'available';
    optionsRef.current.onWebGLStatusChange?.(false);
    if (transparentBackground) renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
    // Shadows are opt-in per scene; Three.js picks a sensible default shadow type.
    if (shadows) renderer.shadowMap.enabled = true;
    const canvas = renderer.domElement;
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    if (background !== undefined) scene.background = new THREE.Color(background);
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
    camera.position.set(...cameraPosition);
    camera.lookAt(...lookAt);

    let controller: C | null = null;
    let frameId = 0;
    let disposed = false;
    let visible = true;
    let contextLost = false;

    const renderNow = () => {
      if (disposed || contextLost) return;
      renderer.render(scene, camera);
    };

    const frame = (timeMs: number) => {
      frameId = 0;
      if (disposed || !visible || contextLost) return;
      const keepAnimating = controller?.tick?.(timeMs) ?? false;
      renderNow();
      if (keepAnimating) schedule();
    };

    const schedule = () => {
      if (frameId === 0 && !disposed && !contextLost) frameId = requestAnimationFrame(frame);
    };

    const requestRender = () => {
      if (visible && !contextLost) schedule();
    };

    const resize = () => {
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      controller?.onResize?.(camera.aspect);
      // Resizing clears the canvas, so redraw right away to avoid a blank flash.
      // (While off-screen we skip it; the visibility observer redraws when it comes back.)
      if (visible) renderNow();
    };

    const onContextLost = (event: Event) => {
      event.preventDefault(); // lets the browser restore the context later
      contextLost = true;
      if (frameId !== 0) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
      host.dataset.webgl = 'unavailable';
      optionsRef.current.onWebGLStatusChange?.(true);
    };
    const onContextRestored = () => {
      contextLost = false;
      host.dataset.webgl = 'available';
      optionsRef.current.onWebGLStatusChange?.(false);
      requestRender();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);

    const visibilityObserver = new IntersectionObserver((entries) => {
      const latest = entries[entries.length - 1];
      if (!latest) return;
      visible = latest.isIntersecting;
      if (visible) requestRender();
    });
    visibilityObserver.observe(host);

    controller = setupRef.current({
      scene,
      camera,
      renderer,
      requestRender,
      prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    controllerRef.current = controller;
    resize();

    return () => {
      disposed = true;
      if (frameId !== 0) cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      controller?.dispose?.();
      controllerRef.current = null;
      controller = null;
      disposeObject3D(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [hostRef]);

  return controllerRef;
}
