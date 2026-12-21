import { useState } from 'react';
import BSTScene from './scenes/BSTScene';
import type { BSTSceneAction } from './scenes/BSTScene';
import { insert, inorder, remove, search } from '../games/bst/bst';
import type { BstNode, BstResult } from '../games/bst/bst';
import { BST_LEVEL_TASKS, getBstMutationBlock, isBstTaskSatisfied } from '../games/bst/level';
import type { BstTaskKind } from '../games/bst/level';

type Snapshot = { root: BstNode | null; taskIndex: number; moves: number };

const START_VALUES = [50, 30, 70, 20, 40, 60, 80];
const startTree = (): BstNode | null =>
  START_VALUES.reduce<BstNode | null>((tree, v) => insert(tree, v).root, null);

function TreeNode({ node, side, path }: { node: BstNode | null; side: string; path: number[] }) {
  if (node === null) return null;
  const visited = path.includes(node.value);
  return (
    <li>
      <span className={`bst-node ${visited ? 'bst-node-visited' : ''}`}>
        <em>{side}</em> {node.value}
        {visited && <span className="bst-visited-tag">visited</span>}
      </span>
      {(node.left || node.right) && (
        <ul>
          {node.left && <TreeNode key={node.left.value} node={node.left} side="left" path={path} />}
          {node.right && <TreeNode key={node.right.value} node={node.right} side="right" path={path} />}
        </ul>
      )}
    </li>
  );
}

export default function BSTGame() {
  const [root, setRoot] = useState<BstNode | null>(() => startTree());
  const [started, setStarted] = useState(false);
  const [taskIndex, setTaskIndex] = useState(0);
  const [moves, setMoves] = useState(0);
  const [input, setInput] = useState('');
  const [steps, setSteps] = useState<string[]>([]);
  const [path, setPath] = useState<number[]>([]);
  const [message, setMessage] = useState('Enter a number, then choose Insert, Search or Delete.');
  const [accepted, setAccepted] = useState(true);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [hint, setHint] = useState('');
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [sceneAction, setSceneAction] = useState<BSTSceneAction>({ id: 0, kind: 'idle', accepted: true, path: [] });

  const value = input.trim() === '' ? NaN : Number(input);
  const valid = Number.isInteger(value) && value >= 1 && value <= 99;
  const complete = taskIndex >= BST_LEVEL_TASKS.length;
  const phase = !started ? 'briefing' : complete ? 'complete' : 'playing';
  const task = BST_LEVEL_TASKS[taskIndex];

  const inputBlocked = valid ? null : 'Insert, Search and Delete are unavailable: enter a whole number from 1 to 99.';
  const undoBlocked = history.length === 0 ? 'Undo is unavailable: you have not made a move yet.' : null;
  const reasons = [inputBlocked, undoBlocked].filter(Boolean) as string[];

  function run(kind: BstTaskKind) {
    if (phase !== 'playing' || !valid || !task) return;

    const protectedReason = getBstMutationBlock(root, taskIndex, kind, value);
    if (protectedReason) {
      setMessage(protectedReason);
      setAccepted(false);
      setHint('');
      setSceneAction((action) => ({ id: action.id + 1, kind: 'rejected', value, accepted: false, path: [] }));
      return;
    }

    const fn = kind === 'insert' ? insert : kind === 'delete' ? remove : search;
    const r: BstResult = fn(root, value);
    const expectsMissingSearch = task.kind === 'search' && task.value === 55;
    const taskSatisfied = isBstTaskSatisfied(root, taskIndex, kind, value, r.accepted);
    const counted = r.accepted || taskSatisfied;

    if (counted) {
      setHistory((h) => [...h, { root, taskIndex, moves }]);
      setMoves((m) => m + 1);
    }
    setRoot(r.root);
    setSteps(r.steps);
    setPath(r.path);
    setMessage(
      taskSatisfied && expectsMissingSearch
        ? `${r.message} Reaching an empty spot proves 55 is missing.`
        : r.message,
    );
    setAccepted(counted);
    setHint('');
    setSceneAction((action) => ({
      id: action.id + 1,
      kind,
      value,
      accepted: r.accepted,
      path: r.path,
      terminal: r.terminal,
      deletionCase: r.deletionCase,
      successorPath: r.successorPath,
      successorValue: r.successorValue,
    }));
    if (taskSatisfied) setTaskIndex((i) => i + 1);
  }

  function undo() {
    const last = history.at(-1);
    if (!last) return;
    setRoot(last.root);
    setTaskIndex(last.taskIndex);
    setMoves(last.moves);
    setHistory((h) => h.slice(0, -1));
    setSteps([]);
    setPath([]);
    setMessage('Undid your last move.');
    setAccepted(true);
    setHint('');
    setSceneAction((action) => ({ id: action.id + 1, kind: 'restore', accepted: true, path: [] }));
  }

  function resetGame() {
    setRoot(startTree());
    setTaskIndex(0);
    setMoves(0);
    setInput('');
    setHistory([]);
    setSteps([]);
    setPath([]);
    setMessage('Level reset. Enter a number, then choose Insert, Search or Delete.');
    setAccepted(true);
    setHint('');
    setSceneAction((action) => ({ id: action.id + 1, kind: 'restore', accepted: true, path: [] }));
  }

  function startLevel() {
    resetGame();
    setStarted(true);
  }

  const sorted = inorder(root);

  return (
    <main id="main-content" className="game-shell immersive-game bst-game" data-phase={phase}>
      <header className="game-topbar" inert={phase === 'briefing'}>
        <a className="brand" href="/" aria-label="AlgoRealm home"><img className="brand-logo-mark" src="/algorealm-mark.svg" alt="" width="34" height="34" /><span className="brand-label">Algo<span>Realm</span></span></a>
        <div className="game-title"><span className="eyebrow">CASE 04 · BINARY SEARCH TREE</span><strong>Laser Vault</strong></div>
        <a className="back-link" href="/games">← All games</a>
      </header>
      <div className="game-layout" inert={phase === 'briefing'}>
        <section className="play-panel" aria-label="Binary search tree simulation">
          <div className="play-panel-heading">
            <div><p className="eyebrow">SMALLER LEFT · LARGER RIGHT</p><h1>Keep the vault tree in order</h1></div>
            <div className="bst-pills">
              <span className="capacity">Tasks: {taskIndex} / {BST_LEVEL_TASKS.length}</span>
              <span className="capacity">Moves: {moves}</span>
            </div>
          </div>

          <BSTScene root={root} action={sceneAction} onWebGLStatusChange={setWebglUnavailable} />
          <div className={webglUnavailable ? 'bst-tree-fallback' : 'bst-tree-accessible'} role="region" aria-label="Current tree as text">
            {root === null ? <p className="bst-empty">The tree is empty.</p> : <ul><TreeNode node={root} side="root" path={path} /></ul>}
          </div>
          <p className="bst-note">
            {path.length ? `Compared nodes: ${path.join(' → ')}. ` : ''}
            Cyan conduits show the route; coral marks the current comparison. The live inspector lists each step.
          </p>

          {phase === 'playing' && (
            <>
              <div className="bst-action-dock">
              <div className="bst-input-row">
                <label htmlFor="bst-value">Number (1 to 99)</label>
                <input id="bst-value" className="bst-input" type="number" inputMode="numeric" min={1} max={99} value={input} onChange={(e) => setInput(e.target.value)} aria-describedby="bst-reasons" />
              </div>
              <div className="control-row" aria-label="Tree actions">
                <button className="action-button primary" onClick={() => run('insert')} disabled={inputBlocked !== null} aria-describedby="bst-reasons">＋ Insert</button>
                <button className="action-button" onClick={() => run('search')} disabled={inputBlocked !== null} aria-describedby="bst-reasons">◉ Search</button>
                <button className="action-button" onClick={() => run('delete')} disabled={inputBlocked !== null} aria-describedby="bst-reasons">✕ Delete</button>
                <button className="action-button" onClick={undo} disabled={undoBlocked !== null} aria-describedby="bst-reasons">↶ Undo</button>
                <button className="action-button" onClick={() => setHint(task.hint)}>? Hint</button>
                <button className="action-button reset-button" onClick={resetGame}>Reset</button>
              </div>
              </div>
              <div id="bst-reasons" className="bst-reasons" aria-live="polite">
                {reasons.map((r) => <p key={r}>{r}</p>)}
              </div>
              {hint && <p className="bst-hint" role="status">💡 {hint}</p>}
            </>
          )}

          {phase === 'complete' && (
            <div className="bst-complete" role="status">
              <p><strong>Level complete!</strong> You inserted, searched, and deleted a leaf, a one-child node and a two-child node in {moves} moves, and the tree stayed in order the whole time.</p>
              <button className="action-button primary" onClick={startLevel}>Play again</button>
            </div>
          )}
        </section>

        <aside className="inspector-panel" aria-label="Tree rule inspector">
          <div className="inspector-heading"><span aria-hidden="true">◎</span><h2>Live inspector</h2></div>
          {phase === 'playing' && (
            <p className="bst-task" role="status">
              <strong>Task {taskIndex + 1} of {BST_LEVEL_TASKS.length}:</strong> {task.text}
            </p>
          )}
          <div className="rule-card"><strong>BST RULE</strong><p>Smaller values go left. Larger values go right. No duplicates.</p></div>
          <div className="lesson-note">
            <strong>In-order (left, root, right)</strong>
            <p className="bst-inorder">{sorted.length ? sorted.join(', ') : '— empty —'}</p>
          </div>
          <div className="lesson-note">
            <strong>Comparisons</strong>
            {steps.length ? <ol className="bst-steps">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol> : <p>Run an action to see each comparison.</p>}
          </div>
          <p className={`game-feedback ${accepted ? '' : 'feedback-error'}`} role="status" aria-live="polite">{message}</p>
        </aside>
      </div>
      {phase === 'briefing' && (
        <div className="immersive-briefing-overlay">
          <section
            className="bst-briefing immersive-briefing-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bst-briefing-title"
            aria-describedby="bst-briefing-goal"
          >
            <p className="eyebrow">CASE 04 · BINARY SEARCH TREE</p>
            <h2 id="bst-briefing-title">Level briefing</h2>
            <p id="bst-briefing-goal"><strong>Goal:</strong> Finish six tasks on the vault tree: insert a number, search for two numbers, then delete a leaf, a node with one child, and a node with two children.</p>
            <dl>
              <dt>BST rule</dt><dd>For every node, all smaller values are in its left branch and all larger values are in its right branch.</dd>
              <dt>Root</dt><dd>The top node. Every operation starts here.</dd>
              <dt>Insert</dt><dd>Compare, go left or right, and place the value in the first empty spot.</dd>
              <dt>Search</dt><dd>Compare and follow one branch. The other branch is ruled out each time.</dd>
              <dt>Delete</dt><dd>A leaf is removed. A node with one child is replaced by that child. A node with two children is replaced by its in-order successor, the smallest value in its right branch.</dd>
              <dt>Duplicates</dt><dd>Not allowed. A value can appear in the tree only once.</dd>
            </dl>
            <button className="action-button primary" autoFocus onClick={startLevel}>Start level</button>
          </section>
        </div>
      )}
    </main>
  );
}
