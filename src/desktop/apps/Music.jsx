import { memo, useEffect, useRef, useState } from 'react';
import { musicTitle, tracks } from '../../sections/music/musicData';
import Glyph from '../glyphs';
import './music.css';

const formatSeconds = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const randomOther = (current) => {
  const others = tracks.map((_, i) => i).filter((i) => i !== current);
  return others[Math.floor(Math.random() * others.length)];
};

function usePlayer() {
  const audioRef = useRef(null);
  const [current, setCurrent] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [progress, setProgress] = useState({ time: 0, duration: 0 });

  useEffect(() => { audioRef.current.volume = volume; }, [volume]);

  function play(index) {
    const audio = audioRef.current;
    if (index !== current) {
      audio.src = tracks[index].src;
      setProgress({ time: 0, duration: 0 });
      setCurrent(index);
    }
    audio.play().catch(() => setIsPlaying(false));
  }

  function step(direction) {
    if (isShuffled) play(randomOther(current));
    else play(((current ?? -direction) + direction + tracks.length) % tracks.length);
  }

  return {
    current,
    isPlaying,
    isShuffled,
    progress,
    volume,
    setVolume,
    play,
    step,
    toggle: () => (isPlaying ? audioRef.current.pause() : play(current ?? 0)),
    toggleShuffle: () => setIsShuffled((on) => !on),
    startShuffled() {
      setIsShuffled(true);
      play(randomOther(current));
    },
    seek: (time) => { audioRef.current.currentTime = time; },
    audioProps: {
      ref: audioRef,
      onPlay: () => setIsPlaying(true),
      onPause: () => setIsPlaying(false),
      onEnded: () => step(1),
      onTimeUpdate: ({ currentTarget: { currentTime, duration } }) => {
        setProgress({ time: currentTime, duration: duration || 0 });
      },
    },
  };
}

function Music() {
  const player = usePlayer();
  const { current, isPlaying, progress } = player;
  const track = tracks[current];

  return (
    <div className="music">
      <audio {...player.audioProps} />
      <aside className="mac-sidebar">
        <div className="mac-sidebar-top" data-drag />
        <h2>Playlists</h2>
        <div className="mac-sidebar-row"><Glyph name="note" />{musicTitle}</div>
      </aside>
      <div className="music-main">
        <header className="music-bar" data-drag>
          <div className="music-controls">
            <button
              type="button"
              className={`music-shuffle ${player.isShuffled ? 'is-on' : ''}`}
              aria-label="Shuffle"
              aria-pressed={player.isShuffled}
              onClick={player.toggleShuffle}
            >
              <Glyph name="shuffle" />
            </button>
            <button type="button" aria-label="Previous song" onClick={() => player.step(-1)}><Glyph name="next" flip /></button>
            <button type="button" className="music-play" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={player.toggle}>
              <Glyph name={isPlaying ? 'pause' : 'play'} />
            </button>
            <button type="button" aria-label="Next song" onClick={() => player.step(1)}><Glyph name="next" /></button>
          </div>
          <div className="music-now">
            {track ? (
              <>
                <img src={track.cover} alt="" draggable="false" />
                <div>
                  <strong>{track.title}</strong>
                  <span>{track.artist}</span>
                </div>
                <input
                  type="range"
                  aria-label="Song position"
                  aria-valuetext={formatSeconds(progress.time)}
                  min="0"
                  max={progress.duration || 1}
                  step="0.1"
                  value={progress.time}
                  style={{ '--filled': `${(progress.time / (progress.duration || 1)) * 100}%` }}
                  onChange={(event) => player.seek(Number(event.target.value))}
                />
              </>
            ) : <span className="music-idle"><Glyph name="note" /></span>}
          </div>
          <label className="music-volume">
            <Glyph name="speaker" />
            <input
              type="range"
              aria-label="Volume"
              min="0"
              max="1"
              step="0.01"
              value={player.volume}
              style={{ '--filled': `${player.volume * 100}%` }}
              onChange={(event) => player.setVolume(Number(event.target.value))}
            />
          </label>
        </header>
        <div className="music-page">
          <section className="music-hero">
            <div className="music-mosaic">
              {tracks.slice(0, 4).map((song) => <img key={song.title} src={song.cover} alt="" draggable="false" />)}
            </div>
            <div>
              <h1>{musicTitle}</h1>
              <p className="music-owner">Amelia Li</p>
              <p className="music-note">{tracks.length} songs, 30-second previews</p>
              <div className="music-actions">
                <button type="button" onClick={() => player.play(0)}><Glyph name="play" />Play</button>
                <button type="button" onClick={player.startShuffled}><Glyph name="shuffle" />Shuffle</button>
              </div>
            </div>
          </section>
          <ol className="music-list">
            {tracks.map((song, i) => (
              <li key={song.title}>
                <button
                  type="button"
                  className={i === current ? 'is-current' : ''}
                  aria-current={i === current ? 'true' : undefined}
                  onClick={() => (i === current ? player.toggle() : player.play(i))}
                >
                  <span className="music-cover">
                    <img src={song.cover} alt="" loading="lazy" draggable="false" />
                    <span className="music-cover-icon"><Glyph name={i === current && isPlaying ? 'pause' : 'play'} /></span>
                  </span>
                  <span className="music-title">{song.title}</span>
                  <span className="music-artist">{song.artist}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

export default memo(Music);
