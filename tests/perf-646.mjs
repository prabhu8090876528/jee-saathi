/* Batch 646 — measure first paint and interactivity on a throttled profile. Five fresh runs, median reported. */
import puppeteer from 'puppeteer-core';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/i46';
const { srv, port } = await serve(ROOT);
const base = `http://127.0.0.1:${port}/candidate.html`;
const RUNS = Number(process.env.RUNS || 5);
const runs = [];
for (let i = 0; i < RUNS; i++) {
  const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'perf646-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const p = await b.newPage(); await p.setViewport({ width: 390, height: 900 });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} });
  const cdp = await p.target().createCDPSession();
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  /* Slow 4G: 400 kbps down, 400 ms RTT */
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400,
    downloadThroughput: Math.round(Number(process.env.KBPS || 400) * 1024 / 8), uploadThroughput: Math.round(Number(process.env.KBPS || 400) * 1024 / 8) });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const t0 = Date.now();
  /* start the navigation without waiting for the document: at 400 kbps the 9.77 MB file alone takes ~195 s */
  await p.goto(`${base}#today`, { waitUntil: 'domcontentloaded', timeout: 240000 });
  const fcp = await p.evaluate(() => new Promise((res) => {
    const e = performance.getEntriesByName('first-contentful-paint')[0];
    if (e) return res(Math.round(e.startTime));
    new PerformanceObserver((l) => { const x = l.getEntries().find(y => y.name === 'first-contentful-paint'); if (x) res(Math.round(x.startTime)); }).observe({ type: 'paint', buffered: true });
    setTimeout(() => res(-1), 120000);
  }));
  /* Today clickable: the practise button responds */
  const todayMs = await p.evaluate(() => new Promise((res) => {
    const start = performance.now();
    const tick = () => {
      const btn = document.querySelector('[data-hero-practise],[data-p563-practise]');
      if (btn && btn.offsetHeight > 0) return res(Math.round(performance.now()));
      if (performance.now() - start > 120000) return res(-1);
      requestAnimationFrame(tick);
    };
    tick();
  }));
  /* Learn lists chapters */
  const learn = await p.evaluate(async () => {
    const t0 = performance.now();
    location.hash = 'library';
    return await new Promise((res) => {
      const tick = () => {
        const row = document.querySelector('[data-pack-row]');
        if (row && row.offsetHeight > 0) return res(Math.round(performance.now() - t0));
        if (performance.now() - t0 > 120000) return res(-1);
        requestAnimationFrame(tick);
      };
      tick();
    });
  });
  const nav = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0] || {}; return { transfer: n.transferSize || 0, encoded: n.encodedBodySize || 0, decoded: n.decodedBodySize || 0 }; });
  runs.push({ fcp, today: todayMs, learn, transfer: nav.transfer, encoded: nav.encoded, decoded: nav.decoded, wall: Date.now() - t0 });
  await b.close();
}
const med = (k) => { const v = runs.map(r => r[k]).filter(x => x >= 0).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : -1; };
const raw = fs.statSync(path.join(ROOT, 'candidate.html')).size;
console.log(JSON.stringify({ raw, runs, median: { fcp: med('fcp'), today: med('today'), learn: med('learn'), encoded: med('encoded'), decoded: med('decoded') } }, null, 1));
srv.close();
