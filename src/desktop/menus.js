import { LINKS } from '../links';
import { APPS } from './apps';

const LINE = { isSeparator: true };
const email = LINKS.find((link) => link.label === 'Email');

export function buildMenus({ front, windows, actions, openApp, onLeave }) {
  const frontApp = APPS.find((app) => app.id === front?.id);
  const forFront = (action) => (front ? () => action(front.id) : undefined);
  const back = onLeave ? [LINE, { label: 'Back to Desk', shortcut: 'esc', onSelect: onLeave }] : [];
  return [
    { id: 'cat', label: 'Links', items: [...LINKS, ...back] },
    {
      id: 'app',
      label: frontApp?.name ?? 'Finder',
      items: [{ label: `Quit ${frontApp?.name ?? 'Finder'}`, onSelect: forFront(actions.quit) }],
    },
    { id: 'file', label: 'File', items: [{ label: 'Close Window', onSelect: forFront(actions.quit) }] },
    {
      id: 'edit',
      label: 'Edit',
      items: [
        { label: 'Undo', shortcut: '⌘Z' }, LINE, { label: 'Cut', shortcut: '⌘X' }, { label: 'Copy', shortcut: '⌘C' },
        { label: 'Paste', shortcut: '⌘V' },
      ],
    },
    {
      id: 'view',
      label: 'View',
      items: [{
        label: front?.isFullScreen ? 'Exit Full Screen' : 'Enter Full Screen',
        onSelect: forFront(actions.toggleFullScreen),
      }],
    },
    { id: 'go', label: 'Go', items: APPS.map((app) => ({ label: app.name, onSelect: () => openApp(app.id) })) },
    {
      id: 'window',
      label: 'Window',
      items: windows.length
        ? windows.map(({ id }) => ({ label: APPS.find((app) => app.id === id).name, onSelect: () => openApp(id) }))
        : [{ label: 'No Open Windows' }],
    },
    { id: 'help', label: 'Help', items: [{ label: 'Email Amelia', href: email.href }] },
  ];
}
