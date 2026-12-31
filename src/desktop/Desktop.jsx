import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { APPS } from './apps';
import Dock from './Dock';
import MenuBar from './MenuBar';
import Notification from './Notification';
import Window from './Window';
import { paintElement } from './paintElement';
import { useWindows } from './useWindows';
import wallpaper from './wallpaper.webp';
import './desktop.css';

const FIRST_APP = 'contacts';
const FIRST_APP_DELAY_MS = 350;

const isTyping = (target) => target.matches?.('input, textarea');

function findDockSpot(id) {
  const button = document.querySelector(`[data-dock-app="${id}"]`);
  const { x, y, width, height } = button.getBoundingClientRect();
  const hiddenDepth = button.closest('.mac-dock').getBoundingClientRect().bottom - window.innerHeight;
  return { x: x + width / 2, y: y + height / 2 - hiddenDepth };
}

const Desktop = forwardRef(function Desktop({ isActive, onLeave, onClockChange }, ref) {
  const menuBarRef = useRef(null);
  const dockRef = useRef(null);
  const [isCleared, setIsCleared] = useState(false);
  const { windows, front, actions } = useWindows();

  useImperativeHandle(ref, () => ({
    async paint() {
      const [menuBar, dock] = await Promise.all([paintElement(menuBarRef.current), paintElement(dockRef.current)]);
      return { menuBar, dock };
    },
  }), []);

  const openApp = useCallback((id) => {
    actions.show(APPS.find((app) => app.id === id), windows.length);
  }, [actions, windows.length]);

  const isFirstVisit = isActive && windows.length === 0;
  useEffect(() => {
    if (!isFirstVisit) return undefined;
    const timer = setTimeout(() => openApp(FIRST_APP), FIRST_APP_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isFirstVisit, openApp]);

  useEffect(() => {
    if (!isActive || !onLeave) return undefined;
    const leaveOnEscape = (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !isTyping(event.target)) onLeave();
    };
    window.addEventListener('keydown', leaveOnEscape);
    return () => window.removeEventListener('keydown', leaveOnEscape);
  }, [isActive, onLeave]);

  const running = windows.filter((item) => item.status !== 'closed');
  const hasMetMilly = windows.some((item) => item.id === 'messages');

  return (
    <div className={`mac ${isActive ? 'is-active' : ''}`} inert={isActive ? undefined : ''}>
      <img className="mac-wallpaper" src={wallpaper} crossOrigin="anonymous" alt="" draggable="false" />
      <MenuBar ref={menuBarRef} onLeave={onLeave} onClockChange={onClockChange} />
      <main className="mac-space">
        {running.map((state) => (
          <Window
            key={state.id}
            app={APPS.find((app) => app.id === state.id)}
            state={state}
            isFront={front?.id === state.id}
            actions={actions}
            findDockSpot={findDockSpot}
          />
        ))}
      </main>
      {isActive && !hasMetMilly && (
        <Notification isCleared={isCleared} onClear={() => setIsCleared(true)} onOpen={() => openApp('messages')} />
      )}
      <Dock ref={dockRef} windows={running} onOpen={openApp} />
    </div>
  );
});

Desktop.propTypes = {
  isActive: PropTypes.bool.isRequired,
  onLeave: PropTypes.func,
  onClockChange: PropTypes.func.isRequired,
};

export default Desktop;
