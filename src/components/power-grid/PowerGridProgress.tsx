type Props = {
  poweredCount: number;
  totalNodes: number;
  progress: number;
  complete: boolean;
  modeLabel: string;
  onReset: () => void;
};

export default function PowerGridProgress({
  poweredCount,
  totalNodes,
  progress,
  complete,
  modeLabel,
  onReset,
}: Props) {
  return (
    <>
      <div className="power-grid-info-card power-grid-progress-full">
        <div className="power-grid-card-heading">
          <h2>&#x26A1; Traversal Progress</h2>
          <strong>{poweredCount} / {totalNodes}</strong>
        </div>
        <div
          className="power-grid-segmented-progress"
          role="progressbar"
          aria-label="Traversal progress"
          aria-valuemin={0}
          aria-valuemax={totalNodes}
          aria-valuenow={poweredCount}
          aria-valuetext={`${poweredCount} of ${totalNodes} nodes powered`}
          style={{ gridTemplateColumns: `repeat(${totalNodes}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: totalNodes }, (_, index) => (
            <span
              key={index}
              className={`power-grid-progress-segment ${index < poweredCount ? 'filled' : ''}`}
              aria-hidden="true"
            />
          ))}
        </div>
        <div className="power-grid-progress-details">
          <span>{complete ? 'Grid fully restored!' : `${progress}% complete`}</span>
        </div>
      </div>
      {complete && (
        <div className="power-grid-completion" role="status">
          <span className="power-grid-completion-icon">&#x26A1;</span>
          <div>
            <strong>Power Grid Restored!</strong>
            <p>All {totalNodes} nodes were activated in the correct {modeLabel} order. Great work!</p>
          </div>
          <button type="button" className="power-grid-reset-button" onClick={onReset}>Play Again</button>
        </div>
      )}
    </>
  );
}
