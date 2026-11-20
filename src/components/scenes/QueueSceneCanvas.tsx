import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThreeScene, type SceneContext, type SceneController } from './useThreeScene';

type QueueSceneProps = { items: number[] };

type QueueSceneController = SceneController & { setItems: (items: number[]) => void };

const colors = [0x30c0b7, 0xee227d, 0xfd8083, 0x498099, 0x852467];
const FRONT_X = 3.25;
const VAN_STEP = 1.55;

const sceneOptions = {
  background: '#210c30',
  fov: 38,
  cameraPosition: [0, 6.2, 10],
  lookAt: [0, 0, 0],
  maxPixelRatio: 1.5,
} as const;

function buildQueueScene({ scene, requestRender }: SceneContext): QueueSceneController {
  scene.add(new THREE.HemisphereLight(0xfd8083, 0x3b0855, 2.1));
  const key = new THREE.DirectionalLight(0xffffff, 3.2);
  key.position.set(-4, 8, 5);
  scene.add(key);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(15, 10), new THREE.MeshStandardMaterial({ color: 0x2a1238, roughness: 0.82 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.04;
  scene.add(floor);

  const lane = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.07, 2.3), new THREE.MeshStandardMaterial({ color: 0x321342, metalness: 0.28, roughness: 0.55 }));
  lane.position.y = 0.02;
  scene.add(lane);

  const edgeGeometry = new THREE.BoxGeometry(9.5, 0.045, 0.045);
  const edgeMaterial = new THREE.MeshBasicMaterial({ color: 0x30c0b7 });
  for (const z of [-1.16, 1.16]) {
    const edge = new THREE.Mesh(edgeGeometry, edgeMaterial);
    edge.position.set(0, 0.08, z);
    scene.add(edge);
  }

  // Vans share one set of geometries and materials, created once and reused for every update.
  const vanGeometry = new THREE.BoxGeometry(1.15, 0.58, 0.72);
  const wheelGeometry = new THREE.CylinderGeometry(0.12, 0.12, 0.12, 16);
  const wheelMaterial = new THREE.MeshStandardMaterial({ color: 0x180922, roughness: 0.8 });
  const bodyMaterials = new Map<number, THREE.MeshStandardMaterial>();
  const vansGroup = new THREE.Group();
  scene.add(vansGroup);
  const vans = new Map<number, THREE.Group>();

  function bodyMaterialFor(id: number): THREE.MeshStandardMaterial {
    const count = colors.length;
    const color = colors[(((id - 1) % count) + count) % count] ?? 0xffffff;
    let material = bodyMaterials.get(color);
    if (!material) {
      material = new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.12, emissive: color, emissiveIntensity: 0.09 });
      bodyMaterials.set(color, material);
    }
    return material;
  }

  function createVan(id: number): THREE.Group {
    const van = new THREE.Group();
    const body = new THREE.Mesh(vanGeometry, bodyMaterialFor(id));
    body.position.y = 0.43;
    van.add(body);
    for (const x of [-0.35, 0.35]) {
      for (const z of [-0.37, 0.37]) {
        const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, 0.16, z);
        van.add(wheel);
      }
    }
    return van;
  }

  return {
    setItems(items) {
      const wanted = new Set(items);
      for (const [id, van] of vans) {
        if (!wanted.has(id)) {
          vansGroup.remove(van);
          vans.delete(id);
        }
      }
      items.forEach((id, index) => {
        let van = vans.get(id);
        if (!van) {
          van = createVan(id);
          vans.set(id, van);
          vansGroup.add(van);
        }
        van.position.x = FRONT_X - index * VAN_STEP;
      });
      requestRender();
    },
    dispose() {
      vans.clear();
      vanGeometry.dispose();
      wheelGeometry.dispose();
      wheelMaterial.dispose();
      edgeGeometry.dispose();
      bodyMaterials.forEach((material) => material.dispose());
      bodyMaterials.clear();
    },
  };
}

export default function QueueSceneCanvas({ items }: QueueSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useThreeScene(hostRef, buildQueueScene, sceneOptions);

  useEffect(() => {
    controllerRef.current?.setItems(items);
  }, [items, controllerRef]);

  return <div className="queue-scene" ref={hostRef} data-webgl="available" aria-hidden="true" />;
}