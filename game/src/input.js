// Mouse and keyboard input, translated into game intents: aim, weight, turn,
// deliver, sweep, pause, mute, restart. Coordinates are converted into the
// canvas's logical 1280x752 space so CSS scaling never skews the aim.

import { VIEW_W, VIEW_H } from './config.js';

export function bindInput(canvas, handlers) {
  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  };

  canvas.addEventListener('mousemove', (e) => handlers.onAim(toLogical(e)));
  canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    handlers.onPress(toLogical(e));
  });
  window.addEventListener('mouseup', () => handlers.onRelease());
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    handlers.onWeight(-Math.sign(e.deltaY) * (e.shiftKey ? 1 : 4));
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const held = new Set();
  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
    if (e.repeat) { handlers.onKeyRepeat(key); return; }
    held.add(key);
    handlers.onKey(key);
  });
  window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    held.delete(key);
    handlers.onKeyUp(key);
  });

  return { isHeld: (key) => held.has(key) };
}
