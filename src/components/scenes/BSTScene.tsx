import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import type { BstNode, BstTerminal } from '../../games/bst/bst';
import { disposeObject3D, useThreeScene } from './useThreeScene';
import type { SceneContext } from './useThreeScene';
import { easeInOutCubic, easeOutCubic, MotionTimeline } from './motion';

export type BSTSceneAction = {
  id: number;
  kind: 'idle' | 'insert' | 'search' | 'delete' | 'restore' | 'rejected';
  value?: number;
  accepted: boolean;
  path: number[];
  terminal?: BstTerminal;
  deletionCase?: 'leaf' | 'one-child' | 'two-children' | 'missing';
  successorPath?: number[];
  successorValue?: number;
};

type BSTSceneProps = {
  root: BstNode | null;
  action: BSTSceneAction;
  onWebGLStatusChange?: (unavailable: boolean) => void;
};

type CameraView = 'front' | 'side' | 'top' | 'orbit';

type NodePoint = {
  value: number;
  depth: number;
  position: THREE.Vector3;
};

type NodeVisual = {
  group: THREE.Group;
  body: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
  halo: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  ring: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  label: THREE.Sprite;
  materials: THREE.Material[];
};

type EdgeVisual = {
  mesh: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  material: THREE.MeshBasicMaterial;
};

type SceneController = {
  setTree: (root: BstNode | null, action: BSTSceneAction) => void;
  setView: (view: Exclude<CameraView, 'orbit'>) => void;
  zoomBy: (factor: number) => void;
  tick: (timeMs: number) => boolean;
  onResize: (aspect: number) => void;
  dispose: () => void;
};

const NODE_RADIUS = 0.55;
const NODE_GAP = 1.55;
const LEVEL_GAP = 1.65;
const DEPTH_OFFSET = 0.46;

const COLORS = {
  background: 0x1d0d26,
  inactive: 0x153c48,
  inactiveGlow: 0x176070,
  muted: 0x3b4658,
  route: 0x34c5bc,
  coral: 0xff7788,
  amber: 0xffc56a,
  panel: 0x281632,
};
const SEARCH_FLASH_COLOR = new THREE.Color(0xff1735);

function collectTree(root: BstNode | null): { nodes: NodePoint[]; edges: Array<[number, number]> } {
  if (!root) return { nodes: [], edges: [] };

  const ordered: Array<{ node: BstNode; depth: number }> = [];
  const edges: Array<[number, number]> = [];
  let rootRank = 0;

  function visit(node: BstNode | null, depth: number) {
    if (!node) return;
    visit(node.left, depth + 1);
    if (node === root) rootRank = ordered.length;
    ordered.push({ node, depth });
    if (node.left) edges.push([node.value, node.left.value]);
    if (node.right) edges.push([node.value, node.right.value]);
    visit(node.right, depth + 1);
  }

  visit(root, 0);
  const nodes = ordered.map(({ node, depth }, index) => ({
    value: node.value,
    depth,
    position: new THREE.Vector3((index - rootRank) * NODE_GAP, 2.25 - depth * LEVEL_GAP, depth * DEPTH_OFFSET),
  }));
  return { nodes, edges };
}

function makeValueLabel(value: number): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.beginPath();
    context.arc(128, 128, 116, 0, Math.PI * 2);
    context.fillStyle = '#07161d';
    context.fill();
    context.lineWidth = 6;
    context.strokeStyle = '#388b91';
    context.stroke();
    context.font = '700 78px DM Mono, Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#fff5f7';
    context.fillText(String(value), 128, 130, 210);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.84, 0.84, 1);
  // Keep the circular value badge centered and camera-facing at every scene angle.
  sprite.position.set(0, 0, 0);
  sprite.renderOrder = 12;
  return sprite;
}

function makeCelestialSealTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const context = canvas.getContext('2d');
  if (!context) return new THREE.CanvasTexture(canvas);

  const center = 512;
  const pale = '#e9e1ff';
  const lavender = '#c7adff';
  const cyan = '#78e9f2';
  const drawCircle = (radius: number) => {
    context.beginPath();
    context.arc(center, center, radius, 0, Math.PI * 2);
  };
  const drawPolygon = (x: number, y: number, radius: number, sides: number, rotation = -Math.PI / 2) => {
    context.beginPath();
    for (let index = 0; index < sides; index += 1) {
      const angle = rotation + (index * Math.PI * 2) / sides;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (index === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
  };

  context.save();
  context.beginPath();
  context.arc(center, center, 496, 0, Math.PI * 2);
  context.clip();

  const nebula = context.createRadialGradient(center, center, 80, center, center, 496);
  nebula.addColorStop(0, 'rgba(78, 42, 139, 0.18)');
  nebula.addColorStop(0.48, 'rgba(29, 81, 143, 0.13)');
  nebula.addColorStop(0.82, 'rgba(95, 34, 133, 0.16)');
  nebula.addColorStop(1, 'rgba(20, 9, 33, 0)');
  context.fillStyle = nebula;
  context.fillRect(0, 0, canvas.width, canvas.height);

  // Fixed star positions keep the seal identical on every mount and avoid per-frame work.
  let seed = 0x51a17;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let index = 0; index < 190; index += 1) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * 470;
    const x = center + Math.cos(angle) * radius;
    const y = center + Math.sin(angle) * radius;
    const size = random() > 0.93 ? 2.8 : 0.9 + random() * 1.5;
    context.globalAlpha = 0.18 + random() * 0.36;
    context.fillStyle = random() > 0.58 ? cyan : pale;
    context.shadowColor = 'rgba(104, 120, 255, 0.9)';
    context.shadowBlur = 7;
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
  context.shadowColor = 'rgba(176, 143, 255, 1)';
  context.shadowBlur = 32;

  // Fine concentric borders and radial marks form the outer seal.
  for (const [radius, color, width] of [[474, pale, 3], [461, lavender, 1.5], [438, cyan, 1.4], [423, pale, 2.5], [276, lavender, 2], [260, cyan, 1.5]] as const) {
    drawCircle(radius);
    context.strokeStyle = color;
    context.lineWidth = width;
    context.globalAlpha = radius > 400 ? 0.86 : 0.72;
    context.stroke();
  }
  context.globalAlpha = 0.54;
  for (let index = 0; index < 96; index += 1) {
    const angle = (index * Math.PI * 2) / 96;
    const inner = index % 4 === 0 ? 424 : 430;
    const outer = 450;
    context.beginPath();
    context.moveTo(center + Math.cos(angle) * inner, center + Math.sin(angle) * inner);
    context.lineTo(center + Math.cos(angle) * outer, center + Math.sin(angle) * outer);
    context.strokeStyle = index % 4 === 0 ? cyan : pale;
    context.lineWidth = index % 4 === 0 ? 2 : 1;
    context.stroke();
  }

  // Small etched marks suggest the ornamental writing band without adding legible text.
  for (let index = 0; index < 48; index += 1) {
    const angle = (index * Math.PI * 2) / 48;
    context.save();
    context.translate(center + Math.cos(angle) * 347, center + Math.sin(angle) * 347);
    context.rotate(angle + Math.PI / 2);
    context.strokeStyle = index % 3 === 0 ? cyan : lavender;
    context.lineWidth = 2.4;
    context.globalAlpha = 0.64;
    context.beginPath();
    context.moveTo(-10, 11);
    context.lineTo(0, -13);
    context.lineTo(10, 11);
    context.moveTo(-6, 2);
    context.lineTo(6, 2);
    if (index % 2 === 0) {
      context.moveTo(0, -3);
      context.lineTo(0, 12);
    }
    context.stroke();
    context.restore();
  }

  // Four matching medallions sit at the compass points around the central geometry.
  for (let index = 0; index < 4; index += 1) {
    const angle = -Math.PI / 2 + (index * Math.PI) / 2;
    const x = center + Math.cos(angle) * 355;
    const y = center + Math.sin(angle) * 355;
    context.globalAlpha = 0.86;
    context.beginPath();
    context.arc(x, y, 60, 0, Math.PI * 2);
    context.strokeStyle = pale;
    context.lineWidth = 4;
    context.stroke();
    context.beginPath();
    context.arc(x, y, 49, 0, Math.PI * 2);
    context.strokeStyle = index % 2 === 0 ? cyan : lavender;
    context.lineWidth = 2.5;
    context.stroke();
    drawPolygon(x, y, 31, index % 2 === 0 ? 6 : 5);
    context.strokeStyle = pale;
    context.lineWidth = 2.8;
    context.stroke();
    for (let corner = 0; corner < 6; corner += 1) {
      const a = -Math.PI / 2 + (corner * Math.PI) / 3;
      const b = a + (corner % 2 === 0 ? (2 * Math.PI) / 3 : Math.PI);
      context.beginPath();
      context.moveTo(x + Math.cos(a) * 31, y + Math.sin(a) * 31);
      context.lineTo(x + Math.cos(b) * 31, y + Math.sin(b) * 31);
      context.strokeStyle = index % 2 === 0 ? lavender : cyan;
      context.lineWidth = 1.8;
      context.stroke();
    }
    context.globalAlpha = 0.52;
    context.beginPath();
    context.moveTo(center + Math.cos(angle) * 270, center + Math.sin(angle) * 270);
    context.lineTo(center + Math.cos(angle) * 294, center + Math.sin(angle) * 294);
    context.lineTo(x - Math.cos(angle) * 63, y - Math.sin(angle) * 63);
    context.strokeStyle = index % 2 === 0 ? cyan : lavender;
    context.lineWidth = 2.2;
    context.stroke();
  }

  // Interlocking polygons and star paths echo the reference's central mandala.
  context.globalAlpha = 0.76;
  drawCircle(235);
  context.strokeStyle = pale;
  context.lineWidth = 3;
  context.stroke();
  drawCircle(214);
  context.strokeStyle = lavender;
  context.lineWidth = 2;
  context.stroke();
  drawPolygon(center, center, 194, 6);
  context.strokeStyle = cyan;
  context.lineWidth = 3;
  context.stroke();
  const vertices = Array.from({ length: 6 }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / 3;
    return { x: center + Math.cos(angle) * 190, y: center + Math.sin(angle) * 190 };
  });
  for (const offset of [2, 3, 4]) {
    context.beginPath();
    vertices.forEach((point, index) => {
      const next = vertices[(index + offset) % vertices.length];
      if (index === 0) context.moveTo(point.x, point.y);
      context.lineTo(next.x, next.y);
    });
    context.closePath();
    context.strokeStyle = offset === 3 ? pale : lavender;
    context.lineWidth = offset === 3 ? 3.2 : 1.8;
    context.stroke();
  }
  context.save();
  context.translate(center, center);
  for (const rotation of [0, Math.PI / 4]) {
    context.save();
    context.rotate(rotation);
    context.strokeStyle = rotation === 0 ? lavender : pale;
    context.lineWidth = 2;
    context.strokeRect(-136, -136, 272, 272);
    context.restore();
  }
  context.restore();
  for (let index = 0; index < 6; index += 1) {
    const angle = -Math.PI / 2 + (index * Math.PI) / 3;
    const x = center + Math.cos(angle) * 126;
    const y = center + Math.sin(angle) * 126;
    context.beginPath();
    context.arc(x, y, 6, 0, Math.PI * 2);
    context.fillStyle = index % 2 === 0 ? cyan : pale;
    context.fill();
  }

  // A few bright stars finish the celestial field while leaving the tree dominant.
  for (const [x, y, size] of [[512, 32, 7], [990, 512, 6], [512, 992, 7], [34, 512, 6], [211, 211, 4], [812, 236, 4], [786, 810, 5], [228, 800, 4]] as const) {
    context.globalAlpha = 0.82;
    context.fillStyle = cyan;
    context.shadowColor = 'rgba(95, 224, 255, 0.95)';
    context.shadowBlur = 22;
    context.beginPath();
    context.moveTo(x, y - size * 2.2);
    context.lineTo(x + size * 0.48, y - size * 0.48);
    context.lineTo(x + size * 2.2, y);
    context.lineTo(x + size * 0.48, y + size * 0.48);
    context.lineTo(x, y + size * 2.2);
    context.lineTo(x - size * 0.48, y + size * 0.48);
    context.lineTo(x - size * 2.2, y);
    context.lineTo(x - size * 0.48, y - size * 0.48);
    context.closePath();
    context.fill();
  }
  context.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function loadBurstArtwork() {
  const canvas = document.createElement('canvas');
  const image = new Image();
  image.onload = () => {
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(image, 0, 0);
    // Key out the white matte once, including the antialiased edges of thin rays.
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const white = Math.min(data[i], data[i + 1], data[i + 2]);
      if (white <= 90) continue;
      const alpha = Math.min(1, (255 - white) / 200);
      data[i + 3] *= alpha;
      if (alpha > 0) {
        for (let c = i; c < i + 3; c++) data[c] = 255 - (255 - data[c]) / alpha;
      }
    }
    context.putImageData(pixels, 0, 0);
  };
  image.src = '/bst-explosion.png';
  return canvas;
}
function makeSearchBurst(position: THREE.Vector3, artwork: HTMLCanvasElement): { group: THREE.Group; sprite: THREE.Sprite } {
  const group = new THREE.Group();
  group.position.copy(position);
  const map = new THREE.CanvasTexture(artwork);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map,
    transparent: true,
    opacity: 0.96,
    depthTest: false,
    depthWrite: false,
  }));
  sprite.scale.set(0.12, 0.12, 1);
  sprite.renderOrder = 14;
  group.add(sprite);
  return { group, sprite };
}

function makeEmptyLabel(): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const context = canvas.getContext('2d');
  if (context) {
    context.font = '700 36px DM Mono, Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#ffdbe1';
    context.fillText('EMPTY', 160, 37, 300);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false }));
  sprite.scale.set(1.12, 0.25, 1);
  sprite.position.z = 0.12;
  sprite.renderOrder = 13;
  return sprite;
}

function createNodeVisual(value: number): NodeVisual {
  const group = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.inactive,
    emissive: COLORS.inactiveGlow,
    emissiveIntensity: 0.25,
    metalness: 0.55,
    roughness: 0.32,
    transparent: true,
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(NODE_RADIUS, 28, 20), bodyMaterial);
  group.add(body);

  const haloMaterial = new THREE.MeshBasicMaterial({ color: COLORS.route, transparent: true, opacity: 0.075, depthWrite: false });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(NODE_RADIUS * 1.33, 24, 16), haloMaterial);
  group.add(halo);

  const ringMaterial = new THREE.MeshBasicMaterial({ color: COLORS.inactiveGlow, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(NODE_RADIUS * 1.13, 0.052, 8, 48), ringMaterial);
  ring.renderOrder = 11;
  group.add(ring);

  const label = makeValueLabel(value);
  group.add(label);
  return { group, body, halo, ring, label, materials: [bodyMaterial, haloMaterial, ringMaterial, label.material] };
}

function getOpacityMaterial(material: THREE.Material): THREE.Material & { opacity: number } {
  return material as THREE.Material & { opacity: number };
}

function setNodeOpacity(visual: NodeVisual, opacity: number) {
  visual.body.material.opacity = opacity;
  visual.label.material.opacity = opacity;
  visual.ring.material.opacity = 0.9 * opacity;
  visual.halo.material.opacity = (visual.halo.userData.baseOpacity ?? 0.055) * opacity;
}

function setNodeTone(visual: NodeVisual, tone: 'idle' | 'route' | 'target' | 'successor' | 'rejected') {
  const colors = {
    idle: { body: COLORS.inactive, glow: COLORS.inactiveGlow, ring: COLORS.inactiveGlow, halo: 0.055 },
    route: { body: 0x146b70, glow: COLORS.route, ring: COLORS.route, halo: 0.14 },
    target: { body: 0x79334a, glow: COLORS.coral, ring: COLORS.coral, halo: 0.2 },
    successor: { body: 0x725235, glow: COLORS.amber, ring: COLORS.amber, halo: 0.18 },
    rejected: { body: 0x5b243b, glow: COLORS.coral, ring: COLORS.coral, halo: 0.12 },
  }[tone];
  visual.body.material.color.setHex(colors.body);
  visual.body.material.emissive.setHex(colors.glow);
  visual.body.material.emissiveIntensity = tone === 'idle' ? 0.25 : 0.42;
  visual.ring.material.color.setHex(colors.ring);
  visual.halo.material.color.setHex(colors.glow);
  visual.halo.material.opacity = colors.halo;
  visual.halo.userData.baseOpacity = colors.halo;
  visual.ring.scale.setScalar(tone === 'target' || tone === 'successor' ? 1.1 : 1);
}

function addCylinderBetween(mesh: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>, start: THREE.Vector3, end: THREE.Vector3) {
  const direction = end.clone().sub(start);
  const length = Math.max(direction.length(), 0.001);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.scale.y = length;
}

function buildBstScene(context: SceneContext, onUserOrbit: () => void): SceneController {
  const { scene, camera, renderer, requestRender, prefersReducedMotion } = context;
  scene.background = new THREE.Color(COLORS.background);

  const ambient = new THREE.HemisphereLight(0xecd6ff, 0x100918, 1.65);
  scene.add(ambient);
  const key = new THREE.DirectionalLight(0x96f4ec, 2.3);
  key.position.set(-4, 7, 9);
  scene.add(key);
  const fill = new THREE.PointLight(0xff7184, 15, 18, 2);
  fill.position.set(5, 2, 4);
  scene.add(fill);

  const nodes = new Map<number, NodeVisual>();
  const edges = new Map<string, EdgeVisual>();
  const routePulse = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xff203e, transparent: true, opacity: 0.96 }),
  );
  routePulse.visible = false;
  const pulseGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xff1638, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  routePulse.add(pulseGlow);
  scene.add(routePulse);

  const socket = new THREE.Group();
  const socketRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.39, 0.035, 7, 36),
    new THREE.MeshBasicMaterial({ color: COLORS.coral, transparent: true, opacity: 0.95 }),
  );
  socket.add(socketRing);
  const socketFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.31, 32),
    new THREE.MeshBasicMaterial({ color: 0x270f1c, transparent: true, opacity: 0.82, side: THREE.DoubleSide }),
  );
  socketFace.position.z = -0.02;
  socket.add(socketFace);
  socket.add(makeEmptyLabel());
  socket.visible = false;
  scene.add(socket);

  const motion = new MotionTimeline(prefersReducedMotion);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !prefersReducedMotion;
  controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.enableZoom = true;
  controls.zoomSpeed = 0.72;
  controls.rotateSpeed = 0.62;
  controls.minPolarAngle = 0.24;
  controls.maxPolarAngle = Math.PI - 0.24;
  controls.minAzimuthAngle = -Math.PI + 0.15;
  controls.maxAzimuthAngle = Math.PI - 0.15;

  let bounds = { min: new THREE.Vector3(-7.6, -3.65, -0.2), max: new THREE.Vector3(7.6, 2.95, 4.1) };
  const target = new THREE.Vector3(0, -0.2, 1.15);
  const sealMaterial = new THREE.SpriteMaterial({
    map: makeCelestialSealTexture(),
    color: 0xffffff,
    transparent: true,
    opacity: 0.76,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const seal = new THREE.Sprite(sealMaterial);
  seal.position.copy(target);
  seal.scale.set(15, 15, 1);
  seal.renderOrder = -10;
  scene.add(seal);
  let lastSealFrame: number | null = null;
  let previousAspect = camera.aspect || 1.7;
  let lastActionId = -1;
  let hasSnapshot = false;
  let cancelTreeMotion: (() => void) | null = null;
  let cancelCameraMotion: (() => void) | null = null;
  const artwork = prefersReducedMotion ? null : loadBurstArtwork();
  let activeBurst: THREE.Group | null = null;
  let pulsePoints: THREE.Vector3[] = [];

  function cameraDistance(direction: THREE.Vector3, aspect = camera.aspect): number {
    const verticalFov = THREE.MathUtils.degToRad(camera.fov);
    const safeAspect = Math.max(aspect, 0.45);
    const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * safeAspect);
    const cameraDirection = direction.clone().normalize();
    const viewDirection = cameraDirection.clone().negate();
    let cameraRight = new THREE.Vector3(cameraDirection.z, 0, -cameraDirection.x);
    if (cameraRight.lengthSq() < 0.001) cameraRight.set(1, 0, 0);
    cameraRight.normalize();
    const cameraUp = cameraRight.clone().cross(viewDirection).normalize();
    let horizontalSpan = 0;
    let verticalSpan = 0;
    for (const x of [bounds.min.x, bounds.max.x]) {
      for (const y of [bounds.min.y, bounds.max.y]) {
        for (const z of [bounds.min.z, bounds.max.z]) {
          const relative = new THREE.Vector3(x, y, z).sub(target);
          horizontalSpan = Math.max(horizontalSpan, Math.abs(relative.dot(cameraRight)));
          verticalSpan = Math.max(verticalSpan, Math.abs(relative.dot(cameraUp)));
        }
      }
    }
    return Math.max(8, horizontalSpan / Math.tan(horizontalFov / 2), verticalSpan / Math.tan(verticalFov / 2)) * 1.4;
  }

  const directions: Record<Exclude<CameraView, 'orbit'>, THREE.Vector3> = {
    front: new THREE.Vector3(0, 0.035, 1).normalize(),
    side: new THREE.Vector3(0.68, 0.16, 0.72).normalize(),
    top: new THREE.Vector3(0.08, 0.72, 0.69).normalize(),
  };
  function updateZoomBounds(distance: number) {
    controls.minDistance = distance * 0.76;
    controls.maxDistance = distance * 1.72;
  }

  function fitSealToView() {
    const distance = camera.position.distanceTo(controls.target);
    const visibleHeight = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const visibleWidth = visibleHeight * Math.max(camera.aspect, 0.01);
    const visibleArtworkRatio = 497 / 512;
    const maxSealDiameter = Math.min(visibleHeight * 0.9, visibleWidth * 0.94) / visibleArtworkRatio;
    seal.scale.setScalar(maxSealDiameter);
  }

  function setCameraUp(direction: THREE.Vector3) {
    camera.up.set(0, Math.abs(direction.y) > 0.94 ? 0 : 1, Math.abs(direction.y) > 0.94 ? -1 : 0);
  }

  const initialDirection = directions.front;
  camera.position.copy(target).addScaledVector(initialDirection, cameraDistance(initialDirection));
  setCameraUp(initialDirection);
  camera.lookAt(target);
  controls.target.copy(target);
  updateZoomBounds(camera.position.distanceTo(target));
  controls.update();

  const onControlsChange = () => requestRender();
  const onControlsStart = () => {
    cancelCameraMotion?.();
    cancelCameraMotion = null;
    onUserOrbit();
  };
  controls.addEventListener('change', onControlsChange);
  controls.addEventListener('start', onControlsStart);

  function setView(view: Exclude<CameraView, 'orbit'>) {
    cancelCameraMotion?.();
    const direction = directions[view];
    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const destination = new THREE.Spherical().setFromVector3(direction.clone());
    destination.radius = cameraDistance(direction);
    destination.phi = THREE.MathUtils.clamp(destination.phi, controls.minPolarAngle, controls.maxPolarAngle);
    updateZoomBounds(destination.radius);
    const deltaTheta = Math.atan2(Math.sin(destination.theta - from.theta), Math.cos(destination.theta - from.theta));
    const fromTarget = controls.target.clone();
    setCameraUp(direction);
    let cancel = () => {};
    cancel = motion.animate(480, (progress) => {
      const radius = THREE.MathUtils.lerp(from.radius, destination.radius, progress);
      const phi = THREE.MathUtils.lerp(from.phi, destination.phi, progress);
      const theta = from.theta + deltaTheta * progress;
      controls.target.lerpVectors(fromTarget, target, progress);
      const offset = new THREE.Vector3().setFromSpherical(new THREE.Spherical(radius, phi, theta));
      camera.position.copy(controls.target).add(offset);
      camera.lookAt(controls.target);
      controls.update();
      fitSealToView();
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
    const startDistance = offset.length();
    const endDistance = THREE.MathUtils.clamp(startDistance * factor, controls.minDistance, controls.maxDistance);
    if (Math.abs(endDistance - startDistance) < 0.01) return;
    let cancel = () => {};
    cancel = motion.animate(220, (progress) => {
      const distance = THREE.MathUtils.lerp(startDistance, endDistance, progress);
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
    const previousFitDistance = cameraDistance(direction, previousAspect);
    const nextFitDistance = cameraDistance(direction, aspect);
    const zoomRatio = currentDistance / previousFitDistance;
    updateZoomBounds(nextFitDistance);
    const nextDistance = THREE.MathUtils.clamp(nextFitDistance * zoomRatio, controls.minDistance, controls.maxDistance);
    camera.position.copy(controls.target).addScaledVector(direction, nextDistance);
    camera.lookAt(controls.target);
    previousAspect = aspect;
    controls.update();
    fitSealToView();
  }

  function fitTree(points: NodePoint[], terminalPosition: THREE.Vector3 | null) {
    if (points.length === 0) return;
    const direction = camera.position.clone().sub(controls.target).normalize();
    const currentDistance = camera.position.distanceTo(controls.target);
    const oldFitDistance = cameraDistance(direction, camera.aspect);
    const zoomRatio = currentDistance / oldFitDistance;
    const allPositions = points.map((point) => point.position);
    if (terminalPosition) allPositions.push(terminalPosition);
    const min = new THREE.Vector3(Infinity, Infinity, Infinity);
    const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
    for (const position of allPositions) {
      min.x = Math.min(min.x, position.x - NODE_RADIUS);
      max.x = Math.max(max.x, position.x + NODE_RADIUS);
      min.y = Math.min(min.y, position.y - NODE_RADIUS);
      max.y = Math.max(max.y, position.y + NODE_RADIUS);
      min.z = Math.min(min.z, position.z - NODE_RADIUS);
      max.z = Math.max(max.z, position.z + NODE_RADIUS);
    }
    min.y -= 0.8;
    max.y += 0.7;
    min.x -= 0.8;
    max.x += 0.8;
    min.z -= 0.8;
    max.z += 0.8;
    bounds = { min, max };
    const nextTarget = min.clone().add(max).multiplyScalar(0.5);
    const targetDelta = nextTarget.clone().sub(target);
    target.copy(nextTarget);
    seal.position.copy(target);
    controls.target.add(targetDelta);
    camera.position.add(targetDelta);
    const nextFitDistance = cameraDistance(direction, camera.aspect);
    updateZoomBounds(nextFitDistance);
    const distance = THREE.MathUtils.clamp(nextFitDistance * zoomRatio, controls.minDistance, controls.maxDistance);
    camera.position.copy(controls.target).addScaledVector(direction, distance);
    camera.lookAt(controls.target);
    controls.update();
    fitSealToView();
  }

  function getTerminalPosition(terminal: BstTerminal | undefined, layout: Map<number, NodePoint>): THREE.Vector3 | null {
    if (!terminal) return null;
    const parent = layout.get(terminal.parentValue);
    if (!parent) return null;
    const side = terminal.side === 'left' ? -1 : 1;
    return parent.position.clone().add(new THREE.Vector3(side * (NODE_GAP * 0.55), -LEVEL_GAP, DEPTH_OFFSET));
  }

  function syncEdges(edgePairs: Array<[number, number]>, points: Map<number, NodePoint>, highlighted: Set<string>) {
    const required = new Set(edgePairs.map(([parent, child]) => `${parent}:${child}`));
    for (const [key, edge] of edges) {
      if (required.has(key)) continue;
      scene.remove(edge.mesh);
      disposeObject3D(edge.mesh);
      edges.delete(key);
    }
    for (const [parent, child] of edgePairs) {
      const key = `${parent}:${child}`;
      let edge = edges.get(key);
      if (!edge) {
        const material = new THREE.MeshBasicMaterial({ color: COLORS.muted, transparent: true, opacity: 0.75 });
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1, 8), material);
        scene.add(mesh);
        edge = { mesh, material };
        edges.set(key, edge);
      }
      const start = points.get(parent)?.position;
      const end = points.get(child)?.position;
      if (start && end) addCylinderBetween(edge.mesh, start, end);
      const active = highlighted.has(key);
      edge.material.color.setHex(active ? COLORS.route : COLORS.muted);
      edge.material.opacity = active ? 0.98 : 0.72;
    }
  }

  function setTree(root: BstNode | null, action: BSTSceneAction) {
    const isNewAction = action.id !== lastActionId;
    if (!isNewAction && hasSnapshot) return;
    lastActionId = action.id;
    cancelTreeMotion?.();
    cancelTreeMotion = null;
    if (activeBurst) {
      scene.remove(activeBurst);
      disposeObject3D(activeBurst);
      activeBurst = null;
    }
    motion.clear();

    const { nodes: nextNodeList, edges: edgePairs } = collectTree(root);
    const nextPoints = new Map(nextNodeList.map((point) => [point.value, point]));
    const previousPositions = new Map<number, THREE.Vector3>();
    for (const [value, visual] of nodes) previousPositions.set(value, visual.group.position.clone());
    const highlightedValues = new Set(action.path);
    for (const value of action.successorPath ?? []) highlightedValues.add(value);
    const focusValue = action.successorValue ?? (
      (action.kind === 'search' || action.kind === 'delete') && !action.accepted
        ? action.path.at(-1) ?? action.value
        : action.kind === 'insert' || action.kind === 'delete' || action.kind === 'search' || action.kind === 'rejected'
          ? action.value
          : undefined
    );
    const routeValues = [...action.path];
    if (action.kind === 'delete' && action.successorPath?.length) {
      for (const value of action.successorPath) if (routeValues.at(-1) !== value) routeValues.push(value);
    } else if (action.kind === 'insert' && action.accepted && action.value !== undefined) {
      routeValues.push(action.value);
    }
    const routeEdges = new Set<string>();
    for (let index = 0; index < routeValues.length - 1; index += 1) routeEdges.add(`${routeValues[index]}:${routeValues[index + 1]}`);
    const previousEdgePairs = [...edges.keys()].map((key) => key.split(':').map(Number) as [number, number]);
    const stagedSuccessorDelete = action.kind === 'delete' && action.accepted && action.deletionCase === 'two-children' && Boolean(action.successorPath?.length);

    const pointMap = nextPoints;
    const terminalPosition = getTerminalPosition(action.terminal, pointMap);
    fitTree(nextNodeList, terminalPosition);
    const missingEnd = (action.kind === 'search' || action.kind === 'delete') && !action.accepted ? terminalPosition : null;
    pulsePoints = routeValues
      .map((value) => stagedSuccessorDelete
        ? previousPositions.get(value)?.clone() ?? pointMap.get(value)?.position.clone()
        : pointMap.get(value)?.position.clone() ?? previousPositions.get(value)?.clone())
      .filter((point): point is THREE.Vector3 => point !== undefined);
    if (missingEnd && pulsePoints.length) pulsePoints.push(missingEnd.clone());
    routePulse.visible = false;
    socket.visible = Boolean(missingEnd);
    if (missingEnd) socket.position.copy(missingEnd);

    const wanted = new Set(nextNodeList.map((point) => point.value));
    for (const point of nextNodeList) {
      let visual = nodes.get(point.value);
      if (!visual) {
        visual = createNodeVisual(point.value);
        const parentValue = action.terminal?.parentValue;
        const parentPoint = parentValue === undefined ? undefined : pointMap.get(parentValue);
        const previousParent = parentValue === undefined ? undefined : previousPositions.get(parentValue);
        const source = action.kind === 'insert' && action.value === point.value && parentPoint
          ? (previousParent ?? parentPoint.position).clone().add(new THREE.Vector3(action.terminal?.side === 'left' ? -0.3 : 0.3, -0.25, 0.22))
          : point.position.clone();
        visual.group.position.copy(source);
        visual.group.scale.setScalar(hasSnapshot && !prefersReducedMotion ? 0.25 : 1);
        setNodeOpacity(visual, hasSnapshot && !prefersReducedMotion ? 0.1 : 1);
        scene.add(visual.group);
        nodes.set(point.value, visual);
      }
      setNodeTone(visual, action.kind === 'rejected' && action.value === point.value
        ? 'rejected'
        : action.successorValue === point.value
          ? 'successor'
          : focusValue === point.value
            ? (action.accepted ? 'target' : 'rejected')
            : highlightedValues.has(point.value) ? 'route' : 'idle');
    }

    const removedNodes = [...nodes.entries()].filter(([value]) => !wanted.has(value));
    for (const [value] of removedNodes) setNodeTone(nodes.get(value) as NodeVisual, 'target');
    if (stagedSuccessorDelete) {
      for (const [key, edge] of edges) {
        const active = routeEdges.has(key);
        edge.material.color.setHex(active ? COLORS.route : COLORS.muted);
        edge.material.opacity = active ? 0.98 : 0.72;
      }
    } else {
      syncEdges(edgePairs, pointMap, routeEdges);
    }

    const startPositions = new Map<number, THREE.Vector3>();
    for (const [value, visual] of nodes) startPositions.set(value, visual.group.position.clone());
    const startScales = new Map<number, number>();
    const startOpacities = new Map<number, number>();
    for (const [value, visual] of nodes) {
      startScales.set(value, visual.group.scale.x);
      startOpacities.set(value, getOpacityMaterial(visual.materials[0]).opacity);
    }

    const hasNodeTravel = nextNodeList.some((point) => {
      const currentPosition = nodes.get(point.value)?.group.position;
      return !currentPosition || currentPosition.distanceTo(point.position) > 0.025;
    }) || removedNodes.length > 0;
    const shouldAnimate = hasSnapshot && !prefersReducedMotion && action.kind !== 'idle' && (hasNodeTravel || pulsePoints.length > 0);
    const foundVisual = action.kind === 'search' && action.accepted && action.value !== undefined
      ? nodes.get(action.value)
      : undefined;
    const burst = shouldAnimate && foundVisual && artwork ? makeSearchBurst(foundVisual.group.position, artwork) : null;
    if (burst) {
      activeBurst = burst.group;
      scene.add(burst.group);
    }
    if (!shouldAnimate) {
      if (stagedSuccessorDelete) syncEdges(edgePairs, pointMap, new Set());
      for (const point of nextNodeList) {
        const visual = nodes.get(point.value);
        if (!visual) continue;
        visual.group.position.copy(point.position);
        visual.group.scale.setScalar(1);
        setNodeOpacity(visual, 1);
      }
      for (const [value, visual] of removedNodes) {
        scene.remove(visual.group);
        disposeObject3D(visual.group);
        nodes.delete(value);
      }
    } else {
      const duration = burst ? 820 : stagedSuccessorDelete ? 760 : action.kind === 'search' ? 520 : action.kind === 'delete' ? 620 : 470;
      const successorSearchDuration = 0.43;
      const nodeTones = new Map([...nodes].map(([value, visual]) => [value, {
        color: visual.body.material.color.clone(),
        emissive: visual.body.material.emissive.clone(),
        intensity: visual.body.material.emissiveIntensity,
        ring: visual.ring.material.color.clone(),
        halo: visual.halo.material.color.clone(),
        opacity: visual.halo.material.opacity,
      }]));
      const restoreTone = (value: number, visual: NodeVisual) => {
        const tone = nodeTones.get(value);
        if (!tone) return;
        visual.body.material.color.copy(tone.color);
        visual.body.material.emissive.copy(tone.emissive);
        visual.body.material.emissiveIntensity = tone.intensity;
        visual.ring.material.color.copy(tone.ring);
        visual.halo.material.color.copy(tone.halo);
        visual.halo.material.opacity = tone.opacity;
      };
      let rewired = false;
      let cancel = () => {};
      cancel = motion.animate(duration, (progress) => {
        const layoutProgress = stagedSuccessorDelete
          ? Math.max(0, Math.min(1, (progress - successorSearchDuration) / (1 - successorSearchDuration)))
          : progress;
        const eased = easeOutCubic(layoutProgress);
        if (stagedSuccessorDelete && !rewired && progress >= successorSearchDuration) {
          const currentPoints = new Map<number, NodePoint>();
          for (const [value, visual] of nodes) currentPoints.set(value, { value, depth: 0, position: visual.group.position.clone() });
          syncEdges(edgePairs, currentPoints, new Set());
          rewired = true;
        }
        for (const point of nextNodeList) {
          const visual = nodes.get(point.value);
          if (!visual) continue;
          const start = startPositions.get(point.value) ?? point.position;
          visual.group.position.lerpVectors(start, point.position, eased);
          const shouldLift = (action.kind === 'insert' && action.accepted && point.value === action.value)
            || (action.kind === 'delete' && action.accepted && point.value === action.successorValue);
          if (shouldLift) visual.group.position.y += Math.sin(progress * Math.PI) * 0.16;
          const startScale = startScales.get(point.value) ?? 1;
          let emphasis = 1;
          if (foundVisual === visual) {
            if (progress < 0.16) {
              emphasis = 1 - 0.12 * easeInOutCubic(progress / 0.16);
            } else if (progress < 0.42) {
              emphasis = THREE.MathUtils.lerp(0.88, 1.16, easeOutCubic((progress - 0.16) / 0.26));
            } else {
              emphasis = THREE.MathUtils.lerp(1.16, 1, easeOutCubic((progress - 0.42) / 0.58));
            }
          }
          visual.group.scale.setScalar(THREE.MathUtils.lerp(startScale, 1, eased) * emphasis);
          const startOpacity = startOpacities.get(point.value) ?? 1;
          setNodeOpacity(visual, THREE.MathUtils.lerp(startOpacity, 1, eased));
        }
        if (burst && foundVisual) {
          burst.group.position.copy(foundVisual.group.position);
          const hit = Math.max(0, (progress - 0.32) / 0.68);
          const size = 3.3 * easeOutCubic(Math.min(1, hit / 0.45));
          burst.sprite.scale.set(size * 607 / 626, size, 1);
          burst.sprite.material.opacity = 1 - THREE.MathUtils.smoothstep(hit, 0.55, 1);
        }
        for (const [value, visual] of removedNodes) {
          const startScale = startScales.get(value) ?? 1;
          visual.group.scale.setScalar(THREE.MathUtils.lerp(startScale, 0.08, eased));
          setNodeOpacity(visual, THREE.MathUtils.lerp(1, 0, eased));
        }
        if (missingEnd && terminalPosition) socket.position.copy(terminalPosition);
        if (pulsePoints.length > 1 && action.kind !== 'restore' && action.kind !== 'rejected') {
          const routeProgress = stagedSuccessorDelete
            ? Math.min(0.999, progress / successorSearchDuration)
            : Math.min(0.999, burst ? progress / 0.32 : progress * 1.08);
          const routePosition = routeProgress * (pulsePoints.length - 1);
          const segment = Math.floor(routePosition);
          routePulse.position.lerpVectors(pulsePoints[segment], pulsePoints[Math.min(segment + 1, pulsePoints.length - 1)], routePosition - segment);
          routePulse.visible = stagedSuccessorDelete ? progress < successorSearchDuration : progress < (burst ? 0.32 : 0.95);
        }
        const travelEnd = stagedSuccessorDelete ? successorSearchDuration : burst ? 0.32 : 1 / 1.08;
        for (const [value, visual] of nodes) {
          restoreTone(value, visual);
          const visitIndex = routeValues.indexOf(value);
          if (visitIndex < 0 || action.kind === 'restore' || action.kind === 'rejected') continue;
          const arrival = pulsePoints.length > 1 ? visitIndex / (pulsePoints.length - 1) * travelEnd : 0;
          const age = (progress - arrival) * duration;
          if (age < 0 || age > 180) continue;
          const strength = 1 - age / 180;
          visual.body.material.color.lerp(SEARCH_FLASH_COLOR, strength);
          visual.body.material.emissive.setHex(0xff002b);
          visual.body.material.emissiveIntensity = 0.45 + strength * 1.8;
          visual.ring.material.color.setHex(0xff2444);
          visual.halo.material.color.setHex(0xff002b);
          visual.halo.material.opacity = 0.1 + strength * 0.28;
          visual.group.position.x += Math.sin(age * 0.15) * 0.065 * strength;
        }
        const visibleEdges = stagedSuccessorDelete && !rewired ? previousEdgePairs : edgePairs;
        for (const [parent, child] of visibleEdges) {
          const edge = edges.get(`${parent}:${child}`);
          const from = nodes.get(parent)?.group.position;
          const to = nodes.get(child)?.group.position;
          if (edge && from && to) addCylinderBetween(edge.mesh, from, to);
        }
        requestRender();
      }, () => {
        if (cancelTreeMotion === cancel) cancelTreeMotion = null;
        for (const point of nextNodeList) {
          const visual = nodes.get(point.value);
          if (!visual) continue;
          visual.group.position.copy(point.position);
          visual.group.scale.setScalar(1);
          setNodeOpacity(visual, 1);
        }
        for (const [value, visual] of removedNodes) {
          scene.remove(visual.group);
          disposeObject3D(visual.group);
          nodes.delete(value);
        }
        for (const [value, visual] of nodes) restoreTone(value, visual);
        routePulse.visible = false;
        if (burst) {
          scene.remove(burst.group);
          disposeObject3D(burst.group);
          if (activeBurst === burst.group) activeBurst = null;
        }
        requestRender();
      }, burst ? (t) => t : easeInOutCubic);
      cancelTreeMotion = cancel;
    }

    if (action.kind === 'search' && action.accepted && focusValue !== undefined) {
      const visual = nodes.get(focusValue);
      if (visual) setNodeTone(visual, 'target');
    }
    hasSnapshot = true;
    requestRender();
  }

  return {
    setTree,
    setView,
    zoomBy,
    tick(timeMs) {
      const moving = motion.tick(timeMs);
      const orbiting = controls.update();
      // Match the centered badge's camera-facing plane at every orbit angle.
      for (const visual of nodes.values()) visual.ring.quaternion.copy(camera.quaternion);
      const sealRotating = !prefersReducedMotion;
      if (sealRotating) {
        if (lastSealFrame !== null) {
          const elapsed = Math.min(Math.max(timeMs - lastSealFrame, 0), 50);
          sealMaterial.rotation = (sealMaterial.rotation + elapsed * 0.000055) % (Math.PI * 2);
        }
        lastSealFrame = timeMs;
      } else {
        lastSealFrame = null;
      }
      return moving || orbiting || sealRotating;
    },
    onResize(aspect) {
      refitCamera(aspect);
    },
    dispose() {
      cancelTreeMotion?.();
      cancelCameraMotion?.();
      if (activeBurst) {
        scene.remove(activeBurst);
        disposeObject3D(activeBurst);
        activeBurst = null;
      }
      controls.removeEventListener('change', onControlsChange);
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      motion.clear();
    },
  };
}

const CAMERA_BUTTONS: Array<{ id: Exclude<CameraView, 'orbit'>; label: string }> = [
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'top', label: 'Overhead' },
];

export default function BSTScene({ root, action, onWebGLStatusChange }: BSTSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<CameraView>('front');
  const [zoomRequest, setZoomRequest] = useState({ id: 0, factor: 1 });
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const mountedViewEffect = useRef(false);
  const controllerRef = useThreeScene(hostRef, (context) => buildBstScene(context, () => setView('orbit')), {
    background: '#1d0d26',
    fov: 30,
    cameraPosition: [0, 0.2, 16],
    lookAt: [0, -0.2, 1.15],
    maxPixelRatio: 1.4,
    onWebGLStatusChange: (unavailable) => {
      setWebglUnavailable(unavailable);
      onWebGLStatusChange?.(unavailable);
    },
  });

  useEffect(() => {
    controllerRef.current?.setTree(root, action);
  }, [root, action, controllerRef]);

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
    <section className="bst-scene-shell" aria-label="Three-dimensional binary search tree">
      {!webglUnavailable && (
        <div className="bst-camera-controls" role="group" aria-label="Tree camera and zoom controls">
          {CAMERA_BUTTONS.map((cameraView) => (
            <button
              aria-pressed={view === cameraView.id}
              className="bst-camera-button"
              key={cameraView.id}
              onClick={() => setView(cameraView.id)}
              type="button"
            >
              {cameraView.label}
            </button>
          ))}
          <span className="bst-camera-divider" aria-hidden="true" />
          <button className="bst-camera-button bst-camera-zoom" onClick={() => requestZoom(0.84)} aria-label="Zoom in" type="button">+</button>
          <button className="bst-camera-button bst-camera-zoom" onClick={() => requestZoom(1.19)} aria-label="Zoom out" type="button">−</button>
        </div>
      )}
      <div ref={hostRef} className="bst-scene-host" data-webgl={webglUnavailable ? 'unavailable' : 'available'} aria-hidden="true" />
      {!webglUnavailable ? (
        <p className="bst-scene-hint">Drag to orbit · scroll or pinch to zoom</p>
      ) : (
        <p className="bst-scene-fallback" role="status">3D view is unavailable. The full text tree and all learning controls remain available below.</p>
      )}
    </section>
  );
}

\n