import { memo, useState } from 'react';
import PropTypes from 'prop-types';
import ReactMarkdown from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import { rehypeTidy, toMarkdown } from './noteMarkdown';

const REMARK_PLUGINS = [remarkGfm, remarkMath, remarkBreaks];
const REHYPE_PLUGINS = [[rehypeKatex, { output: 'mathml', strict: false }], rehypeTidy];

function Picture({ src, alt, title: width }) {
  const [places, setPlaces] = useState([src, src.replace(/[^/]+\/img\//, 'img/')]);
  if (!places.length) return null;
  return <img src={places[0]} alt={alt} width={width} draggable="false" onError={() => setPlaces(places.slice(1))} />;
}

Picture.propTypes = {
  src: PropTypes.string.isRequired,
  alt: PropTypes.string.isRequired,
  title: PropTypes.string,
};

const COMPONENTS = { img: Picture };

function NoteText({ note, notes, text }) {
  return (
    <ReactMarkdown remarkPlugins={REMARK_PLUGINS} rehypePlugins={REHYPE_PLUGINS} components={COMPONENTS}>
      {toMarkdown(text, note, notes)}
    </ReactMarkdown>
  );
}

NoteText.propTypes = {
  note: PropTypes.shape({ id: PropTypes.string.isRequired }).isRequired,
  notes: PropTypes.arrayOf(PropTypes.object).isRequired,
  text: PropTypes.string.isRequired,
};

export default memo(NoteText);
