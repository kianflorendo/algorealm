
import DemoControls from './DemoControls';
import RecursionInsight from './RecursionInsight';

import type { HanoiDemoState } from '../demo.ts';
import type { HanoiState } from '../hanoi.ts';

type GameGuideProps = {
  mode: 'manual' | 'demo';
  manual: HanoiState;
  demo: HanoiDemoState;
  accepted: boolean;
  latestActionMessage: string;
  onStepBackward: () => void;
  onStepForward: () => void;
  onTogglePlayback: () => void;
  onRestart: () => void;
};

export default function GameGuide({
  mode,
  manual,
  demo,
  accepted,
  latestActionMessage,
  onStepBackward,
  onStepForward,
  onTogglePlayback,
  onRestart,
}: GameGuideProps) {
  return (
    <aside
      className={`inspector-panel energy-inspector ${
        mode === 'demo' ? 'energy-inspector--demo' : ''
      }`}
      aria-label="Tower of Hanoi learning guide"
    >
      <div className="inspector-heading">
        <span aria-hidden="true">◎</span>
        <h2>Game Guide</h2>
      </div>

      <div className="rule-card energy-how-to-play">
        <strong>HOW TO PLAY</strong>

        <ol>
          <li>
            Select a peg containing at least one disk.
          </li>
          <li>
            Select another peg to move the top disk.
          </li>
          <li>
            Keep moving disks until all of them reach peg C.
          </li>
        </ol>
      </div>

      <div className="energy-inspector-section">
        <h3>The Golden Rules</h3>

        <div className="energy-rule">
          <span>01</span>
          <p>Move only one disk at a time.</p>
        </div>

        <div className="energy-rule">
          <span>02</span>
          <p>Only the top disk can be moved.</p>
        </div>

        <div className="energy-rule">
          <span>03</span>
          <p>Never put a larger disk on a smaller disk.</p>
        </div>
      </div>

      <div className="lesson-note energy-thinking-note">
        <strong>Think About It</strong>

        <p>
          Which disk should you move first to make room for the
          larger disks?
        </p>
      </div>

      {/*
       * Recursion Insight appears only
       * during Manual Challenge.
       */}
      {mode === 'manual' && (
        <RecursionInsight diskCount={manual.diskCount} />
      )}

      {/*
       * Recursive Solution playback controls
       * appear only during demo mode.
       */}
      {mode === 'demo' && (
        <DemoControls
          demo={demo}
          onStepBackward={onStepBackward}
          onStepForward={onStepForward}
          onTogglePlayback={onTogglePlayback}
          onRestart={onRestart}
        />
      )}

      <div className="energy-inspector-section energy-activity-section">
        <div className="energy-activity-heading">
          <h3>Latest Action</h3>

          <span className="energy-activity-label">
            {mode === 'demo'
              ? 'DEMO'
              : accepted
                ? 'UPDATE'
                : 'INVALID MOVE'}
          </span>
        </div>

        <div
          className={`energy-activity-message ${
            mode === 'manual' && !accepted
              ? 'is-error'
              : ''
          }`}
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <span
            className="energy-activity-dot"
            aria-hidden="true"
          />

          <p>{latestActionMessage}</p>
        </div>
      </div>
    </aside>
  );
}
