
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  useThreeScene,
  type SceneContext,
  type SceneController,
} from './useThreeScene';

type QueueSceneProps = {
  items: number[];
};

type QueueSceneController = SceneController & {
  setItems: (items: number[]) => void;
};

const colors = [
  0x30c0b7,
  0xee227d,
  0xfd8083,
  0x498099,
  0x852467,
  0xf0a84b,
  0x748fe8,
  0xa16de0,
  0x70c38e,
  0xd66dba,
];

// Ten jeepneys fit in one horizontal lane.
const MAX_VISUAL_ITEMS = 10;
const JEEPNEY_SCALE = 1.35;
const JEEPNEY_STEP = 2.25;
const FRONT_X = -10.125;
const LANE_LENGTH = 25;

const sceneOptions = {
  background: '#210c30',
  fov: 38,
  cameraPosition: [0, 11, 17],
  lookAt: [0, 0, 0],
  maxPixelRatio: 1.5,
} as const;

function buildQueueScene({
  scene,
  camera,
  requestRender,
}: SceneContext): QueueSceneController {
  // Lighting
  scene.add(
    new THREE.HemisphereLight(
      0xfd8083,
      0x3b0855,
      2.1,
    ),
  );

  const light = new THREE.DirectionalLight(
    0xffffff,
    3.2,
  );

  light.position.set(-6, 12, 8);
  scene.add(light);

  // Ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(31, 14),
    new THREE.MeshStandardMaterial({
      color: 0x2a1238,
      roughness: 0.82,
    }),
  );

  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.04;
  scene.add(ground);

  // Long queue platform
  const lane = new THREE.Mesh(
    new THREE.BoxGeometry(
      LANE_LENGTH,
      0.07,
      3.4,
    ),
    new THREE.MeshStandardMaterial({
      color: 0x321342,
      metalness: 0.28,
      roughness: 0.55,
    }),
  );

  lane.position.y = 0.02;
  scene.add(lane);

  // Neon platform borders
  const borderGeometry = new THREE.BoxGeometry(
    LANE_LENGTH,
    0.045,
    0.045,
  );

  const borderMaterial = new THREE.MeshBasicMaterial({
    color: 0x30c0b7,
  });

  for (const z of [-1.71, 1.71]) {
    const border = new THREE.Mesh(
      borderGeometry,
      borderMaterial,
    );

    border.position.set(0, 0.08, z);
    scene.add(border);
  }

  // Shared geometry: recognizable low-poly jeepney
  const geometries = {
    body: new THREE.BoxGeometry(1.45, 0.3, 0.68),
    cabin: new THREE.BoxGeometry(1.08, 0.31, 0.65),
    hood: new THREE.BoxGeometry(0.38, 0.18, 0.64),
    roof: new THREE.BoxGeometry(1.2, 0.07, 0.79),
    window: new THREE.BoxGeometry(0.22, 0.18, 0.012),
    windshield: new THREE.BoxGeometry(0.012, 0.2, 0.51),
    wheel: new THREE.CylinderGeometry(0.11, 0.11, 0.085, 12),
    hub: new THREE.CylinderGeometry(0.05, 0.05, 0.09, 10),
    bumper: new THREE.BoxGeometry(0.06, 0.075, 0.72),
    grille: new THREE.BoxGeometry(0.018, 0.13, 0.34),
    headlight: new THREE.BoxGeometry(0.025, 0.075, 0.09),
    stripe: new THREE.BoxGeometry(1.25, 0.045, 0.014),
    roofTrim: new THREE.BoxGeometry(1.17, 0.025, 0.025),
  };

  // Shared materials
  const materials = {
    wheel: new THREE.MeshStandardMaterial({
      color: 0x180922,
      roughness: 0.85,
    }),
    hub: new THREE.MeshStandardMaterial({
      color: 0xb8b4c7,
      metalness: 0.45,
      roughness: 0.45,
    }),
    window: new THREE.MeshStandardMaterial({
      color: 0x83c9db,
      roughness: 0.25,
      metalness: 0.12,
    }),
    roof: new THREE.MeshStandardMaterial({
      color: 0xf2e8f5,
      roughness: 0.55,
    }),
    bumper: new THREE.MeshStandardMaterial({
      color: 0x292335,
      roughness: 0.6,
    }),
    grille: new THREE.MeshStandardMaterial({
      color: 0x1b1926,
      roughness: 0.65,
    }),
    headlight: new THREE.MeshStandardMaterial({
      color: 0xffe9a8,
      emissive: 0xffd77a,
      emissiveIntensity: 0.25,
    }),
    stripe: new THREE.MeshStandardMaterial({
      color: 0xf5d47d,
      roughness: 0.5,
    }),
    trim: new THREE.MeshStandardMaterial({
      color: 0x30c0b7,
      roughness: 0.5,
    }),
  };

  const bodyMaterials = new Map<
    number,
    THREE.MeshStandardMaterial
  >();

  const jeepneysGroup = new THREE.Group();
  scene.add(jeepneysGroup);

  const jeepneys = new Map<number, THREE.Group>();

  function bodyMaterialFor(id: number) {
    const index =
      (((id - 1) % colors.length) + colors.length) %
      colors.length;

    const color = colors[index] ?? 0xffffff;

    let material = bodyMaterials.get(color);

    if (!material) {
      material = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.4,
        metalness: 0.12,
        emissive: color,
        emissiveIntensity: 0.07,
      });

      bodyMaterials.set(color, material);
    }

    return material;
  }

  function createJeepney(id: number): THREE.Group {
    const jeepney = new THREE.Group();
    const bodyMaterial = bodyMaterialFor(id);

    function addPart(
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) {
      const part = new THREE.Mesh(geometry, material);
      part.position.set(x, y, z);
      jeepney.add(part);
      return part;
    }

    // Main long body
    addPart(
      geometries.body,
      bodyMaterial,
      0,
      0.36,
      0,
    );

    // Passenger compartment
    addPart(
      geometries.cabin,
      bodyMaterial,
      0.13,
      0.63,
      0,
    );

    // Short front hood
    addPart(
      geometries.hood,
      bodyMaterial,
      -0.59,
      0.48,
      0,
    );

    // Roof with a slight overhang
    addPart(
      geometries.roof,
      materials.roof,
      0.13,
      0.83,
      0,
    );

    // Three passenger windows on both sides
    for (const z of [-0.332, 0.332]) {
      for (const x of [-0.18, 0.13, 0.44]) {
        addPart(
          geometries.window,
          materials.window,
          x,
          0.66,
          z,
        );
      }
    }

    // Front windshield
    addPart(
      geometries.windshield,
      materials.window,
      -0.417,
      0.66,
      0,
    );

    // Wheels and hubs
    for (const x of [-0.46, 0.49]) {
      for (const z of [-0.38, 0.38]) {
        const wheel = addPart(
          geometries.wheel,
          materials.wheel,
          x,
          0.16,
          z,
        );

        wheel.rotation.x = Math.PI / 2;

        const hub = addPart(
          geometries.hub,
          materials.hub,
          x,
          0.16,
          z < 0 ? -0.425 : 0.425,
        );

        hub.rotation.x = Math.PI / 2;
      }
    }

    // Front and rear bumpers
    for (const x of [-0.755, 0.755]) {
      addPart(
        geometries.bumper,
        materials.bumper,
        x,
        0.29,
        0,
      );
    }

    // Jeepney front grille
    addPart(
      geometries.grille,
      materials.grille,
      -0.773,
      0.46,
      0,
    );

    // Headlights
    for (const z of [-0.23, 0.23]) {
      addPart(
        geometries.headlight,
        materials.headlight,
        -0.78,
        0.48,
        z,
      );
    }

    // Decorative side stripes
    for (const z of [-0.351, 0.351]) {
      addPart(
        geometries.stripe,
        materials.stripe,
        0.02,
        0.42,
        z,
      );
    }

    // Neon roof trim
    for (const z of [-0.385, 0.385]) {
      addPart(
        geometries.roofTrim,
        materials.trim,
        0.13,
        0.87,
        z,
      );
    }

    jeepney.scale.setScalar(JEEPNEY_SCALE);
    return jeepney;
  }

  // Camera adapts to the occupied queue.
  // It also accounts for the viewport aspect ratio.
  function updateCamera(itemCount: number) {
    const count = Math.max(1, Math.min(itemCount, MAX_VISUAL_ITEMS));

    const firstX = FRONT_X;
    const lastX = FRONT_X + (count - 1) * JEEPNEY_STEP;
    const centerX = (firstX + lastX) / 2;

    // Include vehicle width and some breathing room.
    const visibleWidth =
      lastX - firstX + 3.4;

    const aspect = Math.max(camera.aspect, 0.5);
    const verticalFov =
      THREE.MathUtils.degToRad(camera.fov);

    const horizontalFov =
      2 *
      Math.atan(
        Math.tan(verticalFov / 2) * aspect,
      );

    const horizontalDistance =
      visibleWidth /
      (2 * Math.tan(horizontalFov / 2));

    // Minimum distance prevents overly close framing.
    const distance = Math.max(
      8,
      horizontalDistance * 1.25,
    );

    const target = new THREE.Vector3(
      centerX,
      0.35,
      0,
    );

    const direction = new THREE.Vector3(
      0,
      0.5,
      0.866,
    ).normalize();

    camera.position.copy(
      target.clone().addScaledVector(
        direction,
        distance,
      ),
    );

    camera.lookAt(target);
    camera.updateProjectionMatrix();
  }

  let currentCount = 0;
  let lastAspect = camera.aspect;

  return {
    setItems(items) {
      const wanted = new Set(items);

      // Remove vehicles that left the queue.
      for (const [id, jeepney] of jeepneys) {
        if (!wanted.has(id)) {
          jeepneysGroup.remove(jeepney);
          jeepneys.delete(id);
        }
      }

      // Add or reposition active jeepneys.
      items.forEach((id, index) => {
        let jeepney = jeepneys.get(id);

        if (!jeepney) {
          jeepney = createJeepney(id);
          jeepneys.set(id, jeepney);
          jeepneysGroup.add(jeepney);
        }

        jeepney.position.x =
          FRONT_X + index * JEEPNEY_STEP;
      });

      currentCount = items.length;
      updateCamera(currentCount);
      requestRender();
    },

    // Keep framing responsive after host resizes.
    tick() {
      if (Math.abs(camera.aspect - lastAspect) > 0.001) {
        lastAspect = camera.aspect;
        updateCamera(currentCount);
      }

      return false;
    },

    dispose() {
      // Detach the jeepneys before disposing their
      // shared resources. The hook handles the floor,
      // platform, and borders separately.
      jeepneysGroup.clear();
      jeepneys.clear();

      for (const geometry of Object.values(geometries)) {
        geometry.dispose();
      }

      for (const material of Object.values(materials)) {
        material.dispose();
      }

      for (const material of bodyMaterials.values()) {
        material.dispose();
      }

      bodyMaterials.clear();
    },
  };
}

export default function QueueSceneCanvas({
  items,
}: QueueSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  const controllerRef = useThreeScene(
    hostRef,
    buildQueueScene,
    sceneOptions,
  );

  useEffect(() => {
    controllerRef.current?.setItems(items);
  }, [items, controllerRef]);

  return (
    <div
      className="queue-scene"
      ref={hostRef}
      data-webgl="available"
      aria-hidden="true"
    />
  );
}
