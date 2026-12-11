/* Batch 532 — parse the real counts out of candidate.html, so INTEGRATION531.md quotes numbers
 * that this script reproduces rather than numbers typed by hand.
 * node tests/parse-counts-532.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.P532_ROOT || path.join(here, '..');
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');

function jsonBlock(id) {
  const re = new RegExp('<script id="' + id + '" type="application/json">([\\s\\S]*?)</script>');
  const m = html.match(re);
  if (!m) throw new Error('block not found: ' + id);
  return JSON.parse(m[1]);
}
function packsArray() {
  const i = html.indexOf('const PACKS = [');
  const st = html.indexOf('[', i);
  let d = 0, en = -1;
  for (let k = st; k < html.length; k++) {
    if (html[k] === '[') d++;
    else if (html[k] === ']') { d--; if (d === 0) { en = k + 1; break; } }
  }
  return JSON.parse(html.slice(st, en));
}

const packContent = jsonBlock('pack-content');
const reviewSource = jsonBlock('review-source');
const packs = packsArray();

const out = [];
const say = (s) => { out.push(s); console.log(s); };

say('=== pack-content ===');
const qIds = Object.keys(packContent.questions);
say('total question records: ' + qIds.length);
const perPack = {};
qIds.forEach(id => { const p = id.replace(/-\d+$/, ''); perPack[p] = (perPack[p] || 0) + 1; });
const packOrder = Object.keys(perPack).sort((a, b) => perPack[b] - perPack[a] || a.localeCompare(b));
say('packs with records: ' + packOrder.length);
packOrder.forEach(p => say('  ' + p + ': ' + perPack[p]));
say('sum check: ' + packOrder.reduce((a, p) => a + perPack[p], 0));

say('');
say('=== the inline PACKS array ===');
say('packs: ' + packs.length);
packs.forEach(p => say('  ' + p.id + ': ' + p.questions.length + ' question(s), ' + (p.formulas || []).length + ' formula card(s), ' + (p.sections || []).length + ' section(s)'));
say('total questions in PACKS: ' + packs.reduce((a, p) => a + p.questions.length, 0));
say('total in pack-content but not in PACKS: ' + (qIds.length - packs.reduce((a, p) => a + p.questions.length, 0)));

say('');
say('=== review-source.manifest.resources ===');
const res = reviewSource.manifest.resources;
say('total resource rows: ' + res.length);
const kinds = {};
res.forEach(r => { kinds[r.kind] = (kinds[r.kind] || 0) + 1; });
Object.keys(kinds).sort().forEach(k => say('  ' + k + ': ' + kinds[k]));
say('manifest identityDigest: ' + reviewSource.manifest.identityDigest);

say('');
say('=== the shape of one pack-content question record ===');
const sample = packContent.questions[qIds[0]];
say('keys: ' + Object.keys(sample).join(', '));
say('clues tiers in the record: ' + (sample.clues.en || []).length);
say('solution languages: ' + Object.keys(sample.solution).join(', '));
say('levels used in the app: ' + JSON.stringify([...new Set(qIds.map(id => packContent.questions[id].level))]));

say('');
say('=== what the 23 drafted questions would still need ===');
const draft = JSON.parse(fs.readFileSync(path.join(ROOT, 'pack-extension-forces-records.json'), 'utf8'));
const drafted = Object.keys(draft.questions);
const have = new Set();
drafted.forEach(id => Object.keys(draft.questions[id]).forEach(k => have.add(k)));
const need = Object.keys(sample).filter(k => !have.has(k));
say('drafted records: ' + drafted.length);
say('keys present in the draft: ' + [...have].sort().join(', '));
say('record keys the draft does not carry at all: ' + (need.length ? need.join(', ') : 'none'));

const missingSource = drafted.filter(id => draft.questions[id].sourceSHA256 == null);
say('records with sourceSHA256 left null: ' + missingSource.length + (missingSource.length ? ' (' + missingSource.slice(0, 3).join(', ') + '…)' : ''));

fs.writeFileSync(path.join(here, 'parse-counts-532.output.txt'), out.join('\n') + '\n');
console.log('\nwritten to tests/parse-counts-532.output.txt');
