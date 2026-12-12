
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  getMinimumMoves,
  getTopDisk,
  initialHanoiState,
  moveDisk,
  resetHanoi,
  type HanoiState,
  type PegId,
} from './hanoi.ts';

describe('Tower of Hanoi: Energy Core', () => {
  it('starts with three disks on peg A', () => {
    const state = initialHanoiState();

    assert.deepEqual(state.pegs, {
      A: [3, 2, 1],
      B: [],
      C: [],
    });

    assert.equal(state.diskCount, 3);
    assert.equal(state.moves, 0);
    assert.equal(state.minimumMoves, 7);
    assert.equal(state.complete, false);
  });

  it('calculates minimum moves correctly', () => {
    assert.equal(getMinimumMoves(1), 1);
    assert.equal(getMinimumMoves(2), 3);
    assert.equal(getMinimumMoves(3), 7);
    assert.equal(getMinimumMoves(4), 15);
    assert.equal(getMinimumMoves(5), 31);
  });

  it('rejects invalid disk counts', () => {
    for (const count of [0, -1, 2.5, 9, NaN]) {
      assert.throws(
        () => initialHanoiState(count),
        /Disk count/,
      );
      assert.throws(
        () => getMinimumMoves(count),
        /Disk count/,
      );
    }
  });

  it('identifies the top disk of each peg', () => {
    const state = initialHanoiState();

    assert.equal(getTopDisk(state, 'A'), 1);
    assert.equal(getTopDisk(state, 'B'), null);
    assert.equal(getTopDisk(state, 'C'), null);
  });

  it('moves only the top disk', () => {
    const initial = initialHanoiState();
    const result = moveDisk(initial, 'A', 'C');

    assert.equal(result.accepted, true);

    assert.deepEqual(result.state.pegs, {
      A: [3, 2],
      B: [],
      C: [1],
    });

    assert.equal(result.state.moves, 1);

    // The original state must remain unchanged.
    assert.deepEqual(initial.pegs.A, [3, 2, 1]);
    assert.equal(initial.moves, 0);
  });

  it('rejects placing a larger disk on a smaller disk', () => {
    const first = moveDisk(initialHanoiState(), 'A', 'C');
    const result = moveDisk(first.state, 'A', 'C');

    assert.equal(result.accepted, false);
    assert.equal(result.state, first.state);
    assert.equal(result.state.moves, 1);

    assert.match(result.message, /larger disk/i);
  });

  it('rejects moves from an empty peg', () => {
    const initial = initialHanoiState();
    const result = moveDisk(initial, 'B', 'C');

    assert.equal(result.accepted, false);
    assert.equal(result.state, initial);
    assert.equal(result.state.moves, 0);
    assert.match(result.message, /empty/i);
  });

  it('rejects moving a disk to the same peg', () => {
    const initial = initialHanoiState();
    const result = moveDisk(initial, 'A', 'A');

    assert.equal(result.accepted, false);
    assert.equal(result.state, initial);
    assert.equal(result.state.moves, 0);
  });

  it('rejects unknown peg identifiers', () => {
    const initial = initialHanoiState();

    const result = moveDisk(
      initial,
      'A',
      'D' as PegId,
    );

    assert.equal(result.accepted, false);
    assert.equal(result.state, initial);
    assert.equal(result.state.moves, 0);
  });

  it('solves the three-disk puzzle in seven moves', () => {
    const solution: Array<[PegId, PegId]> = [
      ['A', 'C'],
      ['A', 'B'],
      ['C', 'B'],
      ['A', 'C'],
      ['B', 'A'],
      ['B', 'C'],
      ['A', 'C'],
    ];

    let state: HanoiState = initialHanoiState();

    for (const [from, to] of solution) {
      const result = moveDisk(state, from, to);

      assert.equal(result.accepted, true);
      state = result.state;
    }

    assert.deepEqual(state.pegs, {
      A: [],
      B: [],
      C: [3, 2, 1],
    });

    assert.equal(state.moves, 7);
    assert.equal(state.complete, true);
    assert.match(
      moveDisk(state, 'C', 'A').message,
      /reset/i,
    );
  });

  it('allows completion in more than seven moves', () => {
    const moves: Array<[PegId, PegId]> = [
      ['A', 'C'],
      ['C', 'A'],
      ['A', 'C'],
      ['A', 'B'],
      ['C', 'B'],
      ['A', 'C'],
      ['B', 'A'],
      ['B', 'C'],
      ['A', 'C'],
    ];

    let state = initialHanoiState();

    for (const [from, to] of moves) {
      const result = moveDisk(state, from, to);

      assert.equal(result.accepted, true);
      state = result.state;
    }

    assert.equal(state.complete, true);
    assert.equal(state.moves, 9);
    assert.equal(state.minimumMoves, 7);
  });

  it('resets the puzzle without changing disk count', () => {
    const initial = initialHanoiState(4);
    const moved = moveDisk(initial, 'A', 'B').state;
    const reset = resetHanoi(moved);

    assert.deepEqual(reset.pegs, {
      A: [4, 3, 2, 1],
      B: [],
      C: [],
    });

    assert.equal(reset.moves, 0);
    assert.equal(reset.minimumMoves, 15);
    assert.equal(reset.complete, false);
  });
});
