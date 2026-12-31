import { forwardRef, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { LINKS } from '../links';
import catIcon from './icons/cat.svg';
import batteryIcon from './icons/status-battery.svg';
import controlsIcon from './icons/status-controls.svg';
import wifiIcon from './icons/status-wifi.svg';

const STATUS_ICONS = [batteryIcon, wifiIcon, controlsIcon];
const BAR_LINKS = ['Email', 'GitHub', 'X'].map((name) => LINKS.find((link) => link.label === name));

function useMinuteClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const untilNextMinute = 60000 - (now.getTime() % 60000);
    const timer = setTimeout(() => setNow(new Date()), untilNextMinute);
    return () => clearTimeout(timer);
  }, [now]);
  return now;
}

function formatClock(now) {
  const date = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).replace(',', '');
  const time = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return { date, time };
}

const MenuBar = forwardRef(function MenuBar({ onLeave, onClockChange }, ref) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);
  const now = useMinuteClock();
  const { date, time } = formatClock(now);

  useEffect(() => { onClockChange(); }, [date, time, onClockChange]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOutside = (event) => {
      if (!menuRef.current.contains(event.target)) setIsOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setIsOpen(false);
    };
    window.addEventListener('pointerdown', closeOutside);
    window.addEventListener('keydown', closeOnEscape, true);
    return () => {
      window.removeEventListener('pointerdown', closeOutside);
      window.removeEventListener('keydown', closeOnEscape, true);
    };
  }, [isOpen]);

  return (
    <header className="mac-menu-bar" ref={ref}>
      <nav className="mac-menus" aria-label="Links">
        <div className={`mac-menu ${isOpen ? 'is-open' : ''}`} ref={menuRef}>
          <button
            type="button"
            className="mac-menu-title is-cat"
            aria-haspopup="menu"
            aria-expanded={isOpen}
            aria-label="Menu"
            onClick={() => setIsOpen(!isOpen)}
          >
            <img src={catIcon} alt="" />
          </button>
          {isOpen && (
            <ul className="mac-menu-list" role="menu" aria-label="Menu">
              {LINKS.map(({ label, href }) => (
                <li key={label} role="none">
                  <a role="menuitem" href={href} target="_blank" rel="noreferrer" onClick={() => setIsOpen(false)}>
                    {label}
                  </a>
                </li>
              ))}
              {onLeave && (
                <>
                  <li role="separator" className="mac-menu-line" />
                  <li role="none">
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        onLeave();
                      }}
                    >
                      <span>Back to Desk</span>
                      <kbd>esc</kbd>
                    </button>
                  </li>
                </>
              )}
            </ul>
          )}
        </div>
        {BAR_LINKS.map(({ label, href }) => (
          <a key={label} className="mac-menu-title" href={href} target="_blank" rel="noreferrer">{label}</a>
        ))}
      </nav>
      <div className="mac-status">
        {STATUS_ICONS.map((icon) => <img key={icon} src={icon} alt="" />)}
        <time dateTime={now.toISOString()}>
          <span>{date}</span>
          <span>{time}</span>
        </time>
      </div>
    </header>
  );
});

MenuBar.propTypes = {
  onLeave: PropTypes.func,
  onClockChange: PropTypes.func.isRequired,
};

export default MenuBar;
