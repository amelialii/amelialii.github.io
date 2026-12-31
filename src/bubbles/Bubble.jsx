import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import './bubble.css';

const EDGE_GAP = 8;

// An unseen button over something in the picture, and what it says when clicked.
const Bubble = forwardRef(function Bubble({ className, label, title, note, href }, ref) {
  const spotRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  useImperativeHandle(ref, () => spotRef.current, []);

  // Lean the bubble inward when its middle is too close to the edge of the page.
  useLayoutEffect(() => {
    if (!isOpen) return;
    const spot = spotRef.current;
    const { left, width } = spot.getBoundingClientRect();
    const middle = left + width / 2;
    const reach = spot.querySelector('.bubble').offsetWidth / 2 + EDGE_GAP;
    const furthest = document.documentElement.clientWidth - reach;
    spot.style.setProperty('--lean', `${Math.max(reach, Math.min(furthest, middle)) - middle}px`);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnEscape = (event) => { if (event.key === 'Escape') setIsOpen(false); };
    const closeOutside = (event) => { if (!spotRef.current.contains(event.target)) setIsOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('pointerdown', closeOutside);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('pointerdown', closeOutside);
    };
  }, [isOpen]);

  const words = (
    <>
      <strong>{title}</strong>
      <span>{note}</span>
    </>
  );
  return (
    <div className={`bubble-spot ${className}`} ref={spotRef}>
      <button
        type="button"
        className="bubble-button"
        aria-label={label}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      />
      {isOpen && href && (
        <a className="bubble" href={href} target="_blank" rel="noreferrer">{words}</a>
      )}
      {isOpen && !href && <div className="bubble" role="status">{words}</div>}
    </div>
  );
});

Bubble.propTypes = {
  className: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  note: PropTypes.string.isRequired,
  href: PropTypes.string,
};

export default Bubble;
