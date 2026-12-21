import { useEffect, useMemo, useRef, useState } from 'react';
import NexusMascotArt from './NexusMascotArt';
import { findNexusAnswer, getNexusSuggestions } from '../lib/nexus-chat-matcher';
import '../styles/nexus-chat.css';

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: { href: string; label: string };
  showSuggestions?: boolean;
};

const welcomeMessage: ChatMessage = {
  id: 'nexus-welcome',
  role: 'assistant',
  text: 'Hi, I’m Nexus. Ask me about an AlgoRealm game, its rules, or how to play.',
  showSuggestions: true,
};

const fallbackMessage =
  'I couldn’t match that to a verified game answer yet. Try asking about a game’s goal, rules, or controls.';

function safeGameHref(href: string): string | undefined {
  return href.startsWith('/') && !href.startsWith('//') && !href.includes('\\')
    ? href
    : undefined;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export default function NexusChatWidget() {
  const mascotRef = useRef<HTMLSpanElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messageListRef = useRef<HTMLDivElement>(null);
  const messageSequence = useRef(0);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [currentPath, setCurrentPath] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage]);

  useEffect(() => {
    setCurrentPath(window.location.pathname);
  }, []);

  const suggestions = useMemo(() => getNexusSuggestions(currentPath), [currentPath]);

  useEffect(() => {
    if (!isOpen) return;
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setIsOpen(false);
      window.requestAnimationFrame(() => launcherRef.current?.focus());
    };

    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const list = messageListRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [isOpen, messages]);

  useEffect(() => {
    const mascot = mascotRef.current;
    if (!mascot) return;

    const resetGaze = () => {
      mascot.style.removeProperty('--nexus-chat-eye-x');
      mascot.style.removeProperty('--nexus-chat-eye-y');
      mascot.style.removeProperty('--nexus-chat-body-x');
      mascot.style.removeProperty('--nexus-chat-body-y');
    };

    const moveGaze = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || document.hidden) {
        resetGaze();
        return;
      }

      const bounds = mascot.getBoundingClientRect();
      const centerX = bounds.left + bounds.width / 2;
      const centerY = bounds.top + bounds.height / 2;
      const normalizedX = clamp((event.clientX - centerX) / Math.max(window.innerWidth * 0.4, 1), -1, 1);
      const normalizedY = clamp((event.clientY - centerY) / Math.max(window.innerHeight * 0.45, 1), -1, 1);

      mascot.style.setProperty('--nexus-chat-eye-x', `${(normalizedX * 2.7).toFixed(2)}px`);
      mascot.style.setProperty('--nexus-chat-eye-y', `${(normalizedY * 2.2).toFixed(2)}px`);
      mascot.style.setProperty('--nexus-chat-body-x', `${(normalizedX * 4.5).toFixed(2)}px`);
      mascot.style.setProperty('--nexus-chat-body-y', `${(normalizedY * 3.5).toFixed(2)}px`);
    };

    const resetWhenPointerLeaves = (event: PointerEvent) => {
      if (event.relatedTarget === null) resetGaze();
    };
    const resetWhenHidden = () => {
      if (document.hidden) resetGaze();
    };
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const resetForMotionPreference = (event: MediaQueryListEvent) => {
      if (event.matches) resetGaze();
    };

    document.addEventListener('pointermove', moveGaze, { passive: true });
    document.addEventListener('pointerout', resetWhenPointerLeaves);
    document.addEventListener('visibilitychange', resetWhenHidden);
    window.addEventListener('blur', resetGaze);
    reducedMotion.addEventListener('change', resetForMotionPreference);

    return () => {
      document.removeEventListener('pointermove', moveGaze);
      document.removeEventListener('pointerout', resetWhenPointerLeaves);
      document.removeEventListener('visibilitychange', resetWhenHidden);
      window.removeEventListener('blur', resetGaze);
      reducedMotion.removeEventListener('change', resetForMotionPreference);
      resetGaze();
    };
  }, []);

  function nextId(): string {
    messageSequence.current += 1;
    return `nexus-message-${messageSequence.current}`;
  }

  function sendMessage(rawQuery: string) {
    const text = rawQuery.trim();
    if (!text) return;

    const answer = findNexusAnswer(text, currentPath);
    const answerHref = answer ? safeGameHref(answer.href) : undefined;
    const additions: ChatMessage[] = [
      { id: nextId(), role: 'user', text },
      answer
        ? {
            id: nextId(),
            role: 'assistant',
            text: answer.answer,
            ...(answerHref
              ? { source: { href: answerHref, label: `${answer.gameName}: ${answer.topic}` } }
              : {}),
          }
        : {
            id: nextId(),
            role: 'assistant',
            text: fallbackMessage,
            showSuggestions: true,
          },
    ];

    setMessages((previous) => [...previous, ...additions]);
    setQuery('');
  }

  function closeChat() {
    setIsOpen(false);
    window.requestAnimationFrame(() => launcherRef.current?.focus());
  }

  const lastMessage = messages[messages.length - 1];
  const shouldShowSuggestions = messages.length === 1 || lastMessage?.showSuggestions === true;

  return (
    <div className="nexus-chat-widget">
      {isOpen && (
        <section
          id="nexus-chat-panel"
          className="nexus-chat-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="nexus-chat-title"
          aria-describedby="nexus-chat-description"
        >
          <header className="nexus-chat-panel__header">
            <div className="nexus-chat-panel__identity">
              <span className="nexus-chat-panel__mark" aria-hidden="true">
                <span />
              </span>
              <div>
                <p className="nexus-chat-panel__eyebrow">ALGOREALM GUIDE</p>
                <h2 id="nexus-chat-title">Ask Nexus</h2>
              </div>
            </div>
            <button
              className="nexus-chat-panel__close"
              type="button"
              onClick={closeChat}
              aria-label="Close Nexus chat"
            >
              <span aria-hidden="true">×</span>
            </button>
          </header>

          <p className="nexus-chat-panel__description" id="nexus-chat-description">
            Game rules, goals, and controls from the AlgoRealm guide.
          </p>

          <div className="nexus-chat-messages" ref={messageListRef} role="log" aria-live="polite" aria-relevant="additions text">
            {messages.map((message) => (
              <article className={`nexus-chat-message is-${message.role}`} key={message.id}>
                <p>{message.text}</p>
                {message.source && (
                  <a className="nexus-chat-message__source" href={message.source.href}>
                    {message.source.label}
                    <span aria-hidden="true"> ↗</span>
                  </a>
                )}
              </article>
            ))}
          </div>

          {shouldShowSuggestions && suggestions.length > 0 && (
            <section className="nexus-chat-suggestions" aria-labelledby="nexus-chat-suggestions-label">
              <p className="nexus-chat-suggestions__label" id="nexus-chat-suggestions-label">Try asking</p>
              <div className="nexus-chat-suggestions__list">
                {suggestions.slice(0, 3).map((suggestion) => (
                  <button
                    className="nexus-chat-suggestion"
                    key={`${suggestion.query}-${suggestion.label}`}
                    type="button"
                    onClick={() => sendMessage(suggestion.query)}
                  >
                    {suggestion.label}
                  </button>
                ))}
              </div>
            </section>
          )}

          <form
            className="nexus-chat-composer"
            onSubmit={(event) => {
              event.preventDefault();
              sendMessage(query);
            }}
          >
            <label className="nexus-chat-sr-only" htmlFor="nexus-chat-input">
              Ask Nexus about an AlgoRealm game
            </label>
            <input
              id="nexus-chat-input"
              ref={inputRef}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ask about a game…"
              autoComplete="off"
              maxLength={240}
            />
            <button className="nexus-chat-send" type="submit" disabled={!query.trim()} aria-label="Send question">
              <span aria-hidden="true">↑</span>
            </button>
          </form>
          <p className="nexus-chat-note">Answers come from the game guide. Nothing is saved after you leave.</p>
        </section>
      )}

      <button
        ref={launcherRef}
        className="nexus-chat-launcher"
        type="button"
        aria-label={isOpen ? 'Close Nexus game guide' : 'Open Nexus game guide'}
        aria-expanded={isOpen}
        aria-controls={isOpen ? 'nexus-chat-panel' : undefined}
        onClick={() => setIsOpen((value) => !value)}
      >
        <span className="nexus-chat-launcher__halo" aria-hidden="true" />
        <span className="nexus-chat-launcher__mascot" ref={mascotRef}>
          <NexusMascotArt className="nexus-chat-mascot-art" />
        </span>
        <span className="nexus-chat-launcher__status" aria-hidden="true" />
      </button>
    </div>
  );
}
