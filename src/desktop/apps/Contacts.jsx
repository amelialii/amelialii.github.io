import { memo, useState } from 'react';
import PropTypes from 'prop-types';
import Glyph from '../glyphs';
import { EXPERIENCE, ME } from './me';
import './contacts.css';

function Fields({ fields }) {
  return (
    <dl className="contacts-fields">
      {fields.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

Fields.propTypes = {
  fields: PropTypes.arrayOf(PropTypes.shape({
    label: PropTypes.string.isRequired,
    value: PropTypes.string.isRequired,
  })).isRequired,
};

function Contacts() {
  const [openJob, setOpenJob] = useState(null);

  return (
    <div className="contacts">
      <div className="contacts-top" data-drag />
      <div className="contacts-scroll">
        <div className="contacts-me">
          <img className="contacts-face" src={ME.face} alt="" draggable="false" />
          <h1>{ME.name}</h1>
          <p>{ME.role}</p>
          <div className="contacts-actions">
            {ME.links.map(({ label, href }) => (
              <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label}><Glyph name={label} /></a>
            ))}
          </div>
          <div className="contacts-group contacts-intro">
            <h2>Hi! 👋 I&apos;m Amelia</h2>
            <p>
              🎓 I&apos;m a fourth-year CS and Informatics student at the University of Washington with a love for
              building thoughtful, user-centered tech. I&apos;m a builder of everything from practical tools to
              wonderfully questionable side projects, and I thrive at the intersection of software engineering and
              product thinking.
            </p>
            <p>
              💡 Outside of code, you&apos;ll probably catch me rewatching <i>Hamilton</i> or <i>SIX</i>, and I firmly
              believe they make the best background music for working and debugging.
            </p>
          </div>
        </div>
        <section className="contacts-experience">
          <h2>Experience</h2>
          <ul className="contacts-group">
            {EXPERIENCE.map(({ id, name, role, dates, logo, logoColor, isInset, fields }) => {
              const isOpen = openJob === id;
              return (
                <li key={id}>
                  <button
                    type="button"
                    className="contacts-job"
                    aria-expanded={isOpen}
                    onClick={() => setOpenJob(isOpen ? null : id)}
                  >
                    <span className={`contacts-logo ${isInset ? 'is-inset' : ''}`} style={{ background: logoColor }}>
                      <img src={logo} alt="" draggable="false" />
                    </span>
                    <span className="contacts-job-text">
                      <strong>{name}</strong>
                      <span>{role}</span>
                      <small>{dates}</small>
                    </span>
                    <Glyph name="forward" />
                  </button>
                  {isOpen && <Fields fields={fields} />}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

export default memo(Contacts);
