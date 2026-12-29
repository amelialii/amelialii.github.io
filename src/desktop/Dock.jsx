import { forwardRef, useRef } from 'react';
import PropTypes from 'prop-types';
import { APPS } from './apps';

const REST_SIZE = 64;
const HOVER_SIZE = 92;
const REACH = 150;

const Dock = forwardRef(function Dock({ windows, onOpen }, ref) {
  const buttons = useRef([]);

  function magnify(event) {
    if (event.pointerType !== 'mouse') return;
    const centers = buttons.current.map((button) => {
      const box = button.getBoundingClientRect();
      return box.x + box.width / 2;
    });
    buttons.current.forEach((button, i) => {
      const closeness = Math.max(0, 1 - Math.abs(event.clientX - centers[i]) / REACH);
      const size = REST_SIZE + (HOVER_SIZE - REST_SIZE) * Math.sin((closeness * Math.PI) / 2) ** 2;
      button.style.setProperty('--size', `${size}px`);
    });
  }

  function settle() {
    buttons.current.forEach((button) => button.style.removeProperty('--size'));
  }

  return (
    <nav className="mac-dock" aria-label="Dock" ref={ref} onPointerMove={magnify} onPointerLeave={settle}>
      <div className="mac-dock-tray">
        {APPS.map((app, i) => (
          <button
            key={app.id}
            type="button"
            className="mac-dock-app"
            data-dock-app={app.id}
            ref={(button) => { if (button) buttons.current[i] = button; }}
            onClick={() => onOpen(app.id)}
          >
            <img src={app.icon} alt="" draggable="false" />
            <span className="mac-dock-label">{app.name}</span>
            {windows.some((item) => item.id === app.id) && <span className="mac-dock-dot" />}
          </button>
        ))}
      </div>
    </nav>
  );
});

Dock.propTypes = {
  windows: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.string.isRequired })).isRequired,
  onOpen: PropTypes.func.isRequired,
};

export default Dock;
