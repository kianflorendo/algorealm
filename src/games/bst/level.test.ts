import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { insert, remove, type BstNode } from './bst.ts';
import { getBstMutationBlock, isBstTaskSatisfied } from './level.ts';

function makeTree(values: number[]) {
  return values.reduce<BstNode | null>((root, value) => insert(root, value).root, null);
}

describe('Binary Search Tree level objectives', () => {
  it('keeps a missing-search target out of the tree during its task', () => {
    const reason = getBstMutationBlock(makeTree([50, 30, 70]), 2, 'insert', 55);
    assert.match(reason ?? '', /asks you to search for a missing number/);
  });

  it('protects a root branch when deleting it would break the final two-child task', () => {
    let root = makeTree([50, 30, 70, 20, 40, 60, 80]);
    root = insert(root, 45).root;
    root = remove(root, 20).root;
    root = remove(root, 40).root;

    const removeThirty = getBstMutationBlock(root, 5, 'delete', 30);
    assert.equal(removeThirty, null, 'the branch remains after 30 is replaced by its child');
    const afterThirty = remove(root, 30).root;
    const removeFortyFive = getBstMutationBlock(afterThirty, 5, 'delete', 45);
    assert.match(removeFortyFive ?? '', /Task 6 deletes root 50 with two children/);
  });

  it('does not mark a one-child root deletion as the two-child objective', () => {
    const oneChildRoot = makeTree([50, 70]);
    assert.equal(isBstTaskSatisfied(oneChildRoot, 5, 'delete', 50, true), false);
    assert.match(getBstMutationBlock(oneChildRoot, 5, 'delete', 50) ?? '', /both a left and right child/);
  });

  it('accepts the final deletion when root 50 has both children', () => {
    const root = makeTree([50, 30, 70]);
    assert.equal(isBstTaskSatisfied(root, 5, 'delete', 50, true), true);
    assert.equal(getBstMutationBlock(root, 5, 'delete', 50), null);
  });
});
