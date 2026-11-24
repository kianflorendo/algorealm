import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { inorder, insert, remove, search, type BstNode } from './bst.ts';

function assertBstInvariant(node: BstNode | null, min = -Infinity, max = Infinity) {
  if (node === null) return;
  assert.ok(node.value > min && node.value < max, `BST invariant failed at ${node.value}`);
  assertBstInvariant(node.left, min, node.value);
  assertBstInvariant(node.right, node.value, max);
}

function makeTree(values: number[]) {
  return values.reduce<BstNode | null>((root, value) => insert(root, value).root, null);
}

describe('Binary Search Tree rules', () => {
  it('inserts values while preserving the BST ordering invariant', () => {
    const root = makeTree([50, 30, 70, 20, 40, 60, 80]);
    assert.deepEqual(inorder(root), [20, 30, 40, 50, 60, 70, 80]);
    assertBstInvariant(root);
  });

  it('rejects duplicates without changing the original tree', () => {
    const root = makeTree([50, 30, 70]);
    const result = insert(root, 30);
    assert.equal(result.accepted, false);
    assert.equal(result.root, root);
    assert.match(result.message, /already in the tree/);
  });

  it('searches for a value and reports the comparisons in its path', () => {
    const root = makeTree([50, 30, 70, 20, 40, 60, 80]);
    const result = search(root, 60);
    assert.equal(result.accepted, true);
    assert.deepEqual(result.path, [50, 70, 60]);
    assert.match(result.message, /is in the tree/);
  });

  it('reports a missing value without changing the tree', () => {
    const root = makeTree([50, 30, 70]);
    const result = search(root, 45);
    assert.equal(result.accepted, false);
    assert.equal(result.root, root);
    assert.deepEqual(result.path, [50, 30]);
  });

  it('deletes a leaf node', () => {
    const result = remove(makeTree([50, 30, 70, 20]), 20);
    assert.equal(result.accepted, true);
    assert.deepEqual(inorder(result.root), [30, 50, 70]);
    assertBstInvariant(result.root);
  });

  it('deletes a node with one child', () => {
    const result = remove(makeTree([50, 30, 70, 20]), 30);
    assert.equal(result.accepted, true);
    assert.deepEqual(inorder(result.root), [20, 50, 70]);
    assertBstInvariant(result.root);
  });

  it('deletes a two-child node using the in-order successor', () => {
    const result = remove(makeTree([50, 30, 70, 20, 40, 60, 80]), 50);
    assert.equal(result.accepted, true);
    assert.deepEqual(inorder(result.root), [20, 30, 40, 60, 70, 80]);
    assert.equal(result.root?.value, 60);
    assertBstInvariant(result.root);
  });

  it('deletes a root with one child', () => {
    const result = remove(makeTree([50, 30]), 50);
    assert.equal(result.accepted, true);
    assert.deepEqual(inorder(result.root), [30]);
    assertBstInvariant(result.root);
  });

  it('leaves the original tree unchanged when deleting a missing value', () => {
    const root = makeTree([50, 30, 70]);
    const result = remove(root, 45);
    assert.equal(result.accepted, false);
    assert.equal(result.root, root);
    assert.deepEqual(inorder(result.root), [30, 50, 70]);
  });
});
