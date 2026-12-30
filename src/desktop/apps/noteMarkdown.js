import { NOTE_FILES } from './classNotes';

const CODE = /(```[\s\S]*?```|`[^`\n]*`)/;
const EMBED_OR_LINK = /(!?)\[\[([^\]\n]+)\]\]/g;
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s/;
const HTML_TAG = /^<(\/?)(br|sub|sup|u|i|b)\s*\/?>$/i;
const LONE_BREAK = /^\s*<br\s*\/?>\s*$/i;
const MARKS = /^```.*$|<\/?(?:br|sub|sup|u|i|b)>|^\s*(?:[-*+>]|\d+\.|#+)\s|\*\*|[`|│├└─]|:?-{3,}:?|\b_|_\b/gm;
const SYMBOLS = { bowtie: '⋈', rightarrow: '→', sigma: 'σ', times: '×' };
const SPACES_PER_TAB = 4;
const PREVIEW_LENGTH = 90;

const slugify = (heading) => (
  heading.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, '-')
);

function findNote(name, from, notes) {
  if (!name) return from;
  const matches = notes.filter((note) => note.id.toLowerCase().endsWith(`/${name.toLowerCase()}.md`));
  return matches.find((note) => note.folder === from.folder) ?? matches[0];
}

function toLink(target, from, notes) {
  const [place, label] = target.split(/\\?\|/);
  const [name, ...headings] = place.split('#').map((part) => part.trim());
  const heading = headings.at(-1) ?? '';
  const text = (label ?? (name || heading)).replace(/[[\]\\]/g, '\\$&');
  const note = findNote(name, from, notes);
  return note ? `[${text}](<${note.url}${heading && `#${slugify(heading)}`}>)` : text;
}

function toPicture(target, from) {
  const [file, width = ''] = target.split('|');
  const folder = from.id.split('/').slice(0, -1).concat('img', file.trim());
  const alt = file.trim().replace(/\.\w+$/, '');
  return `![${alt}](<${NOTE_FILES}/${folder.map(encodeURIComponent).join('/')}> "${width.trim()}")`;
}

function keepLineShapes(text) {
  let isCode = false;
  let isList = false;
  return text.split(/\r?\n/).flatMap((line) => {
    if (line.trimStart().startsWith('```')) {
      isCode = !isCode;
      isList = false;
      return line;
    }
    if (isCode) return line;
    if (LONE_BREAK.test(line)) return '';
    const isItem = LIST_ITEM.test(line);
    const isFlush = /^\S/.test(line);
    const endsList = isList && isFlush && !isItem;
    isList = isItem || (isList && !isFlush && line.trim() !== '');
    if (isItem) return line;
    const indented = line.replace(/^\t+/, (tabs) => '\u00a0'.repeat(tabs.length * SPACES_PER_TAB));
    return endsList ? ['', indented] : indented;
  }).join('\n');
}

export function toMarkdown(text, note, notes) {
  const linked = text.split(CODE).map((part, i) => (
    i % 2 ? part : part.replace(EMBED_OR_LINK, (_, isEmbed, target) => (
      isEmbed ? toPicture(target, note) : toLink(target, note, notes)
    ))
  ));
  return keepLineShapes(linked.join(''));
}

export function toPreview(text) {
  const words = text
    .replace(/!\[\[.*?\]\]/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\\([a-z]+)/g, (_, name) => SYMBOLS[name] ?? '')
    .replace(/\$([^$\n]+)\$/g, '$1')
    .replace(MARKS, '')
    .replace(/\*(\S[^*\n]*)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return words.slice(0, PREVIEW_LENGTH) || 'No additional text';
}

const textOf = (node) => node.value ?? (node.children ?? []).map(textOf).join('');

function tidy(parent) {
  const open = [{ children: [] }];
  for (const node of parent.children) {
    const [, slash, tag] = (node.type === 'raw' && node.value.trim().match(HTML_TAG)) || [];
    const tagName = tag?.toLowerCase();
    if (!tag) {
      if (node.children) tidy(node);
      if (/^h[1-6]$/.test(node.tagName)) node.properties.dataHeading = slugify(textOf(node));
      if (node.tagName === 'a') Object.assign(node.properties, { target: '_blank', rel: 'noreferrer' });
      open.at(-1).children.push(node);
    } else if (!slash) {
      const element = { type: 'element', tagName, properties: {}, children: [] };
      open.at(-1).children.push(element);
      if (tagName !== 'br') open.push(element);
    } else if (open.at(-1).tagName === tagName) {
      open.pop();
    }
  }
  parent.children = open[0].children;
}

export const rehypeTidy = () => tidy;
