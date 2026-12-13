/* BATCH 771 — printing must produce a document, not a blank page.
   Prints a chapter page and the formula desk to A4 with the browser's own print path, extracts the
   text with pdftotext, and checks: more than one page, the chapter title, at least three section
   headings, at least three formula strings taken from the page itself, no empty page, no toolbox
   (Calculator, Unit converter, Offline-ready) and no print button.

   node tests/print-771.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'print771-'));
for (const f of [PAGE, 'sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'])
  if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));

const { srv, port } = await serve(dir);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
const wait = ms => new Promise(r => setTimeout(r, ms));
const url = `http://127.0.0.1:${port}/${PAGE}`;
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 140)));

function pdfPages(file) {
  const txt = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const pages = txt.split('\f');
  if (pages.length && !pages[pages.length - 1].trim()) pages.pop();
  return pages;
}

async function printRoute(hash, name) {
  await page.goto(url + hash, { waitUntil: 'load' });
  await wait(1500);
  const fromPage = await page.evaluate(() => ({
    title: (document.querySelector('h1') || {}).textContent || '',
    headings: [...document.querySelectorAll('.sheet h2,.sheet h3,.card h2')].map(h => h.textContent.trim()).filter(Boolean).slice(0, 6),
    formulas: [...document.querySelectorAll('.formula,.formula-entry-expression')].map(f => f.textContent.trim()).filter(Boolean).slice(0, 6),
    btn: !!document.querySelector('.print-btn'),
    btnText: (document.querySelector('.print-btn') || {}).textContent.trim() || '',
    screenHeight: document.querySelector('#content') ? document.querySelector('#content').scrollHeight : 0
  }));
  const file = path.join(dir, name);
  await page.pdf({ path: file, format: 'A4', printBackground: true, preferCSSPageSize: true });
  return { fromPage, pages: pdfPages(file), file };
}

/* ---------- a chapter ---------- */
const ch = await printRoute('#chapter/phy-11-02', 'chapter.pdf');
const chText = ch.pages.join('\n');
const chFlat = chText.replace(/\s+/g, ' ');
console.log(`      chapter: ${ch.pages.length} pages, ${chText.length} chars, screen height ${ch.fromPage.screenHeight}px`);
console.log(`      first 20 lines:\n${chText.split('\n').filter(l => l.trim()).slice(0, 20).map(l => '        ' + l.trim().slice(0, 100)).join('\n')}`);

check(ch.pages.length > 1, 'the chapter prints on more than one page', String(ch.pages.length));
check(chFlat.includes(ch.fromPage.title), 'the chapter title is in the PDF', ch.fromPage.title);
const headingsFound = ch.fromPage.headings.filter(h => chFlat.includes(h.replace(/\s+/g, ' ').trim()));
check(headingsFound.length >= 3, 'at least three section headings are in the PDF', `${headingsFound.length}/${ch.fromPage.headings.length}: ${headingsFound.slice(0, 3).join(' | ')}`);
const formulasFound = ch.fromPage.formulas.filter(f => chFlat.includes(f.replace(/\s+/g, ' ').trim()));
check(formulasFound.length >= 3, 'at least three formula strings from the page are in the PDF', `${formulasFound.length}: ${formulasFound.slice(0, 2).join(' | ')}`);
const emptyPages = ch.pages.map((t, i) => ({ i: i + 1, n: t.replace(/\s+/g, '').length })).filter(p => p.n < 20);
check(emptyPages.length === 0, 'no page of the chapter PDF is empty', emptyPages.map(p => `p${p.i}:${p.n}`).join(', '));
for (const word of ['Calculator', 'Unit converter', 'Offline-ready']) {
  check(!new RegExp(word, 'i').test(chText), `the chapter PDF does not print "${word}"`);
}
check(!/Print this chapter/.test(chText), 'the print button does not print itself', ch.fromPage.btnText);

/* ---------- the formula desk ---------- */
const fd = await printRoute('#formulas', 'formulas.pdf');
const fdText = fd.pages.join('\n');
const fdFlat = fdText.replace(/\s+/g, ' ');
console.log(`      formula desk: ${fd.pages.length} pages, ${fdText.length} chars`);
console.log(`      first 20 lines:\n${fdText.split('\n').filter(l => l.trim()).slice(0, 20).map(l => '        ' + l.trim().slice(0, 100)).join('\n')}`);

check(fd.pages.length > 1, 'the formula desk prints on more than one page', String(fd.pages.length));
const fdFormulas = fd.fromPage.formulas.filter(f => fdFlat.includes(f.replace(/\s+/g, ' ').trim()));
check(fdFormulas.length >= 3, 'at least three formula cards are in the formula PDF', `${fdFormulas.length}: ${fdFormulas.slice(0, 2).join(' | ')}`);
const fdEmpty = fd.pages.map((t, i) => ({ i: i + 1, n: t.replace(/\s+/g, '').length })).filter(p => p.n < 20);
check(fdEmpty.length === 0, 'no page of the formula PDF is empty', fdEmpty.map(p => `p${p.i}:${p.n}`).join(', '));
for (const word of ['Calculator', 'Unit converter', 'Offline-ready']) {
  check(!new RegExp(word, 'i').test(fdText), `the formula PDF does not print "${word}"`);
}
check(!/Print formula cards/.test(fdText), 'the formula print button does not print itself');

/* ---------- notes must print completely ---------- */
check(ch.fromPage.screenHeight > 6000, 'the chapter is a long page on screen, not one screenful', `${ch.fromPage.screenHeight}px`);
const lastHeading = ch.fromPage.headings[ch.fromPage.headings.length - 1];
check(chFlat.includes(lastHeading.replace(/\s+/g, ' ').trim()), 'the last section heading reached the paper too', lastHeading);

check(errors.length === 0, 'no page errors while printing', errors.slice(0, 3).join(' | '));

await browser.close();
srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
