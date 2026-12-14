import type { RefObject } from 'react';
import type { TraversalMode } from '../../games/binary-tree/tree.ts';

type Props = {
  mode: TraversalMode;
  modeLabels: Record<TraversalMode, string>;
  modes: TraversalMode[];
  nodeCount: number;
  minNodes: number;
  maxNodes: number;
  assistanceEnabled: boolean;
  assistanceButtonRef: RefObject<HTMLButtonElement | null>;
  onModeChange: (mode: TraversalMode) => void;
  onNodeCountChange: (count: number) => void;
  onAssistanceRequest: () => void;
  onReset: () => void;
};

export default function PowerGridControls({
  mode,
  modeLabels,
  modes,
  nodeCount,
  minNodes,
  maxNodes,
  assistanceEnabled,
  assistanceButtonRef,
  onModeChange,
  onNodeCountChange,
  onAssistanceRequest,
  onReset,
}: Props) {
  return (
    <>
      <div className="power-grid-settings">
        <div className="power-grid-setting-group">
          <span className="power-grid-field-label">TRAVERSAL MODE</span>
          <div className="power-grid-mode-controls" role="group" aria-label="Traversal mode">
            {modes.map((item) => (
              <button
                key={item}
                type="button"
                className={`power-grid-control-button ${mode === item ? 'selected' : ''}`}
                aria-pressed={mode === item}
                onClick={() => onModeChange(item)}
              >
                {modeLabels[item]}
              </button>
            ))}
          </div>
        </div>
        <div className="power-grid-setting-group">
          <label className="power-grid-field-label" htmlFor="power-grid-node-count">STATION COUNT</label>
          <select
            id="power-grid-node-count"
            className="power-grid-size-select"
            value={nodeCount}
            onChange={(event) => onNodeCountChange(Number(event.target.value))}
          >
            {Array.from({ length: maxNodes - minNodes + 1 }, (_, index) => minNodes + index).map((count) => (
              <option key={count} value={count}>{count} Stations &#xB7; A-{String.fromCharCode(64 + count)}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="power-grid-toolbar">
        <button
          ref={assistanceButtonRef}
          type="button"
          className={`power-grid-assistance-button ${assistanceEnabled ? 'enabled' : ''}`}
          aria-pressed={assistanceEnabled}
          onClick={onAssistanceRequest}
        >
          &#x1F4A1; Hint Assistance: <strong>{assistanceEnabled ? 'ON' : 'OFF'}</strong>
        </button>
        <button className="power-grid-reset-button" type="button" onClick={onReset}>&#x21BB; Reset Grid</button>
      </div>
    </>
  );
}
