import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  disposeObject3D,
  useThreeScene,
  type SceneContext,
  type SceneController,
} from './scenes/useThreeScene';
import { easeInOutCubic, easeOutCubic, MotionTimeline } from './scenes/motion';
import '../styles/stack.css';

export type StackSceneAction = {
  id: number;
  kind: 'push' | 'pop' | 'settle';
  crateId?: number;
  delivered?: boolean;
};

type StackSceneProps = {
  items: number[];
  staging: number[];
  capacity: number;
  action: StackSceneAction;
};

type StackCameraView = 'yard' | 'front' | 'side' | 'top' | 'orbit';
type StackPresetView = Exclude<StackCameraView, 'orbit'>;

type StackController = SceneController & {
  setStack: (items: number[], staging: number[], capacity: number, action: StackSceneAction) => void;
  setView: (view: StackPresetView) => void;
  zoomBy: (factor: number) => void;
};

type CranePose = {
  heading: number;
  pitch: number;
  length: number;
  cableLength: number;
};

type CrateVisual = THREE.Group & {
  userData: THREE.Group['userData'] & {
    body: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  };
};

const crateColors = [0xfd8083, 0x30c0b7, 0xee227d, 0x498099, 0xf5a623];
const crateHeight = 0.78;
const crateWidth = 1.7;
const crateDepth = 1.7;
const stackBaseY = 0.2;
const stackStep = 0.86;
const hookClearance = 0.14;
const hookToCrateCenter = crateHeight / 2 + hookClearance;
const liftHeight = 1.15;
const shortCable = 0.72;
const loweredCable = shortCable + liftHeight;
const siloX = 0;
const siloZ = 0;
const supplyX = -4.55;
const deliveryPosition = new THREE.Vector3(7.45, stackBaseY + crateHeight / 2, -1.45);
const truckPosition = new THREE.Vector3(4.65, 0, 2.05);
const pivotPosition = new THREE.Vector3(3.85, 2.05, 1.62);
const boomCoreLength = 4.15;
const sceneTarget = new THREE.Vector3(1.15, 1.8, 0.25);
const cameraDirections: Record<StackPresetView, THREE.Vector3> = {
  yard: new THREE.Vector3(0.08, 0.36, 0.93).normalize(),
  front: new THREE.Vector3(0, 0.14, 0.99).normalize(),
  side: new THREE.Vector3(0.55, 0.18, 0.82).normalize(),
  top: new THREE.Vector3(0, 0.99, 0.14).normalize(),
};

const cameraViews: { id: StackPresetView; label: string }[] = [
  { id: 'yard', label: 'Yard' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'top', label: 'Top' },
];

function easeSegment(progress: number): number {
  return easeInOutCubic(THREE.MathUtils.clamp(progress, 0, 1));
}

function lerpHeading(from: number, to: number, progress: number): number {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + difference * progress;
}

function lerpPose(from: CranePose, to: CranePose, progress: number): CranePose {
  return {
    heading: lerpHeading(from.heading, to.heading, progress),
    pitch: THREE.MathUtils.lerp(from.pitch, to.pitch, progress),
    length: THREE.MathUtils.lerp(from.length, to.length, progress),
    cableLength: THREE.MathUtils.lerp(from.cableLength, to.cableLength, progress),
  };
}

function createLabelPlane(text: string, color: string, width: number, height: number): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');

  if (context) {
    context.fillStyle = '#160b20';
    context.strokeStyle = color;
    context.lineWidth = 6;
    context.beginPath();
    context.roundRect(8, 8, 496, 112, 18);
    context.fill();
    context.stroke();
    context.fillStyle = color;
    context.font = '700 38px "DM Mono", monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 256, 66, 460);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.FrontSide,
  }));
}

function createCrateValueLabel(text: string): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const context = canvas.getContext('2d');

  if (context) {
    context.font = '700 200px "DM Mono", monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineJoin = 'round';
    context.lineWidth = 14;
    context.strokeStyle = '#32143f';
    context.fillStyle = '#fff1f4';
    context.strokeText(text, 256, 96, 480);
    context.fillText(text, 256, 96, 480);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.36), new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.FrontSide,
  }));
}

function createCrateVisual(id: number): CrateVisual {
  const group = new THREE.Group() as CrateVisual;
  const color = crateColors[Math.max(0, Math.floor(Math.abs(id) / 10) - 1) % crateColors.length] ?? 0xfd8083;
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.38,
    metalness: 0.12,
    emissive: color,
    emissiveIntensity: 0.035,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(crateWidth, crateHeight, crateDepth), bodyMaterial);
  group.add(body);

  const strapMaterial = new THREE.MeshStandardMaterial({ color: 0x32143f, roughness: 0.5, metalness: 0.35 });
  const strapGeometry = new THREE.BoxGeometry(0.055, crateHeight + 0.025, crateDepth + 0.035);
  for (const x of [-0.72, 0.72]) {
    const strap = new THREE.Mesh(strapGeometry, strapMaterial);
    strap.position.x = x;
    group.add(strap);
  }

  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(crateWidth + 0.035, 0.07, crateDepth + 0.035),
    new THREE.MeshStandardMaterial({ color: 0xffd5e3, roughness: 0.45, metalness: 0.08 }),
  );
  lid.position.y = crateHeight / 2 - 0.02;
  group.add(lid);

  const valueLabel = createCrateValueLabel(String(id).padStart(2, '0'));
  valueLabel.position.set(0, 0, crateDepth / 2 + 0.025);
  group.add(valueLabel);
  group.userData.body = body;
  return group;
}

function buildStackScene(
  { scene, camera, renderer, requestRender, prefersReducedMotion }: SceneContext,
  onUserOrbit: () => void,
): StackController {
  scene.add(new THREE.HemisphereLight(0xffa07a, 0x2d0a3d, 1.9));
  const key = new THREE.DirectionalLight(0xffecdf, 2.7);
  key.position.set(4, 10, 8);
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x30c0b7, 1.7);
  rim.position.set(-7, 5, -3);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 14),
    new THREE.MeshStandardMaterial({ color: 0x180922, roughness: 0.88 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.015;
  scene.add(floor);

  const platformMaterial = new THREE.MeshStandardMaterial({ color: 0x281432, roughness: 0.68, metalness: 0.22 });
  const deliveryEdgeMaterial = new THREE.MeshStandardMaterial({ color: 0x70c38e, emissive: 0x30c0b7, emissiveIntensity: 0.12, metalness: 0.4 });

  const supplyPlatform = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 4.9), platformMaterial);
  supplyPlatform.position.set(supplyX, 0.08, 0);
  scene.add(supplyPlatform);

  const supplyOutlineMaterial = new THREE.MeshBasicMaterial({ color: 0x30c0b7 });
  for (const z of [-2.42, 2.42]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(5.05, 0.022, 0.035), supplyOutlineMaterial);
    edge.position.set(supplyX, 0.17, z);
    scene.add(edge);
  }
  for (const x of [supplyX - 2.5, supplyX + 2.5]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.022, 4.9), supplyOutlineMaterial);
    edge.position.set(x, 0.17, 0);
    scene.add(edge);
  }

  const stageOffsets: ReadonlyArray<readonly [number, number]> = [
    [-0.96, -0.96], [0.96, -0.96], [-0.96, 0.96], [0.96, 0.96],
  ];
  const slotGeometry = new THREE.BoxGeometry(1.86, 0.025, 1.86);
  const slotMaterial = new THREE.MeshBasicMaterial({ color: 0x498099, transparent: true, opacity: 0.85 });
  for (const [xOffset, zOffset] of stageOffsets) {
    const slot = new THREE.Mesh(slotGeometry, slotMaterial);
    slot.position.set(supplyX + xOffset, 0.18, zOffset);
    scene.add(slot);
  }

  const deliveryPad = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 2.3), platformMaterial);
  deliveryPad.position.set(deliveryPosition.x, 0.08, deliveryPosition.z);
  scene.add(deliveryPad);
  const deliveryOutline = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.025, 2.34), deliveryEdgeMaterial);
  deliveryOutline.position.set(deliveryPosition.x, 0.18, deliveryPosition.z);
  scene.add(deliveryOutline);

  const siloFrameHalfSpan = 1.82;
  const siloBase = new THREE.Mesh(
    new THREE.BoxGeometry(3.9, 0.2, 3.9),
    new THREE.MeshStandardMaterial({ color: 0x32143f, roughness: 0.5, metalness: 0.3 }),
  );
  siloBase.position.set(siloX, 0.1, siloZ);
  scene.add(siloBase);

  const structureGroup = new THREE.Group();
  scene.add(structureGroup);
  const cratesGroup = new THREE.Group();
  scene.add(cratesGroup);
  let builtCapacity = -1;

  function rebuildSiloStructure(capacity: number) {
    disposeObject3D(structureGroup);
    structureGroup.clear();

    const pillarHeight = capacity * 0.95 + 0.6;
    const pillarGeometry = new THREE.BoxGeometry(0.1, pillarHeight, 0.1);
    const pillarMaterial = new THREE.MeshStandardMaterial({ color: 0x51203d, metalness: 0.55, roughness: 0.36 });
    // Keep the load bay open from the front so the uprights never cover crate faces.
    for (const x of [-siloFrameHalfSpan, siloFrameHalfSpan]) {
      const pillar = new THREE.Mesh(pillarGeometry, pillarMaterial);
      pillar.position.set(siloX + x, pillarHeight / 2, siloZ - siloFrameHalfSpan);
      structureGroup.add(pillar);
    }

    const topBeamMaterial = new THREE.MeshStandardMaterial({ color: 0x852467, roughness: 0.4, metalness: 0.35 });
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(3.84, 0.18, 0.18), topBeamMaterial);
    topBeam.position.set(siloX, pillarHeight + 0.08, siloZ - siloFrameHalfSpan);
    structureGroup.add(topBeam);
    builtCapacity = capacity;
  }

  const groundLabelMaterial = '#30c0b7';
  const supplyLabel = createLabelPlane('SUPPLY / RETURN BAY', groundLabelMaterial, 3.5, 0.58);
  supplyLabel.position.set(supplyX, 0.32, 2.85);
  scene.add(supplyLabel);
  const siloLabel = createLabelPlane('LIFO SILO', '#fd8083', 2.15, 0.46);
  siloLabel.position.set(siloX, 0.24, 2.0);
  scene.add(siloLabel);
  const deliveryLabel = createLabelPlane('MISSION DELIVERY', '#70c38e', 3.0, 0.5);
  deliveryLabel.position.set(deliveryPosition.x + 0.42, 0.3, 3.2);
  scene.add(deliveryLabel);

  // Four-wheel mobile crane truck, with its boom reaching across both cargo endpoints.
  const vehicle = new THREE.Group();
  vehicle.position.copy(truckPosition);
  scene.add(vehicle);

  const chassisMaterial = new THREE.MeshStandardMaterial({ color: 0x32143f, roughness: 0.48, metalness: 0.55 });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.55, 1.34), chassisMaterial);
  chassis.position.set(0, 0.68, 0);
  vehicle.add(chassis);
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.16, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x852467, roughness: 0.4, metalness: 0.55 }),
  );
  deck.position.set(-0.72, 1.02, 0);
  vehicle.add(deck);

  const wheelGeometry = new THREE.CylinderGeometry(0.39, 0.39, 0.3, 18);
  const wheelMaterial = new THREE.MeshStandardMaterial({ color: 0x120d18, roughness: 0.8, metalness: 0.12 });
  const hubGeometry = new THREE.CylinderGeometry(0.18, 0.18, 0.32, 14);
  const hubMaterial = new THREE.MeshStandardMaterial({ color: 0x498099, roughness: 0.36, metalness: 0.6 });
  for (const x of [-1.12, 1.08]) {
    for (const z of [-0.77, 0.77]) {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, 0.39, z);
      vehicle.add(wheel);
      const hub = new THREE.Mesh(hubGeometry, hubMaterial);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(x, 0.39, z + Math.sign(z) * 0.02);
      vehicle.add(hub);
    }
  }

  const cabMaterial = new THREE.MeshStandardMaterial({ color: 0x30c0b7, roughness: 0.32, metalness: 0.28, emissive: 0x30c0b7, emissiveIntensity: 0.06 });
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.14, 1.22), cabMaterial);
  cab.position.set(1.0, 1.28, 0);
  vehicle.add(cab);
  const cabRoof = new THREE.Mesh(
    new THREE.BoxGeometry(1.14, 0.13, 1.28),
    new THREE.MeshStandardMaterial({ color: 0xffd5e3, roughness: 0.4, metalness: 0.16 }),
  );
  cabRoof.position.set(1.0, 1.92, 0);
  vehicle.add(cabRoof);
  const glassMaterial = new THREE.MeshStandardMaterial({ color: 0x12304a, roughness: 0.22, metalness: 0.3, emissive: 0x12304a, emissiveIntensity: 0.22 });
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.62, 0.84), glassMaterial);
  windshield.position.set(1.57, 1.36, 0);
  vehicle.add(windshield);
  for (const z of [-0.625, 0.625]) {
    const sideWindow = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.5, 0.035), glassMaterial);
    sideWindow.position.set(0.99, 1.43, z);
    vehicle.add(sideWindow);
  }
  for (const z of [-0.55, 0.55]) {
    const outrigger = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 1.15), chassisMaterial);
    outrigger.position.set(-0.72, 0.84, z);
    vehicle.add(outrigger);
    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.09, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xf5a623, roughness: 0.5, metalness: 0.3 }),
    );
    foot.position.set(-0.72, 0.11, z + Math.sign(z) * 0.55);
    vehicle.add(foot);
  }

  const turret = new THREE.Mesh(
    new THREE.CylinderGeometry(0.78, 0.82, 0.28, 12),
    new THREE.MeshStandardMaterial({ color: 0xfd8083, roughness: 0.38, metalness: 0.48 }),
  );
  turret.position.set(-0.76, 1.2, 0);
  vehicle.add(turret);

  const pivotLocalPosition = pivotPosition.clone().sub(vehicle.position);
  const pivotSeatBottom = turret.position.y + 0.14;
  const pivotSeat = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, pivotLocalPosition.y - pivotSeatBottom, 0.58),
    chassisMaterial,
  );
  pivotSeat.position.set(
    pivotLocalPosition.x,
    (pivotLocalPosition.y + pivotSeatBottom) / 2,
    pivotLocalPosition.z,
  );
  vehicle.add(pivotSeat);

  const boomRoot = new THREE.Group();
  boomRoot.position.copy(pivotPosition);
  boomRoot.rotation.order = 'YXZ';
  scene.add(boomRoot);

  const hingeMaterial = new THREE.MeshStandardMaterial({ color: 0xf5a623, roughness: 0.3, metalness: 0.72 });
  const hingePin = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.76, 18), hingeMaterial);
  hingePin.rotation.x = Math.PI / 2;
  boomRoot.add(hingePin);
  const hingeFlangeMaterial = new THREE.MeshStandardMaterial({ color: 0x498099, roughness: 0.34, metalness: 0.62 });
  const hingeBoltGeometry = new THREE.CylinderGeometry(0.25, 0.25, 0.12, 18);
  for (const side of [-1, 1]) {
    const flange = new THREE.Mesh(hingeBoltGeometry, hingeFlangeMaterial);
    flange.rotation.x = Math.PI / 2;
    flange.position.z = side * 0.34;
    boomRoot.add(flange);

    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.14, 12), hingeMaterial);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.z = side * 0.43;
    boomRoot.add(bolt);
  }

  const boomMaterial = new THREE.MeshStandardMaterial({ color: 0xfd8083, roughness: 0.36, metalness: 0.5 });
  const boomTrimMaterial = new THREE.MeshStandardMaterial({ color: 0xffc1d4, roughness: 0.34, metalness: 0.38 });
  const beamGeometry = new THREE.BoxGeometry(1, 0.44, 0.5);
  const trimGeometry = new THREE.BoxGeometry(1, 0.07, 0.55);
  const innerBoom = new THREE.Mesh(beamGeometry, boomMaterial);
  boomRoot.add(innerBoom);
  const innerTrim = new THREE.Mesh(trimGeometry, boomTrimMaterial);
  innerTrim.position.y = 0.23;
  boomRoot.add(innerTrim);
  const telescopicBoom = new THREE.Mesh(
    new THREE.BoxGeometry(1, 0.31, 0.37),
    new THREE.MeshStandardMaterial({ color: 0xee227d, roughness: 0.34, metalness: 0.52 }),
  );
  boomRoot.add(telescopicBoom);

  const trolley = new THREE.Group();
  const trolleyBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.74, 0.28, 0.72),
    new THREE.MeshStandardMaterial({ color: 0xf5a623, roughness: 0.34, metalness: 0.48 }),
  );
  trolleyBody.position.y = -0.23;
  trolley.add(trolleyBody);
  const trolleyWheelGeometry = new THREE.CylinderGeometry(0.12, 0.12, 0.15, 10);
  const trolleyWheelMaterial = new THREE.MeshStandardMaterial({ color: 0x180922, metalness: 0.52, roughness: 0.45 });
  for (const x of [-0.22, 0.22]) {
    const wheel = new THREE.Mesh(trolleyWheelGeometry, trolleyWheelMaterial);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.04, 0);
    trolley.add(wheel);
  }
  boomRoot.add(trolley);

  const cable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 1, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd5e3, metalness: 0.68, roughness: 0.35 }),
  );
  scene.add(cable);
  const hook = new THREE.Group();
  const hookBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.24, 0.48),
    new THREE.MeshStandardMaterial({ color: 0xf5a623, roughness: 0.34, metalness: 0.52 }),
  );
  hook.add(hookBlock);
  const hookCurve = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.055, 8, 16, Math.PI * 1.5),
    new THREE.MeshStandardMaterial({ color: 0xffc35d, roughness: 0.3, metalness: 0.65 }),
  );
  hookCurve.position.set(0, -0.28, 0.04);
  hook.add(hookCurve);
  scene.add(hook);

  const motion = new MotionTimeline(prefersReducedMotion);
  const crateVisuals = new Map<number, CrateVisual>();
  const crateMotions = new Map<number, () => void>();
  const deliveredCrates = new Set<number>();
  let cancelCraneMotion: (() => void) | null = null;
  let activeActionId = 0;
  let hasStackSnapshot = false;
  let currentPose: CranePose;

  function siloPosition(index: number): THREE.Vector3 {
    return new THREE.Vector3(siloX, stackBaseY + index * stackStep + crateHeight / 2, siloZ);
  }

  function supplyPosition(index: number): THREE.Vector3 {
    const slot = stageOffsets[index % stageOffsets.length] ?? [0, 0];
    return new THREE.Vector3(supplyX + slot[0], stackBaseY + crateHeight / 2, slot[1]);
  }

  function positionFor(id: number, items: number[], staging: number[]): THREE.Vector3 | undefined {
    const stackIndex = items.indexOf(id);
    if (stackIndex !== -1) return siloPosition(stackIndex);
    const supplyIndex = staging.indexOf(id);
    if (supplyIndex !== -1) return supplyPosition(supplyIndex);
    if (deliveredCrates.has(id)) return deliveryPosition.clone();
    return undefined;
  }

  function poseForCargo(position: THREE.Vector3, cableLength: number): CranePose {
    const dx = position.x - pivotPosition.x;
    const dz = position.z - pivotPosition.z;
    const length = Math.max(Math.hypot(dx, dz), 0.1);
    const hookY = position.y + hookToCrateCenter;
    return {
      heading: Math.atan2(-dz, dx),
      pitch: Math.atan2(hookY + cableLength - pivotPosition.y, length),
      length,
      cableLength,
    };
  }

  function applyCranePose(pose: CranePose): THREE.Vector3 {
    currentPose = { ...pose };
    boomRoot.rotation.set(0, pose.heading, pose.pitch);
    const baseLength = Math.min(pose.length, boomCoreLength);
    const extensionLength = Math.max(0.12, pose.length - boomCoreLength + 0.14);
    innerBoom.scale.set(baseLength, 1, 1);
    innerBoom.position.x = baseLength / 2;
    innerTrim.scale.x = baseLength;
    innerTrim.position.x = baseLength / 2;
    telescopicBoom.scale.x = extensionLength;
    telescopicBoom.position.x = boomCoreLength + extensionLength / 2 - 0.08;
    trolley.position.set(pose.length, 0.02, 0);
    boomRoot.updateMatrixWorld(true);

    const tip = boomRoot.localToWorld(new THREE.Vector3(pose.length, 0, 0));
    cable.position.set(tip.x, tip.y - pose.cableLength / 2, tip.z);
    cable.scale.y = Math.max(pose.cableLength, 0.01);
    hook.position.set(tip.x, tip.y - pose.cableLength, tip.z);
    return hook.position.clone();
  }

  currentPose = poseForCargo(siloPosition(2).add(new THREE.Vector3(0, liftHeight, 0)), shortCable);
  applyCranePose(currentPose);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(sceneTarget);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.enableZoom = true;
  controls.rotateSpeed = 0.68;
  controls.zoomSpeed = 0.82;
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;

  function cameraDistance(direction: THREE.Vector3, aspect = camera.aspect): number {
    const safeAspect = Math.max(aspect, 0.5);
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * safeAspect);
    const cameraDirection = direction.clone().normalize();
    const viewDirection = cameraDirection.clone().negate();
    const cameraRight = new THREE.Vector3(cameraDirection.z, 0, -cameraDirection.x).normalize();
    const cameraUp = cameraRight.clone().cross(viewDirection).normalize();
    const min = new THREE.Vector3(-7.25, 0, -2.65);
    const max = new THREE.Vector3(9.7, 5.8, 3.35);
    let horizontalSpan = 0;
    let verticalSpan = 0;

    for (const x of [min.x, max.x]) {
      for (const y of [min.y, max.y]) {
        for (const z of [min.z, max.z]) {
          const relative = new THREE.Vector3(x, y, z).sub(sceneTarget);
          horizontalSpan = Math.max(horizontalSpan, Math.abs(relative.dot(cameraRight)));
          verticalSpan = Math.max(verticalSpan, Math.abs(relative.dot(cameraUp)));
        }
      }
    }

    const horizontalDistance = horizontalSpan / Math.tan(horizontalFov / 2);
    const verticalDistance = verticalSpan / Math.tan(verticalFov / 2);
    return Math.max(8, horizontalDistance, verticalDistance) * 1.04;
  }

  function updateZoomBounds(fitDistance: number) {
    controls.minDistance = fitDistance * 0.42;
    controls.maxDistance = fitDistance * 2.1;
  }

  const initialDistance = cameraDistance(cameraDirections.yard);
  camera.position.copy(sceneTarget).addScaledVector(cameraDirections.yard, initialDistance);
  camera.lookAt(sceneTarget);
  updateZoomBounds(initialDistance);
  controls.update();

  let previousAspect = camera.aspect;
  let cancelCameraMotion: (() => void) | null = null;
  const onControlsChange = () => requestRender();
  const onControlsStart = () => {
    cancelCameraMotion?.();
    cancelCameraMotion = null;
    onUserOrbit();
  };
  controls.addEventListener('change', onControlsChange);
  controls.addEventListener('start', onControlsStart);

  function setView(view: StackPresetView) {
    cancelCameraMotion?.();
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const destination = new THREE.Spherical().setFromVector3(cameraDirections[view]);
    destination.radius = cameraDistance(cameraDirections[view]);
    destination.phi = THREE.MathUtils.clamp(destination.phi, controls.minPolarAngle, controls.maxPolarAngle);
    updateZoomBounds(destination.radius);
    const deltaTheta = Math.atan2(
      Math.sin(destination.theta - from.theta),
      Math.cos(destination.theta - from.theta),
    );
    const fromTarget = controls.target.clone();

    let cancel = () => {};
    cancel = motion.animate(520, (progress) => {
      const radius = THREE.MathUtils.lerp(from.radius, destination.radius, progress);
      const phi = THREE.MathUtils.lerp(from.phi, destination.phi, progress);
      const theta = from.theta + deltaTheta * progress;
      controls.target.lerpVectors(fromTarget, sceneTarget, progress);
      const offset = new THREE.Vector3().setFromSpherical(new THREE.Spherical(radius, phi, theta));
      camera.position.copy(controls.target).add(offset);
      camera.lookAt(controls.target);
      controls.update();
    }, () => {
      if (cancelCameraMotion === cancel) cancelCameraMotion = null;
    }, easeInOutCubic);
    cancelCameraMotion = cancel;
    requestRender();
  }

  function zoomBy(factor: number) {
    cancelCameraMotion?.();
    const offset = camera.position.clone().sub(controls.target);
    const direction = offset.clone().normalize();
    const fromDistance = offset.length();
    const targetDistance = THREE.MathUtils.clamp(
      fromDistance * factor,
      controls.minDistance,
      controls.maxDistance,
    );
    if (Math.abs(targetDistance - fromDistance) < 0.01) return;

    let cancel = () => {};
    cancel = motion.animate(240, (progress) => {
      const distance = THREE.MathUtils.lerp(fromDistance, targetDistance, progress);
      camera.position.copy(controls.target).addScaledVector(direction, distance);
      camera.lookAt(controls.target);
      controls.update();
    }, () => {
      if (cancelCameraMotion === cancel) cancelCameraMotion = null;
    }, easeInOutCubic);
    cancelCameraMotion = cancel;
    requestRender();
  }

  function refitCamera(aspect: number) {
    const direction = camera.position.clone().sub(controls.target).normalize();
    const currentDistance = camera.position.distanceTo(controls.target);
    const previousFit = cameraDistance(direction, previousAspect);
    const nextFit = cameraDistance(direction, aspect);
    const zoomRatio = currentDistance / previousFit;
    updateZoomBounds(nextFit);
    const nextDistance = THREE.MathUtils.clamp(nextFit * zoomRatio, controls.minDistance, controls.maxDistance);
    camera.position.copy(controls.target).addScaledVector(direction, nextDistance);
    camera.lookAt(controls.target);
    previousAspect = aspect;
    controls.update();
  }

  function cancelCrateMotion(id: number) {
    crateMotions.get(id)?.();
    crateMotions.delete(id);
  }

  function animateCrateTo(id: number, visual: CrateVisual, target: THREE.Vector3, duration = 380) {
    cancelCrateMotion(id);
    if (prefersReducedMotion || !hasStackSnapshot || visual.position.distanceTo(target) < 0.015) {
      visual.position.copy(target);
      visual.rotation.set(0, 0, 0);
      return;
    }
    const start = visual.position.clone();
    let cancel = () => {};
    cancel = motion.animate(duration, (progress) => {
      visual.position.lerpVectors(start, target, progress);
      visual.position.y += Math.sin(progress * Math.PI) * 0.12;
      visual.rotation.z = Math.sin(progress * Math.PI) * 0.025;
    }, () => {
      if (crateMotions.get(id) === cancel) crateMotions.delete(id);
      visual.position.copy(target);
      visual.rotation.set(0, 0, 0);
    }, easeOutCubic);
    crateMotions.set(id, cancel);
  }

  function moveCrateWithCrane(
    id: number,
    visual: CrateVisual,
    destination: THREE.Vector3,
    actionId: number,
  ) {
    cancelCrateMotion(id);
    const source = visual.position.clone();
    if (prefersReducedMotion) {
      visual.position.copy(destination);
      visual.rotation.set(0, 0, 0);
      applyCranePose(poseForCargo(destination.clone().add(new THREE.Vector3(0, liftHeight, 0)), shortCable));
      return;
    }

    const highSource = source.clone().add(new THREE.Vector3(0, liftHeight, 0));
    const highDestination = destination.clone().add(new THREE.Vector3(0, liftHeight, 0));
    const pickupHigh = poseForCargo(highSource, shortCable);
    const pickupLow = poseForCargo(source, loweredCable);
    const placementHigh = poseForCargo(highDestination, shortCable);
    const placementLow = poseForCargo(destination, loweredCable);
    const departurePose = { ...currentPose };
    const offset = new THREE.Vector3();

    function cratePositionFromHook(pose: CranePose): THREE.Vector3 {
      const hookPosition = applyCranePose(pose);
      return hookPosition.add(new THREE.Vector3(0, -hookToCrateCenter, 0));
    }

    function segment(progress: number, start: number, end: number): number {
      return easeSegment((progress - start) / (end - start));
    }

    let cancel = () => {};
    cancel = motion.animate(1720, (progress) => {
      if (progress < 0.22) {
        const amount = segment(progress, 0, 0.22);
        applyCranePose(lerpPose(departurePose, pickupHigh, amount));
        visual.position.copy(source);
      } else if (progress < 0.38) {
        const amount = segment(progress, 0.22, 0.38);
        applyCranePose(lerpPose(pickupHigh, pickupLow, amount));
        visual.position.copy(source);
      } else if (progress < 0.53) {
        const amount = segment(progress, 0.38, 0.53);
        const pose = lerpPose(pickupLow, pickupHigh, amount);
        visual.position.copy(cratePositionFromHook(pose));
      } else if (progress < 0.82) {
        const amount = segment(progress, 0.53, 0.82);
        const cargo = offset.lerpVectors(highSource, highDestination, amount);
        cargo.y += Math.sin(amount * Math.PI) * 0.3;
        applyCranePose(poseForCargo(cargo, shortCable));
        visual.position.copy(cargo);
      } else if (progress < 0.95) {
        const amount = segment(progress, 0.82, 0.95);
        const pose = lerpPose(placementHigh, placementLow, amount);
        visual.position.copy(cratePositionFromHook(pose));
      } else {
        const amount = segment(progress, 0.95, 1);
        applyCranePose(lerpPose(placementLow, placementHigh, amount));
        visual.position.copy(destination);
      }
      visual.rotation.z = progress < 0.82 && progress > 0.38 ? Math.sin(progress * Math.PI * 4) * 0.018 : 0;
    }, () => {
      if (activeActionId === actionId) cancelCraneMotion = null;
      visual.position.copy(destination);
      visual.rotation.set(0, 0, 0);
      applyCranePose(placementHigh);
      requestRender();
    }, easeInOutCubic);
    cancelCraneMotion = cancel;
  }

  function updateTopHighlight(items: number[], staging: number[]) {
    const topId = items.at(-1);
    const stagingId = staging.at(-1);
    for (const [id, visual] of crateVisuals) {
      const selected = id === topId || id === stagingId || deliveredCrates.has(id);
      visual.userData.body.material.emissiveIntensity = selected ? 0.11 : 0.035;
    }
  }

  function parkCrane(items: number[], actionId: number) {
    const topIndex = Math.max(0, items.length - 1);
    const target = poseForCargo(siloPosition(topIndex).add(new THREE.Vector3(0, liftHeight, 0)), shortCable);
    if (prefersReducedMotion) {
      applyCranePose(target);
      return;
    }

    const start = { ...currentPose };
    let cancel = () => {};
    cancel = motion.animate(460, (progress) => {
      applyCranePose(lerpPose(start, target, progress));
    }, () => {
      if (activeActionId === actionId) cancelCraneMotion = null;
      applyCranePose(target);
    }, easeInOutCubic);
    cancelCraneMotion = cancel;
  }

  function setStack(items: number[], staging: number[], capacity: number, action: StackSceneAction) {
    if (capacity !== builtCapacity) rebuildSiloStructure(capacity);

    const isNewAction = action.id > activeActionId;
    if (isNewAction) {
      activeActionId = action.id;
      cancelCraneMotion?.();
      cancelCraneMotion = null;
    }

    if (isNewAction && action.kind === 'pop' && action.delivered && action.crateId !== undefined) {
      deliveredCrates.add(action.crateId);
    }
    for (const id of [...items, ...staging]) deliveredCrates.delete(id);

    for (const [id, cancel] of crateMotions) {
      cancel();
      crateMotions.delete(id);
    }

    const transferId = isNewAction && (action.kind === 'push' || action.kind === 'pop')
      ? action.crateId
      : undefined;
    const desiredIds = new Set([...items, ...staging, ...deliveredCrates]);
    for (const id of desiredIds) {
      if (crateVisuals.has(id)) continue;
      const visual = createCrateVisual(id);
      const position = positionFor(id, items, staging) ?? deliveryPosition;
      visual.position.copy(position);
      cratesGroup.add(visual);
      crateVisuals.set(id, visual);
    }

    for (const [id, visual] of crateVisuals) {
      const target = positionFor(id, items, staging);
      if (!target) {
        cancelCrateMotion(id);
        cratesGroup.remove(visual);
        disposeObject3D(visual);
        crateVisuals.delete(id);
        continue;
      }
      if (id === transferId && action.crateId !== undefined) continue;
      animateCrateTo(id, visual, target, action.kind === 'settle' ? 480 : 360);
    }

    if (transferId !== undefined && action.crateId !== undefined) {
      const visual = crateVisuals.get(transferId);
      const destination = positionFor(transferId, items, staging);
      if (visual && destination) moveCrateWithCrane(transferId, visual, destination, action.id);
    } else if (isNewAction && action.kind === 'settle') {
      parkCrane(items, action.id);
    }

    updateTopHighlight(items, staging);
    hasStackSnapshot = true;
    requestRender();
  }

  return {
    tick(timeMs) {
      const motionActive = motion.tick(timeMs);
      const controlsActive = controls.update();
      return motionActive || controlsActive;
    },
    onResize: refitCamera,
    setStack,
    setView,
    zoomBy,
    dispose() {
      cancelCraneMotion?.();
      cancelCameraMotion?.();
      controls.removeEventListener('change', onControlsChange);
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      for (const cancel of crateMotions.values()) cancel();
      crateMotions.clear();
      motion.clear();
    },
  };
}

export default function StackScene({ items, staging, capacity, action }: StackSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<StackCameraView>('yard');
  const [zoomRequest, setZoomRequest] = useState({ id: 0, factor: 1 });
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const mountedViewEffect = useRef(false);

  const controllerRef = useThreeScene(hostRef, (context) => buildStackScene(context, () => setView('orbit')), {
    background: '#1f0d2b',
    fov: 38,
    cameraPosition: [1.15, 7.2, 15.5],
    lookAt: [sceneTarget.x, sceneTarget.y, sceneTarget.z],
    onWebGLStatusChange: setWebglUnavailable,
  });

  useEffect(() => {
    controllerRef.current?.setStack(items, staging, capacity, action);
  }, [items, staging, capacity, action, controllerRef]);

  useEffect(() => {
    if (!mountedViewEffect.current) {
      mountedViewEffect.current = true;
      return;
    }
    if (view !== 'orbit') controllerRef.current?.setView(view);
  }, [view, controllerRef]);

  useEffect(() => {
    if (zoomRequest.id > 0) controllerRef.current?.zoomBy(zoomRequest.factor);
  }, [zoomRequest, controllerRef]);

  function requestZoom(factor: number) {
    setView('orbit');
    setZoomRequest((request) => ({ id: request.id + 1, factor }));
  }

  return (
    <>
      <div
        className="stack-scene"
        ref={hostRef}
        data-webgl={webglUnavailable ? 'unavailable' : 'available'}
        aria-hidden="true"
      />
      {!webglUnavailable && (
        <>
          <div className="stack-camera-controls" role="group" aria-label="Crane camera and zoom controls">
            {cameraViews.map((cameraView) => (
              <button
                aria-pressed={view === cameraView.id}
                className="stack-camera-button"
                key={cameraView.id}
                onClick={() => setView(cameraView.id)}
                type="button"
              >
                {cameraView.label}
              </button>
            ))}
            <span className="stack-camera-divider" aria-hidden="true" />
            <button className="stack-camera-button stack-camera-zoom" onClick={() => requestZoom(1.25)} aria-label="Zoom out" type="button">−</button>
            <button className="stack-camera-button stack-camera-zoom" onClick={() => requestZoom(0.8)} aria-label="Zoom in" type="button">+</button>
          </div>
          <span className="stack-camera-hint" aria-hidden="true">Drag to rotate · wheel or pinch to zoom</span>
        </>
      )}
      {webglUnavailable && (
        <div className="webgl-fallback" role="status">
          3D scene unavailable. Use the accessible crane controls below to operate the stack.
        </div>
      )}
    </>
  );
}
