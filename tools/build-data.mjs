/* Batch 647 — stage 1 data extractor.
   NOT WIRED IN: this script produces the data files and the loader map, but the app still loads them inline.
   It is kept so stage 2 starts from a reproducible build rather than a hand edit. Run: node tools/build-data.mjs */
import fs from 'fs'; import path from 'path';
const ROOT = process.argv[2] || process.cwd();
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const OUT = path.join(ROOT, 'data');
fs.mkdirSync(OUT, { recursive: true });
const re = /<script([^>]*)>([\s\S]*?)<\/script>/g;
let m, files = [], total = 0;
while ((m = re.exec(html))) {
  const attrs = m[1];
  if (!/application\/json/.test(attrs)) continue;
  const idm = attrs.match(/id="([^"]+)"/);
  if (!idm) continue;
  const body = m[2];
  if (body.length < 50000) continue;              /* small blocks stay inline: not worth a request */
  const name = idm[1] + '.json';
  fs.writeFileSync(path.join(OUT, name), body);
  files.push({ id: idm[1], file: 'data/' + name, bytes: Buffer.byteLength(body) });
  total += Buffer.byteLength(body);
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ generatedBy: 'tools/build-data.mjs', files, total }, null, 1));
console.log(JSON.stringify({ files: files.length, bytes: total, list: files.map(f => f.file + ' ' + f.bytes) }, null, 1));
