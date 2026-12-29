import { useCallback, useEffect, useRef, useState } from 'react';
import CatLink from '../cats/CatLink';
import Desktop from '../desktop/Desktop';
import { createDeskView } from './deskView.js';
import './desk.css';

const FADE_MS = 300;

export default function DeskPage() {
  const containerRef = useRef(null);
  const desktopRef = useRef(null);
  const viewRef = useRef(null);
  const catsRef = useRef(null);
  const [stage, setStage] = useState('loading');

  const paintScreen = useCallback(async () => {
    const pictures = await desktopRef.current?.paint();
    if (pictures) viewRef.current?.paintScreen(pictures);
  }, []);

  const followCats = useCallback((box) => {
    if (!catsRef.current) return;
    Object.entries(box).forEach(([side, pixels]) => { catsRef.current.style[side] = `${pixels}px`; });
  }, []);

  const openLaptop = useCallback(() => {
    setStage('zooming');
    viewRef.current.open();
  }, []);

  const showDesktopOnly = useCallback(() => {
    viewRef.current?.dispose();
    viewRef.current = null;
    setStage('desktop-only');
  }, []);

  useEffect(() => {
    const loading = new AbortController();
    createDeskView(containerRef.current, {
      signal: loading.signal,
      onLaptopClick: openLaptop,
      onOpened: () => setStage('desktop'),
      onClosed: () => setStage('desk'),
      onCatsMove: followCats,
      onContextLost: showDesktopOnly,
    }).then(async (view) => {
      if (loading.signal.aborted) {
        view.dispose();
        return;
      }
      viewRef.current = view;
      await paintScreen();
      if (!loading.signal.aborted) setStage('desk');
    }).catch((error) => {
      if (loading.signal.aborted) return;
      console.error('The 3D desk could not start', error);
      showDesktopOnly();
    });
    return () => {
      loading.abort();
      viewRef.current?.dispose();
      viewRef.current = null;
    };
  }, [paintScreen, openLaptop, followCats, showDesktopOnly]);

  useEffect(() => {
    window.addEventListener('resize', paintScreen);
    return () => window.removeEventListener('resize', paintScreen);
  }, [paintScreen]);

  const leaveDesktop = useCallback(async () => {
    await paintScreen();
    setStage('zooming');
    setTimeout(() => viewRef.current?.close(), FADE_MS);
  }, [paintScreen]);

  const isDesktop = stage === 'desktop' || stage === 'desktop-only';
  return (
    <div className={`desk is-${stage}`} style={{ '--desktop-fade': `${FADE_MS}ms` }}>
      <h1 className="desk-title">Amelia Li</h1>
      <div className="desk-scene" ref={containerRef} aria-hidden="true" />
      <CatLink ref={catsRef} className="desk-cats" />
      <button type="button" className="desk-hint" disabled={stage !== 'desk'} onClick={openLaptop}>
        Click the laptop
      </button>
      <Desktop
        ref={desktopRef}
        isActive={isDesktop}
        onLeave={stage === 'desktop-only' ? undefined : leaveDesktop}
        onClockChange={paintScreen}
      />
    </div>
  );
}
