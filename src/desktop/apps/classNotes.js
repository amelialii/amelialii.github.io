import { useSyncExternalStore } from 'react';

export const NOTES_SITE = 'https://notes.ameliali.com';
export const NOTE_FILES = 'https://raw.githubusercontent.com/amelialii/millynotes/main/millynotes%20vault';
const UNLISTED = 'dump';
const FRONT_MATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n/;

const listeners = new Set();
const requested = new Set();
let library = { notes: null, NoteText: null, hasFailed: false, pages: {} };

function update(changes) {
  library = { ...library, ...changes };
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function get(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} from ${url}`);
  return response;
}

function toSection(id) {
  const folder = id.split('/').slice(1, -1).join(', ').replace(/^\d+_/, '').replace(/\bsql\b/, 'SQL');
  return folder.charAt(0).toUpperCase() + folder.slice(1);
}

export async function loadNotes() {
  update({ hasFailed: false });
  try {
    const [{ default: NoteText }, list] = await Promise.all([import('./NoteText'), get(`${NOTES_SITE}/graph.json`)]);
    const { nodes } = await list.json();
    const notes = nodes.filter((node) => node.categoryId !== UNLISTED).map((node) => ({
      id: node.id,
      title: node.title,
      folder: node.categoryName,
      section: toSection(node.id),
      url: new URL(node.url, NOTES_SITE).href,
    }));
    update({ notes, NoteText });
  } catch {
    update({ hasFailed: true });
  }
}

export async function loadText(id) {
  if (requested.has(id)) return;
  requested.add(id);
  const setPage = (page) => update({ pages: { ...library.pages, [id]: page } });
  setPage({});
  try {
    const file = await get(`${NOTE_FILES}/${id.split('/').map(encodeURIComponent).join('/')}`);
    setPage({ text: (await file.text()).replace(FRONT_MATTER, '').trim() });
  } catch {
    requested.delete(id);
    setPage({ hasFailed: true });
  }
}

export const useClassNotes = () => useSyncExternalStore(subscribe, () => library);
