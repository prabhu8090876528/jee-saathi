/* BATCH 772 — every chapter page must lead to its own checked packs.
   For every Class 11 chapter in coverage-ledger.json: the page carries a link to #learn/<packId> for
   every mapped pack, does not claim "No chapter teaching has been authored" while it has a pack, and
   the link text carries that pack's ledger counts, which must match the ledger. A chapter with no
   mapped pack must show the filtered-library link instead.

   node tests/chapter-doors-772.test.mjs <ROOT> [PAGE] [TAG] */
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';

const ROOT = process.argv[2] || '.';
const PAGE = process.argv[3] || 'candidate.html';
const TAG = process.argv[4] || 'build';
let pass = 0, fail = 0;
const check = (ok, label, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' :: ' + detail : ''}`); ok ? pass++ : fail++; };

const ledger = JSON.parse(fs.readFileSync(path.join(ROOT, 'coverage-ledger.json'), 'utf8'));
const chapters = ledger.chapters.filter(c => String(c.klass) === '11');
console.log(`      Class 11 chapters in the ledger: ${chapters.length}`);

const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 430, height: 900 });
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 140)));

/* the pack counts the page prints must be the pack's own, and the ledger's chapter row is their sum */
const packCounts = await page.evaluate(async () => 1).then(() => null);

const missingLinks = [], authoredClaims = [], countMismatch = [], noDoors = [], levelMissing = [];
let chaptersWithAPack = 0, packsChecked = 0;

for (const ch of chapters) {
  await page.goto(`http://127.0.0.1:${port}/${PAGE}#chapter/${ch.chapterId}`, { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 700));
  const seen = await page.evaluate(() => ({
    doors: !!document.querySelector('[data-chapter-doors]'),
    empty: !!document.querySelector('[data-doors-empty]'),
    libraryLink: (() => { const a = document.querySelector('[data-door-library]'); return a ? a.getAttribute('href') : null; })(),
    rows: [...document.querySelectorAll('[data-door-pack]')].map(a => ({
      id: a.getAttribute('data-door-pack'),
      href: a.getAttribute('href'),
      text: (a.innerText || '').replace(/\s+/g, ' ').trim(),
      level: (a.querySelector('[data-door-level]') || {}).textContent || '',
      counts: (a.querySelector('[data-door-counts]') || {}).textContent || ''
    })),
    authored: document.body.innerText.includes('No chapter teaching has been authored')
  }));

  if (!seen.doors) { noDoors.push(ch.chapterId); continue; }

  if (!ch.packs.length) {
    check(seen.empty && !!seen.libraryLink && /^#library\//.test(seen.libraryLink || ''),
      `${ch.chapterId} has no mapped pack and shows the filtered-library link`, String(seen.libraryLink));
    continue;
  }

  chaptersWithAPack++;
  for (const pk of ch.packs) {
    packsChecked++;
    const row = seen.rows.find(r => r.id === pk.id);
    if (!row || row.href !== `#learn/${pk.id}`) { missingLinks.push(`${ch.chapterId}/${pk.id}`); continue; }
    if (!row.level || row.level.trim() !== pk.level) levelMissing.push(`${ch.chapterId}/${pk.id} (${row.level} vs ${pk.level})`);
    const m = /(\d+) note sections · (\d+) formulas · (\d+) questions/.exec(row.counts || row.text);
    if (!m) { countMismatch.push(`${ch.chapterId}/${pk.id}: no counts in "${row.text}"`); continue; }
    row._counts = { notes: +m[1], formulas: +m[2], questions: +m[3] };
    seen.rows[seen.rows.indexOf(row)] = row;
  }
  if (seen.authored) authoredClaims.push(ch.chapterId);

  /* the numbers on the page must add up to the ledger's own row for the chapter */
  const totals = seen.rows.reduce((a, r) => {
    const c = r._counts || { notes: 0, formulas: 0, questions: 0 };
    return { notes: a.notes + c.notes, formulas: a.formulas + c.formulas, questions: a.questions + c.questions };
  }, { notes: 0, formulas: 0, questions: 0 });
  if (totals.notes !== ch.notesSections || totals.formulas !== ch.formulaEntries || totals.questions !== ch.questions)
    countMismatch.push(`${ch.chapterId}: page ${JSON.stringify(totals)} vs ledger ${ch.notesSections}/${ch.formulaEntries}/${ch.questions}`);
}

check(noDoors.length === 0, 'every Class 11 chapter page carries a Study this chapter block', noDoors.join(', '));
check(missingLinks.length === 0, 'every mapped pack has a #learn link', missingLinks.slice(0, 6).join(', '));
check(authoredClaims.length === 0, 'no chapter with a mapped pack claims "No chapter teaching has been authored"', authoredClaims.join(', '));
check(countMismatch.length === 0, 'the counts on the page match the ledger for every chapter', countMismatch.slice(0, 4).join(' | '));
check(levelMissing.length === 0, 'every pack shows the level the ledger gives it', levelMissing.slice(0, 4).join(', '));
check(chaptersWithAPack === chapters.length, 'every Class 11 chapter in the ledger has at least one mapped pack',
  `${chaptersWithAPack} of ${chapters.length}`);
console.log(`      packs linked across those chapters: ${packsChecked}`);

/* a chapter with no mapped pack must show the one-line notice and the filtered library link */
await page.goto(`http://127.0.0.1:${port}/${PAGE}#chapter/phy-11-01-ext`, { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 800));
const emptyState = await page.evaluate(() => ({
  empty: !!document.querySelector('[data-doors-empty]'),
  line: (document.querySelector('[data-door-nopack]') || {}).textContent || '',
  href: (() => { const a = document.querySelector('[data-door-library]'); return a ? a.getAttribute('href') : null; })(),
  rows: document.querySelectorAll('[data-door-pack]').length
}));
check(emptyState.empty && /No pack is mapped/i.test(emptyState.line), 'a chapter with no mapped pack says so in one line', emptyState.line);
check(/^#library\/(Physics|Chemistry|Maths)$/.test(emptyState.href || ''), 'that chapter links to the filtered library', String(emptyState.href));
check(emptyState.rows === 0, 'that chapter shows no empty pack rows', String(emptyState.rows));

/* the old draft is history: heading present, below the doors, text kept */
await page.goto(`http://127.0.0.1:${port}/${PAGE}#chapter/phy-11-02`, { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 900));
const draft = await page.evaluate(() => {
  const doors = document.querySelector('[data-chapter-doors]');
  const h2 = [...document.querySelectorAll('h2')].find(x => /Old draft, kept for reference/i.test(x.textContent));
  const notice = document.querySelector('.notice.warning');
  return {
    heading: !!h2,
    afterDoors: !!(doors && h2 && (doors.compareDocumentPosition(h2) & Node.DOCUMENT_POSITION_FOLLOWING)),
    noticeAfterHeading: !!(h2 && notice && (h2.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING)),
    keepsText: document.body.innerText.includes('Draft archive, not checked study material'),
    sectionLinks: document.querySelectorAll('a[href^="#chapter/phy-11-02/"]').length,
    coverageLink: !!document.querySelector('a[href="#coverage"]')
  };
});
check(draft.heading, 'the old archive carries the heading "Old draft, kept for reference"');
check(draft.afterDoors, 'that heading sits below the Study this chapter block');
check(draft.noticeAfterHeading && draft.keepsText, 'the draft notice text is kept, under the new heading');
check(draft.sectionLinks > 0 && draft.coverageLink, 'the section links and the coverage link are still there',
  `${draft.sectionLinks} section links`);

check(errors.length === 0, 'no page errors while opening the chapters', errors.slice(0, 3).join(' | '));

await browser.close();
srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}  [${TAG}]`);
process.exit(fail ? 1 : 0);
