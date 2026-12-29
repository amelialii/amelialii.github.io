import { useRef } from 'react';
import PropTypes from 'prop-types';

const EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const MIN_WIDTH = 360;
const MIN_HEIGHT = 300;
const MENU_BAR_HEIGHT = 33;

function followPointer(event, onMove) {
  const { currentTarget, pointerId, clientX, clientY } = event;
  const tracking = new AbortController();
  const { signal } = tracking;
  const stop = () => tracking.abort();
  currentTarget.setPointerCapture(pointerId);
  currentTarget.addEventListener('pointermove', (move) => {
    onMove(move.clientX - clientX, move.clientY - clientY);
  }, { signal });
  currentTarget.addEventListener('pointerup', stop, { signal });
  currentTarget.addEventListener('pointercancel', stop, { signal });
}

function resized(frame, edge, dx, dy) {
  const next = { ...frame };
  if (edge.includes('e')) next.width = Math.max(MIN_WIDTH, frame.width + dx);
  if (edge.includes('s')) next.height = Math.max(MIN_HEIGHT, frame.height + dy);
  if (edge.includes('w')) {
    next.width = Math.max(MIN_WIDTH, frame.width - dx);
    next.x = frame.x + frame.width - next.width;
  }
  if (edge.includes('n')) {
    next.height = Math.max(MIN_HEIGHT, Math.min(frame.height - dy, frame.y + frame.height - MENU_BAR_HEIGHT));
    next.y = frame.y + frame.height - next.height;
  }
  return next;
}

export default function Window({ app, state, isFront, actions, dockTarget }) {
  const ref = useRef(null);
  const { id, frame, status, isFullScreen, layer } = state;

  function measure() {
    const { x, y, width, height } = ref.current.getBoundingClientRect();
    return { x, y, width, height };
  }

  function startDrag(event) {
    const isHandle = event.target.closest('[data-drag]') && !event.target.closest('button, input, a');
    if (event.button !== 0 || !isHandle || isFullScreen) return;
    const start = measure();
    followPointer(event, (dx, dy) => {
      actions.reframe(id, { ...start, x: start.x + dx, y: Math.max(MENU_BAR_HEIGHT, start.y + dy) });
    });
  }

  function startResize(event, edge) {
    if (event.button !== 0) return;
    event.stopPropagation();
    const start = measure();
    followPointer(event, (dx, dy) => actions.reframe(id, resized(start, edge, dx, dy)));
  }

  function minimize() {
    const from = measure();
    const to = dockTarget(id).getBoundingClientRect();
    ref.current.style.setProperty('--dock-x', `${to.x + to.width / 2 - from.x - from.width / 2}px`);
    ref.current.style.setProperty('--dock-y', `${to.y + to.height / 2 - from.y - from.height / 2}px`);
    actions.minimize(id);
  }

  const classes = ['mac-window', `is-${status}`, isFront && 'is-front', isFullScreen && 'is-full-screen'];
  const { Component } = app;
  return (
    <section
      ref={ref}
      className={classes.filter(Boolean).join(' ')}
      style={{
        '--x': `${frame.x}px`,
        '--y': `${frame.y}px`,
        '--width': `${frame.width}px`,
        '--height': `${frame.height}px`,
        zIndex: layer,
      }}
      aria-label={app.name}
      onPointerDownCapture={() => { if (!isFront) actions.focus(id); }}
      onPointerDown={startDrag}
      onDoubleClick={(event) => {
        if (event.target.closest('[data-drag]') && !event.target.closest('button, input, a')) actions.toggleFullScreen(id);
      }}
    >
      <div className="mac-lights">
        <button type="button" className="mac-light is-close" aria-label={`Close ${app.name}`} onClick={() => actions.close(id)}>
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3.500 3.500l5 5M8.500 3.500l-5 5" /></svg>
        </button>
        <button type="button" className="mac-light is-minimize" aria-label={`Minimize ${app.name}`} onClick={minimize}>
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.700 6h6.600" /></svg>
        </button>
        <button
          type="button"
          className="mac-light is-zoom"
          aria-label={isFullScreen ? `Restore ${app.name}` : `Fill screen with ${app.name}`}
          onClick={() => actions.toggleFullScreen(id)}
        >
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2.700v6.600M2.700 6h6.600" /></svg>
        </button>
      </div>
      <div className="mac-window-body">
        <Component isVisible={status === 'open'} />
      </div>
      {!isFullScreen && EDGES.map((edge) => (
        <span key={edge} className={`mac-resize is-${edge}`} onPointerDown={(event) => startResize(event, edge)} />
      ))}
    </section>
  );
}

Window.propTypes = {
  app: PropTypes.shape({
    name: PropTypes.string.isRequired,
    Component: PropTypes.elementType.isRequired,
  }).isRequired,
  state: PropTypes.shape({
    id: PropTypes.string.isRequired,
    frame: PropTypes.objectOf(PropTypes.number).isRequired,
    status: PropTypes.oneOf(['open', 'closed', 'minimized']).isRequired,
    isFullScreen: PropTypes.bool.isRequired,
    layer: PropTypes.number.isRequired,
  }).isRequired,
  isFront: PropTypes.bool.isRequired,
  actions: PropTypes.objectOf(PropTypes.func).isRequired,
  dockTarget: PropTypes.func.isRequired,
};
