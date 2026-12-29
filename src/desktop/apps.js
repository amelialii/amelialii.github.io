import messagesIcon from './icons/messages.svg';
import musicIcon from './icons/music.svg';
import photosIcon from './icons/photos.svg';
import Messages from './apps/Messages';
import Music from './apps/Music';
import Photos from './apps/Photos';

export const APPS = [
  { id: 'messages', name: 'Messages', icon: messagesIcon, Component: Messages, size: { width: 860, height: 600 } },
  { id: 'music', name: 'Music', icon: musicIcon, Component: Music, size: { width: 980, height: 640 } },
  { id: 'photos', name: 'Photos', icon: photosIcon, Component: Photos, size: { width: 960, height: 640 } },
];
