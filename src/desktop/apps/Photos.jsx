import { memo, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { VSCO_GALLERY } from '../../links';
import Glyph from '../glyphs';
import './photos.css';

const files = import.meta.glob('../../assets/photos/*.{jpg,jpeg,png,webp,avif}', {
  eager: true, query: '?url', import: 'default',
});
const feedUrl = 'https://cbulirouagjvmnsejmtb.supabase.co/functions/v1/swift-processor';
const localUrls = Object.values(files);
const SWIPE_DISTANCE = 40;
// Keep the same as the limit in supabase/functions/photos/index.ts.
const MAX_PHOTOS = 50;

function usePhotos(isVisible) {
  const [urls, setUrls] = useState(null);

  useEffect(() => {
    if (!isVisible) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let active = true;
    async function load() {
      try {
        const response = await fetch(feedUrl, { signal: controller.signal });
        if (!response.ok) throw new Error('Photos unavailable');
        const data = await response.json();
        const remote = data.filter(url => typeof url === 'string' && url.startsWith('https://'));
        if (active) setUrls(remote.length ? remote.slice(0, MAX_PHOTOS) : localUrls);
      } catch {
        if (active) setUrls(previous => previous ?? localUrls);
      } finally {
        clearTimeout(timeout);
      }
    }
    load();
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [isVisible]);

  return {
    loading: urls === null,
    photos: (urls || []).map((url, i) => ({ url, label: `Photo ${i + 1}` })),
  };
}

function Viewer({ photos, index, onSelect, onClose }) {
  const ref = useRef(null);
  const strip = useRef(null);
  const touchStart = useRef(null);
  const photo = photos[index];

  useEffect(() => { ref.current.focus({ preventScroll: true }); }, []);

  // Keep the open photo in the middle of the strip.
  useEffect(() => {
    const { left, width } = strip.current.getBoundingClientRect();
    const current = strip.current.children[index].getBoundingClientRect();
    strip.current.scrollLeft += current.left + current.width / 2 - left - width / 2;
  }, [index]);

  const step = (move) => onSelect(Math.min(photos.length - 1, Math.max(0, index + move)));

  function onTouchEnd(event) {
    const distance = event.changedTouches[0].clientX - touchStart.current;
    if (Math.abs(distance) > SWIPE_DISTANCE) step(distance < 0 ? 1 : -1);
  }

  function onKeyDown(event) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (move) step(move);
    else if (event.key === 'Escape') onClose();
    else return;
    event.preventDefault();
  }

  return (
    <div className="photos-viewer" ref={ref} tabIndex={-1} onKeyDown={onKeyDown}>
      <div
        className="photos-stage"
        onTouchStart={(event) => { touchStart.current = event.touches.length === 1 ? event.touches[0].clientX : NaN; }}
        onTouchEnd={onTouchEnd}
      >
        <button type="button" aria-label="Previous photo" disabled={index === 0} onClick={() => onSelect(index - 1)}>
          <Glyph name="back" />
        </button>
        <img src={photo.url} alt={photo.label} draggable="false" />
        <button
          type="button"
          aria-label="Next photo"
          disabled={index === photos.length - 1}
          onClick={() => onSelect(index + 1)}
        >
          <Glyph name="forward" />
        </button>
      </div>
      <div className="photos-strip" ref={strip}>
        {photos.map(({ url, label }, i) => (
          <button
            key={url}
            type="button"
            className={i === index ? 'is-current' : ''}
            aria-label={label}
            aria-current={i === index ? 'true' : undefined}
            onClick={() => onSelect(i)}
          >
            <img src={url} alt="" loading="lazy" draggable="false" />
          </button>
        ))}
      </div>
    </div>
  );
}

Viewer.propTypes = {
  photos: PropTypes.arrayOf(PropTypes.object).isRequired,
  index: PropTypes.number.isRequired,
  onSelect: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

function Photos({ isVisible = true }) {
  const { loading, photos } = usePhotos(isVisible);
  const [selectedUrl, setSelectedUrl] = useState(null);
  const selected = photos.findIndex(photo => photo.url === selectedUrl);
  const countLabel = photos.length === 1 ? '1 photo' : `${photos.length} photos`;
  const closeViewer = () => setSelectedUrl(null);
  const selectPhoto = index => setSelectedUrl(photos[index].url);

  return (
    <div className="photos">
      <aside className="mac-sidebar">
        <div className="mac-sidebar-top" data-drag />
        <h2>Photos</h2>
        <div className="mac-sidebar-row"><Glyph name="photos" />Library</div>
      </aside>
      <div className="photos-main">
        <header data-drag>
          {selected >= 0 && (
            <button type="button" className="mac-back" aria-label="Back to library" onClick={closeViewer}>
              <Glyph name="back" />
            </button>
          )}
          <div>
            <h1>Library</h1>
            {photos.length > 0 && (
              <p>{selected < 0 ? countLabel : `${selected + 1} of ${photos.length}`}</p>
            )}
          </div>
          {photos.length > 0 && (
            <a className="photos-more" href={VSCO_GALLERY} target="_blank" rel="noreferrer">See more on VSCO</a>
          )}
        </header>
        {photos.length === 0 && (
          <div className="photos-empty">
            <Glyph name="photos" />
            <h2>{loading ? 'Loading photos…' : 'My photos are on VSCO'}</h2>
            <a href={VSCO_GALLERY} target="_blank" rel="noreferrer">Open my gallery</a>
          </div>
        )}
        {photos.length > 0 && selected < 0 && (
          <div className="photos-scroll">
            <div className="photos-grid">
              {photos.map(({ url, label }, i) => (
                <button key={url} type="button" aria-label={`Open ${label}`} onClick={() => selectPhoto(i)}>
                  <img src={url} alt="" loading="lazy" draggable="false" />
                </button>
              ))}
            </div>
          </div>
        )}
        {selected >= 0 && (
          <Viewer photos={photos} index={selected} onSelect={selectPhoto} onClose={closeViewer} />
        )}
      </div>
    </div>
  );
}

Photos.propTypes = { isVisible: PropTypes.bool };

export default memo(Photos);
