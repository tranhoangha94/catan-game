// Hextide — all sound effects, synthesised with Web Audio (no audio files).
// Each sound is a function (c, out, t): it schedules nodes on context `c`, into `out`, starting at time `t`.
const NOTE = (() => { const s = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }; return n => 440 * 2 ** ((s[n[0]] + 12 * (+n[1] + 1) - 69) / 12); })();

function env(c, out, t, peak, attack, decay) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(out); return g;
}
function tone(c, out, t, f, { type = 'sine', peak = .2, attack = .005, decay = .2, to = f } = {}) {
  const o = c.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  o.connect(env(c, out, t, peak, attack, decay)); o.start(t); o.stop(t + attack + decay + .02);
}
const noiseBuf = new WeakMap();
function noise(c, out, t, { type = 'bandpass', f = 1500, q = 1, to = f, peak = .3, attack = .002, decay = .08 } = {}) {
  let b = noiseBuf.get(c);
  if (!b) { b = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noiseBuf.set(c, b); }
  const s = c.createBufferSource(); s.buffer = b; s.loop = true;
  const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f, t); if (to !== f) fl.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  s.connect(fl).connect(env(c, out, t, peak, attack, decay)); s.start(t, Math.random() * .5); s.stop(t + attack + decay + .02);
}
// plucked marimba-like note: fundamental plus a short bright overtone
const pluck = (c, o, t, n, peak = .22, decay = .35) => { const f = typeof n === 'string' ? NOTE(n) : n; tone(c, o, t, f, { peak, decay }); tone(c, o, t, f * 4, { peak: peak * .25, decay: decay * .25 }); };
const knock = (c, o, t, f = 180, peak = .5) => { tone(c, o, t, f, { peak, decay: .11, to: f * .55 }); noise(c, o, t, { f: f * 7, q: 1.2, peak: peak * .7, decay: .045 }); };
const horn = (c, o, t, n, decay, peak = .1) => { const f = NOTE(n); tone(c, o, t, f, { type: 'triangle', peak: peak * 1.5, attack: .03, decay }); tone(c, o, t, f * 1.004, { type: 'sawtooth', peak: peak * .3, attack: .03, decay }); };

export const SOUNDS = {
  click: (c, o, t) => { tone(c, o, t, 900, { peak: .3, decay: .05, to: 620 }); },
  error: (c, o, t) => { tone(c, o, t, 220, { type: 'triangle', peak: .22, decay: .12, to: 180 }); tone(c, o, t + .12, 175, { type: 'triangle', peak: .22, decay: .18, to: 140 }); },
  shake: (c, o, t) => { for (let i = 0; i < 5; i++) noise(c, o, t + i * .055 + Math.random() * .02, { f: 2200 + Math.random() * 1400, q: 2, peak: .8, decay: .04 }); },
  diceHit: (c, o, t, v = 1) => { const f = 240 + Math.random() * 120; knock(c, o, t, f, .8 * v); noise(c, o, t, { f: 3400, q: 1.5, peak: .7 * v, decay: .035 }); },
  total: (c, o, t) => { pluck(c, o, t, 'G5', .16, .25); pluck(c, o, t + .07, 'C6', .16, .35); },
  turn: (c, o, t) => { pluck(c, o, t, 'E5', .2, .5); pluck(c, o, t + .13, 'A5', .2, .7); },
  gain: (c, o, t) => ['C5', 'E5', 'G5'].forEach((n, i) => pluck(c, o, t + i * .07, n, .2, .3)),
  road: (c, o, t) => { knock(c, o, t, 210, .4); knock(c, o, t + .1, 250, .32); },
  village: (c, o, t) => { [0, .13, .26].forEach((d, i) => knock(c, o, t + d, 170 + i * 25, .42)); pluck(c, o, t + .36, 'G5', .16, .45); },
  city: (c, o, t) => { [0, .11, .22].forEach((d, i) => knock(c, o, t + d, 130 + i * 20, .45)); ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => pluck(c, o, t + .34 + i * .08, n, .18, .55)); },
  card: (c, o, t) => { noise(c, o, t, { type: 'highpass', f: 1800, to: 5200, peak: .3, attack: .03, decay: .12 }); pluck(c, o, t + .13, 'D6', .16, .25); },
  play: (c, o, t) => { noise(c, o, t, { f: 700, to: 3200, q: .8, peak: .22, attack: .08, decay: .2 }); ['A4', 'D5', 'F5'].forEach((n, i) => pluck(c, o, t + .12 + i * .06, n, .16, .5)); },
  trade: (c, o, t) => [0, .08, .19].forEach((d, i) => { [2100, 3170, 4730].forEach(f => tone(c, o, t + d, f * (1 + i * .05), { peak: .06, decay: .18 })); }),
  seven: (c, o, t) => { [[0, 98], [.16, 98], [.32, 73]].forEach(([d, f]) => { tone(c, o, t + d, f * 1.6, { peak: .55, decay: .28, to: f * .8 }); noise(c, o, t + d, { type: 'lowpass', f: 420, peak: .3, decay: .1 }); }); horn(c, o, t + .34, 'D3', .8, .13); },
  robber: (c, o, t) => { [0, .14].forEach(d => { tone(c, o, t + d, 130, { peak: .5, decay: .14, to: 62 }); noise(c, o, t + d, { type: 'lowpass', f: 600, peak: .22, decay: .07 }); }); },
  steal: (c, o, t) => { noise(c, o, t, { f: 3600, to: 800, q: 1, peak: .6, attack: .02, decay: .18 }); tone(c, o, t + .05, 620, { type: 'triangle', peak: .3, decay: .22, to: 260 }); },
  award: (c, o, t) => [['G4', 0, .16], ['C5', .14, .16], ['E5', .28, .7]].forEach(([n, d, l]) => horn(c, o, t + d, n, l, .13)),
  win: (c, o, t) => { [['C5', 0, .16], ['C5', .15, .1], ['C5', .25, .1], ['E5', .36, .25], ['G5', .58, .25], ['C6', .8, 1.2]].forEach(([n, d, l]) => horn(c, o, t + d, n, l, .13)); ['C4', 'E4', 'G4'].forEach(n => horn(c, o, t + .8, n, 1.2, .06)); ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => pluck(c, o, t + .95 + i * .09, n, .08, .6)); },
  lose: (c, o, t) => [['G4', 0, .3], ['F4', .28, .3], ['D4', .56, .3], ['C4', .84, .9]].forEach(([n, d, l]) => horn(c, o, t + d, n, l, .12)),
};

let on = true;
try { on = localStorage.getItem('hextide.sound') !== '0'; } catch (e) { /* storage blocked */ }
let ctx = null, master = null;
const last = {};

export function buildMaster(c) {
  const g = c.createGain(), comp = c.createDynamicsCompressor(); // the compressor keeps stacked sounds from clipping
  g.gain.value = 1.2; comp.threshold.value = -12; comp.ratio.value = 6;
  g.connect(comp).connect(c.destination); return g;
}
// Browsers only allow audio after the player has clicked or pressed a key.
function unlock() {
  if (!on) return;
  if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); master = buildMaster(ctx); }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
}
['pointerdown', 'pointerup', 'keydown'].forEach(e => window.addEventListener(e, unlock, true));
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else if (on) unlock(); });

function play(name, arg) {
  if (!on || !ctx || ctx.state !== 'running' || !SOUNDS[name]) return false;
  const now = ctx.currentTime;
  if (name !== 'diceHit' && now - (last[name] ?? -1) < .05) return false; // same sound twice in one frame
  last[name] = now; SOUNDS[name](ctx, master, now + .005, arg); return true;
}
function setOn(v) {
  on = v; try { localStorage.setItem('hextide.sound', v ? '1' : '0'); } catch (e) { /* storage blocked */ }
  if (v) { unlock(); if (ctx) ctx.resume().then(() => play('turn')).catch(() => {}); } else if (ctx) ctx.suspend().catch(() => {});
}
window.Sfx = { play, setOn, get on() { return on; }, get state() { return ctx ? ctx.state : 'none'; }, SOUNDS, buildMaster };
