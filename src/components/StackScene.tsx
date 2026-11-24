import { useEffect, useRef } from 'react';
import * as THREE from 'three';

type StackSceneProps = {
  items: number[];
  capacity: number;
};

// Distinct colors for crates
const crateColors = [
  0xfd8083, // Coral / Orange (Crate 10 - target)
  0x30c0b7, // Cyan / Teal (Crate 20)
  0xee227d, // Magenta / Pink (Crate 30)
  0x498099, // Slate Blue (Crate 40)
  0xf5a623, // Amber
];

export default function StackScene({ items, capacity }: StackSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#1f0d2b');
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 4.5, 9.5);
    camera.lookAt(0, 1.8, 0);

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

    // Ambient & Directional Lights
    scene.add(new THREE.HemisphereLight(0xffa07a, 0x2d0a3d, 2.2));
    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(5, 10, 6);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x30c0b7, 1.5);
    rim.position.set(-5, 5, -3);
    scene.add(rim);

    // Ground Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 12),
      new THREE.MeshStandardMaterial({ color: 0x180922, roughness: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    scene.add(floor);

    // Silo structure (Base and vertical guide rails)
    const siloBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.2, 2.8),
      new THREE.MeshStandardMaterial({ color: 0x32143f, roughness: 0.5, metalness: 0.3 })
    );
    siloBase.position.set(0, 0.1, 0);
    scene.add(siloBase);

    // Vertical guide pillars representing the silo shaft (height based on capacity)
    const pillarHeight = capacity * 0.95 + 0.6;
    const pillarGeo = new THREE.BoxGeometry(0.12, pillarHeight, 0.12);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x51203d, metalness: 0.6, roughness: 0.3 });

    const cornerOffsets = [
      [-1.3, -1.3],
      [1.3, -1.3],
      [-1.3, 1.3],
      [1.3, 1.3],
    ];

    cornerOffsets.forEach(([px, pz]) => {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(px, pillarHeight / 2, pz);
      scene.add(pillar);
    });

    // Overhead Crane Gantry Beam
    const craneBeam = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 0.2, 0.4),
      new THREE.MeshStandardMaterial({ color: 0xfd8083, roughness: 0.4 })
    );
    craneBeam.position.set(0, pillarHeight + 0.8, 0);
    scene.add(craneBeam);

    // Crane Cable & Hook hanging down
    const cable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.8, 8),
      new THREE.MeshBasicMaterial({ color: 0xe0e0e0 })
    );
    cable.position.set(0, pillarHeight + 0.35, 0);
    scene.add(cable);

    const hook = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.15, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xf5a623 })
    );
    hook.position.set(0, pillarHeight - 0.08, 0);
    scene.add(hook);

    // Resize observer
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
  }, [capacity]);

  // Update Crates inside group whenever items change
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

    const crateHeight = 0.85;
    const crateWidth = 2.0;
    const crateDepth = 2.0;

    items.forEach((id, index) => {
      const colorIndex = (id / 10 - 1) % crateColors.length;
      const color = crateColors[Math.abs(colorIndex) % crateColors.length] || 0xfd8083;
      const isTop = index === items.length - 1;

      // Crate body
      const crateMesh = new THREE.Mesh(
        new THREE.BoxGeometry(crateWidth, crateHeight - 0.08, crateDepth),
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.35,
          metalness: 0.2,
          emissive: color,
          emissiveIntensity: isTop ? 0.18 : 0.04,
        })
      );

      // Y position stacks each crate from bottom (index 0) upwards
      const yPos = 0.2 + index * crateHeight + (crateHeight - 0.08) / 2;
      crateMesh.position.set(0, yPos, 0);
      group.add(crateMesh);

      // Corner rim accents for visual clarity of crate edges
      const edgeWire = new THREE.Mesh(
        new THREE.BoxGeometry(crateWidth + 0.04, 0.08, crateDepth + 0.04),
        new THREE.MeshBasicMaterial({ color: isTop ? 0xffffff : 0x210c30 })
      );
      edgeWire.position.set(0, yPos + (crateHeight - 0.08) / 2, 0);
      group.add(edgeWire);
    });
  }, [items]);

  return <div className="stack-scene" ref={hostRef} data-webgl="available" aria-hidden="true" />;
}
