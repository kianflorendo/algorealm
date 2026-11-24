import { useState } from 'react';
import { insert, inorder, remove, search } from '../games/bst/bst';
import type { BstNode, BstResult } from '../games/bst/bst';

type Kind = 'insert' | 'search' | 'delete';
type Task = { kind: Kind; value: number; text: string; hint: string };
type Snapshot = { root: BstNode | null; taskIndex: number; moves: number };

const START_VALUES = [50, 30, 70, 20, 40, 60, 80];
const startTree = (): BstNode | null =>
  START_VALUES.reduce<BstNode | null>((tree, v) => insert(tree, v).root, null);

const TASKS: Task[] = [
  { kind: 'insert', value: 45, text: 'Insert 45', hint: 'Start at the root. Go left when the number is smaller and right when it is larger, until you reach an empty spot.' },
  { kind: 'search', value: 60, text: 'Search for 60', hint: 'Compare 60 with the root, then follow one branch at a time. Watch which side gets ruled out.' },
  { kind: 'search', value: 55, text: 'Search for 55 (it is not in the tree)', hint: 'Keep comparing until you reach an empty spot. That is how a search proves a number is missing.' },
  { kind: 'delete', value: 20, text: 'Delete 20 (a leaf with no children)', hint: 'A leaf can simply be removed.' },
  { kind: 'delete', value: 40, text: 'Delete 40 (it now has one child)', hint: 'A node with one child is replaced by that child.' },
  { kind: 'delete', value: 50, text: 'Delete 50 (the root, with two children)', hint: 'With two children, the node is replaced by its in-order successor: the smallest value in its right subtree.' },
];

function TreeNode({ node, side, path }: { node: BstNode | null; side: string; path: number[] }) {
  if (node === null) return null;
  const visited = path.includes(node.value);
  return (
    <li>
      <span className={`bst-node ${visited ? 'bst-node-visited' : ''}`}>
        <em>{side}</em> {node.value}
      </span>
      {(node.left || node.right) && (
        <ul>
          <TreeNode node={node.left} side="left" path={path} />
          <TreeNode node={node.right} side="right" path={path} />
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

  const value = input.trim() === '' ? NaN : Number(input);
  const valid = Number.isInteger(value) && value >= 1 && value <= 99;
  const complete = taskIndex >= TASKS.length;
  const phase = !started ? 'briefing' : complete ? 'complete' : 'playing';
  const task = TASKS[taskIndex];

  const inputBlocked = valid ? null : 'Insert, Search and Delete are unavailable: enter a whole number from 1 to 99.';
  const undoBlocked = history.length === 0 ? 'Undo is unavailable: you have not made a move yet.' : null;
  const reasons = [inputBlocked, undoBlocked].filter(Boolean) as string[];

  function run(kind: Kind) {
    if (phase !== 'playing' || !valid) return;
    const fn = kind === 'insert' ? insert : kind === 'delete' ? remove : search;
    const r: BstResult = fn(root, value);
    const counted = r.accepted || kind === 'search';
    const matches = task.kind === kind && task.value === value && counted;
    if (counted) {
      setHistory((h) => [...h, { root, taskIndex, moves }]);
      setMoves((m) => m + 1);
    }
    setRoot(r.root);
    setSteps(r.steps);
    setPath(r.path);
    setMessage(r.message);
    setAccepted(counted);
    setHint('');
    if (matches) setTaskIndex((i) => i + 1);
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
  }

  function resetGame() {
    setRoot(startTree());
    setTaskIndex(0);
    setMoves(0);
    setHistory([]);
    setSteps([]);
    setPath([]);
    setMessage('Level reset. Enter a number, then choose Insert, Search or Delete.');
    setAccepted(true);
    setHint('');
  }

  function startLevel() {
    resetGame();
    setStarted(true);
  }

  const sorted = inorder(root);

  return (
    <main className="game-shell">
      <header className="game-topbar">
        <a className="brand" href="/" aria-label="AlgoRealm home"><img className="brand-logo-mark" src="/algorealm-mark.svg" alt="" width="34" height="34" /><span className="brand-label">Algo<span>Realm</span></span></a>
        <div className="game-title"><span className="eyebrow">CASE 04 · BINARY SEARCH TREE</span><strong>Laser Vault</strong></div>
        <a className="back-link" href="/">← Arcade hub</a>
      </header>
      <div className="game-layout">
        <section className="play-panel" aria-label="Binary search tree simulation">
          <div className="play-panel-heading">
            <div><p className="eyebrow">SMALLER LEFT · LARGER RIGHT</p><h1>Keep the vault tree in order</h1></div>
            <div className="bst-pills">
              <span className="capacity">Tasks: {taskIndex} / {TASKS.length}</span>
              <span className="capacity">Moves: {moves}</span>
            </div>
          </div>

          <div className="bst-tree-panel" role="region" aria-label="Current tree">
            {root === null ? <p className="bst-empty">The tree is empty.</p> : <ul><TreeNode node={root} side="root" path={path} /></ul>}
          </div>
          <p className="bst-note">Tree view as text. Nodes highlighted in coral were compared during the last action.</p>

          {phase === 'briefing' && (
            <div className="bst-briefing">
              <h2>Level briefing</h2>
              <p><strong>Goal:</strong> Finish six tasks on the vault tree: insert a number, search for two numbers, then delete a leaf, a node with one child, and a node with two children.</p>
              <dl>
                <dt>BST rule</dt><dd>For every node, all smaller values are in its left branch and all larger values are in its right branch.</dd>
                <dt>Root</dt><dd>The top node. Every operation starts here.</dd>
                <dt>Insert</dt><dd>Compare, go left or right, and place the value in the first empty spot.</dd>
                <dt>Search</dt><dd>Compare and follow one branch. The other branch is ruled out each time.</dd>
                <dt>Delete</dt><dd>A leaf is removed. A node with one child is replaced by that child. A node with two children is replaced by its in-order successor, the smallest value in its right branch.</dd>
                <dt>Duplicates</dt><dd>Not allowed. A value can appear in the tree only once.</dd>
              </dl>
              <button className="action-button primary" onClick={startLevel}>Start level</button>
            </div>
          )}

          {phase === 'playing' && (
            <>
              <p className="bst-task" role="status"><strong>Task {taskIndex + 1} of {TASKS.length}:</strong> {task.text}</p>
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
              <div id="bst-reasons" className="bst-reasons">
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
    </main>
  );
}