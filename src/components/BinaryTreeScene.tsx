
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

import type { TreeNode } from '../games/binary-tree/tree.ts';
import { easeOutCubic, MotionTimeline } from './scenes/motion';

type BinaryTreeSceneProps = {
  root: TreeNode | null;
  activated: string[];
};

type PositionedNode = {
  node: TreeNode;
  x: number;
  y: number;
  parentId: string | null;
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
  parentId: string;
  childId: string;
  line: THREE.Mesh<
    THREE.CylinderGeometry,
    THREE.MeshBasicMaterial
  >;
  glow: THREE.Mesh<
    THREE.CylinderGeometry,
    THREE.MeshBasicMaterial
  >;
};

type SceneController = {
  update: (activated: string[]) => void;
};

const NODE_RADIUS = 0.42;
const HORIZONTAL_SPACING = 2.7;
const VERTICAL_SPACING = 1.65;
const CAMERA_PADDING = 1.35;

const INACTIVE_CONNECTION_RADIUS = 0.025;
const ACTIVE_CONNECTION_RADIUS = 0.038;

const COLORS = {
  inactiveNode: 0x103b4d,
  inactiveRing: 0x25475a,
  inactiveConnection: 0x40516d,

  activeNode: 0x0f9e9c,
  activeRing: 0x5cfff0,
  activeConnection: 0x44eade,

  platform: 0x261d4a,
  platformTrim: 0x483b78,
};

function positionNodes(
  root: TreeNode | null,
): PositionedNode[] {
  if (!root) {
    return [];
  }

  const positions: PositionedNode[] = [];

  function visit(
    node: TreeNode,
    x: number,
    y: number,
    spacing: number,
    parentId: string | null,
  ) {
    positions.push({
      node,
      x,
      y,
      parentId,
    });

    if (node.left) {
      visit(
        node.left,
        x - spacing,
        y - VERTICAL_SPACING,
        spacing / 2,
        node.id,
      );
    }

    if (node.right) {
      visit(
        node.right,
        x + spacing,
        y - VERTICAL_SPACING,
        spacing / 2,
        node.id,
      );
    }
  }

  visit(root, 0, 0, HORIZONTAL_SPACING, null);

  return positions;
}

function createNodeLabel(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');

  canvas.width = 256;
  canvas.height = 256;

  const context = canvas.getContext('2d');

  if (context) {
    context.clearRect(0, 0, 256, 256);

    // Dark letters for better contrast on bright nodes.
    context.font = '900 160px Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    context.lineWidth = 8;
    context.strokeStyle = '#d9fff9';
    context.strokeText(text, 128, 130, 220);

    context.fillStyle = '#10263b';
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

  sprite.scale.set(0.48, 0.48, 1);
  sprite.renderOrder = 10;
  sprite.visible = true;

  return sprite;
}

function createConnection(
  start: THREE.Vector3,
  end: THREE.Vector3,
  radius: number,
  color: number,
) {
  const direction = new THREE.Vector3().subVectors(
    end,
    start,
  );

  const length = direction.length();

  const geometry = new THREE.CylinderGeometry(
    radius,
    radius,
    length,
    8,
  );

  const material = new THREE.MeshBasicMaterial({
    color,
  });

  const mesh = new THREE.Mesh(geometry, material);

  mesh.position
    .copy(start)
    .add(end)
    .multiplyScalar(0.5);

  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.normalize(),
  );

  return mesh;
}

export default function BinaryTreeScene({
  root,
  activated,
}: BinaryTreeSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  const controllerRef = useRef<SceneController | null>(
    null,
  );

  const activatedRef = useRef(activated);
  activatedRef.current = activated;
  const [webglUnavailable, setWebglUnavailable] = useState(false);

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
      100,
    );

    const positions = positionNodes(root);

    const group = new THREE.Group();
    scene.add(group);

    const ambientLight = new THREE.AmbientLight(
      0xffffff,
      1.15,
    );

    scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(
      0xa5fff6,
      1.6,
    );

    mainLight.position.set(-4, 7, 10);
    scene.add(mainLight);

    const fillLight = new THREE.DirectionalLight(
      0x9a65e8,
      0.65,
    );

    fillLight.position.set(5, -3, 6);
    scene.add(fillLight);

    const positionMap = new Map(
      positions.map(({ node, x, y }) => [
        node.id,
        { x, y },
      ]),
    );

    const visualNodes = new Map<string, VisualNode>();
    const visualConnections: VisualConnection[] = [];

    // --------------------------------------------------
    // THICKER PARENT-CHILD CONNECTIONS
    // --------------------------------------------------

    for (const { node, x, y, parentId } of positions) {
      if (!parentId) {
        continue;
      }

      const parent = positionMap.get(parentId);

      if (!parent) {
        continue;
      }

      const start = new THREE.Vector3(
        parent.x,
        parent.y,
        -0.25,
      );

      const end = new THREE.Vector3(
        x,
        y,
        -0.25,
      );

      // Dark connection before activation.
      const line = createConnection(
        start,
        end,
        INACTIVE_CONNECTION_RADIUS,
        COLORS.inactiveConnection,
      );

      group.add(line);

      // Brighter and thicker when powered.
      const glow = createConnection(
        start.clone().add(
          new THREE.Vector3(0, 0, 0.055),
        ),
        end.clone().add(
          new THREE.Vector3(0, 0, 0.055),
        ),
        ACTIVE_CONNECTION_RADIUS,
        COLORS.activeConnection,
      );

      glow.visible = false;

      group.add(glow);

      visualConnections.push({
        parentId,
        childId: node.id,
        line,
        glow,
      });
    }

    // --------------------------------------------------
    // FLOATING ENERGY NODES
    // --------------------------------------------------

    for (const { node, x, y } of positions) {
      const nodeGroup = new THREE.Group();

      nodeGroup.position.set(x, y, 0);
      group.add(nodeGroup);

      // Circular platform.
      const baseGeometry = new THREE.CylinderGeometry(
        0.56,
        0.61,
        0.13,
        36,
      );

      const baseMaterial =
        new THREE.MeshStandardMaterial({
          color: COLORS.platform,
          metalness: 0.5,
          roughness: 0.4,
        });

      const base = new THREE.Mesh(
        baseGeometry,
        baseMaterial,
      );

      base.rotation.x = Math.PI / 2;
      base.position.z = -0.38;

      nodeGroup.add(base);

      // Platform trim.
      const trimGeometry = new THREE.TorusGeometry(
        0.56,
        0.035,
        8,
        40,
      );

      const trimMaterial =
        new THREE.MeshBasicMaterial({
          color: COLORS.platformTrim,
        });

      const trim = new THREE.Mesh(
        trimGeometry,
        trimMaterial,
      );

      trim.position.z = -0.29;
      nodeGroup.add(trim);

      // Base light.
      const baseLightGeometry = new THREE.TorusGeometry(
        0.48,
        0.035,
        8,
        40,
      );

      const baseLightMaterial =
        new THREE.MeshBasicMaterial({
          color: COLORS.inactiveRing,
          transparent: true,
          opacity: 0.35,
        });

      const baseLight = new THREE.Mesh(
        baseLightGeometry,
        baseLightMaterial,
      );

      baseLight.position.z = -0.2;
      nodeGroup.add(baseLight);

      // Main sphere.
      const sphereGeometry = new THREE.SphereGeometry(
        NODE_RADIUS,
        32,
        24,
      );

      const sphereMaterial =
        new THREE.MeshStandardMaterial({
          color: COLORS.inactiveNode,
          metalness: 0.25,
          roughness: 0.32,
          emissive: COLORS.activeNode,
          emissiveIntensity: 0,
        });

      const sphere = new THREE.Mesh(
        sphereGeometry,
        sphereMaterial,
      );

      sphere.position.z = 0.1;
      nodeGroup.add(sphere);

      // Outer ring.
      const ringGeometry = new THREE.TorusGeometry(
        NODE_RADIUS + 0.045,
        0.035,
        10,
        48,
      );

      const ringMaterial =
        new THREE.MeshBasicMaterial({
          color: COLORS.inactiveRing,
          transparent: true,
          opacity: 0.45,
        });

      const ring = new THREE.Mesh(
        ringGeometry,
        ringMaterial,
      );

      ring.position.z = 0.2;
      nodeGroup.add(ring);

      // Soft halo after activation.
      const haloGeometry = new THREE.SphereGeometry(
        NODE_RADIUS + 0.16,
        24,
        16,
      );

      const haloMaterial =
        new THREE.MeshBasicMaterial({
          color: COLORS.activeRing,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });

      const halo = new THREE.Mesh(
        haloGeometry,
        haloMaterial,
      );

      halo.position.z = 0.1;
      halo.visible = false;

      nodeGroup.add(halo);

      // Node letter.
      const label = createNodeLabel(node.id);

      label.position.set(0, 0, 0.62);
      nodeGroup.add(label);

      visualNodes.set(node.id, {
        group: nodeGroup,
        sphere,
        halo,
        ring,
        baseLight,
        label,
      });
    }

    // --------------------------------------------------
    // DYNAMIC CAMERA FOR A-G THROUGH A-L
    // --------------------------------------------------

    const minX =
      positions.length > 0
        ? Math.min(...positions.map((item) => item.x))
        : -1;

    const maxX =
      positions.length > 0
        ? Math.max(...positions.map((item) => item.x))
        : 1;

    const minY =
      positions.length > 0
        ? Math.min(...positions.map((item) => item.y))
        : -1;

    const maxY =
      positions.length > 0
        ? Math.max(...positions.map((item) => item.y))
        : 1;

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const treeWidth =
      maxX - minX + NODE_RADIUS * 2;

    const treeHeight =
      maxY - minY + NODE_RADIUS * 2;

    const requiredWidth = treeWidth * CAMERA_PADDING;
    const requiredHeight = treeHeight * CAMERA_PADDING;

    camera.position.set(centerX, centerY, 15);
    camera.lookAt(centerX, centerY, 0);

    let contextLost = false;
    let disposed = false;
    let animationFrameId = 0;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motion = new MotionTimeline(prefersReducedMotion);
    const activatedBefore = new Set<string>();

    function render() {
      if (!contextLost && !disposed) {
        renderer.render(scene, camera);
      }
    }

    function scheduleAnimation() {
      if (animationFrameId !== 0 || disposed || contextLost) return;
      const frame = (timeMs: number) => {
        animationFrameId = 0;
        const keepAnimating = motion.tick(timeMs);
        render();
        if (keepAnimating) animationFrameId = requestAnimationFrame(frame);
      };
      animationFrameId = requestAnimationFrame(frame);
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

      const aspect = width / height;

      const visibleHeight = Math.max(
        requiredHeight,
        requiredWidth / aspect,
      );

      const visibleWidth = visibleHeight * aspect;

      camera.left = -visibleWidth / 2;
      camera.right = visibleWidth / 2;
      camera.top = visibleHeight / 2;
      camera.bottom = -visibleHeight / 2;

      camera.updateProjectionMatrix();

      renderer.setSize(width, height, false);
      render();
    }

    // --------------------------------------------------
    // UPDATE ACTIVATED NODES AND CONNECTIONS
    // --------------------------------------------------

    const controller: SceneController = {
      update(currentActivated) {
        const activeSet = new Set(currentActivated);

        for (const [id, visual] of visualNodes) {
          const isActive = activeSet.has(id);

          // A node glows only after correct activation.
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

        // Connections glow only when both endpoints
        // are activated.
        for (const connection of visualConnections) {
          const isPowered =
            activeSet.has(connection.parentId) &&
            activeSet.has(connection.childId);

          connection.line.material.color.setHex(
            isPowered
              ? COLORS.activeConnection
              : COLORS.inactiveConnection,
          );

          connection.glow.visible = isPowered;
        }

        activatedBefore.clear();
        for (const id of currentActivated) activatedBefore.add(id);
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
      controller.update(activatedRef.current);
    };

    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(resize)
        : null;

    observer?.observe(host);
    window.addEventListener('resize', resize);

    resize();
    controller.update(activatedRef.current);

    return () => {
      disposed = true;
      if (animationFrameId !== 0) cancelAnimationFrame(animationFrameId);
      motion.clear();
      controllerRef.current = null;

      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      observer?.disconnect();
      window.removeEventListener('resize', resize);

      group.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();

          const materials = Array.isArray(
            object.material,
          )
            ? object.material
            : [object.material];

          for (const material of materials) {
            material.dispose();
          }
        }

        if (object instanceof THREE.Sprite) {
          object.material.map?.dispose();
          object.material.dispose();
        }
      });

      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [root]);

  useEffect(() => {
    controllerRef.current?.update(activated);
  }, [activated]);

  return (
    <>
      <div
        ref={hostRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          right: 0,
          top: 0,
          width: '66%',
          height: '100%',
          overflow: 'hidden',
        }}
      />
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
