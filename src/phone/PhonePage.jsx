import Bubble from '../bubbles/Bubble';
import { BOBA, CATS } from '../bubbles/words';
import { LINKS } from '../links';
import deskPicture from './desk.webp';
import './phone.css';

export default function PhonePage() {
  return (
    <main className="phone">
      <header>
        <h1>Amelia Li</h1>
        <p>CS &amp; Informatics at the University of Washington</p>
      </header>
      <div className="phone-desk">
        <img
          src={deskPicture}
          width="1200"
          height="940"
          alt="A desk with a silver laptop, two cats cuddled up, a coconut jelly milk tea and a latte in a white mug"
        />
        <Bubble className="phone-cats" {...CATS} />
        <Bubble className="phone-boba" {...BOBA} />
      </div>
      <footer>
        <p className="phone-note is-touch">Open this page on a computer to click into the laptop.</p>
        <p className="phone-note is-mouse">Make this window bigger to click into the laptop.</p>
        <nav aria-label="Links">
          {LINKS.map(({ label, href }) => <a key={label} href={href}>{label}</a>)}
        </nav>
      </footer>
    </main>
  );
}
