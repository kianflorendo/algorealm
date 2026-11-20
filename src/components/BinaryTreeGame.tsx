
import { useRef, useState } from 'react';
import BinaryTreeScene from './BinaryTreeScene';

import {
  activateNode,
  changePowerGridAssistance,
  getNextExpectedNode,
  initialPowerGridState,
  resetPowerGrid,
  revealPowerGridHint,
} from '../games/binary-tree/game-state.ts';

import {
  POWER_GRID_LEVEL,
  POWER_GRID_MODES,
  POWER_GRID_MODE_DESCRIPTIONS,
} from '../games/binary-tree/level.ts';

import {
  getTraversalOrder,
  type TraversalMode,
  type TreeNode,
} from '../games/binary-tree/tree.ts';

function getTreeLevels(root: TreeNode): TreeNode[][] {
  const levels: TreeNode[][] = [];

  const queue: Array<{
    node: TreeNode;
    depth: number;
  }> = [{ node: root, depth: 0 }];

  for (let index = 0; index < queue.length; index++) {
    const { node, depth } = queue[index];

    if (!levels[depth]) {
      levels[depth] = [];
    }

    levels[depth].push(node);

    if (node.left) {
      queue.push({
        node: node.left,
        depth: depth + 1,
      });
    }

    if (node.right) {
      queue.push({
        node: node.right,
        depth: depth + 1,
      });
    }
  }

  return levels;
}

const treeLevels = getTreeLevels(POWER_GRID_LEVEL);

const modeLabels: Record<TraversalMode, string> = {
  'pre-order': 'Pre-order',
  'in-order': 'In-order',
  'post-order': 'Post-order',
  'level-order': 'Level-order',
};

const questions: Record<TraversalMode, string> = {
  'pre-order':
    'Which node should be visited before exploring either subtree?',
  'in-order':
    'What must be fully visited before a parent node?',
  'post-order':
    'When should a parent be visited relative to both subtrees?',
  'level-order':
    'How do you choose among nodes on the same depth?',
};

const hintExplanations: Record<TraversalMode, string> = {
  'pre-order':
    'Visit the parent before its children. Work through the left branch before moving to the right branch.',
  'in-order':
    'Complete the left subtree, then visit its parent, then continue to the right subtree.',
  'post-order':
    'Complete both subtrees before visiting their parent. Work left to right.',
  'level-order':
    'Visit all nodes at the current depth from left to right before moving to the next level.',
};

export default function BinaryTreeGame() {
  const [game, setGame] = useState(() =>
    initialPowerGridState(POWER_GRID_LEVEL, 'pre-order'),
  );

  const [message, setMessage] = useState(
    'Choose a node to begin.',
  );

  const [accepted, setAccepted] = useState(true);

  const [pendingAssistance, setPendingAssistance] =
    useState<boolean | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const assistanceButtonRef = useRef<HTMLButtonElement>(null);

  const order = getTraversalOrder(game.root, game.mode);

  const highlightedNode =
    game.assistanceEnabled &&
    game.highlightRevealed &&
    !game.complete
      ? getNextExpectedNode(game)
      : null;

  const showHintOption =
    game.assistanceEnabled &&
    !game.complete &&
    !game.highlightAssistUnlocked &&
    game.mistakesSinceCorrect >= 3;

  function selectNode(id: string) {
    const result = activateNode(game, id);

    setGame(result.state);
    setMessage(result.message);
    setAccepted(result.accepted);
  }

  function changeMode(mode: TraversalMode) {
    setGame(
      initialPowerGridState(
        POWER_GRID_LEVEL,
        mode,
        game.assistanceEnabled,
      ),
    );

    setMessage(
      `Now playing ${modeLabels[mode]}. Apply its traversal rule.`,
    );

    setAccepted(true);
  }

  function reset() {
    setGame(resetPowerGrid(game));

    setMessage(
      'Traversal reset. Apply the selected rule to begin again.',
    );

    setAccepted(true);
  }

  function showHint() {
    const nextState = revealPowerGridHint(game);

    setGame(nextState);

    if (nextState !== game) {
      setMessage(
        'Lightbulb hint opened. Use the explanation to plan your next move.',
      );

      setAccepted(true);
    }
  }

  function requestAssistanceChange() {
    setPendingAssistance(!game.assistanceEnabled);
    dialogRef.current?.showModal();
  }

  function closeAssistanceDialog() {
    dialogRef.current?.close();
  }

  function confirmAssistanceChange() {
    if (pendingAssistance === null) {
      return;
    }

    setGame(
      changePowerGridAssistance(game, pendingAssistance),
    );

    setMessage(
      `Hint Assistance turned ${
        pendingAssistance ? 'ON' : 'OFF'
      }. Traversal reset.`,
    );

    setAccepted(true);
    closeAssistanceDialog();
  }

  function handleDialogClose() {
    setPendingAssistance(null);
    assistanceButtonRef.current?.focus();
  }

  return (
    <main className="game-shell">
      <header className="game-topbar">
        <a
          className="brand"
          href="/"
          aria-label="AlgoRealm home"
        >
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
          <span className="eyebrow">
            CASE 03 · BINARY TREE
          </span>
          <strong>Power Grid</strong>
        </div>

        <a className="back-link" href="/">
          ← Arcade hub
        </a>
      </header>

      <div className="game-layout">
        <section
          className="play-panel"
          aria-label="Binary Tree Power Grid game"
        >
          <div className="play-panel-heading">
            <div>
              <p className="eyebrow">
                BINARY TREE · TRAVERSAL
              </p>
              <h1>Restore power to every node</h1>
            </div>

            <span className="capacity">
              {game.activated.length} / {order.length} powered
            </span>
          </div>

          <div
            className="control-row power-grid-mode-controls"
            role="group"
            aria-label="Traversal mode"
          >
            {POWER_GRID_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                className={`action-button ${
                  game.mode === mode ? 'primary' : ''
                }`}
                aria-pressed={game.mode === mode}
                onClick={() => changeMode(mode)}
              >
                {modeLabels[mode]}
              </button>
            ))}
          </div>

          <div className="power-grid-assistance-row">
            <button
              ref={assistanceButtonRef}
              type="button"
              className={`action-button ${
                game.assistanceEnabled ? 'primary' : ''
              }`}
              aria-pressed={game.assistanceEnabled}
              onClick={requestAssistanceChange}
            >
              {game.assistanceEnabled ? '💡' : '○'}{' '}
              Hint Assistance:{' '}
              {game.assistanceEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="scene-wrap power-grid-scene">
            <div
              className="power-grid-node-controls"
              role="group"
              aria-label="Node selection controls"
            >
              {treeLevels.map((level, depth) => (
                <div
                  key={depth}
                  className="power-grid-node-row"
                >
                  {level.map((node) => {
                    const active =
                      game.activated.includes(node.id);

                    const isHighlighted =
                      node.id === highlightedNode;

                    return (
                      <button
                        key={node.id}
                        type="button"
                        className={`action-button power-grid-node-button ${
                          active ? 'primary' : ''
                        }`}
                        onClick={() => selectNode(node.id)}
                        disabled={active || game.complete}
                        aria-label={
                          active
                            ? `Node ${node.id}, powered`
                            : `Activate node ${node.id}`
                        }
                        style={{
                          color: active
                            ? '#ffffff'
                            : undefined,
                          opacity: 1,
                          border: isHighlighted
                            ? '3px solid #67e8f9'
                            : undefined,
                          boxShadow: isHighlighted
                            ? '0 0 16px rgba(103, 232, 249, 0.85)'
                            : undefined,
                        }}
                      >
                        {node.id}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="power-grid-tree-stage">
              <BinaryTreeScene
                root={game.root}
                activated={game.activated}
              />
            </div>

            <button
              className="action-button reset-button power-grid-reset"
              type="button"
              onClick={reset}
            >
              Reset
            </button>

            <span className="scene-caption power-grid-caption">
              Choose a node; its label appears after correct
              activation.
            </span>
          </div>

          <div className="power-grid-progress">
            <div className="power-grid-progress-heading">
              <strong style={{ fontSize: '0.95rem' }}>
                Traversal Progress
              </strong>

              <span className="capacity">
                {game.activated.length} / {order.length}
              </span>
            </div>

            <progress
              value={game.activated.length}
              max={order.length}
              aria-label="Traversal Progress"
              style={{
                width: '100%',
                height: '0.65rem',
                accentColor: '#2fc8c0',
              }}
            />
          </div>

          {game.complete && (
            <p
              className="completion-banner"
              role="status"
            >
              Power Grid restored! You activated every node
              in the correct traversal order.
            </p>
          )}
        </section>

        <aside
          className="inspector-panel"
          aria-label="Binary Tree learning panel"
        >
          <div className="inspector-heading">
            <span aria-hidden="true">◎</span>
            <h2>Traversal guide</h2>
          </div>

          <div className="rule-card">
            <strong>
              {modeLabels[game.mode].toUpperCase()}
            </strong>

            <p>
              {POWER_GRID_MODE_DESCRIPTIONS[game.mode]}
            </p>

            <div className="power-grid-thinking">
              <strong style={{ color: '#ff777c' }}>
                Think about it
              </strong>

              <p>{questions[game.mode]}</p>
            </div>
          </div>

          <dl className="endpoints">
            <div>
              <dt>Powered</dt>
              <dd>
                {game.activated.length} / {order.length}
              </dd>
            </div>

            <div>
              <dt>Total mistakes</dt>
              <dd>{game.mistakes}</dd>
            </div>
          </dl>

          <p
            className={`game-feedback ${
              accepted ? '' : 'feedback-error'
            }`}
            role="status"
            aria-live="polite"
          >
            {message}
          </p>

          {showHintOption && (
            <div className="lesson-note">
              <button
                type="button"
                className={`action-button ${
                  game.hintRevealed ? '' : 'primary'
                }`}
                disabled={game.hintRevealed}
                onClick={showHint}
              >
                💡{' '}
                {game.hintRevealed
                  ? 'Hint opened'
                  : 'Show a hint'}
              </button>

              {game.hintRevealed && (
                <p>{hintExplanations[game.mode]}</p>
              )}
            </div>
          )}

          {game.assistanceEnabled &&
            game.highlightRevealed &&
            !game.complete && (
              <div className="lesson-note">
                <strong>Highlight assistance</strong>

                <p>
                  The next correct node is glowing in the
                  selection controls. Select it to continue.
                </p>
              </div>
            )}

          {game.assistanceEnabled &&
            game.highlightAssistUnlocked &&
            !game.highlightRevealed &&
            !game.complete && (
              <div className="lesson-note">
                <strong>
                  Highlight assistance unlocked
                </strong>

                <p>
                  After three incorrect selections on your
                  current node, the next answer will be
                  highlighted automatically.
                </p>
              </div>
            )}

          {game.complete && (
            <div className="lesson-note">
              <strong>Completed traversal</strong>

              <p>{game.activated.join(' → ')}</p>

              <p>
                {game.mistakes}{' '}
                {game.mistakes === 1
                  ? 'mistake'
                  : 'mistakes'}
              </p>
            </div>
          )}
        </aside>
      </div>

      <dialog
        ref={dialogRef}
        className="power-grid-confirm-dialog"
        aria-labelledby="power-grid-dialog-title"
        aria-describedby="power-grid-dialog-description"
        onClose={handleDialogClose}
      >
        <div className="power-grid-dialog-heading">
          <span aria-hidden="true">💡</span>

          <h2 id="power-grid-dialog-title">
            Change Hint Assistance?
          </h2>
        </div>

        <p id="power-grid-dialog-description">
          Turning Hint Assistance{' '}
          <strong>
            {pendingAssistance ? 'ON' : 'OFF'}
          </strong>{' '}
          will reset your current traversal progress,
          mistakes, and hints.
        </p>

        <p className="power-grid-dialog-note">
          Your selected traversal mode will stay the same.
        </p>

        <div className="power-grid-dialog-actions">
          <button
            type="button"
            className="action-button"
            autoFocus
            onClick={closeAssistanceDialog}
          >
            Cancel
          </button>

          <button
            type="button"
            className="action-button primary"
            onClick={confirmAssistanceChange}
          >
            Confirm &amp; Reset
          </button>
        </div>
      </dialog>

      <style>{`
        .power-grid-mode-controls {
          flex-wrap: wrap;
          margin-bottom: 1rem;
        }

        .power-grid-assistance-row {
          display: flex;
          justify-content: flex-end;
          margin-bottom: 0.75rem;
        }

        .power-grid-scene {
          position: relative;
          height: 390px;
          isolation: isolate;
        }

        .power-grid-node-controls {
          position: absolute;
          z-index: 3;
          left: 1rem;
          top: 50%;
          transform: translateY(-50%);
          width: 34%;
          display: grid;
          gap: 0.8rem;
        }

        .power-grid-node-row {
          display: flex;
          justify-content: center;
          gap: 0.4rem;
        }

        .power-grid-node-button {
          width: 2.7rem;
          height: 2.7rem;
          min-width: 2.7rem;
          min-height: 2.7rem;
          border-radius: 50%;
          padding: 0;
          font-weight: 700;
          font-size: 1rem;
        }

        /*
         * Activated node labels stay readable
         * even when buttons are disabled.
         */
        .power-grid-node-button.primary:disabled {
          color: #ffffff;
          -webkit-text-fill-color: #ffffff;
          opacity: 1;
        }

        .power-grid-tree-stage {
          position: absolute;
          inset: 0;
          min-width: 0;
          pointer-events: none;
        }

        .power-grid-reset {
          position: absolute;
          z-index: 4;
          right: 1rem;
          top: 1rem;
        }

        .power-grid-progress {
          margin-top: 1.25rem;
          display: grid;
          gap: 0.75rem;
        }

        .power-grid-progress-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 1rem;
        }

        .power-grid-thinking {
          margin-top: 1.25rem;
          padding-top: 1rem;
          border-top:
            1px solid rgba(255, 255, 255, 0.18);
        }

        .power-grid-confirm-dialog {
          box-sizing: border-box;
          width: min(440px, calc(100vw - 2rem));
          max-height: calc(100vh - 2rem);
          overflow-y: auto;
          margin: auto;
          padding: 1.75rem;
          border: 1px solid #79517e;
          border-radius: 20px;
          background: #210d2d;
          color: #fff1f4;
          font: inherit;
          box-shadow:
            0 24px 80px rgba(0, 0, 0, 0.5);
        }

        .power-grid-confirm-dialog::backdrop {
          background: rgba(8, 3, 17, 0.78);
          backdrop-filter: blur(4px);
        }

        .power-grid-dialog-heading {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          margin-bottom: 1rem;
        }

        .power-grid-dialog-heading span {
          font-size: 1.5rem;
        }

        .power-grid-dialog-heading h2 {
          margin: 0;
          color: #fff1f4;
          font-size: 1.3rem;
          line-height: 1.3;
        }

        .power-grid-confirm-dialog p {
          margin: 0 0 1rem;
          line-height: 1.6;
          color: #ead9e9;
        }

        .power-grid-confirm-dialog
        .power-grid-dialog-note {
          color: #c6afce;
          font-size: 0.9rem;
        }

        .power-grid-dialog-actions {
          display: flex;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 0.75rem;
          margin-top: 1.5rem;
        }

        .power-grid-dialog-actions .action-button {
          min-height: 44px;
        }

        .power-grid-dialog-actions
        .action-button:focus-visible {
          outline: 3px solid #67e8f9;
          outline-offset: 3px;
        }

        /*
         * Mobile-only layout.
         * Tablet and desktop remain unchanged.
         */
        @media (max-width: 599px) {
          .power-grid-mode-controls {
            display: grid;
            grid-template-columns:
              repeat(2, minmax(0, 1fr));
            gap: 0.65rem;
          }

          .power-grid-mode-controls
          .action-button {
            width: 100%;
            min-width: 0;
            min-height: 44px;
            padding: 0.65rem 0.3rem;
            font-size: 0.9rem;
            white-space: normal;
          }

          .power-grid-assistance-row
          .action-button {
            min-height: 44px;
            max-width: 100%;
            white-space: normal;
          }

          .power-grid-scene {
            height: auto;
            min-height: 0;
            display: flex;
            flex-direction: column;
            align-items: stretch;
            gap: 0.8rem;
            padding: 4rem 0.75rem 1rem;
            overflow: hidden;
          }

          .power-grid-tree-stage {
            position: relative;
            inset: auto;
            order: 1;
            display: block;
            flex: 0 0 auto;
            width: 100%;
            height: clamp(
              215px,
              67vw,
              285px
            );
            overflow: hidden;
          }

          .power-grid-tree-stage > div {
            position: absolute !important;
            top: 0 !important;
            right: 0 !important;
            left: 0 !important;
            width: 100% !important;
            height: 100% !important;
            transform: scale(1.18);
            transform-origin: center;
          }

          /*
           * Compact triangular controls on mobile.
           */
          .power-grid-node-controls {
            position: relative;
            z-index: 3;
            left: auto;
            top: auto;
            transform: none;
            width: 100%;
            order: 2;
            display: grid;
            gap: 0.45rem;
          }

          .power-grid-node-row {
            display: flex;
            justify-content: center;
            gap: 0.4rem;
            flex-wrap: nowrap;
          }

          .power-grid-node-button {
            width: 2.35rem;
            height: 2.35rem;
            min-width: 2.35rem;
            min-height: 2.35rem;
            padding: 0;
            font-size: 0.9rem;
            line-height: 1;
            border-radius: 50%;
          }

          .power-grid-reset {
            top: 0.75rem;
            right: 0.75rem;
            min-height: 44px;
          }

          .power-grid-caption {
            position: static !important;
            inset: auto !important;
            order: 3;
            display: block;
            max-width: 100%;
            margin: 0;
            padding: 0.25rem 0 0;
            font-size: 0.8rem;
            line-height: 1.5;
          }

          .power-grid-progress {
            margin-top: 1rem;
          }
        }

        @media (max-width: 359px) {
          .power-grid-scene {
            padding-left: 0.5rem;
            padding-right: 0.5rem;
            gap: 0.7rem;
          }

          .power-grid-tree-stage {
            height: 215px;
          }

          .power-grid-node-controls {
            gap: 0.4rem;
          }

          .power-grid-node-row {
            gap: 0.3rem;
          }

          .power-grid-node-button {
            width: 2.2rem;
            height: 2.2rem;
            min-width: 2.2rem;
            min-height: 2.2rem;
            font-size: 0.85rem;
          }

          .power-grid-confirm-dialog {
            padding: 1.25rem;
          }

          .power-grid-dialog-actions {
            justify-content: stretch;
          }

          .power-grid-dialog-actions
          .action-button {
            flex: 1;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .power-grid-tree-stage > div {
            transition: none;
          }
        }
      `}</style>
    </main>
  );
}
