import { lazy, Suspense, useSyncExternalStore } from 'react';
import PhonePage from './phone/PhonePage';
import './home.css';

const DeskPage = lazy(() => import('./desk/DeskPage'));

const roomForDesk = window.matchMedia('(min-width: 800px) and (min-height: 480px)');

function subscribe(onChange) {
  roomForDesk.addEventListener('change', onChange);
  return () => roomForDesk.removeEventListener('change', onChange);
}

export default function HomePage() {
  const hasRoomForDesk = useSyncExternalStore(subscribe, () => roomForDesk.matches);
  if (!hasRoomForDesk) return <PhonePage />;
  return (
    <Suspense fallback={null}>
      <DeskPage />
    </Suspense>
  );
}
