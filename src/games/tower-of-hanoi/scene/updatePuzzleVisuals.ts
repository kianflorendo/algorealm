
import * as THREE from 'three';

import createDisk, {
  DISK_HEIGHT,
  DISK_GAP,
} from './createDisk';

import {
  BASE_HEIGHT,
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

type UpdatePuzzleVisualsOptions = {
  pegs: HanoiState['pegs'];
  selectedPeg: PegId | null;
  diskGroup: THREE.Group;
  pegGroups: PegStructures['pegGroups'];
};

/**
 * Disposes of the geometry and materials belonging
 * to an object and its children.
 */
function disposeObject(object: THREE.Object3D): void {
  object.traverse((child) => {
    if (
      child instanceof THREE.Mesh ||
      child instanceof THREE.Line
    ) {
      child.geometry.dispose();

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      for (const material of materials) {
        material.dispose();
      }
    }
  });
}

/**
 * Updates the Tower of Hanoi 3D puzzle visuals.
 *
 * - Removes and disposes of previous disk meshes.
 * - Updates the selected reactor outline.
 * - Rebuilds the current disk stacks.
 *
 * Does not recreate the Three.js renderer.
 */
export default function updatePuzzleVisuals({
  pegs,
  selectedPeg,
  diskGroup,
  pegGroups,
}: UpdatePuzzleVisualsOptions): void {
  /*
   * Remove previous disk visuals.
   */
  for (const disk of [...diskGroup.children]) {
    diskGroup.remove(disk);
    disposeObject(disk);
  }

  for (const peg of PEG_IDS) {
    const pegGroup = pegGroups.get(peg);

    /*
     * Update the selected reactor outline.
     */
    if (pegGroup) {
      const baseGroup = pegGroup.userData
        .baseGroup as THREE.Group;

      const outlineRing = baseGroup.userData
        .outlineRing as THREE.Mesh<
          THREE.TorusGeometry,
          THREE.MeshBasicMaterial
        >;

      const selected = selectedPeg === peg;

      outlineRing.material.color.setHex(
        selected
          ? 0x42e8ff
          : peg === 'C'
            ? REACTOR_CYAN
            : 0x498099,
      );

      outlineRing.material.opacity =
        selected ? 1 : peg === 'C' ? 0.95 : 0.65;
    }

    /*
     * Rebuild disks on their current pegs.
     */
    const disks = pegs[peg];

    disks.forEach((disk, index) => {
      const powered = peg === 'C';

      const visual = createDisk(disk, powered);

      /*
       * Keep the owning peg ID for raycasting.
       */
      visual.userData.peg = peg;

      visual.position.set(
        PEG_POSITIONS[peg],
        BASE_HEIGHT +
          DISK_HEIGHT / 2 +
          index * (DISK_HEIGHT + DISK_GAP) +
          0.18,
        0,
      );

      diskGroup.add(visual);
    });
  }
}
