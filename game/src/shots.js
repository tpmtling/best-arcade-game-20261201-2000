// Screenshot staging: ?shot=start|play|surge|end with &seed=N paints one fixed
// scene of the real game, twice, and sets window.__shotReady when the frame
// is done, so a screenshot is a render of the game's own code, not a mock.
// The staged scenes are built by playing the real world forward from the seed.
import { SKIFF_Y } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Run the world forward for `seconds` of play, steering toward the nearest
// falling orb but away from a mine closing in, so the staged frame has a
// lived-in sky, not an empty one.
function autoplay(world, seconds) {
  const steps = Math.floor(seconds * 60);
  for (let i = 0; i < steps; i++) {
    const s = world.state;
    let steer = 0;
    // A mine nearly on top of the skiff outranks any orb: dodge first.
    let threat = null;
    for (const mine of s.mines) {
      const dy = SKIFF_Y - mine.y;
      if (dy > 0 && dy < 190 && Math.abs(mine.x - s.skiffX) < 80) {
        if (threat === null || mine.y > threat.y) threat = mine;
      }
    }
    if (threat) {
      steer = threat.x >= s.skiffX ? -1 : 1;
    } else {
      let nearest = null;
      for (const orb of s.orbs) {
        if (orb.kind === 'orb' && orb.y > 0 && (nearest === null || orb.y > nearest.y)) nearest = orb;
      }
      if (nearest) steer = nearest.x > s.skiffX + 6 ? 1 : nearest.x < s.skiffX - 6 ? -1 : 0;
    }
    world.step(1 / 60, steer, null);
    if (s.over) break;
  }
}

// Play forward for `seconds` and keep the run only if the skiff survived it;
// retry a few times (the random stream has moved on, so each try falls
// differently), then fall back to a shorter run rather than stage a dead sky.
function survivingRun(world, seconds) {
  for (let attempt = 0; attempt < 3; attempt++) {
    world.resetRun();
    autoplay(world, seconds);
    if (!world.state.over) return true;
  }
  world.resetRun();
  autoplay(world, Math.min(8, seconds));
  return !world.state.over;
}

export function stageShot(kind, world, seed) {
  const s = world.state;
  if (kind === 'start') {
    // The title screen over a quiet sky, a few orbs already falling.
    world.resetRun();
    autoplay(world, 2.5);
    return { screen: SCREEN_TITLE, done: true };
  }
  if (kind === 'play') {
    // Mid-game, wave 2, a combo running, the sky full.
    survivingRun(world, 14);
    return { screen: SCREEN_PLAY, done: !s.over };
  }
  if (kind === 'surge') {
    // A hot streak: wave 3, combo high, a prism in the air.
    survivingRun(world, 26);
    if (!s.over) {
      s.combo = 7;
      s.orbs.push({ kind: 'prism', x: s.skiffX + 120, y: SKIFF_Y - 260, vy: 150, vx: 0, r: 16, spin: 0 });
    }
    return { screen: SCREEN_PLAY, done: !s.over };
  }
  if (kind === 'end') {
    // The game-over screen, after a real run that ended in the red.
    world.resetRun();
    autoplay(world, 60);
    if (!s.over) {
      // A long clean run is unlikely to die on its own, so keep dropping a
      // mine straight onto the skiff whenever the safety blink has worn off,
      // and let the world end the run itself, one honest hit at a time.
      let guard = 0;
      while (!s.over && guard < 1200) {
        if (s.invuln <= 0 && s.lives > 0) {
          s.mines.push({ kind: 'mine', x: s.skiffX, y: SKIFF_Y - 120, vy: 500, vx: 0, r: 17, spin: 0 });
        }
        world.step(1 / 60, 0, null);
        guard += 1;
      }
    }
    return { screen: SCREEN_OVER, done: s.over };
  }
  return { screen: SCREEN_TITLE, done: true };
}
