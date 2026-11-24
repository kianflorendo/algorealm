
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  getCurrentDemoStep,
  getNextDemoStep,
  initialHanoiDemoState,
  isDemoComplete,
  pauseHanoiDemo,
  resetHanoiDemo,
  resumeHanoiDemo,
  stepDemoBackward,
  stepDemoForward,
} from './demo.ts';

import {
  initialHanoiState,
  moveDisk,
} from './hanoi.ts';

describe('Tower of Hanoi: Energy Core demo', () => {
  it('starts with a separate three-disk puzzle', () => {
    const demo = initialHanoiDemoState();

    assert.deepEqual(demo.puzzle.pegs, {
      A: [3, 2, 1],
      B: [],
      C: [],
    });

    assert.equal(demo.steps.length, 7);
    assert.equal(demo.stepIndex, 0);
    assert.equal(demo.playing, false);
    assert.equal(isDemoComplete(demo), false);
  });

  it('shows the next step before playback begins', () => {
    const demo = initialHanoiDemoState();

    assert.equal(getCurrentDemoStep(demo), null);
    assert.equal(getNextDemoStep(demo)?.number, 1);
    assert.equal(getNextDemoStep(demo)?.from, 'A');
    assert.equal(getNextDemoStep(demo)?.to, 'C');
  });

  it('advances by one legal move', () => {
    const initial = initialHanoiDemoState();
    const advanced = stepDemoForward(initial);

    assert.equal(advanced.stepIndex, 1);
    assert.equal(advanced.puzzle.moves, 1);

    assert.deepEqual(advanced.puzzle.pegs, {
      A: [3, 2],
      B: [],
      C: [1],
    });

    assert.equal(getCurrentDemoStep(advanced)?.number, 1);
    assert.equal(getNextDemoStep(advanced)?.number, 2);

    assert.equal(initial.stepIndex, 0);
    assert.equal(initial.puzzle.moves, 0);
  });

  it('pauses and resumes playback', () => {
    const initial = initialHanoiDemoState();
    const playing = resumeHanoiDemo(initial);

    assert.equal(playing.playing, true);

    const advanced = stepDemoForward(playing);

    assert.equal(advanced.playing, true);
    assert.equal(advanced.stepIndex, 1);

    const paused = pauseHanoiDemo(advanced);

    assert.equal(paused.playing, false);
    assert.equal(paused.stepIndex, 1);

    const resumed = resumeHanoiDemo(paused);

    assert.equal(resumed.playing, true);
    assert.equal(resumed.stepIndex, 1);
  });

  it('moves backward by one step and pauses', () => {
    let demo = initialHanoiDemoState();

    demo = stepDemoForward(demo);
    demo = stepDemoForward(demo);
    demo = stepDemoForward(demo);

    assert.equal(demo.stepIndex, 3);

    const backward = stepDemoBackward(demo);

    assert.equal(backward.stepIndex, 2);
    assert.equal(backward.playing, false);
    assert.equal(backward.puzzle.moves, 2);

    assert.deepEqual(backward.puzzle.pegs, {
      A: [3],
      B: [2],
      C: [1],
    });

    assert.equal(getCurrentDemoStep(backward)?.number, 2);
  });

  it('does not move backward before step one', () => {
    const initial = initialHanoiDemoState();
    const result = stepDemoBackward(initial);

    assert.equal(result.stepIndex, 0);
    assert.equal(result.playing, false);
    assert.deepEqual(result.puzzle.pegs, initial.puzzle.pegs);
  });

  it('completes all seven demo steps', () => {
    let demo = resumeHanoiDemo(
      initialHanoiDemoState(),
    );

    for (let index = 0; index < 7; index++) {
      demo = stepDemoForward(demo);
    }

    assert.equal(demo.stepIndex, 7);
    assert.equal(demo.puzzle.moves, 7);
    assert.equal(demo.puzzle.complete, true);
    assert.equal(demo.playing, false);
    assert.equal(isDemoComplete(demo), true);

    assert.deepEqual(demo.puzzle.pegs, {
      A: [],
      B: [],
      C: [3, 2, 1],
    });

    assert.equal(getNextDemoStep(demo), null);
  });

  it('cannot resume or advance after completion', () => {
    let demo = initialHanoiDemoState();

    for (let index = 0; index < 7; index++) {
      demo = stepDemoForward(demo);
    }

    const resumed = resumeHanoiDemo(demo);
    const advanced = stepDemoForward(resumed);

    assert.equal(resumed.playing, false);
    assert.equal(advanced.playing, false);
    assert.equal(advanced.stepIndex, 7);
    assert.equal(advanced.puzzle.moves, 7);
  });

  it('resets the demo to the beginning', () => {
    let demo = initialHanoiDemoState();

    demo = stepDemoForward(demo);
    demo = stepDemoForward(demo);

    const reset = resetHanoiDemo(demo);

    assert.equal(reset.stepIndex, 0);
    assert.equal(reset.playing, false);
    assert.equal(reset.puzzle.moves, 0);

    assert.deepEqual(reset.puzzle.pegs, {
      A: [3, 2, 1],
      B: [],
      C: [],
    });
  });

  it('preserves disk count when resetting', () => {
    let demo = initialHanoiDemoState(4);

    demo = stepDemoForward(demo);

    const reset = resetHanoiDemo(demo);

    assert.equal(reset.puzzle.diskCount, 4);
    assert.equal(reset.steps.length, 15);
    assert.equal(reset.stepIndex, 0);
    assert.equal(reset.puzzle.moves, 0);
  });

  it('does not modify independent manual gameplay', () => {
    const manualInitial = initialHanoiState();
    const manual = moveDisk(
      manualInitial,
      'A',
      'B',
    ).state;

    let demo = initialHanoiDemoState();

    demo = stepDemoForward(demo);
    demo = stepDemoForward(demo);
    demo = resetHanoiDemo(demo);

    assert.deepEqual(manual.pegs, {
      A: [3, 2],
      B: [1],
      C: [],
    });

    assert.equal(manual.moves, 1);
    assert.equal(demo.puzzle.moves, 0);
    assert.notStrictEqual(manual.pegs, demo.puzzle.pegs);
  });

  it('rejects invalid disk counts', () => {
    assert.throws(
      () => initialHanoiDemoState(0),
      /Disk count/,
    );

    assert.throws(
      () => initialHanoiDemoState(9),
      /Disk count/,
    );
  });
});
