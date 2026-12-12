
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

import createPegInteractions from '../games/tower-of-hanoi/scene/createPegInteractions';

import createSceneLighting from '../games/tower-of-hanoi/scene/createSceneLighting';

import createChamberPlatform from '../games/tower-of-hanoi/scene/createChamberPlatform';

import createPegStructures from '../games/tower-of-hanoi/scene/createPegStructures';

import updatePuzzleVisuals from '../games/tower-of-hanoi/scene/updatePuzzleVisuals';
import { easeInOutCubic, MotionTimeline } from './scenes/motion';

import type {
  HanoiState,
  PegId,
} from '../games/tower-of-hanoi/hanoi.ts';

type TowerOfHanoiSceneProps = {
  pegs: HanoiState['pegs'];
  diskCount: number;
  selectedPeg?: PegId | null;
  onPegClick?: (peg: PegId) => void;
};

type SceneController = {
  update: (
    pegs: HanoiState['pegs'],
    selectedPeg: PegId | null,
  ) => void;
};

/**
 * Disposes of the geometries and materials
 * owned by a Three.js object and its children.
 */
function disposeObject(object: THREE.Object3D): void {
  object.traverse((child) => {
    if (
      child instanceof THREE.Mesh ||
      child instanceof THREE.Line
    ) {
      child.geometry.dispose();

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      for (const material of materials) {
        material.dispose();
      }
    }
  });
}

export default function TowerOfHanoiScene({
  pegs,
  diskCount,
  selectedPeg = null,
  onPegClick,
}: TowerOfHanoiSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  const controllerRef = useRef<SceneController | null>(
    null,
  );

  /*
   * Keep current props available to pointer
   * event handlers without recreating WebGL.
   */
  const latestRef = useRef({
    pegs,
    selectedPeg,
    onPegClick,
  });

  latestRef.current = {
    pegs,
    selectedPeg,
    onPegClick,
  };

  const [webglUnavailable, setWebglUnavailable] =
    useState(false);

  useEffect(() => {
    const host = hostRef.current;

    if (!host) {
      return;
    }

    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'low-power',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    setWebglUnavailable(false);

    const canvas = renderer.domElement;

    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'pan-y';
    canvas.style.cursor = 'default';

    host.appendChild(canvas);

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 1.5),
    );

    renderer.outputColorSpace = THREE.SRGBColorSpace;

    /*
     * Create the Three.js scene and camera.
     */
    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      38,
      1,
      0.1,
      100,
    );

    camera.position.set(0, 7.5, 13);
    camera.lookAt(0, 1.1, 0);

    /*
     * Add the existing scene lighting.
     */
    createSceneLighting(scene);

    /*
     * Create the main chamber platform.
     */
    const platform = createChamberPlatform();

    scene.add(platform);

    /*
     * Create all three reactor bases and posts.
     */
    const {
      pegGroups,
      pegBases,
      pegPosts,
    } = createPegStructures(platform, diskCount);

    /*
     * Disk visuals are separate from the fixed
     * platform so they can be updated on moves.
     */
    const diskGroup = new THREE.Group();

    scene.add(diskGroup);

    /*
     * Set up mouse and touch interactions.
     *
     * The callback always accesses the latest
     * game handler from React.
     */
    const cleanupInteractions = createPegInteractions({
      canvas,
      camera,
      diskGroup,
      pegBases,
      pegPosts,
      getOnPegClick: () => latestRef.current.onPegClick,
    });

    let disposed = false;
    let contextLost = false;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motion = new MotionTimeline(prefersReducedMotion);
    const cancelDiskMotion = new Map<number, () => void>();
    let animationFrameId = 0;

    /*
     * Render only when the scene changes.
     */
    function render(): void {
      if (!disposed && !contextLost) {
        renderer.render(scene, camera);
      }
    }

    function scheduleAnimation(): void {
      if (animationFrameId !== 0 || disposed || contextLost) return;
      const animateFrame = (timeMs: number) => {
        animationFrameId = 0;
        const keepAnimating = motion.tick(timeMs);
        render();
        if (keepAnimating) animationFrameId = requestAnimationFrame(animateFrame);
      };
      animationFrameId = requestAnimationFrame(animateFrame);
    }

    /*
     * Keep the camera and renderer responsive.
     */
    function resize(): void {
      if (disposed) {
        return;
      }

      const width = Math.max(host!.clientWidth, 1);
      const height = Math.max(host!.clientHeight, 1);

      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, 1.5),
      );

      camera.aspect = width / height;

      const narrowScreen = width < 600;

      camera.position.set(
        0,
        narrowScreen ? 9 : 7.5,
        narrowScreen ? 19 : 13,
      );

      camera.lookAt(0, 1.1, 0);
      camera.updateProjectionMatrix();

      renderer.setSize(width, height, false);

      render();
    }

    /*
     * Keep the renderer and game logic separate.
     *
     * updatePuzzleVisuals handles:
     * - Removing previous disk meshes
     * - Updating selected reactor outlines
     * - Rebuilding current disk stacks
     */
    const controller: SceneController = {
      update(currentPegs, currentSelectedPeg) {
        if (disposed) {
          return;
        }

        updatePuzzleVisuals({
          pegs: currentPegs,
          selectedPeg: currentSelectedPeg,
          diskGroup,
          pegGroups,
          animateDisk(visual, target) {
            const disk = visual.userData.disk as number;
            cancelDiskMotion.get(disk)?.();
            const start = visual.position.clone();
            const startRotation = visual.rotation.y;
            const cancel = motion.animate(620, (progress) => {
              visual.position.set(
                THREE.MathUtils.lerp(start.x, target.x, progress),
                THREE.MathUtils.lerp(start.y, target.y, progress) + Math.sin(progress * Math.PI) * 1.25,
                THREE.MathUtils.lerp(start.z, target.z, progress),
              );
              visual.rotation.y = startRotation + progress * 0.38;
            }, () => cancelDiskMotion.delete(disk), easeInOutCubic);
            if (!prefersReducedMotion) cancelDiskMotion.set(disk, cancel);
            scheduleAnimation();
          },
        });

        render();
      },
    };

    controllerRef.current = controller;

    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      setWebglUnavailable(true);
    };

    const onContextRestored = () => {
      contextLost = false;
      setWebglUnavailable(false);
      resize();
      controller.update(
        latestRef.current.pegs,
        latestRef.current.selectedPeg,
      );
    };

    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    /*
     * Observe changes to the scene container.
     */
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(resize)
        : null;

    observer?.observe(host);

    window.addEventListener('resize', resize);

    /*
     * Draw the initial puzzle.
     */
    resize();

    /*
     * Release Three.js resources and event
     * listeners when the scene unmounts.
     */
    return () => {
      disposed = true;
      if (animationFrameId !== 0) cancelAnimationFrame(animationFrameId);
      motion.clear();
      cancelDiskMotion.clear();
      controllerRef.current = null;

      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      observer?.disconnect();

      window.removeEventListener('resize', resize);

      cleanupInteractions();

      disposeObject(platform);
      disposeObject(diskGroup);

      scene.clear();

      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [diskCount]);

  /*
   * Update the existing 3D visualization
   * whenever the game state changes.
   */
  useEffect(() => {
    controllerRef.current?.update(pegs, selectedPeg);
  }, [pegs, selectedPeg, diskCount]);

  useEffect(() => {
    const canvas = hostRef.current?.querySelector('canvas');
    if (canvas && !onPegClick) {
      canvas.style.cursor = 'default';
    }
  }, [onPegClick]);

  return (
    <div
      className="hanoi-scene"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 240,
        overflow: 'hidden',
      }}
    >
      <div
        ref={hostRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
        }}
      />

      {webglUnavailable && (
        <div
          role="status"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            padding: 24,
            textAlign: 'center',
            color: '#fff1f4',
            background: '#210c30',
          }}
        >
          <p>
            3D visualization is unavailable on this
            device. You can still move disks using the
            peg controls.
          </p>
        </div>
      )}
    </div>
  );
}
