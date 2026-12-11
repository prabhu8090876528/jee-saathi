/* Batch 513: real playback of the two bundled MP4s under the page's own CSP (the meta tag is NOT stripped).
 * node tests/video-playback-csp.test.mjs */
import puppeteer from 'puppeteer-core';
import {serve} from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const results = [];
const ok = (n, p, d) => { results.push({ name: n, pass: p, detail: d }); console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${d ? ' :: ' + d : ''}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { srv, port } = await serve(ROOT);
const URL = `http://127.0.0.1:${port}/candidate.html`;

/* the CSP meta tag must carry media-src 'self' and must not have been loosened elsewhere */
{
  const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
  const csp = (html.match(/Content-Security-Policy" content="([^"]*)"/) || [])[1] || '';
  ok("the CSP meta tag carries media-src 'self'", /media-src 'self'/.test(csp), csp.slice(0, 120));
  ok("connect-src stays 'none'", /connect-src 'none'/.test(csp), (csp.match(/connect-src[^;]*/) || [''])[0]);
  ok('img-src is unchanged', /img-src data: blob:/.test(csp), (csp.match(/img-src[^;]*/) || [''])[0]);
  ok("default-src stays 'none'", /default-src 'none'/.test(csp), (csp.match(/default-src[^;]*/) || [''])[0]);
}

const cases = [
  ['motion-16', 'media/proof-motion-q17-b967958b.mp4'],
  ['forces-1', 'media/proof-forces-q2-38fe1813.mp4']
];
const decode = [];
for (const [qid, src] of cases) {
  const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
    userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'vp-')), args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 });
  const cspErrors = [], pageErrors = [], mediaReqs = [], allReqs = [];
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' && /Content Security Policy|violates|Refused to load/i.test(t)) cspErrors.push(t.slice(0, 200)); });
  page.on('pageerror', e => pageErrors.push(String(e.message).slice(0, 160)));
  page.on('request', r => { const u = r.url(); allReqs.push(u); if (/\.mp4($|\?)/.test(u)) mediaReqs.push(u); });

  await page.goto(URL, { waitUntil: 'domcontentloaded' }); await sleep(1600);
  await page.evaluate(() => { location.hash = '#practice'; }); await sleep(400);
  await page.evaluate(id => startQuiz([id], 'Single retained question'), qid); await sleep(700);
  await page.evaluate(() => { const o = document.querySelector('.option'); if (o) o.click(); }); await sleep(250);
  await page.evaluate(() => { const c = document.querySelector('[data-act="quiz-check"]'); if (c && !c.disabled) c.click(); }); await sleep(450);
  await page.evaluate(() => { document.querySelector('[data-vx-open]').click(); }); await sleep(300);

  const play = await page.evaluate(async () => {
    const v = document.querySelector('video');
    let muted = false;
    try { await v.play(); }
    catch (e) { v.muted = true; muted = true; try { await v.play(); } catch (e2) { return { failed: String(e2.name + ': ' + e2.message), muted }; } }
    await new Promise(r => setTimeout(r, 1800));
    /* draw the frame and measure how uniform it is: a blank/black frame gives one colour only */
    let variance = null, drawn = false;
    try {
      const c = document.createElement('canvas');
      c.width = 64; c.height = 114;
      const ctx = c.getContext('2d');
      ctx.drawImage(v, 0, 0, c.width, c.height);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const seen = new Set(); let sum = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) { seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); sum += d[i] + d[i + 1] + d[i + 2]; n++; }
      variance = { distinctColours: seen.size, mean: +(sum / (n * 3)).toFixed(1) };
      drawn = true;
    } catch (e) { variance = { error: String(e.name) }; }
    return { failed: null, muted, readyState: v.readyState, currentTime: +v.currentTime.toFixed(2), errorCode: v.error ? v.error.code : null, w: v.videoWidth, h: v.videoHeight, drawn, variance };
  });

  const cspOk = cspErrors.length === 0;
  ok(`${qid}: no CSP violation under the page's own policy`, cspOk, cspErrors[0] || 'none');
  ok(`${qid}: no page errors`, pageErrors.length === 0, pageErrors[0] || 'none');
  const hit = mediaReqs.filter(u => u.endsWith(src));
  ok(`${qid}: the server saw a request for ${src}`, hit.length >= 1, `${mediaReqs.length} mp4 request(s): ${mediaReqs.map(u => u.split('/').pop()).join(', ') || 'none'}`);
  const external = allReqs.filter(u => !u.startsWith(`http://127.0.0.1:${port}/`) && !u.startsWith('data:') && !u.startsWith('blob:'));
  ok(`${qid}: nothing was requested from outside the local origin`, external.length === 0, external.slice(0, 2).join(' | ') || 'none');

  if (play.failed || play.errorCode !== null) {
    decode.push(`${qid}: NOT TESTED — this headless build could not decode the file (${play.failed || 'media error code ' + play.errorCode})`);
    ok(`${qid}: playback reached readyState >= 2`, false, 'NOT TESTED — ' + (play.failed || 'error code ' + play.errorCode));
    ok(`${qid}: currentTime advances past 0.5 s`, false, 'NOT TESTED');
    ok(`${qid}: a drawn frame is not blank`, false, 'NOT TESTED');
  } else {
    ok(`${qid}: playback reached readyState >= 2`, play.readyState >= 2, `readyState ${play.readyState}, ${play.w}x${play.h}${play.muted ? ', played muted fallback' : ''}`);
    ok(`${qid}: currentTime advances past 0.5 s`, play.currentTime > 0.5, `${play.currentTime}s`);
    ok(`${qid}: a drawn frame is not blank`,
       play.drawn && play.variance.distinctColours > 3 && play.variance.mean > 1,
       JSON.stringify(play.variance));
  }
  await browser.close();
}

await srv.close?.();
if (decode.length) console.log('\nDECODE LIMITS: ' + decode.join(' | '));
const fails = results.filter(r => !r.pass);
console.log(`\nTOTAL ${results.length}  PASS ${results.length - fails.length}  FAIL ${fails.length}`);
process.exit(fails.length ? 1 : 0);
