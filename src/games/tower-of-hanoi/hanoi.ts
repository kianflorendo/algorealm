
export type PegId = 'A' | 'B' | 'C';

export const PEG_IDS: PegId[] = ['A', 'B', 'C'];

export type HanoiState = {
  pegs: Record<PegId, number[]>;
  diskCount: number;
  moves: number;
  minimumMoves: number;
  complete: boolean;
};

export type HanoiResult = {
  state: HanoiState;
  accepted: boolean;
  message: string;
};

function assertValidDiskCount(diskCount: number): void {
  if (
    !Number.isInteger(diskCount) ||
    diskCount < 1 ||
    diskCount > 8
  ) {
    throw new Error(
      'Disk count must be an integer between 1 and 8.',
    );
  }
}

export function getMinimumMoves(diskCount: number): number {
  assertValidDiskCount(diskCount);
  return 2 ** diskCount - 1;
}

export function initialHanoiState(
  diskCount = 3,
): HanoiState {
  assertValidDiskCount(diskCount);

  return {
    pegs: {
      A: Array.from(
        { length: diskCount },
        (_, index) => diskCount - index,
      ),
      B: [],
      C: [],
    },
    diskCount,
    moves: 0,
    minimumMoves: getMinimumMoves(diskCount),
    complete: false,
  };
}

export function getTopDisk(
  state: HanoiState,
  peg: PegId,
): number | null {
  return state.pegs[peg].at(-1) ?? null;
}

export function moveDisk(
  state: HanoiState,
  from: PegId,
  to: PegId,
): HanoiResult {
  if (state.complete) {
    return {
      state,
      accepted: false,
      message:
        'Energy Core restored! Reset the puzzle to play again.',
    };
  }

  if (
    !PEG_IDS.includes(from) ||
    !PEG_IDS.includes(to)
  ) {
    return {
      state,
      accepted: false,
      message:
        'Select a valid source and destination peg.',
    };
  }

  if (from === to) {
    return {
      state,
      accepted: false,
      message:
        'Choose a different destination peg.',
    };
  }

  const disk = getTopDisk(state, from);

  if (disk === null) {
    return {
      state,
      accepted: false,
      message:
        `Peg ${from} is empty. Choose a peg with a disk.`,
    };
  }

  const destinationTop = getTopDisk(state, to);

  if (
    destinationTop !== null &&
    disk > destinationTop
  ) {
    return {
      state,
      accepted: false,
      message:
        'Invalid move! A larger disk cannot be placed on a smaller disk.',
    };
  }

  const pegs: Record<PegId, number[]> = {
    A: [...state.pegs.A],
    B: [...state.pegs.B],
    C: [...state.pegs.C],
  };

  pegs[from].pop();
  pegs[to].push(disk);

  const moves = state.moves + 1;
  const complete =
    pegs.C.length === state.diskCount;

  const nextState: HanoiState = {
    ...state,
    pegs,
    moves,
    complete,
  };

  if (complete) {
    const optimal =
      moves === state.minimumMoves;

    return {
      state: nextState,
      accepted: true,
      message: optimal
        ? `Energy Core restored in ${moves} moves! Perfect solution!`
        : `Energy Core restored in ${moves} moves! The minimum is ${state.minimumMoves}.`,
    };
  }

  return {
    state: nextState,
    accepted: true,
    message:
      `Disk ${disk} moved from peg ${from} to peg ${to}.`,
  };
}

export function resetHanoi(
  state: HanoiState,
): HanoiState {
  return initialHanoiState(state.diskCount);
}
