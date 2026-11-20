
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  preOrder,
  inOrder,
  postOrder,
  levelOrder,
  getTraversalOrder,
  validateTree,
  type TreeNode,
  type TraversalMode,
} from './tree.ts';

const tree: TreeNode = {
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

describe('Binary Tree traversal rules', () => {
  describe('Empty tree', () => {
    it('returns an empty sequence for all modes', () => {
      assert.deepEqual(preOrder(null), []);
      assert.deepEqual(inOrder(null), []);
      assert.deepEqual(postOrder(null), []);
      assert.deepEqual(levelOrder(null), []);
    });
  });

  describe('Single-node tree', () => {
    it('returns the root for all modes', () => {
      const single: TreeNode = {
        id: 'X',
        left: null,
        right: null,
      };

      assert.deepEqual(preOrder(single), ['X']);
      assert.deepEqual(inOrder(single), ['X']);
      assert.deepEqual(postOrder(single), ['X']);
      assert.deepEqual(levelOrder(single), ['X']);
    });
  });

  describe('Multi-level tree', () => {
    it('traverses in pre-order', () => {
      assert.deepEqual(preOrder(tree), [
        'A', 'B', 'D', 'E', 'C', 'F', 'G',
      ]);
    });

    it('traverses in in-order', () => {
      assert.deepEqual(inOrder(tree), [
        'D', 'B', 'E', 'A', 'F', 'C', 'G',
      ]);
    });

    it('traverses in post-order', () => {
      assert.deepEqual(postOrder(tree), [
        'D', 'E', 'B', 'F', 'G', 'C', 'A',
      ]);
    });

    it('traverses in level-order', () => {
      assert.deepEqual(levelOrder(tree), [
        'A', 'B', 'C', 'D', 'E', 'F', 'G',
      ]);
    });
  });

  describe('Traversal mode selection', () => {
    it('returns the correct sequence for each mode', () => {
      const modes: TraversalMode[] = [
        'pre-order',
        'in-order',
        'post-order',
        'level-order',
      ];

      const expected: Record<TraversalMode, string[]> = {
        'pre-order': ['A', 'B', 'D', 'E', 'C', 'F', 'G'],
        'in-order': ['D', 'B', 'E', 'A', 'F', 'C', 'G'],
        'post-order': ['D', 'E', 'B', 'F', 'G', 'C', 'A'],
        'level-order': ['A', 'B', 'C', 'D', 'E', 'F', 'G'],
      };

      for (const mode of modes) {
        assert.deepEqual(
          getTraversalOrder(tree, mode),
          expected[mode],
        );
      }
    });
  });

  describe('Binary tree without BST ordering', () => {
    it('traverses nodes regardless of their values', () => {
      const nonBstTree: TreeNode = {
        id: '10',
        left: {
          id: '20',
          left: null,
          right: null,
        },
        right: {
          id: '5',
          left: null,
          right: null,
        },
      };

      assert.deepEqual(inOrder(nonBstTree), [
        '20', '10', '5',
      ]);

      assert.equal(validateTree(nonBstTree).valid, true);
    });
  });

  describe('Uneven tree', () => {
    it('handles missing children', () => {
      const uneven: TreeNode = {
        id: 'A',
        left: {
          id: 'B',
          left: null,
          right: {
            id: 'C',
            left: null,
            right: null,
          },
        },
        right: null,
      };

      assert.deepEqual(preOrder(uneven), ['A', 'B', 'C']);
      assert.deepEqual(inOrder(uneven), ['B', 'C', 'A']);
      assert.deepEqual(postOrder(uneven), ['C', 'B', 'A']);
      assert.deepEqual(levelOrder(uneven), ['A', 'B', 'C']);
    });
  });
});

describe('Binary Tree structural validation', () => {
  it('accepts an empty tree', () => {
    assert.equal(validateTree(null).valid, true);
  });

  it('accepts a valid multi-level tree', () => {
    assert.equal(validateTree(tree).valid, true);
  });

  it('accepts a single-node tree', () => {
    const single: TreeNode = {
      id: 'X',
      left: null,
      right: null,
    };

    assert.equal(validateTree(single).valid, true);
  });

  it('rejects duplicate node IDs', () => {
    const duplicate: TreeNode = {
      id: 'A',
      left: {
        id: 'A',
        left: null,
        right: null,
      },
      right: null,
    };

    assert.equal(validateTree(duplicate).valid, false);
  });

  it('rejects a cycle', () => {
    const cyclic: TreeNode = {
      id: 'A',
      left: null,
      right: null,
    };

    cyclic.left = cyclic;

    assert.equal(validateTree(cyclic).valid, false);
  });

  it('rejects shared child nodes', () => {
    const shared: TreeNode = {
      id: 'B',
      left: null,
      right: null,
    };

    const root: TreeNode = {
      id: 'A',
      left: shared,
      right: shared,
    };

    assert.equal(validateTree(root).valid, false);
  });

  it('rejects empty node IDs', () => {
    const invalid: TreeNode = {
      id: '',
      left: null,
      right: null,
    };

    assert.equal(validateTree(invalid).valid, false);
  });

  it('rejects missing child fields', () => {
    const invalid = {
      id: 'A',
      left: null,
    } as TreeNode;

    assert.equal(validateTree(invalid).valid, false);
  });

  it('accepts a tree without BST ordering', () => {
    const nonBstTree: TreeNode = {
      id: '10',
      left: {
        id: '20',
        left: null,
        right: null,
      },
      right: {
        id: '5',
        left: null,
        right: null,
      },
    };

    assert.equal(validateTree(nonBstTree).valid, true);
  });
});
