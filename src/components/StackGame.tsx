import { useRef, useState } from 'react';
import { initialStackState, push, pop, peek, explainAccessAttempt } from '../games/stack/stack';
import type { StackState } from '../games/stack/stack';
import { LEVEL_1 } from '../games/stack/level';
import StackScene, { type StackSceneAction } from './StackScene';

const crateLabel = (n: number) => `Crate ${String(n).padStart(2, '0')}`;

type HistoryEntry = {
  stack: StackState;
  staging: number[];
  moves: number;
  retrievedTarget: boolean;
};

export default function StackGame() {
  const sceneActionSequence = useRef(0);
  const [stack, setStack] = useState<StackState>(() =>
    initialStackState(LEVEL_1.capacity, LEVEL_1.initialSilo)
  );
  const [staging, setStaging] = useState<number[]>(LEVEL_1.stagingCrates);
  const [retrievedTarget, setRetrievedTarget] = useState(false);
  const [started, setStarted] = useState(false);
  const [message, setMessage] = useState(
    'Crane ready. Target Crate 10 is at the bottom of the silo. Pop crates off the top to reach it!'
  );
  const [accepted, setAccepted] = useState(true);
  const [moves, setMoves] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [hint, setHint] = useState('');
  const [selectedInspectTarget, setSelectedInspectTarget] = useState<number | null>(null);
  const [sceneAction, setSceneAction] = useState<StackSceneAction>({ id: 0, kind: 'settle' });

  const topItem = stack.items.length > 0 ? stack.items[stack.items.length - 1] : undefined;
  const bottomItem = stack.items.length > 0 ? stack.items[0] : undefined;
  const isFull = stack.items.length >= stack.capacity;
  const isEmpty = stack.items.length === 0;

  const phase = !started ? 'briefing' : retrievedTarget ? 'complete' : 'playing';

  // Push blocked conditions
  const pushBlockedReason = isFull
    ? `Push is blocked: Silo overflow! The silo is at maximum capacity (${stack.capacity}/${stack.capacity}). Pop a crate first.`
    : staging.length === 0
      ? 'Push is blocked: No crates available in the offload/supply dock to push.'
      : null;

  // Pop blocked conditions
  const popBlockedReason = isEmpty
    ? 'Pop is blocked: Silo underflow! The silo is empty. Push a crate into the silo first.'
    : null;

  const peekBlockedReason = isEmpty
    ? 'Peek is blocked: The silo is empty. There is no top crate to inspect.'
    : null;

  const undoBlockedReason = history.length === 0 ? 'Undo is unavailable: No moves made yet.' : null;

  const reasons = [pushBlockedReason, popBlockedReason, peekBlockedReason, undoBlockedReason].filter(Boolean) as string[];

  function signalSceneAction(kind: StackSceneAction['kind'], crateId?: number, delivered = false) {
    setSceneAction({ id: ++sceneActionSequence.current, kind, crateId, delivered });
  }

  function recordHistory() {
    setHistory((prev) => [
      ...prev,
      {
        stack: { ...stack, items: [...stack.items] },
        staging: [...staging],
        moves,
        retrievedTarget,
      },
    ]);
  }

  // Action: Push the first crate from the staging dock onto the top of the stack
  function handlePush() {
    if (phase !== 'playing') return;
    if (staging.length === 0) {
      setMessage('Supply dock is empty! No crates to push onto the stack.');
      setAccepted(false);
      return;
    }
    if (isFull) {
      const res = push(stack, staging[staging.length - 1]);
      setMessage(res.message);
      setAccepted(false);
      return;
    }

    recordHistory();
    const crateToPush = staging[staging.length - 1];
    const newStaging = staging.slice(0, -1);
    const result = push(stack, crateToPush);

    setStack(result.state);
    setStaging(newStaging);
    setMessage(result.message);
    setAccepted(result.accepted);
    setMoves((m) => m + 1);
    setHint('');
    signalSceneAction('push', crateToPush);
  }

  // Action: Pop the top crate off the silo and move it to the staging dock
  function handlePop() {
    if (phase !== 'playing') return;
    if (isEmpty) {
      const res = pop(stack);
      setMessage(res.message);
      setAccepted(false);
      return;
    }

    recordHistory();
    const result = pop(stack);
    setStack(result.state);
    setMessage(result.message);
    setAccepted(result.accepted);
    setMoves((m) => m + 1);
    setHint('');

    if (result.poppedItem !== undefined) {
      const delivered = result.poppedItem === LEVEL_1.targetCrateToRetrieve;
      signalSceneAction('pop', result.poppedItem, delivered);
      if (delivered) {
        setRetrievedTarget(true);
        setMessage(
          `Target Crate ${String(LEVEL_1.targetCrateToRetrieve).padStart(2, '0')} extracted! Mission accomplished.`
        );
      } else {
        // Move popped crate into staging dock
        setStaging((prev) => [...prev, result.poppedItem!]);
      }
    }
  }

  // Action: Peek top item
  function handlePeek() {
    if (phase !== 'playing') return;
    const result = peek(stack);
    setMessage(result.message);
    setAccepted(result.accepted);
    setHint('');
  }

  // Action: Undo
  function handleUndo() {
    const last = history.at(-1);
    if (!last) return;
    setStack(last.stack);
    setStaging(last.staging);
    setMoves(last.moves);
    setRetrievedTarget(last.retrievedTarget);
    setHistory((h) => h.slice(0, -1));
    signalSceneAction('settle');
    setMessage('Undid last crane operation.');
    setAccepted(true);
    setHint('');
  }

  // Action: Hint
  function showHint() {
    if (topItem === LEVEL_1.targetCrateToRetrieve) {
      setHint(
        `Target Crate ${LEVEL_1.targetCrateToRetrieve} is now at the TOP of the stack! Pop it now to finish the level.`
      );
    } else if (stack.items.includes(LEVEL_1.targetCrateToRetrieve)) {
      const access = explainAccessAttempt(stack, LEVEL_1.targetCrateToRetrieve);
      setHint(access.explanation);
    } else {
      setHint('Stack is empty or target has already been retrieved.');
    }
  }

  // Action: Check direct access to a specific crate
  function checkDirectAccess(crateId: number) {
    if (phase !== 'playing') return;
    setSelectedInspectTarget(crateId);
    const res = explainAccessAttempt(stack, crateId);
    setMessage(res.explanation);
    setAccepted(res.canAccessDirectly);
  }

  function resetGame() {
    setStack(initialStackState(LEVEL_1.capacity, LEVEL_1.initialSilo));
    setStaging(LEVEL_1.stagingCrates);
    setRetrievedTarget(false);
    setMessage(
      'Crane reset. Target Crate 10 is at the bottom of the silo. Pop crates off the top to reach it!'
    );
    setAccepted(true);
    setMoves(0);
    setHistory([]);
    setHint('');
    setSelectedInspectTarget(null);
    signalSceneAction('settle');
  }

  function startLevel() {
    resetGame();
    setStarted(true);
  }

  return (
    <main id="main-content" className="game-shell immersive-game stack-game" data-phase={phase}>
      <header className="game-topbar" inert={phase === 'briefing'}>
        <a className="brand" href="/" aria-label="AlgoRealm home">
          <img className="brand-logo-mark" src="/algorealm-mark.svg" alt="" width="34" height="34" />
          <span className="brand-label">Algo<span>Realm</span></span>
        </a>
        <div className="game-title">
          <span className="eyebrow">CASE 02 · STACK</span>
          <strong>Cargo Crane</strong>
        </div>
        <a className="back-link" href="/games">← All games</a>
      </header>

      <div className="game-layout" inert={phase === 'briefing'}>
        <section className="play-panel" aria-label="Stack simulation">
          <div className="play-panel-heading">
            <div>
              <p className="eyebrow">LIFO · LAST IN, FIRST OUT</p>
              <h1>{LEVEL_1.title}</h1>
            </div>
            <div className="queue-progress" aria-label="Level progress">
              <span className="capacity">{stack.items.length} / {stack.capacity} in silo</span>
              <span className="capacity">Moves: {moves}</span>
            </div>
          </div>

          <div className="scene-wrap">
            <span className="scene-marker marker-top">▲ TOP (Crane Access)</span>
            <span className="scene-marker marker-bottom">▼ BASE (Buried)</span>
            <StackScene items={stack.items} staging={staging} capacity={stack.capacity} action={sceneAction} />
            <span className="scene-caption scene-caption-right">↑ The crane can only push to or pop from the TOP</span>
          </div>

          {phase === 'playing' && (
            <>
              <div id="stack-actions" className="control-row" aria-label="Stack crane actions">
                <button
                  className="action-button primary"
                  onClick={handlePush}
                  disabled={pushBlockedReason !== null}
                  aria-describedby="action-reasons"
                >
                  ＋ Push to Top {staging.length > 0 ? `(${crateLabel(staging[staging.length - 1])})` : ''}
                </button>
                <button
                  className="action-button"
                  onClick={handlePeek}
                  disabled={peekBlockedReason !== null}
                  aria-describedby="action-reasons"
                >
                  ◉ Peek Top
                </button>
                <button
                  className="action-button"
                  onClick={handlePop}
                  disabled={popBlockedReason !== null}
                  aria-describedby="action-reasons"
                >
                  ↑ Pop from Top
                </button>
                <button
                  className="action-button"
                  onClick={handleUndo}
                  disabled={undoBlockedReason !== null}
                  aria-describedby="action-reasons"
                >
                  ↶ Undo
                </button>
                <button className="action-button" onClick={showHint}>
                  ? Hint
                </button>
                <button className="action-button reset-button" onClick={resetGame}>
                  Reset
                </button>
              </div>

              <div id="action-reasons" className="action-reasons" aria-live="polite">
                {reasons.map((r) => (
                  <p key={r}>{r}</p>
                ))}
              </div>

              {hint && <p className="hint-box" role="status">💡 {hint}</p>}
            </>
          )}

          {phase === 'complete' && (
            <div className="completion-banner" role="status">
              <p>
                <strong>Mission Complete!</strong> {LEVEL_1.successMessage} Completed in {moves} moves (par: {LEVEL_1.parMoves}).
              </p>
              <button className="action-button primary" onClick={startLevel}>Replay Mission</button>
            </div>
          )}
        </section>

        <aside className="inspector-panel" aria-label="Stack rule inspector">
          <div className="inspector-heading">
            <span aria-hidden="true">◎</span>
            <h2>Stack Inspector</h2>
          </div>

          <div className="rule-card">
            <strong>LIFO Principle</strong>
            <p>Elements are added and removed only from the top. Any lower element is inaccessible until higher elements are popped.</p>
          </div>

          <dl className="endpoints">
            <div>
              <dt>Top (Index {stack.items.length > 0 ? stack.items.length - 1 : 0})</dt>
              <dd>{topItem === undefined ? '— Empty —' : crateLabel(topItem)}</dd>
            </div>
            <div>
              <dt>Base (Index 0)</dt>
              <dd>{bottomItem === undefined ? '— Empty —' : crateLabel(bottomItem)}</dd>
            </div>
            <div>
              <dt>Staging / Supply Bay</dt>
              <dd>{staging.length === 0 ? '— Empty —' : staging.map(crateLabel).join(', ')}</dd>
            </div>
          </dl>

          <p className={`game-feedback ${accepted ? '' : 'feedback-error'}`} role="status" aria-live="polite">
            {message}
          </p>

          <div className="lesson-note">
            <strong>Inspect Direct Access Attempt</strong>
            <p>Select any crate below to test if the crane can access it directly:</p>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '8px' }}>
              {[10, 20, 30, 40].map((id) => (
                <button
                  key={id}
                  type="button"
                  className="action-button"
                  aria-pressed={selectedInspectTarget === id}
                  disabled={phase !== 'playing'}
                  style={{
                    padding: '4px 8px',
                    fontSize: '12px',
                    borderColor: selectedInspectTarget === id ? 'var(--palette-coral)' : undefined,
                  }}
                  onClick={() => checkDirectAccess(id)}
                >
                  Test {crateLabel(id)}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
      {phase === 'briefing' && (
        <div className="immersive-briefing-overlay">
          <section
            className="briefing-card immersive-briefing-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="stack-briefing-title"
            aria-describedby="stack-briefing-goal"
          >
            <p className="eyebrow">CASE 02 · STACK</p>
            <h2 id="stack-briefing-title">Mission briefing: LIFO rules</h2>
            <p id="stack-briefing-goal">{LEVEL_1.briefing}</p>
            <dl>
              <dt>LIFO</dt>
              <dd>Last In, First Out: the last crate loaded on top is the only one that can be popped or peeked.</dd>
              <dt>Top</dt>
              <dd>The only accessible open slot. All push and pop operations occur strictly at the top.</dd>
              <dt>Overflow</dt>
              <dd>Occurs when trying to push into a full stack ({stack.capacity}/{stack.capacity}).</dd>
              <dt>Underflow</dt>
              <dd>Occurs when trying to pop from an empty stack (0 items).</dd>
              <dt>Buried crates</dt>
              <dd>Cannot be accessed directly without first popping all crates stacked above them.</dd>
            </dl>
            <button className="action-button primary" autoFocus onClick={startLevel}>Start mission</button>
          </section>
        </div>
      )}
    </main>
  );
}
