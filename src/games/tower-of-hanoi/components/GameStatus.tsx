
import type { PegId } from '../hanoi.ts';

type GameStatusProps = {
  mode: 'manual' | 'demo';
  moves: number;
  minimumMoves: number;
  complete: boolean;
  selectedPeg: PegId | null;
  demoPlaying: boolean;
};

export default function GameStatus({
  mode,
  moves,
  minimumMoves,
  complete,
  selectedPeg,
  demoPlaying,
}: GameStatusProps) {
  const status = complete
    ? 'RESTORED'
    : mode === 'demo'
      ? demoPlaying
        ? 'DEMONSTRATING'
        : 'READY'
      : selectedPeg
        ? `PEG ${selectedPeg} SELECTED`
        : 'IN PROGRESS';

  return (
    <div className="energy-status-bar">
      <div>
        <span>
          {mode === 'manual' ? 'YOUR MOVES' : 'DEMO MOVES'}
        </span>

        <strong className="energy-status-count">
          <span>{moves}</span>
          <small>/ {minimumMoves}</small>
        </strong>
      </div>

      <div>
        <span>MINIMUM MOVES</span>
        <strong>{minimumMoves}</strong>
      </div>

      <div>
        <span>STATUS</span>
        <strong className="energy-status-text">
          {status}
        </strong>
      </div>
    </div>
  );
}
