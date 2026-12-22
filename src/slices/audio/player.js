// Sound-effect playback: a fixed pool of gain+panner strips fed by
// pre-rendered buffers. One play is one BufferSource. The pool enforces the
// per-id caps, rate limits and priorities that keep sixty simultaneous deaths
// from turning into noise.
import { RECIPES, RENDER_ORDER, keyIndex } from './recipes.js';

const CAP = 40; // audible voices
const POOL = 48; // the spare strips let stolen voices fade out instead of click
const CULL = 110; // metres
const FAR = 34; // beyond this a sound goes through the muffled bus
const SLOW_RATE = 0.8;
const BURST = 0.13; // seconds a crowd of identical sounds may spread over

export function createPlayer(ctx, engine, bank) {
  const slots = [];
  for (let i = 0; i < POOL; i++) {
    const g = ctx.createGain(), pan = ctx.createStereoPanner();
    g.gain.value = 0;
    g.connect(pan).connect(engine.sfxNear);
    slots.push({ g, pan, src: null, r: null, end: 0, t0: 0, live: false, far: false, spatial: false, x: 0, y: 0, z: 0, vol: 1, level: 0, rate: 1, tick: 0 });
  }
  const meta = {}; // per id: buffers and play bookkeeping
  for (const id in RECIPES) meta[id] = { bufs: null, ready: 0, last: -9, turn: 0, streak: 0, slot: null };
  const ear = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1 };
  let slow = false, frame = 0, active = 0;
  const out = { gain: 0, pan: 0, far: false };

  // ---- rendering ----
  const allReady = [];
  RENDER_ORDER.forEach((id, i) => {
    const r = RECIPES[id], m = meta[id], keys = r.keys || [null];
    m.bufs = keys.map(() => []);
    // first variation of everything before the second of anything
    keys.forEach((key, k) => {
      for (let v = 0; v < r.n; v++) {
        allReady.push(bank.add({ name: id, spec: r, args: [key], seed: v * 31 + k * 7 + i + 1 }, i + v * 60)
          .then((b) => { if (b) { m.bufs[k].push(b); m.ready++; } }));
      }
    });
  });

  // ---- spatial ----
  function locate(x, y, z, loud) {
    const dx = x - ear.x, dy = y - ear.y, dz = z - ear.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d > CULL) { out.gain = 0; return; }
    const ref = loud ? 11 : 6;
    let g = d <= ref ? 1 : ref / (ref + (d - ref) * 0.85);
    if (d > CULL * 0.7) g *= (CULL - d) / (CULL * 0.3);
    const inv = 1 / Math.max(d, 1.5);
    // right = forward x up on the ground plane
    const side = (dx * -ear.fz + dz * ear.fx) * inv;
    const front = (dx * ear.fx + dy * ear.fy + dz * ear.fz) * inv;
    out.gain = front < 0 ? g * (1 + front * 0.2) : g;
    out.pan = Math.max(-0.85, Math.min(0.85, side * 0.9));
    out.far = d > FAR;
  }

  // ---- voices ----
  function kill(s, now, tc = 0.006) {
    s.g.gain.cancelScheduledValues(now);
    s.g.gain.setTargetAtTime(0, now, tc);
    s.src.stop(now + tc * 6);
    s.end = now + tc * 6;
    if (s.live) { s.live = false; active--; }
  }
  function free(s) {
    if (s.live) { s.live = false; active--; }
    if (s.src) { s.src.disconnect(); s.src = null; }
  }
  const worth = (s, now) => s.r.prio + Math.min(1, s.level * 2) * 2 - Math.min(2, now - s.t0);

  function sweep(now) {
    for (const s of slots) if (s.src && now >= s.end) free(s);
  }

  function claim(r, level, now, queued) {
    let mine = 0, weakest = null, empty = null, victim = null, victimWorth = 1e9;
    for (const s of slots) {
      if (s.src && now >= s.end) free(s);
      if (!s.src) { empty = s; continue; }
      if (!s.live) continue;
      if (s.r === r) {
        mine++;
        if (!weakest || s.level * 4 - (now - s.t0) < weakest.level * 4 - (now - weakest.t0)) weakest = s;
      }
      const w = worth(s, now);
      if (w < victimWorth) { victimWorth = w; victim = s; }
    }
    if (!empty) return null;
    if (mine >= r.max) {
      // a farther copy of a sound we already hear plenty of adds nothing
      if (queued) return null;
      if (level < weakest.level * 0.6 && now - weakest.t0 < 0.15) return null;
      kill(weakest, now);
      mine--;
    } else if (active >= CAP) {
      if (victimWorth > r.prio + Math.min(1, level * 2) * 2) return null;
      kill(victim, now);
    }
    empty.crowd = mine;
    return empty;
  }

  function start(s, r, buf, level, rate, at) {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate * (slow ? SLOW_RATE : 1);
    if (s.far !== out.far) {
      s.pan.disconnect();
      s.pan.connect(out.far ? engine.sfxFar : engine.sfxNear);
      s.far = out.far;
    }
    s.g.gain.cancelScheduledValues(0);
    s.g.gain.setValueAtTime(level, at);
    s.pan.pan.cancelScheduledValues(0);
    s.pan.pan.setValueAtTime(out.pan, at);
    src.connect(s.g);
    if (r.loop) src.loop = true;
    src.start(at);
    s.src = src; s.r = r; s.t0 = at; s.level = level; s.rate = rate;
    s.end = r.loop ? 1e9 : at + buf.duration / (rate * SLOW_RATE) + 0.03;
    s.live = true;
    active++;
  }

  function play(p) {
    const r = RECIPES[p.id];
    if (!r) return false;
    const m = meta[p.id], now = ctx.currentTime;

    if (r.loop && m.slot && m.slot.live && m.slot.r === r) { // keep a held sound going
      const s = m.slot, rate = p.pitch || 1;
      s.tick = now;
      if (Math.abs(rate - s.rate) > 0.004) {
        s.rate = rate;
        s.src.playbackRate.setTargetAtTime(rate * (slow ? SLOW_RATE : 1), now, 0.04);
      }
      return true;
    }
    // Too soon after the last one: common sounds queue up a few steps so a
    // mass kill rattles instead of clicking once; the rest are dropped.
    let at = now;
    if (now < m.last + r.gap) {
      at = m.last + r.gap;
      if (r.max < 3 || at > now + BURST) return false;
    }

    let vol = p.vol ?? 1;
    const pos = p.pos;
    if (pos) {
      locate(pos.x, pos.y, pos.z, r.db > -16);
      vol *= out.gain;
      if (vol < 0.02) return false;
    } else { out.pan = 0; out.far = false; }

    const set = m.bufs[keyIndex(r, p)] || m.bufs[0];
    if (!set.length) { bank.hurry(p.id); return false; }
    if (r.choke) for (const s of slots) if (s.live && s.r.id === r.choke) kill(s, now, 0.012);
    const s = claim(r, vol, now, at > now);
    if (!s) return false;
    if (r.streak) m.streak = at - m.last > 1.5 ? 0 : Math.min(m.streak + 1, r.streak.length - 1);
    m.last = at;
    if (r.duck && vol > 0.25) engine.duck(r.duck);

    let rate = (p.pitch || 1) * (1 + (Math.random() * 2 - 1) * r.jit);
    if (r.streak) rate *= Math.pow(2, r.streak[m.streak] / 12);
    const level = vol / Math.sqrt(1 + s.crowd * 0.6);
    s.spatial = !!pos;
    s.vol = p.vol ?? 1;
    s.ratio = level / vol;
    if (pos) { s.x = pos.x; s.y = pos.y; s.z = pos.z; }
    start(s, r, set[m.turn++ % set.length], level, Math.max(0.25, Math.min(4, rate)), at);
    if (r.loop) { m.slot = s; s.tick = now; }
    return true;
  }

  return {
    play,
    meta,
    ready: Promise.all(allReady),
    get active() { return active; },
    update(eye, fwd, slowNow) {
      if (eye) { ear.x = eye.x; ear.y = eye.y; ear.z = eye.z; }
      if (fwd) {
        const l = Math.hypot(fwd.x, fwd.z) || 1; // keep left/right solid when looking down
        ear.fx = fwd.x / l; ear.fz = fwd.z / l; ear.fy = 0;
      }
      const now = ctx.currentTime;
      if (slowNow !== slow) {
        slow = slowNow;
        for (const s of slots) if (s.live) s.src.playbackRate.setTargetAtTime(s.rate * (slow ? SLOW_RATE : 1), now, 0.06);
      }
      frame++;
      if (frame % 6) return;
      sweep(now);
      for (const s of slots) {
        if (!s.live) continue;
        if (s.r.loop && now - s.tick > s.r.hold) { kill(s, now, 0.03); continue; }
        // long positional sounds follow the listener as they turn and move
        if (s.spatial && s.end - now > 0.35 && now - s.t0 > 0.05) {
          locate(s.x, s.y, s.z, s.r.db > -16);
          const lv = out.gain * s.vol * s.ratio;
          if (Math.abs(lv - s.level) > 0.03) { s.level = lv; s.g.gain.setTargetAtTime(lv, now, 0.05); }
          s.pan.pan.setTargetAtTime(out.pan, now, 0.05);
        }
      }
    },
  };
}
