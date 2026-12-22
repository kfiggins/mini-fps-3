// node tools/sheet.mjs out a b c ... : 2-column contact sheet from shots/*.jpg
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [, , out, ...f] = process.argv, cols = +(process.env.COLS || 2), w = +(process.env.W || 940), h = Math.round(w * 9 / 16);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' });
const p = await b.newPage(); await p.setViewport({ width: w * cols, height: h * Math.ceil(f.length / cols) });
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px);background:#000">${f.map((x) => `<img width=${w} height=${h} src="data:image/jpeg;base64,${fs.readFileSync(`shots/${x}.jpg`).toString('base64')}">`).join('')}`);
await p.screenshot({ path: `shots/${out}.jpg`, type: 'jpeg', quality: 82 }); await b.close();
