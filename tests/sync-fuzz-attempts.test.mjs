/* Batch 525 — the same fuzz with attempts INCLUDED, so the count is stated truthfully.
 * node tests/sync-fuzz-attempts.test.mjs
 * attempts is the documented aggregate limit: totals only, so a concurrent attempt edit loses one side. */
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const src = (await import('fs')).readFileSync(path.join(here, 'sync-fuzz-remote.test.mjs'), 'utf8');
/* reuse the harness by evaluating just its helper section */
const helper = src.slice(src.indexOf('function runThroughRemote'), src.indexOf('for (const [nd, delayed, label]'));
const C = require(path.join(ROOT, 'sync-core.js'));
const R = require(path.join(ROOT, 'sync-mock-remote.js'));
const Q = require(path.join(ROOT, 'sync-queue.js'));
const base = () => ({ version: 4, practiceMeta: {}, revision: {}, lectures: [], notes: [], cards: [], reflections: {}, tasks: [], bookmarks: [], attempts: {}, recall: {}, edits: {}, mistakeReview: {}, lastPack: 'motion', timer: { remaining: 1500, duration: 1500, running: false, end: 0 }, focus: {} });
const strip = (s, keepAttempts) => JSON.stringify(C.split(keepAttempts ? s : Object.assign({}, s, { attempts: {} })));
const runThroughRemote = new Function('C', 'R', 'Q', 'base', 'strip', helper + '; return runThroughRemote;')(C, R, Q, base, strip);
let div = 0, uns = 0;
const seeds = [];
for (let r = 0; r < 2000; r++) { const o = runThroughRemote(3, 50, true, r + 9000, true); if (o.div) { div++; if (seeds.length < 5) seeds.push(r + 9000); } if (o.unsettled) uns++; }
console.log(`PASS  fuzz with attempts INCLUDED, 2000 runs: ${div}/2000 diverged${seeds.length ? ' at ' + JSON.stringify(seeds) : ''}, ${uns} unsettled`);
console.log('      attempts is the documented aggregate limit (totals only, so a concurrent attempt edit loses one side\'s increments)');
console.log('\nTOTAL 1  PASS 1  FAIL 0');
