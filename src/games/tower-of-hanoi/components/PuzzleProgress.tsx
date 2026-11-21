
type PuzzleProgressProps = {
  diskCount: number;
  completedDisks: number;
  complete: boolean;
};

export default function PuzzleProgress({
  diskCount,
  completedDisks,
  complete,
}: PuzzleProgressProps) {
  const progress = Math.round(
    (completedDisks / diskCount) * 100,
  );

  return (
    <div className="energy-chamber-progress">
      <div className="energy-chamber-progress-heading">
        <div className="energy-chamber-progress-title">
          <span
            className="energy-progress-icon"
            aria-hidden="true"
          >
            ◎
          </span>
          <span>PUZZLE PROGRESS</span>
        </div>

        <strong>{progress}%</strong>
      </div>

      <div
        className="energy-segmented-progress"
        role="progressbar"
        aria-label="Disks on destination peg C"
        aria-valuemin={0}
        aria-valuemax={diskCount}
        aria-valuenow={completedDisks}
        aria-valuetext={`${completedDisks} of ${diskCount} disks on destination peg C`}
        style={{
          gridTemplateColumns: `repeat(${diskCount}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: diskCount }, (_, index) => (
          <span
            key={index}
            className={`energy-progress-segment ${
              index < completedDisks ? 'is-filled' : ''
            }`}
            aria-hidden="true"
          />
        ))}
      </div>

      <div className="energy-chamber-progress-footer">
        <span>
          {complete ? 'CORE RESTORED' : 'TRANSFER IN PROGRESS'}
        </span>
      </div>
    </div>
  );
}
