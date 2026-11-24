
import type { TreeNode, TraversalMode } from './tree.ts';

export const POWER_GRID_LEVEL: TreeNode = {
  id: 'A',
  left: {
    id: 'B',
    left: {
      id: 'D',
      left: null,
      right: null,
    },
    right: {
      id: 'E',
      left: null,
      right: null,
    },
  },
  right: {
    id: 'C',
    left: {
      id: 'F',
      left: null,
      right: null,
    },
    right: {
      id: 'G',
      left: null,
      right: null,
    },
  },
};

export const POWER_GRID_MODES: TraversalMode[] = [
  'pre-order',
  'in-order',
  'post-order',
  'level-order',
];

export const POWER_GRID_MODE_DESCRIPTIONS: Record<
  TraversalMode,
  string
> = {
  'pre-order': 'Visit the current node, then the left subtree, then the right subtree.',
  'in-order': 'Visit the left subtree, then the current node, then the right subtree.',
  'post-order': 'Visit the left subtree, then the right subtree, then the current node.',
  'level-order': 'Visit nodes level by level, from left to right.',
};
