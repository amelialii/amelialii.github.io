import { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import Bubble from '../bubbles/Bubble';
import { BOBA, CATS } from '../bubbles/words';
import Desktop from '../desktop/Desktop';
import { createDeskView } from './deskView.js';
import './desk.css';

const FADE_MS = 300;

export default function DeskPage({ onOpenChange }) {
  const containerRef = useRef(null);
  const desktopRef = useRef(null);
  const viewRef = useRef(null);
  const catsRef = useRef(null);
  const bobaRef = useRef(null);
  const [stage, setStage] = useState('loading');

  const paintScreen = useCallback(async () => {
    const pictures = await desktopRef.current?.paint();
    if (pictures) viewRef.current?.paintScreen(pictures);
  }, []);

  const followDesk = useCallback((boxes) => {
    for (const [spot, box] of [[catsRef.current, boxes.cats], [bobaRef.current, boxes.boba]]) {
      if (!spot) continue;
      Object.entries(box).forEach(([side, pixels]) => { spot.style[side] = `${pixels}px`; });
    }
  }, []);

  const openLaptop = useCallback(() => {
    setStage('zooming');
    onOpenChange(true);
    viewRef.current.open();
  }, [onOpenChange]);

  const showDesktopOnly = useCallback(() => {
    viewRef.current?.dispose();
    viewRef.current = null;
    setStage('desktop-only');
    onOpenChange(true);
  }, [onOpenChange]);

  useEffect(() => {
    const loading = new AbortController();
    createDeskView(containerRef.current, {
      signal: loading.signal,
      onLaptopClick: openLaptop,
      onOpened: () => setStage('desktop'),
      onClosed: () => {
        setStage('desk');
        onOpenChange(false);
      },
      onDeskMove: followDesk,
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
  }, [paintScreen, openLaptop, followDesk, showDesktopOnly, onOpenChange]);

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
      <Bubble ref={catsRef} className="desk-bubble" {...CATS} />
      <Bubble ref={bobaRef} className="desk-bubble" {...BOBA} />
      <button type="button" className="desk-open" disabled={stage !== 'desk'} onClick={openLaptop}>
        Open the laptop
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

DeskPage.propTypes = { onOpenChange: PropTypes.func.isRequired };
