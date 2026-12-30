import { memo, useState } from 'react';
import PropTypes from 'prop-types';
import Glyph from '../glyphs';
import SearchField from '../SearchField';
import { GROUPS } from './people';
import { useMilly } from './useMilly';
import './contacts.css';

const ME = GROUPS[0].people[0];

function matches({ name, role, fields }, query) {
  return [name, role, ...fields.map((field) => field.value)].join(' ').toLowerCase().includes(query);
}

function Face({ person }) {
  return (
    <span className={`contacts-face ${person.isInset ? 'is-inset' : ''}`} style={{ background: person.faceColor }}>
      <img src={person.face} alt="" draggable="false" />
    </span>
  );
}

Face.propTypes = {
  person: PropTypes.shape({
    face: PropTypes.string.isRequired,
    faceColor: PropTypes.string.isRequired,
    isInset: PropTypes.bool,
  }).isRequired,
};

function Contacts({ openApp }) {
  const { isReplying, send } = useMilly();
  const [person, setPerson] = useState(ME);
  const [search, setSearch] = useState('');
  const [isListOpen, setIsListOpen] = useState(false);
  const query = search.trim().toLowerCase();
  const groups = GROUPS
    .map((group) => ({ ...group, people: group.people.filter((item) => matches(item, query)) }))
    .filter((group) => group.people.length > 0);

  function select(item) {
    setPerson(item);
    setIsListOpen(false);
  }

  function askMilly() {
    send(person.question);
    openApp('messages');
  }

  return (
    <div className={`contacts ${isListOpen ? 'is-list-open' : ''}`}>
      <div className="mac-list">
        <div className="mac-list-top" data-drag />
        <SearchField label="Search contacts" value={search} onChange={setSearch} />
        <div className="contacts-people">
          {groups.map(({ heading, people }) => (
            <section key={heading ?? ME.id}>
              {heading && <h2>{heading}</h2>}
              {people.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`contacts-row ${item === person ? 'is-selected' : ''}`}
                  aria-current={item === person ? 'true' : undefined}
                  onClick={() => select(item)}
                >
                  <Face person={item} />
                  <span>
                    <strong>{item.name}</strong>
                    <small>{item.note ?? item.role}</small>
                  </span>
                </button>
              ))}
            </section>
          ))}
          {groups.length === 0 && <p className="mac-list-empty">No Results</p>}
        </div>
      </div>
      <article className="mac-detail contacts-card" style={{ background: person.card }}>
        <header data-drag>
          <button type="button" className="mac-back" aria-label="All contacts" onClick={() => setIsListOpen(true)}>
            <Glyph name="back" />
          </button>
        </header>
        <div key={person.id} className="contacts-details">
          <Face person={person} />
          <h1>{person.name}</h1>
          <p>{person.role}</p>
          <div className="contacts-actions">
            {person === ME && (
              <button type="button" aria-label="Message Milly" onClick={() => openApp('messages')}>
                <Glyph name="message" />
              </button>
            )}
            {person.fields.filter((field) => field.href).map(({ label, href }) => (
              <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label}><Glyph name={label} /></a>
            ))}
            {person.question && (
              <button type="button" className="is-wide" disabled={isReplying} onClick={askMilly}>
                <Glyph name="message" />Ask Milly about this
              </button>
            )}
          </div>
          <dl>
            {person.fields.map(({ label, value, href }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{href ? <a href={href} target="_blank" rel="noreferrer">{value}</a> : value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </article>
    </div>
  );
}

Contacts.propTypes = { openApp: PropTypes.func.isRequired };

export default memo(Contacts);
