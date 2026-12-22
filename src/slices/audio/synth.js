// Offline synth toolkit. A Synth stacks layers (tones, noise, FM, metal...)
// into one OfflineAudioContext graph; bank.js renders that to an AudioBuffer.
// Nothing in here ever runs on the live context, so recipes can be as lush as
// they like: playback costs one BufferSource no matter how many layers.
//
// All times are seconds from the start of the sound, all envelopes are
// attack / hold / exponential decay.

export const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Small seeded generator so every boot renders the same (tested) sounds.
export function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Shared raw material: noise and impulse responses, made once per sample rate.

const NOISE_SEC = 2;

function noiseData(sr, color, rand) {
  const d = new Float32Array(Math.floor(sr * NOISE_SEC));
  if (color === 'white') {
    for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1;
  } else if (color === 'pink') {
    let a = 0, b = 0, c = 0;
    for (let i = 0; i < d.length; i++) {
      const w = rand() * 2 - 1;
      a = 0.99765 * a + w * 0.099046;
      b = 0.963 * b + w * 0.2965164;
      c = 0.57 * c + w * 1.0526913;
      d[i] = a + b + c + w * 0.1848;
    }
  } else if (color === 'brown') {
    let y = 0;
    for (let i = 0; i < d.length; i++) d[i] = y = (y + 0.02 * (rand() * 2 - 1)) / 1.02;
  } else { // crackle: sparse decaying impulses for sparks, embers, debris
    let env = 0, sign = 1;
    const p = 72 / sr, k = Math.pow(0.985, 48000 / sr);
    for (let i = 0; i < d.length; i++) {
      if (rand() < p) { env = 0.3 + rand() * 0.7; sign = rand() < 0.5 ? -1 : 1; }
      env *= k;
      d[i] = sign * env * (0.4 + rand() * 0.6);
    }
  }
  let m = 0;
  for (let i = 0; i < d.length; i++) { const v = d[i] < 0 ? -d[i] : d[i]; if (v > m) m = v; }
  for (let i = 0; i < d.length; i++) d[i] *= 0.95 / m;
  return d;
}

// Stereo impulse: early reflections, then a tail that darkens as it decays.
function impulseData(sr, sec, early, rand) {
  const n = Math.floor(sr * sec), k = 6.9 / sec, out = [];
  for (let ch = 0; ch < 2; ch++) {
    const d = new Float32Array(n);
    let y = 0, sum = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const damp = 0.12 + 0.75 * Math.exp((-t * 3.2) / sec);
      y += damp * (rand() * 2 - 1 - y);
      d[i] = y * Math.exp(-t * k) * Math.min(1, t / 0.012);
    }
    for (let e = 0; e < early.length; e++) {
      d[Math.floor(sr * early[e] * (ch ? 1.09 : 1))] += (e % 2 === ch ? 0.75 : 0.45) * Math.pow(0.78, e);
    }
    for (let i = 0; i < n; i++) sum += d[i] * d[i];
    const g = 0.8 / Math.sqrt(sum);
    for (let i = 0; i < n; i++) d[i] *= g;
    out.push(d);
  }
  return out;
}

const curve = (fn) => {
  const c = new Float32Array(1025);
  for (let i = 0; i < 1025; i++) c[i] = fn(i / 512 - 1);
  return c;
};
export const CURVES = {
  soft: curve((x) => Math.tanh(2.2 * x) / Math.tanh(2.2)),
  hard: curve((x) => Math.tanh(6 * x) / Math.tanh(6)),
  fold: curve((x) => Math.sin(x * Math.PI * 1.6) * 0.9),
  // linear to 0.7, then a smooth shoulder that never passes 0.97
  ceil: curve((x) => {
    const a = Math.abs(x);
    return Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27));
  }),
};

// Building the materials takes ~50ms in total, so it is an iterator: the
// caller yields to the browser between steps.
export function* buildMaterials(sr, make) {
  const rand = rng(77);
  const m = { sr };
  for (const c of ['white', 'pink', 'brown', 'crackle']) {
    const d = noiseData(sr, c, rand);
    m[c] = make(1, d.length, sr);
    m[c].copyToChannel(d, 0);
    yield;
  }
  const irs = {
    room: [0.55, [0.007, 0.013, 0.021, 0.034]],
    hall: [1.5, [0.017, 0.031, 0.047, 0.068, 0.093]],
  };
  for (const name in irs) {
    const [l, r] = impulseData(sr, irs[name][0], irs[name][1], rand);
    m[name] = make(2, l.length, sr);
    m[name].copyToChannel(l, 0);
    m[name].copyToChannel(r, 1);
    // half the setup cost for mono renders
    m[name + 1] = make(1, l.length, sr);
    m[name + 1].copyToChannel(l, 0);
    yield;
  }
  return m;
}

// ---------------------------------------------------------------------------

export class Synth {
  // o: { pitch, seed, rev (send), space 'room'|'hall', drive }
  constructor(ctx, mat, o = {}) {
    this.ctx = ctx;
    this.mat = mat;
    this.p = o.pitch || 1;
    this.rand = rng(o.seed || 1);
    this.nyq = ctx.sampleRate * 0.46;
    this.out = ctx.createGain();
    let head = this.out;
    if (o.drive) {
      const w = ctx.createWaveShaper();
      w.curve = CURVES[o.drive];
      head.connect(w);
      head = w;
    }
    head.connect(ctx.destination);
    if (o.rev) {
      const send = ctx.createGain();
      send.gain.value = o.rev;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 160;
      const cv = ctx.createConvolver();
      cv.normalize = false;
      cv.buffer = mat[(o.space || 'room') + (ctx.destination.channelCount > 1 ? '' : 1)];
      head.connect(send).connect(hp).connect(cv).connect(ctx.destination);
    }
  }

  r(a, b) { return a + this.rand() * (b - a); }
  hz(f) { return Math.max(10, Math.min(this.nyq, f * this.p)); }

  _sweep(param, f, f2, at, dur, lin) {
    param.setValueAtTime(this.hz(f), at);
    if (f2 !== undefined && f2 !== f) {
      if (lin) param.linearRampToValueAtTime(this.hz(f2), at + dur);
      else param.exponentialRampToValueAtTime(this.hz(f2), at + dur);
    }
  }

  // shaper → filters → envelope → pan → out. Filter options are a number or
  // a [from, to] sweep over `fs` seconds (default: the whole layer).
  _route(src, dur, vol, o) {
    const { ctx } = this;
    const at = o.at || 0, a = o.a ?? 0.001, hold = o.hold || 0, len = a + hold + dur;
    let head = src;
    if (o.shape) {
      const w = ctx.createWaveShaper();
      w.curve = CURVES[o.shape];
      head = head.connect(w);
    }
    for (const k of ['hp', 'lp', 'bp']) {
      if (o[k] === undefined) continue;
      const f = ctx.createBiquadFilter();
      f.type = k === 'hp' ? 'highpass' : k === 'lp' ? 'lowpass' : 'bandpass';
      const [f0, f1] = Array.isArray(o[k]) ? o[k] : [o[k]];
      this._sweep(f.frequency, f0, f1, at, o.fs || len);
      f.Q.value = o.q ?? (k === 'bp' ? 1.2 : 0.7);
      head = head.connect(f);
    }
    const g = ctx.createGain();
    const e = g.gain;
    e.value = 0;
    e.setValueAtTime(0, at);
    e.linearRampToValueAtTime(vol, at + a);
    if (hold) e.setValueAtTime(vol, at + a + hold);
    e.exponentialRampToValueAtTime(vol * 0.001, at + len);
    e.linearRampToValueAtTime(0, at + len + 0.005);
    head = head.connect(g);
    if (o.trem) { // [rate, depth 0..1, rate2]
      const tg = ctx.createGain();
      tg.gain.value = 1 - o.trem[1] / 2;
      const l = ctx.createOscillator();
      l.type = o.trem[3] || 'sine';
      l.frequency.setValueAtTime(o.trem[0], at);
      if (o.trem[2]) l.frequency.linearRampToValueAtTime(o.trem[2], at + len);
      const lg = ctx.createGain();
      lg.gain.value = o.trem[1] / 2;
      l.connect(lg).connect(tg.gain);
      l.start(at); l.stop(at + len + 0.01);
      head = head.connect(tg);
    }
    if (o.pan && ctx.destination.channelCount > 1) {
      const p = ctx.createStereoPanner();
      p.pan.value = o.pan;
      head = head.connect(p);
    }
    head.connect(this.out);
    return at + len + 0.01;
  }

  // Pitched layer. fm: [ratio, index, index2] turns it into 2-op FM.
  tone(f, dur, vol, o = {}) {
    const { ctx } = this;
    const at = o.at || 0, len = (o.a ?? 0.001) + (o.hold || 0) + dur;
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    if (o.det) osc.detune.value = o.det;
    this._sweep(osc.frequency, f, o.f2, at, o.sweep || len, o.lin);
    const end = this._route(osc, dur, vol, o);
    if (o.fm) {
      const m = ctx.createOscillator(), mg = ctx.createGain();
      const [ratio, i1, i2] = o.fm;
      this._sweep(m.frequency, f * ratio, o.f2 && o.f2 * ratio, at, o.sweep || len, o.lin);
      mg.gain.setValueAtTime(this.hz(f) * ratio * i1, at);
      mg.gain.exponentialRampToValueAtTime(Math.max(0.01, this.hz(f) * ratio * (i2 ?? i1 * 0.05)), at + len);
      m.connect(mg).connect(osc.frequency);
      m.start(at); m.stop(end);
    }
    if (o.vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = o.vib[0];
      lg.gain.value = o.vib[1]; // cents
      l.connect(lg).connect(osc.detune);
      l.start(at); l.stop(end);
    }
    osc.start(at); osc.stop(end);
  }

  noise(dur, vol, o = {}) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.mat[o.c || 'white'];
    src.loop = true;
    if (o.rate) src.playbackRate.value = o.rate;
    const end = this._route(src, dur, vol, o);
    src.start(o.at || 0, this.rand() * (NOISE_SEC - 0.1));
    src.stop(end);
  }

  // ---- compound layers ----
  click(vol, at = 0, f = 3500, dur = 0.008) { this.noise(dur, vol, { at, hp: f, a: 0.0003 }); }
  // Pitch-dropping sine: the chest hit under every gun and blast.
  thump(f, f2, dur, vol, at = 0, o = {}) { this.tone(f, dur, vol, { f2, at, sweep: dur * 0.45, ...o }); }
  // Small mechanical part (bolt, latch, shell): band noise + metal partials.
  mech(f, vol, at = 0, dur = 0.03) {
    this.noise(dur * 0.6, vol, { at, bp: f, q: 2.5, a: 0.0005 });
    this.tone(f * 0.61, dur, vol * 0.28, { at, fm: [2.76, 1.6, 0.1] });
    this.tone(f * 1.37, dur * 0.8, vol * 0.12, { at, type: 'triangle' });
  }
  metal(f, dur, vol, at = 0, o = {}) {
    const R = [1, 1.47, 2.09, 2.56, 3.42, 4.07];
    for (let i = 0; i < R.length; i++) {
      this.tone(f * R[i] * this.r(0.99, 1.01), dur * (1 - i * 0.12), vol / (1 + i * 0.55), { at, pan: this.r(-0.4, 0.4), ...o });
    }
  }
  bell(f, dur, vol, at = 0, o = {}) {
    this.tone(f, dur, vol, { at, ...o });
    this.tone(f * 2.003, dur * 0.6, vol * 0.35, { at, ...o });
    this.tone(f * 3.01, dur * 0.35, vol * 0.18, { at, ...o });
    this.tone(f * 5.43, dur * 0.14, vol * 0.14, { at, ...o });
  }
  whoosh(f, f2, dur, vol, at = 0, o = {}) {
    this.noise(dur * 0.6, vol, { c: 'pink', at, a: dur * 0.4, bp: [f, f2], q: 1.4, ...o });
  }
  sparks(dur, vol, at = 0, hp = 2800, o = {}) {
    this.noise(dur, vol, { c: 'crackle', at, hp, a: 0.003, rate: this.r(0.85, 1.3), ...o });
  }
  // Detuned saw stack, the wide brassy/synth chord sound.
  saws(notes, dur, vol, o = {}) {
    const n = o.n || 3, w = o.width ?? 12;
    for (const m of notes) for (let i = 0; i < n; i++) {
      const x = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
      this.tone(hz(m), dur, vol / n, { type: 'sawtooth', det: x * w + this.r(-2, 2), pan: x * 0.7, ...o });
    }
  }
  arp(notes, gap, dur, vol, o = {}, how = 'bell') {
    notes.forEach((m, i) => {
      const at = (o.at || 0) + i * gap;
      if (how === 'bell') this.bell(hz(m), dur, vol, at, { pan: ((i % 3) - 1) * 0.35 });
      else this.tone(hz(m), dur, vol, { ...o, at });
    });
  }
}
