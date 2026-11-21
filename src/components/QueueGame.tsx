
import { useState } from 'react';
import { dequeue, enqueue, initialQueueState, peek } from '../games/queue/queue';
import QueueScene from './scenes/QueueScene';

export default function QueueGame() {
  const [queue, setQueue] = useState(() => initialQueueState());
  const [message, setMessage] = useState(
    'Ready when you are. Add a jeepney to the rear to begin.',
  );
  const [accepted, setAccepted] = useState(true);

  const front = queue.items[0];
  const rear = queue.items.at(-1);
  const complete =
    queue.items.length === 0 && queue.nextId > queue.capacity;

  function run(action: typeof enqueue) {
    const result = action(queue);
    setQueue(result.state);
    setMessage(result.message);
    setAccepted(result.accepted);
  }

  function reset() {
    setQueue(initialQueueState());
    setMessage('Queue reset. Add a jeepney to the rear to begin.');
    setAccepted(true);
  }

  return (
    <main className="game-shell">
      <header className="game-topbar">
        <a className="brand" href="/" aria-label="AlgoRealm home">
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
          <span className="eyebrow">CASE 01 · QUEUE</span>
          <strong>Express Drive-Thru</strong>
        </div>
        <a className="back-link" href="/">
          ← Arcade hub
        </a>
      </header>

      <div className="game-layout">
        <section className="play-panel" aria-label="Queue simulation">
          <div className="play-panel-heading">
            <div>
              <p className="eyebrow">FIFO · FIRST IN, FIRST OUT</p>
              <h1>Serve every jeepney in arrival order</h1>
            </div>
            <span className="capacity">
              {queue.items.length} / {queue.capacity} in lane
            </span>
          </div>

          <div className="scene-wrap">
            <span className="scene-marker marker-front">FRONT</span>
            <span className="scene-marker marker-rear">REAR</span>
            <QueueScene items={queue.items} />
            <span className="scene-caption">
              ← Jeepneys leave first from this side
            </span>
          </div>

          <div
            id="queue-actions"
            className="control-row"
            aria-label="Queue actions"
          >
            <button
              className="action-button primary"
              onClick={() => run(enqueue)}
              disabled={queue.items.length >= queue.capacity}
            >
              ＋ Enqueue jeepney
            </button>
            <button
              className="action-button"
              onClick={() => run(peek)}
              disabled={queue.items.length === 0}
            >
              ◉ Peek front
            </button>
            <button
              className="action-button"
              onClick={() => run(dequeue)}
              disabled={queue.items.length === 0}
            >
              ✓ Serve front
            </button>
            <button
              className="action-button reset-button"
              onClick={reset}
            >
              Reset
            </button>
          </div>

          {complete && (
            <p className="completion-banner">
              Queue cleared! You served every jeepney in order.
            </p>
          )}
        </section>

        <aside
          className="inspector-panel"
          aria-label="Queue rule inspector"
        >
          <div className="inspector-heading">
            <span aria-hidden="true">◎</span>
            <h2>Live inspector</h2>
          </div>

          <div className="rule-card">
            <strong>FIFO</strong>
            <p>
              The first jeepney to join is the first jeepney served.
            </p>
          </div>

          <dl className="endpoints">
            <div>
              <dt>Front</dt>
              <dd>
                {front === undefined
                  ? '— Empty —'
                  : `Jeepney ${String(front).padStart(2, '0')}`}
              </dd>
            </div>
            <div>
              <dt>Rear</dt>
              <dd>
                {rear === undefined
                  ? '— Empty —'
                  : `Jeepney ${String(rear).padStart(2, '0')}`}
              </dd>
            </div>
          </dl>

          <p
            className={`game-feedback ${accepted ? '' : 'feedback-error'}`}
            role="status"
            aria-live="polite"
          >
            {message}
          </p>

          <div className="lesson-note">
            <strong>Think about it</strong>
            <p>
              Can you serve a jeepney from the middle of the line?
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
