
import * as THREE from 'three';
import type { PegId } from '../hanoi.ts';

export const BASE_HEIGHT = 0.28;
export const REACTOR_CYAN = 0x58f5ff;

const REACTOR_DIM = 0x35627c;
const REACTOR_HOUSING = 0x151529;

export type ReactorLightingState = {
  coreEmissiveIntensity: number;
  coreEmissiveColor: number;
  coreGlowOpacity: number;
  outerGlowOpacity: number;
  lightIntensity: number;
};

export function getReactorLightingState(
  peg: PegId,
  selected: boolean,
): ReactorLightingState {
  const powered = peg === 'C';

  return {
    coreEmissiveIntensity: selected ? 1.65 : powered ? 1.2 : 0.22,
    coreEmissiveColor: selected || powered ? REACTOR_CYAN : 0x16374b,
    coreGlowOpacity: selected ? 0.58 : powered ? 0.29 : 0.13,
    outerGlowOpacity: selected ? 0.24 : powered ? 0.16 : 0.06,
    lightIntensity: selected ? 5.2 : powered ? 3.5 : 0.8,
  };
}

export function applyReactorLightingState(
  base: THREE.Group,
  state: ReactorLightingState,
): void {
  const core = base.userData.core as
    | THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>
    | undefined;
  const coreGlow = base.userData.coreGlow as
    | THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>
    | undefined;
  const outerGlow = base.userData.outerGlow as
    | THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>
    | undefined;
  const coreLight = base.userData.coreLight as
    | THREE.PointLight
    | undefined;

  if (core) {
    core.material.emissive.setHex(state.coreEmissiveColor);
    core.material.emissiveIntensity = state.coreEmissiveIntensity;
  }
  if (coreGlow) coreGlow.material.opacity = state.coreGlowOpacity;
  if (outerGlow) outerGlow.material.opacity = state.outerGlowOpacity;
  if (coreLight) coreLight.intensity = state.lightIntensity;
}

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
 * Creates the arc-reactor platform beneath a peg.
 *
 * Every peg has a low-energy core; peg C starts powered.
 * Selection and move feedback brighten the same cached parts.
 */
export default function createPegBase(
  peg: PegId,
): THREE.Group {
  const group = new THREE.Group();

  const powered = peg === 'C';

  const energyColor = powered
    ? REACTOR_CYAN
    : REACTOR_DIM;

  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(
      1.45,
      1.55,
      BASE_HEIGHT,
      64,
    ),
    new THREE.MeshStandardMaterial({
      color: REACTOR_HOUSING,
      metalness: 0.72,
      roughness: 0.28,
      emissive: 0x09071b,
      emissiveIntensity: 0.14,
    }),
  );

  housing.position.y = 0.15;
  housing.receiveShadow = true;
  group.add(housing);

  const reactorFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(
      1.29,
      1.29,
      0.025,
      64,
    ),
    new THREE.MeshStandardMaterial({
      color: 0x101a30,
      metalness: 0.5,
      roughness: 0.38,
    }),
  );

  reactorFloor.position.y = 0.307;
  group.add(reactorFloor);

  const outerFrame = createDiskRing(
    1.30,
    0.105,
    0.328,
    new THREE.MeshStandardMaterial({
      color: 0x172a40,
      metalness: 0.78,
      roughness: 0.24,
    }),
  );

  group.add(outerFrame);

  const outerHighlight = createDiskRing(
    1.34,
    0.018,
    0.353,
    new THREE.MeshBasicMaterial({
      color: powered ? 0x58f5ff : 0x498099,
      transparent: true,
      opacity: powered ? 0.95 : 0.65,
    }),
  );

  group.add(outerHighlight);
  group.userData.outlineRing = outerHighlight;

  const segmentCount = 8;

  for (let index = 0; index < segmentCount; index++) {
    const angle =
      (index / segmentCount) * Math.PI * 2;

    const segmentGroup = new THREE.Group();
    segmentGroup.rotation.y = angle;

    const segmentChannel = new THREE.Mesh(
      new THREE.TorusGeometry(
        0.99,
        0.16,
        8,
        18,
        0.55,
      ),
      new THREE.MeshStandardMaterial({
        color: 0x14283d,
        metalness: 0.65,
        roughness: 0.26,
      }),
    );

    segmentChannel.rotation.x = Math.PI / 2;
    segmentChannel.position.y = 0.354;
    segmentGroup.add(segmentChannel);

    const energySegment = new THREE.Mesh(
      new THREE.TorusGeometry(
        0.99,
        0.09,
        8,
        18,
        0.45,
      ),
      new THREE.MeshBasicMaterial({
        color: energyColor,
        transparent: true,
        opacity: powered ? 0.98 : 0.36,
      }),
    );

    energySegment.rotation.x = Math.PI / 2;
    energySegment.position.y = 0.38;
    segmentGroup.add(energySegment);

    if (powered) {
      const segmentGlow = new THREE.Mesh(
        new THREE.TorusGeometry(
          0.99,
          0.17,
          8,
          18,
          0.45,
        ),
        new THREE.MeshBasicMaterial({
          color: REACTOR_CYAN,
          transparent: true,
          opacity: 0.20,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );

      segmentGlow.rotation.x = Math.PI / 2;
      segmentGlow.position.y = 0.387;
      segmentGroup.add(segmentGlow);
    }

    group.add(segmentGroup);
  }

  for (let index = 0; index < segmentCount; index++) {
    const angle =
      (index / segmentCount) * Math.PI * 2 +
      Math.PI / segmentCount;

    const brace = new THREE.Mesh(
      new THREE.BoxGeometry(
        0.11,
        0.055,
        0.36,
      ),
      new THREE.MeshStandardMaterial({
        color: 0x0d182a,
        metalness: 0.75,
        roughness: 0.3,
      }),
    );

    brace.position.set(
      Math.sin(angle) * 1.0,
      0.394,
      Math.cos(angle) * 1.0,
    );

    brace.rotation.y = angle;
    group.add(brace);
  }

  const innerHousing = createDiskRing(
    0.67,
    0.095,
    0.363,
    new THREE.MeshStandardMaterial({
      color: 0x18334a,
      metalness: 0.78,
      roughness: 0.25,
    }),
  );

  group.add(innerHousing);

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(
      0.56,
      0.56,
      0.045,
      48,
    ),
    new THREE.MeshStandardMaterial({
      color: powered ? 0x7bdff2 : 0x274b65,
      metalness: 0.12,
      roughness: 0.18,
      emissive: powered ? REACTOR_CYAN : 0x16374b,
      emissiveIntensity: powered ? 1.2 : 0.22,
      transparent: true,
      opacity: powered ? 1 : 0.76,
    }),
  );

  core.position.y = 0.365;
  group.add(core);
  group.userData.core = core;

  const coreRing = createDiskRing(
    0.57,
    0.045,
    0.400,
    new THREE.MeshBasicMaterial({
      color: energyColor,
      transparent: true,
      opacity: powered ? 1 : 0.43,
    }),
  );

  group.add(coreRing);

  const centerRing = createDiskRing(
    0.34,
    0.023,
    0.404,
    new THREE.MeshBasicMaterial({
      color: powered ? 0xc3ffff : 0x426a7b,
      transparent: true,
      opacity: powered ? 0.95 : 0.36,
    }),
  );

  group.add(centerRing);

  const coreGlow = createDiskRing(
    0.57,
    0.15,
    0.407,
    new THREE.MeshBasicMaterial({
      color: REACTOR_CYAN,
      transparent: true,
      opacity: powered ? 0.29 : 0.13,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

  group.add(coreGlow);
  group.userData.coreGlow = coreGlow;

  const outerGlow = createDiskRing(
    1.27,
    0.12,
    0.392,
    new THREE.MeshBasicMaterial({
      color: REACTOR_CYAN,
      transparent: true,
      opacity: powered ? 0.16 : 0.06,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

  group.add(outerGlow);
  group.userData.outerGlow = outerGlow;

  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(
      1.26,
      1.26,
      0.018,
      64,
    ),
    new THREE.MeshPhysicalMaterial({
      color: 0x496787,
      transparent: true,
      opacity: powered ? 0.12 : 0.18,
      transmission: 0,
      metalness: 0.05,
      roughness: 0.14,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );

  glass.position.y = 0.429;
  glass.renderOrder = 5;
  group.add(glass);

  const glassHighlight = createDiskRing(
    1.23,
    0.012,
    0.442,
    new THREE.MeshBasicMaterial({
      color: 0x6598b5,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );

  glassHighlight.renderOrder = 6;
  group.add(glassHighlight);

  const coreLight = new THREE.PointLight(
    REACTOR_CYAN,
    powered ? 3.5 : 0.8,
    3.2,
    2,
  );

  coreLight.position.set(0, 0.52, 0);
  group.add(coreLight);
  group.userData.coreLight = coreLight;

  return group;
}
