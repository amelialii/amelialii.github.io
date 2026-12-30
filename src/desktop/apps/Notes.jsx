import { Fragment, memo, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import Glyph from '../glyphs';
import SearchField from '../SearchField';
import { NOTES_SITE, loadNotes, loadText, useClassNotes } from './classNotes';
import { toPreview } from './noteMarkdown';
import './notes.css';

function Row({ note, text, isSelected, onOpen }) {
  const ref = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadText(note.id);
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [note.id]);

  return (
    <button
      ref={ref}
      type="button"
      className={`notes-row ${isSelected ? 'is-selected' : ''}`}
      aria-current={isSelected ? 'true' : undefined}
      onClick={() => onOpen(note)}
    >
      <strong>{note.title}</strong>
      <span>{text === undefined ? '' : toPreview(text)}</span>
    </button>
  );
}

Row.propTypes = {
  note: PropTypes.shape({ id: PropTypes.string.isRequired, title: PropTypes.string.isRequired }).isRequired,
  text: PropTypes.string,
  isSelected: PropTypes.bool.isRequired,
  onOpen: PropTypes.func.isRequired,
};

function DidNotLoad({ what, href, onRetry }) {
  return (
    <div className="notes-failed" role="alert">
      <p>{what} didn&apos;t load.</p>
      <button type="button" onClick={onRetry}>Try Again</button>
      <a href={href} target="_blank" rel="noreferrer">Open on my notes site</a>
    </div>
  );
}

DidNotLoad.propTypes = {
  what: PropTypes.string.isRequired,
  href: PropTypes.string.isRequired,
  onRetry: PropTypes.func.isRequired,
};

function Notes() {
  const { notes, pages, NoteText, hasFailed } = useClassNotes();
  const [opened, setOpened] = useState(null);
  const [search, setSearch] = useState('');
  const [isListOpen, setIsListOpen] = useState(false);
  const listRef = useRef(null);
  const pageRef = useRef(null);

  const note = opened?.note ?? notes?.[0];
  const page = pages[note?.id] ?? {};
  const hasText = page.text !== undefined;
  const query = search.trim().toLowerCase();

  useEffect(() => { if (!notes) loadNotes(); }, [notes]);

  useEffect(() => { if (note) loadText(note.id); }, [note]);

  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector('.is-selected');
    if (!row) return;
    const above = row.offsetTop - list.scrollTop;
    const below = above + row.offsetHeight - list.clientHeight;
    list.scrollTop += Math.min(0, above) || Math.max(0, below);
  }, [note, query]);

  useEffect(() => {
    if (!hasText || !opened?.heading) return;
    const heading = pageRef.current.querySelector(`[data-heading="${CSS.escape(opened.heading)}"]`);
    if (heading) pageRef.current.scrollTop = heading.offsetTop;
  }, [opened, hasText]);

  if (!notes) {
    return (
      <div className="notes is-empty" data-drag>
        {hasFailed
          ? <DidNotLoad what="My notes" href={NOTES_SITE} onRetry={loadNotes} />
          : <p className="notes-loading">Loading notes…</p>}
      </div>
    );
  }

  const folders = [...new Set(notes.map((item) => item.folder))];
  const inFolder = (name) => notes.filter((item) => item.folder === name);
  const listed = query ? notes.filter((item) => item.title.toLowerCase().includes(query)) : inFolder(note.folder);
  const headingAt = (i) => (query ? listed[i]?.folder : listed[i]?.section);

  function open(next, heading) {
    setOpened({ note: next, heading });
    setIsListOpen(false);
  }

  function openFolder(name) {
    setOpened({ note: inFolder(name)[0] });
    setSearch('');
  }

  function followLink(event) {
    const link = event.target.closest('a');
    const target = link && notes.find((item) => item.url === link.href.split('#')[0]);
    if (!target || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    open(target, decodeURIComponent(link.hash.slice(1)));
  }

  return (
    <div className={`notes ${isListOpen ? 'is-list-open' : ''}`}>
      <aside className="mac-sidebar">
        <div className="mac-sidebar-top" data-drag />
        <h2>Class notes</h2>
        {folders.map((name) => {
          const isSelected = !query && name === note.folder;
          return (
            <button
              key={name}
              type="button"
              className={`notes-folder ${isSelected ? 'is-selected' : ''}`}
              aria-current={isSelected ? 'true' : undefined}
              onClick={() => openFolder(name)}
            >
              <Glyph name="folder" /><span>{name}</span><small>{inFolder(name).length}</small>
            </button>
          );
        })}
      </aside>
      <div className="mac-list">
        <header data-drag>
          <h1>{query ? 'All Notes' : note.folder}</h1>
          <p>{listed.length} {query ? 'found' : 'notes'}</p>
          <select aria-label="Folder" value={note.folder} onChange={(event) => openFolder(event.target.value)}>
            {folders.map((name) => <option key={name}>{name}</option>)}
          </select>
        </header>
        <SearchField label="Search notes" value={search} onChange={setSearch} />
        <div key={query || note.folder} ref={listRef} className="notes-rows">
          {listed.map((item, i) => (
            <Fragment key={item.id}>
              {headingAt(i) && headingAt(i) !== headingAt(i - 1) && <h2>{headingAt(i)}</h2>}
              <Row note={item} text={pages[item.id]?.text} isSelected={item === note} onOpen={open} />
            </Fragment>
          ))}
          {listed.length === 0 && <p className="mac-list-empty">No Results</p>}
        </div>
      </div>
      <article className="mac-detail notes-page">
        <header data-drag>
          <button type="button" className="mac-back" aria-label="All notes" onClick={() => setIsListOpen(true)}>
            <Glyph name="back" />
          </button>
          <a href={note.url} target="_blank" rel="noreferrer">Open on my notes site</a>
        </header>
        <div key={note.id} ref={pageRef} className="notes-paper" onClick={followLink}>
          <p className="notes-place">{[note.folder, note.section].filter(Boolean).join(', ')}</p>
          <h1>{note.title}</h1>
          {page.hasFailed && <DidNotLoad what="This note" href={note.url} onRetry={() => loadText(note.id)} />}
          {hasText && <NoteText note={note} notes={notes} text={page.text} />}
        </div>
      </article>
    </div>
  );
}

export default memo(Notes);
