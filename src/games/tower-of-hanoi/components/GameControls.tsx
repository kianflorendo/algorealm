
import type { HanoiState, PegId } from '../hanoi.ts';

type GameMode = 'manual' | 'demo';

type GameControlsProps = {
  mode: GameMode;
  manual: HanoiState;
  selectedPeg: PegId | null;
  onSelectPeg: (peg: PegId) => void;
  onCancelSelection: () => void;
};

const PEG_IDS: PegId[] = ['A', 'B', 'C'];

const PEG_NAMES: Record<PegId, string> = {
  A: 'Source',
  B: 'Helper',
  C: 'Destination',
};

export default function GameControls({
  mode,
  manual,
  selectedPeg,
  onSelectPeg,
  onCancelSelection,
}: GameControlsProps) {
  return (
    <div
      className={`energy-manual-controls ${
        mode === 'demo' ? 'energy-manual-controls--hidden' : ''
      }`}
      aria-hidden={mode === 'demo'}
    >
      <details className="energy-controls-disclosure">
        <summary>Alternative peg controls</summary>

        <div className="energy-controls-content">
          <div className="energy-controls-heading">
            <div className="energy-controls-copy">
              <h2>Move an energy disk</h2>

              <p>
                {manual.complete
                  ? 'Puzzle complete! Select Play again below or Reset Puzzle to start a new run.'
                  : selectedPeg
                    ? `Source: Peg ${selectedPeg}. Choose a destination, or select ${selectedPeg} again to cancel.`
                    : 'Select the source peg first, then the destination.'}
              </p>
            </div>

            <button
              type="button"
              className={`action-button energy-cancel-selection ${
                selectedPeg && mode === 'manual'
                  ? 'is-visible'
                  : ''
              }`}
              disabled={selectedPeg === null || mode !== 'manual'}
              aria-hidden={selectedPeg === null || mode !== 'manual'}
              tabIndex={selectedPeg && mode === 'manual' ? 0 : -1}
              onClick={onCancelSelection}
            >
              Cancel Selection
            </button>
          </div>

          <div
            className="energy-peg-controls"
            role="group"
            aria-label="Peg selection controls"
          >
            {PEG_IDS.map((peg) => {
              const disks = manual.pegs[peg];
              const selected = selectedPeg === peg;

              return (
                <button
                  key={peg}
                  type="button"
                  className={`energy-peg-button ${
                    selected ? 'is-selected' : ''
                  }`}
                  aria-pressed={selected}
                  disabled={mode !== 'manual' || manual.complete}
                  onClick={() => onSelectPeg(peg)}
                >
                  <span className="energy-peg-letter">{peg}</span>

                  <span className="energy-peg-details">
                    <strong>{PEG_NAMES[peg]}</strong>

                    <small>
                      {disks.length === 0
                        ? 'Empty peg'
                        : `${disks.length} ${
                            disks.length === 1 ? 'disk' : 'disks'
                          } · Top: ${disks.at(-1)}`}
                    </small>

                    <small className="energy-stack-list">
                      {disks.length
                        ? `Bottom to top: ${disks.join(', ')}`
                        : 'No disks'}
                    </small>
                  </span>

                  {selected && (
                    <span className="energy-selected-mark">
                      SELECTED
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </details>
    </div>
  );
}
