// Tiny synthesised sound: no audio files, no network, just the Web Audio
// oscillator. Every effect is one short envelope so a catch, a hit and a wave
// each have a sound the player can tell apart at a glance of the ear.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  // One blip: an oscillator that slides from `from` Hz to `to` Hz over `dur`
  // seconds, fading out, through a gain node so it never clicks.
  function blip(from, to, dur, type, volume) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    // A catch climbs a little higher with the combo, so a hot streak sounds hot.
    catch(combo) {
      const base = 520 + Math.min(combo, 8) * 45;
      blip(base, base * 1.6, 0.09, 'sine', 0.16);
    },
    prism() {
      blip(660, 990, 0.1, 'sine', 0.16);
      window.setTimeout(() => blip(990, 1320, 0.12, 'sine', 0.14), 70);
    },
    // The surge: a quick rising run of notes, brighter than a prism.
    surge() {
      blip(523, 784, 0.09, 'square', 0.08);
      window.setTimeout(() => blip(784, 1046, 0.09, 'square', 0.08), 60);
      window.setTimeout(() => blip(1046, 1568, 0.14, 'square', 0.08), 120);
    },
    // A graze is a whisper of a blip: noted, not celebrated.
    graze() {
      blip(1500, 1900, 0.05, 'sine', 0.06);
    },
    hit() {
      blip(220, 55, 0.28, 'sawtooth', 0.2);
    },
    wave() {
      blip(392, 392, 0.1, 'triangle', 0.14);
      window.setTimeout(() => blip(523, 523, 0.12, 'triangle', 0.14), 90);
      window.setTimeout(() => blip(659, 659, 0.16, 'triangle', 0.14), 180);
    },
    over() {
      blip(330, 330, 0.16, 'triangle', 0.15);
      window.setTimeout(() => blip(262, 262, 0.18, 'triangle', 0.15), 140);
      window.setTimeout(() => blip(196, 175, 0.3, 'triangle', 0.15), 300);
    },
    start() {
      blip(262, 523, 0.14, 'triangle', 0.15);
    },
  };
}
