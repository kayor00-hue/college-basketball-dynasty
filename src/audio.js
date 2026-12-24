// Tiny synthesised sound effects, made with the Web Audio API so the game
// needs no audio files. Everything is wrapped so a missing or blocked
// AudioContext never stops the game.

let ctx = null;
let muted = false;

function context() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch (e) {
    ctx = null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = context();
  if (c && c.state === 'suspended') {
    c.resume().catch(() => {});
  }
}

export function setMuted(value) {
  muted = !!value;
}

export function isMuted() {
  return muted;
}

function tone(freq, toFreq, duration, type, volume, delay = 0) {
  const c = context();
  if (!c || muted) return;
  try {
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (toFreq && toFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(toFreq, t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  } catch (e) {
    // Sound is a nicety; never let it break the game.
  }
}

export function sfx(name) {
  switch (name) {
    case 'shoot':
      tone(280, 620, 0.18, 'triangle', 0.07);
      break;
    case 'rim':
      tone(210, 150, 0.12, 'square', 0.05);
      break;
    case 'swish':
      tone(660, 700, 0.11, 'sine', 0.08);
      tone(900, 1200, 0.2, 'sine', 0.07, 0.08);
      break;
    case 'miss':
      tone(200, 130, 0.18, 'sine', 0.05);
      break;
    case 'buzzer':
      tone(170, 170, 0.7, 'sawtooth', 0.08);
      break;
    case 'click':
      tone(700, 700, 0.05, 'square', 0.05);
      break;
    case 'whistle':
      tone(1250, 1500, 0.12, 'square', 0.05);
      tone(1500, 1250, 0.16, 'square', 0.05, 0.13);
      break;
    case 'coin':
      tone(880, 880, 0.06, 'square', 0.05);
      tone(1320, 1320, 0.12, 'square', 0.05, 0.06);
      break;
    case 'cheer':
      tone(330, 520, 0.3, 'triangle', 0.05);
      tone(440, 660, 0.35, 'triangle', 0.045, 0.12);
      tone(550, 880, 0.4, 'sine', 0.05, 0.24);
      break;
    case 'win':
      tone(523, 523, 0.12, 'triangle', 0.07);
      tone(659, 659, 0.12, 'triangle', 0.07, 0.12);
      tone(784, 784, 0.14, 'triangle', 0.07, 0.24);
      tone(1046, 1046, 0.3, 'triangle', 0.08, 0.38);
      break;
    case 'lose':
      tone(330, 262, 0.22, 'sine', 0.06);
      tone(262, 196, 0.3, 'sine', 0.06, 0.2);
      break;
    case 'train':
      tone(300, 500, 0.14, 'square', 0.045);
      tone(500, 700, 0.14, 'square', 0.045, 0.12);
      break;
    default:
      break;
  }
}
