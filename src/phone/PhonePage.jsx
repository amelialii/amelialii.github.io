import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { APPS } from '../desktop/apps';
import { GREETING } from '../desktop/apps/useMilly';
import Notification from '../desktop/Notification';
import wallpaper from '../desktop/wallpaper.webp';
import AppScreen from './AppScreen';
import HomeScreen from './HomeScreen';
import StatusBar from './StatusBar';
import { useVisibleArea } from './useVisibleArea';
import '../desktop/desktop.css';
import './phone.css';
import './apps.css';

const isTyping = (target) => target.matches?.('input, textarea');

// The open app is the part after the # in the address, so the browser's own Back button closes it.
export default function PhonePage() {
  const { hash, state } = useLocation();
  const navigate = useNavigate();
  const pageRef = useRef(null);
  const [used, setUsed] = useState([]);
  const [origin, setOrigin] = useState(null);
  const openId = APPS.find((app) => `#${app.id}` === hash)?.id;
  const wasOpened = Boolean(state?.fromHome);

  // Apps stay around once opened, so music keeps playing on the home screen.
  if (openId && !used.includes(openId)) setUsed([...used, openId]);

  useVisibleArea(pageRef);

  function open(id, button) {
    const { x, y, width, height } = button.getBoundingClientRect();
    setOrigin(`${x + width / 2}px ${y + height / 2}px`);
    navigate(`/#${id}`, { state: { fromHome: true } });
  }

  function goHome() {
    if (wasOpened) navigate(-1);
    else navigate('/', { replace: true });
  }

  useEffect(() => {
    if (!openId) return undefined;
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented || isTyping(event.target)) return;
      if (wasOpened) navigate(-1);
      else navigate('/', { replace: true });
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [openId, wasOpened, navigate]);

  return (
    <div className="mac is-active phone" ref={pageRef}>
      <img className="mac-wallpaper" src={wallpaper} alt="" draggable="false" />
      <HomeScreen isActive={!openId} unread={used.includes('messages') ? 0 : GREETING.length} onOpen={open} />
      {APPS.filter((app) => used.includes(app.id)).map((app) => (
        <AppScreen key={app.id} app={app} isOpen={app.id === openId} origin={origin} onHome={goHome} />
      ))}
      <StatusBar />
      <Notification
        isCleared={used.length > 0}
        onClear={() => {}}
        onOpen={() => open('messages', pageRef.current.querySelector('[data-app="messages"]'))}
      />
    </div>
  );
}
