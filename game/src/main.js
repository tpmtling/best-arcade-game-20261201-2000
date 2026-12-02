// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and game over.
//
// ?seed=N fixes the falling pattern. ?shot=start|play|surge|end (with &seed=N)
// stages that scene instead of running the loop, paints it, and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CATCH, EVENT_GRAZE, EVENT_HIT, EVENT_OVER, EVENT_PRISM, EVENT_SURGE, EVENT_WAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function writeBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // A browser that refuses storage still plays; the best just does not persist.
  }
}

let screen = SCREEN_TITLE;
let best = readBest();

function say(text) {
  status.textContent = text;
}

function startRun() {
  world.resetRun();
  screen = SCREEN_PLAY;
  audio.start();
  say('Catch the light. Dodge the mines.');
}

function endRun(score) {
  if (score > best) {
    best = score;
    writeBest(best);
  }
  say(`Game over. Final score ${score}. Press R to play again.`);
}

// Sound and the status line follow the world's events, in order.
function handleEvents(events) {
  for (const event of events) {
    if (event.type === EVENT_CATCH) audio.catch(event.combo);
    else if (event.type === EVENT_PRISM) audio.prism();
    else if (event.type === EVENT_SURGE) {
      audio.surge();
      say('Surge caught: double points for 8 seconds.');
    } else if (event.type === EVENT_GRAZE) audio.graze();
    else if (event.type === EVENT_HIT) audio.hit();
    else if (event.type === EVENT_WAVE) {
      audio.wave();
      say(`Wave ${event.wave}: faster falls, thicker sky.`);
    } else if (event.type === EVENT_OVER) {
      screen = SCREEN_OVER;
      audio.over();
      endRun(event.score);
    }
  }
}

if (shot) {
  // A staged screenshot: paint the scene twice (the first paint warms the
  // canvas, the second is the frame the screenshot takes) and signal ready.
  const staged = stageShot(shot, world, seed);
  screen = staged.screen;
  renderer.paint(screen, world.state, best);
  renderer.paint(screen, world.state, best);
  window.__shotReady = staged.done;
} else {
  let last = performance.now();
  let carry = 0;

  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    carry += dt;

    if (input.consume(ACTION_MUTE)) {
      const muted = audio.toggleMute();
      say(muted ? 'Sound off.' : 'Sound on.');
    }

    if (screen === SCREEN_TITLE) {
      world.state.time += dt;
      if (input.consume(ACTION_CONFIRM)) {
        audio.unlock();
        startRun();
      }
    } else if (screen === SCREEN_PLAY) {
      if (input.consume(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        say('Paused. Press P to carry on.');
      } else {
        while (carry >= STEP) {
          carry -= STEP;
          const events = world.step(STEP, input.steer(), input.pointerTarget());
          handleEvents(events);
          if (screen !== SCREEN_PLAY) break;
        }
        if (screen === SCREEN_PLAY) {
          say(`Score ${world.state.score}. Wave ${world.state.wave}. Lives ${world.state.lives}.`);
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.consume(ACTION_PAUSE)) {
        screen = SCREEN_PLAY;
        say('Back in the sky.');
      } else if (input.consume(ACTION_RESTART)) {
        startRun();
      }
    } else if (screen === SCREEN_OVER) {
      if (input.consume(ACTION_RESTART) || input.consume(ACTION_CONFIRM)) {
        startRun();
      }
    }

    renderer.paint(screen, world.state, best);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  say('Lumen Catch. Press Enter or click to play.');
  requestAnimationFrame(frame);
}
