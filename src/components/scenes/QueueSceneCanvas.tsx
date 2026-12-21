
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
const PORTAL_RING_RADIUS = 3.15;
const PORTAL_RING_TUBE = 0.16;
const PORTAL_RIM_DEPTH = PORTAL_RING_TUBE;
const ROAD_SURFACE_Y = 0.065;
const ROAD_SHOULDER_Y = 0.015;
const PORTAL_OUTER_EXTENT = PORTAL_RING_RADIUS + PORTAL_RING_TUBE;
const PORTAL_CENTER_Y = ROAD_SURFACE_Y + PORTAL_OUTER_EXTENT;
const PORTAL_SPLASH_EXTENT = PORTAL_OUTER_EXTENT + 0.5;
const PORTAL_FOOT_PAD_RADIUS = 0.17;
const PORTAL_FOOT_PAD_TUBE = 0.045;
const PORTAL_FOOT_PAD_Y = ROAD_SHOULDER_Y + PORTAL_FOOT_PAD_TUBE;
const PORTAL_FOOT_OUTER_RADIUS = PORTAL_FOOT_PAD_RADIUS + PORTAL_FOOT_PAD_TUBE;
const PORTAL_FOOT_CLEARANCE = 0.07;
const PORTAL_FOOT_X = ROAD_WIDTH / 2 + PORTAL_FOOT_OUTER_RADIUS + PORTAL_FOOT_CLEARANCE;
const PORTAL_SUPPORT_Z = PORTAL_RIM_DEPTH - 0.01;
const PORTAL_FOOT_Z = PORTAL_SUPPORT_Z + 0.1;
const PORTAL_LABEL_OFFSET = 4.65;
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

type PortalRgb = readonly [number, number, number];

function portalColorBetween(from: PortalRgb, to: PortalRgb, progress: number, alpha: number): string {
  const amount = THREE.MathUtils.clamp(progress, 0, 1);
  const red = Math.round(THREE.MathUtils.lerp(from[0], to[0], amount));
  const green = Math.round(THREE.MathUtils.lerp(from[1], to[1], amount));
  const blue = Math.round(THREE.MathUtils.lerp(from[2], to[2], amount));
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function createVortexTexture(): THREE.CanvasTexture | null {
  const size = 512;
  const center = size / 2;
  const radius = center - 5;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return null;

  context.clearRect(0, 0, size, size);
  context.save();
  context.beginPath();
  context.arc(center, center, radius, 0, Math.PI * 2);
  context.clip();

  const field = context.createRadialGradient(center - 26, center - 22, 6, center, center, radius);
  field.addColorStop(0, '#9cf7ff');
  field.addColorStop(0.07, '#367fbf');
  field.addColorStop(0.2, '#254994');
  field.addColorStop(0.46, '#1b377e');
  field.addColorStop(0.76, '#12245e');
  field.addColorStop(1, '#0d173f');
  context.fillStyle = field;
  context.fillRect(0, 0, size, size);

  const drawRibbon = (
    phase: number,
    turns: number,
    startRadius: number,
    endRadius: number,
    width: number,
    inner: PortalRgb,
    outer: PortalRgb,
  ) => {
    const steps = 180;
    context.lineCap = 'round';
    context.lineJoin = 'round';

    for (let index = 0; index < steps; index += 1) {
      const progress = index / steps;
      const nextProgress = (index + 1) / steps;
      const angle = phase + progress * Math.PI * 2 * turns + Math.sin(progress * 7.5 + phase) * 0.16;
      const nextAngle = phase + nextProgress * Math.PI * 2 * turns + Math.sin(nextProgress * 7.5 + phase) * 0.16;
      const currentRadius = startRadius + (endRadius - startRadius) * Math.pow(progress, 0.84);
      const nextRadius = startRadius + (endRadius - startRadius) * Math.pow(nextProgress, 0.84);
      const currentX = center + Math.cos(angle) * currentRadius;
      const currentY = center + Math.sin(angle) * currentRadius;
      const nextX = center + Math.cos(nextAngle) * nextRadius;
      const nextY = center + Math.sin(nextAngle) * nextRadius;
      const tipTaper = 0.08 + 0.92 * Math.pow(1 - progress, 0.48);
      const centerBloom = 0.5 + 0.5 * Math.min(progress * 4, 1);

      context.beginPath();
      context.moveTo(currentX, currentY);
      context.lineTo(nextX, nextY);
      context.lineWidth = width * tipTaper * centerBloom;
      context.strokeStyle = portalColorBetween(inner, outer, progress, 0.78 - progress * 0.22);
      context.stroke();
    }
  };

  const coreGlow = context.createRadialGradient(center - 12, center - 12, 1, center, center, 104);
  coreGlow.addColorStop(0, 'rgba(241, 255, 255, 0.96)');
  coreGlow.addColorStop(0.14, 'rgba(173, 250, 255, 0.88)');
  coreGlow.addColorStop(0.43, 'rgba(73, 208, 244, 0.34)');
  coreGlow.addColorStop(1, 'rgba(33, 110, 205, 0)');
  context.fillStyle = coreGlow;
  context.fillRect(center - 110, center - 110, 220, 220);

  context.shadowColor = 'rgba(57, 213, 255, 0.6)';
  context.shadowBlur = 12;
  drawRibbon(0.38, 1.23, 7, 225, 43, [236, 255, 255], [36, 160, 238]);
  drawRibbon(2.75, 1.1, 7, 210, 29, [101, 237, 255], [35, 93, 205]);
  drawRibbon(1.42, 1.08, 3, 84, 17, [255, 255, 255], [82, 229, 252]);
  context.shadowBlur = 0;

  // Curved brush marks around the vortex edge make the swirl feel fluid rather than mechanical.
  for (let index = 0; index < 22; index += 1) {
    const angle = index * 2.399963 + 0.2 * Math.sin(index * 1.7);
    const markRadius = 196 + (index % 4) * 8;
    const length = 16 + (index % 5) * 7;
    const bend = ((index % 2) * 2 - 1) * 0.2;
    const startX = center + Math.cos(angle) * markRadius;
    const startY = center + Math.sin(angle) * markRadius;
    const endX = center + Math.cos(angle + bend) * (markRadius + length);
    const endY = center + Math.sin(angle + bend) * (markRadius + length);
    const controlX = center + Math.cos(angle + bend * 0.6) * (markRadius + length * 0.54);
    const controlY = center + Math.sin(angle + bend * 0.6) * (markRadius + length * 0.54);

    context.beginPath();
    context.moveTo(startX, startY);
    context.quadraticCurveTo(controlX, controlY, endX, endY);
    context.lineWidth = 2 + (index % 3) * 1.4;
    context.lineCap = 'round';
    context.strokeStyle = index % 3 === 0 ? 'rgba(133, 240, 255, 0.8)' : 'rgba(47, 151, 232, 0.7)';
    context.stroke();
  }

  for (let index = 0; index < 68; index += 1) {
    const angle = index * 2.399963;
    const sparkleRadius = 132 + ((index * 37) % 94);
    const sparkleSize = 1 + ((index * 13) % 4) * 0.55;
    context.beginPath();
    context.arc(
      center + Math.cos(angle) * sparkleRadius,
      center + Math.sin(angle) * sparkleRadius,
      sparkleSize,
      0,
      Math.PI * 2,
    );
    context.fillStyle = index % 4 === 0 ? 'rgba(220, 255, 255, 0.86)' : 'rgba(82, 198, 255, 0.62)';
    context.fill();
  }

  context.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createPortalSplashGeometry(
  angle: number,
  length: number,
  width: number,
  bend: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const segments = 10;

  for (let index = 0; index <= segments; index += 1) {
    const progress = index / segments;
    const turn = angle + bend * progress * progress;
    const radialDistance = PORTAL_OUTER_EXTENT + length * progress;
    const halfWidth = width * Math.pow(1 - progress, 0.82) * 0.5;
    const centerX = Math.cos(turn) * radialDistance;
    const centerY = Math.sin(turn) * radialDistance;
    const normalX = -Math.sin(turn);
    const normalY = Math.cos(turn);

    positions.push(
      centerX + normalX * halfWidth,
      centerY + normalY * halfWidth,
      0,
      centerX - normalX * halfWidth,
      centerY - normalY * halfWidth,
      0,
    );

    if (index < segments) {
      const start = index * 2;
      indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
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
  const vortexTexture = createVortexTexture();

  function addPortal(x: number, z: number, phaseOffset: number) {
    const portal = new THREE.Group();
    portal.position.set(x, PORTAL_CENTER_Y, z);
    // The entry portal faces traffic moving toward -Z; the exit portal faces traffic
    // moving toward the far end from +Z. The double-sided artwork stays legible on orbit.
    portal.rotation.y = z > 0 ? Math.PI : 0;

    const vortex = new THREE.Group();
    vortex.rotation.z = phaseOffset;
    const aperture = new THREE.Mesh(
      new THREE.CircleGeometry(PORTAL_OUTER_EXTENT, 72),
      new THREE.MeshBasicMaterial({
        map: vortexTexture ?? undefined,
        color: vortexTexture ? 0xffffff : 0x173b82,
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
      }),
    );
    // One two-sided face avoids copy-to-copy overdraw. It sits just outside the
    // road end and renders above the road even at a shallow camera angle.
    aperture.position.z = 0.14;
    aperture.renderOrder = 10;
    vortex.add(aperture);
    portal.add(vortex);
    portalRotors.push({ group: vortex, speed: 0.34, phase: phaseOffset });

    const frame = new THREE.Mesh(
      new THREE.TorusGeometry(PORTAL_RING_RADIUS, PORTAL_RING_TUBE, 10, 88),
      new THREE.MeshStandardMaterial({
        color: 0x101a45,
        metalness: 0.48,
        roughness: 0.34,
        emissive: 0x163774,
        emissiveIntensity: 0.68,
      }),
    );
    frame.renderOrder = 11;
    portal.add(frame);

    const outerGlow = new THREE.Mesh(
      new THREE.TorusGeometry(PORTAL_RING_RADIUS, 0.045, 8, 88),
      new THREE.MeshStandardMaterial({
        color: 0x53dcf4,
        metalness: 0.18,
        roughness: 0.28,
        emissive: 0x299acb,
        emissiveIntensity: 1.35,
      }),
    );
    outerGlow.position.z = 0.115;
    outerGlow.renderOrder = 12;
    portal.add(outerGlow);

    const innerLip = new THREE.Mesh(
      new THREE.TorusGeometry(PORTAL_RING_RADIUS - 0.2, 0.035, 7, 72),
      new THREE.MeshStandardMaterial({
        color: 0x57cdec,
        metalness: 0.16,
        roughness: 0.3,
        emissive: 0x3181c0,
        emissiveIntensity: 0.9,
      }),
    );
    innerLip.position.z = 0.12;
    innerLip.renderOrder = 13;
    portal.add(innerLip);

    const splashRotor = new THREE.Group();
    const splashMarks = [
      { angle: 0.42, length: 0.34, width: 0.2, bend: 0.16, color: 0x42d9f8 },
      { angle: 0.94, length: 0.4, width: 0.16, bend: -0.12, color: 0x71ecff },
      { angle: 1.55, length: 0.46, width: 0.19, bend: 0.1, color: 0x47bbf3 },
      { angle: 2.18, length: 0.37, width: 0.15, bend: -0.16, color: 0xb8f8ff },
      { angle: 2.72, length: 0.32, width: 0.19, bend: 0.14, color: 0x37a8ee },
    ];
    splashMarks.forEach((mark, index) => {
      const splash = new THREE.Mesh(
        createPortalSplashGeometry(mark.angle, mark.length, mark.width, mark.bend),
        new THREE.MeshBasicMaterial({
          color: mark.color,
          transparent: true,
          opacity: index === 2 ? 0.9 : 0.74,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      splash.position.z = 0.145;
      splashRotor.add(splash);
    });
    portal.add(splashRotor);
    portalRotors.push({ group: splashRotor, speed: -0.1, phase: phaseOffset * 0.35 });

    // Two shoulder feet sit fully outside the vehicle envelope. Their posts meet
    // the lower side arcs of the portal; the matching ground rings anchor each post.
    const supportX = PORTAL_FOOT_X;
    const supportBottomY = PORTAL_FOOT_PAD_Y - PORTAL_CENTER_Y;
    const supportTopY = -Math.sqrt(PORTAL_RING_RADIUS ** 2 - supportX ** 2) + 0.04;
    const supportHeight = supportTopY - supportBottomY;
    const supportRadius = 0.08;
    const supportMaterial = new THREE.MeshStandardMaterial({
      color: 0x163d7c,
      metalness: 0.34,
      roughness: 0.38,
      emissive: 0x2283af,
      emissiveIntensity: 0.6,
    });
    for (const side of [-1, 1]) {
      const support = new THREE.Mesh(
        new THREE.CylinderGeometry(supportRadius * 0.72, supportRadius, supportHeight, 8),
        supportMaterial,
      );
      support.position.set(
        side * supportX,
        (supportBottomY + supportTopY) / 2,
        PORTAL_SUPPORT_Z,
      );
      portal.add(support);

      const footPad = new THREE.Mesh(
        new THREE.TorusGeometry(PORTAL_FOOT_PAD_RADIUS, PORTAL_FOOT_PAD_TUBE, 6, 32),
        new THREE.MeshBasicMaterial({
          color: 0x43c7ee,
          transparent: true,
          opacity: 0.62,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      footPad.rotation.x = Math.PI / 2;
      footPad.position.set(
        side * supportX,
        PORTAL_FOOT_PAD_Y - PORTAL_CENTER_Y,
        PORTAL_FOOT_Z,
      );
      portal.add(footPad);
    }

    scene.add(portal);
  }

  // The road-facing front rims align with the route termini, where the centerline enters.
  addPortal(ENTRY_X, ENTRY_Z + PORTAL_RIM_DEPTH, 0.18);
  addPortal(EXIT_X, EXIT_Z - PORTAL_RIM_DEPTH, Math.PI * 0.42);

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
    createRoadRibbon(route.curve, ROAD_WIDTH + 1.6, ROAD_SHOULDER_Y, 480),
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

  addWorldLabel('ENTRY', '#53dcf4', ENTRY_X + PORTAL_LABEL_OFFSET, ENTRY_Z - 0.3);
  addWorldLabel('EXIT', '#53dcf4', EXIT_X - PORTAL_LABEL_OFFSET, EXIT_Z + 0.3);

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
    const portalHalfWidth = ROAD_LENGTH / 2 + Math.max(
      PORTAL_SPLASH_EXTENT,
      PORTAL_LABEL_OFFSET + 1.15,
      PORTAL_FOOT_X + PORTAL_FOOT_OUTER_RADIUS,
    );
    const portalHalfDepth = ROAD_DEPTH / 2 + Math.max(
      PORTAL_SPLASH_EXTENT + PORTAL_RIM_DEPTH,
      PORTAL_FOOT_Z + PORTAL_FOOT_OUTER_RADIUS + PORTAL_RIM_DEPTH,
    );
    const halfWidth = Math.max(roadHalfWidth, portalHalfWidth);
    const halfDepth = Math.max(roadHalfDepth, portalHalfDepth);
    const horizontalSpan = Math.abs(cameraRight.x) * halfWidth + Math.abs(cameraRight.z) * halfDepth;
    const verticalSpan =
      Math.abs(cameraUp.x) * halfWidth +
      Math.abs(cameraUp.z) * halfDepth +
      Math.max(3.2, PORTAL_CENTER_Y + PORTAL_SPLASH_EXTENT + 0.35);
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
