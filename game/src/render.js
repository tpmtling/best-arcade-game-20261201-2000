// The renderer: everything the player sees, painted on one canvas. The HUD is
// part of the picture, not DOM: the score sits at the top, the lives in a
// corner, the wave number opposite them, and the game-over screen shows the
// final score large. Screenshots are frames of this same paint.
//
// The look, in layers: a deep sky with two slow nebula glows, three aurora
// curtains that fade from a bright top edge, a star field, then the falling
// things — each with a motion streak so a still frame still moves — the
// skiff with its engine flame lit, and the HUD over it all.
import {
  COLORS,
  LIVES,
  MINE_R,
  SKIFF_H,
  SKIFF_W,
  SKIFF_Y,
  VIEW_H,
  VIEW_W,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;

  function paintSky(state, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, COLORS.skyTop);
    sky.addColorStop(0.55, COLORS.skyBottom);
    sky.addColorStop(1, '#1a1440');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Two nebula glows drift slowly behind everything, so the dark is never
    // flat: violet high left, teal low right.
    const nebulae = [
      { x: 300 + Math.sin(time * 0.05) * 30, y: 170, r: 430, color: 'rgba(123,92,255,0.20)' },
      { x: 1010 + Math.cos(time * 0.04) * 36, y: 520, r: 470, color: 'rgba(34,230,200,0.13)' },
      { x: 760, y: 90, r: 300, color: 'rgba(255,95,162,0.08)' },
    ];
    for (const n of nebulae) {
      const g = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }

    // Three aurora curtains: a ribbon whose top edge is bright and whose
    // body fades downward, like real aurora light. A second, thinner ribbon
    // inside each one gives the curtain folds.
    const bands = [
      { color: COLORS.auroraA, y: 108, amp: 24, height: 92, alpha: 0.30, speed: 0.22, phase: 0 },
      { color: COLORS.auroraB, y: 196, amp: 32, height: 110, alpha: 0.24, speed: -0.16, phase: 2.1 },
      { color: COLORS.auroraC, y: 292, amp: 20, height: 74, alpha: 0.17, speed: 0.12, phase: 4.4 },
    ];
    for (const band of bands) {
      const topAt = (x) => band.y + Math.sin(x * 0.006 + time * band.speed + band.phase) * band.amp
        + Math.sin(x * 0.017 + time * band.speed * 1.7 + band.phase) * 6;
      const grad = ctx.createLinearGradient(0, band.y - band.amp, 0, band.y + band.height);
      grad.addColorStop(0, band.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.beginPath();
      for (let x = 0; x <= VIEW_W; x += 16) {
        if (x === 0) ctx.moveTo(x, topAt(x));
        else ctx.lineTo(x, topAt(x));
      }
      for (let x = VIEW_W; x >= 0; x -= 16) ctx.lineTo(x, topAt(x) + band.height);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.globalAlpha = band.alpha;
      ctx.fill();
      // The bright top edge, drawn as its own line.
      ctx.beginPath();
      for (let x = 0; x <= VIEW_W; x += 16) {
        if (x === 0) ctx.moveTo(x, topAt(x));
        else ctx.lineTo(x, topAt(x));
      }
      ctx.strokeStyle = band.color;
      ctx.globalAlpha = band.alpha + 0.3;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Stars twinkle by their own phase, never by chance per frame. The
    // biggest few carry a cross sparkle so the field has depth.
    for (const star of state.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(star.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#dfe8ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
      if (star.r > 1.9) {
        ctx.globalAlpha = a * 0.6;
        ctx.fillRect(star.x - star.r * 3, star.y - 0.6, star.r * 6, 1.2);
        ctx.fillRect(star.x - 0.6, star.y - star.r * 3, 1.2, star.r * 6);
      }
    }
    ctx.globalAlpha = 1;

    // A low horizon glow behind the skiff's lane, so the action line reads
    // as lit water under the aurora.
    const horizon = ctx.createRadialGradient(VIEW_W / 2, SKIFF_Y + 60, 40, VIEW_W / 2, SKIFF_Y + 60, 560);
    horizon.addColorStop(0, 'rgba(34,230,200,0.13)');
    horizon.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = horizon;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // A tapered streak above a falling thing, length from its fall speed: a
  // still frame of a fast fall still shows the motion.
  function paintStreak(x, y, vy, width, rgb) {
    const len = Math.max(24, Math.min(78, vy * 0.24));
    const grad = ctx.createLinearGradient(0, y - len, 0, y);
    grad.addColorStop(0, `rgba(${rgb},0)`);
    grad.addColorStop(1, `rgba(${rgb},0.4)`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y - len);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function paintOrb(orb) {
    const pulse = 1 + Math.sin(orb.spin * 2) * 0.08;
    const r = orb.r * pulse;
    const isPrism = orb.kind === 'prism';
    const isSurge = orb.kind === 'surge';
    paintStreak(orb.x, orb.y, orb.vy, r * 1.05, isPrism || isSurge ? '255,217,77' : '55,242,255');
    const glowRgb = isPrism || isSurge ? '255,217,77' : '55,242,255';
    const glow = ctx.createRadialGradient(orb.x, orb.y, 1, orb.x, orb.y, r * 2.7);
    glow.addColorStop(0, `rgba(${glowRgb},${isSurge ? 0.7 : 0.5})`);
    glow.addColorStop(1, `rgba(${glowRgb},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, r * 2.7, 0, Math.PI * 2);
    ctx.fill();
    if (isSurge) {
      // Rotating rays around a white-hot core: the double-points orb reads
      // as treasure before its colour does.
      ctx.save();
      ctx.translate(orb.x, orb.y);
      ctx.rotate(orb.spin * 0.9);
      ctx.strokeStyle = COLORS.surge;
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3));
        ctx.lineTo(Math.cos(a) * (r + 10), Math.sin(a) * (r + 10));
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = COLORS.surge;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffbe8';
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = isPrism ? COLORS.prism : COLORS.orb;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, r, 0, Math.PI * 2);
    ctx.fill();
    // A thin bright rim and an orbiting sparkle, so the orb is a jewel with
    // a highlight, not a flat disc.
    ctx.strokeStyle = isPrism ? '#fff7cc' : 'rgba(234,252,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, r - 0.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.orbCore;
    ctx.beginPath();
    ctx.arc(orb.x - r * 0.28, orb.y - r * 0.28, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    const sa = orb.spin * 1.7;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(orb.x + Math.cos(sa) * (r + 4), orb.y + Math.sin(sa) * (r + 4), 2, 0, Math.PI * 2);
    ctx.fill();
    if (isPrism) {
      // A prism is a diamond, not a disc, so the bonus reads at a glance.
      ctx.strokeStyle = '#fff7cc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(orb.x, orb.y - r - 5);
      ctx.lineTo(orb.x + r + 5, orb.y);
      ctx.lineTo(orb.x, orb.y + r + 5);
      ctx.lineTo(orb.x - r - 5, orb.y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  function paintMine(mine) {
    paintStreak(mine.x, mine.y, mine.vy, MINE_R * 0.9, '255,77,94');
    ctx.save();
    ctx.translate(mine.x, mine.y);
    ctx.rotate(mine.spin * 0.4);
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, MINE_R * 2.3);
    glow.addColorStop(0, 'rgba(255,77,94,0.42)');
    glow.addColorStop(1, 'rgba(255,77,94,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, MINE_R * 2.3, 0, Math.PI * 2);
    ctx.fill();
    // Eight spikes around a dark core: the shape says danger before the colour does.
    ctx.fillStyle = COLORS.mine;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const a2 = a + Math.PI / 8;
      const outer = MINE_R + 7;
      ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      ctx.lineTo(Math.cos(a2) * (MINE_R - 3), Math.sin(a2) * (MINE_R - 3));
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.mineCore;
    ctx.beginPath();
    ctx.arc(0, 0, MINE_R - 5, 0, Math.PI * 2);
    ctx.fill();
    // A warning light at the core, blinking faster as the spin builds.
    const blink = 0.55 + 0.45 * Math.sin(mine.spin * 6);
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ff8b96';
    ctx.beginPath();
    ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function paintSkiff(state) {
    const x = state.skiffX;
    const y = SKIFF_Y;
    const blink = state.invuln > 0 && Math.floor(state.time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(state.skiffTilt);
    if (blink) ctx.globalAlpha = 0.35;

    // Engine flame: a flickering teardrop under the hull, longer the faster
    // the skiff is moving, so speed is visible even in a still frame.
    const speed = Math.abs(state.skiffV || 0);
    const flameLen = 16 + Math.sin(state.time * 42) * 4 + Math.min(16, speed * 0.03);
    const flame = ctx.createLinearGradient(0, 8, 0, 8 + flameLen + 14);
    flame.addColorStop(0, 'rgba(255,214,120,0.95)');
    flame.addColorStop(0.45, 'rgba(255,140,50,0.65)');
    flame.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-9, 8);
    ctx.quadraticCurveTo(0, 8 + flameLen + 14, 9, 8);
    ctx.closePath();
    ctx.fill();
    // A soft engine glow under the hull.
    const glow = ctx.createRadialGradient(0, 10, 2, 0, 10, 46);
    glow.addColorStop(0, 'rgba(255,179,71,0.5)');
    glow.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 10, 46, 0, Math.PI * 2);
    ctx.fill();

    // Hull: a gradient body with swept wings, teal running lights at the
    // tips, a glass dome and the glowing catching net over the deck.
    const hull = ctx.createLinearGradient(0, -SKIFF_H, 0, 10);
    hull.addColorStop(0, '#ffc966');
    hull.addColorStop(0.6, COLORS.skiff);
    hull.addColorStop(1, '#e07f24');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(-SKIFF_W / 2 - 14, 2);
    ctx.lineTo(-SKIFF_W / 2 + 4, -8);
    ctx.lineTo(-SKIFF_W / 2 + 12, -SKIFF_H);
    ctx.lineTo(SKIFF_W / 2 - 12, -SKIFF_H);
    ctx.lineTo(SKIFF_W / 2 - 4, -8);
    ctx.lineTo(SKIFF_W / 2 + 14, 2);
    ctx.lineTo(SKIFF_W / 2 - 8, 9);
    ctx.lineTo(-SKIFF_W / 2 + 8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.auroraA;
    ctx.beginPath();
    ctx.arc(-SKIFF_W / 2 - 12, 1, 3, 0, Math.PI * 2);
    ctx.arc(SKIFF_W / 2 + 12, 1, 3, 0, Math.PI * 2);
    ctx.fill();
    // The net: a glowing arc over the deck — the thing that does the catching.
    ctx.save();
    ctx.shadowColor = COLORS.auroraA;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = COLORS.auroraA;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -SKIFF_H + 2, SKIFF_W / 2 - 4, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.restore();
    // Cockpit dome with a sky highlight.
    const dome = ctx.createRadialGradient(-3, -SKIFF_H - 1, 1, 0, -SKIFF_H + 2, 10);
    dome.addColorStop(0, '#ffffff');
    dome.addColorStop(0.4, '#bfe9ff');
    dome.addColorStop(1, '#3d7ea6');
    ctx.fillStyle = dome;
    ctx.beginPath();
    ctx.arc(0, -SKIFF_H + 3, 8, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // While double points run, a gold aura rings the skiff so the state is
    // readable without looking at the HUD.
    if ((state.doubleT || 0) > 0) {
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(state.time * 6);
      ctx.strokeStyle = COLORS.surge;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(x, y - 6, SKIFF_W / 2 + 22, 30, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function paintHud(state) {
    // Score at the top, large and centred: the first thing a screenshot shows.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('SCORE', VIEW_W / 2, 14);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText(String(state.score), VIEW_W / 2, 32);

    // Lives in the top-left corner, as little skiffs.
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('LIVES', 28, 14);
    for (let i = 0; i < LIVES; i++) {
      const x = 44 + i * 34;
      const y = 52;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = i < state.lives ? COLORS.skiff : 'rgba(159,176,216,0.25)';
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(-8, -9);
      ctx.lineTo(8, -9);
      ctx.lineTo(13, 0);
      ctx.lineTo(8, 5);
      ctx.lineTo(-8, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Wave number in the top-right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('WAVE', VIEW_W - 28, 14);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText(String(state.wave), VIEW_W - 28, 32);

    // The combo meter under the score: the reward for risk, made visible.
    // At high combo it pulses, so a hot streak looks hot.
    if (state.combo >= 2) {
      const mult = Math.max(1, Math.min(state.combo, 8));
      const pulse = state.combo >= 5 ? 1 + Math.sin(state.time * 7) * 0.07 : 1;
      ctx.save();
      ctx.translate(VIEW_W / 2, 84);
      ctx.scale(pulse, pulse);
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.gold;
      ctx.font = '800 23px system-ui, sans-serif';
      ctx.fillText(`COMBO x${mult}  (${state.combo})`, 0, 0);
      ctx.restore();
      ctx.fillStyle = 'rgba(255,217,77,0.25)';
      roundRect(ctx, VIEW_W / 2 - 70, 114, 140, 6, 3);
      ctx.fill();
      ctx.fillStyle = COLORS.gold;
      roundRect(ctx, VIEW_W / 2 - 70, 114, 140 * (mult / 8), 6, 3);
      ctx.fill();
    }

    // The double-points countdown, when a surge orb has been caught.
    if ((state.doubleT || 0) > 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.surge;
      ctx.font = '800 20px system-ui, sans-serif';
      ctx.fillText(`★ DOUBLE POINTS ${state.doubleT.toFixed(1)}s ★`, VIEW_W / 2, 128);
      ctx.fillStyle = 'rgba(255,224,102,0.3)';
      roundRect(ctx, VIEW_W / 2 - 90, 154, 180, 6, 3);
      ctx.fill();
      ctx.fillStyle = COLORS.surge;
      roundRect(ctx, VIEW_W / 2 - 90, 154, 180 * Math.max(0, state.doubleT / 8), 6, 3);
      ctx.fill();
    }

    // Bottom hint line, quiet, so a first-time player knows the keys.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(159,176,216,0.75)';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('← → or mouse to steer   •   P pause   •   M mute', VIEW_W / 2, VIEW_H - 26);
  }

  function paintParticles(state) {
    // Catch rings first, under the sparks: an expanding circle that says
    // "caught" at the exact spot it happened.
    for (const ring of state.rings || []) {
      const t = 1 - ring.life / ring.max;
      ctx.globalAlpha = Math.max(0, ring.life / ring.max) * 0.9;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r + t * 30, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.max);
      ctx.fillStyle = f.color;
      ctx.font = '800 20px system-ui, sans-serif';
      // Keep the popup on screen even when its orb fell near an edge.
      const fx = Math.max(90, Math.min(VIEW_W - 90, f.x));
      ctx.fillText(f.text, fx, f.y);
    }
    ctx.globalAlpha = 1;
  }

  // A centre-screen announcement (a new wave, a surge) that fades on its own
  // timer, big enough to read in a screenshot.
  function paintBanner(state) {
    if (!state.banner || state.bannerT <= 0) return;
    const a = Math.min(1, state.bannerT / 0.5, (1.6 - state.bannerT) * 3);
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.textAlign = 'center';
    ctx.fillStyle = state.bannerColor || COLORS.hud;
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.shadowColor = state.bannerColor || COLORS.hud;
    ctx.shadowBlur = 18;
    ctx.fillText(state.banner, VIEW_W / 2, 218);
    ctx.restore();
  }

  function dim(alpha) {
    ctx.fillStyle = `rgba(5,8,20,${alpha})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  function paintTitle(state, best) {
    dim(0.45);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.auroraA;
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('A U R O R A   S A L V A G E', VIEW_W / 2, 150);
    // The name in an aurora gradient with a soft glow: the game's signature.
    const titleGrad = ctx.createLinearGradient(VIEW_W / 2 - 320, 0, VIEW_W / 2 + 320, 0);
    titleGrad.addColorStop(0, COLORS.auroraA);
    titleGrad.addColorStop(0.5, '#eafcff');
    titleGrad.addColorStop(1, COLORS.auroraB);
    ctx.save();
    ctx.shadowColor = 'rgba(34,230,200,0.55)';
    ctx.shadowBlur = 26;
    ctx.fillStyle = titleGrad;
    ctx.font = '800 92px system-ui, sans-serif';
    ctx.fillText('LUMEN CATCH', VIEW_W / 2, 188);
    ctx.restore();
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText('Catch the falling light. Dodge the void mines. Chain the combo.', VIEW_W / 2, 306);
    // The legend, drawn as the things themselves, in their own colours.
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillStyle = COLORS.orb;
    ctx.fillText('◉ lumen orb  +10 × combo', VIEW_W / 2 - 330, 352);
    ctx.fillStyle = COLORS.prism;
    ctx.fillText('◆ prism  +50', VIEW_W / 2 - 40, 352);
    ctx.fillStyle = COLORS.surge;
    ctx.fillText('✦ surge orb  DOUBLE points', VIEW_W / 2 + 268, 352);
    ctx.fillStyle = COLORS.mine;
    ctx.fillText('✹ mine  −1 life', VIEW_W / 2 + 268, 386);
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('graze a mine for +5 — risk pays', VIEW_W / 2 - 150, 386);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '800 26px system-ui, sans-serif';
    const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    ctx.fillText('Press ENTER or click to play', VIEW_W / 2, 448);
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('Steer with ← →, A / D, or the mouse  •  every 15 catches the wave rises', VIEW_W / 2, 496);
    if (best > 0) {
      ctx.fillStyle = COLORS.gold;
      ctx.font = '800 20px system-ui, sans-serif';
      ctx.fillText(`BEST  ${best}`, VIEW_W / 2, 538);
    }
  }

  function paintPaused() {
    dim(0.62);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.hud;
    ctx.font = '800 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, 300);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Press P to carry on  •  R to restart', VIEW_W / 2, 372);
  }

  function paintOver(state, best) {
    dim(0.62);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.danger;
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText('THE SKIFF IS DOWN', VIEW_W / 2, 116);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '800 76px system-ui, sans-serif';
    ctx.fillText('GAME OVER', VIEW_W / 2, 158);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('FINAL SCORE', VIEW_W / 2, 282);
    // The final score inside a gold ring: the number the run is remembered by.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,217,77,0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(VIEW_W / 2, 356, 190, 62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = COLORS.gold;
    ctx.font = '800 72px system-ui, sans-serif';
    ctx.fillText(String(state.score), VIEW_W / 2, 308);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText(
      `Wave ${state.wave}   •   ${state.caught} orbs caught   •   best combo x${Math.max(1, Math.min(state.bestCombo, 8))}`,
      VIEW_W / 2,
      440,
    );
    if (state.score >= best && state.score > 0) {
      ctx.fillStyle = COLORS.gold;
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.fillText('★ NEW BEST ★', VIEW_W / 2, 478);
    } else if (best > 0) {
      ctx.fillStyle = COLORS.hudDim;
      ctx.font = '600 19px system-ui, sans-serif';
      ctx.fillText(`Best ${best}`, VIEW_W / 2, 478);
    }
    ctx.fillStyle = COLORS.hud;
    ctx.font = '800 24px system-ui, sans-serif';
    const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    ctx.fillText('Press R to play again', VIEW_W / 2, 536);
    ctx.globalAlpha = 1;
  }

  return {
    paint(screen, state, best) {
      ctx.save();
      ctx.textBaseline = 'top';
      // A mine hit shakes the whole frame for a beat.
      if (state.shake > 0) {
        ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }
      paintSky(state, state.time);
      for (const orb of state.orbs) paintOrb(orb);
      for (const mine of state.mines) paintMine(mine);
      paintParticles(state);
      if (screen !== SCREEN_TITLE) paintSkiff(state);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) paintHud(state);
      if (screen === SCREEN_PLAY) paintBanner(state);
      if (state.flash > 0) {
        ctx.fillStyle = `rgba(255,77,94,${(state.flash * 0.35).toFixed(3)})`;
        ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
      }
      if (screen === SCREEN_TITLE) paintTitle(state, best);
      else if (screen === SCREEN_PAUSED) paintPaused();
      else if (screen === SCREEN_OVER) paintOver(state, best);
      ctx.restore();
    },
  };
}
