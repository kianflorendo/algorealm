
import {
  initialHanoiState,
  moveDisk,
  type HanoiState,
} from './hanoi.ts';

import {
  generateHanoiSolution,
  type HanoiSolutionStep,
} from './solution.ts';

export type HanoiDemoState = {
  puzzle: HanoiState;
  steps: HanoiSolutionStep[];
  stepIndex: number;
  playing: boolean;
};

export function initialHanoiDemoState(
  diskCount = 3,
): HanoiDemoState {
  return {
    puzzle: initialHanoiState(diskCount),
    steps: generateHanoiSolution(diskCount),
    stepIndex: 0,
    playing: false,
  };
}

export function getCurrentDemoStep(
  state: HanoiDemoState,
): HanoiSolutionStep | null {
  if (state.stepIndex === 0) {
    return null;
  }

  return state.steps[state.stepIndex - 1] ?? null;
}

export function getNextDemoStep(
  state: HanoiDemoState,
): HanoiSolutionStep | null {
  return state.steps[state.stepIndex] ?? null;
}

export function isDemoComplete(
  state: HanoiDemoState,
): boolean {
  return state.stepIndex >= state.steps.length;
}

export function stepDemoForward(
  state: HanoiDemoState,
): HanoiDemoState {
  if (isDemoComplete(state)) {
    return {
      ...state,
      playing: false,
    };
  }

  const step = getNextDemoStep(state);

  if (!step) {
    return {
      ...state,
      playing: false,
    };
  }

  const result = moveDisk(
    state.puzzle,
    step.from,
    step.to,
  );

  if (!result.accepted) {
    throw new Error(
      `Invalid demo move at step ${step.number}: ${result.message}`,
    );
  }

  const stepIndex = state.stepIndex + 1;

  return {
    ...state,
    puzzle: result.state,
    stepIndex,
    playing:
      state.playing && stepIndex < state.steps.length,
  };
}

export function stepDemoBackward(
  state: HanoiDemoState,
): HanoiDemoState {
  if (state.stepIndex === 0) {
    return {
      ...state,
      playing: false,
    };
  }

  const targetIndex = state.stepIndex - 1;

  // Rebuild the demo from its starting position.
  // This keeps backward navigation deterministic.
  let puzzle = initialHanoiState(
    state.puzzle.diskCount,
  );

  for (let index = 0; index < targetIndex; index++) {
    const step = state.steps[index];

    const result = moveDisk(
      puzzle,
      step.from,
      step.to,
    );

    if (!result.accepted) {
      throw new Error(
        `Cannot rebuild demo at step ${step.number}.`,
      );
    }

    puzzle = result.state;
  }

  return {
    ...state,
    puzzle,
    stepIndex: targetIndex,
    playing: false,
  };
}

export function pauseHanoiDemo(
  state: HanoiDemoState,
): HanoiDemoState {
  return {
    ...state,
    playing: false,
  };
}

export function resumeHanoiDemo(
  state: HanoiDemoState,
): HanoiDemoState {
  if (isDemoComplete(state)) {
    return {
      ...state,
      playing: false,
    };
  }

  return {
    ...state,
    playing: true,
  };
}

export function resetHanoiDemo(
  state: HanoiDemoState,
): HanoiDemoState {
  return initialHanoiDemoState(
    state.puzzle.diskCount,
  );
}
