import { useState } from 'react';
import { dequeue, enqueue, initialQueueState, peek } from '../games/queue/queue';
import type { QueueState } from '../games/queue/queue';
import QueueScene from './QueueScene';

const TOTAL_VANS = 8;
const van = (n: number) => `Van ${String(n).padStart(2, '0')}`;

type Snapshot = { queue: QueueState; moves: number };

export default function QueueGame() {
  const [queue, setQueue] = useState(() => initialQueueState());
  const [started, setStarted] = useState(false);
  const [message, setMessage] = useState('Ready when you are. Add a van to the rear to begin.');
  const [accepted, setAccepted] = useState(true);
  const [moves, setMoves] = useState(0);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [hint, setHint] = useState('');

  const front = queue.items[0];
  const rear = queue.items.at(-1);
  const arrived = queue.nextId - 1;
  const served = arrived - queue.items.length;
  const complete = served >= TOTAL_VANS;
  const phase = !started ? 'briefing' : complete ? 'complete' : 'playing';

  const enqueueBlocked =
    arrived >= TOTAL_VANS
      ? `Enqueue is unavailable: all ${TOTAL_VANS} vans have already arrived. Serve the rest.`
      : queue.items.length >= queue.capacity
        ? `Enqueue is unavailable: the lane is full (${queue.capacity}/${queue.capacity}). Serve the front van first.`
        : null;
  const emptyBlocked =
    queue.items.length === 0
      ? 'Peek and Serve are unavailable: the lane is empty. Enqueue a van first.'
      : null;
  const undoBlocked = history.length === 0 ? 'Undo is unavailable: you have not made a move yet.' : null;
  const reasons = [enqueueBlocked, emptyBlocked, undoBlocked].filter(Boolean) as string[];

  function run(action: typeof enqueue) {
    if (phase !== 'playing') return;
    const result = action(queue);
    if (result.accepted && result.state !== queue) {
      setHistory((h) => [...h, { queue, moves }]);
      setMoves((m) => m + 1);
    }
    setQueue(result.state);
    setMessage(result.message);
    setAccepted(result.accepted);
    setHint('');
  }

  function undo() {
    const last = history.at(-1);
    if (!last) return;
    setQueue(last.queue);
    setMoves(last.moves);
    setHistory((h) => h.slice(0, -1));
    setMessage('Undid your last move.');
    setAccepted(true);
    setHint('');
  }

  function showHint() {
    if (arrived >= TOTAL_VANS) {
      setHint('Every van has arrived. Keep serving the front van until the lane is empty.');
    } else if (queue.items.length === 0) {
      setHint('The lane is empty. Enqueue a van: new vans always join the rear.');
    } else if (queue.items.length >= queue.capacity) {
      setHint(`The lane is full. Serve ${van(front!)} at the front to make room.`);
    } else {
      setHint(`Vans leave from the front. Serve ${van(front!)}, or enqueue the next van at the rear.`);
    }
  }

  function resetGame() {
    setQueue(initialQueueState());
    setMessage('Queue reset. Add a van to the rear to begin.');
    setAccepted(true);
    setMoves(0);
    setHistory([]);
    setHint('');
  }

  function startLevel() {
    resetGame();
    setStarted(true);
  }

  return (
    <main className="game-shell">
      <header className="game-topbar">
        <a className="brand" href="/" aria-label="AlgoRealm home"><img className="brand-logo-mark" src="/algorealm-mark.svg" alt="" width="34" height="34" /><span className="brand-label">Algo<span>Realm</span></span></a>
        <div className="game-title"><span className="eyebrow">CASE 01 · QUEUE</span><strong>Express Drive-Thru</strong></div>
        <a className="back-link" href="/">← Arcade hub</a>
      </header>
      <div className="game-layout">
        <section className="play-panel" aria-label="Queue simulation">
          <div className="play-panel-heading">
            <div><p className="eyebrow">FIFO · FIRST IN, FIRST OUT</p><h1>Serve every van in arrival order</h1></div>
            <div>
              <span className="capacity">{queue.items.length} / {queue.capacity} in lane</span>
              <span className="capacity">Served: {served} / {TOTAL_VANS}</span>
              <span className="capacity">Moves: {moves}</span>
            </div>
          </div>
          <div className="scene-wrap">
            <span className="scene-marker marker-front">FRONT</span>
            <span className="scene-marker marker-rear">REAR</span>
            <QueueScene items={queue.items} />
            <span className="scene-caption">← Vans leave first from this side</span>
          </div>

          {phase === 'briefing' && (
            <div className="briefing-card">
              <h2>Level briefing</h2>
              <p><strong>Goal:</strong> {TOTAL_VANS} vans will arrive at the drive-thru, but the lane only holds {queue.capacity}. Serve every van, always in the order they arrived.</p>
              <dl>
                <dt>FIFO</dt><dd>First In, First Out: the first van to join is the first van served.</dd>
                <dt>Front</dt><dd>The end of the lane where vans are served and leave.</dd>
                <dt>Rear</dt><dd>The end of the lane where new vans join.</dd>
                <dt>Enqueue</dt><dd>Add a van to the rear.</dd>
                <dt>Peek</dt><dd>Look at the front van without removing it.</dd>
                <dt>Dequeue</dt><dd>Remove (serve) the van at the front.</dd>
              </dl>
              <button className="action-button primary" onClick={startLevel}>Start level</button>
            </div>
          )}

          {phase === 'playing' && (
            <>
              <div id="queue-actions" className="control-row" aria-label="Queue actions">
                <button className="action-button primary" onClick={() => run(enqueue)} disabled={enqueueBlocked !== null} aria-describedby="action-reasons">＋ Enqueue van</button>
                <button className="action-button" onClick={() => run(peek)} disabled={emptyBlocked !== null} aria-describedby="action-reasons">◉ Peek front</button>
                <button className="action-button" onClick={() => run(dequeue)} disabled={emptyBlocked !== null} aria-describedby="action-reasons">✓ Serve front</button>
                <button className="action-button" onClick={undo} disabled={undoBlocked !== null} aria-describedby="action-reasons">↶ Undo</button>
                <button className="action-button" onClick={showHint}>? Hint</button>
                <button className="action-button reset-button" onClick={resetGame}>Reset</button>
              </div>
              <div id="action-reasons" className="action-reasons">
                {reasons.map((r) => <p key={r}>{r}</p>)}
              </div>
              {hint && <p className="hint-box" role="status">💡 {hint}</p>}
            </>
          )}

          {phase === 'complete' && (
            <div className="completion-banner" role="status">
              <p><strong>Level complete!</strong> You served all {TOTAL_VANS} vans in the order they arrived (FIFO) in {moves} moves. The fewest possible is {TOTAL_VANS * 2}.</p>
              <button className="action-button primary" onClick={startLevel}>Play again</button>
            </div>
          )}
        </section>
        <aside className="inspector-panel" aria-label="Queue rule inspector">
          <div className="inspector-heading"><span aria-hidden="true">◎</span><h2>Live inspector</h2></div>
          <div className="rule-card"><strong>FIFO</strong><p>The first van to join is the first van served.</p></div>
          <dl className="endpoints">
            <div><dt>Front</dt><dd>{front === undefined ? '— Empty —' : van(front)}</dd></div>
            <div><dt>Rear</dt><dd>{rear === undefined ? '— Empty —' : van(rear)}</dd></div>
          </dl>
          <p className={`game-feedback ${accepted ? '' : 'feedback-error'}`} role="status" aria-live="polite">{message}</p>
          <div className="lesson-note"><strong>Think about it</strong><p>Can you serve a van from the middle of the line?</p></div>
        </aside>
      </div>
    </main>
  );
}