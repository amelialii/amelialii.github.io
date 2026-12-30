import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { APPS } from './apps';
import Dock from './Dock';
import MenuBar from './MenuBar';
import Notification from './Notification';
import Window from './Window';
import { buildMenus } from './menus';
import { paintElement } from './paintElement';
import { useWindows } from './useWindows';
import deskIcon from './icons/desk.svg';
import wallpaper from './wallpaper.webp';
import './desktop.css';

const isTyping = (target) => target.matches?.('input, textarea');
const findDockButton = (id) => document.querySelector(`[data-dock-app="${id}"]`);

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

  useEffect(() => {
    if (!isActive || !onLeave) return undefined;
    const leaveOnEscape = (event) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !isTyping(event.target)) onLeave();
    };
    window.addEventListener('keydown', leaveOnEscape);
    return () => window.removeEventListener('keydown', leaveOnEscape);
  }, [isActive, onLeave]);

  const hasMetMilly = windows.some((item) => item.id === 'messages');

  return (
    <div className={`mac ${isActive ? 'is-active' : ''}`} inert={isActive ? undefined : ''}>
      <img className="mac-wallpaper" src={wallpaper} alt="" draggable="false" />
      <MenuBar
        ref={menuBarRef}
        menus={buildMenus({ front, windows, actions, openApp, onLeave })}
        onClockChange={onClockChange}
      />
      <main className="mac-space">
        {onLeave && (
          <button type="button" className="mac-shortcut" onClick={onLeave}>
            <img src={deskIcon} alt="" draggable="false" />
            <span>Back to desk</span>
          </button>
        )}
        {windows.map((state) => (
          <Window
            key={state.id}
            app={APPS.find((app) => app.id === state.id)}
            state={state}
            isFront={front?.id === state.id}
            actions={actions}
            dockTarget={findDockButton}
          />
        ))}
      </main>
      {isActive && !hasMetMilly && (
        <Notification isCleared={isCleared} onClear={() => setIsCleared(true)} onOpen={() => openApp('messages')} />
      )}
      <Dock ref={dockRef} windows={windows} onOpen={openApp} />
    </div>
  );
});

Desktop.propTypes = {
  isActive: PropTypes.bool.isRequired,
  onLeave: PropTypes.func,
  onClockChange: PropTypes.func.isRequired,
};

export default Desktop;
