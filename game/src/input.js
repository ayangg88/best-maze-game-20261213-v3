// Keyboard + mouse input. WASD/arrows steer directly; clicking a corridor
// asks the game for a BFS path and the hero walks it. Buttons on the start,
// win and lose screens are hit-tested here too.

import { VIEW } from './renderer.js';

export function createInput(canvas, handlers) {
  const keys = new Set();
  const keyMap = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  window.addEventListener('keydown', (event) => {
    if (keyMap[event.code]) {
      keys.add(keyMap[event.code]);
      handlers.onSteer();
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPause();
    else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyM') handlers.onMute();
    else if (event.code === 'Enter' || event.code === 'Space') {
      handlers.onConfirm();
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (keyMap[event.code]) keys.delete(keyMap[event.code]);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (VIEW.width / rect.width);
    const y = (event.clientY - rect.top) * (VIEW.height / rect.height);
    handlers.onPointer(x, y);
  });

  return {
    steeringVector() {
      let dx = 0, dy = 0;
      if (keys.has('left')) dx -= 1;
      if (keys.has('right')) dx += 1;
      if (keys.has('up')) dy -= 1;
      if (keys.has('down')) dy += 1;
      const length = Math.hypot(dx, dy);
      return length ? { x: dx / length, y: dy / length } : { x: 0, y: 0 };
    },
  };
}

export function pointInButton(button, x, y) {
  return button && x >= button.x && x <= button.x + button.width &&
    y >= button.y && y <= button.y + button.height;
}
