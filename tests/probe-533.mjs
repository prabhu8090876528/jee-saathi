/* Batch 533 — why the 12th pack cannot pass the app's reviewed boundary as it stands.
 * node tests/probe-533.mjs <build-root>
 * Opens the built candidate and prints the boundary's own refusal text.
 */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const root = process.argv[2] || path.join(process.cwd(), '..');
const { srv, port } = await serve(root);
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'p533-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
await p.goto(`http://127.0.0.1:${port}/candidate.html#learn/forcelaw`, { waitUntil: 'domcontentloaded' });
await new Promise(r => setTimeout(r, 1300));
const out = await p.evaluate(() => {
  const m = window.AarohReviewWorkspace.membership('phy-11-15-ext');
  return { learnTitle: document.querySelector('#content h1')?.textContent || '', ok: m.ok, reason: m.reason, single: (m.single || []).length };
});
console.log('learn page title      : ' + out.learnTitle);
console.log('membership(ext chapter): ok=' + out.ok + '  single=' + out.single);
console.log('boundary refusal      : ' + String(out.reason).slice(0, 400));
await b.close(); srv.close();
