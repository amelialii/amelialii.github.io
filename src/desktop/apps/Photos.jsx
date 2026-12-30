import { memo, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { VSCO_GALLERY } from '../../links';
import Glyph from '../glyphs';
import './photos.css';

const files = import.meta.glob('../../assets/photos/*.{jpg,jpeg,png,webp,avif}', {
  eager: true, query: '?url', import: 'default',
});
const PHOTOS = Object.values(files).map((url, i) => ({ url, label: `Photo ${i + 1}` }));

function Viewer({ index, onSelect, onClose }) {
  const ref = useRef(null);
  const photo = PHOTOS[index];

  useEffect(() => { ref.current.focus({ preventScroll: true }); }, []);

  function onKeyDown(event) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (move) onSelect(Math.min(PHOTOS.length - 1, Math.max(0, index + move)));
    else if (event.key === 'Escape') onClose();
    else return;
    event.preventDefault();
  }

  return (
    <div className="photos-viewer" ref={ref} tabIndex={-1} onKeyDown={onKeyDown}>
      <div className="photos-stage">
        <button type="button" aria-label="Previous photo" disabled={index === 0} onClick={() => onSelect(index - 1)}>
          <Glyph name="back" />
        </button>
        <img src={photo.url} alt={photo.label} draggable="false" />
        <button
          type="button"
          aria-label="Next photo"
          disabled={index === PHOTOS.length - 1}
          onClick={() => onSelect(index + 1)}
        >
          <Glyph name="forward" />
        </button>
      </div>
      <div className="photos-strip">
        {PHOTOS.map(({ url, label }, i) => (
          <button
            key={url}
            type="button"
            className={i === index ? 'is-current' : ''}
            aria-label={label}
            aria-current={i === index ? 'true' : undefined}
            onClick={() => onSelect(i)}
          >
            <img src={url} alt="" draggable="false" />
          </button>
        ))}
      </div>
    </div>
  );
}

Viewer.propTypes = {
  index: PropTypes.number.isRequired,
  onSelect: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

function Photos() {
  const [selected, setSelected] = useState(null);
  const closeViewer = () => setSelected(null);

  return (
    <div className="photos">
      <aside className="mac-sidebar">
        <div className="mac-sidebar-top" data-drag />
        <h2>Photos</h2>
        <div className="mac-sidebar-row"><Glyph name="photos" />Library</div>
      </aside>
      <div className="photos-main">
        <header data-drag>
          {selected !== null && (
            <button type="button" className="mac-back" aria-label="Back to library" onClick={closeViewer}>
              <Glyph name="back" />
            </button>
          )}
          <div>
            <h1>Library</h1>
            {PHOTOS.length > 0 && (
              <p>{selected === null ? `${PHOTOS.length} photos` : `${selected + 1} of ${PHOTOS.length}`}</p>
            )}
          </div>
          {PHOTOS.length > 0 && (
            <a className="photos-more" href={VSCO_GALLERY} target="_blank" rel="noreferrer">See more on VSCO</a>
          )}
        </header>
        {PHOTOS.length === 0 && (
          <div className="photos-empty">
            <Glyph name="photos" />
            <h2>My photos are on VSCO</h2>
            <a href={VSCO_GALLERY} target="_blank" rel="noreferrer">Open my gallery</a>
          </div>
        )}
        {PHOTOS.length > 0 && selected === null && (
          <div className="photos-scroll">
            <div className="photos-grid">
              {PHOTOS.map(({ url, label }, i) => (
                <button key={url} type="button" aria-label={`Open ${label}`} onClick={() => setSelected(i)}>
                  <img src={url} alt="" loading="lazy" draggable="false" />
                </button>
              ))}
            </div>
          </div>
        )}
        {selected !== null && (
          <Viewer index={selected} onSelect={setSelected} onClose={closeViewer} />
        )}
      </div>
    </div>
  );
}

export default memo(Photos);
