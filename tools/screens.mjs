// node tools/screens.mjs : click through every menu screen with a real mouse
import { open } from './lib.mjs';
const g = await open({ width: 1440, height: 900 }), p = g.page, W = (ms) => g.sleep(ms), click = async (a) => { await W(380); await p.click(`[data-a^="${a}"]:not([disabled])`); await W(350); };
await W(900); await g.shot('s-main'); await click('go:setup'); await g.shot('s-setup'); await click('go:main'); await click('go:workshop'); await g.shot('s-workshop'); await click('go:main'); await click('go:codex'); await g.shot('s-codex'); await click('go:main'); await click('go:settings'); await g.shot('s-settings'); await click('back');
await p.evaluate(() => { window.__g.state.autopilot = true; window.__g.state.god = true; }); await click('go:setup'); await click('start'); await W(1300); await g.shot('s-intro');
await p.evaluate(() => { const { bus, state } = window.__g; state.run.countdown = 0.05; bus.emit('scrap:add', { amount: 900 }); }); await W(1200); await g.shot('s-hud');
await p.keyboard.press('Escape'); await W(400); await g.shot('s-pause'); await click('resume'); console.log('resumed:', await p.evaluate(() => window.__g.state.mode));
const clear = () => p.evaluate(() => window.__g.debug.clear()); await clear(); await W(3000); await g.shot('s-offer'); await click('pick:'); await g.shot('s-contract'); await click('contract:1'); console.log('wave 2:', await p.evaluate(() => [window.__g.state.mode, window.__g.state.run.wave, window.__g.state.run.kind]));
await p.evaluate(() => window.__g.debug.wave(4)); await W(900); await g.shot('s-champ'); await clear(); await W(3000); await click('pick:'); await click('gun:'); await click('gunslot:1'); await click('ab:'); await click('abslot:1'); await g.shot('s-armory'); await click('armory-done');
await p.evaluate(() => window.__g.debug.wave(7)); await W(2200); await g.shot('s-boss'); await clear(); await W(4800); await click('pick:'); await click('armory-done'); await g.shot('s-trans'); await W(3400); await g.shot('s-sector2'); console.log('sector 2:', await p.evaluate(() => [window.__g.state.mode, window.__g.state.run.wave, window.__g.state.world.id]));
await p.evaluate(() => window.__g.debug.end(false)); await W(700); await g.shot('s-over'); await click('menu'); await W(300); console.log('menu:', await p.evaluate(() => window.__g.state.mode));
process.exitCode = (await g.close()) ? 1 : 0;
