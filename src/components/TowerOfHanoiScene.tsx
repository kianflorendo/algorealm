
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import createPegInteractions from '../games/tower-of-hanoi/scene/createPegInteractions';

import createSceneLighting from '../games/tower-of-hanoi/scene/createSceneLighting';

import createChamberPlatform from '../games/tower-of-hanoi/scene/createChamberPlatform';

import createPegStructures from '../games/tower-of-hanoi/scene/createPegStructures';
import {
  applyReactorLightingState,
  getReactorLightingState,
  REACTOR_CYAN,
  setElectricArcIntensity,
  updateReactorPlateMotion,
} from '../games/tower-of-hanoi/scene/createPegBase';
import type { DiskTravelEffects } from '../games/tower-of-hanoi/scene/createDisk';

import updatePuzzleVisuals from '../games/tower-of-hanoi/scene/updatePuzzleVisuals';
import { easeInOutCubic, MotionTimeline } from './scenes/motion';

import type {
  HanoiState,
  PegId,
} from '../games/tower-of-hanoi/hanoi.ts';

type TowerOfHanoiSceneProps = {
  pegs: HanoiState['pegs'];
  diskCount: number;
  complete: boolean;
  selectedPeg?: PegId | null;
  onPegClick?: (peg: PegId) => void;
};

type SceneController = {
  update: (
    pegs: HanoiState['pegs'],
    selectedPeg: PegId | null,
    complete: boolean,
  ) => void;
  setView: (view: CameraPresetView) => void;
  zoomBy: (factor: number) => void;
};

type CameraView = 'front' | 'side' | 'overhead' | 'orbit';
type CameraPresetView = Exclude<CameraView, 'orbit'>;

const CAMERA_PRESETS: Record<CameraPresetView, THREE.Vector3> = {
  front: new THREE.Vector3(0, 0.44, 0.9).normalize(),
  side: new THREE.Vector3(0.9, 0.44, 0).normalize(),
  overhead: new THREE.Vector3(0.02, 1, 0.04).normalize(),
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
        for (const value of Object.values(
          material as unknown as Record<string, unknown>,
        )) {
          if (value instanceof THREE.Texture) value.dispose();
        }

        material.dispose();
      }
    }
  });
}

export default function TowerOfHanoiScene({
  pegs,
  diskCount,
  complete,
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
    complete,
    selectedPeg,
    onPegClick,
  });

  latestRef.current = {
    pegs,
    complete,
    selectedPeg,
    onPegClick,
  };

  const [webglUnavailable, setWebglUnavailable] =
    useState(false);
  const [cameraView, setCameraView] = useState<CameraView>('front');
  const [zoomRequest, setZoomRequest] = useState({ id: 0, factor: 1 });
  const mountedCameraViewEffect = useRef(false);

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
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

    const cameraTarget = new THREE.Vector3(0, 1.1, 0);
    const initialDistance =
      host.clientWidth < 600
        ? 20.5
        : host.clientHeight < 480
          ? 8.5
          : host.clientHeight < 620
            ? 10.5
            : 12.5;
    camera.position.copy(cameraTarget).addScaledVector(
      CAMERA_PRESETS.front,
      initialDistance,
    );
    camera.lookAt(cameraTarget);

    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(cameraTarget);
    controls.enableDamping = !prefersReducedMotion;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 0.82;
    controls.minDistance = 7.5;
    controls.maxDistance = 30;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.update();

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
    let sceneVisible = true;
    const motion = new MotionTimeline(prefersReducedMotion);
    const cancelDiskMotion = new Map<number, () => void>();
    const cancelReactorPulse = new Map<PegId, () => void>();
    const reactorGlowColors = new Map<PegId, { core: THREE.Color; outer: THREE.Color }>();
    const travelGlowColor = new THREE.Color(REACTOR_CYAN);
    const reactorWhite = new THREE.Color(0xf2ffff);
    const reactorFlashColor = new THREE.Color(REACTOR_CYAN);
    const reactorOutlineColor = new THREE.Color(REACTOR_CYAN);
    let animationFrameId = 0;
    let cancelCameraMotion: (() => void) | null = null;
    let displayedCharge = pegs.C.length / diskCount;
    let targetChargeLevel = displayedCharge;
    let previousComplete = complete;
    let previousPegs: HanoiState['pegs'] = {
      A: [...pegs.A],
      B: [...pegs.B],
      C: [...pegs.C],
    };
    let cancelEnergySequence: (() => void) | null = null;

    /*
     * Render only when the scene changes.
     */
    function render(): void {
      if (!disposed && !contextLost) {
        renderer.render(scene, camera);
      }
    }

    const onControlsChange = () => {
      if (prefersReducedMotion) render();
    };

    const onControlsStart = () => {
      cancelCameraMotion?.();
      cancelCameraMotion = null;
      setCameraView('orbit');
    };

    controls.addEventListener('change', onControlsChange);
    controls.addEventListener('start', onControlsStart);

    function stopAnimationFrame(): void {
      if (animationFrameId === 0) return;
      cancelAnimationFrame(animationFrameId);
      animationFrameId = 0;
    }

    function scheduleAnimation(): void {
      if (
        animationFrameId !== 0 ||
        disposed ||
        contextLost ||
        !sceneVisible ||
        document.hidden
      ) return;
      const animateFrame = (timeMs: number) => {
        animationFrameId = 0;
        if (disposed || contextLost || !sceneVisible || document.hidden) return;
        const keepAnimating = motion.tick(timeMs);
        controls.update();
        if (!prefersReducedMotion) {
          for (const base of pegBases.values()) {
            updateReactorPlateMotion(base, timeMs);
          }
        }
        render();
        if (keepAnimating || !prefersReducedMotion) {
          animationFrameId = requestAnimationFrame(animateFrame);
        }
      };
      animationFrameId = requestAnimationFrame(animateFrame);
    }

    function getReactorBase(peg: PegId): THREE.Group | undefined {
      return pegGroups.get(peg)?.userData.baseGroup as THREE.Group | undefined;
    }

    function restoreReactorLighting(peg: PegId): void {
      const base = getReactorBase(peg);
      if (!base) return;
      applyReactorLightingState(
        base,
        getReactorLightingState(
          peg,
          latestRef.current.selectedPeg === peg,
          displayedCharge,
        ),
      );
    }

    function applyCoreCharge(chargeLevel: number): void {
      const base = getReactorBase('C');
      if (!base) return;

      applyReactorLightingState(
        base,
        getReactorLightingState(
          'C',
          latestRef.current.selectedPeg === 'C',
          chargeLevel,
        ),
      );

      const outlineRing = base.userData.outlineRing as
        | THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>
        | undefined;
      if (outlineRing) {
        outlineRing.material.color
          .setHex(0x498099)
          .lerp(reactorOutlineColor, chargeLevel);
        outlineRing.material.opacity = 0.65 + chargeLevel * 0.30;
      }
    }

    function restoreReactorRipple(peg: PegId): void {
      const base = getReactorBase(peg);
      if (!base) return;
      const coreGlow = base.userData.coreGlow as
        | THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>
        | undefined;
      const outerGlow = base.userData.outerGlow as
        | THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>
        | undefined;
      const baseColors = reactorGlowColors.get(peg);
      if (baseColors && coreGlow && outerGlow) {
        coreGlow.material.color.copy(baseColors.core);
        outerGlow.material.color.copy(baseColors.outer);
      }
      coreGlow?.scale.setScalar(1);
      outerGlow?.scale.setScalar(1);
    }

    function flashReactor(peg: PegId): void {
      if (prefersReducedMotion || disposed || contextLost) return;
      const base = getReactorBase(peg);
      if (!base) return;

      cancelReactorPulse.get(peg)?.();
      restoreReactorLighting(peg);
      restoreReactorRipple(peg);
      const coreGlow = base.userData.coreGlow as
        | THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>
        | undefined;
      const outerGlow = base.userData.outerGlow as
        | THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>
        | undefined;
      if (coreGlow && outerGlow && !reactorGlowColors.has(peg)) {
        reactorGlowColors.set(peg, {
          core: coreGlow.material.color.clone(),
          outer: outerGlow.material.color.clone(),
        });
      }
      const baseGlowColors = reactorGlowColors.get(peg);
      const cancel = motion.animate(
        300,
        (progress) => {
          const flash = Math.sin(progress * Math.PI);
          const peak = flash ** 4;
          coreGlow?.scale.setScalar(1 + flash * 0.18);
          outerGlow?.scale.setScalar(1 + flash * 0.16);
          if (baseGlowColors && coreGlow && outerGlow) {
            const ringWhiteBlend = flash ** 2;
            reactorFlashColor.copy(baseGlowColors.core).lerp(reactorWhite, ringWhiteBlend);
            coreGlow.material.color.copy(reactorFlashColor);
            reactorFlashColor.copy(baseGlowColors.outer).lerp(reactorWhite, ringWhiteBlend);
            outerGlow.material.color.copy(reactorFlashColor);
          }
          reactorFlashColor.copy(travelGlowColor).lerp(reactorWhite, peak);
          const baseline = getReactorLightingState(
            peg,
            latestRef.current.selectedPeg === peg,
            displayedCharge,
          );
          applyReactorLightingState(base, {
            ...baseline,
            coreEmissiveIntensity: baseline.coreEmissiveIntensity + flash * 2.0,
            coreEmissiveColor: reactorFlashColor.getHex(),
            coreGlowOpacity: Math.min(1, baseline.coreGlowOpacity + flash * 0.62),
            outerGlowOpacity: Math.min(0.8, baseline.outerGlowOpacity + flash * 0.4),
            lightIntensity: baseline.lightIntensity + peak * 5.2,
          });
        },
        () => {
          cancelReactorPulse.delete(peg);
          restoreReactorLighting(peg);
          restoreReactorRipple(peg);
        },
        easeInOutCubic,
      );

      cancelReactorPulse.set(peg, cancel);
      scheduleAnimation();
    }

    function animateEnergyTransfer(
      targetCharge: number,
      completionSurge: boolean,
      showElectricity: boolean,
    ): void {
      const base = getReactorBase('C');
      if (!base) return;

      cancelEnergySequence?.();
      cancelEnergySequence = null;
      setElectricArcIntensity(base, 0);

      const startCharge = displayedCharge;
      const nextCharge = THREE.MathUtils.clamp(targetCharge, 0, 1);
      const duration = completionSurge ? 1050 : 560;

      if (prefersReducedMotion) {
        displayedCharge = nextCharge;
        applyCoreCharge(displayedCharge);
        setElectricArcIntensity(base, 0);
        render();
        return;
      }

      const cancel = motion.animate(
        duration,
        (progress) => {
          const chargeEase = progress < 0.72
            ? easeInOutCubic(progress / 0.72)
            : 1;
          displayedCharge = THREE.MathUtils.lerp(
            startCharge,
            nextCharge,
            chargeEase,
          );
          applyCoreCharge(displayedCharge);

          if (showElectricity) {
            const envelope = Math.sin(progress * Math.PI);
            const phaseIndex = Math.floor((progress * duration) / 48);
            const crackle = phaseIndex % 7 === 0
              ? 0.38
              : 0.76 + Math.abs(Math.sin(phaseIndex * 2.3)) * 0.24;
            const surge = completionSurge ? 1.35 : 0.92;
            const flash = envelope ** (completionSurge ? 0.55 : 1.4);
            const lighting = getReactorLightingState(
              'C',
              latestRef.current.selectedPeg === 'C',
              displayedCharge,
            );
            applyReactorLightingState(base, {
              ...lighting,
              coreEmissiveIntensity: lighting.coreEmissiveIntensity + flash * (completionSurge ? 3.6 : 1.6),
              coreEmissiveColor: flash > 0.72 ? 0xe4ffff : lighting.coreEmissiveColor,
              coreGlowOpacity: Math.min(1, lighting.coreGlowOpacity + flash * 0.45),
              outerGlowOpacity: Math.min(0.9, lighting.outerGlowOpacity + flash * 0.38),
              lightIntensity: lighting.lightIntensity + flash * (completionSurge ? 8 : 4),
            });
            setElectricArcIntensity(
              base,
              envelope * crackle * surge,
              phaseIndex,
            );
          } else {
            setElectricArcIntensity(base, 0);
          }
        },
        () => {
          displayedCharge = nextCharge;
          applyCoreCharge(displayedCharge);
          setElectricArcIntensity(base, 0);
          cancelEnergySequence = null;
        },
        easeInOutCubic,
      );

      cancelEnergySequence = cancel;
      scheduleAnimation();
    }

    function findSingleDiskMove(
      before: HanoiState['pegs'],
      after: HanoiState['pegs'],
    ): { from: PegId; to: PegId } | null {
      const removed = (['A', 'B', 'C'] as const).flatMap((peg) =>
        before[peg]
          .filter((disk) => !after[peg].includes(disk))
          .map(() => peg),
      );
      const added = (['A', 'B', 'C'] as const).flatMap((peg) =>
        after[peg]
          .filter((disk) => !before[peg].includes(disk))
          .map(() => peg),
      );

      return removed.length === 1 && added.length === 1
        ? { from: removed[0], to: added[0] }
        : null;
    }

    function updateDiskTravelGlow(visual: THREE.Group, progress: number): void {
      if (prefersReducedMotion) return;
      const effects = visual.userData.travelEffects as DiskTravelEffects | undefined;
      if (!effects) return;

      const envelope = Math.sin(Math.PI * progress);
      effects.body.emissiveIntensity = effects.bodyBaseEmissiveIntensity + envelope * 0.95;

      for (const rim of effects.rims) {
        rim.material.color.lerpColors(rim.baseColor, travelGlowColor, envelope * 0.42);
        rim.material.opacity = Math.min(1, rim.baseOpacity + envelope * 0.2);
      }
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
      camera.updateProjectionMatrix();

      renderer.setSize(width, height, false);
      controls.update();

      render();
    }

    function setView(view: CameraPresetView): void {
      cancelCameraMotion?.();
      const startOffset = camera.position.clone().sub(controls.target);
      const radius = THREE.MathUtils.clamp(
        startOffset.length(),
        controls.minDistance,
        controls.maxDistance,
      );
      const start = new THREE.Spherical().setFromVector3(startOffset);
      const direction = CAMERA_PRESETS[view];
      const destination = new THREE.Spherical().setFromVector3(
        direction.clone().multiplyScalar(radius),
      );
      destination.phi = THREE.MathUtils.clamp(
        destination.phi,
        controls.minPolarAngle,
        controls.maxPolarAngle,
      );
      const deltaTheta = Math.atan2(
        Math.sin(destination.theta - start.theta),
        Math.cos(destination.theta - start.theta),
      );
      const spherical = new THREE.Spherical();
      const offset = new THREE.Vector3();

      const applyProgress = (progress: number) => {
        spherical.set(
          radius,
          THREE.MathUtils.lerp(start.phi, destination.phi, progress),
          start.theta + deltaTheta * progress,
        );
        offset.setFromSpherical(spherical);
        camera.position.copy(controls.target).add(offset);
        camera.lookAt(controls.target);
        controls.update();
        render();
      };

      if (prefersReducedMotion) {
        applyProgress(1);
        return;
      }

      let cancel = () => {};
      cancel = motion.animate(
        380,
        applyProgress,
        () => {
          if (cancelCameraMotion === cancel) cancelCameraMotion = null;
        },
        easeInOutCubic,
      );
      cancelCameraMotion = cancel;
      scheduleAnimation();
    }

    function zoomBy(factor: number): void {
      cancelCameraMotion?.();
      const startOffset = camera.position.clone().sub(controls.target);
      const direction = startOffset.normalize();
      const startDistance = camera.position.distanceTo(controls.target);
      const destinationDistance = THREE.MathUtils.clamp(
        startDistance * factor,
        controls.minDistance,
        controls.maxDistance,
      );
      if (Math.abs(destinationDistance - startDistance) < 0.01) return;

      const applyProgress = (progress: number) => {
        const distance = THREE.MathUtils.lerp(
          startDistance,
          destinationDistance,
          progress,
        );
        camera.position.copy(controls.target).addScaledVector(direction, distance);
        camera.lookAt(controls.target);
        controls.update();
        render();
      };

      if (prefersReducedMotion) {
        applyProgress(1);
        return;
      }

      let cancel = () => {};
      cancel = motion.animate(
        220,
        applyProgress,
        () => {
          if (cancelCameraMotion === cancel) cancelCameraMotion = null;
        },
        easeInOutCubic,
      );
      cancelCameraMotion = cancel;
      scheduleAnimation();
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
      setView,
      zoomBy,
      update(currentPegs, currentSelectedPeg, currentComplete) {
        if (disposed) {
          return;
        }

        const movedDisk = findSingleDiskMove(previousPegs, currentPegs);
        const nextCharge = currentPegs.C.length / diskCount;
        const chargeChanged = Math.abs(nextCharge - targetChargeLevel) > 0.001;

        updatePuzzleVisuals({
          pegs: currentPegs,
          selectedPeg: currentSelectedPeg,
          chargeLevel: displayedCharge,
          diskGroup,
          pegGroups,
          animateDisk(visual, target, destinationPeg, changedPeg) {
            const disk = visual.userData.disk as number;
            cancelDiskMotion.get(disk)?.();
            const start = visual.position.clone();
            const startRotation = visual.rotation.y;
            const cancel = motion.animate(620, (progress) => {
              updateDiskTravelGlow(visual, progress);
              visual.position.set(
                THREE.MathUtils.lerp(start.x, target.x, progress),
                THREE.MathUtils.lerp(start.y, target.y, progress) + Math.sin(progress * Math.PI) * 1.25,
                THREE.MathUtils.lerp(start.z, target.z, progress),
              );
              visual.rotation.y = startRotation + progress * 0.38;
            }, () => {
              cancelDiskMotion.delete(disk);
              updateDiskTravelGlow(visual, 0);
              if (changedPeg && destinationPeg !== 'C') flashReactor(destinationPeg);
            }, easeInOutCubic);
            if (!prefersReducedMotion) cancelDiskMotion.set(disk, cancel);
            scheduleAnimation();
          },
        });

        previousPegs = {
          A: [...currentPegs.A],
          B: [...currentPegs.B],
          C: [...currentPegs.C],
        };

        if (chargeChanged) {
          targetChargeLevel = nextCharge;
          animateEnergyTransfer(
            nextCharge,
            currentComplete && !previousComplete,
            movedDisk !== null && (movedDisk.from === 'C' || movedDisk.to === 'C'),
          );
        } else if (
          movedDisk &&
          (movedDisk.from === 'C' || movedDisk.to === 'C')
        ) {
          animateEnergyTransfer(nextCharge, currentComplete && !previousComplete, true);
        }

        previousComplete = currentComplete;

        render();
      },
    };

    controllerRef.current = controller;

    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      stopAnimationFrame();
      setWebglUnavailable(true);
    };

    const onContextRestored = () => {
      contextLost = false;
      setWebglUnavailable(false);
      resize();
      controller.update(
        latestRef.current.pegs,
        latestRef.current.selectedPeg,
        latestRef.current.complete,
      );
      scheduleAnimation();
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

    const visibilityObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            const latest = entries[entries.length - 1];
            if (!latest) return;
            sceneVisible = latest.isIntersecting;
            if (sceneVisible) {
              scheduleAnimation();
              render();
            } else {
              stopAnimationFrame();
            }
          })
        : null;

    visibilityObserver?.observe(host);

    const handlePageVisibilityChange = () => {
      if (document.hidden) {
        stopAnimationFrame();
      } else {
        scheduleAnimation();
        render();
      }
    };

    document.addEventListener('visibilitychange', handlePageVisibilityChange);

    window.addEventListener('resize', resize);

    /*
     * Draw the initial puzzle.
     */
    resize();
    scheduleAnimation();

    /*
     * Release Three.js resources and event
     * listeners when the scene unmounts.
     */
    return () => {
      disposed = true;
      stopAnimationFrame();
      motion.clear();
      cancelCameraMotion?.();
      controls.removeEventListener('change', onControlsChange);
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      cancelEnergySequence = null;
      cancelDiskMotion.clear();
      cancelReactorPulse.clear();
      reactorGlowColors.clear();
      controllerRef.current = null;

      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      observer?.disconnect();
      visibilityObserver?.disconnect();
      document.removeEventListener('visibilitychange', handlePageVisibilityChange);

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
    controllerRef.current?.update(pegs, selectedPeg, complete);
  }, [pegs, selectedPeg, complete, diskCount]);

  useEffect(() => {
    if (!mountedCameraViewEffect.current) {
      mountedCameraViewEffect.current = true;
      return;
    }
    if (cameraView !== 'orbit') controllerRef.current?.setView(cameraView);
  }, [cameraView]);

  useEffect(() => {
    if (zoomRequest.id > 0) controllerRef.current?.zoomBy(zoomRequest.factor);
  }, [zoomRequest]);

  function requestZoom(factor: number): void {
    setCameraView('orbit');
    setZoomRequest((request) => ({ id: request.id + 1, factor }));
  }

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

      {!webglUnavailable && (
        <>
          <div className="hanoi-camera-controls" role="group" aria-label="Energy Core camera angles and zoom">
            <button
              type="button"
              className="hanoi-camera-button"
              aria-pressed={cameraView === 'front'}
              onClick={() => setCameraView('front')}
            >
              Front
            </button>
            <button
              type="button"
              className="hanoi-camera-button"
              aria-pressed={cameraView === 'side'}
              onClick={() => setCameraView('side')}
            >
              Side
            </button>
            <button
              type="button"
              className="hanoi-camera-button"
              aria-pressed={cameraView === 'overhead'}
              onClick={() => setCameraView('overhead')}
            >
              Top
            </button>
            <span className="hanoi-camera-divider" aria-hidden="true" />
            <button
              type="button"
              className="hanoi-camera-button hanoi-camera-zoom"
              aria-label="Zoom in"
              onClick={() => requestZoom(0.82)}
            >
              +
            </button>
            <button
              type="button"
              className="hanoi-camera-button hanoi-camera-zoom"
              aria-label="Zoom out"
              onClick={() => requestZoom(1.22)}
            >
              −
            </button>
          </div>
          <span className="hanoi-camera-hint" aria-hidden="true">
            Drag to orbit · wheel or pinch to zoom
          </span>
        </>
      )}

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
