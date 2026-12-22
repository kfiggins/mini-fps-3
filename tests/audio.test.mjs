// Audio data checks that need no browser: every sfx id in EVENTS.md has a
// recipe, and every song parses and stays in range.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RECIPES, RENDER_ORDER, keyIndex } from '../src/slices/audio/recipes.js';
import { SONGS, MOODS, QUALITIES, songFor, parsePhrase, parseBass, bassRoot, padVoicing, arpNote } from '../src/slices/audio/songs.js';
import { kitJobs, chordKey } from '../src/slices/audio/instruments.js';

const doc = readFileSync(new URL('../src/core/EVENTS.md', import.meta.url), 'utf8');

function contractIds() {
  const section = doc.split('## sfx ids')[1].split('Any id may be sent')[0];
  return [...section.matchAll(/^\w+: `([^`]+)`/gm)]
    .flatMap((m) => m[1].replace(/\([^)]*\)|\{[^}]*\}/g, ' ').trim().split(/\s+/));
}

test('every sfx id in EVENTS.md has a recipe', () => {
  const ids = contractIds();
  assert.ok(ids.length > 100, `only parsed ${ids.length} ids`);
  assert.deepEqual(ids.filter((id) => !RECIPES[id]), []);
  assert.deepEqual(Object.keys(RECIPES).filter((id) => !ids.includes(id)), [], 'recipes nobody can ask for');
});

test('recipes are sane and all get rendered', () => {
  for (const [id, r] of Object.entries(RECIPES)) {
    assert.equal(typeof r.fn, 'function', id);
    assert.ok(r.max >= 1 && r.max <= 8, id);
    assert.ok(r.len > 0 && r.len <= 6, id);
    assert.ok(r.db >= -36 && r.db <= -10, id);
    assert.ok(!r.choke || RECIPES[r.choke], id);
  }
  assert.deepEqual([...RENDER_ORDER].sort(), Object.keys(RECIPES).sort());
});

test('surfaces and callout levels pick a valid render', () => {
  const { footstep, impact, callout } = RECIPES;
  assert.equal(footstep.keys[keyIndex(footstep, { surface: 'metal_grate' })], 'metal');
  assert.equal(footstep.keys[keyIndex(footstep, { surface: 'ice' })], 'snow');
  assert.equal(keyIndex(footstep, { surface: 'flesh' }), 0);
  assert.equal(keyIndex(impact, { surface: 'nonsense' }), 0);
  assert.equal(keyIndex(callout, {}), 0);
  assert.equal(keyIndex(callout, { level: 8 }), 6);
  assert.equal(keyIndex(callout, { level: 40 }), 6);
});

test('moods match EVENTS.md and all map to songs', () => {
  const listed = doc.split('## music moods')[1].match(/`([^`]+)`/)[1].split(/\s+/);
  assert.deepEqual([...MOODS].sort(), listed.sort());
  for (const mood of MOODS) for (const act of [1, 2, 3, 4, 5, undefined, 9]) assert.ok(SONGS[songFor(mood, act)]);
  for (let a = 1; a <= 5; a++) assert.ok(SONGS['act' + a].bossForm, 'act ' + a);
});

test('songs are well formed', () => {
  for (const [key, song] of Object.entries(SONGS)) {
    for (const [name, prog] of Object.entries(song.progs)) {
      assert.equal(prog.length, 8, `${key} ${name}`);
      for (const [root, q] of prog) assert.ok(root >= 0 && root < 12 && QUALITIES[q], `${key} ${name}`);
    }
    for (const b of Object.values(song.bass)) { assert.equal(b.length, 16, key); assert.match(b, /^[ro574_.]+$/); assert.ok(parseBass(b)[0], key); }
    for (const g of Object.values(song.drums)) for (const v of 'kshp') { assert.equal(g[v].length, 16, `${key} ${v}`); assert.match(g[v], v === 'p' ? /^[hml.]+$/ : /^[XxoO.]+$/); }
    for (const p of [...Object.values(song.arp), ...Object.values(song.stab)]) assert.equal(p.length, 16, key);
    if (song.fill) for (const v of 'sp') assert.equal(song.fill[v].length, 16, key);
    for (const f of [...song.form, ...(song.bossForm || [])]) {
      assert.ok(song.progs[f[0]] && song.drums[f[3]], `${key} form ${f}`);
      if (f[1]) assert.equal(song.lead[f[0]]?.length, 2, `${key} form ${f}`);
    }
  }
});

test('melodies are in range and land on the harmony', () => {
  for (const [key, song] of Object.entries(SONGS)) {
    for (const [name, phrases] of Object.entries(song.lead)) phrases.forEach((text, pi) => {
      let on = 0, long = 0;
      for (const n of parsePhrase(song, text)) {
        assert.ok(n.midi >= 52 && n.midi <= 88, `${key} ${name} note ${n.midi}`);
        if (n.len < 6) continue;
        long++;
        const [root, q] = song.progs[name][pi * 4 + (n.step >> 4)];
        const pcs = [...QUALITIES[q], 7].map((i) => (song.key + root + i) % 12);
        if (pcs.includes(n.midi % 12)) on++;
      }
      assert.ok(on >= long * 0.7, `${key} ${name} phrase ${pi}: ${on}/${long} long notes are chord tones`);
    });
  }
});

test('every note the sequencer can ask for is within a semitone of a sample', () => {
  for (const [key, song] of Object.entries(SONGS)) {
    const jobs = kitJobs(song);
    const near = (slot, m) => jobs.some((j) => j.slot === slot && Math.abs(j.midi - m) <= 1);
    for (const [name, prog] of Object.entries(song.progs)) for (const c of prog) {
      const r = bassRoot(song, c);
      assert.ok(r >= 28 && r < 40 && near('bass', r) && near('bass', r + 12), key);
      assert.ok(jobs.some((j) => j.slot === 'pad:' + chordKey(c)), key);
      for (const m of padVoicing(song, c)) assert.ok(m >= 45 && m <= 74, `${key} pad ${m}`);
      for (const ch of song.arp[name] || song.arp.A) if (ch !== '.') {
        const m = arpNote(song, c, +ch);
        assert.ok(m >= 60 && m <= 98 && near('arp', m), `${key} arp ${m}`);
      }
    }
  }
});
