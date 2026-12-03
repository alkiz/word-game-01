// Sound, synthesized with WebAudio oscillators: no audio files, no network.
// Every call is guarded, so a browser without audio still plays silently.
let ctx = null;
let muted = false;

try {
  muted = localStorage.getItem('forgewords-muted') === '1';
} catch {
  muted = false;
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = Boolean(value);
  try {
    localStorage.setItem('forgewords-muted', muted ? '1' : '0');
  } catch {
    // Storage blocked: mute still applies for this visit.
  }
}

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AudioCtx = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone(freq, dur, type, vol, delay) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = ac.currentTime + (delay ?? 0);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  } catch {
    // Audio is decoration; a failure never breaks the game.
  }
}

/** Short named effects: forge (rising anvil strike), hit, error, victory, click, defeat. */
export function sfx(name) {
  if (muted) return;
  if (name === 'click') tone(660, 0.06, 'triangle', 0.08, 0);
  else if (name === 'forge') {
    tone(220, 0.12, 'square', 0.12, 0);
    tone(330, 0.12, 'square', 0.12, 0.07);
    tone(440, 0.2, 'square', 0.14, 0.14);
    tone(880, 0.25, 'sine', 0.1, 0.14);
  } else if (name === 'hit') {
    tone(140, 0.18, 'sawtooth', 0.14, 0);
    tone(90, 0.22, 'sawtooth', 0.12, 0.05);
  } else if (name === 'error') {
    tone(180, 0.14, 'sawtooth', 0.1, 0);
    tone(140, 0.18, 'sawtooth', 0.1, 0.1);
  } else if (name === 'victory') {
    tone(523, 0.16, 'triangle', 0.13, 0);
    tone(659, 0.16, 'triangle', 0.13, 0.12);
    tone(784, 0.22, 'triangle', 0.14, 0.24);
    tone(1047, 0.34, 'triangle', 0.13, 0.36);
  } else if (name === 'defeat') {
    tone(392, 0.25, 'sawtooth', 0.1, 0);
    tone(311, 0.25, 'sawtooth', 0.1, 0.2);
    tone(233, 0.45, 'sawtooth', 0.1, 0.4);
  }
}
