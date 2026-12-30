import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import Glyph from './glyphs';
import { GREETING } from './apps/useMilly';
import messagesIcon from './icons/messages.svg';
import millyFace from './icons/milly.svg';

const ARRIVES_MS = 900;
const STAYS_MS = 8000;

export default function Notification({ isCleared, onClear, onOpen }) {
  const [stage, setStage] = useState('waiting');
  const [isHeld, setIsHeld] = useState(false);

  useEffect(() => {
    if (stage === 'gone' || isHeld || isCleared) return undefined;
    const [next, delay] = stage === 'waiting' ? ['shown', ARRIVES_MS] : ['gone', STAYS_MS];
    const timer = setTimeout(() => setStage(next), delay);
    return () => clearTimeout(timer);
  }, [stage, isHeld, isCleared]);

  const hold = () => setIsHeld(true);
  const release = () => setIsHeld(false);

  return (
    <div
      className={`mac-notification ${stage === 'shown' && !isCleared ? 'is-shown' : ''}`}
      role="status"
      onPointerEnter={hold}
      onPointerLeave={release}
      onFocus={hold}
      onBlur={release}
    >
      {stage !== 'waiting' && (
        <>
          <button type="button" className="mac-notification-card" onClick={onOpen}>
            <span className="mac-notification-face">
              <img src={millyFace} alt="" />
              <img src={messagesIcon} alt="" />
            </span>
            <span className="mac-notification-text">
              <strong>Milly</strong>
              <span>{GREETING[0]}</span>
            </span>
            <small>now</small>
          </button>
          <button type="button" className="mac-notification-close" aria-label="Close" onClick={onClear}>
            <Glyph name="close" />
          </button>
          <button type="button" className="mac-notification-clear" onClick={onClear}>Clear</button>
        </>
      )}
    </div>
  );
}

Notification.propTypes = {
  isCleared: PropTypes.bool.isRequired,
  onClear: PropTypes.func.isRequired,
  onOpen: PropTypes.func.isRequired,
};
