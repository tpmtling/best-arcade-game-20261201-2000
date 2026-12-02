// Lumen Catch: tuning for one screen of arcade play. All numbers live here so a
// balance pass touches this file only.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const STEP = 1 / 60;
export const LIVES = 3;
export const BEST_KEY = 'lumen-catch-best';

// The skiff the player steers along the bottom of the screen.
export const SKIFF_Y = 648;
export const SKIFF_W = 92;
export const SKIFF_H = 26;
export const SKIFF_SPEED = 560; // px per second, keyboard top speed
export const SKIFF_ACCEL = 3200; // px per second squared: the skiff leans into a move, then settles
export const SKIFF_MOUSE_SPEED = 26; // lerp factor per frame toward the pointer

// Falling things. Orbs are the catch; mines are the threat; prisms are rare bonuses.
export const ORB_R = 13;
export const ORB_SCORE = 10;
export const PRISM_R = 16;
export const PRISM_SCORE = 50;
export const MINE_R = 17;
export const CATCH_BAND = 46; // vertical band around the skiff that counts as a catch
export const MISS_LINE = 700; // an orb crossing this line uncaught breaks the combo

// Combo: each catch without a miss raises the multiplier, capped here.
export const COMBO_MAX = 8;
export const COMBO_STEP = 15; // catches that lift the wave number by one

// Waves: speed and spawn rate grow with the wave; patterns rotate with it.
export const BASE_FALL = 170; // px per second at wave 1
export const FALL_PER_WAVE = 26;
export const BASE_SPAWN = 0.52; // seconds between spawns at wave 1
export const SPAWN_FLOOR = 0.24;
export const MINE_SHARE = 0.22; // share of spawns that are mines at wave 1
export const MINE_SHARE_PER_WAVE = 0.02;
export const PRISM_EVERY = 24; // one prism every Nth spawn, roughly

// The surge orb: rare, golden, and catching it doubles every point for a
// while — the one moment the game asks the player to take a risk for it.
export const SURGE_EVERY = 29; // a surge orb on this spawn cadence, offset from the prism's
export const SURGE_AT = 11; // which spawn in the cadence carries it
export const SURGE_R = 15;
export const SURGE_SCORE = 25;
export const DOUBLE_TIME = 8; // seconds of double points after a surge catch

// Grazing: a mine that passes within this many px of the hull without
// touching it pays a small bonus — risk, priced.
export const GRAZE_BAND = 34;
export const GRAZE_POINTS = 5;

// Feel: hit-stop, invulnerability and the flash that explains a lost life.
export const HIT_STOP = 0.14; // seconds the world freezes on a mine hit
export const INVULN = 1.6; // seconds of blinking safety after a hit
export const SHAKE = 9; // px of screen shake on a mine hit

// Colours: a dark aurora sky, cyan light to catch, red dark to dodge.
export const COLORS = {
  skyTop: '#0b1030',
  skyBottom: '#131a3d',
  auroraA: '#22e6c8',
  auroraB: '#7b5cff',
  auroraC: '#ff5fa2',
  orb: '#37f2ff',
  orbCore: '#eafcff',
  prism: '#ffd94d',
  surge: '#ffe066',
  mine: '#ff4d5e',
  mineCore: '#2b0a12',
  skiff: '#ffb347',
  skiffTrim: '#fff3d6',
  hud: '#f4f7ff',
  hudDim: '#9fb0d8',
  danger: '#ff5b6a',
  gold: '#ffd94d',
};
