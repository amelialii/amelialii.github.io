import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import millyFace from './icons/milly.svg';

const ARRIVES_MS = 900;
const LEAVES_MS = 9000;

export default function Notification({ onOpen }) {
  const [stage, setStage] = useState('waiting');

  useEffect(() => {
    const arrive = setTimeout(() => setStage('shown'), ARRIVES_MS);
    const leave = setTimeout(() => setStage('gone'), LEAVES_MS);
    return () => {
      clearTimeout(arrive);
      clearTimeout(leave);
    };
  }, []);

  return (
    <div className={`mac-notification is-${stage}`} role="status">
      {stage === 'shown' && (
        <button type="button" onClick={onOpen}>
          <img src={millyFace} alt="" />
          <span>
            <strong>Milly</strong>
            <span>hi! ask me anything about Amelia</span>
          </span>
          <small>now</small>
        </button>
      )}
    </div>
  );
}

Notification.propTypes = { onOpen: PropTypes.func.isRequired };
