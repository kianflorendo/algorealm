
import type { HanoiDemoState } from '../demo.ts';
import {
  getNextDemoStep,
  isDemoComplete,
} from '../demo.ts';

type DemoIconName = 'previous' | 'play' | 'pause' | 'next' | 'retry';

type DemoControlsProps = {
  demo: HanoiDemoState;
  onStepBackward: () => void;
  onStepForward: () => void;
  onTogglePlayback: () => void;
  onRestart: () => void;
};

function DemoIcon({ name }: { name: DemoIconName }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  switch (name) {
    case 'previous':
      return (
        <svg {...common}>
          <path d="m12 19-7-7 7-7" />
          <path d="M19 12H5" />
        </svg>
      );

    case 'play':
      return (
        <svg {...common}>
          <path
            d="m8 5 11 7-11 7V5Z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      );

    case 'pause':
      return (
        <svg {...common}>
          <rect x="6" y="4" width="4" height="16" rx="1" />
          <rect x="14" y="4" width="4" height="16" rx="1" />
        </svg>
      );

    case 'next':
      return (
        <svg {...common}>
          <path d="m12 5 7 7-7 7" />
          <path d="M5 12h14" />
        </svg>
      );

    case 'retry':
      return (
        <svg {...common}>
          <path d="M3 11a9 9 0 1 1 2.5 6.2" />
          <path d="M3 4v7h7" />
        </svg>
      );
  }
}

export default function DemoControls({
  demo,
  onStepBackward,
  onStepForward,
  onTogglePlayback,
  onRestart,
}: DemoControlsProps) {
  const demoComplete = isDemoComplete(demo);
  const nextDemoStep = getNextDemoStep(demo);

  return (
    <div
      className="energy-demo-panel"
      aria-label="Recursive solution playback controls"
    >
      <div className="energy-demo-heading">
        <h3>Recursive Solution</h3>

        <span className="energy-demo-step">
          {demo.stepIndex} / {demo.steps.length}
        </span>
      </div>

      <p className="energy-demo-caption">
        Step-by-step playback
      </p>

      <progress
        className="energy-demo-progress"
        value={demo.stepIndex}
        max={demo.steps.length}
        aria-label="Recursive solution step progress"
      />

      <div
        className="energy-demo-actions"
        role="group"
        aria-label="Demo playback controls"
      >
        <button
          type="button"
          className="action-button energy-demo-icon-button"
          onClick={onStepBackward}
          disabled={demo.stepIndex === 0}
          aria-label="Previous step"
          title="Previous step"
        >
          <DemoIcon name="previous" />
        </button>

        <button
          type="button"
          className="action-button primary energy-demo-icon-button energy-demo-play"
          onClick={onTogglePlayback}
          disabled={demoComplete}
          aria-label={
            demo.playing
              ? 'Pause demonstration'
              : 'Play or resume demonstration'
          }
          title={demo.playing ? 'Pause' : 'Play / Resume'}
        >
          <DemoIcon name={demo.playing ? 'pause' : 'play'} />
        </button>

        <button
          type="button"
          className="action-button energy-demo-icon-button"
          onClick={onStepForward}
          disabled={demoComplete}
          aria-label="Next step"
          title="Next step"
        >
          <DemoIcon name="next" />
        </button>

        <button
          type="button"
          className="action-button energy-demo-icon-button"
          onClick={onRestart}
          aria-label="Restart demonstration"
          title="Restart demonstration"
        >
          <DemoIcon name="retry" />
        </button>
      </div>

      <p className="energy-demo-next" aria-live="polite">
        {demoComplete
          ? 'All steps completed.'
          : nextDemoStep
            ? `Next: Disk ${nextDemoStep.disk} · ${nextDemoStep.from} → ${nextDemoStep.to}`
            : 'Ready to begin.'}
      </p>
    </div>
  );
}
