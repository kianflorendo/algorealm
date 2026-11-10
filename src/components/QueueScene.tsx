import { useEffect, useRef } from 'react';
import * as THREE from 'three';

type QueueSceneProps = { items: number[] };

const colors = [0x30c0b7, 0xee227d, 0xfd8083, 0x498099, 0x852467];

export default function QueueScene({ items }: QueueSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#210c30');
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 6.2, 10);
    camera.lookAt(0, 0, 0);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      host.dataset.webgl = 'unavailable';
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    host.appendChild(renderer.domElement);
    groupRef.current = new THREE.Group();
    scene.add(groupRef.current);

    scene.add(new THREE.HemisphereLight(0xfd8083, 0x3b0855, 2.1));
    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(-4, 8, 5);
    key.castShadow = true;
    scene.add(key);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(15, 10), new THREE.MeshStandardMaterial({ color: 0x2a1238, roughness: 0.82 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.04;
    floor.receiveShadow = true;
    scene.add(floor);

    const lane = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.07, 2.3), new THREE.MeshStandardMaterial({ color: 0x321342, metalness: 0.28, roughness: 0.55 }));
    lane.position.y = 0.02;
    lane.receiveShadow = true;
    scene.add(lane);
    const edgeMaterial = new THREE.MeshBasicMaterial({ color: 0x30c0b7 });
    for (const z of [-1.16, 1.16]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.045, 0.045), edgeMaterial);
      edge.position.set(0, 0.08, z);
      scene.add(edge);
    }

    const resize = () => {
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      renderer.render(scene, camera);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    renderer.setAnimationLoop(() => renderer.render(scene, camera));

    return () => {
      observer.disconnect();
      renderer.setAnimationLoop(null);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      groupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    for (const child of [...group.children]) {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material) => material.dispose());
      }
      group.remove(child);
    }
    items.forEach((id, index) => {
      const color = colors[(id - 1) % colors.length];
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.58, 0.72),
        new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.12, emissive: color, emissiveIntensity: 0.09 }),
      );
      body.position.set(3.25 - index * 1.55, 0.43, 0);
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);
      for (const x of [-0.35, 0.35]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0x180922, roughness: 0.8 }));
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(body.position.x + x, 0.16, 0.37);
        group.add(wheel);
        const farWheel = wheel.clone();
        farWheel.position.z = -0.37;
        group.add(farWheel);
      }
    });
  }, [items]);

  return <div className="queue-scene" ref={hostRef} data-webgl="available" aria-hidden="true" />;
}
