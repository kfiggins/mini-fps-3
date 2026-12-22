// Adaptive music. A lookahead sequencer (one timer, ~40ms) walks each song in
// 16th notes and fires pre-rendered one-shots from instruments.js into layer
// gains; moods and combat intensity only move those gains, so the arrangement
// thickens and thins without ever restarting.
//
// - calm/transition: pads, soft bass, a little arp
// - combat: drums and bass, then hats, percussion, arp and lead with intensity
// - boss: its own progression, full drums, brass stabs, 6% faster
// - menu, shop, victory, defeat: separate songs, crossfaded
import { SONGS, songFor, parsePhrase, parseBass, bassRoot, arpNote } from './songs.js';
import { kitJobs, chordKey } from './instruments.js';

const AHEAD = 0.2;
const TICK = 40;
const BOSS_TEMPO = 1.06;
const LAYERS = ['pad', 'bass', 'drums', 'hats', 'perc', 'arp', 'lead', 'stab'];
const REVERB = { pad: 0.12, bass: 0, drums: 0.05, hats: 0.03, perc: 0.14, arp: 0.2, lead: 0.24, stab: 0.12 };
const VEL = { X: 1, x: 0.72, o: 0.32, O: 0.8, h: 0.8, m: 0.8, l: 0.9 };

const ramp = (a, b, x) => Math.max(0, Math.min(1, (x - a) / (b - a)));

function targets(mood, i, t) {
  const set = (pad, bass, drums, hats, perc, arp, lead, stab) => {
    t.pad = pad; t.bass = bass; t.drums = drums; t.hats = hats; t.perc = perc; t.arp = arp; t.lead = lead; t.stab = stab;
  };
  switch (mood) {
    case 'combat': return set(0.75 - 0.2 * i, 0.75 + 0.2 * i, 0.6 + 0.4 * i, 0.35 + 0.65 * ramp(0.05, 0.6, i),
      0.8 * ramp(0.35, 0.8, i), 0.25 + 0.65 * ramp(0.15, 0.7, i), 0.25 + 0.7 * ramp(0.1, 0.65, i), 0.85 * ramp(0.55, 0.9, i));
    case 'boss': return set(0.6, 1, 1, 0.95, 0.9, 0.75, 1, 0.9);
    case 'calm': return set(1.35, 0.8, 0, 0.2, 0.3, 0.6, 0, 0);
    case 'transition': return set(1.4, 0.5, 0, 0, 0, 0.6, 0, 0);
    case 'menu': return set(0.9, 0.6, 0.45, 0.4, 0, 0.6, 0.8, 0);
    case 'shop': return set(0.8, 0.8, 0.75, 0.7, 0.3, 0.45, 0.7, 0);
    case 'victory': return set(0.85, 0.75, 0.7, 0.6, 0, 0.7, 0.85, 0);
    case 'defeat': return set(1, 0.6, 0, 0, 0, 0.35, 0.7, 0);
    default: return set(0, 0, 0, 0, 0, 0, 0, 0);
  }
}

// ---------------------------------------------------------------------------
// A rendered kit plus the song's patterns in ready-to-play form.

function compile(song) {
  const c = { bass: {}, lead: {}, steps: 16 };
  for (const k in song.bass) c.bass[k] = parseBass(song.bass[k]);
  for (const k in song.lead) {
    c.lead[k] = song.lead[k].map((ph) => {
      const at = new Array(64).fill(null);
      for (const n of parsePhrase(song, ph)) at[n.step] = n;
      return at;
    });
  }
  return c;
}

function loadKit(bank, key, rank) {
  const kit = {};
  const jobs = kitJobs(SONGS[key]).map((j, i) => bank.add({ name: 'music:' + key, seed: i + 5, ...j }, rank).then((buf) => {
    if (!buf) return;
    if (j.midi === undefined) kit[j.slot] = buf;
    else (kit[j.slot] ||= []).push({ midi: j.midi, buf });
  }));
  return Promise.all(jobs).then(() => kit);
}

class SongPlayer {
  constructor(engine, key, kit, at, fade) {
    const { ctx } = engine;
    this.ctx = ctx;
    this.key = key;
    this.song = SONGS[key];
    this.kit = kit;
    this.data = compile(this.song);
    this.next = at;
    this.step = 0; // 16th within the current 8-bar section
    this.section = 0;
    this.mood = null;
    this.wanted = null;
    this.t = {};
    this.level = {};
    this.stopAt = 0;

    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0, ctx.currentTime);
    this.out.gain.setValueAtTime(0, at);
    this.out.gain.linearRampToValueAtTime(this.song.level || 1, at + fade);
    this.out.connect(engine.musicIn);
    this.rev = ctx.createGain();
    this.rev.gain.setValueAtTime(0, ctx.currentTime);
    this.rev.gain.setValueAtTime(0, at);
    this.rev.gain.linearRampToValueAtTime(1, at + fade);
    this.rev.connect(engine.musicRev);
    this.pump = ctx.createGain();
    this.pump.connect(this.out);

    // each layer has three fixed velocity inputs, so a hit needs no gain node
    this.in = {};
    this.layer = {};
    for (const l of LAYERS) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(l === 'pad' || l === 'arp' || l === 'bass' || l === 'stab' ? this.pump : this.out);
      if (REVERB[l]) { const r = ctx.createGain(); r.gain.value = REVERB[l]; g.connect(r).connect(this.rev); }
      this.layer[l] = g;
      this.level[l] = 0;
      const vel = {};
      for (const v of new Set(Object.values(VEL))) { const n = ctx.createGain(); n.gain.value = v; n.connect(g); vel[v] = n; }
      this.in[l] = vel;
    }
    // pads open up with intensity
    this.padLp = ctx.createBiquadFilter();
    this.padLp.type = 'lowpass';
    this.padLp.frequency.value = this.song.padCut;
    this.padLp.connect(this.layer.pad);
    // dotted-eighth echo for arp and lead
    const d = ctx.createDelay(1), fb = ctx.createGain(), lp = ctx.createBiquadFilter(), send = ctx.createGain();
    d.delayTime.value = Math.min(1, (60 / this.song.bpm) * 0.75);
    fb.gain.value = 0.34; lp.type = 'lowpass'; lp.frequency.value = 2400; send.gain.value = 0.26;
    this.layer.arp.connect(send);
    this.layer.lead.connect(send);
    send.connect(d).connect(lp).connect(fb).connect(d);
    lp.connect(this.out);
  }

  fire(buf, dest, t, rate = 1) {
    if (!buf) return null;
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    if (rate !== 1) s.playbackRate.value = rate;
    s.connect(dest);
    s.start(t);
    return s;
  }

  // Pitched note with its own gate.
  note(slot, layer, midi, t, dur, vel, release) {
    const set = this.kit[slot];
    if (!set) return;
    let best = set[0];
    for (const z of set) if (Math.abs(z.midi - midi) < Math.abs(best.midi - midi)) best = z;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.setValueAtTime(vel, t + dur);
    g.gain.setTargetAtTime(0, t + dur, release);
    g.connect(this.layer[layer]);
    const s = this.fire(best.buf, g, t, Math.pow(2, (midi - best.midi) / 12));
    s.stop(t + dur + release * 7);
  }

  sectionInfo() {
    const { song } = this;
    if (this.mood === 'boss' && song.bossForm) return song.bossForm[this.section % song.bossForm.length];
    return song.form[this.section % song.form.length];
  }

  applyMood(t) {
    const from = this.mood, to = this.wanted;
    this.mood = to;
    const fighting = to === 'combat' || to === 'boss';
    if (fighting && from !== to && from !== null) {
      // land on bar one with a crash; boss always opens on its own theme
      this.step = 0;
      this.section = to === 'boss' ? 0 : 1 + Math.floor(Math.random() * 3);
      this.fire(this.kit.crash, this.in.drums[0.8], t);
    }
    this.setLayers(t, fighting && from !== null ? 0.05 : 0.45, true);
  }

  setLayers(t, tc, force) {
    targets(this.mood, this.intensity, this.t);
    for (const l of LAYERS) {
      const v = this.t[l];
      if (!force && Math.abs(v - this.level[l]) < 0.04) continue;
      this.level[l] = v;
      this.layer[l].gain.setTargetAtTime(v, t, tc);
    }
    const cut = this.song.padCut * (0.75 + 0.7 * (this.mood === 'boss' ? 1 : this.mood === 'combat' ? this.intensity : 0.35));
    if (Math.abs(cut - (this.cut || 0)) > 120) { this.cut = cut; this.padLp.frequency.setTargetAtTime(cut, t, 0.4); }
  }

  get stepDur() { return 15 / (this.song.bpm * (this.mood === 'boss' ? BOSS_TEMPO : 1)); }

  schedule(t) {
    const { song, kit, data } = this;
    if (this.step % 4 === 0) {
      if (this.wanted !== this.mood) this.applyMood(t);
      else this.setLayers(t, 0.25, false);
    }
    const on = this.t;
    const bar = this.step >> 4, s = this.step & 15, sd = this.stepDur;
    const [prog, hasLead, voice, grooveKey, oct] = this.sectionInfo();
    const chord = song.progs[prog][bar];
    const fight = this.mood === 'combat' || this.mood === 'boss';
    const quiet = this.mood === 'calm' || this.mood === 'transition';
    const groove = song.drums[quiet ? 'break' : grooveKey] || song.drums.A;
    const filling = !quiet && song.fill && bar === 7 && s >= 8;

    if (s === 0) this.fire(kit['pad:' + chordKey(chord)], this.padLp, t);

    if (on.bass > 0) {
      const b = (quiet ? data.bass.calm : data.bass[grooveKey] || data.bass.A)[s];
      if (b) this.note('bass', 'bass', bassRoot(song, chord) + b.iv, t, b.len * sd * 0.92, s === 0 ? 1 : 0.85, 0.025);
    }
    if (on.drums > 0) {
      const k = groove.k[s], sn = filling && this.t.drums > 0.75 ? song.fill.s[s] : groove.s[s];
      if (k !== '.') {
        this.fire(kit.kick, this.in.drums[VEL[k]], t);
        if (song.pump) {
          const g = this.pump.gain;
          g.setTargetAtTime(1 - song.pump, t, 0.006);
          g.setTargetAtTime(1, t + 0.05, sd * 0.9);
        }
      }
      if (sn !== '.') this.fire(kit.snare, this.in.drums[VEL[sn]], t);
      if (this.step === 0 && fight && this.section % 2 === 1) this.fire(kit.crash, this.in.drums[0.32], t);
    }
    if (on.hats > 0) {
      const h = groove.h[s];
      if (h !== '.') this.fire(h === 'O' ? kit.ohat : kit.hat, this.in.hats[VEL[h]], t);
    }
    if (on.perc > 0) {
      const p = filling && song.fill ? song.fill.p[s] : groove.p[s];
      if (p !== '.') this.fire(kit['perc:' + p], this.in.perc[VEL[p]], t);
    }
    if (on.arp > 0) {
      const a = (song.arp[prog] || song.arp.A)[s];
      // calm plays only the eighths so it stays spacious
      if (a !== '.' && !(quiet && s & 1)) this.fire2('arp', arpNote(song, chord, +a), this.in.arp[s % 4 ? 0.72 : 1], t);
    }
    if (on.lead > 0 && hasLead && data.lead[prog]) {
      const n = data.lead[prog][bar >> 2][this.step & 63];
      if (n) this.note('lead' + voice, 'lead', n.midi + 12 * oct, t, Math.min(1.5, n.len * sd * 0.94), 0.95, 0.07);
    }
    if (on.stab > 0 && song.stab[prog] && song.stab[prog][s] !== '.') {
      this.fire(kit['stab:' + chordKey(chord)], this.in.stab[VEL[song.stab[prog][s]]], t);
    }
    // a riser through the last bar before a full section returns
    if (fight && grooveKey === 'break' && bar === 7 && s === 0) this.fire(kit.riser, this.in.drums[1], t);

    if (++this.step >= 128) { this.step = 0; this.section++; }
    this.next = t + sd;
  }

  // un-gated pitched one-shot (short sounds that ring out by themselves)
  fire2(slot, midi, dest, t) {
    const set = this.kit[slot];
    if (!set) return;
    let best = set[0];
    for (const z of set) if (Math.abs(z.midi - midi) < Math.abs(best.midi - midi)) best = z;
    this.fire(best.buf, dest, t, Math.pow(2, (midi - best.midi) / 12));
  }

  fadeOut(sec) {
    const t = this.ctx.currentTime;
    this.stopAt = t + sec;
    for (const p of [this.out.gain, this.rev.gain]) { p.cancelScheduledValues(t); p.setTargetAtTime(0, t, sec / 4); }
  }
  dispose() { this.out.disconnect(); this.rev.disconnect(); }
}

// ---------------------------------------------------------------------------

export function createMusic(engine, bank) {
  const { ctx } = engine;
  const kits = new Map(); // song key -> { promise, kit, used }
  const resume = {}; // section to come back to after a shop visit
  let cur = null, fading = [], want = null, intensity = 0, smooth = 0, uses = 0, disposed = false;

  function ensure(key, rank) {
    let k = kits.get(key);
    if (!k) {
      k = { kit: null, used: ++uses };
      k.promise = loadKit(bank, key, rank).then((kit) => { k.kit = kit; });
      kits.set(key, k);
    }
    k.used = ++uses;
    return k;
  }
  // Keep the current act, its neighbour and the shop; drop older acts.
  function evict() {
    const loaded = [...kits.entries()].filter(([key, k]) => k.kit && key !== 'shop' && key !== want?.key && key !== cur?.key);
    loaded.sort((a, b) => a[1].used - b[1].used);
    while (loaded.length > 2) kits.delete(loaded.shift()[0]);
  }

  function begin() {
    if (!want || disposed) return;
    const k = kits.get(want.key);
    if (!k?.kit) return;
    if (cur && cur.key === want.key) { cur.wanted = want.mood; return; }
    const crossfade = !!cur;
    if (cur) {
      resume[cur.key] = cur.section + 1;
      cur.fadeOut(1.4);
      fading.push(cur);
    }
    const slowIn = want.mood === 'victory' || want.mood === 'defeat'; // let the fanfare speak first
    cur = new SongPlayer(engine, want.key, k.kit, ctx.currentTime + (slowIn ? 1.6 : 0.08), slowIn ? 3 : crossfade ? 0.7 : 1.2);
    cur.intensity = smooth;
    if (want.key.startsWith('act')) cur.section = resume[want.key] || 0;
    cur.wanted = want.mood;
    evict();
  }

  function tick() {
    const now = ctx.currentTime;
    if (ctx.state !== 'running') return;
    if (cur && !cur.stopAt) {
      if (cur.next < now - 0.1) cur.next = now + 0.03; // timer was throttled: skip, don't burst
      smooth += (intensity - smooth) * (intensity > smooth ? 0.12 : 0.02); // quick to rise, slow to relax
      cur.intensity = smooth;
      while (cur.next < now + AHEAD) cur.schedule(cur.next);
    }
    if (fading.length) fading = fading.filter((p) => { if (now < p.stopAt + 0.3) return true; p.dispose(); return false; });
  }
  const timer = setInterval(tick, TICK);

  return {
    get current() { return cur; },
    get mood() { return want?.mood; },
    kitReady: (key) => !!kits.get(key)?.kit,
    set(mood, act) {
      const key = songFor(mood, act);
      if (want && want.key === key && want.mood === mood) return;
      want = { key, mood, act };
      ensure(key, -50).promise.then(begin);
      begin();
      // Warm up what comes next, behind everything else in the queue.
      if (key.startsWith('act')) ensure('shop', 500);
      if (mood === 'transition' || mood === 'boss') ensure(songFor('calm', (act || 1) + (mood === 'boss' ? 1 : 0)), 600);
      if (mood === 'menu') ensure('act1', 400);
    },
    setIntensity(v) { intensity = Math.max(0, Math.min(1, v || 0)); },
    dispose() { disposed = true; clearInterval(timer); if (cur) cur.dispose(); for (const p of fading) p.dispose(); },
  };
}
