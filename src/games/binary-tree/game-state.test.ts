
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  activateNode,
  changePowerGridAssistance,
  getNextExpectedNode,
  initialPowerGridState,
  resetPowerGrid,
  revealPowerGridHint,
} from './game-state.ts';

import type { TreeNode, TraversalMode } from './tree.ts';

const tree: TreeNode = {
  id: 'A',
  left: {
    id: 'B',
    left: null,
    right: null,
  },
  right: {
    id: 'C',
    left: null,
    right: null,
  },
};

const expectedOrders: Record<TraversalMode, string[]> = {
  'pre-order': ['A', 'B', 'C'],
  'in-order': ['B', 'A', 'C'],
  'post-order': ['B', 'C', 'A'],
  'level-order': ['A', 'B', 'C'],
};

function makeMistakes(
  count: number,
  initial = initialPowerGridState(tree, 'pre-order'),
) {
  let state = initial;

  for (let index = 0; index < count; index++) {
    state = activateNode(state, 'Z').state;
  }

  return state;
}

describe('Power Grid gameplay state', () => {
  it('starts with no activated nodes', () => {
    const state = initialPowerGridState(tree, 'pre-order');

    assert.deepEqual(state.activated, []);
    assert.equal(state.complete, false);
    assert.equal(state.mistakes, 0);
    assert.equal(state.mistakesSinceCorrect, 0);
    assert.equal(state.hintRevealed, false);
    assert.equal(state.highlightRevealed, false);
    assert.equal(state.highlightAssistUnlocked, false);
    assert.equal(state.assistanceEnabled, true);
    assert.equal(getNextExpectedNode(state), 'A');
  });

  it('accepts a correct node selection', () => {
    const state = initialPowerGridState(tree, 'pre-order');
    const result = activateNode(state, 'A');

    assert.equal(result.accepted, true);
    assert.deepEqual(result.state.activated, ['A']);
    assert.equal(getNextExpectedNode(result.state), 'B');
    assert.deepEqual(state.activated, []);
  });

  it('rejects an incorrect selection without advancing traversal', () => {
    const state = initialPowerGridState(tree, 'pre-order');
    const result = activateNode(state, 'C');

    assert.equal(result.accepted, false);
    assert.equal(result.state.mistakes, 1);
    assert.equal(result.state.mistakesSinceCorrect, 1);
    assert.deepEqual(result.state.activated, []);
    assert.deepEqual(state.activated, []);
    assert.doesNotMatch(result.message, /next node.*A/i);
    assert.match(result.message, /Pre-order/);
  });

  it('rejects an unknown node', () => {
    const state = initialPowerGridState(tree, 'pre-order');
    const result = activateNode(state, 'Z');

    assert.equal(result.accepted, false);
    assert.equal(result.state.mistakes, 1);
    assert.deepEqual(result.state.activated, []);
  });

  it('ignores re-activating an already-powered node without counting a mistake', () => {
    const state = activateNode(initialPowerGridState(tree, 'pre-order'), 'A').state;
    const repeat = activateNode(state, 'A');

    assert.equal(repeat.accepted, false);
    assert.equal(repeat.state, state);
    assert.equal(repeat.state.mistakes, 0);
    assert.match(repeat.message, /already activated/i);
  });

  it('keeps the optional hint locked before three mistakes', () => {
    const state = makeMistakes(2);

    assert.equal(state.mistakes, 2);
    assert.equal(state.highlightRevealed, false);
    assert.equal(revealPowerGridHint(state), state);
  });

  it('allows an optional written hint after three mistakes', () => {
    const state = makeMistakes(3);

    assert.equal(state.mistakes, 3);
    assert.equal(state.mistakesSinceCorrect, 3);
    assert.equal(state.hintRevealed, false);
    assert.equal(state.highlightRevealed, false);

    const hinted = revealPowerGridHint(state);

    assert.equal(hinted.hintRevealed, true);
    assert.equal(hinted.highlightRevealed, false);
    assert.equal(hinted.mistakes, 3);
    assert.deepEqual(hinted.activated, []);

    assert.equal(revealPowerGridHint(hinted), hinted);
  });

  it('automatically highlights after five consecutive mistakes', () => {
    const state = makeMistakes(5);

    assert.equal(state.mistakes, 5);
    assert.equal(state.mistakesSinceCorrect, 5);
    assert.equal(state.highlightAssistUnlocked, true);
    assert.equal(state.highlightRevealed, true);
    assert.equal(state.hintRevealed, false);
    assert.deepEqual(state.activated, []);
    assert.equal(getNextExpectedNode(state), 'A');
  });

  it('clears an active highlight after a correct selection', () => {
    const state = makeMistakes(5);
    const result = activateNode(state, 'A');

    assert.equal(result.accepted, true);
    assert.equal(result.state.highlightRevealed, false);
    assert.equal(result.state.highlightAssistUnlocked, true);
    assert.equal(result.state.mistakesSinceCorrect, 0);
    assert.equal(result.state.mistakes, 5);
    assert.deepEqual(result.state.activated, ['A']);
  });

  it('highlights the next node after three more mistakes', () => {
    const assisted = makeMistakes(5);
    const afterCorrect = activateNode(assisted, 'A').state;

    const afterTwo = makeMistakes(2, afterCorrect);

    assert.equal(afterTwo.highlightRevealed, false);
    assert.equal(afterTwo.mistakesSinceCorrect, 2);

    const afterThree = makeMistakes(1, afterTwo);

    assert.equal(afterThree.mistakes, 8);
    assert.equal(afterThree.mistakesSinceCorrect, 3);
    assert.equal(afterThree.highlightRevealed, true);
    assert.equal(getNextExpectedNode(afterThree), 'B');
  });

  it('does not reveal hints when assistance is disabled', () => {
    const initial = initialPowerGridState(
      tree,
      'pre-order',
      false,
    );

    const state = makeMistakes(6, initial);

    assert.equal(state.assistanceEnabled, false);
    assert.equal(state.mistakes, 6);
    assert.equal(state.highlightAssistUnlocked, false);
    assert.equal(state.highlightRevealed, false);
    assert.equal(state.hintRevealed, false);
    assert.equal(revealPowerGridHint(state), state);
  });

  it('changes assistance settings by resetting traversal', () => {
    let state = makeMistakes(3);
    state = activateNode(state, 'A').state;

    const disabled = changePowerGridAssistance(state, false);

    assert.equal(disabled.assistanceEnabled, false);
    assert.deepEqual(disabled.activated, []);
    assert.equal(disabled.mistakes, 0);
    assert.equal(disabled.mistakesSinceCorrect, 0);
    assert.equal(disabled.hintRevealed, false);
    assert.equal(disabled.highlightRevealed, false);
    assert.equal(disabled.highlightAssistUnlocked, false);
    assert.equal(disabled.mode, 'pre-order');
    assert.equal(disabled.root, tree);

    const enabled = changePowerGridAssistance(disabled, true);

    assert.equal(enabled.assistanceEnabled, true);
    assert.deepEqual(enabled.activated, []);
    assert.equal(enabled.mistakes, 0);
  });

  it('preserves the assistance setting during a normal reset', () => {
    const disabled = initialPowerGridState(
      tree,
      'in-order',
      false,
    );

    const state = makeMistakes(4, disabled);
    const reset = resetPowerGrid(state);

    assert.equal(reset.assistanceEnabled, false);
    assert.equal(reset.mode, 'in-order');
    assert.equal(reset.root, tree);
    assert.equal(reset.mistakes, 0);
    assert.equal(reset.mistakesSinceCorrect, 0);
    assert.equal(reset.highlightRevealed, false);
    assert.deepEqual(reset.activated, []);
  });

  it('completes all four traversal modes', () => {
    for (const mode of Object.keys(expectedOrders) as TraversalMode[]) {
      let state = initialPowerGridState(tree, mode);

      for (const id of expectedOrders[mode]) {
        const result = activateNode(state, id);

        assert.equal(result.accepted, true);
        state = result.state;
      }

      assert.deepEqual(state.activated, expectedOrders[mode]);
      assert.equal(state.complete, true);
      assert.equal(getNextExpectedNode(state), null);
    }
  });

  it('rejects further selections after completion', () => {
    let state = initialPowerGridState(tree, 'pre-order');

    for (const id of expectedOrders['pre-order']) {
      state = activateNode(state, id).state;
    }

    const result = activateNode(state, 'A');

    assert.equal(result.accepted, false);
    assert.equal(result.state, state);
    assert.match(result.message, /complete/i);
    assert.equal(revealPowerGridHint(state), state);
  });

  it('resets traversal progress and completion', () => {
    let state = initialPowerGridState(tree, 'pre-order');

    for (const id of expectedOrders['pre-order']) {
      state = activateNode(state, id).state;
    }

    const reset = resetPowerGrid(state);

    assert.deepEqual(reset.activated, []);
    assert.equal(reset.mistakes, 0);
    assert.equal(reset.mistakesSinceCorrect, 0);
    assert.equal(reset.hintRevealed, false);
    assert.equal(reset.highlightRevealed, false);
    assert.equal(reset.highlightAssistUnlocked, false);
    assert.equal(reset.assistanceEnabled, true);
    assert.equal(reset.complete, false);
    assert.equal(reset.mode, 'pre-order');
    assert.equal(reset.root, tree);
    assert.equal(getNextExpectedNode(reset), 'A');
  });

  it('treats an empty tree as complete', () => {
    const state = initialPowerGridState(null, 'level-order');

    assert.equal(state.complete, true);
    assert.equal(getNextExpectedNode(state), null);
    assert.equal(activateNode(state, 'A').accepted, false);
  });

  it('completes a single-node tree', () => {
    const single: TreeNode = {
      id: 'X',
      left: null,
      right: null,
    };

    const state = initialPowerGridState(single, 'in-order');
    const result = activateNode(state, 'X');

    assert.equal(result.accepted, true);
    assert.equal(result.state.complete, true);
    assert.deepEqual(result.state.activated, ['X']);
  });

  it('rejects a tree with duplicate node IDs', () => {
    const invalid: TreeNode = {
      id: 'A',
      left: {
        id: 'A',
        left: null,
        right: null,
      },
      right: null,
    };

    assert.throws(
      () => initialPowerGridState(invalid, 'pre-order'),
      /Invalid binary tree/,
    );
  });

  it('rejects a tree containing a cycle', () => {
    const cyclic: TreeNode = {
      id: 'A',
      left: null,
      right: null,
    };

    cyclic.left = cyclic;

    assert.throws(
      () => initialPowerGridState(cyclic, 'level-order'),
      /Invalid binary tree/,
    );
  });
});
