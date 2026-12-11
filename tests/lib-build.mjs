/* Shared reader for a build: the single file, or a split build whose scripts are separate files.
   It never guesses. If PACKS is not found, `packs` is null and the suites report that as a failure. */
import fs from 'fs'; import path from 'path';

function walk(dir, base, out) {
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }
  for (const e of entries) {
    /* only the app's own scripts: tests, tools and build output are not the shipped app */
    if (['node_modules', '.git', 'tests', 'tools', 'data', 'preview', 'dist-split', 'pyq'].includes(e.name)) continue;
    const full = path.join(dir, e.name);
    const rel = base ? base + '/' + e.name : e.name;
    if (e.isDirectory()) walk(full, rel, out);
    else if (/\.(js|mjs)$/.test(e.name)) out.push(rel);
  }
  return out;
}

/* start points at '['; returns the index just past the matching ']' */
function arrayEnd(s, start) {
  let d = 0, inS = false, es = false;
  for (let k = start; k < s.length; k++) {
    const c = s[k];
    if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
    if (c === '"') { inS = true; continue; }
    if (c === '[') d++; else if (c === ']') { d--; if (d === 0) return k + 1; }
  }
  return -1;
}

export function loadBuild(ROOT, PAGE) {
  const pagePath = path.join(ROOT, PAGE);
  const pageExists = fs.existsSync(pagePath);
  const pageText = pageExists ? fs.readFileSync(pagePath, 'utf8') : '';
  const scripts = walk(ROOT, '', []).map(rel => ({ rel, text: fs.readFileSync(path.join(ROOT, rel), 'utf8') }));
  const splitScripts = scripts.filter(f => f.rel.startsWith('app/'));

  /* where does the PACKS array actually live? the page, or a split app script */
  let packs = null, packsFrom = null, packsSpan = null, packsText = null;
  const holders = [{ rel: PAGE, text: pageText }, ...scripts];
  for (const f of holders) {
    const at = f.text.indexOf('const PACKS = [');
    if (at < 0) continue;
    const start = at + 'const PACKS = '.length;
    const end = arrayEnd(f.text, start);
    if (end < 0) continue;
    try {
      packs = JSON.parse(f.text.slice(start, end));
      packsFrom = f.rel; packsSpan = [start, end]; packsText = f.text.slice(start, end);
      break;
    } catch (e) { /* keep looking */ }
  }

  /* all code, with the packs literal cut out, so the scans look at code and not at data */
  const codeParts = [pageText, ...scripts.map(f => f.text)];
  let code = codeParts.join('\n');
  if (packsText) code = code.replace(packsText, '');

  /* the coverage ledger the app ships, wherever it lives */
  let ledger = null, ledgerFrom = null;
  const LKEY = 'window.__COVERAGE_LEDGER=';
  for (const f of holders) {
    const at = f.text.indexOf(LKEY);
    if (at < 0) continue;
    const start = at + LKEY.length;
    let d = 0, inS = false, es = false, end = -1;
    for (let k = start; k < f.text.length; k++) {
      const c = f.text[k];
      if (inS) { if (es) es = false; else if (c === '\\') es = true; else if (c === '"') inS = false; continue; }
      if (c === '"') { inS = true; continue; }
      if (c === '{') d++; else if (c === '}') { d--; if (d === 0) { end = k + 1; break; } }
    }
    if (end < 0) continue;
    try { ledger = JSON.parse(f.text.slice(start, end)); ledgerFrom = f.rel; break; } catch (e) {}
  }

  return {
    ROOT, PAGE, pageExists, pageText, scripts, splitScripts,
    ledger, ledgerFrom,
    packs, packsFrom, code,
    isSplit: splitScripts.length > 0,
    packsInSplitFile: !!(packsFrom && packsFrom.startsWith('app/')),
    pageCarriesPacks: pageText.includes('const PACKS = [')
  };
}
