import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import HomePage from './HomePage';

const OldSite = lazy(() => import('./pages/OldSite'));

export default function App() {
  return (
    <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="*" element={<OldSite />} />
      </Routes>
    </Suspense>
  );
}
