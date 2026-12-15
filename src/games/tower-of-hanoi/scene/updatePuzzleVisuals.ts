
import * as THREE from 'three';

import createDisk, {
  DISK_HEIGHT,
  DISK_GAP,
} from './createDisk';

import {
  applyReactorLightingState,
  BASE_HEIGHT,
  getReactorLightingState,
  REACTOR_CYAN,
} from './createPegBase';

import {
  PEG_IDS,
  PEG_POSITIONS,
  type PegStructures,
} from './createPegStructures';

import type {
  HanoiState,
  PegId,
} from '../hanoi.ts';

const REACTOR_OUTLINE_IDLE = new THREE.Color(0x498099);
const REACTOR_OUTLINE_CHARGED = new THREE.Color(REACTOR_CYAN);

type UpdatePuzzleVisualsOptions = {
  pegs: HanoiState['pegs'];
  selectedPeg: PegId | null;
  chargeLevel: number;
  diskGroup: THREE.Group;
  pegGroups: PegStructures['pegGroups'];
  animateDisk: (
    visual: THREE.Group,
    target: THREE.Vector3,
    peg: PegId,
    changedPeg: boolean,
  ) => void;
};

/**
 * Disposes of the geometry and materials belonging
 * to an object and its children.
 */
/**
 * Updates the Tower of Hanoi 3D puzzle visuals.
 *
 * - Reuses disk meshes so a move can travel between pegs.
 * - Updates the selected reactor outline.
 * - Updates the current disk stacks.
 *
 * Does not recreate the Three.js renderer.
 */
export default function updatePuzzleVisuals({
  pegs,
  selectedPeg,
  chargeLevel,
  diskGroup,
  pegGroups,
  animateDisk,
}: UpdatePuzzleVisualsOptions): void {
  const visuals = new Map<number, THREE.Group>();
  for (const child of diskGroup.children) {
    const disk = child.userData.disk as number | undefined;
    if (disk !== undefined) visuals.set(disk, child as THREE.Group);
  }

  for (const peg of PEG_IDS) {
    const pegGroup = pegGroups.get(peg);

    /*
     * Update the selected reactor outline.
     */
    if (pegGroup) {
      const baseGroup = pegGroup.userData
        .baseGroup as THREE.Group | undefined;

      if (baseGroup) {
        applyReactorLightingState(
          baseGroup,
          getReactorLightingState(
            peg,
            selectedPeg === peg,
            chargeLevel,
          ),
        );
      }

      const outlineRing = baseGroup?.userData
        .outlineRing as
        | THREE.Mesh<
            THREE.TorusGeometry,
            THREE.MeshBasicMaterial
          >
        | undefined;

      if (outlineRing) {
        const selected = selectedPeg === peg;

        if (selected) {
          outlineRing.material.color.setHex(0x42e8ff);
        } else if (peg === 'C') {
          outlineRing.material.color
            .copy(REACTOR_OUTLINE_IDLE)
            .lerp(REACTOR_OUTLINE_CHARGED, chargeLevel);
        } else {
          outlineRing.material.color.setHex(0x498099);
        }

        outlineRing.material.opacity =
          selected ? 1 : peg === 'C' ? 0.65 + chargeLevel * 0.30 : 0.65;
      }
    }

    /*
     * Rebuild disks on their current pegs.
     */
    const disks = pegs[peg];

    disks.forEach((disk, index) => {
      const powered = peg === 'C';

      let visual = visuals.get(disk);
      const isNew = !visual;
      if (!visual) {
        visual = createDisk(disk, powered);
        visual.userData.disk = disk;
        visual.userData.peg = peg;
        diskGroup.add(visual);
      }

      /*
       * Keep the owning peg ID for raycasting.
       */
      const target = new THREE.Vector3(
        PEG_POSITIONS[peg],
        BASE_HEIGHT +
          DISK_HEIGHT / 2 +
          index * (DISK_HEIGHT + DISK_GAP) +
          0.18,
        0,
      );

      const changedPeg = visual.userData.peg !== peg;
      if (isNew) visual.position.copy(target);
      else if (changedPeg || visual.position.distanceTo(target) > 0.01) animateDisk(visual, target, peg, changedPeg);
      visual.userData.peg = peg;

      visual.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of materials) {
            if (material instanceof THREE.MeshStandardMaterial) {
              material.emissiveIntensity = powered ? 0.12 : 0.045;
            }
          }
        }
      });
    });
  }
}
