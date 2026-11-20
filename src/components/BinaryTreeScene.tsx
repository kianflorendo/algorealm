
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

import type { TreeNode } from '../games/binary-tree/tree.ts';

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
  mesh: THREE.Mesh<
    THREE.SphereGeometry,
    THREE.MeshStandardMaterial
  >;
  label: THREE.Sprite;
};

type SceneController = {
  update: (activated: string[]) => void;
};

const NODE_RADIUS = 0.42;
const HORIZONTAL_SPACING = 2.4;
const VERTICAL_SPACING = 1.5;
const CAMERA_PADDING = 1.4;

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
    context.fillStyle = '#ffffff';
    context.font = 'bold 150px Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, 128, 128, 220);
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
  sprite.scale.set(0.46, 0.46, 1);
  sprite.renderOrder = 10;
  sprite.visible = false;

  return sprite;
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
      });
    } catch {
      host.textContent =
        '3D visualization unavailable. Use the node buttons to play.';
      return;
    }

    const canvas = renderer.domElement;

    // Keep the displayed canvas dimensions synchronized
    // with the actual renderer dimensions.
    canvas.style.setProperty('display', 'block', 'important');
    canvas.style.setProperty('width', '100%', 'important');
    canvas.style.setProperty('height', '100%', 'important');
    canvas.style.setProperty('position', 'relative', 'important');

    host.replaceChildren(canvas);

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, 1.5),
    );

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

    scene.add(new THREE.AmbientLight(0xffffff, 1.5));

    const light = new THREE.DirectionalLight(
      0xffffff,
      2,
    );

    light.position.set(4, 8, 10);
    scene.add(light);

    const positionMap = new Map(
      positions.map(({ node, x, y }) => [
        node.id,
        { x, y },
      ]),
    );

    const visualNodes = new Map<string, VisualNode>();

    // Draw parent-child connections.
    for (const { x, y, parentId } of positions) {
      if (!parentId) {
        continue;
      }

      const parent = positionMap.get(parentId);

      if (!parent) {
        continue;
      }

      const geometry =
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(parent.x, parent.y, 0),
          new THREE.Vector3(x, y, 0),
        ]);

      const material = new THREE.LineBasicMaterial({
        color: 0x64748b,
      });

      const line = new THREE.Line(geometry, material);
      group.add(line);
    }

    // Create every sphere and label only once.
    for (const { node, x, y } of positions) {
      const geometry = new THREE.SphereGeometry(
        NODE_RADIUS,
        24,
        16,
      );

      const material = new THREE.MeshStandardMaterial({
        color: 0x164e63,
        metalness: 0.15,
        roughness: 0.45,
      });

      const mesh = new THREE.Mesh(
        geometry,
        material,
      );

      mesh.position.set(x, y, 0);
      group.add(mesh);

      const label = createNodeLabel(node.id);
      label.position.set(x, y, NODE_RADIUS + 0.08);
      group.add(label);

      visualNodes.set(node.id, {
        mesh,
        label,
      });
    }

    // Find the bounds of the complete tree.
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

    // Add breathing room on all sides.
    const requiredWidth = treeWidth * CAMERA_PADDING;
    const requiredHeight = treeHeight * CAMERA_PADDING;

    camera.position.set(centerX, centerY, 15);
    camera.lookAt(centerX, centerY, 0);

    function render() {
      renderer.render(scene, camera);
    }

    function resize() {
      const rect = host!.getBoundingClientRect();

      const width = Math.max(Math.round(rect.width), 1);
      const height = Math.max(Math.round(rect.height), 1);

      // Calculate the camera using the same dimensions
      // as the actual canvas display area.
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

    const controller: SceneController = {
      update(currentActivated) {
        const activeSet = new Set(currentActivated);

        for (const [id, visual] of visualNodes) {
          const isActive = activeSet.has(id);

          visual.mesh.material.color.setHex(
            isActive ? 0x0f766e : 0x164e63,
          );

          // Never reveal an unactivated node's letter.
          visual.label.visible = isActive;
        }

        render();
      },
    };

    controllerRef.current = controller;

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(resize)
        : null;

    observer?.observe(host);

    window.addEventListener('resize', resize);

    resize();
    controller.update(activatedRef.current);

    return () => {
      controllerRef.current = null;

      observer?.disconnect();
      window.removeEventListener('resize', resize);

      group.traverse((object) => {
        if (
          object instanceof THREE.Mesh ||
          object instanceof THREE.Line
        ) {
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
      canvas.remove();
    };
  }, [root]);

  useEffect(() => {
    controllerRef.current?.update(activated);
  }, [activated]);

  return (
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
  );
}
