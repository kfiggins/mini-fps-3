// Live mix graph. Deliberately tiny: everything expensive is baked into the
// buffers, so only one short convolver (music) and two compressors run live.
//
//   sfxNear ───────────────┐
//   sfxFar ─ farLowpass ───┴ sfxLowpass ─ sfxGain ──────────────┐
//   musicIn ─────────────┬ musicLowpass ─ duck ─ musicGain ─────┤
//   musicRev ─ convolver ┘                                      │
//                 mix ─ glue ─ limiter ─ softclip ─ master ─ out┘
import { CURVES } from './synth.js';

const curve = (v) => Math.pow(Math.max(0, Math.min(1, v)), 1.6);
const MUSIC_TRIM = 0.8;
const OPEN = 19000;

export function createEngine(ctx) {
  const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const lowpass = (f) => { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = 0.5; return b; };
  const comp = (threshold, knee, ratio, attack, release) => {
    const c = ctx.createDynamicsCompressor();
    c.threshold.value = threshold; c.knee.value = knee; c.ratio.value = ratio;
    c.attack.value = attack; c.release.value = release;
    return c;
  };

  const mix = gain(0.8);
  const glue = comp(-14, 10, 2, 0.008, 0.2);
  const limiter = comp(-4, 2, 18, 0.001, 0.09);
  const clip = ctx.createWaveShaper();
  clip.curve = CURVES.ceil;
  const master = gain(0);
  mix.connect(glue).connect(limiter).connect(clip).connect(master).connect(ctx.destination);

  const sfxNear = gain(), sfxFar = gain(), farLp = lowpass(1900), sfxLp = lowpass(OPEN), sfxGain = gain(0);
  sfxNear.connect(sfxLp);
  sfxFar.connect(farLp).connect(sfxLp);
  sfxLp.connect(sfxGain).connect(mix);

  const musicIn = gain(), musicLp = lowpass(OPEN), duckG = gain(), musicGain = gain(0);
  musicIn.connect(musicLp).connect(duckG).connect(musicGain).connect(mix);
  const musicRev = gain();
  const verb = ctx.createConvolver();
  verb.normalize = false;
  musicRev.connect(verb).connect(musicLp);

  const last = { master: -1, sfx: -1, music: -1, musicLp: OPEN, sfxLp: OPEN };
  const ease = (key, param, v, tc) => {
    if (last[key] === v) return;
    last[key] = v;
    param.setTargetAtTime(v, ctx.currentTime, tc);
  };
  let duckUntil = 0;

  return {
    ctx, sfxNear, sfxFar, musicIn, musicRev, master,
    setReverb(buffer) { verb.buffer = buffer; },
    // Called every frame; only touches params that actually changed.
    apply(vol, muffled, slow) {
      ease('master', master.gain, curve(vol?.master ?? 0.8), 0.04);
      ease('sfx', sfxGain.gain, curve(vol?.sfx ?? 0.9), 0.04);
      ease('music', musicGain.gain, curve(vol?.music ?? 0.6) * MUSIC_TRIM * (muffled ? 0.5 : 1), 0.18);
      ease('musicLp', musicLp.frequency, muffled ? 750 : slow ? 1100 : OPEN, 0.09);
      ease('sfxLp', sfxLp.frequency, slow ? 3400 : OPEN, 0.07);
    },
    // Dip the music under a big moment so it reads clearly.
    duck(sec) {
      const t = ctx.currentTime;
      if (t + sec <= duckUntil) return;
      duckUntil = t + sec;
      const p = duckG.gain;
      p.cancelScheduledValues(t);
      p.setTargetAtTime(0.42, t, 0.025);
      p.setTargetAtTime(1, t + sec, 0.35);
    },
  };
}
