import { forwardRef, useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import './catLink.css';

const INSTAGRAM = 'https://www.instagram.com/ethanandkevin';

const CatLink = forwardRef(function CatLink({ className }, ref) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnEscape = (event) => { if (event.key === 'Escape') setIsOpen(false); };
    const closeOutside = (event) => { if (!event.target.closest('.cat-link')) setIsOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('pointerdown', closeOutside);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('pointerdown', closeOutside);
    };
  }, [isOpen]);

  return (
    <div className={`cat-link ${className}`} ref={ref}>
      <button
        type="button"
        className="cat-link-cats"
        aria-label="Say hi to the cats"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      />
      {isOpen && (
        <a className="cat-link-bubble" href={INSTAGRAM} target="_blank" rel="noreferrer">
          <strong>Ethan &amp; Kevin</strong>
          <span>See us on Instagram</span>
        </a>
      )}
    </div>
  );
});

CatLink.propTypes = { className: PropTypes.string.isRequired };

export default CatLink;
