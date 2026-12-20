
import { useRef, useState } from 'react';
import BinaryTreeScene from './BinaryTreeScene';
import '../styles/power-grid.css';
import PowerGridNodeBank from './power-grid/PowerGridNodeBank';
import PowerGridProgress from './power-grid/PowerGridProgress';
import PowerGridDialog from './power-grid/PowerGridDialog';
import PowerGridControls from './power-grid/PowerGridControls';
import PowerGridSidebar from './power-grid/PowerGridSidebar';

import {
  activateNode,
  changePowerGridAssistance,
  getNextExpectedNode,
  initialPowerGridState,
  resetPowerGrid,
  revealPowerGridHint,
} from '../games/binary-tree/game-state.ts';

import {
  POWER_GRID_MODES,
  POWER_GRID_MODE_DESCRIPTIONS,
} from '../games/binary-tree/level.ts';

import {
  getTraversalOrder,
  type TraversalMode,
  type TreeNode,
} from '../games/binary-tree/tree.ts';

const MIN_NODES = 7;
const MAX_NODES = 12;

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
    'How do you choose among nodes at the same depth?',
};

const hintExplanations: Record<TraversalMode, string> = {
  'pre-order':
    'Visit the parent first, then explore the left subtree before the right subtree.',
  'in-order':
    'Complete the left subtree, visit its parent, then explore the right subtree.',
  'post-order':
    'Complete both subtrees before visiting their parent.',
  'level-order':
    'Visit all nodes at the current depth from left to right before moving down.',
};

// Generate a binary tree from A-G up to A-L.
function clampNodeCount(count: number): number {
  const safeCount = Number.isFinite(count) ? Math.floor(count) : MIN_NODES;
  return Math.max(MIN_NODES, Math.min(MAX_NODES, safeCount));
}

function createPowerGridTree(count: number): TreeNode {
  const size = clampNodeCount(count);

  function createNode(index: number): TreeNode | null {
    if (index >= size) {
      return null;
    }

    return {
      id: String.fromCharCode(65 + index),
      left: createNode(index * 2 + 1),
      right: createNode(index * 2 + 2),
    };
  }

  return createNode(0)!;
}

// Organize node buttons by tree level.
function getTreeLevels(root: TreeNode | null): TreeNode[][] {
  if (!root) {
    return [];
  }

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

export default function BinaryTreeGame() {
  const [nodeCount, setNodeCount] = useState(MIN_NODES);

  const [game, setGame] = useState(() =>
    initialPowerGridState(
      createPowerGridTree(MIN_NODES),
      'pre-order',
    ),
  );

  const [message, setMessage] = useState(
    'Choose a station to begin the inspection route.',
  );

  const [accepted, setAccepted] = useState(true);

  const [pendingAssistance, setPendingAssistance] =
    useState<boolean | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const assistanceButtonRef = useRef<HTMLButtonElement>(null);

  const order = getTraversalOrder(game.root, game.mode);
  const treeLevels = getTreeLevels(game.root);

  const inspectedCount = game.activated.length;
  const totalNodes = order.length;

  const progress =
    totalNodes > 0
      ? Math.round((inspectedCount / totalNodes) * 100)
      : 100;

  const highlightedNode =
    game.assistanceEnabled &&
    game.highlightRevealed &&
    !game.complete
      ? getNextExpectedNode(game)
      : null;

  const showHintOption =
    game.assistanceEnabled &&
    !game.complete &&
    ((!game.highlightAssistUnlocked && game.mistakesSinceCorrect >= 3) ||
      game.hintRevealed);

  function selectNode(id: string) {
    const result = activateNode(game, id);

    setGame(result.state);
    setMessage(
      result.accepted
        ? result.state.complete
          ? 'Inspection complete. A visual power pulse is traveling from the substation to every connected load.'
          : `Station ${id} inspected. Continue the ${modeLabels[game.mode]} route.`
        : result.message,
    );
    setAccepted(result.accepted);
  }

  function changeMode(mode: TraversalMode) {
    if (mode === game.mode) {
      return;
    }

    setGame(
      initialPowerGridState(
        game.root,
        mode,
        game.assistanceEnabled,
      ),
    );

    setMessage(
      `Inspection reset. Follow the ${modeLabels[mode]} order across the feeder stations.`,
    );

    setAccepted(true);
  }

  function changeNodeCount(count: number) {
    const nextCount = clampNodeCount(count);
    if (nextCount === nodeCount) {
      return;
    }

    const newRoot = createPowerGridTree(nextCount);

    setNodeCount(nextCount);

    setGame(
      initialPowerGridState(
        newRoot,
        game.mode,
        game.assistanceEnabled,
      ),
    );

    const lastLetter = String.fromCharCode(64 + nextCount);

    setMessage(
      `Feeder set to ${nextCount} stations (A-${lastLetter}). Start a new inspection route.`,
    );

    setAccepted(true);
  }

  function reset() {
    setGame(resetPowerGrid(game));

    setMessage(
      'Inspection reset. Follow the selected traversal rule to begin again.',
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
    if (!dialogRef.current?.open) {
      dialogRef.current?.showModal();
    }
  }

  function closeAssistanceDialog() {
    dialogRef.current?.close();
  }

  function confirmAssistanceChange() {
    if (pendingAssistance === null) {
      return;
    }

    setGame(
      changePowerGridAssistance(
        game,
        pendingAssistance,
      ),
    );

    setMessage(
      `Hint Assistance turned ${
        pendingAssistance ? 'ON' : 'OFF'
      }. Inspection reset.`,
    );

    setAccepted(true);
    closeAssistanceDialog();
  }

  function handleDialogClose() {
    setPendingAssistance(null);
    assistanceButtonRef.current?.focus();
  }

  return (
    <main id="main-content" className="game-shell immersive-game power-grid-game">
      {/* TOP NAVIGATION */}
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
            CASE 03 &#xB7; POWER GRID
          </span>

          <strong>&#x26A1; Power Grid</strong>
        </div>

        <a className="back-link" href="/games">
          &#x2190; All games
        </a>
      </header>

      <div className="game-layout power-grid-layout">
        <section
          className="play-panel power-grid-main"
          aria-label="Power grid traversal game"
        >
          {/* MAIN TITLE */}
          <div className="power-grid-hero">
            <div>
              <p className="eyebrow">
                NEIGHBORHOOD DISTRIBUTION FEEDER &#xB7; TRAVERSAL GAME
              </p>

              <h1>Restore power along the feeder</h1>

              <p className="power-grid-subtitle">
                Inspect each station in the selected tree order. When the route is complete, a visual power pulse travels from the substation through the feeder to the loads.
              </p>
            </div>
          </div>

          {/* TRAVERSAL MODES AND TREE SIZE */}
          <PowerGridControls
            mode={game.mode}
            modeLabels={modeLabels}
            modes={POWER_GRID_MODES}
            nodeCount={nodeCount}
            minNodes={MIN_NODES}
            maxNodes={MAX_NODES}
            assistanceEnabled={game.assistanceEnabled}
            assistanceButtonRef={assistanceButtonRef}
            onModeChange={changeMode}
            onNodeCountChange={changeNodeCount}
            onAssistanceRequest={requestAssistanceChange}
            onReset={reset}
          />
          <div className="power-grid-scene-card">
            <div className="power-grid-scene-header">
              <div>
                <span className="power-grid-field-label">
                  NEIGHBORHOOD DISTRIBUTION FEEDER
                </span>

                <h2>Feeder inspection view</h2>
              </div>

              <span className="power-grid-online-indicator">
                <span className="power-grid-online-dot" />

                {game.complete
                  ? 'FEEDER ENERGIZED'
                  : 'INSPECTION IN PROGRESS'}
              </span>
            </div>

            <div className="power-grid-scene">
              <div className="power-grid-tree-stage">
                <BinaryTreeScene
                  root={game.root}
                  activated={game.activated}
                  complete={game.complete}
                />
              </div>

              <PowerGridNodeBank
                levels={treeLevels}
                activated={game.activated}
                highlightedNode={highlightedNode}
                complete={game.complete}
                nodeCount={nodeCount}
                onSelect={selectNode}
              />
            </div>

            <div className="power-grid-scene-footer">
              <span>◎</span>

              Illustrative feeder model: inspect stations in traversal order. When complete, a visual pulse traces the source-to-load route.
            </div>
          </div>

          <PowerGridProgress
            inspectedCount={inspectedCount}
            totalNodes={totalNodes}
            progress={progress}
            complete={game.complete}
            modeLabel={modeLabels[game.mode]}
            onReset={reset}
          />
        </section>

        {/* RIGHT SIDEBAR */}
        <PowerGridSidebar>
          <div className="power-grid-aside-heading">
            <span>&#x25CE;</span>
            <h2>Traversal Guide</h2>
          </div>

          {/* TRAVERSAL GUIDE */}
          <div className="power-grid-guide-card">
            <span className="power-grid-guide-tag">
              {modeLabels[game.mode].toUpperCase()}
            </span>

            <p>
              {POWER_GRID_MODE_DESCRIPTIONS[game.mode]}
            </p>

            <div className="power-grid-thinking">
              <strong>&#x1F4A1; Think About It</strong>

              <p>{questions[game.mode]}</p>
            </div>
          </div>

          {/* GRID STATUS */}
          <div className="power-grid-feedback-card">
            <div className="power-grid-aside-heading small">
              <span>&#x25C9;</span>
              <h3>Feeder Status</h3>
            </div>

            <p
              className={`power-grid-feedback ${
                accepted ? 'success' : 'error'
              }`}
              role="status"
              aria-live="polite"
            >
              {message}
            </p>
          </div>

          {/* OPTIONAL WRITTEN HINT */}
          {showHintOption && (
            <div className="power-grid-hint-card">
              <div className="power-grid-aside-heading small">
                <span>&#x1F4A1;</span>
                <h3>Hint Available</h3>
              </div>

              <button
                type="button"
                className="power-grid-hint-button"
                disabled={game.hintRevealed}
                onClick={showHint}
              >
                {game.hintRevealed
                  ? 'Hint Opened'
                  : 'Show a Hint'}
              </button>

              {game.hintRevealed && (
                <p>{hintExplanations[game.mode]}</p>
              )}
            </div>
          )}

          {/* HIGHLIGHT ASSISTANCE */}
          {game.assistanceEnabled &&
            game.highlightRevealed &&
            !game.complete && (
              <div className="power-grid-hint-card">
                <strong>&#x1F4A1; Highlight Assistance</strong>

                <p>
                  The next correct node is glowing in the
                  selection controls.
                </p>
              </div>
            )}

          {game.assistanceEnabled &&
            game.highlightAssistUnlocked &&
            !game.highlightRevealed &&
            !game.complete && (
              <div className="power-grid-hint-card">
                <strong>
                  &#x1F4A1; Highlight Assistance Unlocked
                </strong>

                <p>
                  After three incorrect selections on your
                  current node, the next answer will be
                  highlighted automatically.
                </p>
              </div>
            )}

          {/* ACTIVITY LOG */}
          <div className="power-grid-log-card">
            <div className="power-grid-aside-heading small">
              <span>&#x2637;</span>
              <h3>Activity Log</h3>
            </div>

            {game.activated.length === 0 ? (
              <p className="power-grid-empty">
                No feeder stations inspected yet.
              </p>
            ) : (
              <ol className="power-grid-activity-list">
                {game.activated.map((id, index) => (
                  <li key={`${id}-${index}`}>
                    <span className="power-grid-log-number">
                      {index + 1}
                    </span>

                    <span>Inspected station {id}</span>

                    <span className="power-grid-log-check">
                      &#x2713;
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* COMPLETED TRAVERSAL SUMMARY */}
          {game.complete && (
            <div className="power-grid-hint-card">
              <strong>Completed Traversal</strong>

              <p>
                {game.activated.map((id, index) => (
                  <span key={id}>
                    {index > 0 && <> &#x2192; </>}
                    {id}
                  </span>
                ))}
              </p>

              <p>
                {game.mistakes}{' '}
                {game.mistakes === 1
                  ? 'mistake'
                  : 'mistakes'}
              </p>
            </div>
          )}
        </PowerGridSidebar>
      </div>

      <PowerGridDialog
        dialogRef={dialogRef}
        pendingAssistance={pendingAssistance}
        onClose={closeAssistanceDialog}
        onConfirm={confirmAssistanceChange}
        onDialogClose={handleDialogClose}
      />

      {/* POWER GRID STYLES */}

    </main>
  );
}
