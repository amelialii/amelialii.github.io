import PropTypes from 'prop-types';
import Glyph from './glyphs';

export default function SearchField({ label, value, onChange }) {
  return (
    <label className="mac-search">
      <Glyph name="search" />
      <input
        type="search"
        placeholder="Search"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

SearchField.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};
