import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

import type { TreeNode } from '../games/binary-tree/tree.ts';
import { easeOutCubic, MotionTimeline } from './scenes/motion';

type BinaryTreeSceneProps = {
  root: TreeNode | null;
  activated: string[];
  complete: boolean;
};

type PositionedNode = {
  node: TreeNode;
  x: number;
  z: number;
  parentId: string | null;
  depth: number;
};

type VisualNode = {
  group: THREE.Group;
  sphere: THREE.Mesh<
    THREE.SphereGeometry,
    THREE.MeshStandardMaterial
  >;
  halo: THREE.Mesh<
    THREE.SphereGeometry,
    THREE.MeshBasicMaterial
  >;
  ring: THREE.Mesh<
    THREE.TorusGeometry,
    THREE.MeshBasicMaterial
  >;
  baseLight: THREE.Mesh<
    THREE.TorusGeometry,
    THREE.MeshBasicMaterial
  >;
  label: THREE.Sprite;
};

type VisualConnection = {
  depth: number;
  conductors: Array<{
    start: THREE.Vector3;
    end: THREE.Vector3;
    line: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>;
    glow: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>;
    pulse: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  }>;
};

type SceneController = {
  update: (activated: string[], complete: boolean) => void;
  setView: (view: Exclude<CameraView, 'custom'>) => void;
  zoomBy: (factor: number) => void;
  resetView: () => void;
};

type CameraView = 'isometric' | 'front' | 'overhead' | 'custom';

type UtilityMaterials = {
  steel: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  porcelain: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  transformer: THREE.MeshStandardMaterial;
  transformerEdge: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  house: THREE.MeshStandardMaterial;
  roof: THREE.MeshStandardMaterial;
  window: THREE.MeshBasicMaterial;
};

const NODE_RADIUS = 0.56;
const LEAF_SPACING = 4.0;
const DEPTH_SPACING = 4.2;
const CAMERA_PADDING = 1.13;
const MIN_CAMERA_ZOOM = 0.65;
const MAX_CAMERA_ZOOM = 2.6;

const INACTIVE_CONNECTION_RADIUS = 0.025;
const ACTIVE_CONNECTION_RADIUS = 0.038;

const COLORS = {
  inactiveNode: 0x46657c,
  inactiveRing: 0x83a5ba,
  inactiveConnection: 0x93a5b7,

  activeNode: 0x0f9e9c,
  activeRing: 0x5cfff0,
  activeConnection: 0x44eade,
  energized: 0x79fff1,

  steel: 0x9cadbd,
  darkSteel: 0x53697b,
  porcelain: 0xf0e9df,
  copper: 0xf0b65f,
  transformer: 0x697f8e,
  transformerEdge: 0xa8b9c2,
  concrete: 0x566578,
  house: 0x48576a,
  roof: 0x987c96,
  window: 0xffd17a,
};

function positionNodes(
  root: TreeNode | null,
): PositionedNode[] {
  if (!root) {
    return [];
  }

  const positions: PositionedNode[] = [];

  function getMaxDepth(node: TreeNode | null): number {
    if (!node) return 0;
    return 1 + Math.max(getMaxDepth(node.left), getMaxDepth(node.right));
  }

  const maxDepth = getMaxDepth(root) - 1;
  const initialSpacing = LEAF_SPACING * 2 ** Math.max(0, maxDepth - 2);

  function visit(
    node: TreeNode,
    x: number,
    z: number,
    spacing: number,
    parentId: string | null,
    depth: number,
  ) {
    positions.push({
      node,
      x,
      z,
      parentId,
      depth,
    });

    if (node.left) {
      visit(
        node.left,
        x - spacing,
        z + DEPTH_SPACING,
        spacing / 2,
        node.id,
        depth + 1,
      );
    }

    if (node.right) {
      visit(
        node.right,
        x + spacing,
        z + DEPTH_SPACING,
        spacing / 2,
        node.id,
        depth + 1,
      );
    }
  }

  visit(root, 0, 0, initialSpacing, null, 0);

  return positions;
}

function createNodeLabel(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');

  canvas.width = 256;
  canvas.height = 256;

  const context = canvas.getContext('2d');

  if (context) {
    context.clearRect(0, 0, 256, 256);

    // White labels remain readable on both inspected and idle station badges.
    context.font = '900 184px Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    context.lineWidth = 26;
    context.strokeStyle = '#102034';
    context.strokeText(text, 128, 130, 220);

    context.fillStyle = '#f4fbff';
    context.fillText(text, 128, 130, 220);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(material);

  sprite.scale.set(0.8, 0.8, 1);
  sprite.renderOrder = 10;
  sprite.visible = true;

  return sprite;
}

function createConnection(
  start: THREE.Vector3,
  end: THREE.Vector3,
  radius: number,
  color: number,
  sag = 0.22,
) {
  const midpoint = start.clone().lerp(end, 0.5);
  midpoint.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(start, midpoint, end);
  const geometry = new THREE.TubeGeometry(curve, 16, radius, 6, false);

  const material = new THREE.MeshBasicMaterial({
    color,
  });

  const mesh = new THREE.Mesh(geometry, material);

  return mesh;
}

function addBox(
  parent: THREE.Group,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addVerticalCylinder(
  parent: THREE.Group,
  topRadius: number,
  bottomRadius: number,
  height: number,
  position: [number, number, number],
  material: THREE.Material,
) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(topRadius, bottomRadius, height, 14),
    material,
  );
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addHouse(parent: THREE.Group, materials: UtilityMaterials) {
  const x = 1.9;
  const z = 0.55;
  addBox(parent, [1.35, 1.18, 1.15], [x, 0.72, z], materials.house);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.98, 0.72, 4), materials.roof);
  roof.position.set(x, 1.67, z);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  parent.add(roof);
  addBox(parent, [0.3, 0.3, 0.035], [x - 0.36, 0.85, z - 0.59], materials.window);
  addBox(parent, [0.3, 0.3, 0.035], [x + 0.36, 0.85, z - 0.59], materials.window);
  addBox(parent, [0.26, 0.64, 0.04], [x, 0.48, z - 0.6], materials.transformerEdge);
}

function createUtilityEquipment(
  nodeGroup: THREE.Group,
  role: 'substation' | 'feeder' | 'load',
  materials: UtilityMaterials,
) {
  const equipment = new THREE.Group();
  nodeGroup.add(equipment);

  if (role === 'substation') {
    // Concrete switchyard, twin gantries, busbar and oil transformer.
    addBox(equipment, [5.7, 0.2, 4.2], [0, 0.1, 0], materials.concrete);
    addBox(equipment, [5.2, 0.08, 3.7], [0, 0.24, 0], materials.darkSteel);
    for (const x of [-2.35, 2.35]) {
      for (const z of [-1.35, 1.35]) {
        addVerticalCylinder(equipment, 0.075, 0.1, 3.6, [x, 2.0, z], materials.steel);
      }
      addBox(equipment, [0.14, 0.13, 2.95], [x, 3.68, 0], materials.steel);
    }
    addBox(equipment, [4.85, 0.16, 0.18], [0, 3.78, 0], materials.darkSteel);
    addBox(equipment, [4.35, 0.08, 0.12], [0, 4.12, 0], materials.copper);
    for (const x of [-1.55, -0.55, 0.55, 1.55]) {
      addVerticalCylinder(equipment, 0.1, 0.09, 0.48, [x, 4.4, 0], materials.porcelain);
    }
    addBox(equipment, [1.75, 1.25, 1.5], [0, 1.18, 0.3], materials.transformer);
    addBox(equipment, [1.9, 0.16, 1.62], [0, 1.84, 0.3], materials.transformerEdge);
    for (const side of [-1, 1]) {
      addBox(equipment, [0.12, 0.88, 1.18], [side * 0.98, 1.2, 0.3], materials.darkSteel);
      for (let fin = 0; fin < 6; fin += 1) {
        addBox(equipment, [0.07, 0.9, 0.055], [side * (1.06 + fin * 0.1), 1.2, 0.3], materials.transformerEdge);
      }
    }
    // Mount the three transformer bushings on a support rail. The braces sit
    // on the transformer lid, the rail spans between them, and each porcelain
    // post has a visible base plate so the insulators cannot read as floating.
    for (const x of [-0.76, 0.76]) {
      addBox(equipment, [0.14, 0.32, 0.14], [x, 2.08, -0.12], materials.darkSteel);
    }
    addBox(equipment, [2.1, 0.16, 0.18], [0, 2.32, -0.12], materials.darkSteel);
    for (const x of [-0.55, 0, 0.55]) {
      addBox(equipment, [0.28, 0.08, 0.28], [x, 2.44, -0.12], materials.transformerEdge);
      addVerticalCylinder(equipment, 0.11, 0.11, 0.55, [x, 2.72, -0.12], materials.porcelain);
    }
    addBox(equipment, [5.95, 0.08, 0.1], [0, 1.1, 2.05], materials.steel);
    for (const x of [-2.95, 2.95]) addBox(equipment, [0.08, 1.05, 0.1], [x, 0.6, 2.05], materials.steel);
    return;
  }

  if (role === 'feeder') {
    addVerticalCylinder(equipment, 0.43, 0.48, 0.14, [0, 0.08, 0], materials.concrete);
    addVerticalCylinder(equipment, 0.095, 0.18, 4.4, [0, 2.3, 0], materials.steel);
    addBox(equipment, [2.15, 0.16, 0.2], [0, 4.28, 0], materials.darkSteel);
    for (const x of [-0.64, 0, 0.64]) {
      addVerticalCylinder(equipment, 0.09, 0.095, 0.4, [x, 4.54, 0], materials.porcelain);
      addBox(equipment, [0.12, 0.08, 0.18], [x, 4.78, 0], materials.copper);
    }
    addBox(equipment, [0.62, 0.78, 0.52], [0.56, 2.7, 0.2], materials.transformer);
    addBox(equipment, [0.7, 0.12, 0.58], [0.56, 3.14, 0.2], materials.transformerEdge);
    addBox(equipment, [0.24, 0.48, 0.05], [0.56, 2.65, -0.09], materials.darkSteel);
    addBox(equipment, [0.68, 0.08, 0.12], [0, 1.82, 0], materials.darkSteel);
    return;
  }

  // Neighborhood pole transformer, secondary service and a visible home load.
  addVerticalCylinder(equipment, 0.43, 0.48, 0.14, [0, 0.08, 0], materials.concrete);
  addVerticalCylinder(equipment, 0.09, 0.16, 4.15, [0, 2.18, 0], materials.steel);
  addBox(equipment, [1.9, 0.15, 0.18], [0, 4.0, 0], materials.darkSteel);
  for (const x of [-0.58, 0, 0.58]) {
    addVerticalCylinder(equipment, 0.08, 0.08, 0.34, [x, 4.23, 0], materials.porcelain);
  }
  addBox(equipment, [0.2, 0.14, 0.8], [0.48, 3.56, 0], materials.steel);
  addVerticalCylinder(equipment, 0.31, 0.35, 0.86, [0.55, 3.08, 0.1], materials.transformer);
  addBox(equipment, [0.72, 0.1, 0.82], [0.55, 3.53, 0.1], materials.transformerEdge);
  addBox(equipment, [0.12, 0.45, 0.78], [0.2, 3.08, 0.1], materials.darkSteel);
  addBox(equipment, [0.12, 0.45, 0.78], [0.9, 3.08, 0.1], materials.darkSteel);
  addHouse(equipment, materials);
}

export default function BinaryTreeScene({
  root,
  activated,
  complete,
}: BinaryTreeSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  const controllerRef = useRef<SceneController | null>(
    null,
  );

  const activatedRef = useRef(activated);
  activatedRef.current = activated;
  const completeRef = useRef(complete);
  completeRef.current = complete;
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [cameraView, setCameraView] = useState<CameraView>('isometric');

  useEffect(() => {
    const host = hostRef.current;

    if (!host) {
      return;
    }

    setCameraView('isometric');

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

    canvas.style.setProperty(
      'display',
      'block',
      'important',
    );

    canvas.style.setProperty(
      'width',
      '100%',
      'important',
    );

    canvas.style.setProperty(
      'height',
      '100%',
      'important',
    );

    canvas.style.setProperty(
      'position',
      'relative',
      'important',
    );
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';

    host.replaceChildren(canvas);

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 1.5),
    );

    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();

    const camera = new THREE.OrthographicCamera(
      -5,
      5,
      3,
      -3,
      0.1,
      250,
    );

    const positions = positionNodes(root);

    const group = new THREE.Group();
    scene.add(group);

    const utilityMaterials: UtilityMaterials = {
      steel: new THREE.MeshStandardMaterial({ color: COLORS.steel, metalness: 0.48, roughness: 0.42 }),
      darkSteel: new THREE.MeshStandardMaterial({ color: COLORS.darkSteel, metalness: 0.4, roughness: 0.48 }),
      porcelain: new THREE.MeshStandardMaterial({ color: COLORS.porcelain, metalness: 0.08, roughness: 0.3 }),
      copper: new THREE.MeshStandardMaterial({ color: COLORS.copper, metalness: 0.45, roughness: 0.36, emissive: 0x4a2b0d, emissiveIntensity: 0.15 }),
      transformer: new THREE.MeshStandardMaterial({ color: COLORS.transformer, metalness: 0.36, roughness: 0.52 }),
      transformerEdge: new THREE.MeshStandardMaterial({ color: COLORS.transformerEdge, metalness: 0.42, roughness: 0.42 }),
      concrete: new THREE.MeshStandardMaterial({ color: COLORS.concrete, roughness: 0.88 }),
      house: new THREE.MeshStandardMaterial({ color: COLORS.house, roughness: 0.82 }),
      roof: new THREE.MeshStandardMaterial({ color: COLORS.roof, roughness: 0.78 }),
      window: new THREE.MeshBasicMaterial({ color: COLORS.window, toneMapped: false }),
    };

    const ambientLight = new THREE.AmbientLight(
      0xffffff,
      1.65,
    );

    scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(
      0xd7f5ff,
      2.4,
    );

    mainLight.position.set(-8, 14, -10);
    scene.add(mainLight);

    const fillLight = new THREE.DirectionalLight(
      0xb074db,
      1.05,
    );

    fillLight.position.set(9, 7, 10);
    scene.add(fillLight);

    const visualNodes = new Map<string, VisualNode>();
    const visualConnections: VisualConnection[] = [];

    // --------------------------------------------------
    // SUBSTATION, FEEDER POLES, TRANSFORMERS AND LOADS
    // --------------------------------------------------

    const stationById = new Map<string, {
      x: number;
      z: number;
      depth: number;
      role: 'substation' | 'feeder' | 'load';
    }>();

    for (const { node, x, z, depth } of positions) {
      const nodeGroup = new THREE.Group();
      nodeGroup.position.set(x, 0, z);
      group.add(nodeGroup);

      const role = depth === 0
        ? 'substation'
        : node.left || node.right
          ? 'feeder'
          : 'load';
      stationById.set(node.id, { x, z, depth, role });
      createUtilityEquipment(nodeGroup, role, utilityMaterials);

      // A separate foreground badge identifies the equipment without hiding it.
      const badgeGroup = new THREE.Group();
      const badgeX = role === 'substation' ? 2.95 : 1.05;
      const badgeY = role === 'substation' ? 2.55 : 2.45;
      const badgeZ = role === 'substation' ? -1.35 : -0.95;
      badgeGroup.position.set(badgeX, badgeY, badgeZ);
      nodeGroup.add(badgeGroup);

      const baseLight = new THREE.Mesh(
        new THREE.TorusGeometry(NODE_RADIUS + 0.11, 0.035, 10, 48),
        new THREE.MeshBasicMaterial({
          color: COLORS.inactiveRing,
          transparent: true,
          opacity: 0.65,
        }),
      );
      badgeGroup.add(baseLight);

      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(NODE_RADIUS, 32, 24),
        new THREE.MeshStandardMaterial({
          color: COLORS.inactiveNode,
          metalness: 0.18,
          roughness: 0.38,
          emissive: COLORS.activeNode,
          emissiveIntensity: 0,
        }),
      );
      sphere.position.z = 0.08;
      badgeGroup.add(sphere);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(NODE_RADIUS + 0.045, 0.035, 10, 48),
        new THREE.MeshBasicMaterial({
          color: COLORS.inactiveRing,
          transparent: true,
          opacity: 0.82,
        }),
      );
      ring.position.z = 0.14;
      badgeGroup.add(ring);

      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(NODE_RADIUS + 0.16, 24, 16),
        new THREE.MeshBasicMaterial({
          color: COLORS.activeRing,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      halo.position.z = 0.08;
      halo.visible = false;
      badgeGroup.add(halo);

      const label = createNodeLabel(node.id);
      label.position.set(0, 0, 0.62);
      badgeGroup.add(label);

      visualNodes.set(node.id, {
        group: badgeGroup,
        sphere,
        halo,
        ring,
        baseLight,
        label,
      });
    }

    const rootWidth = Math.max(...positions.map((item) => item.x)) - Math.min(...positions.map((item) => item.x));
    const rootDepth = Math.max(...positions.map((item) => item.z)) - Math.min(...positions.map((item) => item.z));
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(rootWidth + 10, rootDepth + 9),
      new THREE.MeshStandardMaterial({
        color: 0x1c2b40,
        roughness: 0.96,
        metalness: 0.02,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.025, rootDepth / 2);
    ground.receiveShadow = true;
    scene.add(ground);

    // Main feeder conductors attach to the crossarms, not to the station badges.
    const primaryPortHeight = (role: 'substation' | 'feeder' | 'load') =>
      role === 'substation' ? 4.84 : role === 'load' ? 4.42 : 4.76;

    function addPowerConnection(
      startCenter: THREE.Vector3,
      endCenter: THREE.Vector3,
      depth: number,
      phaseOffsets: number[],
      sag = 0.24,
    ) {
      const conductors = phaseOffsets.map((offset) => {
        const phaseOffset = new THREE.Vector3(offset, 0, 0);
        const start = startCenter.clone().add(phaseOffset);
        const end = endCenter.clone().add(phaseOffset);
        const line = createConnection(start, end, INACTIVE_CONNECTION_RADIUS * 1.45, COLORS.inactiveConnection, sag);
        group.add(line);

        const glow = createConnection(
          start.clone().add(new THREE.Vector3(0, 0.035, 0)),
          end.clone().add(new THREE.Vector3(0, 0.035, 0)),
          ACTIVE_CONNECTION_RADIUS * 1.45,
          COLORS.activeConnection,
          sag,
        );
        glow.material.transparent = true;
        glow.material.opacity = 0;
        glow.material.depthWrite = false;
        glow.material.blending = THREE.AdditiveBlending;
        glow.visible = false;
        group.add(glow);

        const pulse = new THREE.Mesh(
          new THREE.SphereGeometry(0.105, 14, 10),
          new THREE.MeshBasicMaterial({
            color: COLORS.energized,
            transparent: true,
            opacity: 0.98,
            depthWrite: false,
            toneMapped: false,
          }),
        );
        pulse.position.copy(start);
        pulse.visible = false;
        group.add(pulse);
        return { start, end, line, glow, pulse };
      });
      visualConnections.push({ depth, conductors });
    }

    for (const { node, parentId } of positions) {
      if (!parentId) continue;
      const parent = stationById.get(parentId);
      const child = stationById.get(node.id);
      if (!parent || !child) continue;

      const startCenter = new THREE.Vector3(
        parent.x,
        primaryPortHeight(parent.role),
        parent.z,
      );
      const endCenter = new THREE.Vector3(
        child.x,
        primaryPortHeight(child.role),
        child.z,
      );
      addPowerConnection(startCenter, endCenter, child.depth, [-0.64, 0, 0.64]);
    }

    // Two insulated service drops carry power from each pole transformer to a home.
    for (const station of stationById.values()) {
      if (station.role !== 'load') continue;
      addPowerConnection(
        new THREE.Vector3(station.x + 0.82, 2.92, station.z + 0.1),
        new THREE.Vector3(station.x + 1.25, 1.46, station.z + 0.48),
        station.depth + 1,
        [-0.075, 0.075],
        0.12,
      );
    }

    // --------------------------------------------------
    // THREE-QUARTER CAMERA FIT TO RENDERED EQUIPMENT BOUNDS
    // --------------------------------------------------

    group.updateMatrixWorld(true);
    const sceneBounds = new THREE.Box3().setFromObject(group);
    const cameraTarget = sceneBounds.getCenter(new THREE.Vector3());
    const defaultDirection = new THREE.Vector3(0.42, 0.7, -0.78).normalize();
    let cameraAzimuth = Math.atan2(defaultDirection.x, defaultDirection.z);
    let cameraPolar = Math.acos(defaultDirection.y);
    let cameraZoom = 1;
    let viewportAspect = 1;

    function updateCamera() {
      const direction = new THREE.Vector3().setFromSphericalCoords(
        1,
        cameraPolar,
        cameraAzimuth,
      );
      camera.position.copy(cameraTarget).addScaledVector(direction, 60);
      camera.lookAt(cameraTarget);
      camera.updateMatrixWorld(true);

      const cameraBounds = new THREE.Box3();
      for (let corner = 0; corner < 8; corner += 1) {
        const worldCorner = new THREE.Vector3(
          corner & 1 ? sceneBounds.max.x : sceneBounds.min.x,
          corner & 2 ? sceneBounds.max.y : sceneBounds.min.y,
          corner & 4 ? sceneBounds.max.z : sceneBounds.min.z,
        );
        cameraBounds.expandByPoint(worldCorner.applyMatrix4(camera.matrixWorldInverse));
      }

      // Refit at each angle, then apply the user's persistent zoom level.
      const requiredWidth = Math.max(8, (cameraBounds.max.x - cameraBounds.min.x) * CAMERA_PADDING);
      const requiredHeight = Math.max(7, (cameraBounds.max.y - cameraBounds.min.y) * CAMERA_PADDING);
      const fitHeight = Math.max(requiredHeight, requiredWidth / viewportAspect);
      const visibleHeight = fitHeight / cameraZoom;
      const visibleWidth = visibleHeight * viewportAspect;

      camera.left = -visibleWidth / 2;
      camera.right = visibleWidth / 2;
      camera.top = visibleHeight / 2;
      camera.bottom = -visibleHeight / 2;
      camera.updateProjectionMatrix();
    }

    updateCamera();

    let contextLost = false;
    let disposed = false;
    let animationFrameId = 0;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motion = new MotionTimeline(prefersReducedMotion);
    const activatedBefore = new Set<string>();
    let powerFlowActive = false;
    let powerFlowStartedAt: number | null = null;
    let gridWasComplete = false;
    const powerFlowDuration = 520;
    const powerFlowDepthDelay = 260;

    function render() {
      if (!contextLost && !disposed) {
        renderer.render(scene, camera);
      }
    }

    function scheduleAnimation() {
      if (animationFrameId !== 0 || disposed || contextLost) return;
      const frame = (timeMs: number) => {
        animationFrameId = 0;
        const motionActive = motion.tick(timeMs);
        const flowActive = updatePowerFlow(timeMs);
        render();
        if (motionActive || flowActive) animationFrameId = requestAnimationFrame(frame);
      };
      animationFrameId = requestAnimationFrame(frame);
    }

    function setPowerFlowComplete() {
      powerFlowActive = false;
      powerFlowStartedAt = null;
      for (const connection of visualConnections) {
        for (const conductor of connection.conductors) {
          conductor.glow.visible = true;
          conductor.glow.material.opacity = 0.9;
          conductor.pulse.visible = false;
        }
      }
    }

    function resetPowerFlow() {
      powerFlowActive = false;
      powerFlowStartedAt = null;
      for (const connection of visualConnections) {
        for (const conductor of connection.conductors) {
          conductor.glow.visible = false;
          conductor.glow.material.opacity = 0;
          conductor.pulse.visible = false;
          conductor.pulse.position.copy(conductor.start);
        }
      }
    }

    function updatePowerFlow(timeMs: number): boolean {
      if (!powerFlowActive || powerFlowStartedAt === null) return false;

      const maxDepth = visualConnections.reduce(
        (max, connection) => Math.max(max, connection.depth),
        0,
      );
      let allConnectionsFinished = true;

      for (const connection of visualConnections) {
        const delay = (connection.depth - 1) * powerFlowDepthDelay;
        const elapsed = timeMs - powerFlowStartedAt - delay;
        if (elapsed < 0) {
          for (const conductor of connection.conductors) {
            conductor.glow.visible = false;
            conductor.glow.material.opacity = 0;
            conductor.pulse.visible = false;
          }
          allConnectionsFinished = false;
          continue;
        }

        const progress = Math.min(1, elapsed / powerFlowDuration);
        const eased = easeOutCubic(progress);
        for (const conductor of connection.conductors) {
          conductor.glow.visible = true;
          conductor.glow.material.opacity = 0.15 + eased * 0.75;
          conductor.pulse.visible = progress < 1;
          conductor.pulse.position.copy(conductor.start).lerp(conductor.end, eased);
          conductor.pulse.scale.setScalar(0.72 + Math.sin(progress * Math.PI) * 0.42);
        }
        if (progress < 1) allConnectionsFinished = false;
      }

      const flowDuration = Math.max(0, maxDepth - 1) * powerFlowDepthDelay + powerFlowDuration;
      if (allConnectionsFinished || timeMs - powerFlowStartedAt >= flowDuration) {
        setPowerFlowComplete();
        return false;
      }

      return true;
    }

    function resize() {
      const rect = host!.getBoundingClientRect();

      const width = Math.max(
        Math.round(rect.width),
        1,
      );

      const height = Math.max(
        Math.round(rect.height),
        1,
      );

      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, 1.5),
      );

      viewportAspect = width / height;
      updateCamera();

      renderer.setSize(width, height, false);
      render();
    }

    let cancelCameraTween: (() => void) | null = null;

    const setPreset = (view: Exclude<CameraView, 'custom'>) => {
      const directionByView: Record<Exclude<CameraView, 'custom'>, THREE.Vector3> = {
        isometric: defaultDirection,
        front: new THREE.Vector3(0.08, 0.3, -1).normalize(),
        overhead: new THREE.Vector3(0.04, 1, -0.04).normalize(),
      };
      const direction = directionByView[view];
      const targetAzimuth = Math.atan2(direction.x, direction.z);
      const targetPolar = Math.acos(direction.y);
      const startAzimuth = cameraAzimuth;
      const startPolar = cameraPolar;
      const azimuthDelta = Math.atan2(
        Math.sin(targetAzimuth - startAzimuth),
        Math.cos(targetAzimuth - startAzimuth),
      );

      cancelCameraTween?.();
      setCameraView(view);
      cancelCameraTween = motion.animate(360, (progress) => {
        cameraAzimuth = startAzimuth + azimuthDelta * progress;
        cameraPolar = startPolar + (targetPolar - startPolar) * progress;
        updateCamera();
        render();
      }, () => {
        cameraAzimuth = targetAzimuth;
        cameraPolar = targetPolar;
        cancelCameraTween = null;
        updateCamera();
        render();
      }, easeOutCubic);
      scheduleAnimation();
    };

    const zoomBy = (factor: number) => {
      cameraZoom = THREE.MathUtils.clamp(
        cameraZoom * factor,
        MIN_CAMERA_ZOOM,
        MAX_CAMERA_ZOOM,
      );
      updateCamera();
      render();
    };

    const resetCamera = () => {
      cameraZoom = 1;
      setPreset('isometric');
    };

    // --------------------------------------------------
    // UPDATE ACTIVATED NODES AND CONNECTIONS
    // --------------------------------------------------

    const controller: SceneController = {
      setView: setPreset,
      zoomBy,
      resetView: resetCamera,
      update(currentActivated, isComplete) {
        const activeSet = new Set(currentActivated);

        for (const [id, visual] of visualNodes) {
          const isActive = activeSet.has(id);

          // Cyan marks an inspected station; feeder cables energize only at completion.
          visual.sphere.material.color.setHex(
            isActive
              ? COLORS.activeNode
              : COLORS.inactiveNode,
          );

          visual.sphere.material.emissiveIntensity =
            isActive ? 0.6 : 0;

          visual.ring.material.color.setHex(
            isActive
              ? COLORS.activeRing
              : COLORS.inactiveRing,
          );

          visual.ring.material.opacity =
            isActive ? 1 : 0.45;

          visual.baseLight.material.color.setHex(
            isActive
              ? COLORS.activeRing
              : COLORS.inactiveRing,
          );

          visual.baseLight.material.opacity =
            isActive ? 1 : 0.35;

          visual.halo.visible = isActive;

          visual.halo.material.opacity =
            isActive ? 0.12 : 0;

          // Keep unactivated labels subtly visible so learners can plan traversals.
          visual.label.visible = true;
          visual.label.material.opacity = isActive ? 1 : 0.78;

          if (isActive && !activatedBefore.has(id) && !prefersReducedMotion) {
            visual.group.scale.setScalar(0.84);
            motion.animate(430, (progress) => {
              visual.group.scale.setScalar(0.84 + 0.16 * progress + Math.sin(progress * Math.PI) * 0.12);
            }, undefined, easeOutCubic);
            scheduleAnimation();
          }
        }

        // Do not imply electrical flow while the learner is still inspecting stations.
        for (const connection of visualConnections) {
          for (const conductor of connection.conductors) {
            conductor.line.material.color.setHex(COLORS.inactiveConnection);
          }
        }

        if (!isComplete) {
          if (gridWasComplete || powerFlowActive) resetPowerFlow();
        } else if (!gridWasComplete) {
          if (prefersReducedMotion) {
            setPowerFlowComplete();
          } else {
            powerFlowActive = true;
            powerFlowStartedAt = performance.now();
            for (const connection of visualConnections) {
              for (const conductor of connection.conductors) {
                conductor.glow.visible = false;
                conductor.glow.material.opacity = 0;
                conductor.pulse.visible = false;
              }
            }
            scheduleAnimation();
          }
        } else if (powerFlowActive) {
          scheduleAnimation();
        }
        gridWasComplete = isComplete;

        activatedBefore.clear();
        for (const id of currentActivated) activatedBefore.add(id);
        render();
      },
    };

    controllerRef.current = controller;

    const activePointers = new Map<number, { x: number; y: number }>();
    let lastPointer: { x: number; y: number } | null = null;
    let lastPinchDistance: number | null = null;
    const pinchDistance = () => {
      const points = [...activePointers.values()];
      if (points.length < 2) return null;
      return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      event.preventDefault();
      cancelCameraTween?.();
      cancelCameraTween = null;
      activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      canvas.setPointerCapture(event.pointerId);
      lastPointer = { x: event.clientX, y: event.clientY };
      lastPinchDistance = pinchDistance();
      canvas.style.cursor = activePointers.size > 1 ? 'zoom-in' : 'grabbing';
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!activePointers.has(event.pointerId)) return;
      event.preventDefault();
      const previousPinchDistance = lastPinchDistance;
      activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const currentPinchDistance = pinchDistance();

      if (activePointers.size >= 2 && previousPinchDistance && currentPinchDistance) {
        zoomBy(currentPinchDistance / previousPinchDistance);
      } else if (lastPointer) {
        const deltaX = event.clientX - lastPointer.x;
        const deltaY = event.clientY - lastPointer.y;
        cameraAzimuth -= deltaX * 0.006;
        cameraPolar = THREE.MathUtils.clamp(cameraPolar + deltaY * 0.006, 0.12, 1.5);
        setCameraView('custom');
        updateCamera();
        render();
      }

      lastPointer = { x: event.clientX, y: event.clientY };
      lastPinchDistance = currentPinchDistance;
    };

    const finishPointer = (event: PointerEvent) => {
      activePointers.delete(event.pointerId);
      lastPointer = activePointers.size === 1 ? [...activePointers.values()][0] : null;
      lastPinchDistance = pinchDistance();
      canvas.style.cursor = activePointers.size > 0 ? 'grabbing' : 'grab';
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomBy(Math.exp(-event.deltaY * 0.0012));
    };

    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      setWebglUnavailable(true);
    };

    const onContextRestored = () => {
      contextLost = false;
      setWebglUnavailable(false);
      resize();
      if (completeRef.current) setPowerFlowComplete();
      controller.update(activatedRef.current, completeRef.current);
    };

    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', finishPointer);
    canvas.addEventListener('pointercancel', finishPointer);
    canvas.addEventListener('lostpointercapture', finishPointer);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(resize)
        : null;

    observer?.observe(host);
    window.addEventListener('resize', resize);

    resize();
    controller.update(activatedRef.current, completeRef.current);

    return () => {
      disposed = true;
      if (animationFrameId !== 0) cancelAnimationFrame(animationFrameId);
      motion.clear();
      controllerRef.current = null;

      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', finishPointer);
      canvas.removeEventListener('pointercancel', finishPointer);
      canvas.removeEventListener('lostpointercapture', finishPointer);
      canvas.removeEventListener('wheel', onWheel);
      observer?.disconnect();
      window.removeEventListener('resize', resize);

      const disposedGeometries = new Set<THREE.BufferGeometry>();
      const disposedMaterials = new Set<THREE.Material>();
      ground.geometry.dispose();
      if (Array.isArray(ground.material)) {
        ground.material.forEach((material) => material.dispose());
      } else {
        ground.material.dispose();
      }
      group.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          if (!disposedGeometries.has(object.geometry)) {
            object.geometry.dispose();
            disposedGeometries.add(object.geometry);
          }

          const materials = Array.isArray(
            object.material,
          )
            ? object.material
            : [object.material];

          for (const material of materials) {
            if (!disposedMaterials.has(material)) {
              material.dispose();
              disposedMaterials.add(material);
            }
          }
        }

        if (object instanceof THREE.Sprite) {
          object.material.map?.dispose();
          if (!disposedMaterials.has(object.material)) {
            object.material.dispose();
            disposedMaterials.add(object.material);
          }
        }
      });

      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [root]);

  useEffect(() => {
    controllerRef.current?.update(activated, complete);
  }, [activated, complete]);

  return (
    <>
      <div
        ref={hostRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: '100%',
          height: '100%',
          overflow: 'hidden',
        }}
      />
      {!webglUnavailable && (
        <div className="power-grid-camera-controls" role="group" aria-label="Feeder camera controls">
          <div className="power-grid-camera-views" role="group" aria-label="Camera angle">
            <button type="button" aria-pressed={cameraView === 'isometric'} onClick={() => controllerRef.current?.setView('isometric')}>3/4 View</button>
            <button type="button" aria-pressed={cameraView === 'front'} onClick={() => controllerRef.current?.setView('front')}>Front</button>
            <button type="button" aria-pressed={cameraView === 'overhead'} onClick={() => controllerRef.current?.setView('overhead')}>Top</button>
          </div>
          <div className="power-grid-camera-zoom" role="group" aria-label="Zoom">
            <button type="button" aria-label="Zoom in" onClick={() => controllerRef.current?.zoomBy(1.2)}>+</button>
            <button type="button" aria-label="Zoom out" onClick={() => controllerRef.current?.zoomBy(1 / 1.2)}>−</button>
            <button type="button" onClick={() => controllerRef.current?.resetView()}>Reset view</button>
          </div>
          <span>Drag to rotate · wheel or pinch to zoom</span>
        </div>
      )}
      {webglUnavailable && (
        <div
          role="status"
          className="webgl-fallback power-grid-webgl-fallback"
        >
          3D visualization unavailable. Use the node buttons to play.
        </div>
      )}
    </>
  );
}
