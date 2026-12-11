import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import PropTypes from 'prop-types';
import './CatPet.css';

// The cat's box is 64×48; its feet touch the ground at (32, 46).
const FOOT_X = 32;
const FOOT_Y = 46;
const WALK_SPEED = 150; // px per second
const RUN_SPEED = 380;
const RUN_DISTANCE = 220; // farther than this, it runs
const START_DISTANCE = 40; // the cursor has to get this far away before it gets up
const SIDE_GAP = 38; // it sits this far beside the cursor
const NAP_AFTER = 9000; // ms of a still cursor before it naps
const STARTLE_MS = 450;

// A tube: a thick dark stroke under a thinner white one.
const Tube = ({ d, className }) => (
  <g className={className}>
    <path d={d} className="cat-tube-out" />
    <path d={d} className="cat-tube-in" />
  </g>
);
Tube.propTypes = { d: PropTypes.string.isRequired, className: PropTypes.string };

// A front-facing head, drawn in a 32×30 box like Mily and the cat cursor.
const Head = ({ transform, eyes }) => (
  <g transform={transform}>
    <path
      className="cat-fill"
      d="M5 26 C2.5 22 2.5 17 4 13 L3.5 3.5 L11 8.5 C14 7.6 18 7.6 21 8.5 L28.5 3.5 L28 13 C29.5 17 29.5 22 27 26 C23 29 9 29 5 26 Z"
    />
    <path className="cat-ink" d="M5.6 6.6 L5.9 10.6 L9.2 8.6 Z M26.4 6.6 L26.1 10.6 L22.8 8.6 Z" />
    {eyes === 'open' && (
      <g className="cat-blink">
        <circle className="cat-ink" cx="11.5" cy="17" r="1.7" />
        <circle className="cat-ink" cx="20.5" cy="17" r="1.7" />
      </g>
    )}
    {eyes === 'happy' && (
      <path className="cat-line" d="M9.5 17.8 Q11.5 14.8 13.5 17.8 M18.5 17.8 Q20.5 14.8 22.5 17.8" />
    )}
    {eyes === 'closed' && (
      <path className="cat-line" d="M9.5 17 Q11.5 19 13.5 17 M18.5 17 Q20.5 19 22.5 17" />
    )}
    <path className="cat-line" d="M14 20.6 Q15 21.9 16 20.6 Q17 21.9 18 20.6" />
    <path className="cat-line cat-whisker" d="M3 18.5 L-1.5 17.6 M3 21 L-1.5 21.8 M29 18.5 L33.5 17.6 M29 21 L33.5 21.8" />
  </g>
);
Head.propTypes = { transform: PropTypes.string.isRequired, eyes: PropTypes.string.isRequired };

const CatSprite = ({ pose, eyes }) => {
  if (pose === 'sleep') {
    return (
      <>
        <ellipse className="cat-fill" cx="30" cy="36.5" rx="17" ry="7.5" />
        <Tube d="M15 40 C19 45.5 33 45.5 44 43" />
        <Head transform="translate(33 15) scale(0.62)" eyes="closed" />
      </>
    );
  }
  if (pose === 'sit') {
    return (
      <>
        <path
          className="cat-fill"
          d="M15 44 C12 37 15 30 23 27 C27 25.5 29 22 31 19 L41 19 C43.5 26 43.5 36 42 44 Z"
        />
        <path className="cat-line" d="M17.5 41 C18.5 35 24.5 32.5 28 36.5 M34 34 L34 44 M38.5 34 L38.5 44" />
        <Tube d="M17 42.5 C23 46.5 37 46.5 46 43" />
        <Head transform="translate(26 1) scale(0.7)" eyes={eyes} />
      </>
    );
  }
  // walk / run
  return (
    <>
      <Tube className="cat-leg cat-leg-b" d="M21 32 L21 43" />
      <Tube className="cat-leg cat-leg-a" d="M37 32 L37 43" />
      <Tube className="cat-tail" d="M17 29 C10 28 7 22 8.5 15 C9.3 11.5 12.5 11 13 14" />
      <Tube className="cat-leg cat-leg-a" d="M16 32 L16 43" />
      <Tube className="cat-leg cat-leg-b" d="M42 32 L42 43" />
      <g className="cat-torso">
        <ellipse className="cat-fill" cx="29" cy="30" rx="15" ry="8" />
        <Head transform="translate(35 8) scale(0.66)" eyes={eyes} />
      </g>
    </>
  );
};
CatSprite.propTypes = { pose: PropTypes.string.isRequired, eyes: PropTypes.string.isRequired };

/**
 * A little cat that sits by `anchorRef` until the cursor moves,
 * then trots after it, sits beside it, and naps when it stays still.
 */
const CatPet = ({ anchorRef }) => {
  const catRef = useRef(null);
  const hoverRef = useRef(false);
  const [pose, setPose] = useState('sit'); // sit | walk | run | sleep
  const [facing, setFacing] = useState(-1); // 1 = right, -1 = left (starts facing the portrait)
  const [startled, setStartled] = useState(false);
  const [petted, setPetted] = useState(false);
  const [hearts, setHearts] = useState([]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pos = { x: 0, y: 0 };
    let placed = false;
    let pointer = null; // last cursor position, viewport coords
    let lastMove = 0;
    let moving = false;
    let wakeAt = 0;
    let curPose = 'sit';
    let curFacing = -1;
    let frame = 0;
    let last = performance.now();

    // Keep the whole 64px sprite on screen so it never adds a scrollbar.
    const clampX = (x) => {
      const half = 64 - FOOT_X + 4;
      return Math.min(window.scrollX + document.documentElement.clientWidth - half, Math.max(window.scrollX + half, x));
    };
    const draw = () => {
      const el = catRef.current;
      if (el) {
        el.style.transform = `translate(${pos.x - FOOT_X}px, ${pos.y - FOOT_Y}px)`;
        el.style.visibility = 'visible';
      }
    };
    const setP = (p) => {
      if (p !== curPose) {
        curPose = p;
        setPose(p);
      }
    };
    const setF = (f) => {
      if (f !== curFacing) {
        curFacing = f;
        setFacing(f);
      }
    };

    // Sit just to the right of the portrait, on its baseline.
    const sitByAnchor = () => {
      const el = anchorRef.current;
      if (!el) return false;
      const r = el.getBoundingClientRect();
      pos.x = clampX(r.right + window.scrollX + 6);
      pos.y = r.bottom + window.scrollY - 2;
      draw();
      return true;
    };

    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!placed) {
        placed = sitByAnchor();
        return;
      }
      // Being petted: stop and sit still.
      if (hoverRef.current) {
        if (moving) {
          moving = false;
          setP('sit');
        }
        return;
      }
      if (!pointer || now < wakeAt) return;

      const pageX = pointer.x + window.scrollX;
      const pageY = pointer.y + window.scrollY;
      const side = pageX >= pos.x ? 1 : -1;
      const goalX = clampX(pageX - side * SIDE_GAP);
      const goalY = Math.min(window.scrollY + window.innerHeight - 4, Math.max(window.scrollY + 50, pageY + 26));
      const dx = goalX - pos.x;
      const dy = goalY - pos.y;
      const dist = Math.hypot(dx, dy);

      if (!moving && dist > START_DISTANCE) moving = true;

      if (moving) {
        if (dist < 3) {
          moving = false;
          setF(side);
          setP('sit');
          return;
        }
        const speed = dist > RUN_DISTANCE ? RUN_SPEED : WALK_SPEED;
        const step = Math.min(dist, speed * dt);
        pos.x += (dx / dist) * step;
        pos.y += (dy / dist) * step;
        if (Math.abs(dx) > 2) setF(dx > 0 ? 1 : -1);
        setP(dist > RUN_DISTANCE ? 'run' : 'walk');
        draw();
      } else if (curPose === 'sit' && now - lastMove > NAP_AFTER) {
        setP('sleep');
      }
    };

    const onMove = (e) => {
      pointer = { x: e.clientX, y: e.clientY };
      const now = performance.now();
      lastMove = now;
      if (curPose === 'sleep') {
        setP('sit');
        setStartled(true);
        wakeAt = now + STARTLE_MS;
        setTimeout(() => setStartled(false), STARTLE_MS + 150);
      }
    };
    const onResize = () => {
      if (!pointer) sitByAnchor();
    };

    if (!reduced) {
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerdown', onMove, { passive: true });
    }
    window.addEventListener('resize', onResize);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      window.removeEventListener('resize', onResize);
    };
  }, [anchorRef]);

  const pet = () => {
    const id = Date.now() + Math.random();
    setHearts((h) => [...h, id]);
    setTimeout(() => setHearts((h) => h.filter((x) => x !== id)), 1000);
  };

  const eyes = petted ? 'happy' : 'open';
  const sprite = (
    <div
      ref={catRef}
      className={`cat-pet cat-${pose}`}
      onPointerEnter={() => {
        hoverRef.current = true;
        setPetted(true);
      }}
      onPointerLeave={() => {
        hoverRef.current = false;
        setPetted(false);
      }}
      onClick={pet}
      title="pet the cat"
    >
      <svg
        className="cat-svg"
        viewBox="0 0 64 48"
        width="64"
        height="48"
        style={{ transform: `scaleX(${facing})` }}
        aria-hidden="true"
      >
        <CatSprite pose={pose === 'run' ? 'walk' : pose} eyes={eyes} />
      </svg>
      {pose === 'sleep' && (
        <span className="cat-zzz" style={{ left: facing === 1 ? '78%' : '22%' }}>
          <i>z</i>
          <i>z</i>
        </span>
      )}
      {startled && <span className="cat-bubble">!</span>}
      {hearts.map((id) => (
        <span key={id} className="cat-heart">♥</span>
      ))}
    </div>
  );

  return createPortal(sprite, document.body);
};

CatPet.propTypes = {
  anchorRef: PropTypes.shape({ current: PropTypes.any }).isRequired,
};

export default CatPet;
