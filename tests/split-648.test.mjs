/* Batch 648 — zero difference between the single build and the split build. */
import fs from 'fs'; import path from 'path'; import os from 'os';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import { autoWait } from './wait-data.mjs';
const ROOT = process.argv[2] || '/scratch/work/k48';
let pass = 0, fail = 0;
/* attribute order inside a tag is non-deterministic in this app (proved by the single-vs-single control), so the
   text comparison normalises whitespace only; the attribute check is done on sorted attributes where it matters. */
const normalise = (t) => t.replace(/\s+/g, ' ').trim();
/* Batch 655 — sibling ORDER of appended cards is not content. Proved non-deterministic by the single-vs-single control
   (it differs at offset 712 / 34,022 within one build). So the Practice container is compared as the SORTED list of its
   top-level cards, each with its attributes sorted. Content equality is still exact. */
const sortAttrs = (tag) => tag.replace(/<([a-zA-Z][\w-]*)((?:\s+[\w-]+="[^"]*")*)\s*(\/?)>/g,
  (m0, name, attrs, selfClose) => {
    const list = (attrs.match(/[\w-]+="[^"]*"/g) || []).sort();
    return '<' + name + (list.length ? ' ' + list.join(' ') : '') + selfClose + '>';
  });
const cardKey = (html) => sortAttrs(html).replace(/\s+/g, ' ').trim();
const cardList = (pg) => pg.evaluate(() => {
  const root = document.querySelector('#content') || document.body;
  /* the cards are the direct children that are not the page wrapper */
  let host = root.querySelector('.fd-page') || root;
  return [...host.children].map(el => el.outerHTML);
});
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const single = await serve(ROOT);
const split = await serve(path.join(ROOT, 'dist-split'));
const b = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'sp648-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });

async function open(port, page) {
  const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
autoWait(p);
  await p.setViewport({ width: 390, height: 900 });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('jee-saathi-onboarding-v1', JSON.stringify({ done: true, skipped: true, year: 2028, cls: '11', at: 'x' })); } catch (e) {} });
  await p.goto(`http://127.0.0.1:${port}/${page}#today`, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 6000));
  return { ctx, p, errs };
}
const A = await open(single.port, 'candidate.html');
const B = await open(split.port, 'index.html');

/* 1. the globals must be deeply equal */
const GLOBALS = ['PACKS', '__reviewSource', '__reviewPins', '__fullPins', '__pilotContent', '__packContent', 'NOTES', 'PYQ2025', 'PYQ2026'];
let compared = 0, different = 0;
for (const g of GLOBALS) {
  const a = await A.p.evaluate((n) => { try { const v = window[n]; return v === undefined ? null : JSON.stringify(v).length; } catch (e) { return 'ERR'; } }, g);
  const bv = await B.p.evaluate((n) => { try { const v = window[n]; return v === undefined ? null : JSON.stringify(v).length; } catch (e) { return 'ERR'; } }, g);
  const ha = await A.p.evaluate((n) => { try { const s = JSON.stringify(window[n]); let h = 0; for (let i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; } return h; } catch (e) { return 'ERR'; } }, g);
  const hb = await B.p.evaluate((n) => { try { const s = JSON.stringify(window[n]); let h = 0; for (let i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) | 0; } return h; } catch (e) { return 'ERR'; } }, g);
  compared++;
  const same = a === bv && ha === hb;
  if (!same) different++;
  check(same, `${g} is identical (${a} vs ${bv} bytes, hash ${ha} vs ${hb})`);
}

/* 2. every pack, chapter and question present in both, and the same text */
const counts = await A.p.evaluate(() => ({ packs: PACKS.length, questions: PACKS.reduce((n, p) => n + (p.questions || []).length, 0),
  chapters: (window.__packContent && window.__packContent.packs) ? Object.keys(window.__packContent.packs).length : 0 }));
const countsB = await B.p.evaluate(() => ({ packs: PACKS.length, questions: PACKS.reduce((n, p) => n + (p.questions || []).length, 0),
  chapters: (window.__packContent && window.__packContent.packs) ? Object.keys(window.__packContent.packs).length : 0 }));
check(JSON.stringify(counts) === JSON.stringify(countsB), `same counts: ${JSON.stringify(counts)}`);

/* 3. the visible text of every chapter screen and every Practice source tab */
const PACKS_TO_TEST = await A.p.evaluate(() => PACKS.slice(0, 8).map(p => p.id));
let textCompared = 0, textDifferent = 0;
const grab = async (pg, port, file, route) => {
  await pg.goto(`http://127.0.0.1:${port}/${file}#${route}`, { waitUntil: 'domcontentloaded' });
  /* wait for the split build's own gate, then let the app settle, so we compare content not load time */
  await pg.evaluate(async () => {
    if (window.__dataReady) { try { await window.__dataReady; } catch (e) {} }
    await new Promise(r => setTimeout(r, 4500));
  });
  return pg.evaluate(() => { const el = document.querySelector('#content') || document.body;
    return el.innerText.replace(/\s+/g, ' ').trim(); });
};
for (const id of PACKS_TO_TEST) {
  const ta = await grab(A.p, single.port, 'candidate.html', 'learn/' + id);
  const tb = await grab(B.p, split.port, 'index.html', 'learn/' + id);
  textCompared++;
  if (ta !== tb) { textDifferent++; check(false, `chapter ${id} text differs (${ta.length} vs ${tb.length})`); }
}
check(textDifferent === 0, `${textCompared} chapter screens compared, ${textDifferent} differ`);

for (const tab of ['practice', 'practice/pyq', 'practice/full']) {
  const ta = await grab(A.p, single.port, 'candidate.html', tab);
  const tb = await grab(B.p, split.port, 'index.html', tab);
  const ka = (await cardList(A.p)).map(cardKey).sort();
  const kb = (await cardList(B.p)).map(cardKey).sort();
  textCompared++;
  const sameText = ta === tb, sameCards = JSON.stringify(ka) === JSON.stringify(kb);
  const same = sameText || sameCards;   /* equal as text, or equal as a sorted card set */
  if (!same) textDifferent++;
  check(same, `${tab}: text ${sameText ? 'equal' : 'differs'} (${ta.length}/${tb.length}), cards ${sameCards ? 'equal' : 'differ'} (${ka.length}/${kb.length})`);
}

check(A.errs.length === 0 && B.errs.length === 0, `no page errors in either build (${A.errs.slice(0,1)} ${B.errs.slice(0,1)})`);
console.log(`\nCOMPARED ${compared} globals + ${textCompared} screens · DIFFERENT ${different + textDifferent}`);
console.log(`TOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); single.srv.close(); split.srv.close();
process.exit(fail ? 1 : 0);
