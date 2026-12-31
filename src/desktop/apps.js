import contactsIcon from './icons/contacts.svg';
import messagesIcon from './icons/messages.svg';
import musicIcon from './icons/music.svg';
import notesIcon from './icons/notes.svg';
import photosIcon from './icons/photos.svg';
import Contacts from './apps/Contacts';
import Messages from './apps/Messages';
import Music from './apps/Music';
import Notes from './apps/Notes';
import Photos from './apps/Photos';

export const APPS = [
  { id: 'contacts', name: 'Contacts', icon: contactsIcon, Component: Contacts, size: { width: 408, height: 760 } },
  { id: 'messages', name: 'Messages', icon: messagesIcon, Component: Messages, size: { width: 860, height: 600 } },
  { id: 'notes', name: 'Notes', icon: notesIcon, Component: Notes, size: { width: 1060, height: 640 } },
  { id: 'music', name: 'Music', icon: musicIcon, Component: Music, size: { width: 980, height: 640 } },
  { id: 'photos', name: 'Photos', icon: photosIcon, Component: Photos, size: { width: 960, height: 640 } },
];
