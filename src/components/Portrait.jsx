import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import portraitPic from '../assets/icons/portrait.svg';
import './Portrait.css';

// Eye ovals measured from portrait.svg, in its 150×150 viewBox.
const EYES = [
  { cx: 56.67, cy: 79.04, rx: 4.17, ry: 8.13 },
  { cx: 84.13, cy: 78.29, rx: 4.13, ry: 8.38 },
];
// The point between the eyes that "looks" at the cursor.
const FACE = { x: 70.4, y: 78.7 };
// How far the eyes may travel (viewBox units) before they touch the nose or brows.
const MAX_X = 2.2;
const MAX_UP = 1.6;
const MAX_DOWN = 2.4;
// Most the head tilts toward the cursor, in degrees.
const MAX_TILT = 4;

const Portrait = ({ alt, wrapRef: outerRef }) => {
  const innerRef = useRef(null);
  const wrapRef = outerRef || innerRef;
  const headRef = useRef(null);
  const lookRef = useRef(null);
  const [happy, setHappy] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let pointer = null;
    let frame = 0;

    const update = () => {
      frame = 0;
      const wrap = wrapRef.current;
      const look = lookRef.current;
      const head = headRef.current;
      if (!wrap || !look || !head) return;

      if (!pointer) {
        look.style.transform = '';
        head.style.transform = '';
        return;
      }

      const r = wrap.getBoundingClientRect();
      const scale = r.width / 150;
      const dx = pointer.x - (r.left + FACE.x * scale);
      const dy = pointer.y - (r.top + FACE.y * scale);
      const dist = Math.hypot(dx, dy) || 1;
      // Close to the face the eyes move a little; far away they go all the way.
      const reach = Math.min(1, dist / 160);
      const ux = (dx / dist) * reach;
      const uy = (dy / dist) * reach;

      look.style.transform = `translate(${ux * MAX_X}px, ${uy * (uy < 0 ? MAX_UP : MAX_DOWN)}px)`;
      if (!reduced) head.style.transform = `rotate(${ux * MAX_TILT}deg)`;
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onMove = (e) => {
      pointer = { x: e.clientX, y: e.clientY };
      schedule();
    };
    const onLeave = () => {
      pointer = null;
      schedule();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', schedule, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
    window.addEventListener('blur', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', schedule);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('blur', onLeave);
    };
  }, [wrapRef]);

  return (
    <div
      ref={wrapRef}
      className="portrait portrait-live"
      role="img"
      aria-label={alt}
      onPointerEnter={() => setHappy(true)}
      onPointerLeave={() => setHappy(false)}
    >
      <div ref={headRef} className="portrait-head">
        <img src={portraitPic} alt="" draggable="false" />
        <svg className="portrait-eyes" viewBox="0 0 150 150" aria-hidden="true">
          {/* paint over the drawn eyes so the live ones can move */}
          {EYES.map((e, i) => (
            <ellipse key={i} cx={e.cx} cy={e.cy} rx={e.rx + 1} ry={e.ry + 1} fill="#fff" />
          ))}
          <g ref={lookRef} className="portrait-look">
            {happy ? (
              EYES.map((e, i) => (
                <path
                  key={i}
                  className="portrait-happy"
                  d={`M${e.cx - e.rx - 0.6} ${e.cy + 1.5} Q${e.cx} ${e.cy - 6} ${e.cx + e.rx + 0.6} ${e.cy + 1.5}`}
                />
              ))
            ) : (
              <g className="portrait-blink">
                {EYES.map((e, i) => (
                  <ellipse key={i} cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill="#000" />
                ))}
              </g>
            )}
          </g>
        </svg>
      </div>
    </div>
  );
};

Portrait.propTypes = {
  alt: PropTypes.string.isRequired,
  wrapRef: PropTypes.oneOfType([PropTypes.func, PropTypes.shape({ current: PropTypes.any })]),
};

export default Portrait;
