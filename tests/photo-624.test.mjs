/* Batch 624 — photo question, MOCK ONLY */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
const ROOT = process.argv[2] || '/scratch/work/p24';
const SEED = { done: true, skipped: true, year: 2028, cls: '11', at: '2026-01-01T00:00:00Z' };
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b624-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'img624-'));
function writePng(name, bytes) { const p = path.join(TMP, name); fs.writeFileSync(p, Buffer.alloc(bytes, 7)); return p; }
/* a real 600x400 PNG so the thumbnail has something to show */
import zlib from 'zlib';
import { autoWait } from './wait-data.mjs';
function realPng(name, w = 600, h = 400) {
  const crc = buf => { let c, crcTable = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c >>> 0; } let crc = 0xFFFFFFFF; for (const b of buf) crc = crcTable[(crc ^ b) & 0xFF] ^ (crc >>> 8); return (crc ^ 0xFFFFFFFF) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, 'ascii'), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { const off = y * (w * 3 + 1); raw[off] = 0; for (let x = 0; x < w; x++) { raw[off + 1 + x * 3] = 33; raw[off + 2 + x * 3] = 71; raw[off + 3 + x * 3] = 59; } }
  const buf = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  const p = path.join(TMP, name); fs.writeFileSync(p, buf); return p;
}
const PNG = realPng('q.png');
const BIG = writePng('big.png', 5 * 1024 * 1024 + 1024);
const TXT = path.join(TMP, 'q.txt'); fs.writeFileSync(TXT, 'not an image');

async function fresh(vp) {
  const ctx = await browser.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
  await p.setViewport(vp || { width: 390, height: 844 });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  const reqs = []; p.on('request', r => { if (!/^http:\/\/127\.0\.0\.1/.test(r.url()) && !/^(data|blob):/.test(r.url())) reqs.push(r.url()); });
  await p.evaluateOnNewDocument(v => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify(v)); } catch (e) {} }, SEED);
  return { ctx, p, errs, reqs };
}
const go = async (p, h) => { await p.goto(`http://127.0.0.1:${port}/candidate.html#${h}`, { waitUntil: 'domcontentloaded' }); await new Promise(r => setTimeout(r, 2500)); };
const openDoubt = async p => {
  await p.evaluate(() => window.__lesson605.open(0)); await new Promise(r => setTimeout(r, 1500));
  await p.evaluate(() => document.querySelector('[data-lesson-player] [data-act="doubt"]').click());
  await new Promise(r => setTimeout(r, 900));
};

/* the entry exists in the doubt sheet and in Practice */
{
  const { ctx, p, reqs } = await fresh();
  await go(p, 'today'); await openDoubt(p);
  const panel = await p.evaluate(() => !!document.querySelector('[data-photo-panel]'));
  check(panel, '(1) the doubt sheet has a Photo question panel');
  const mockLabel = await p.evaluate(() => (document.querySelector('[data-photo-mock]') || {}).textContent || '');
  check(/MOCK/.test(mockLabel), `(1) the panel is labelled MOCK (${mockLabel})`);
  const inp = await p.evaluate(() => { const i = document.querySelector('[data-photo-input]'); return i ? { type: i.type, accept: i.accept, capture: i.getAttribute('capture') } : null; });
  check(inp && inp.type === 'file' && /image/.test(inp.accept) && !!inp.capture, `(1) it is a file input with accept=image/* and capture (${inp && inp.accept})`);
  await ctx.close();
  const pr = await fresh();
  await go(pr.p, 'practice');
  check(await pr.p.evaluate(() => !!document.querySelector('[data-p562-photo]')), '(1) Practice has a Photo question entry');
  await pr.ctx.close();
}

/* bad type and oversized files are refused with a clear line */
{
  const { ctx, p } = await fresh();
  await go(p, 'today'); await openDoubt(p);
  const input = await p.$('[data-photo-input]');
  await input.uploadFile(TXT);
  await new Promise(r => setTimeout(r, 500));
  const bad = await p.evaluate(() => { const e = document.querySelector('[data-photo-error]'); return { shown: e && e.style.display !== 'none', text: e ? e.textContent : '' }; });
  check(bad.shown && /not supported/.test(bad.text), `(4) a text file is refused (${bad.text})`);
  await input.uploadFile(BIG);
  await new Promise(r => setTimeout(r, 600));
  const big = await p.evaluate(() => { const e = document.querySelector('[data-photo-error]'); return { shown: e && e.style.display !== 'none', text: e ? e.textContent : '' }; });
  check(big.shown && /5 MB/.test(big.text), `(4) an oversized photo is refused (${big.text})`);
  await ctx.close();
}

/* preview, MOCK text step, edit and confirm */
{
  const { ctx, p, reqs } = await fresh();
  await go(p, 'today'); await openDoubt(p);
  const input = await p.$('[data-photo-input]');
  await input.uploadFile(PNG);
  await new Promise(r => setTimeout(r, 600));
  const prev = await p.evaluate(() => {
    const w = document.querySelector('[data-photo-preview-wrap]');
    const img = document.querySelector('[data-photo-preview]');
    return { shown: w && w.style.display !== 'none', src: img ? img.getAttribute('src') : '', err: (document.querySelector('[data-photo-error]') || {}).textContent };
  });
  check(prev.shown && /^blob:/.test(prev.src || ''), `(2) a preview shows from an object URL (${String(prev.src).slice(0, 12)})`);
  const thumb = await p.evaluate(() => { const i = document.querySelector('[data-photo-preview]'); if (!i) return null; const b = i.getBoundingClientRect(); const cs = getComputedStyle(i); return { w: Math.round(b.width), h: Math.round(b.height), nat: i.naturalWidth + 'x' + i.naturalHeight, radius: cs.borderRadius, maxH: cs.maxHeight }; });
  check(thumb && thumb.nat === '600x400' && thumb.h > 40 && thumb.h <= 160, `(A2) the thumbnail renders the real photo (${thumb && thumb.nat}, ${thumb && thumb.h}px)`);
  check(thumb && /160px/.test(thumb.maxH), `(A2) it is capped at 160 px tall (${thumb && thumb.maxH})`);
  check(await p.evaluate(() => !!document.querySelector('[data-photo-choose]') && /Choose a photo/.test(document.querySelector('[data-photo-choose]').textContent)), '(A1) a styled "Choose a photo" button replaces the native control');
  check(!prev.err, '(4) a good PNG raises no error');
  await p.evaluate(() => document.querySelector('[data-photo-whole]').click());
  await new Promise(r => setTimeout(r, 400));
  const step = await p.evaluate(() => {
    const s = document.querySelector('[data-photo-step]');
    const t = document.querySelector('[data-photo-text]');
    return { shown: s && s.style.display !== 'none', text: t ? t.value : '', mock: /MOCK/.test(s ? s.innerText : '') };
  });
  check(step.shown && /^\[MOCK\] Recognised text:/.test(step.text), `(2) the MOCK recognised text appears (${step.text.slice(0, 30)}...)`);
  check(step.mock, '(2) the text step is labelled MOCK');
  await p.evaluate(() => { const t = document.querySelector('[data-photo-text]'); t.value = 'Edited: find the tension in the string.'; });
  await p.evaluate(() => document.querySelector('[data-photo-confirm]').click());
  await new Promise(r => setTimeout(r, 500));
  const confirmed = await p.evaluate(() => ({
    doubt: (document.querySelector('[data-doubt-input]') || {}).value || '',
    note: (document.querySelector('[data-photo-note]') || {}).textContent || ''
  }));
  check(/Edited: find the tension/.test(confirmed.doubt), `(2) the edited text lands in the doubt box (${confirmed.doubt.slice(0, 30)})`);
  check(/Photo reading is a MOCK\. Type or fix the question above\./.test(confirmed.note), `(3) with AI off it says the reading is a MOCK (${confirmed.note.slice(0, 40)})`);
  const revoked = await p.evaluate(() => { const img = document.querySelector('[data-photo-preview]'); return img ? img.getAttribute('src') : null; });
  check(!!revoked, '(4) the preview still references its object URL until it is replaced');
  const rv = await p.evaluate(() => window.__photo624.revokes());
  check(rv >= 1, `(A3) URL.revokeObjectURL was called after the text was confirmed (${rv})`);
  const live = await p.evaluate(() => window.__photo624.url());
  check(live === null, `(A3) the object URL is freed, not left live (${live})`);
  check(reqs.length === 0, `(4) no network request from our code (${reqs.slice(0, 1).join('')})`);
  await ctx.close();
}

/* nothing is stored, and the image never reaches a backup */
{
  const { ctx, p } = await fresh();
  await go(p, 'today'); await openDoubt(p);
  const input = await p.$('[data-photo-input]');
  await input.uploadFile(PNG);
  await new Promise(r => setTimeout(r, 600));
  await p.evaluate(() => document.querySelector('[data-photo-whole]').click());
  await new Promise(r => setTimeout(r, 300));
  await p.evaluate(() => document.querySelector('[data-photo-confirm]').click());
  await new Promise(r => setTimeout(r, 500));
  const store = await p.evaluate(() => {
    const out = {};
    Object.keys(localStorage).forEach(k => { out[k] = String(localStorage.getItem(k) || '').length; });
    return out;
  });
  const keys = Object.keys(store);
  check(!keys.some(k => /photo|image|blob/i.test(k)), `(4) no photo key is written (${keys.join(',')})`);
  const big = Object.keys(store).filter(k => store[k] > 200000);
  check(big.length === 0, `(4) no stored value holds image-sized data (${big.join(',') || 'none'})`);
  const backup = await p.evaluate(() => {
    const raw = localStorage.getItem('jee-saathi-v1');
    return raw ? raw.length : 0;
  });
  check(backup < 200000, `(4) the study store holds no image bytes (${backup} chars)`);
  await ctx.close();
}

/* layout and errors at three widths */
for (const w of [320, 390, 1280]) {
  const { ctx, p, errs } = await fresh({ width: w, height: 800 });
  await go(p, 'today'); await openDoubt(p);
  const bad = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  check(!bad, `(5) ${w}px: no horizontal scroll with the photo panel open`);
  check(errs.length === 0, `(5) ${w}px: no page errors (${errs.slice(0, 1).join('')})`);
  await ctx.close();
}
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await browser.close(); srv.close();
process.exit(fail ? 1 : 0);
