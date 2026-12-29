import { Routes, Route } from 'react-router-dom';
import catCursor from '../assets/cursor/catcursor1-48.png';
import catCursorHover from '../assets/cursor/catcursor2-48.png';
import Archive from './Archive';
import Fun from './Fun';
import Home from './Home';
import MusicArchive from './MusicArchive';
import Research from './Research';
import '../index.css';
import '../App.css';

document.documentElement.style.setProperty('--cursor-image', `url(${catCursor}) 24 24`);
document.documentElement.style.setProperty('--cursor-image-hover', `url(${catCursorHover}) 24 24`);

export default function OldSite() {
  return (
    <Routes>
      <Route path="/old" element={<Home />} />
      <Route path="/research" element={<Research />} />
      <Route path="/fun" element={<Fun />} />
      <Route path="/archive" element={<Archive />} />
      <Route path="/archive/music" element={<MusicArchive />} />
    </Routes>
  );
}
