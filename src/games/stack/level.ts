export type CargoCrate = {
  id: number;
  label: string;
  hazard?: boolean;
  priority?: string;
};

export type StackLevelObjective = {
  title: string;
  briefing: string;
  initialSilo: number[];
  stagingCrates: number[];
  targetCrateToRetrieve: number;
  capacity: number;
  parMoves: number;
  successMessage: string;
};

/**
 * Solvable level for Cargo Crane:
 * The emergency Medical Kit (Crate 10) was accidentally loaded deep inside the storage silo,
 * beneath standard cargo crates 20 and 30.
 * A temporary staging buffer / offload bay allows parking popped crates.
 * Objective: Retrieve Crate 10 using purely top-only LIFO operations.
 */
export const LEVEL_1: StackLevelObjective = {
  title: 'Mission 01: The Buried Emergency Kit',
  briefing:
    'Emergency Medical Crate 10 is buried at the bottom of the cargo silo beneath Crates 20 and 30! The crane can only push and pop from the top of the silo. Unload the top crates into the offload staging area, pop Crate 10 to inspect and deliver it, then reload the silo if needed.',
  initialSilo: [10, 20, 30], // 10 is bottom (index 0), 20 is middle, 30 is top (index 2)
  stagingCrates: [40], // Extra crate available in supply dock
  targetCrateToRetrieve: 10,
  capacity: 4,
  parMoves: 3, // Pop 30, Pop 20, Pop 10 (target retrieved!)
  successMessage:
    'Target Crate 10 successfully retrieved! You demonstrated Last-In, First-Out: the last crate loaded on top had to be removed before the buried crate at the bottom could be reached.',
};
