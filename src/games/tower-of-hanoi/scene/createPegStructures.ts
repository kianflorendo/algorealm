
import * as THREE from 'three';

import createPegBase, {
  BASE_HEIGHT,
} from './createPegBase';

import {
  DISK_HEIGHT,
  DISK_GAP,
} from './createDisk';

import type { PegId } from '../hanoi.ts';

export const PEG_IDS: PegId[] = ['A', 'B', 'C'];

export const PEG_POSITIONS: Record<PegId, number> = {
  A: -3,
  B: 0,
  C: 3,
};

export type PegStructures = {
  pegGroups: Map<PegId, THREE.Group>;
  pegBases: Map<PegId, THREE.Group>;
  pegPosts: Map<PegId, THREE.Mesh>;
};

/**
 * Creates all three Tower of Hanoi peg structures.
 *
 * Each structure contains:
 * - Its reactor base
 * - Its metal post
 * - Its position on the chamber platform
 *
 * Returns the peg groups and lookup maps used
 * by the renderer and pointer interaction module.
 */
export default function createPegStructures(
  platform: THREE.Group,
  diskCount: number,
): PegStructures {
  const pegGroups = new Map<PegId, THREE.Group>();
  const pegBases = new Map<PegId, THREE.Group>();
  const pegPosts = new Map<PegId, THREE.Mesh>();

  for (const peg of PEG_IDS) {
    const pegGroup = new THREE.Group();

    pegGroup.position.x = PEG_POSITIONS[peg];

    const baseGroup = createPegBase(peg, diskCount);
    baseGroup.userData.peg = peg;

    pegGroup.add(baseGroup);

    const postHeight = Math.max(
      2.45,
      diskCount * (DISK_HEIGHT + DISK_GAP) + 0.65,
    );

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(
        0.13,
        0.16,
        postHeight,
        24,
      ),
      new THREE.MeshStandardMaterial({
        color: 0x8d94bf,
        metalness: 0.75,
        roughness: 0.2,
      }),
    );

    post.position.y =
      BASE_HEIGHT + postHeight / 2;
    post.userData.peg = peg;

    pegGroup.add(post);

    // Preserve the existing reactor reference
    // used to update the selected peg outline.
    pegGroup.userData.baseGroup = baseGroup;

    platform.add(pegGroup);

    pegGroups.set(peg, pegGroup);
    pegBases.set(peg, baseGroup);
    pegPosts.set(peg, post);
  }

  return {
    pegGroups,
    pegBases,
    pegPosts,
  };
}
