// Render bank: turns recipes into AudioBuffers in the background.
//
// OfflineAudioContext does the DSP on its own thread; the main thread only
// builds each small graph and normalises the result (about a millisecond per
// sound). Jobs run a few at a time from a priority queue with a trip through
// the event loop in between, so a game frame never waits on audio.
import { Synth, buildMaterials } from './synth.js';

const nextTask = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const BREATHER = 2; // ms
const db2lin = (d) => Math.pow(10, d / 20);

export function createBank(sampleRate) {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const mats = {}; // by sample rate
  const queue = [];
  const WORKERS = 3;
  let running = 0, order = 0, disposed = false;
  const stats = { count: 0, failed: 0, bytes: 0, mainMs: 0, maxMainMs: 0, startedAt: 0, finishedAt: 0 };

  const makeBuffer = (ch, len, sr) => new AudioBuffer({ numberOfChannels: ch, length: Math.max(1, len), sampleRate: sr });

  function tally(t0) {
    const ms = performance.now() - t0;
    stats.mainMs += ms;
    if (ms > stats.maxMainMs) stats.maxMainMs = ms;
  }

  // Main-thread work goes through here one piece at a time with a breather
  // after each, so several renders landing together can't eat a frame.
  let line = Promise.resolve();
  function piece(fn) {
    const p = line.then(() => { const t0 = performance.now(); try { return fn(); } finally { tally(t0); } });
    line = p.then(() => nextTask(BREATHER), () => nextTask(BREATHER));
    return p;
  }

  function materials(sr) {
    return (mats[sr] ||= (async () => {
      const it = buildMaterials(sr, makeBuffer);
      for (;;) {
        const step = await piece(() => it.next());
        if (step.done) return step.value;
      }
    })());
  }

  async function renderNow(job) {
    const { spec } = job;
    const sr = spec.half ? sampleRate / 2 : sampleRate;
    const mat = await materials(sr);
    const rendering = await piece(() => {
      const ctx = new Offline(spec.ch, Math.ceil((job.len || spec.len) * sr), sr);
      const s = new Synth(ctx, mat, { seed: job.seed || 1, rev: spec.rev, space: spec.space, drive: spec.drive });
      spec.fn(s, ...(job.args || []));
      return { done: ctx.startRendering() }; // wrapped: don't hold the line for the DSP
    });
    const raw = await rendering.done;
    const buf = await piece(() => finish(raw, spec, sr, makeBuffer));
    stats.count++;
    stats.bytes += buf.length * buf.numberOfChannels * 4;
    return buf;
  }

  async function worker() {
    running++;
    while (queue.length && !disposed) {
      let bi = 0;
      for (let i = 1; i < queue.length; i++) if (queue[i].rank < queue[bi].rank) bi = i;
      const job = queue.splice(bi, 1)[0];
      try {
        job.resolve(await renderNow(job));
      } catch (e) {
        stats.failed++;
        console.warn('[audio] render failed', job.name, e);
        job.resolve(null);
      }
      stats.finishedAt = performance.now();
    }
    running--;
  }

  return {
    stats,
    materials: () => materials(sampleRate),
    get pending() { return queue.length + running; },
    // job: { name, spec, args?, len?, seed? }; lower rank renders sooner.
    add(job, rank) {
      stats.startedAt ||= performance.now();
      const j = { ...job, rank: rank + order++ * 1e-6 };
      const p = new Promise((r) => { j.resolve = r; });
      queue.push(j);
      if (running < WORKERS) worker();
      return p;
    },
    // Something asked for this sound before it was ready: move it up.
    hurry(name) { for (const j of queue) if (j.name === name) j.rank -= 1000; },
    dispose() { disposed = true; queue.length = 0; },
  };
}

// Loudest 50ms, weighted roughly like the ear (rumble counts less, presence
// more). Returns dBFS and the sample peak.
export function measure(chs, sr) {
  const n = chs[0].length, hop = Math.max(1, Math.floor(sr * 0.01));
  const kh = 1 - Math.exp((-2 * Math.PI * 110) / sr), ks = 1 - Math.exp((-2 * Math.PI * 1500) / sr);
  const blocks = new Float32Array(Math.ceil(n / hop) + 5);
  let peak = 0;
  for (const d of chs) {
    let lo = 0, mid = 0;
    for (let i = 0, b = 0; b * hop < n; b++) {
      const e = Math.min(n, i + hop);
      let sum = 0;
      for (; i < e; i++) {
        const x = d[i], a = x < 0 ? -x : x;
        if (a > peak) peak = a;
        lo += kh * (x - lo);
        const h = x - lo * 0.85;
        mid += ks * (h - mid);
        const y = h + 0.5 * (h - mid);
        sum += y * y;
      }
      blocks[b] += sum;
    }
  }
  let best = 0;
  for (let b = 0; b + 4 < blocks.length; b++) {
    const s = blocks[b] + blocks[b + 1] + blocks[b + 2] + blocks[b + 3] + blocks[b + 4];
    if (s > best) best = s;
  }
  return { db: 10 * Math.log10(best / (hop * 5 * chs.length) + 1e-12), peak };
}

// Normalise to the spec's loudness, round off peaks, trim the silent end,
// and fold the overlap back in for loops.
function finish(raw, spec, sr, makeBuffer) {
  const chs = [];
  for (let c = 0; c < raw.numberOfChannels; c++) chs.push(raw.getChannelData(c));
  let n = raw.length;
  const { db, peak } = measure(chs, sr);
  const g = Math.min(db2lin(spec.db - db), 2.4 / (peak || 1));
  let last = 0;
  for (const d of chs) {
    for (let i = 0; i < n; i++) {
      let x = d[i] * g;
      const a = x < 0 ? -x : x;
      if (a > 0.7) x = (x < 0 ? -1 : 1) * (0.7 + 0.26 * Math.tanh((a - 0.7) / 0.26));
      d[i] = x;
      if (a > 0.0006 && i > last) last = i;
    }
  }
  if (spec.loop) {
    const L = Math.round(spec.loop * sr), X = Math.min(n - L, Math.round(0.25 * sr));
    // start 50ms in, past the attack, and blend what follows the loop into its head
    const off = Math.round(0.05 * sr), xf = X - off;
    for (const d of chs) {
      for (let i = 0; i < L; i++) d[i] = d[i + off];
      for (let i = 0; i < xf && L + off + i < n; i++) {
        const k = i / xf;
        d[i] = d[i] * k + d[L + off + i] * (1 - k);
      }
    }
    n = L;
  } else {
    n = Math.min(n, last + 1);
    const fade = Math.min(n, Math.round(0.012 * sr));
    for (const d of chs) for (let i = 0; i < fade; i++) d[n - 1 - i] *= i / fade;
  }
  if (n > raw.length * 0.9 && n === raw.length) return raw;
  const out = makeBuffer(chs.length, n, sr);
  for (let c = 0; c < chs.length; c++) out.copyToChannel(chs[c].subarray(0, n), c);
  return out;
}
