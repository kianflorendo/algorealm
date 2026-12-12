
import {
  getMinimumMoves,
  type PegId,
} from './hanoi.ts';

export type HanoiSolutionStep = {
  number: number;
  disk: number;
  from: PegId;
  to: PegId;
  explanation: string;
  subgoal: string;
};

export function generateHanoiSolution(
  diskCount = 3,
  source: PegId = 'A',
  destination: PegId = 'C',
  auxiliary: PegId = 'B',
): HanoiSolutionStep[] {
  if (
    !Number.isInteger(diskCount) ||
    diskCount < 1 ||
    diskCount > 8
  ) {
    throw new Error(
      'Disk count must be an integer between 1 and 8.',
    );
  }

  const pegs = [source, destination, auxiliary];

  if (
    new Set(pegs).size !== 3 ||
    pegs.some((peg) => !['A', 'B', 'C'].includes(peg))
  ) {
    throw new Error(
      'Source, destination, and auxiliary must be three different valid pegs.',
    );
  }

  const steps: HanoiSolutionStep[] = [];

  function solve(
    count: number,
    from: PegId,
    to: PegId,
    helper: PegId,
  ): void {
    if (count === 0) {
      return;
    }

    if (count === 1) {
      steps.push({
        number: steps.length + 1,
        disk: 1,
        from,
        to,
        explanation:
          `Move disk 1 from peg ${from} to peg ${to}.`,
        subgoal:
          `Move the smallest disk from ${from} to ${to}.`,
      });

      return;
    }

    // First, move the smaller stack out of the way.
    solve(count - 1, from, helper, to);

    // Then, move the largest disk in this subproblem.
    steps.push({
      number: steps.length + 1,
      disk: count,
      from,
      to,
      explanation:
        `Move disk ${count} from peg ${from} to peg ${to}.`,
      subgoal:
        `The ${count - 1} smaller ${
          count - 1 === 1 ? 'disk is' : 'disks are'
        } out of the way. Move disk ${count} to ${to}.`,
    });

    // Finally, move the smaller stack on top.
    solve(count - 1, helper, to, from);
  }

  solve(diskCount, source, destination, auxiliary);

  return steps;
}

export function getHanoiSolutionSummary(
  diskCount: number,
): string {
  const minimumMoves = getMinimumMoves(diskCount);

  if (diskCount === 1) {
    return (
      'To move 1 disk, move it directly from the source peg to the destination peg. ' +
      'The optimal solution takes 1 move.'
    );
  }

  return (
    `To move ${diskCount} disks, first move the smaller disks out of the way. ` +
    `Move the largest disk to the destination, ` +
    `then move the smaller disks on top. ` +
    `The optimal solution takes ${minimumMoves} moves.`
  );
}
