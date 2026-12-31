import { memo, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import Glyph from '../glyphs';
import SearchField from '../SearchField';
import millyFace from '../icons/milly.svg';
import { useMilly } from './useMilly';
import './messages.css';

const SUGGESTIONS = ['Who is Amelia?', 'Where did Amelia work at?', 'Any fun facts about Amelia?'];
const EMOJI = ['😀', '😂', '🥹', '😍', '👍', '🙏', '❤️', '🔥', '✨', '🎉', '🐱', '🧋'];

const formatTime = (date) => date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

// On a touch screen this would bring up the keyboard before anyone asked for it.
const hasKeyboard = window.matchMedia('(hover: hover)');

let firstOpenedAt;

function Messages({ isVisible }) {
  const { messages, isReplying, send, startOver } = useMilly();
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [hasSuggestions, setHasSuggestions] = useState(true);
  const [isPickingEmoji, setIsPickingEmoji] = useState(false);
  const [openedAt] = useState(() => { firstOpenedAt ??= new Date(); return firstOpenedAt; });
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  const latest = messages.at(-1);
  const lastSent = messages.findLast((message) => message.from === 'me');
  const isThinking = isReplying && latest.from === 'me';
  const unasked = SUGGESTIONS.filter((question) => !messages.some((message) => message.text === question));

  const wanted = search.trim().toLowerCase();
  const isMillyFound = ['Milly', ...messages.map((message) => message.text)]
    .some((text) => text.toLowerCase().includes(wanted));

  useEffect(() => {
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isReplying]);

  useEffect(() => {
    if (isVisible && hasKeyboard.matches) inputRef.current.focus({ preventScroll: true });
  }, [isVisible]);

  function submit(event) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || isReplying) return;
    setDraft('');
    setIsPickingEmoji(false);
    send(question);
  }

  function addEmoji(emoji) {
    setDraft((text) => text + emoji);
    inputRef.current.focus();
  }

  function closeEmojiOnEscape(event) {
    if (event.key !== 'Escape' || !isPickingEmoji) return;
    event.preventDefault();
    setIsPickingEmoji(false);
    inputRef.current.focus();
  }

  return (
    <div className="messages">
      <aside className="mac-sidebar">
        <div className="mac-sidebar-top" data-drag />
        <SearchField label="Search messages" value={search} onChange={setSearch} />
        {isMillyFound && (
          <div className="messages-contact">
            <img src={millyFace} alt="" draggable="false" />
            <div>
              <p>
                <strong>Milly</strong>
                <time>{formatTime(lastSent?.sentAt ?? openedAt)}</time>
              </p>
              <p className="messages-preview">{isThinking ? 'typing…' : latest.text}</p>
            </div>
          </div>
        )}
        {!isMillyFound && <p className="mac-list-empty">No Results</p>}
      </aside>
      <div className="messages-chat">
        <header data-drag>
          <button type="button" className="messages-round" aria-label="New chat" disabled={isReplying} onClick={startOver}>
            <Glyph name="compose" />
          </button>
          <img src={millyFace} alt="" draggable="false" />
          <h1>Milly</h1>
        </header>
        <div className="messages-scroll" ref={scrollRef} role="log" aria-label="Chat with Milly" aria-busy={isReplying}>
          <p className="messages-stamp">iMessage</p>
          <p className="messages-stamp"><strong>Today</strong> {formatTime(openedAt)}</p>
          {messages.map((message, i) => {
            const isTail = messages[i + 1]?.from !== message.from;
            return (
              <div key={message.id} className={`messages-row is-${message.from}`}>
                <p className={`messages-bubble ${isTail ? 'has-tail' : ''}`}>{message.text}</p>
                {message === lastSent && (
                  <small>{isThinking ? 'Delivered' : <><strong>Read</strong> {formatTime(message.sentAt)}</>}</small>
                )}
              </div>
            );
          })}
          {isThinking && (
            <div className="messages-row is-milly">
              <p className="messages-bubble messages-typing has-tail" aria-label="Milly is typing"><i /><i /><i /></p>
            </div>
          )}
        </div>
        {hasSuggestions && unasked.length > 0 && (
          <div className="messages-suggestions">
            {unasked.map((question) => (
              <button key={question} type="button" disabled={isReplying} onClick={() => send(question)}>{question}</button>
            ))}
          </div>
        )}
        <form className="messages-compose" onSubmit={submit} onKeyDown={closeEmojiOnEscape}>
          <button
            type="button"
            className="messages-round"
            aria-label="Suggested questions"
            aria-expanded={hasSuggestions}
            onClick={() => setHasSuggestions(!hasSuggestions)}
          >
            <Glyph name="plus" />
          </button>
          <div className="messages-field">
            <input
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="iMessage"
              aria-label="Message Milly"
            />
            {draft.trim()
              ? <button type="submit" aria-label="Send" disabled={isReplying}><Glyph name="send" /></button>
              : <Glyph name="waveform" />}
          </div>
          <button
            type="button"
            className="messages-round"
            aria-label="Emoji"
            aria-expanded={isPickingEmoji}
            onClick={() => setIsPickingEmoji(!isPickingEmoji)}
          >
            <Glyph name="emoji" />
          </button>
          {isPickingEmoji && (
            <div className="messages-emoji">
              {EMOJI.map((emoji) => <button key={emoji} type="button" onClick={() => addEmoji(emoji)}>{emoji}</button>)}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

Messages.propTypes = { isVisible: PropTypes.bool.isRequired };

export default memo(Messages);
