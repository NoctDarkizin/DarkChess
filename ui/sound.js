(function () {
  globalThis.DC = globalThis.DC || {};

/**
 * Efeitos sonoros sintetizados via Web Audio API (sem arquivos externos).
 */
let audioCtx = null;
let enabled = true;

function setSoundEnabled(val) {
  enabled = Boolean(val);
}

function isSoundEnabled() {
  return enabled;
}

function ensureAudio() {
  if (!enabled) return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function tone(freq, dur, type = 'triangle', gainVal = 0.08, delay = 0) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, now);
  g.gain.setValueAtTime(gainVal, now);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(now);
  o.stop(now + dur + 0.02);
}

function playSfx(kind) {
  if (!enabled) return;
  if (kind === 'move') tone(320, 0.07, 'sine', 0.07);
  else if (kind === 'capture') { tone(180, 0.09, 'triangle', 0.11); tone(110, 0.08, 'sine', 0.09, 0.03); }
  else if (kind === 'check') { tone(580, 0.1, 'sawtooth', 0.05); tone(440, 0.12, 'triangle', 0.06, 0.08); }
  else if (kind === 'brilliant') { tone(523, 0.16, 'sine', 0.08); tone(659, 0.18, 'sine', 0.08, 0.07); tone(784, 0.28, 'sine', 0.09, 0.14); }
  else if (kind === 'gameover') { tone(440, 0.18, 'triangle', 0.08); tone(554, 0.18, 'triangle', 0.08, 0.14); tone(659, 0.35, 'triangle', 0.09, 0.28); }
}


  Object.assign(globalThis.DC, {
    setSoundEnabled,
    isSoundEnabled,
    playSfx
  });
})();
