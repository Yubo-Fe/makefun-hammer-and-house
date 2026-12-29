// Synthesized arena sound, no audio files: the low rumble of granite on
// pebbled ice, the clack of a take-out, broom swish while sweeping, and a
// crowd that swells when an end is scored. Everything is WebAudio nodes.

let ctx = null;
let master = null;
let muted = false;
let rumbleNodes = null;
let sweepNodes = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() { return muted; }

function noiseBuffer(seconds) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function noiseSource(seconds, loop = false) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(seconds);
  src.loop = loop;
  return src;
}

// Continuous delivery rumble; call setRumble(speed) each frame, stopRumble()
// when the stone rests. Pitch and loudness follow the stone.
export function startRumble() {
  if (!ctx || rumbleNodes) return;
  const src = noiseSource(2, true);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 240;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(master);
  src.start();
  rumbleNodes = { src, filter, gain };
}

export function setRumble(speed) {
  if (!ctx || !rumbleNodes) return;
  const t = ctx.currentTime;
  const level = Math.min(0.34, speed / 900);
  rumbleNodes.gain.gain.setTargetAtTime(level, t, 0.08);
  rumbleNodes.filter.frequency.setTargetAtTime(160 + speed * 0.9, t, 0.08);
}

export function stopRumble() {
  if (!ctx || !rumbleNodes) return;
  const { src, gain } = rumbleNodes;
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
  setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } }, 300);
  rumbleNodes = null;
}

// Broom swish while sweeping: band-passed noise with a scrubbing wobble.
export function startSweepSound() {
  if (!ctx || sweepNodes) return;
  const src = noiseSource(2, true);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2600;
  filter.Q.value = 0.7;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(0.12, ctx.currentTime, 0.05);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 7;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 900;
  lfo.connect(lfoGain).connect(filter.frequency);
  src.connect(filter).connect(gain).connect(master);
  src.start(); lfo.start();
  sweepNodes = { src, gain, lfo };
}

export function stopSweepSound() {
  if (!ctx || !sweepNodes) return;
  const { src, gain, lfo } = sweepNodes;
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  setTimeout(() => { try { src.stop(); lfo.stop(); } catch { /* done */ } }, 250);
  sweepNodes = null;
}

// Granite clack: short bright burst plus a low thock, scaled by impact.
export function stoneClack(power) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const level = Math.min(0.6, 0.12 + power / 420);
  const burst = noiseSource(0.08);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 1800;
  const g1 = ctx.createGain();
  g1.gain.setValueAtTime(level, t);
  g1.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  burst.connect(hp).connect(g1).connect(master);
  burst.start(t);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(210, t);
  osc.frequency.exponentialRampToValueAtTime(90, t + 0.12);
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(level * 0.8, t);
  g2.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  osc.connect(g2).connect(master);
  osc.start(t); osc.stop(t + 0.16);
}

export function releaseWhoosh() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = noiseSource(0.5);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(500, t);
  filter.frequency.exponentialRampToValueAtTime(1800, t + 0.28);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(0.16, t + 0.12);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

// Crowd swell for a scored end; bigger for a crooked number.
export function crowdCheer(points) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const src = noiseSource(2.4);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.45;
  const gain = ctx.createGain();
  const peak = 0.1 + Math.min(0.22, points * 0.05);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + 0.35);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

export function uiClick() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = 660;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.08, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + 0.08);
}
