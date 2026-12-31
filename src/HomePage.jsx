import { lazy, Suspense, useState, useSyncExternalStore } from 'react';
import deskPoster from './desk/assets/poster.webp';
import './home.css';

const DeskPage = lazy(() => import('./desk/DeskPage'));
const PhonePage = lazy(() => import('./phone/PhonePage'));

const roomForDesk = window.matchMedia('(min-width: 800px) and (min-height: 480px)');

function subscribe(onChange) {
  roomForDesk.addEventListener('change', onChange);
  return () => roomForDesk.removeEventListener('change', onChange);
}

export default function HomePage() {
  const hasRoomForDesk = useSyncExternalStore(subscribe, () => roomForDesk.matches);
  const [isLaptopOpen, setIsLaptopOpen] = useState(false);
  const isDesk = hasRoomForDesk || isLaptopOpen;
  return (
    <>
      {isDesk && <img className="desk-poster" src={deskPoster} alt="" draggable="false" />}
      <Suspense fallback={null}>
        {isDesk ? <DeskPage onOpenChange={setIsLaptopOpen} /> : <PhonePage />}
      </Suspense>
    </>
  );
}
