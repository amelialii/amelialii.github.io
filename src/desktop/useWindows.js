import { useMemo, useReducer } from 'react';

const highestLayer = (windows) => Math.max(0, ...windows.map((item) => item.layer));

function reducer(windows, action) {
  const change = (changes) => windows.map((item) => (item.id === action.id ? { ...item, ...changes(item) } : item));
  switch (action.type) {
    case 'show': {
      const shown = { status: 'open', layer: highestLayer(windows) + 1 };
      if (windows.some((item) => item.id === action.id)) return change(() => shown);
      return [...windows, { id: action.id, isFullScreen: false, frame: action.frame, ...shown }];
    }
    case 'focus':
      return change(() => ({ layer: highestLayer(windows) + 1 }));
    case 'close':
      return change(() => ({ status: 'closed' }));
    case 'minimize':
      return change(() => ({ status: 'minimized' }));
    case 'toggleFullScreen':
      return change((item) => ({ isFullScreen: !item.isFullScreen }));
    case 'reframe':
      return change(() => ({ frame: action.frame, isFullScreen: false }));
    case 'quit':
      return windows.filter((item) => item.id !== action.id);
    default:
      throw new Error(`Unknown window action: ${action.type}`);
  }
}

function startingFrame({ width, height }, openCount) {
  const nudge = openCount * 28;
  const fittedWidth = Math.min(width, window.innerWidth - 80);
  const fittedHeight = Math.min(height, window.innerHeight - 170);
  return {
    x: Math.round((window.innerWidth - fittedWidth) / 2) + nudge,
    y: Math.round((window.innerHeight - fittedHeight - 60) / 2) + nudge,
    width: fittedWidth,
    height: fittedHeight,
  };
}

export function useWindows() {
  const [windows, dispatch] = useReducer(reducer, []);
  const actions = useMemo(() => ({
    show: (app, openCount) => dispatch({ type: 'show', id: app.id, frame: startingFrame(app.size, openCount) }),
    focus: (id) => dispatch({ type: 'focus', id }),
    close: (id) => dispatch({ type: 'close', id }),
    minimize: (id) => dispatch({ type: 'minimize', id }),
    toggleFullScreen: (id) => dispatch({ type: 'toggleFullScreen', id }),
    reframe: (id, frame) => dispatch({ type: 'reframe', id, frame }),
    quit: (id) => dispatch({ type: 'quit', id }),
  }), []);
  const front = windows
    .filter((item) => item.status === 'open')
    .reduce((top, item) => (!top || item.layer > top.layer ? item : top), null);
  return { windows, front, actions };
}
