import { forwardRef, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import catIcon from './icons/cat.svg';
import batteryIcon from './icons/status-battery.svg';
import controlsIcon from './icons/status-controls.svg';
import searchIcon from './icons/status-search.svg';
import wifiIcon from './icons/status-wifi.svg';

const STATUS_ICONS = [batteryIcon, wifiIcon, searchIcon, controlsIcon];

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

function MenuItem({ item, onDone }) {
  if (item.isSeparator) return <li role="separator" className="mac-menu-line" />;
  const content = (
    <>
      <span>{item.label}</span>
      {item.shortcut && <kbd>{item.shortcut}</kbd>}
    </>
  );
  return (
    <li role="none">
      {item.href ? (
        <a role="menuitem" href={item.href} target="_blank" rel="noreferrer" onClick={onDone}>{content}</a>
      ) : (
        <button
          role="menuitem"
          type="button"
          disabled={!item.onSelect}
          onClick={() => {
            onDone();
            item.onSelect();
          }}
        >
          {content}
        </button>
      )}
    </li>
  );
}

const menuItemShape = PropTypes.shape({
  label: PropTypes.string,
  shortcut: PropTypes.string,
  href: PropTypes.string,
  onSelect: PropTypes.func,
  isSeparator: PropTypes.bool,
});

MenuItem.propTypes = { item: menuItemShape.isRequired, onDone: PropTypes.func.isRequired };

const MenuBar = forwardRef(function MenuBar({ menus, onClockChange }, ref) {
  const [openMenu, setOpenMenu] = useState(null);
  const menusRef = useRef(null);
  const now = useMinuteClock();
  const { date, time } = formatClock(now);

  useEffect(() => { onClockChange(); }, [date, time, onClockChange]);

  useEffect(() => {
    if (openMenu === null) return undefined;
    const closeOutside = (event) => {
      if (!menusRef.current.contains(event.target)) setOpenMenu(null);
    };
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpenMenu(null);
    };
    window.addEventListener('pointerdown', closeOutside);
    window.addEventListener('keydown', closeOnEscape, true);
    return () => {
      window.removeEventListener('pointerdown', closeOutside);
      window.removeEventListener('keydown', closeOnEscape, true);
    };
  }, [openMenu]);

  return (
    <header className="mac-menu-bar" ref={ref}>
      <ul className="mac-menus" ref={menusRef}>
        {menus.map((menu) => {
          const isOpen = openMenu === menu.id;
          return (
            <li key={menu.id} className={`mac-menu ${isOpen ? 'is-open' : ''}`}>
              <button
                type="button"
                className={`mac-menu-title is-${menu.id}`}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                aria-label={menu.id === 'cat' ? menu.label : undefined}
                onClick={() => setOpenMenu(isOpen ? null : menu.id)}
                onPointerEnter={() => { if (openMenu !== null) setOpenMenu(menu.id); }}
              >
                {menu.id === 'cat' ? <img src={catIcon} alt="" /> : menu.label}
              </button>
              {isOpen && (
                <ul className="mac-menu-list" role="menu" aria-label={menu.label}>
                  {menu.items.map((item, i) => (
                    <MenuItem key={item.label ?? `line-${i}`} item={item} onDone={() => setOpenMenu(null)} />
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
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
  menus: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    items: PropTypes.arrayOf(menuItemShape).isRequired,
  })).isRequired,
  onClockChange: PropTypes.func.isRequired,
};

export default MenuBar;
