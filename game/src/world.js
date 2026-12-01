// The world: what falls, what the skiff catches, what it must dodge, and the
// score those choices add up to. The world knows nothing about drawing or keys;
// it takes a step of fixed size and reports what happened in it.
import {
  BASE_FALL,
  BASE_SPAWN,
  CATCH_BAND,
  COLORS,
  COMBO_MAX,
  COMBO_STEP,
  FALL_PER_WAVE,
  LIVES,
  MINE_R,
  MINE_SHARE,
  MINE_SHARE_PER_WAVE,
  MISS_LINE,
  ORB_R,
  ORB_SCORE,
  PRISM_EVERY,
  PRISM_R,
  PRISM_SCORE,
  SKIFF_H,
  SKIFF_MOUSE_SPEED,
  SKIFF_SPEED,
  SKIFF_W,
  SKIFF_Y,
  SPAWN_FLOOR,
  VIEW_H,
  VIEW_W,
} from './config.js';

export const EVENT_CATCH = 'catch';
export const EVENT_PRISM = 'prism';
export const EVENT_HIT = 'hit';
export const EVENT_MISS = 'miss';
export const EVENT_WAVE = 'wave';
export const EVENT_OVER = 'over';

export function createWorld(random) {
  const state = {
    time: 0,
    score: 0,
    lives: LIVES,
    wave: 1,
    combo: 0,
    bestCombo: 0,
    caught: 0,
    missed: 0,
    prisms: 0,
    skiffX: VIEW_W / 2,
    skiffTilt: 0,
    invuln: 0,
    hitStop: 0,
    shake: 0,
    flash: 0,
    spawnIn: 0.5,
    spawnCount: 0,
    orbs: [],
    mines: [],
    particles: [],
    floaters: [], // score popups that rise and fade
    stars: [],
    over: false,
  };

  // The night sky: three layers of stars, placed once, so the background never
  // flickers between frames.
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 42 - layer * 10; i++) {
      state.stars.push({
        x: random.range(0, VIEW_W),
        y: random.range(0, 560),
        r: random.range(0.6, 1.6 + layer * 0.5),
        tw: random.range(0, Math.PI * 2),
        sp: random.range(0.4, 1.4),
      });
    }
  }

  function fallSpeed() {
    return BASE_FALL + (state.wave - 1) * FALL_PER_WAVE;
  }

  function spawnInterval() {
    return Math.max(SPAWN_FLOOR, BASE_SPAWN - (state.wave - 1) * 0.045);
  }

  function mineShare() {
    return Math.min(0.45, MINE_SHARE + (state.wave - 1) * MINE_SHARE_PER_WAVE);
  }

  // One spawn: usually an orb, sometimes a mine, every Nth a prism. Waves
  // bend the pattern: streams of orbs, zigzag mines, and burst clusters.
  function spawnOne(events) {
    state.spawnCount += 1;
    const wave = state.wave;
    const speed = fallSpeed() * random.range(0.85, 1.2);
    if (state.spawnCount % PRISM_EVERY === 0) {
      state.orbs.push({
        kind: 'prism',
        x: random.range(60, VIEW_W - 60),
        y: -30,
        vy: speed * 0.9,
        vx: 0,
        r: PRISM_R,
        spin: 0,
      });
      return;
    }
    const pattern = random.next();
    if (pattern < 0.3 && wave >= 2) {
      // A stream: three orbs in a row, worth chasing as a set.
      const x0 = random.range(80, VIEW_W - 220);
      for (let i = 0; i < 3; i++) {
        state.orbs.push({ kind: 'orb', x: x0 + i * 64, y: -30 - i * 46, vy: speed, vx: 0, r: ORB_R, spin: random.range(0, 6) });
      }
      return;
    }
    if (pattern < 0.45 && wave >= 3) {
      // A zigzag pair of mines, sweeping across the skiff's lane.
      const x0 = random.range(120, VIEW_W - 120);
      for (let i = 0; i < 2; i++) {
        state.mines.push({
          kind: 'mine',
          x: x0 + (i === 0 ? -70 : 70),
          y: -30 - i * 60,
          vy: speed * 0.95,
          vx: (i === 0 ? 1 : -1) * 46,
          r: MINE_R,
          spin: random.range(0, 6),
        });
      }
      return;
    }
    if (random.next() < mineShare()) {
      state.mines.push({
        kind: 'mine',
        x: random.range(50, VIEW_W - 50),
        y: -30,
        vy: speed,
        vx: random.range(-24, 24),
        r: MINE_R,
        spin: random.range(0, 6),
      });
    } else {
      state.orbs.push({
        kind: 'orb',
        x: random.range(50, VIEW_W - 50),
        y: -30,
        vy: speed,
        vx: random.range(-18, 18),
        r: ORB_R,
        spin: random.range(0, 6),
      });
    }
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.4, speed);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 40,
        life: random.range(0.35, 0.7),
        max: 0.7,
        r: random.range(2, 4.5),
        color,
      });
    }
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 0.9, max: 0.9 });
  }

  function catchValue(kind) {
    const base = kind === 'prism' ? PRISM_SCORE : ORB_SCORE;
    // The multiplier is the streak itself: the first catch pays x1, the
    // eighth consecutive catch pays x8, and it caps there.
    return base * Math.max(1, Math.min(state.combo, COMBO_MAX));
  }

  function resetRun() {
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.bestCombo = 0;
    state.caught = 0;
    state.missed = 0;
    state.prisms = 0;
    state.skiffX = VIEW_W / 2;
    state.invuln = 0;
    state.hitStop = 0;
    state.shake = 0;
    state.flash = 0;
    state.spawnIn = 0.5;
    state.spawnCount = 0;
    state.orbs = [];
    state.mines = [];
    state.particles = [];
    state.floaters = [];
    state.over = false;
  }

  return {
    state,
    resetRun,
    fallSpeed,

    // Advance the world by `dt` seconds under the player's steering. Returns
    // the events of this step, in order, for sound and for the status line.
    step(dt, steer, pointerTarget) {
      const events = [];
      state.time += dt;

      // Hit-stop freezes the fall for a beat after a mine, so the loss reads.
      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return events;
      }

      // Steering: keys move at a fixed speed, the pointer pulls the skiff
      // toward itself; either way the skiff tilts into the turn.
      const half = SKIFF_W / 2;
      const target = pointerTarget;
      if (target !== null && target !== undefined) {
        const next = state.skiffX + (target - state.skiffX) * Math.min(1, SKIFF_MOUSE_SPEED * dt);
        state.skiffTilt = (next - state.skiffX) * 0.06;
        state.skiffX = next;
      } else if (steer !== 0) {
        state.skiffX += steer * SKIFF_SPEED * dt;
        state.skiffTilt = steer * 0.22;
      } else {
        state.skiffTilt *= 0.86;
      }
      state.skiffX = Math.max(half + 8, Math.min(VIEW_W - half - 8, state.skiffX));

      if (state.invuln > 0) state.invuln -= dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
      if (state.flash > 0) state.flash -= dt;

      // Spawning keeps the sky busy at the wave's pace.
      state.spawnIn -= dt;
      if (state.spawnIn <= 0) {
        spawnOne(events);
        state.spawnIn = spawnInterval() * random.range(0.75, 1.25);
      }

      // Orbs fall, drift a little, and are caught in the band above the skiff.
      for (let i = state.orbs.length - 1; i >= 0; i--) {
        const orb = state.orbs[i];
        orb.y += orb.vy * dt;
        orb.x += orb.vx * dt;
        orb.spin += dt * 3;
        const inBand = Math.abs(orb.y - SKIFF_Y) < CATCH_BAND;
        const overSkiff = Math.abs(orb.x - state.skiffX) < half + orb.r;
        if (inBand && overSkiff) {
          state.orbs.splice(i, 1);
          state.caught += 1;
          state.combo += 1;
          state.bestCombo = Math.max(state.bestCombo, state.combo);
          const value = catchValue(orb.kind);
          state.score += value;
          if (orb.kind === 'prism') {
            state.prisms += 1;
            burst(orb.x, orb.y, COLORS.prism, 18, 260);
            floater(orb.x, orb.y - 18, `+${value} PRISM`, COLORS.prism);
            events.push({ type: EVENT_PRISM, value });
          } else {
            burst(orb.x, orb.y, COLORS.orb, 10, 200);
            floater(orb.x, orb.y - 14, `+${value}`, COLORS.orb);
            events.push({ type: EVENT_CATCH, value, combo: state.combo });
          }
          // A wave rises every COMBO_STEP catches, and the sky says so.
          const wave = Math.floor(state.caught / COMBO_STEP) + 1;
          if (wave !== state.wave) {
            state.wave = wave;
            events.push({ type: EVENT_WAVE, wave });
          }
          continue;
        }
        if (orb.y > MISS_LINE) {
          state.orbs.splice(i, 1);
          if (orb.kind === 'orb') {
            state.missed += 1;
            if (state.combo >= 3) floater(orb.x, MISS_LINE - 10, 'COMBO LOST', COLORS.danger);
            state.combo = 0;
            events.push({ type: EVENT_MISS });
          }
        }
      }

      // Mines fall and drift; one touch costs a life, clears the sky a little
      // and grants a blink of safety. A mine that passes is simply gone.
      for (let i = state.mines.length - 1; i >= 0; i--) {
        const mine = state.mines[i];
        mine.y += mine.vy * dt;
        mine.x += mine.vx * dt;
        mine.spin += dt * 2.4;
        if (mine.x < 30 || mine.x > VIEW_W - 30) mine.vx *= -1;
        const near = Math.abs(mine.y - SKIFF_Y) < CATCH_BAND - 6;
        const overSkiff = Math.abs(mine.x - state.skiffX) < half + mine.r - 8;
        if (near && overSkiff && state.invuln <= 0) {
          state.mines.splice(i, 1);
          state.lives -= 1;
          state.combo = 0;
          state.invuln = 1.6;
          state.hitStop = 0.14;
          state.shake = 9;
          state.flash = 0.5;
          burst(mine.x, mine.y, COLORS.mine, 22, 300);
          floater(state.skiffX, SKIFF_Y - 40, 'HIT!', COLORS.danger);
          events.push({ type: EVENT_HIT, lives: state.lives });
          if (state.lives <= 0) {
            state.over = true;
            events.push({ type: EVENT_OVER, score: state.score });
          }
          continue;
        }
        if (mine.y > VIEW_H + 40) state.mines.splice(i, 1);
      }

      // Particles and popups age out on their own.
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.floaters.length - 1; i >= 0; i--) {
        const f = state.floaters[i];
        f.y -= 42 * dt;
        f.life -= dt;
        if (f.life <= 0) state.floaters.splice(i, 1);
      }
      for (const star of state.stars) star.tw += dt * star.sp;

      return events;
    },
  };
}
