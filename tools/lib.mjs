import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

// Shared launcher for the headless tools: vite + real Chrome on the Metal GPU.
export async function open({ width = 1600, height = 900, dpr = 1, vsync = true, query = '' } = {}) {
  const server = await createServer({ server: { port: 5400 + Math.floor(Math.random() * 400), hmr: false, watch: null }, logLevel: 'error' });
  await server.listen();
  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new',
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', `--window-size=${width},${height}`, ...(vsync ? [] : ['--disable-frame-rate-limit', '--disable-gpu-vsync'])],
    defaultViewport: { width, height, deviceScaleFactor: dpr },
  });
  const page = await browser.newPage(), errors = [];
  page.on('console', (m) => { if (['error', 'warn', 'warning'].includes(m.type())) errors.push(`[${m.type()}] ${m.text()}`.slice(0, 1500)); if (process.env.VERBOSE) console.log('page:', m.text()); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.stack || e.message}`.slice(0, 1500)));
  await page.goto(server.resolvedUrls.local[0] + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__g?.state.ready, { timeout: 45000 }).catch((e) => { console.log(errors.join('\n')); throw e; });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  fs.mkdirSync('shots', { recursive: true });
  return {
    page, errors, sleep,
    shot: async (name) => { await page.screenshot({ path: path.join('shots', `${name}.jpg`), type: 'jpeg', quality: 82 }); },
    close: async () => { await browser.close(); await server.close(); const u = [...new Set(errors)]; if (u.length) console.log('PAGE ERRORS\n' + u.slice(0, 12).join('\n')); return u.length; },
  };
}
