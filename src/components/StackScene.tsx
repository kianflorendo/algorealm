import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  disposeObject3D,
  useThreeScene,
  type SceneContext,
  type SceneController,
} from './scenes/useThreeScene';
import { easeInOutCubic, easeOutCubic, MotionTimeline } from './scenes/motion';

type StackSceneProps = {
  items: number[];
  capacity: number;
};

type StackController = SceneController & {
  setStack: (items: number[], capacity: number) => void;
};

// Distinct colors for crates
const crateColors = [
  0xfd8083, // Coral / Orange (Crate 10 - target)
  0x30c0b7, // Cyan / Teal (Crate 20)
  0xee227d, // Magenta / Pink (Crate 30)
  0x498099, // Slate Blue (Crate 40)
  0xf5a623, // Amber
];

function createCrateLabelSprite(id: number, isTop: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);
    ctx.fillStyle = isTop ? '#fff1f4' : '#f4e6f6';
    ctx.strokeStyle = '#180922';
    ctx.lineWidth = 10;
    ctx.font = '800 72px "DM Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = String(id).padStart(2, '0');
    ctx.strokeText(text, 128, 66);
    ctx.fillText(text, 128, 66);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.1, 0.55, 1);
  return sprite;
}

function buildStackScene({ scene, requestRender, prefersReducedMotion }: SceneContext): StackController {
  scene.add(new THREE.HemisphereLight(0xffa07a, 0x2d0a3d, 2.2));
  const key = new THREE.DirectionalLight(0xffffff, 3.2);
  key.position.set(5, 10, 6);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x30c0b7, 1.5);
  rim.position.set(-5, 5, -3);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 12),
    new THREE.MeshStandardMaterial({ color: 0x180922, roughness: 0.85 }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const siloBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.2, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x32143f, roughness: 0.5, metalness: 0.3 }),
  );
  siloBase.position.set(0, 0.1, 0);
  scene.add(siloBase);

  const structureGroup = new THREE.Group();
  const cratesGroup = new THREE.Group();
  scene.add(structureGroup);
  scene.add(cratesGroup);
  const crateVisuals = new Map<number, THREE.Group>();
  const cancelMotion = new Map<number, () => void>();
  const motion = new MotionTimeline(prefersReducedMotion);
  let hasStackSnapshot = false;

  let builtCapacity = -1;

  function rebuildSiloStructure(capacity: number) {
    disposeObject3D(structureGroup);
    structureGroup.clear();

    const pillarHeight = capacity * 0.95 + 0.6;
    const pillarGeo = new THREE.BoxGeometry(0.12, pillarHeight, 0.12);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x51203d, metalness: 0.6, roughness: 0.3 });

    const cornerOffsets: ReadonlyArray<readonly [number, number]> = [
      [-1.3, -1.3],
      [1.3, -1.3],
      [-1.3, 1.3],
      [1.3, 1.3],
    ];

    for (const [px, pz] of cornerOffsets) {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(px, pillarHeight / 2, pz);
      structureGroup.add(pillar);
    }

    const craneBeam = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 0.2, 0.4),
      new THREE.MeshStandardMaterial({ color: 0xfd8083, roughness: 0.4 }),
    );
    craneBeam.position.set(0, pillarHeight + 0.8, 0);
    structureGroup.add(craneBeam);

    const cable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.8, 8),
      new THREE.MeshBasicMaterial({ color: 0xe0e0e0 }),
    );
    cable.position.set(0, pillarHeight + 0.35, 0);
    structureGroup.add(cable);

    const hook = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.15, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xf5a623 }),
    );
    hook.position.set(0, pillarHeight - 0.08, 0);
    structureGroup.add(hook);

    builtCapacity = capacity;
  }

  return {
    tick(timeMs) {
      return motion.tick(timeMs);
    },

    setStack(items, capacity) {
      if (capacity !== builtCapacity) {
        rebuildSiloStructure(capacity);
      }

      const crateHeight = 0.85;
      const crateWidth = 2.0;
      const crateDepth = 2.0;
      const wanted = new Set(items);

      for (const [id, visual] of crateVisuals) {
        if (wanted.has(id)) continue;
        cancelMotion.get(id)?.();
        cancelMotion.delete(id);
        const from = visual.position.clone();
        const cancel = motion.animate(460, (progress) => {
          visual.position.set(from.x, from.y + progress * 2.6 + Math.sin(progress * Math.PI) * 0.22, from.z);
          visual.rotation.z = progress * 0.12;
        }, () => {
          if (!wanted.has(id)) {
            cratesGroup.remove(visual);
            disposeObject3D(visual);
            crateVisuals.delete(id);
          }
          cancelMotion.delete(id);
        }, easeInOutCubic);
        if (!prefersReducedMotion) cancelMotion.set(id, cancel);
      }

      items.forEach((id, index) => {
        const isTop = index === items.length - 1;
        const yPos = 0.2 + index * crateHeight + (crateHeight - 0.08) / 2;
        let visual = crateVisuals.get(id);
        const isNew = !visual;

        if (!visual) {
          const colorIndex = Math.max(0, Math.floor(Math.abs(id) / 10) - 1) % crateColors.length;
          const color = crateColors[colorIndex] ?? 0xfd8083;
          visual = new THREE.Group();
          const crateMesh = new THREE.Mesh(
            new THREE.BoxGeometry(crateWidth, crateHeight - 0.08, crateDepth),
            new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.2, emissive: color, emissiveIntensity: 0.04 }),
          );
          visual.add(crateMesh);
          const edgeWire = new THREE.Mesh(
            new THREE.BoxGeometry(crateWidth + 0.04, 0.08, crateDepth + 0.04),
            new THREE.MeshBasicMaterial({ color: 0x210c30 }),
          );
          edgeWire.position.y = (crateHeight - 0.08) / 2;
          visual.add(edgeWire);
          const label = createCrateLabelSprite(id, false);
          label.position.set(0, 0, crateDepth / 2 + 0.15);
          visual.add(label);
          visual.userData.edgeWire = edgeWire;
          visual.userData.crateMesh = crateMesh;
          visual.position.set(0, hasStackSnapshot ? yPos + 2.8 : yPos, 0);
          cratesGroup.add(visual);
          crateVisuals.set(id, visual);
        }

        cancelMotion.get(id)?.();
        cancelMotion.delete(id);
        const fromY = visual.position.y;
        const targetY = yPos;
        const fromZ = visual.rotation.z;
        if (isNew && hasStackSnapshot || Math.abs(fromY - targetY) > 0.01) {
          const cancel = motion.animate(isNew ? 560 : 420, (progress) => {
            visual!.position.y = THREE.MathUtils.lerp(fromY, targetY, progress) + Math.sin(progress * Math.PI) * (isNew ? 0.38 : 0.08);
            visual!.rotation.z = fromZ * (1 - progress);
          }, () => cancelMotion.delete(id), isNew ? easeOutCubic : easeInOutCubic);
          if (!prefersReducedMotion) cancelMotion.set(id, cancel);
        } else {
          visual.position.y = targetY;
        }

        const crateMesh = visual.userData.crateMesh as THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
        crateMesh.material.emissiveIntensity = isTop ? 0.2 : 0.04;
        const edgeWire = visual.userData.edgeWire as THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
        edgeWire.material.color.setHex(isTop ? 0xffffff : 0x210c30);
      });

      hasStackSnapshot = true;
      requestRender();
    },
  };
}

export default function StackScene({ items, capacity }: StackSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const controllerRef = useThreeScene(hostRef, buildStackScene, {
    background: '#1f0d2b',
    fov: 38,
    cameraPosition: [0, 4.5, 9.5],
    lookAt: [0, 1.8, 0],
    onWebGLStatusChange: setWebglUnavailable,
  });

  useEffect(() => {
    controllerRef.current?.setStack(items, capacity);
  }, [items, capacity, controllerRef]);

  return (
    <>
      <div
        className="stack-scene"
        ref={hostRef}
        data-webgl={webglUnavailable ? 'unavailable' : 'available'}
        aria-hidden="true"
      />
      {webglUnavailable && (
        <div className="webgl-fallback" role="status">
          3D scene unavailable. Use the accessible crane controls below to operate the stack.
        </div>
      )}
    </>
  );
}
