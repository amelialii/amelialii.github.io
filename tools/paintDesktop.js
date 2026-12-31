import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import Desktop from '/src/desktop/Desktop.jsx';

export async function paintDesktop() {
  const host = document.createElement('div');
  const root = createRoot(host);
  let desktop;
  document.body.append(host);
  flushSync(() => root.render(createElement(Desktop, {
    ref: (instance) => { desktop ??= instance; }, isActive: false, onClockChange() {},
  })));
  const pictures = await desktop.paint();
  root.unmount();
  host.remove();
  return pictures;
}
