// Keyboard and mouse, read fresh every frame. The skiff answers in the same
// frame: arrows or A/D steer, the pointer steers too, Enter starts, P pauses,
// R restarts instantly, M mutes. Nothing here waits for a key repeat.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered: a key pressed since the last read
  let pointerX = null;
  let pointerActive = false;

  // Every key folds to lower case, so 'Enter', 'ArrowLeft' and 'Escape' match
  // the names the game checks, and 'A' matches 'a'.
  function keyName(event) {
    return event.key.toLowerCase();
  }

  window.addEventListener('keydown', (event) => {
    const key = keyName(event);
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(keyName(event)));
  window.addEventListener('blur', () => {
    keys.clear();
    pressed.clear();
    pointerActive = false;
  });

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointerX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    pointerActive = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    pointerX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    pointerActive = true;
    pressed.add('pointer');
  });

  function consume(action) {
    if (action === ACTION_CONFIRM) {
      if (pressed.has('enter') || pressed.has(' ') || pressed.has('pointer')) {
        pressed.delete('enter');
        pressed.delete(' ');
        pressed.delete('pointer');
        return true;
      }
      return false;
    }
    if (action === ACTION_PAUSE) {
      if (pressed.has('p') || pressed.has('escape')) {
        pressed.delete('p');
        pressed.delete('escape');
        return true;
      }
      return false;
    }
    if (action === ACTION_RESTART) {
      if (pressed.has('r')) {
        pressed.delete('r');
        return true;
      }
      return false;
    }
    if (action === ACTION_MUTE) {
      if (pressed.has('m')) {
        pressed.delete('m');
        return true;
      }
      return false;
    }
    return false;
  }

  return {
    // -1 left, +1 right, 0 still, from keys; the pointer overrides when it moves.
    steer() {
      let dir = 0;
      if (keys.has('arrowleft') || keys.has('a')) dir -= 1;
      if (keys.has('arrowright') || keys.has('d')) dir += 1;
      return dir;
    },
    pointerTarget() {
      return pointerActive ? pointerX : null;
    },
    consume,
    // Called at the end of each frame so a press never fires twice.
    endFrame() {
      pressed.clear();
    },
  };
}
