// The renderer: everything the player sees, painted on one canvas. The HUD is
// part of the picture, not DOM: the score sits at the top, the lives in a
// corner, the wave number opposite them, and the game-over screen shows the
// final score large. Screenshots are frames of this same paint.
import {
  COLORS,
  LIVES,
  MINE_R,
  ORB_R,
  PRISM_R,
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
    sky.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Three slow aurora bands, drawn as soft sine ribbons across the sky.
    const bands = [
      { color: COLORS.auroraA, y: 120, amp: 26, alpha: 0.16, speed: 0.22 },
      { color: COLORS.auroraB, y: 210, amp: 34, alpha: 0.13, speed: -0.16 },
      { color: COLORS.auroraC, y: 300, amp: 22, alpha: 0.1, speed: 0.12 },
    ];
    for (const band of bands) {
      ctx.beginPath();
      for (let x = 0; x <= VIEW_W; x += 16) {
        const y = band.y + Math.sin(x * 0.006 + time * band.speed) * band.amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let x = VIEW_W; x >= 0; x -= 16) {
        const y = band.y + 46 + Math.sin(x * 0.006 + time * band.speed) * band.amp;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = band.color;
      ctx.globalAlpha = band.alpha;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Stars twinkle by their own phase, never by chance per frame.
    for (const star of state.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(star.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#dfe8ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function paintOrb(orb) {
    const pulse = 1 + Math.sin(orb.spin * 2) * 0.08;
    const r = orb.r * pulse;
    const glow = ctx.createRadialGradient(orb.x, orb.y, 1, orb.x, orb.y, r * 2.6);
    glow.addColorStop(0, orb.kind === 'prism' ? 'rgba(255,217,77,0.55)' : 'rgba(55,242,255,0.5)');
    glow.addColorStop(1, 'rgba(55,242,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = orb.kind === 'prism' ? COLORS.prism : COLORS.orb;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.orbCore;
    ctx.beginPath();
    ctx.arc(orb.x - r * 0.25, orb.y - r * 0.25, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    if (orb.kind === 'prism') {
      // A prism is a diamond, not a disc, so the bonus reads at a glance.
      ctx.strokeStyle = '#fff7cc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(orb.x, orb.y - r - 4);
      ctx.lineTo(orb.x + r + 4, orb.y);
      ctx.lineTo(orb.x, orb.y + r + 4);
      ctx.lineTo(orb.x - r - 4, orb.y);
      ctx.closePath();
      ctx.stroke();
    }
  }

  function paintMine(mine) {
    ctx.save();
    ctx.translate(mine.x, mine.y);
    ctx.rotate(mine.spin * 0.4);
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, MINE_R * 2.2);
    glow.addColorStop(0, 'rgba(255,77,94,0.4)');
    glow.addColorStop(1, 'rgba(255,77,94,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, MINE_R * 2.2, 0, Math.PI * 2);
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
    ctx.fillStyle = COLORS.mine;
    ctx.beginPath();
    ctx.arc(-4, -4, 3, 0, Math.PI * 2);
    ctx.fill();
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
    // A soft engine glow under the hull.
    const glow = ctx.createRadialGradient(0, 10, 2, 0, 10, 44);
    glow.addColorStop(0, 'rgba(255,179,71,0.5)');
    glow.addColorStop(1, 'rgba(255,179,71,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 10, 44, 0, Math.PI * 2);
    ctx.fill();
    // Hull: a flat-bottomed skiff with a lit cabin and a catching net arc.
    ctx.fillStyle = COLORS.skiff;
    ctx.beginPath();
    ctx.moveTo(-SKIFF_W / 2, -4);
    ctx.lineTo(-SKIFF_W / 2 + 12, -SKIFF_H);
    ctx.lineTo(SKIFF_W / 2 - 12, -SKIFF_H);
    ctx.lineTo(SKIFF_W / 2, -4);
    ctx.lineTo(SKIFF_W / 2 - 8, 8);
    ctx.lineTo(-SKIFF_W / 2 + 8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = COLORS.auroraA;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -SKIFF_H + 2, SKIFF_W / 2 - 6, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.fillStyle = COLORS.skiffTrim;
    ctx.beginPath();
    ctx.arc(0, -SKIFF_H + 4, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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
    if (state.combo >= 2) {
      const mult = Math.max(1, Math.min(state.combo, 8));
      ctx.textAlign = 'center';
      ctx.fillStyle = COLORS.gold;
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.fillText(`COMBO x${mult}  (${state.combo})`, VIEW_W / 2, 84);
      ctx.fillStyle = 'rgba(255,217,77,0.25)';
      roundRect(ctx, VIEW_W / 2 - 70, 112, 140, 6, 3);
      ctx.fill();
      ctx.fillStyle = COLORS.gold;
      roundRect(ctx, VIEW_W / 2 - 70, 112, 140 * (mult / 8), 6, 3);
      ctx.fill();
    }

    // Bottom hint line, quiet, so a first-time player knows the keys.
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(159,176,216,0.75)';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('← → or mouse to steer   •   P pause   •   M mute', VIEW_W / 2, VIEW_H - 26);
  }

  function paintParticles(state) {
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

  function dim() {
    ctx.fillStyle = 'rgba(5,8,20,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  function paintTitle(state, best) {
    dim();
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.auroraA;
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('A U R O R A   S A L V A G E', VIEW_W / 2, 168);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '800 84px system-ui, sans-serif';
    ctx.fillText('LUMEN CATCH', VIEW_W / 2, 204);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText('Catch the falling light. Dodge the void mines. Chain the combo.', VIEW_W / 2, 312);
    ctx.fillStyle = COLORS.orb;
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('◉ lumen orb  +10 × combo      ◆ prism  +50      ✹ mine  −1 life', VIEW_W / 2, 356);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '800 26px system-ui, sans-serif';
    const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    ctx.fillText('Press ENTER or click to play', VIEW_W / 2, 428);
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('Steer with ← →, A / D, or the mouse  •  every 15 catches the wave rises', VIEW_W / 2, 478);
    if (best > 0) {
      ctx.fillStyle = COLORS.gold;
      ctx.font = '800 20px system-ui, sans-serif';
      ctx.fillText(`BEST  ${best}`, VIEW_W / 2, 522);
    }
  }

  function paintPaused() {
    dim();
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.hud;
    ctx.font = '800 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', VIEW_W / 2, 300);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Press P to carry on  •  R to restart', VIEW_W / 2, 372);
  }

  function paintOver(state, best) {
    dim();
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
    ctx.fillStyle = COLORS.gold;
    ctx.font = '800 72px system-ui, sans-serif';
    ctx.fillText(String(state.score), VIEW_W / 2, 308);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText(
      `Wave ${state.wave}   •   ${state.caught} orbs caught   •   best combo x${Math.max(1, Math.min(state.bestCombo, 8))}`,
      VIEW_W / 2,
      424,
    );
    if (state.score >= best && state.score > 0) {
      ctx.fillStyle = COLORS.gold;
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.fillText('★ NEW BEST ★', VIEW_W / 2, 466);
    } else if (best > 0) {
      ctx.fillStyle = COLORS.hudDim;
      ctx.font = '600 19px system-ui, sans-serif';
      ctx.fillText(`Best ${best}`, VIEW_W / 2, 466);
    }
    ctx.fillStyle = COLORS.hud;
    ctx.font = '800 24px system-ui, sans-serif';
    const pulse = 0.75 + 0.25 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    ctx.fillText('Press R to play again', VIEW_W / 2, 530);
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
