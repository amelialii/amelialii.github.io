import PropTypes from 'prop-types';
import Bubble from '../bubbles/Bubble';
import { BOBA, CATS, LAPTOP } from '../bubbles/words';
import { APPS } from '../desktop/apps';
import { ME } from '../desktop/apps/me';
import { LINKS } from '../links';
import deskPicture from './desk.webp';
import gitHubIcon from './icons/github.svg';
import linkedInIcon from './icons/linkedin.svg';
import mailIcon from './icons/mail.svg';
import musicIcon from './icons/music.svg';
import xIcon from './icons/x.svg';

const WIDGET_APP = 'contacts';
const LINK_APPS = {
  LinkedIn: { name: 'LinkedIn', icon: linkedInIcon },
  GitHub: { name: 'GitHub', icon: gitHubIcon },
  X: { name: 'X', icon: xIcon },
  Email: { name: 'Mail', icon: mailIcon },
};
// These look different on an iPhone than on a Mac.
const PHONE_ICONS = { music: musicIcon };

export default function HomeScreen({ isActive, unread, onOpen }) {
  return (
    <main className="phone-home" inert={isActive ? undefined : ''}>
      <h1 className="phone-title">Amelia Li</h1>
      <section className="phone-desk" aria-label="My desk">
        <div className="phone-widget">
          <div className="phone-picture">
            <img
              src={deskPicture}
              width="1200"
              height="940"
              alt="A desk with a silver laptop, two cats cuddled up, a coconut jelly milk tea, wired earbuds and a latte in a white mug"
              draggable="false"
            />
            <Bubble className="phone-laptop" {...LAPTOP} />
            <Bubble className="phone-cats" {...CATS} />
            <Bubble className="phone-boba" {...BOBA} />
          </div>
        </div>
        <span className="phone-label" aria-hidden="true">My Desk</span>
      </section>
      <div className="phone-grid">
        <button type="button" className="phone-me" onClick={(event) => onOpen(WIDGET_APP, event.currentTarget)}>
          <span className="phone-widget">
            <img src={ME.face} alt="" draggable="false" />
            <strong>{ME.name}</strong>
            <span>CS + Informatics, UW</span>
          </span>
          <span className="phone-label">Contacts</span>
        </button>
        {LINKS.map(({ label, href }) => (
          <a key={label} className="phone-icon" href={href} target="_blank" rel="noreferrer">
            <img src={LINK_APPS[label].icon} alt="" draggable="false" />
            <span className="phone-label">{LINK_APPS[label].name}</span>
          </a>
        ))}
      </div>
      <nav className="phone-dock" aria-label="Dock">
        {APPS.filter((app) => app.id !== WIDGET_APP).map(({ id, name, icon }) => {
          const badge = id === 'messages' ? unread : 0;
          return (
            <button
              key={id}
              type="button"
              className="phone-icon"
              data-app={id}
              aria-label={badge ? `${name}, ${badge} unread` : name}
              onClick={(event) => onOpen(id, event.currentTarget)}
            >
              <img src={PHONE_ICONS[id] ?? icon} alt="" draggable="false" />
              {badge > 0 && <span className="phone-badge">{badge}</span>}
            </button>
          );
        })}
      </nav>
    </main>
  );
}

HomeScreen.propTypes = {
  isActive: PropTypes.bool.isRequired,
  unread: PropTypes.number.isRequired,
  onOpen: PropTypes.func.isRequired,
};
