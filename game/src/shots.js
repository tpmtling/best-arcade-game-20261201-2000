// Screenshot staging: ?shot=start|play|surge|end with &seed=N paints one fixed
// scene of the real game, twice, and sets window.__shotReady when the frame
// is done, so a screenshot is a render of the game's own code, not a mock.
// The staged scenes are built by playing the real world forward from the seed,
// then setting the moment the shot wants — a combo at its cap, a surge just
// caught — the way the earlier shots always did.
import { SKIFF_Y } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Run the world forward for `seconds` of play, steering toward the best
// falling thing (a surge orb first, then a prism, then the lowest orb) but
// away from a mine closing in, so the staged frame has a lived-in sky.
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
      let target = null;
      for (const orb of s.orbs) {
        if (orb.y < 0) continue;
        if (orb.kind === 'surge') { target = orb; break; }
        if (target === null || orb.y > target.y) target = orb;
      }
      if (target) steer = target.x > s.skiffX + 6 ? 1 : target.x < s.skiffX - 6 ? -1 : 0;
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

// Freeze a clean still: no shake, no hit flash, no safety blink, so the
// frame the screenshot takes is the game at its clearest.
function settle(s) {
  s.shake = 0;
  s.flash = 0;
  s.invuln = 0;
  s.bannerT = 0;
}

export function stageShot(kind, world, seed) {
  const s = world.state;
  if (kind === 'start') {
    // The title screen over a busy sky: four seconds of falls behind it.
    world.resetRun();
    autoplay(world, 4.5);
    settle(s);
    return { screen: SCREEN_TITLE, done: true };
  }
  if (kind === 'play') {
    // The cover: mid-run at the top of the combo, double points running, a
    // surge orb and a prism in the air and a mine closing in — the game at
    // its most itself.
    survivingRun(world, 20);
    if (!s.over) {
      settle(s);
      s.combo = 8;
      s.doubleT = 6.5;
      s.lives = Math.max(s.lives, 2);
      // Place the set pieces on the skiff's open side, clamped to the screen.
      const dir = s.skiffX <= 640 ? 1 : -1;
      const clampX = (x) => Math.max(60, Math.min(1220, x));
      s.orbs.push({ kind: 'surge', x: clampX(s.skiffX + 165 * dir), y: SKIFF_Y - 300, vy: 170, vx: 0, r: 15, spin: 1 });
      s.orbs.push({ kind: 'prism', x: clampX(s.skiffX - 205 * dir), y: SKIFF_Y - 430, vy: 165, vx: 0, r: 16, spin: 0.5 });
      s.mines.push({ kind: 'mine', x: clampX(s.skiffX + 90 * dir), y: SKIFF_Y - 215, vy: 200, vx: -20 * dir, r: 17, spin: 2 });
      // A catch landed at the net a frame ago: ring, sparks and the popup,
      // set off to the side so it never sits on the net itself.
      s.rings.push({ x: s.skiffX, y: SKIFF_Y - 22, r: 9, life: 0.3, max: 0.35, color: '#37f2ff' });
      s.floaters.push({ x: clampX(s.skiffX - 140 * dir), y: SKIFF_Y - 96, text: '+160', color: '#37f2ff', life: 0.8, max: 0.9 });
    }
    return { screen: SCREEN_PLAY, done: !s.over };
  }
  if (kind === 'surge') {
    // The surge moment itself: the banner still up, the combo capped, a
    // stream of orbs falling and a mine just grazed past the hull.
    survivingRun(world, 26);
    if (!s.over) {
      settle(s);
      s.combo = 8;
      s.doubleT = 5.2;
      s.banner = 'DOUBLE POINTS!';
      s.bannerColor = '#ffe066';
      s.bannerT = 1.3;
      const x0 = s.skiffX - 60;
      for (let i = 0; i < 3; i++) {
        s.orbs.push({ kind: 'orb', x: x0 + i * 64, y: SKIFF_Y - 240 - i * 52, vy: 210, vx: 0, r: 13, spin: i });
      }
      s.mines.push({ kind: 'mine', x: s.skiffX + 78, y: SKIFF_Y + 34, vy: 190, vx: 10, r: 17, spin: 1 });
      s.floaters.push({ x: s.skiffX + 84, y: SKIFF_Y - 58, text: 'CLOSE +5', color: '#ffe066', life: 0.8, max: 0.9 });
    }
    return { screen: SCREEN_PLAY, done: !s.over };
  }
  if (kind === 'end') {
    // The game-over screen, after a real run that ended in the red.
    world.resetRun();
    autoplay(world, 75);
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
    settle(s);
    return { screen: SCREEN_OVER, done: s.over };
  }
  return { screen: SCREEN_TITLE, done: true };
}
