
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { queueAudio } from '../../games/queue/queue-audio';
import {
  useThreeScene,
  type SceneContext,
  type SceneController,
} from './useThreeScene';
import { easeInOutCubic, MotionTimeline } from './motion';
import type { QueueCameraView } from './QueueScene';

type QueueSceneProps = {
  items: number[];
  view: QueueCameraView;
  zoomRequest: { id: number; factor: number };
  onUserOrbit: () => void;
  onWebGLStatusChange: (unavailable: boolean) => void;
};

type QueueSceneController = SceneController & {
  setItems: (items: number[]) => void;
  setView: (view: Exclude<QueueCameraView, 'orbit'>) => void;
  zoomBy: (factor: number) => void;
};

type JeepneyVisual = {
  group: THREE.Group;
  wheelPivots: THREE.Group[];
  routeDistance: number;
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

// Keep the full road and ten numbered stopping stages in view.
const MAX_VISUAL_ITEMS = 10;
const JEEPNEY_SCALE = 1.75;
const JEEPNEY_STEP = 2.8;
const FRONT_X = -((MAX_VISUAL_ITEMS - 1) * JEEPNEY_STEP) / 2;
const STAGE_LENGTH = 2.65;
const ROAD_LENGTH = 52;
const ROAD_DEPTH = 24;
const ROAD_WIDTH = 5.6;
const ROAD_CORNER_RADIUS = 3;
const PORTAL_RING_RADIUS = 2.08;
const PORTAL_RING_TUBE = 0.13;
const PORTAL_CENTER_Y = PORTAL_RING_RADIUS + PORTAL_RING_TUBE + 0.08;
const PORTAL_OFFSET = 2.3;
const PORTAL_OUTER_EXTENT = PORTAL_RING_RADIUS + PORTAL_RING_TUBE;
const ENTRY_X = ROAD_LENGTH / 2;
const ENTRY_Z = ROAD_DEPTH / 2;
const EXIT_X = -ROAD_LENGTH / 2;
const EXIT_Z = -ROAD_DEPTH / 2;
const MAIN_STRAIGHT_START_X = ROAD_LENGTH / 2 - ROAD_CORNER_RADIUS;
const MAIN_STRAIGHT_END_X = -MAIN_STRAIGHT_START_X;
const WHEEL_RADIUS = 0.11 * JEEPNEY_SCALE;

const cameraDirections: Record<Exclude<QueueCameraView, 'orbit'>, THREE.Vector3> = {
  road: new THREE.Vector3(0.28, 0.56, 0.78).normalize(),
  side: new THREE.Vector3(0, 0.34, 0.94).normalize(),
  overhead: new THREE.Vector3(0, 0.94, 0.34).normalize(),
};

const sceneOptions = {
  transparentBackground: true,
  fov: 38,
  cameraPosition: [0, 11, 17],
  lookAt: [0, 0, 0],
  maxPixelRatio: 1.5,
} as const;

function createQueueRoadRoute() {
  const entryStart = new THREE.Vector3(ENTRY_X, 0, ENTRY_Z);
  const entryCornerStart = new THREE.Vector3(ENTRY_X, 0, ROAD_CORNER_RADIUS);
  const entryCornerEnd = new THREE.Vector3(MAIN_STRAIGHT_START_X, 0, 0);
  const mainEnd = new THREE.Vector3(MAIN_STRAIGHT_END_X, 0, 0);
  const exitCornerEnd = new THREE.Vector3(EXIT_X, 0, -ROAD_CORNER_RADIUS);
  const exitEnd = new THREE.Vector3(EXIT_X, 0, EXIT_Z);
  const controlOffset = ROAD_CORNER_RADIUS * 0.55228475;

  const entryLine = new THREE.LineCurve3(entryStart, entryCornerStart);
  const entryCorner = new THREE.CubicBezierCurve3(
    entryCornerStart,
    new THREE.Vector3(ENTRY_X, 0, ROAD_CORNER_RADIUS - controlOffset),
    new THREE.Vector3(MAIN_STRAIGHT_START_X + controlOffset, 0, 0),
    entryCornerEnd,
  );
  const straight = new THREE.LineCurve3(entryCornerEnd, mainEnd);
  const exitCorner = new THREE.CubicBezierCurve3(
    mainEnd,
    new THREE.Vector3(MAIN_STRAIGHT_END_X - controlOffset, 0, 0),
    new THREE.Vector3(EXIT_X, 0, -ROAD_CORNER_RADIUS + controlOffset),
    exitCornerEnd,
  );
  const exitLine = new THREE.LineCurve3(exitCornerEnd, exitEnd);

  const curve = new THREE.CurvePath<THREE.Vector3>();
  curve.add(entryLine);
  curve.add(entryCorner);
  curve.add(straight);
  curve.add(exitCorner);
  curve.add(exitLine);

  const mainStartDistance = entryLine.getLength() + entryCorner.getLength();
  const length = curve.getLength();

  return {
    curve,
    length,
    stageDistance(index: number) {
      const stageX = FRONT_X + index * JEEPNEY_STEP;
      return mainStartDistance + MAIN_STRAIGHT_START_X - stageX;
    },
    atDistance(distance: number) {
      const progress = THREE.MathUtils.clamp(distance / length, 0, 1);
      return {
        point: curve.getPointAt(progress),
        tangent: curve.getTangentAt(progress).normalize(),
      };
    },
  };
}

function createRoadRibbon(
  curve: THREE.Curve<THREE.Vector3>,
  width: number,
  y: number,
  segments: number,
  offset = 0,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let index = 0; index <= segments; index += 1) {
    const progress = index / segments;
    const point = curve.getPointAt(progress);
    const tangent = curve.getTangentAt(progress).normalize();
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x);
    const center = point.addScaledVector(normal, offset);
    const halfWidth = width / 2;
    const left = center.clone().addScaledVector(normal, halfWidth);
    const right = center.clone().addScaledVector(normal, -halfWidth);

    positions.push(left.x, y, left.z, right.x, y, right.z);
    uvs.push(progress, 0, progress, 1);

    if (index < segments) {
      const start = index * 2;
      indices.push(start, start + 2, start + 1, start + 1, start + 2, start + 3);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function buildQueueScene({
  scene,
  camera,
  renderer,
  requestRender,
  prefersReducedMotion,
}: SceneContext, onUserOrbit: () => void): QueueSceneController {
  // The long road needs a farther clipping plane at narrow mobile aspect ratios,
  // where the fit camera backs well beyond the shared scene default of 100 units.
  camera.far = 300;
  camera.updateProjectionMatrix();

  const route = createQueueRoadRoute();
  const portalRotors: { group: THREE.Group; speed: number; phase: number }[] = [];

  function addPortal(x: number, z: number, phaseOffset: number) {
    const portal = new THREE.Group();
    portal.position.set(x, PORTAL_CENTER_Y, z);

    // A soft, translucent aperture sits behind the metal and neon frame.
    const aperture = new THREE.Mesh(
      new THREE.CircleGeometry(PORTAL_RING_RADIUS - 0.18, 48),
      new THREE.MeshBasicMaterial({
        color: 0x4a1764,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    aperture.position.z = -0.12;
    portal.add(aperture);

    const frame = new THREE.Mesh(
      new THREE.TorusGeometry(PORTAL_RING_RADIUS, PORTAL_RING_TUBE, 10, 88),
      new THREE.MeshStandardMaterial({
        color: 0x27203c,
        metalness: 0.58,
        roughness: 0.3,
        emissive: 0x281044,
        emissiveIntensity: 0.42,
      }),
    );
    portal.add(frame);

    const outerGlow = new THREE.Mesh(
      new THREE.TorusGeometry(PORTAL_RING_RADIUS, 0.055, 8, 88),
      new THREE.MeshStandardMaterial({
        color: 0x30c0b7,
        metalness: 0.18,
        roughness: 0.28,
        emissive: 0x30c0b7,
        emissiveIntensity: 1.55,
      }),
    );
    outerGlow.position.z = 0.12;
    portal.add(outerGlow);

    const innerGuide = new THREE.Mesh(
      new THREE.TorusGeometry(1.78, 0.035, 7, 72),
      new THREE.MeshStandardMaterial({
        color: 0xfd8083,
        metalness: 0.16,
        roughness: 0.32,
        emissive: 0xfd526f,
        emissiveIntensity: 1.2,
      }),
    );
    innerGuide.position.z = 0.08;
    portal.add(innerGuide);

    const nodeGeometry = new THREE.SphereGeometry(0.075, 10, 8);
    const nodeMaterials = [
      new THREE.MeshStandardMaterial({
        color: 0x7df8ee,
        emissive: 0x30c0b7,
        emissiveIntensity: 2,
        roughness: 0.24,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xffb2c2,
        emissive: 0xfd526f,
        emissiveIntensity: 1.8,
        roughness: 0.26,
      }),
    ];

    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2;
      const node = new THREE.Mesh(nodeGeometry, nodeMaterials[index % nodeMaterials.length]);
      node.position.set(
        Math.cos(angle) * (PORTAL_RING_RADIUS - 0.09),
        Math.sin(angle) * (PORTAL_RING_RADIUS - 0.09),
        0.17,
      );
      portal.add(node);
    }

    const orbitSpecs = [
      { radius: 1.48, tube: 0.065, arc: Math.PI * 0.72, color: 0x30c0b7, speed: 0.62 },
      { radius: 1.13, tube: 0.045, arc: Math.PI * 0.56, color: 0xfd8083, speed: -0.86 },
      { radius: 0.78, tube: 0.032, arc: Math.PI * 0.84, color: 0xa56bea, speed: 1.08 },
    ];

    orbitSpecs.forEach((spec, index) => {
      const orbit = new THREE.Group();
      const phase = phaseOffset + index * 1.67;
      orbit.rotation.z = phase;

      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(spec.radius, spec.tube, 7, 52, spec.arc),
        new THREE.MeshStandardMaterial({
          color: spec.color,
          metalness: 0.14,
          roughness: 0.26,
          emissive: spec.color,
          emissiveIntensity: 1.55,
        }),
      );
      arc.position.z = 0.2 + index * 0.012;
      orbit.add(arc);

      // Bright particles at each arc end make its direction and rotation legible.
      for (const angle of [0, spec.arc]) {
        const node = new THREE.Mesh(nodeGeometry, nodeMaterials[index % nodeMaterials.length]);
        node.position.set(
          Math.cos(angle) * spec.radius,
          Math.sin(angle) * spec.radius,
          0.2 + index * 0.012,
        );
        orbit.add(node);
      }

      portal.add(orbit);
      portalRotors.push({ group: orbit, speed: spec.speed, phase });
    });

    scene.add(portal);
  }

  // The portal planes face the road at both termini and sit just beyond the route ends.
  addPortal(ENTRY_X, ENTRY_Z + PORTAL_OFFSET, 0.18);
  addPortal(EXIT_X, EXIT_Z - PORTAL_OFFSET, Math.PI * 0.42);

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

  // The road and its shoulder form the platform without a rectangular ground slab.
  const road = new THREE.Mesh(
    createRoadRibbon(route.curve, ROAD_WIDTH, 0.065, 480),
    new THREE.MeshStandardMaterial({
      color: 0x24232c,
      metalness: 0.08,
      roughness: 0.94,
    }),
  );

  scene.add(road);

  // A wider plum shoulder follows both bends so the route reads clearly from every camera angle.
  const shoulder = new THREE.Mesh(
    createRoadRibbon(route.curve, ROAD_WIDTH + 1.6, 0.015, 480),
    new THREE.MeshStandardMaterial({
    color: 0x3b273f,
    roughness: 0.78,
    }),
  );
  scene.add(shoulder);

  // Edge rails and the broken yellow centerline trace the same curved road geometry.
  for (const side of [-1, 1]) {
    const edgeLine = new THREE.Mesh(
      createRoadRibbon(route.curve, 0.055, 0.095, 480, side * (ROAD_WIDTH / 2 - 0.14)),
      new THREE.MeshBasicMaterial({ color: 0x30c0b7 }),
    );
    scene.add(edgeLine);
  }

  const dashGeometry = new THREE.BoxGeometry(0.82, 0.02, 0.065);
  const dashMaterial = new THREE.MeshBasicMaterial({ color: 0xf0a84b });
  for (let distance = 0.8; distance < route.length - 0.8; distance += 1.65) {
    const progress = distance / route.length;
    const point = route.curve.getPointAt(progress);
    const tangent = route.curve.getTangentAt(progress).normalize();
    const dash = new THREE.Mesh(dashGeometry, dashMaterial);
    dash.position.set(point.x, 0.108, point.z);
    dash.rotation.y = Math.atan2(-tangent.z, tangent.x);
    scene.add(dash);
  }

  // Warm, low-poly street lamps sit outside one shoulder without crowding the queue bays.
  const lampGeometries = {
    pad: new THREE.CylinderGeometry(0.62, 0.68, 0.07, 12),
    base: new THREE.CylinderGeometry(0.15, 0.2, 0.18, 8),
    pole: new THREE.CylinderGeometry(0.045, 0.085, 2.7, 8),
    arm: new THREE.CylinderGeometry(0.035, 0.05, 0.8, 8),
    housing: new THREE.BoxGeometry(0.58, 0.14, 0.3),
    bulb: new THREE.SphereGeometry(0.13, 12, 8),
    lightPool: new THREE.CircleGeometry(1.05, 20),
  };
  const lampMaterials = {
    pad: new THREE.MeshStandardMaterial({ color: 0x3b273f, roughness: 0.82 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x17141f, metalness: 0.46, roughness: 0.58 }),
    housing: new THREE.MeshStandardMaterial({ color: 0x392a34, metalness: 0.24, roughness: 0.48 }),
    bulb: new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xf0a84b,
      emissiveIntensity: 1.8,
      roughness: 0.28,
    }),
    pool: new THREE.MeshBasicMaterial({
      color: 0xf0a84b,
      transparent: true,
      opacity: 0.075,
      depthWrite: false,
    }),
  };

  function addStreetLamp(distance: number) {
    const progress = distance / route.length;
    const center = route.curve.getPointAt(progress);
    const tangent = route.curve.getTangentAt(progress).normalize();
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    const side = 1;
    const inward = normal.clone().multiplyScalar(-side);
    const position = center.addScaledVector(normal, side * (ROAD_WIDTH / 2 + 0.62));
    const lamp = new THREE.Group();
    lamp.position.set(position.x, 0, position.z);
    lamp.rotation.y = Math.atan2(-inward.z, inward.x);

    const pad = new THREE.Mesh(lampGeometries.pad, lampMaterials.pad);
    pad.position.y = 0.025;
    lamp.add(pad);

    const base = new THREE.Mesh(lampGeometries.base, lampMaterials.metal);
    base.position.y = 0.12;
    lamp.add(base);

    const pole = new THREE.Mesh(lampGeometries.pole, lampMaterials.metal);
    pole.position.y = 1.48;
    lamp.add(pole);

    const arm = new THREE.Mesh(lampGeometries.arm, lampMaterials.metal);
    arm.position.set(0.34, 2.68, 0);
    arm.rotation.z = -Math.PI / 2;
    lamp.add(arm);

    const housing = new THREE.Mesh(lampGeometries.housing, lampMaterials.housing);
    housing.position.set(0.69, 2.6, 0);
    lamp.add(housing);

    const bulb = new THREE.Mesh(lampGeometries.bulb, lampMaterials.bulb);
    bulb.position.set(0.69, 2.48, 0);
    lamp.add(bulb);

    const lightPool = new THREE.Mesh(lampGeometries.lightPool, lampMaterials.pool);
    lightPool.rotation.x = -Math.PI / 2;
    lightPool.position.set(0.7, 0.093, 0);
    lamp.add(lightPool);

    lamp.scale.setScalar(1.28);
    scene.add(lamp);
  }

  for (let distance = 3; distance < route.length - 2; distance += 6.2) {
    addStreetLamp(distance);
  }

  // Numbered bays are the exact positions the queue renderer uses as its stopping stages.
  const bayGeometry = new THREE.BoxGeometry(STAGE_LENGTH, 0.018, 3.5);
  const bayBorderLongGeometry = new THREE.BoxGeometry(STAGE_LENGTH, 0.02, 0.035);
  const bayBorderCrossGeometry = new THREE.BoxGeometry(0.035, 0.02, 3.5);
  const stopLineGeometry = new THREE.BoxGeometry(0.07, 0.023, 3.5);
  const bayMaterials = Array.from({ length: MAX_VISUAL_ITEMS }, (_, index) =>
    new THREE.MeshStandardMaterial({
      color: index === 0 ? 0x30c0b7 : 0x498099,
      emissive: index === 0 ? 0x30c0b7 : 0x498099,
      emissiveIntensity: 0.08,
      transparent: true,
      opacity: 0.12,
      roughness: 0.7,
    }),
  );
  const bayLineMaterials = bayMaterials.map((_, index) =>
    new THREE.MeshBasicMaterial({
      color: index === 0 ? 0x30c0b7 : 0x498099,
      transparent: true,
      opacity: 0.78,
    }),
  );
  const stopLineMaterial = new THREE.MeshBasicMaterial({ color: 0xfd8083 });

  function addWorldLabel(text: string, color: string, x: number, z = ROAD_WIDTH / 2 + 0.35) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 80;
    const context = canvas.getContext('2d');
    if (!context) return;

    context.fillStyle = 'rgba(24, 9, 34, 0.94)';
    context.fillRect(4, 4, 248, 72);
    context.strokeStyle = color;
    context.lineWidth = 4;
    context.strokeRect(4, 4, 248, 72);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#fff1f4';
    context.font = text.startsWith('STAGE') ? '700 44px "DM Mono", monospace' : '700 38px "DM Mono", monospace';
    context.fillText(text, 128, 40);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    });
    const label = new THREE.Sprite(material);
    label.position.set(x, 0.2, z);
    label.scale.set(2.3, 0.92, 1);
    scene.add(label);
  }

  for (let index = 0; index < MAX_VISUAL_ITEMS; index += 1) {
    const stageX = FRONT_X + index * JEEPNEY_STEP;
    const bay = new THREE.Mesh(bayGeometry, bayMaterials[index]);
    bay.position.set(stageX, 0.075, 0);
    scene.add(bay);

    const lineMaterial = bayLineMaterials[index];
    for (const z of [-1.72, 1.72]) {
      const line = new THREE.Mesh(bayBorderLongGeometry, lineMaterial);
      line.position.set(stageX, 0.092, z);
      scene.add(line);
    }
    for (const offset of [-STAGE_LENGTH / 2, STAGE_LENGTH / 2]) {
      const line = new THREE.Mesh(bayBorderCrossGeometry, lineMaterial);
      line.position.set(stageX + offset, 0.092, 0);
      scene.add(line);
    }

    const stopLine = new THREE.Mesh(stopLineGeometry, stopLineMaterial);
    stopLine.position.set(stageX - STAGE_LENGTH / 2 - 0.1, 0.096, 0);
    scene.add(stopLine);
    addWorldLabel(`STAGE ${String(index + 1).padStart(2, '0')}`, index === 0 ? '#30c0b7' : '#498099', stageX);
  }

  addWorldLabel('ENTRY', '#f0a84b', ENTRY_X + 1.9, ENTRY_Z - 1);
  addWorldLabel('EXIT', '#fd8083', EXIT_X - 1.9, EXIT_Z + 1);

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

  const jeepneys = new Map<number, JeepneyVisual>();
  const motion = new MotionTimeline(prefersReducedMotion);
  const cancelMotion = new Map<number, () => void>();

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

  function createJeepney(id: number): JeepneyVisual {
    const jeepney = new THREE.Group();
    const wheelPivots: THREE.Group[] = [];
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
      for (const side of [-1, 1]) {
        // Rotate each wheel around its axle while the jeepney drives along the lane.
        const pivot = new THREE.Group();
        pivot.position.set(x, 0.16, side * 0.38);
        jeepney.add(pivot);

        const wheel = new THREE.Mesh(geometries.wheel, materials.wheel);
        wheel.rotation.x = Math.PI / 2;
        pivot.add(wheel);

        const hub = new THREE.Mesh(geometries.hub, materials.hub);
        hub.position.z = side * 0.045;
        hub.rotation.x = Math.PI / 2;
        pivot.add(hub);

        wheelPivots.push(pivot);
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
    return { group: jeepney, wheelPivots, routeDistance: 0 };
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  const sceneTarget = new THREE.Vector3(0, 0.35, 0);
  controls.target.copy(sceneTarget);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enableZoom = true;
  controls.rotateSpeed = 0.62;
  controls.zoomSpeed = 0.78;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI / 2 - 0.06;

  function cameraDistance(
    direction = cameraDirections.road,
    aspect = camera.aspect,
  ) {
    const safeAspect = Math.max(aspect, 0.5);
    const verticalFov =
      THREE.MathUtils.degToRad(camera.fov);

    const horizontalFov =
      2 *
      Math.atan(
        Math.tan(verticalFov / 2) * safeAspect,
      );

    const cameraDirection = direction.clone().normalize();
    const viewDirection = cameraDirection.clone().negate();
    const cameraRight = new THREE.Vector3(cameraDirection.z, 0, -cameraDirection.x).normalize();
    const cameraUp = cameraRight.clone().cross(viewDirection).normalize();
    const roadHalfWidth = ROAD_LENGTH / 2 + ROAD_WIDTH / 2 + 2.8;
    const roadHalfDepth = ROAD_DEPTH / 2 + ROAD_WIDTH / 2 + 2.8;
    const portalHalfWidth = ROAD_LENGTH / 2 + PORTAL_OUTER_EXTENT + 1.15;
    const portalHalfDepth = ROAD_DEPTH / 2 + PORTAL_OFFSET + 0.4;
    const halfWidth = Math.max(roadHalfWidth, portalHalfWidth);
    const halfDepth = Math.max(roadHalfDepth, portalHalfDepth);
    const horizontalSpan = Math.abs(cameraRight.x) * halfWidth + Math.abs(cameraRight.z) * halfDepth;
    const verticalSpan =
      Math.abs(cameraUp.x) * halfWidth +
      Math.abs(cameraUp.z) * halfDepth +
      Math.max(3.2, PORTAL_CENTER_Y + PORTAL_OUTER_EXTENT + 0.35);
    const horizontalDistance = horizontalSpan / Math.tan(horizontalFov / 2);
    const verticalDistance = verticalSpan / Math.tan(verticalFov / 2);

    // Leave room around the shoulder, lamps, and labels so the road stays centered and uncut.
    return Math.max(8, horizontalDistance, verticalDistance) * 1.12;
  }

  function updateZoomBounds(fitDistance: number) {
    controls.minDistance = fitDistance * 0.4;
    controls.maxDistance = fitDistance * 2.2;
  }

  const initialDistance = cameraDistance(cameraDirections.road);
  camera.position.copy(sceneTarget).addScaledVector(cameraDirections.road, initialDistance);
  camera.lookAt(sceneTarget);
  updateZoomBounds(initialDistance);
  controls.update();

  let cancelViewMotion = () => {};
  const onControlsChange = () => requestRender();
  const onControlsStart = () => {
    cancelViewMotion();
    cancelViewMotion = () => {};
    onUserOrbit();
  };
  controls.addEventListener('change', onControlsChange);
  controls.addEventListener('start', onControlsStart);

  function setView(view: Exclude<QueueCameraView, 'orbit'>) {
    cancelViewMotion();
    const from = new THREE.Spherical().setFromVector3(
      camera.position.clone().sub(controls.target),
    );
    const destination = new THREE.Spherical().setFromVector3(cameraDirections[view]);
    destination.radius = cameraDistance(cameraDirections[view]);
    updateZoomBounds(destination.radius);
    const deltaTheta = Math.atan2(
      Math.sin(destination.theta - from.theta),
      Math.cos(destination.theta - from.theta),
    );
    const fromTarget = controls.target.clone();

    cancelViewMotion = motion.animate(480, (progress) => {
      const radius = THREE.MathUtils.lerp(from.radius, destination.radius, progress);
      const phi = THREE.MathUtils.lerp(from.phi, destination.phi, progress);
      const theta = from.theta + deltaTheta * progress;
      controls.target.lerpVectors(fromTarget, sceneTarget, progress);
      const offset = new THREE.Vector3().setFromSpherical(
        new THREE.Spherical(radius, phi, theta),
      );
      camera.position.copy(controls.target).add(offset);
      camera.lookAt(controls.target);
      controls.update();
    }, () => {
      cancelViewMotion = () => {};
    }, easeInOutCubic);
    requestRender();
  }

  function zoomBy(factor: number) {
    cancelViewMotion();
    const offset = camera.position.clone().sub(controls.target);
    const direction = offset.clone().normalize();
    const fromDistance = offset.length();
    const targetDistance = THREE.MathUtils.clamp(
      fromDistance * factor,
      controls.minDistance,
      controls.maxDistance,
    );
    if (Math.abs(targetDistance - fromDistance) < 0.01) return;

    cancelViewMotion = motion.animate(220, (progress) => {
      const nextDistance = THREE.MathUtils.lerp(fromDistance, targetDistance, progress);
      camera.position.copy(controls.target).addScaledVector(direction, nextDistance);
      camera.lookAt(controls.target);
      controls.update();
    }, () => {
      cancelViewMotion = () => {};
    }, easeInOutCubic);
    onUserOrbit();
    requestRender();
  }

  function refitCamera(previousAspect: number) {
    cancelViewMotion();
    cancelViewMotion = () => {};
    const direction = camera.position.clone().sub(controls.target).normalize();
    const currentDistance = camera.position.distanceTo(controls.target);
    const previousFit = cameraDistance(direction, previousAspect);
    const nextFit = cameraDistance(direction, camera.aspect);
    const zoomRatio = currentDistance / previousFit;
    updateZoomBounds(nextFit);
    const nextDistance = THREE.MathUtils.clamp(
      nextFit * zoomRatio,
      controls.minDistance,
      controls.maxDistance,
    );
    camera.position.copy(controls.target).addScaledVector(direction, nextDistance);
    controls.update();
  }

  let lastAspect = camera.aspect;

  return {
    tick(timeMs) {
      const sceneAnimating = motion.tick(timeMs);
      const cameraAnimating = controls.update();
      const portalsAnimating = !prefersReducedMotion;
      if (portalsAnimating) {
        const timeSeconds = timeMs / 1000;
        for (const rotor of portalRotors) {
          rotor.group.rotation.z = rotor.phase + timeSeconds * rotor.speed;
        }
      }
      return sceneAnimating || cameraAnimating || portalsAnimating;
    },

    setView,
    zoomBy,

    setItems(items) {
      const visibleItems = items.slice(0, MAX_VISUAL_ITEMS);
      const wanted = new Set(visibleItems);

      // Let a served jeepney follow the exit bend before detaching it.
      for (const [id, vehicle] of jeepneys) {
        if (wanted.has(id)) continue;
        cancelMotion.get(id)?.();
        cancelMotion.delete(id);
        const jeepney = vehicle.group;
        const fromDistance = vehicle.routeDistance;
        const fromY = jeepney.position.y;
        const fromRotation = jeepney.rotation.z;
        let previousDistance = fromDistance;
        const fromScale = jeepney.scale.x;
        const targetDistance = route.length;
        const distance = targetDistance - fromDistance;
        const duration = Math.min(1550, Math.max(520, 500 + distance * 34));
        queueAudio.beginDrive(id);
        const leaveMotion = motion.animate(duration, (progress) => {
          const nextDistance = THREE.MathUtils.lerp(fromDistance, targetDistance, progress);
          const travel = nextDistance - previousDistance;
          previousDistance = nextDistance;
          vehicle.routeDistance = nextDistance;
          for (const wheel of vehicle.wheelPivots) {
            wheel.rotation.z += travel / WHEEL_RADIUS;
          }
          const pose = route.atDistance(nextDistance);
          jeepney.position.set(
            pose.point.x,
            THREE.MathUtils.lerp(fromY, 0.08, progress) + Math.sin(progress * Math.PI) * 0.1,
            pose.point.z,
          );
          jeepney.rotation.y = Math.atan2(pose.tangent.z, -pose.tangent.x);
          jeepney.rotation.z = THREE.MathUtils.lerp(fromRotation, 0, progress) + Math.sin(progress * Math.PI * 2) * 0.012 * (1 - progress);
          jeepney.scale.setScalar(THREE.MathUtils.lerp(fromScale, JEEPNEY_SCALE * 0.82, progress));
        }, () => {
          if (!wanted.has(id)) {
            jeepneysGroup.remove(jeepney);
            jeepneys.delete(id);
          }
          queueAudio.finishDrive(id);
          cancelMotion.delete(id);
        }, easeInOutCubic);
        if (!prefersReducedMotion) cancelMotion.set(id, leaveMotion);
      }

      // Arrivals follow the entry bend; waiting jeepneys advance to their next marked stage.
      visibleItems.forEach((id, index) => {
        let vehicle = jeepneys.get(id);
        const isArrival = !vehicle;

        if (!vehicle) {
          vehicle = createJeepney(id);
          const entryPose = route.atDistance(0);
          vehicle.group.position.set(entryPose.point.x, 0.08, entryPose.point.z);
          vehicle.group.rotation.y = Math.atan2(entryPose.tangent.z, -entryPose.tangent.x);
          vehicle.group.scale.multiplyScalar(0.84);
          jeepneys.set(id, vehicle);
          jeepneysGroup.add(vehicle.group);
        }

        cancelMotion.get(id)?.();
        cancelMotion.delete(id);
        const jeepney = vehicle.group;
        const fromDistance = vehicle.routeDistance;
        const fromY = jeepney.position.y;
        const fromRotation = jeepney.rotation.z;
        let previousDistance = fromDistance;
        const fromScale = jeepney.scale.x;
        const targetDistance = route.stageDistance(index);
        const distance = Math.abs(targetDistance - fromDistance);
        if (distance < 0.01) return;
        const duration = Math.min(1450, Math.max(520, 500 + distance * 34));
        queueAudio.beginDrive(id);
        const moveMotion = motion.animate(duration, (progress) => {
          const nextDistance = THREE.MathUtils.lerp(fromDistance, targetDistance, progress);
          const travel = nextDistance - previousDistance;
          previousDistance = nextDistance;
          vehicle!.routeDistance = nextDistance;
          for (const wheel of vehicle!.wheelPivots) {
            wheel.rotation.z += travel / WHEEL_RADIUS;
          }
          const pose = route.atDistance(nextDistance);
          jeepney.position.set(
            pose.point.x,
            THREE.MathUtils.lerp(fromY, 0.08, progress) + Math.sin(progress * Math.PI) * (isArrival ? 0.2 : 0.08),
            pose.point.z,
          );
          jeepney.rotation.y = Math.atan2(pose.tangent.z, -pose.tangent.x);
          jeepney.rotation.z = THREE.MathUtils.lerp(fromRotation, 0, progress) + Math.sin(progress * Math.PI * 2) * 0.012 * (1 - progress);
          jeepney.scale.setScalar(THREE.MathUtils.lerp(fromScale, JEEPNEY_SCALE, progress));
        }, () => {
          queueAudio.arriveAtStage(id);
          cancelMotion.delete(id);
        }, easeInOutCubic);
        if (!prefersReducedMotion) cancelMotion.set(id, moveMotion);
      });

      requestRender();
    },

    // Keep framing responsive after host resizes.
    onResize() {
      if (Math.abs(camera.aspect - lastAspect) > 0.001) {
        const previousAspect = lastAspect;
        lastAspect = camera.aspect;
        refitCamera(previousAspect);
      }
    },

    dispose() {
      // Detach the jeepneys before disposing their
      // shared resources. The hook handles the floor,
      // platform, and borders separately.
      jeepneysGroup.clear();
      jeepneys.clear();
      motion.clear();
      cancelMotion.clear();
      cancelViewMotion();
      controls.removeEventListener('change', onControlsChange);
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      queueAudio.stopAll();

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
  view,
  zoomRequest,
  onUserOrbit,
  onWebGLStatusChange,
}: QueueSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const controllerRef = useThreeScene(
    hostRef,
    (context) => buildQueueScene(context, onUserOrbit),
    {
      ...sceneOptions,
      onWebGLStatusChange: (unavailable) => {
        setWebglUnavailable(unavailable);
        onWebGLStatusChange(unavailable);
      },
    },
  );

  useEffect(() => {
    controllerRef.current?.setItems(items);
  }, [items, controllerRef]);

  useEffect(() => {
    if (view !== 'orbit') controllerRef.current?.setView(view);
  }, [view, controllerRef]);

  useEffect(() => {
    if (zoomRequest.id > 0) controllerRef.current?.zoomBy(zoomRequest.factor);
  }, [zoomRequest, controllerRef]);

  return (
    <>
      <div
        className="queue-scene"
        ref={hostRef}
        data-webgl={webglUnavailable ? 'unavailable' : 'available'}
        aria-hidden="true"
      />
      {webglUnavailable && (
        <div className="webgl-fallback" role="status">
          3D preview unavailable on this device. Use the queue controls and inspector below.
        </div>
      )}
    </>
  );
}
