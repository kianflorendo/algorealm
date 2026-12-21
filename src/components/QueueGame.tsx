import { useEffect, useRef, useState } from 'react';
import { dequeue, enqueue, initialQueueState, peek } from '../games/queue/queue';
import type { QueueState } from '../games/queue/queue';
import { queueAudio } from '../games/queue/queue-audio';
import QueueScene from './scenes/QueueScene';

const LANE_CAPACITY = 10;
const TOTAL_JEEPNEYS = 10;
const jeepney = (n: number) => `Jeepney ${String(n).padStart(2, '0')}`;

type Snapshot = { queue: QueueState; moves: number };

export default function QueueGame() {
  const [queue, setQueue] = useState(() => initialQueueState(LANE_CAPACITY));
  const [started, setStarted] = useState(false);
  const [message, setMessage] = useState(
    'Ready when you are. Add a jeepney to the rear to begin.',
  );
  const [accepted, setAccepted] = useState(true);
  const [moves, setMoves] = useState(0);
  const [history, setHistory] = useState<Snapshot[]>([]);
  const [hint, setHint] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(() => queueAudio.isEnabled());
  const startButtonRef = useRef<HTMLButtonElement>(null);
  const enqueueButtonRef = useRef<HTMLButtonElement>(null);

  const front = queue.items[0];
  const rear = queue.items.at(-1);
  const arrived = queue.nextId - 1;
  const served = arrived - queue.items.length;
  const complete = served >= TOTAL_JEEPNEYS;
  const phase = !started ? 'briefing' : complete ? 'complete' : 'playing';

  useEffect(() => {
    if (phase === 'briefing') startButtonRef.current?.focus();
    if (phase === 'playing') enqueueButtonRef.current?.focus();
  }, [phase]);

  useEffect(() => {
    if (phase !== 'briefing') return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [phase]);

  const enqueueBlocked =
    arrived >= TOTAL_JEEPNEYS
      ? `Enqueue is unavailable: all ${TOTAL_JEEPNEYS} jeepneys have arrived. Serve the rest.`
      : queue.items.length >= queue.capacity
        ? `Enqueue is unavailable: the lane is full (${queue.capacity}/${queue.capacity}). Serve the front jeepney first.`
        : null;
  const emptyBlocked =
    queue.items.length === 0
      ? 'Peek and Serve are unavailable: the lane is empty. Enqueue a jeepney first.'
      : null;
  const undoBlocked =
    history.length === 0 ? 'Undo is unavailable: you have not made a move yet.' : null;
  const reasons = [enqueueBlocked, emptyBlocked, undoBlocked].filter(
    (reason): reason is string => reason !== null,
  );

  function run(action: typeof enqueue) {
    if (phase !== 'playing') return;
    const result = action(queue);
    if (result.accepted && result.state !== queue) {
      queueAudio.unlockFromGesture();
      setHistory((previous) => [...previous, { queue, moves }]);
      setMoves((previous) => previous + 1);
    }
    setQueue(result.state);
    setMessage(result.message);
    setAccepted(result.accepted);
    setHint('');
  }

  function toggleSound() {
    const nextEnabled = !soundEnabled;
    setSoundEnabled(nextEnabled);
    queueAudio.setEnabled(nextEnabled);
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    queueAudio.unlockFromGesture();
    setQueue(previous.queue);
    setMoves(previous.moves);
    setHistory((items) => items.slice(0, -1));
    setMessage('Undid your last move.');
    setAccepted(true);
    setHint('');
  }

  function showHint() {
    if (arrived >= TOTAL_JEEPNEYS) {
      setHint('Every jeepney has arrived. Keep serving the front until the lane is empty.');
    } else if (queue.items.length === 0) {
      setHint('The lane is empty. Enqueue a jeepney: new arrivals always join the rear.');
    } else if (queue.items.length >= queue.capacity) {
      setHint(`The lane is full. Serve ${jeepney(front!)} at the front to make room.`);
    } else {
      setHint(`Jeepneys leave from the front. Serve ${jeepney(front!)}, or enqueue the next arrival at the rear.`);
    }
  }

  function resetGame() {
    if (queue.items.length > 0) queueAudio.unlockFromGesture();
    setQueue(initialQueueState(LANE_CAPACITY));
    setMessage('Queue reset. Add a jeepney to the rear to begin.');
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
    <main id="main-content" className="game-shell queue-game" data-phase={phase}>
      <header className="game-topbar" inert={phase === 'briefing'}>
        <a className="brand" href="/" aria-label="AlgoRealm home">
          <img className="brand-logo-mark" src="/algorealm-mark.svg" alt="" width="34" height="34" />
          <span className="brand-label">Algo<span>Realm</span></span>
        </a>
        <div className="game-title">
          <span className="eyebrow">CASE 01 · QUEUE</span>
          <strong>Express Drive-Thru</strong>
        </div>
        <a className="back-link" href="/games">← All games</a>
      </header>

      <div className="game-layout" inert={phase === 'briefing'}>
        <section className="play-panel" aria-label="Queue simulation">
          <div className="play-panel-heading">
            <div>
              <p className="eyebrow">FIFO · FIRST IN, FIRST OUT</p>
              <h1>Serve every jeepney in arrival order</h1>
            </div>
            <div className="queue-progress" aria-label="Level progress">
              <span className="capacity">{queue.items.length} / {queue.capacity} in lane</span>
              <span className="capacity">Served: {served} / {TOTAL_JEEPNEYS}</span>
              <span className="capacity">Moves: {moves}</span>
            </div>
          </div>

          <div className="scene-wrap">
            <span className="scene-marker marker-front">FRONT</span>
            <span className="scene-marker marker-rear">REAR</span>
            <QueueScene items={queue.items} />
            <span className="scene-caption">← Jeepneys leave first from this side</span>
          </div>

          {phase === 'playing' && (
            <>
              <div id="queue-actions" className="control-row" aria-label="Queue actions">
                <button ref={enqueueButtonRef} className="action-button primary" onClick={() => run(enqueue)} disabled={enqueueBlocked !== null} aria-describedby="action-reasons">＋ Enqueue jeepney</button>
                <button className="action-button" onClick={() => run(peek)} disabled={emptyBlocked !== null} aria-describedby="action-reasons">◉ Peek front</button>
                <button className="action-button" onClick={() => run(dequeue)} disabled={emptyBlocked !== null} aria-describedby="action-reasons">✓ Serve front</button>
                <button className="action-button" onClick={undo} disabled={undoBlocked !== null} aria-describedby="action-reasons">↶ Undo</button>
                <button className="action-button" onClick={showHint}>? Hint</button>
                <button
                  className="action-button sound-toggle"
                  onClick={toggleSound}
                  aria-pressed={soundEnabled}
                  aria-label={soundEnabled ? 'Mute jeepney sounds' : 'Enable jeepney sounds'}
                  type="button"
                >
                  {soundEnabled ? 'Sound: On' : 'Sound: Off'}
                </button>
                <button className="action-button reset-button" onClick={resetGame}>Reset</button>
              </div>
              <div id="action-reasons" className="action-reasons" aria-live="polite">
                {reasons.map((reason) => <p key={reason}>{reason}</p>)}
              </div>
              {hint && <p className="hint-box" role="status">💡 {hint}</p>}
            </>
          )}

          {phase === 'complete' && (
            <div className="completion-banner" role="status">
              <p><strong>Level complete!</strong> You served all {TOTAL_JEEPNEYS} jeepneys in arrival order (FIFO) in {moves} moves. The fewest possible is {TOTAL_JEEPNEYS * 2}.</p>
              <button className="action-button primary" onClick={startLevel}>Play again</button>
            </div>
          )}
        </section>

        <aside className="inspector-panel" aria-label="Queue rule inspector">
          <div className="inspector-heading">
            <span aria-hidden="true">◎</span>
            <h2>Live inspector</h2>
          </div>
          <div className="rule-card">
            <strong>FIFO</strong>
            <p>The first jeepney to join is the first jeepney served.</p>
          </div>
          <dl className="endpoints">
            <div><dt>Front</dt><dd>{front === undefined ? '— Empty —' : jeepney(front)}</dd></div>
            <div><dt>Rear</dt><dd>{rear === undefined ? '— Empty —' : jeepney(rear)}</dd></div>
          </dl>
          <p className={`game-feedback ${accepted ? '' : 'feedback-error'}`} role="status" aria-live="polite">{message}</p>
          <div className="lesson-note">
            <strong>Think about it</strong>
            <p>Can you serve a jeepney from the middle of the line?</p>
          </div>
        </aside>
      </div>
      {phase === 'briefing' && (
        <div className="queue-briefing-overlay">
          <section
            className="briefing-card queue-briefing-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="queue-briefing-title"
            aria-describedby="queue-briefing-goal"
            onKeyDown={(event) => {
              if (event.key === 'Tab') {
                event.preventDefault();
                startButtonRef.current?.focus();
              }
            }}
          >
            <p className="eyebrow">CASE 01 · QUEUE</p>
            <h2 id="queue-briefing-title">Level briefing</h2>
            <p id="queue-briefing-goal"><strong>Goal:</strong> Serve all {TOTAL_JEEPNEYS} arriving jeepneys in the order they joined the queue.</p>
            <dl>
              <dt>FIFO</dt><dd>First In, First Out: the first jeepney to join is the first one served.</dd>
              <dt>Front</dt><dd>The end of the lane where the next jeepney is served.</dd>
              <dt>Rear</dt><dd>The end of the lane where new jeepneys join.</dd>
              <dt>Enqueue</dt><dd>Add the next arrival to the rear.</dd>
              <dt>Peek</dt><dd>Inspect the front jeepney without removing it.</dd>
              <dt>Dequeue</dt><dd>Serve and remove the jeepney at the front.</dd>
            </dl>
            <button ref={startButtonRef} className="action-button primary" onClick={startLevel}>Start level</button>
          </section>
        </div>
      )}
    </main>
  );
}
