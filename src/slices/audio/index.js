// Audio slice. Listens for `audio:unlock`, `sfx` and `music`; everything is
// synthesised, no asset files.
//
//   const audio = createAudio(state, bus);
//   bus.emit('audio:unlock');            // from a click or key handler
//   audio.update(dt);                    // every frame
//
// After unlock, sounds render in the background (see bank.js). A sound asked
// for before it is ready is skipped and moved to the front of the queue.
import { createEngine } from './engine.js';
import { createBank } from './bank.js';
import { createPlayer } from './player.js';
import { createMusic } from './music.js';

const FANFARE = { victory: 1, defeat: 1 };

export function createAudio(state, bus) {
  let ctx = null, engine = null, bank = null, player = null, music = null;
  let wantMusic = null, slowFor = 0, fanfareAt = -99;

  function init() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx = new Ctx({ latencyHint: 'interactive' });
    engine = createEngine(ctx);
    bank = createBank(ctx.sampleRate);
    player = createPlayer(ctx, engine, bank);
    music = createMusic(engine, bank);
    const eng = engine;
    bank.materials().then((m) => eng.setReverb(m.hall));
    if (wantMusic) music.set(wantMusic.mood, wantMusic.act);
  }

  bus.on('audio:unlock', () => {
    if (!ctx) init();
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  });

  bus.on('sfx', (p) => {
    if (!player || !p || !p.id || ctx.state !== 'running') return;
    if (FANFARE[p.id]) fanfareAt = ctx.currentTime;
    player.play(p);
  });

  bus.on('music', (p) => {
    if (!p || !p.mood) return;
    const act = p.act ?? wantMusic?.act ?? 1;
    const changed = !wantMusic || wantMusic.mood !== p.mood;
    wantMusic = { mood: p.mood, act };
    if (!music) return;
    music.set(p.mood, act);
    // the fanfare plays whether the game sends the sfx, the mood, or both
    if (changed && FANFARE[p.mood] && ctx.currentTime - fanfareAt > 3) bus.emit('sfx', { id: p.mood });
  });

  return {
    update(dt) {
      if (!ctx) return;
      // hit-stop also drops timeScale, so only a sustained slowdown counts
      slowFor = state.timeScale < 0.6 ? slowFor + dt : 0;
      const slow = slowFor > 0.13;
      engine.apply(state.settings?.volume, state.mode === 'paused' || state.mode === 'offer', slow);
      player.update(state.player?.eye, state.player?.fwd, slow);
      music.setIntensity(state.run?.intensity);
    },
    // Introspection for audio-lab.html and the checks; not part of the contract.
    get debug() { return { ctx, engine, bank, player, music }; },
    dispose() {
      music?.dispose();
      bank?.dispose();
      ctx?.close();
      ctx = engine = bank = player = music = null;
    },
  };
}
