/* dedupe PACK_CHAPTERS and PACK_CHAPTER after a remove/re-integrate cycle */
import fs from 'fs';
const f = process.argv[2] || 'candidate.html';
let h = fs.readFileSync(f, 'utf8');
let report = [];
h = h.replace(/PACK_CHAPTERS=\{([^}]*)\}/, (m, inner) => {
  const pairs = [...inner.matchAll(/([a-z]+):'([^']+)'/g)].map(x => [x[1], x[2]]);
  const seen = new Map(); pairs.forEach(([id, ch]) => seen.set(id, ch));
  report.push(`PACK_CHAPTERS ${pairs.length} -> ${seen.size}`);
  return 'PACK_CHAPTERS={' + [...seen].map(([id, ch]) => `${id}:'${ch}'`).join(',') + '}';
});
h = h.replace(/(var PACK_CHAPTER = \{)([\s\S]*?)(\};)/, (m, a, body, tail) => {
  const pairs = [...body.matchAll(/([a-z]+):\s*'([^']+)'/g)].map(x => [x[1], x[2]]);
  const seen = new Map(); pairs.forEach(([id, ch]) => seen.set(id, ch));
  report.push(`PACK_CHAPTER ${pairs.length} -> ${seen.size}`);
  return a + '\n' + [...seen].map(([id, ch]) => `  ${id}: '${ch}'`).join(',\n') + ' ' + tail;
});
fs.writeFileSync(f, h);
console.log(report.join(' | '));
