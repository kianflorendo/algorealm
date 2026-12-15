
import * as THREE from 'three';
import type { PegId } from '../hanoi.ts';

export const BASE_HEIGHT = 0.28;
export const REACTOR_CYAN = 0x58f5ff;

const REACTOR_DIM = 0x35627c;
const REACTOR_HOUSING = 0x151529;

export type ReactorLightingState = {
  chargeLevel: number;
  coreEmissiveIntensity: number;
  coreEmissiveColor: number;
  coreGlowOpacity: number;
  outerGlowOpacity: number;
  lightIntensity: number;
};

export function getReactorLightingState(
  peg: PegId,
  selected: boolean,
  chargeLevel = 0,
): ReactorLightingState {
  const charge = peg === 'C'
    ? THREE.MathUtils.clamp(chargeLevel, 0, 1)
    : 0;
  const energized = charge > 0.02;

  return {
    chargeLevel: charge,
    coreEmissiveIntensity: selected
      ? 1.65
      : 0.22 + charge * 1.85,
    coreEmissiveColor: selected || energized ? REACTOR_CYAN : 0x16374b,
    coreGlowOpacity: selected ? 0.58 : 0.13 + charge * 0.48,
    outerGlowOpacity: selected ? 0.24 : 0.06 + charge * 0.26,
    lightIntensity: selected ? 5.2 : 0.8 + charge * 5.8,
  };
}

export function applyReactorLightingState(
  base: THREE.Group,
  state: ReactorLightingState,
): void {
  const energized = state.chargeLevel > 0.02;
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
  const energySegments = base.userData.energySegments as
    | THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>[]
    | undefined;
  const segmentGlows = base.userData.segmentGlows as
    | THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>[]
    | undefined;
  const coreRing = base.userData.coreRing as
    | THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>
    | undefined;
  const centerRing = base.userData.centerRing as
    | THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>
    | undefined;
  const glass = base.userData.glass as
    | THREE.Mesh<THREE.CylinderGeometry, THREE.MeshPhysicalMaterial>
    | undefined;
  const electricArcs = base.userData.electricArcs as
    | Array<{
        glow: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>;
        core: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>;
      }>
    | undefined;

  if (core) {
    core.material.emissive.setHex(state.coreEmissiveColor);
    core.material.emissiveIntensity = state.coreEmissiveIntensity;
  }
  if (coreGlow) coreGlow.material.opacity = state.coreGlowOpacity;
  if (outerGlow) outerGlow.material.opacity = state.outerGlowOpacity;
  if (coreLight) coreLight.intensity = state.lightIntensity;

  const litSegments = Math.round(state.chargeLevel * (energySegments?.length ?? 0));
  energySegments?.forEach((segment, index) => {
    const active = index < litSegments;
    segment.material.color.setHex(active ? REACTOR_CYAN : REACTOR_DIM);
    segment.material.opacity = active ? 0.68 + state.chargeLevel * 0.30 : 0.14;
  });
  segmentGlows?.forEach((glow, index) => {
    glow.material.opacity = index < litSegments
      ? 0.12 + state.chargeLevel * 0.26
      : 0;
  });
  if (coreRing) {
    coreRing.material.color.setHex(energized ? REACTOR_CYAN : REACTOR_DIM);
    coreRing.material.opacity = 0.22 + state.chargeLevel * 0.76;
  }
  if (centerRing) {
    centerRing.material.color.setHex(energized ? 0xc3ffff : 0x426a7b);
    centerRing.material.opacity = 0.20 + state.chargeLevel * 0.75;
  }
  if (glass) glass.material.opacity = 0.18 - state.chargeLevel * 0.07;
  electricArcs?.forEach(({ glow, core }, index) => {
    const arcVariation = index % 2 === 0 ? 1 : 0.72;
    const steadyPower = state.chargeLevel >= 1 ? 0.38 : 0;
    glow.material.opacity = steadyPower * 0.56 * arcVariation;
    core.material.opacity = steadyPower * 0.9 * arcVariation;
  });
}

function createElectricArc(index: number, diskCount: number): {
  glow: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>;
  core: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>;
} {
  const angle = (index / 5) * Math.PI * 2;
  const points = Array.from({ length: 8 }, (_, pointIndex) => {
    const progress = pointIndex / 7;
    const wobble = pointIndex === 0 || pointIndex === 7
      ? 0
      : Math.sin(index * 9.1 + pointIndex * 5.7) * 0.13;
    // Stay outside the widest disk so the tower cannot occlude the bolt.
    const radius = 1.32 + wobble * 0.22;
    const arcAngle = angle + progress * 0.9 + wobble * 0.7;
    const height = 0.46 + progress * (0.25 + diskCount * 0.44 + (index % 3) * 0.12);

    return new THREE.Vector3(
      Math.cos(arcAngle) * radius,
      height + wobble * 0.6,
      Math.sin(arcAngle) * radius,
    );
  });
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');

  const glow = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 28, 0.06, 5, false),
    new THREE.MeshBasicMaterial({
      color: REACTOR_CYAN,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  glow.renderOrder = 7;

  const core = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 28, 0.018, 5, false),
    new THREE.MeshBasicMaterial({
      color: 0xe4ffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  core.renderOrder = 8;

  return { glow, core };
}

export function setElectricArcIntensity(
  base: THREE.Group,
  intensity: number,
): void {
  const electricArcs = base.userData.electricArcs as
    | Array<{
        glow: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>;
        core: THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial>;
      }>
    | undefined;
  const level = THREE.MathUtils.clamp(intensity, 0, 1.4);

  electricArcs?.forEach(({ glow, core }, index) => {
    const crackle = index % 2 === 0 ? 1 : 0.65;
    glow.material.opacity = Math.min(0.8, level * 0.58 * crackle);
    core.material.opacity = Math.min(1, level * 0.9 * crackle);
  });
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
 * Every peg starts in standby; peg C charges from its puzzle state.
 * Selection and energy feedback brighten the same cached parts.
 */
export default function createPegBase(
  peg: PegId,
  diskCount = 3,
): THREE.Group {
  const group = new THREE.Group();

  // Every reactor starts in standby. Charge is applied from puzzle state.
  const energyColor = REACTOR_DIM;
  const isDestination = peg === 'C';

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
      color: REACTOR_DIM,
      transparent: true,
      opacity: 0.65,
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
        opacity: 0.36,
      }),
    );

    energySegment.rotation.x = Math.PI / 2;
    energySegment.position.y = 0.38;
    segmentGroup.add(energySegment);

    if (isDestination) {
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
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );

      segmentGlow.rotation.x = Math.PI / 2;
      segmentGlow.position.y = 0.387;
      segmentGroup.add(segmentGlow);
      (group.userData.segmentGlows ??= []).push(segmentGlow);
    }

    if (isDestination) {
      (group.userData.energySegments ??= []).push(energySegment);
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
      color: 0x274b65,
      metalness: 0.12,
      roughness: 0.18,
      emissive: 0x16374b,
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.76,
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
      opacity: 0.43,
    }),
  );

  group.add(coreRing);
  if (isDestination) group.userData.coreRing = coreRing;

  const centerRing = createDiskRing(
    0.34,
    0.023,
    0.404,
    new THREE.MeshBasicMaterial({
      color: 0x426a7b,
      transparent: true,
      opacity: 0.36,
    }),
  );

  group.add(centerRing);
  if (isDestination) group.userData.centerRing = centerRing;

  const coreGlow = createDiskRing(
    0.57,
    0.15,
    0.407,
    new THREE.MeshBasicMaterial({
      color: REACTOR_CYAN,
      transparent: true,
      opacity: 0.13,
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
      opacity: 0.06,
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
      opacity: 0.18,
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
  if (isDestination) group.userData.glass = glass;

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

  if (isDestination) {
    const electricArcs: ReturnType<typeof createElectricArc>[] = [];
    const electricArcGroup = new THREE.Group();
    electricArcGroup.name = 'reactor-electric-arcs';

    for (let index = 0; index < 5; index++) {
      const arc = createElectricArc(index, diskCount);
      electricArcs.push(arc);
      electricArcGroup.add(arc.glow, arc.core);
    }

    group.add(electricArcGroup);
    group.userData.electricArcs = electricArcs;
  }

  const coreLight = new THREE.PointLight(
    REACTOR_CYAN,
    0.8,
    3.2,
    2,
  );

  coreLight.position.set(0, 0.52, 0);
  group.add(coreLight);
  group.userData.coreLight = coreLight;

  return group;
}
