
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  generateHanoiSolution,
  getHanoiSolutionSummary,
} from './solution.ts';

import {
  initialHanoiState,
  moveDisk,
  type HanoiState,
  type PegId,
} from './hanoi.ts';

describe('Tower of Hanoi recursive solution', () => {
  it('generates seven moves for three disks', () => {
    const steps = generateHanoiSolution(3);

    assert.equal(steps.length, 7);

    assert.deepEqual(
      steps.map((step) => [step.from, step.to]),
      [
        ['A', 'C'],
        ['A', 'B'],
        ['C', 'B'],
        ['A', 'C'],
        ['B', 'A'],
        ['B', 'C'],
        ['A', 'C'],
      ],
    );
  });

  it('generates the correct number of moves', () => {
    for (let diskCount = 1; diskCount <= 8; diskCount++) {
      const steps = generateHanoiSolution(diskCount);

      assert.equal(
        steps.length,
        2 ** diskCount - 1,
      );
    }
  });

  it('numbers each step sequentially', () => {
    const steps = generateHanoiSolution(3);

    steps.forEach((step, index) => {
      assert.equal(step.number, index + 1);
    });
  });

  it('provides explanations for every step', () => {
    const steps = generateHanoiSolution(3);

    for (const step of steps) {
      assert.ok(step.explanation.length > 0);
      assert.ok(step.subgoal.length > 0);
      assert.match(step.explanation, /move disk/i);
    }
  });

  it('solves the puzzle using only legal moves', () => {
    for (let diskCount = 1; diskCount <= 8; diskCount++) {
      const steps = generateHanoiSolution(diskCount);

      let state: HanoiState = initialHanoiState(diskCount);

      for (const step of steps) {
        const topDisk = state.pegs[step.from].at(-1);

        assert.equal(topDisk, step.disk);

        const result = moveDisk(
          state,
          step.from,
          step.to,
        );

        assert.equal(
          result.accepted,
          true,
          `Invalid generated move at step ${step.number}`,
        );

        state = result.state;
      }

      assert.equal(state.complete, true);
      assert.equal(state.moves, state.minimumMoves);
      assert.equal(state.pegs.C.length, diskCount);
    }
  });

  it('supports different destination pegs', () => {
    const steps = generateHanoiSolution(
      3,
      'A',
      'B',
      'C',
    );

    assert.equal(steps.length, 7);

    const pegs: Record<PegId, number[]> = {
      A: [3, 2, 1],
      B: [],
      C: [],
    };

    for (const step of steps) {
      const disk = pegs[step.from].pop();

      assert.equal(disk, step.disk);

      const destinationTop = pegs[step.to].at(-1);

      assert.ok(
        destinationTop === undefined ||
        step.disk < destinationTop,
      );

      pegs[step.to].push(step.disk);
    }

    assert.deepEqual(pegs, {
      A: [],
      B: [3, 2, 1],
      C: [],
    });
  });

  it('rejects invalid disk counts', () => {
    for (const count of [0, -1, 2.5, 9, NaN]) {
      assert.throws(
        () => generateHanoiSolution(count),
        /Disk count/,
      );
      assert.throws(
        () => getHanoiSolutionSummary(count),
        /Disk count/,
      );
    }
  });

  it('rejects duplicate and invalid pegs', () => {
    assert.throws(
      () => generateHanoiSolution(3, 'A', 'A', 'B'),
      /three different valid pegs/,
    );

    assert.throws(
      () =>
        generateHanoiSolution(
          3,
          'A',
          'D' as PegId,
          'B',
        ),
      /three different valid pegs/,
    );
  });

  it('explains the minimum move count', () => {
    const summary = getHanoiSolutionSummary(3);

    assert.match(summary, /smaller disks/i);
    assert.match(summary, /largest disk/i);
    assert.match(summary, /7 moves/i);
  });

  it('handles a single-disk solution', () => {
    const steps = generateHanoiSolution(1);

    assert.equal(steps.length, 1);
    assert.equal(steps[0].disk, 1);
    assert.equal(steps[0].from, 'A');
    assert.equal(steps[0].to, 'C');
  });
});
