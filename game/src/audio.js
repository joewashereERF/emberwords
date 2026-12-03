// Emberwords — tiny WebAudio bleeps. No audio files, no network.
// Everything is an oscillator + gain envelope. Muted until the first
// user gesture (browser autoplay rule).
let ctx = null;
let muted = false;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function blip(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type || "sine";
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol || 0.08, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  unlock() { ac(); },
  toggleMute() { muted = !muted; return muted; },
  isMuted() { return muted; },
  // tile picked while spelling
  pick(step) { blip(420 + step * 45, 0.07, "triangle", 0.07); },
  // valid word submitted — rising arpeggio
  score(points) {
    const base = 520 + Math.min(points, 60) * 4;
    blip(base, 0.09, "triangle", 0.09);
    setTimeout(() => blip(base * 1.25, 0.09, "triangle", 0.09), 70);
    setTimeout(() => blip(base * 1.5, 0.14, "triangle", 0.1), 140);
  },
  // invalid word — low buzz
  invalid() { blip(160, 0.18, "sawtooth", 0.06, 90); },
  // ember ignites — crackle
  ignite() { blip(900, 0.08, "square", 0.04, 300); },
  // ember explodes — noise-ish thud
  explode() {
    blip(220, 0.3, "sawtooth", 0.12, 40);
    blip(90, 0.35, "sine", 0.14, 35);
  },
  // round / draft chime
  chime() { blip(660, 0.12, "sine", 0.09); setTimeout(() => blip(880, 0.18, "sine", 0.09), 110); },
  // win fanfare
  win() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.22, "triangle", 0.1), i * 120));
  },
  // lose — descending
  lose() {
    [392, 330, 262].forEach((f, i) => setTimeout(() => blip(f, 0.25, "triangle", 0.08), i * 150));
  },
};
