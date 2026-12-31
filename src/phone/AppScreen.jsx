import { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import Glyph from '../desktop/glyphs';

const SWIPE_UP = 24;

export default function AppScreen({ app, isOpen, origin, onHome }) {
  const ref = useRef(null);
  const swipe = useRef({ from: 0, isDone: false });
  const { id, name, Component } = app;

  useEffect(() => {
    if (isOpen) ref.current.focus({ preventScroll: true });
  }, [isOpen]);

  function startSwipe(event) {
    event.currentTarget.setPointerCapture(event.pointerId);
    swipe.current = { from: event.clientY, isDone: false };
  }

  function endSwipe(event) {
    if (swipe.current.from - event.clientY < SWIPE_UP) return;
    swipe.current.isDone = true;
    onHome();
  }

  // Letting go of a swipe can also count as a tap, which must not go back twice.
  function tap() {
    if (!swipe.current.isDone) onHome();
    swipe.current.isDone = false;
  }

  return (
    <section
      ref={ref}
      className={`phone-app is-${id} ${isOpen ? 'is-open' : ''}`}
      style={{ transformOrigin: origin ?? undefined }}
      aria-label={name}
      tabIndex={-1}
      inert={isOpen ? undefined : ''}
    >
      <div className="mac-window-body">
        <button type="button" className="phone-back" aria-label="Home" onClick={onHome}><Glyph name="back" /></button>
        <Component isVisible={isOpen} />
      </div>
      <button
        type="button"
        className="phone-home-bar"
        aria-label="Home"
        onPointerDown={startSwipe}
        onPointerUp={endSwipe}
        onClick={tap}
      />
    </section>
  );
}

AppScreen.propTypes = {
  app: PropTypes.shape({
    id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    Component: PropTypes.elementType.isRequired,
  }).isRequired,
  isOpen: PropTypes.bool.isRequired,
  origin: PropTypes.string,
  onHome: PropTypes.func.isRequired,
};
