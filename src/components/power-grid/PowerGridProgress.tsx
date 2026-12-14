type Props = {
  inspectedCount: number;
  totalNodes: number;
  progress: number;
  complete: boolean;
  modeLabel: string;
  onReset: () => void;
};

export default function PowerGridProgress({
  inspectedCount,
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
          <h2>&#x26A1; Inspection Progress</h2>
          <strong>{inspectedCount} / {totalNodes}</strong>
        </div>
        <div
          className="power-grid-segmented-progress"
          role="progressbar"
          aria-label="Feeder inspection progress"
          aria-valuemin={0}
          aria-valuemax={totalNodes}
          aria-valuenow={inspectedCount}
          aria-valuetext={`${inspectedCount} of ${totalNodes} stations inspected`}
          style={{ gridTemplateColumns: `repeat(${totalNodes}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: totalNodes }, (_, index) => (
            <span
              key={index}
              className={`power-grid-progress-segment ${index < inspectedCount ? 'filled' : ''}`}
              aria-hidden="true"
            />
          ))}
        </div>
        <div className="power-grid-progress-details">
          <span>{complete ? 'Feeder energized!' : `${progress}% inspected`}</span>
        </div>
      </div>
      {complete && (
        <div className="power-grid-completion" role="status">
          <span className="power-grid-completion-icon">&#x26A1;</span>
          <div>
            <strong>Neighborhood feeder energized!</strong>
            <p>All {totalNodes} stations were inspected in {modeLabel} order. A visual power pulse then traveled from the substation to every connected load.</p>
          </div>
          <button type="button" className="power-grid-reset-button" onClick={onReset}>Play Again</button>
        </div>
      )}
    </>
  );
}
