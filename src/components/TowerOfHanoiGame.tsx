
import { useEffect, useState } from 'react';
import TowerOfHanoiScene from './TowerOfHanoiScene';
import GameStatus from '../games/tower-of-hanoi/components/GameStatus';
import PuzzleProgress from '../games/tower-of-hanoi/components/PuzzleProgress';
import GameControls from '../games/tower-of-hanoi/components/GameControls';
import GameGuide from '../games/tower-of-hanoi/components/GameGuide';
import '../styles/tower-of-hanoi.css';

import {
  initialHanoiState,
  moveDisk,
  resetHanoi,
  type HanoiState,
  type PegId,
} from '../games/tower-of-hanoi/hanoi.ts';

import {
  getCurrentDemoStep,
  initialHanoiDemoState,
  isDemoComplete,
  pauseHanoiDemo,
  resetHanoiDemo,
  resumeHanoiDemo,
  stepDemoBackward,
  stepDemoForward,
  type HanoiDemoState,
} from '../games/tower-of-hanoi/demo.ts';

type GameMode = 'manual' | 'demo';

const PEG_IDS: PegId[] = ['A', 'B', 'C'];

const PEG_NAMES: Record<PegId, string> = {
  A: 'Source',
  B: 'Helper',
  C: 'Destination',
};

const DIFFICULTIES = [
  { disks: 3, name: 'Beginner' },
  { disks: 4, name: 'Intermediate' },
  { disks: 5, name: 'Advanced' },
  { disks: 6, name: 'Expert' },
] as const;

function getDifficultyName(diskCount: number): string {
  return DIFFICULTIES.find(
    (difficulty) => difficulty.disks === diskCount,
  )?.name ?? 'Custom';
}

export default function TowerOfHanoiGame() {
  const [manual, setManual] = useState<HanoiState>(
    () => initialHanoiState(3),
  );

  const [demo, setDemo] = useState<HanoiDemoState>(
    () => initialHanoiDemoState(3),
  );

  const [mode, setMode] = useState<GameMode>('manual');
  const [selectedPeg, setSelectedPeg] = useState<PegId | null>(null);

  const [message, setMessage] = useState(
    'Select a peg with a disk, then choose its destination.',
  );

  const [accepted, setAccepted] = useState(true);

  const currentPuzzle = mode === 'manual' ? manual : demo.puzzle;
  const currentDemoStep = getCurrentDemoStep(demo);
  const demoComplete = isDemoComplete(demo);

  const completedDisks = currentPuzzle.pegs.C.length;
  const diskCount = currentPuzzle.diskCount;
  const currentDifficulty = getDifficultyName(manual.diskCount);

  const latestActionMessage =
    mode === 'manual'
      ? message
      : demoComplete
        ? 'Recursive solution complete. All energy disks are on peg C.'
        : currentDemoStep?.explanation ??
          'Demo ready. Press Play or Next to begin.';

  useEffect(() => {
    if (mode !== 'demo' || !demo.playing) return;

    const timeout = window.setTimeout(() => {
      setDemo((current) => stepDemoForward(current));
    }, 1400);

    return () => window.clearTimeout(timeout);
  }, [mode, demo.playing, demo.stepIndex]);

  // Changing difficulty immediately resets both independent puzzles.
  // No confirmation dialog is displayed.
  function changeDifficulty(nextDiskCount: number) {
    if (nextDiskCount === manual.diskCount) return;

    if (
      !DIFFICULTIES.some(
        (difficulty) => difficulty.disks === nextDiskCount,
      )
    ) {
      return;
    }

    setManual(initialHanoiState(nextDiskCount));
    setDemo(initialHanoiDemoState(nextDiskCount));
    setSelectedPeg(null);
    setAccepted(true);

    setMessage(
      `Difficulty changed to ${getDifficultyName(
        nextDiskCount,
      )}. Move all ${nextDiskCount} disks from A to C.`,
    );
  }

  function selectMode(nextMode: GameMode) {
    if (nextMode === mode) return;

    setMode(nextMode);
    setSelectedPeg(null);
    setAccepted(true);

    if (nextMode === 'manual') {
      setDemo((current) => pauseHanoiDemo(current));
    }
  }

  /*
   * Shared peg-selection handler.
   *
   * Both the A/B/C buttons and the clickable 3D
   * scene use this same function, so the Golden
   * Rules and feedback behave consistently.
   */
  function selectPeg(peg: PegId) {
    if (mode !== 'manual' || manual.complete) return;

    if (selectedPeg === null) {
      const topDisk = manual.pegs[peg].at(-1);

      if (topDisk === undefined) {
        setAccepted(false);
        setMessage(
          `Peg ${peg} is empty. Select a peg containing a disk.`,
        );
        return;
      }

      setSelectedPeg(peg);
      setAccepted(true);

      setMessage(
        `Disk ${topDisk} selected from peg ${peg}. Choose a destination.`,
      );
      return;
    }

    if (selectedPeg === peg) {
      cancelSelection();
      return;
    }

    const result = moveDisk(manual, selectedPeg, peg);

    setAccepted(result.accepted);
    setMessage(result.message);

    if (result.accepted) {
      setManual(result.state);
      setSelectedPeg(null);
    }
  }

  function cancelSelection() {
    setSelectedPeg(null);
    setAccepted(true);
    setMessage('Selection cancelled. Choose a source peg.');
  }

  function resetManualGame() {
    setManual((current) => resetHanoi(current));
    setSelectedPeg(null);
    setAccepted(true);

    setMessage(
      'Puzzle reset. Move the energy disks from peg A to peg C.',
    );
  }

  function stepForward() {
    setDemo((current) =>
      stepDemoForward(pauseHanoiDemo(current)),
    );
  }

  function stepBackward() {
    setDemo((current) => stepDemoBackward(current));
  }

  function toggleDemoPlayback() {
    setDemo((current) =>
      current.playing
        ? pauseHanoiDemo(current)
        : resumeHanoiDemo(current),
    );
  }

  function restartDemo() {
    setDemo((current) => resetHanoiDemo(current));
  }

  return (
    <main id="main-content" className="game-shell immersive-game energy-game">
      <header className="game-topbar">
        <a className="brand" href="/" aria-label="AlgoRealm home">
          <img
            className="brand-logo-mark"
            src="/algorealm-mark.svg"
            alt=""
            width="34"
            height="34"
          />

          <span className="brand-label">
            Algo<span>Realm</span>
          </span>
        </a>

        <div className="game-title">
          <span className="eyebrow">CASE 05 · RECURSION</span>
          <strong>Energy Core</strong>
        </div>

        <a className="back-link" href="/games">
          ← All games
        </a>
      </header>

      <div className="game-layout energy-game-layout">
        <section
          className="play-panel energy-play-panel"
          aria-label="Tower of Hanoi Energy Core game"
        >
          <div className="energy-top-hud">
            <div className="energy-overview-row">
              <div className="play-panel-heading">
                <div>
                  <p className="eyebrow">
                    TOWER OF HANOI · RECURSION
                  </p>

                  <h1>Restore the Energy Core</h1>

                  <p className="energy-subtitle">
                    Move every energy disk from A to C.
                    Solve the puzzle one move at a time.
                  </p>
                </div>

                <span className="capacity">
                  {currentDifficulty.toUpperCase()} · {diskCount} DISKS
                </span>
              </div>

              <GameStatus
                mode={mode}
                moves={currentPuzzle.moves}
                minimumMoves={currentPuzzle.minimumMoves}
                complete={currentPuzzle.complete}
                selectedPeg={selectedPeg}
                demoPlaying={demo.playing}
              />
            </div>

            <div className="energy-setup-row">
              <div
                className="energy-mode-controls"
                role="group"
                aria-label="Game mode"
              >
                <button
                  type="button"
                  className={`action-button ${
                    mode === 'manual' ? 'primary' : ''
                  }`}
                  aria-pressed={mode === 'manual'}
                  onClick={() => selectMode('manual')}
                >
                  Manual Challenge
                </button>

                <button
                  type="button"
                  className={`action-button ${
                    mode === 'demo' ? 'primary' : ''
                  }`}
                  aria-pressed={mode === 'demo'}
                  onClick={() => selectMode('demo')}
                >
                  Recursive Solution
                </button>
              </div>

              <div className="energy-difficulty-control">
                <label htmlFor="energy-difficulty">
                  DIFFICULTY
                </label>

                <select
                  id="energy-difficulty"
                  value={manual.diskCount}
                  onChange={(event) =>
                    changeDifficulty(Number(event.target.value))
                  }
                >
                  {DIFFICULTIES.map((difficulty) => (
                    <option
                      key={difficulty.disks}
                      value={difficulty.disks}
                    >
                      {difficulty.name} · {difficulty.disks} disks
                    </option>
                  ))}
                </select>
              </div>

              {mode === 'manual' && (
                <button
                  type="button"
                  className="action-button energy-scene-reset"
                  onClick={resetManualGame}
                >
                  <span aria-hidden="true">↻</span> Reset Puzzle
                </button>
              )}
            </div>
          </div>

          <div className="scene-wrap energy-scene-wrap">
            <div className="energy-scene-heading">
              <span>
                <span className="energy-live-dot" />
                ENERGY TRANSFER CHAMBER
              </span>
            </div>

            {mode === 'demo' && (
              <span className="energy-demo-scene-label">
                RECURSION DEMO
              </span>
            )}

            <TowerOfHanoiScene
              pegs={currentPuzzle.pegs}
              diskCount={diskCount}
              complete={currentPuzzle.complete}
              selectedPeg={mode === 'manual' ? selectedPeg : null}
              onPegClick={
                mode === 'manual' && !manual.complete
                  ? selectPeg
                  : undefined
              }
            />

            <div
              className="energy-peg-labels"
              aria-hidden="true"
            >
              {PEG_IDS.map((peg) => (
                <div key={peg}>
                  <strong>{peg}</strong>
                  <span>{PEG_NAMES[peg]}</span>
                </div>
              ))}
            </div>

            <PuzzleProgress
              diskCount={diskCount}
              completedDisks={completedDisks}
              complete={currentPuzzle.complete}
            />

            <div
              className="energy-scene-footer"
              aria-hidden="true"
            >
              <span>CHAMBER 01</span>
              <span>
                {currentPuzzle.complete
                  ? 'CORE FULLY POWERED'
                  : completedDisks > 0
                    ? `CORE CHARGING · ${completedDisks}/${diskCount}`
                    : 'CORE STANDBY'}
              </span>
            </div>
          </div>

          <GameControls
            mode={mode}
            manual={manual}
            selectedPeg={selectedPeg}
            onSelectPeg={selectPeg}
            onCancelSelection={cancelSelection}
          />

          {mode === 'manual' && manual.complete && (
            <div className="completion-banner" role="status">
              <p>
                <strong>Energy Core restored!</strong> You moved all {manual.diskCount} disks from peg A to peg C in {manual.moves} moves (optimal minimum: {manual.minimumMoves}).
              </p>
              <button
                type="button"
                className="action-button primary"
                onClick={resetManualGame}
              >
                Play again
              </button>
            </div>
          )}
        </section>

        <GameGuide
          mode={mode}
          manual={manual}
          demo={demo}
          accepted={accepted}
          latestActionMessage={latestActionMessage}
          onStepBackward={stepBackward}
          onStepForward={stepForward}
          onTogglePlayback={toggleDemoPlayback}
          onRestart={restartDemo}
        />
      </div>
    </main>
  );
}
