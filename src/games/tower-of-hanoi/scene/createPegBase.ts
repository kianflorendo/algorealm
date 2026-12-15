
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
}

type ElectricArcVariant = {
  group: THREE.Group;
  glowMaterials: THREE.MeshBasicMaterial[];
  coreMaterials: THREE.MeshBasicMaterial[];
};

/** A piecewise-linear path keeps the discharge crisp instead of cable-smooth. */
class JaggedElectricPath extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly points: THREE.Vector3[]) {
    super();
  }

  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const segmentCount = this.points.length - 1;
    const scaledT = THREE.MathUtils.clamp(t, 0, 1) * segmentCount;
    const segment = Math.min(Math.floor(scaledT), segmentCount - 1);
    const segmentProgress = scaledT - segment;

    return target.copy(this.points[segment]).lerp(
      this.points[segment + 1],
      segmentProgress,
    );
  }
}

function seededVariation(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return (value - Math.floor(value)) * 2 - 1;
}

function createElectricBolt(
  points: THREE.Vector3[],
  radius: number,
  material: THREE.MeshBasicMaterial,
  renderOrder: number,
): THREE.Mesh<THREE.TubeGeometry, THREE.MeshBasicMaterial> {
  const path = new JaggedElectricPath(points);
  const geometry = new THREE.TubeGeometry(
    path,
    (points.length - 1) * 5,
    radius,
    5,
    false,
  );
  const bolt = new THREE.Mesh(geometry, material);
  bolt.renderOrder = renderOrder;
  bolt.frustumCulled = false;
  return bolt;
}

function createElectricArcVariant(
  variantIndex: number,
  diskCount: number,
): ElectricArcVariant {
  const group = new THREE.Group();
  group.name = `reactor-electric-arc-${variantIndex + 1}`;
  group.visible = false;
  const glowMaterials: THREE.MeshBasicMaterial[] = [];
  const coreMaterials: THREE.MeshBasicMaterial[] = [];
  const rise = Math.min(1.2, 0.3 + diskCount * 0.16);
  const radii = [0.56, 0.78, 0.96, 1.12, 1.31];

  const addBolt = (points: THREE.Vector3[]) => {
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: REACTOR_CYAN,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const coreMaterial = new THREE.MeshBasicMaterial({
      color: 0xf1ffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    glowMaterials.push(glowMaterial);
    coreMaterials.push(coreMaterial);
    group.add(createElectricBolt(points, 0.034, glowMaterial, 7));
    group.add(createElectricBolt(points, 0.009, coreMaterial, 8));
  };

  // Four short discharges jump between the reactor ring and nearby electrodes.
  // Each fork has its own jagged path; no arc wraps around the stack like a cable.
  for (let boltIndex = 0; boltIndex < 4; boltIndex++) {
    const seed = variantIndex * 37 + boltIndex * 11;
    const angle = boltIndex * (Math.PI / 2)
      + variantIndex * 0.17
      + seededVariation(seed) * 0.12;
    const points = radii.map((radius, pointIndex) => {
      const variation = seededVariation(seed + pointIndex + 1);
      const localAngle = angle + variation * (pointIndex === 0 ? 0.04 : 0.14);
      const height = [
        0.43,
        0.52 + rise * 0.16,
        0.49 + rise * 0.38,
        0.66 + rise * 0.67,
        0.61 + rise * (0.84 + variation * 0.08),
      ][pointIndex];

      return new THREE.Vector3(
        Math.cos(localAngle) * radius,
        height,
        Math.sin(localAngle) * radius,
      );
    });
    addBolt(points);

    const forkStart = points[2];
    const forkDirection = angle + 0.26 + seededVariation(seed + 9) * 0.15;
    addBolt([
      forkStart.clone(),
      new THREE.Vector3(
        Math.cos(forkDirection) * 1.13,
        forkStart.y + rise * 0.16,
        Math.sin(forkDirection) * 1.13,
      ),
      new THREE.Vector3(
        Math.cos(forkDirection + 0.12) * 1.34,
        0.64 + rise * (0.62 + seededVariation(seed + 10) * 0.1),
        Math.sin(forkDirection + 0.12) * 1.34,
      ),
    ]);
  }

  return { group, glowMaterials, coreMaterials };
}

type ReactorPlateEffects = {
  group: THREE.Group;
  glowMaterials: THREE.MeshBasicMaterial[];
  coreMaterials: THREE.MeshBasicMaterial[];
  haloMaterials: THREE.MeshBasicMaterial[];
  rimLight: THREE.PointLight;
};

function createReactorPlateEffects(): ReactorPlateEffects {
  const group = new THREE.Group();
  group.name = 'reactor-plate-effects';
  const glowMaterials: THREE.MeshBasicMaterial[] = [];
  const coreMaterials: THREE.MeshBasicMaterial[] = [];
  const haloMaterials: THREE.MeshBasicMaterial[] = [];

  const addBolt = (points: THREE.Vector3[]) => {
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: REACTOR_CYAN,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const coreMaterial = new THREE.MeshBasicMaterial({
      color: 0xf1ffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    glowMaterials.push(glowMaterial);
    coreMaterials.push(coreMaterial);
    group.add(createElectricBolt(points, 0.031, glowMaterial, 7));
    group.add(createElectricBolt(points, 0.009, coreMaterial, 8));
  };

  // Short, irregular discharges run between the moving plate contacts.
  const contactAngles = [0.18, 2.33, 4.68];
  contactAngles.forEach((angle, index) => {
    const radii = [0.94, 1.06, 1.19, 1.31];
    const points = radii.map((radius, pointIndex) => {
      const variation = seededVariation(index * 13 + pointIndex + 41);
      const localAngle = angle + variation * (pointIndex === 0 ? 0.035 : 0.1);
      // Keep the discharge just above the ring surface so the rim cannot hide it.
      const heights = [0.54, 0.61, 0.57, 0.65];

      return new THREE.Vector3(
        Math.cos(localAngle) * radius,
        heights[pointIndex],
        Math.sin(localAngle) * radius,
      );
    });
    addBolt(points);

    const forkStart = points[2];
    const forkAngle = angle - 0.23 + seededVariation(index * 17 + 7) * 0.12;
    addBolt([
      forkStart.clone(),
      new THREE.Vector3(
        Math.cos(forkAngle) * 1.25,
        0.62,
        Math.sin(forkAngle) * 1.25,
      ),
      new THREE.Vector3(
        Math.cos(forkAngle - 0.12) * 1.34,
        0.57,
        Math.sin(forkAngle - 0.12) * 1.34,
      ),
    ]);
  });

  const haloConfigurations = [
    { radius: 1.43, tube: 0.12, height: 0.415, opacity: 0.08 },
    { radius: 1.49, tube: 0.026, height: 0.46, opacity: 0.34 },
  ];
  haloConfigurations.forEach(({ radius, tube, height, opacity }) => {
    const material = new THREE.MeshBasicMaterial({
      color: REACTOR_CYAN,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    haloMaterials.push(material);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(radius, tube, 12, 96),
      material,
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = height;
    halo.renderOrder = 3;
    group.add(halo);
  });

  const rimLight = new THREE.PointLight(REACTOR_CYAN, 0.75, 3.6, 2);
  rimLight.position.set(1.06, 0.72, 0);
  group.add(rimLight);

  return { group, glowMaterials, coreMaterials, haloMaterials, rimLight };
}

function setReactorPlateEffectIntensity(
  base: THREE.Group,
  intensity: number,
): void {
  const effects = base.userData.plateElectricalEffects as
    | ReactorPlateEffects
    | undefined;
  if (!effects) return;

  const level = THREE.MathUtils.clamp(intensity, 0, 1);
  effects.group.visible = true;
  for (let index = 0; index < effects.glowMaterials.length; index++) {
    const material = effects.glowMaterials[index];
    const variation = index % 2 === 0 ? 1 : 0.74;
    material.opacity = level * 0.72 * variation;
  }
  for (let index = 0; index < effects.coreMaterials.length; index++) {
    const material = effects.coreMaterials[index];
    const variation = index % 2 === 0 ? 1 : 0.82;
    material.opacity = level * 0.98 * variation;
  }
  for (let index = 0; index < effects.haloMaterials.length; index++) {
    const material = effects.haloMaterials[index];
    material.opacity = index === 0
      ? 0.08 + level * 0.18
      : 0.34 + level * 0.3;
  }
  effects.rimLight.intensity = 0.75 + level * 1.9;
}

const REACTOR_PLATE_MOTION_PROFILES: Record<
  PegId,
  { speed: number; start: number; phase: number }
> = {
  A: { speed: 1.3, start: 0.12, phase: 0 },
  B: { speed: -1.2, start: 1.1, phase: 2.1 },
  C: { speed: 1.4, start: 2.4, phase: 4.2 },
};

/** Update the rotating plate and its cached rim sparks from the scene clock. */
export function updateReactorPlateMotion(
  base: THREE.Group,
  timeMs: number,
): void {
  const peg = base.userData.peg as PegId | undefined;
  const rotatingPlate = base.userData.rotatingPlate as THREE.Group | undefined;
  if (!peg || !rotatingPlate) return;

  const profile = REACTOR_PLATE_MOTION_PROFILES[peg];
  const timeSeconds = timeMs / 1000;
  rotatingPlate.rotation.y = profile.start + timeSeconds * profile.speed;

  const arcPulse = Math.max(
    0,
    Math.sin(timeSeconds * 4.4 + profile.phase),
  ) ** 3;
  const flicker = 0.72 + Math.abs(Math.sin(timeSeconds * 34 + profile.phase)) * 0.28;
  setReactorPlateEffectIntensity(base, 0.2 + arcPulse * flicker * 0.8);
}

export function setElectricArcIntensity(
  base: THREE.Group,
  intensity: number,
  phaseIndex = 0,
): void {
  const variants = base.userData.electricArcVariants as
    | ElectricArcVariant[]
    | undefined;
  const level = THREE.MathUtils.clamp(intensity, 0, 1.4);
  const activeIndex = Math.abs(Math.floor(phaseIndex)) % (variants?.length ?? 1);

  variants?.forEach((variant, index) => {
    const active = level > 0.025 && index === activeIndex;
    variant.group.visible = active;
    if (!active) return;

    variant.glowMaterials.forEach((material, materialIndex) => {
      const boltVariation = materialIndex % 2 === 0 ? 1 : 0.78;
      material.opacity = Math.min(0.82, level * 0.68 * boltVariation);
    });
    variant.coreMaterials.forEach((material, materialIndex) => {
      const boltVariation = materialIndex % 2 === 0 ? 1 : 0.84;
      material.opacity = Math.min(1, level * 0.98 * boltVariation);
    });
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

  const rotatingPlate = new THREE.Group();
  rotatingPlate.name = 'reactor-rotating-plate';
  group.add(rotatingPlate);
  group.userData.rotatingPlate = rotatingPlate;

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

  rotatingPlate.add(outerFrame);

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

  rotatingPlate.add(outerHighlight);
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

    rotatingPlate.add(segmentGroup);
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
    rotatingPlate.add(brace);
  }

  // Unevenly spaced contacts make the plate's rotation easy to read at a glance.
  [0.22, 2.38, 4.77].forEach((angle, index) => {
    const contact = new THREE.Group();
    contact.position.set(Math.cos(angle) * 1.16, 0.49, Math.sin(angle) * 1.16);
    contact.rotation.y = -angle;

    const contactBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.075, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0x2a5268,
        metalness: 0.72,
        roughness: 0.25,
        emissive: 0x0a2937,
        emissiveIntensity: 0.34,
      }),
    );
    contactBody.position.y = 0.026;
    contact.add(contactBody);

    const contactRail = new THREE.Mesh(
      new THREE.BoxGeometry(index === 1 ? 0.2 : 0.17, 0.025, 0.09),
      new THREE.MeshBasicMaterial({
        color: index === 1 ? 0xe4ffff : REACTOR_CYAN,
        transparent: true,
        opacity: 0.86,
        toneMapped: false,
      }),
    );
    contactRail.position.set(index === 2 ? -0.035 : 0.025, 0.074, 0);
    contact.add(contactRail);

    const contactPin = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 10, 10),
      new THREE.MeshBasicMaterial({
        color: 0xf1ffff,
        toneMapped: false,
      }),
    );
    contactPin.position.set(index === 0 ? 0.085 : -0.085, 0.078, 0);
    contact.add(contactPin);
    rotatingPlate.add(contact);
  });

  // The off-center neon sweep makes continuous rotation legible at a glance.
  const rotationSweep = new THREE.Group();
  rotationSweep.name = 'reactor-rotating-energy-sweep';
  const sweepGlow = new THREE.Mesh(
    new THREE.TorusGeometry(1.06, 0.065, 8, 48, 1.12),
    new THREE.MeshBasicMaterial({
      color: REACTOR_CYAN,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  sweepGlow.rotation.x = Math.PI / 2;
  sweepGlow.position.y = 0.535;
  sweepGlow.renderOrder = 3;
  rotationSweep.add(sweepGlow);

  const sweepCore = new THREE.Mesh(
    new THREE.TorusGeometry(1.06, 0.026, 8, 48, 1.12),
    new THREE.MeshBasicMaterial({
      color: 0xc9ffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  sweepCore.rotation.x = Math.PI / 2;
  sweepCore.position.y = 0.54;
  sweepCore.renderOrder = 4;
  rotationSweep.add(sweepCore);
  rotatingPlate.add(rotationSweep);

  const spinIndicator = new THREE.Group();
  spinIndicator.name = 'reactor-plate-spin-indicator';
  const indicatorBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.055, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0x17667a,
      metalness: 0.66,
      roughness: 0.22,
      emissive: REACTOR_CYAN,
      emissiveIntensity: 0.48,
    }),
  );
  indicatorBody.position.set(1.04, 0.54, 0);
  spinIndicator.add(indicatorBody);

  const indicatorLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.018, 0.07),
    new THREE.MeshBasicMaterial({
      color: 0xe1ffff,
      toneMapped: false,
    }),
  );
  indicatorLight.position.set(1.04, 0.578, 0);
  spinIndicator.add(indicatorLight);

  const indicatorTip = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 10, 10),
    new THREE.MeshBasicMaterial({
      color: REACTOR_CYAN,
      toneMapped: false,
    }),
  );
  indicatorTip.position.set(1.22, 0.58, 0);
  spinIndicator.add(indicatorTip);
  rotatingPlate.add(spinIndicator);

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

  rotatingPlate.add(innerHousing);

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

  const plateElectricalEffects = createReactorPlateEffects();
  rotatingPlate.add(plateElectricalEffects.group);
  group.userData.plateElectricalEffects = plateElectricalEffects;

  if (isDestination) {
    const electricArcVariants: ElectricArcVariant[] = [];
    const electricArcGroup = new THREE.Group();
    electricArcGroup.name = 'reactor-electric-arcs';

    for (let index = 0; index < 3; index++) {
      const variant = createElectricArcVariant(index, diskCount);
      electricArcVariants.push(variant);
      electricArcGroup.add(variant.group);
    }

    group.add(electricArcGroup);
    group.userData.electricArcVariants = electricArcVariants;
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
