
import * as THREE from 'three';

const DISK_COLORS = [
  0x42e8ff,
  0x8b7dff,
  0xe36aff,
  0xff9ac6,
  0x63e7c9,
  0xffc978,
  0x74a7ff,
  0xd8a7ff,
];

export const DISK_HEIGHT = 0.38;
export const DISK_GAP = 0.06;

export type DiskTravelEffects = {
  body: THREE.MeshStandardMaterial;
  bodyBaseEmissiveIntensity: number;
  rims: Array<{
    material: THREE.MeshBasicMaterial;
    baseColor: THREE.Color;
    baseOpacity: number;
  }>;
};

function createDiskRing(
  radius: number,
  tubeRadius: number,
  height: number,
  material: THREE.Material,
): THREE.Mesh {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(
      radius,
      tubeRadius,
      10,
      64,
    ),
    material,
  );

  ring.rotation.x = Math.PI / 2;
  ring.position.y = height;

  return ring;
}

/**
 * Creates one energy disk for the Tower of Hanoi scene.
 *
 * Disks retain their original color and geometry.
 * Disks on peg C receive the powered neon effect.
 */
export default function createDisk(
  disk: number,
  powered: boolean,
): THREE.Group {
  const group = new THREE.Group();

  const radius = 0.65 + disk * 0.17;

  const color = new THREE.Color(
    DISK_COLORS[(disk - 1) % DISK_COLORS.length],
  );

  const bodyColor = color.clone().multiplyScalar(0.26);

  const mainMaterial = new THREE.MeshStandardMaterial({
    color: bodyColor,
    metalness: 0.42,
    roughness: 0.34,
    emissive: color,
    emissiveIntensity: powered ? 0.12 : 0.045,
  });

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(
      radius,
      radius,
      DISK_HEIGHT,
      48,
    ),
    mainMaterial,
  );

  body.castShadow = true;
  body.receiveShadow = true;

  group.add(body);

  const rimColor = powered
    ? color.clone()
    : color.clone().multiplyScalar(0.54);

  const topRimHeight = DISK_HEIGHT / 2 + 0.015;

  const topRimMaterial = new THREE.MeshBasicMaterial({
    color: rimColor,
    transparent: true,
    opacity: powered ? 1 : 0.85,
  });
  const topRim = createDiskRing(
    radius - 0.04,
    0.035,
    topRimHeight,
    topRimMaterial,
  );

  group.add(topRim);

  const bottomRimMaterial = new THREE.MeshBasicMaterial({
    color: powered
      ? color.clone()
      : color.clone().multiplyScalar(0.38),
    transparent: true,
    opacity: powered ? 0.95 : 0.55,
  });
  const bottomRim = createDiskRing(
    radius - 0.035,
    0.027,
    -DISK_HEIGHT / 2 + 0.022,
    bottomRimMaterial,
  );

  group.add(bottomRim);

  if (powered) {
    const innerGlow = createDiskRing(
      radius - 0.04,
      0.075,
      topRimHeight,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );

    group.add(innerGlow);

    const outerGlow = createDiskRing(
      radius - 0.04,
      0.15,
      topRimHeight,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );

    group.add(outerGlow);

    const bottomGlow = createDiskRing(
      radius - 0.035,
      0.075,
      -DISK_HEIGHT / 2 + 0.022,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );

    group.add(bottomGlow);
  }

  const center = new THREE.Mesh(
    new THREE.CylinderGeometry(
      0.18,
      0.18,
      DISK_HEIGHT + 0.025,
      24,
    ),
    new THREE.MeshStandardMaterial({
      color: 0x15102c,
      metalness: 0.5,
      roughness: 0.35,
    }),
  );

  center.position.y = 0.015;
  group.add(center);

  group.userData.disk = disk;
  group.userData.powered = powered;
  group.userData.travelEffects = {
    body: mainMaterial,
    bodyBaseEmissiveIntensity: mainMaterial.emissiveIntensity,
    rims: [topRimMaterial, bottomRimMaterial].map((material) => ({
      material,
      baseColor: material.color.clone(),
      baseOpacity: material.opacity,
    })),
  } satisfies DiskTravelEffects;

  return group;
}
