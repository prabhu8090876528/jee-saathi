/* Batch AA: generate the disposable PDFs and backup files the tests use.
 * Run: node tests/fixtures/make-pdf-fixtures.mjs [outdir]  (default: tests/.fixtures) */
import fs from 'fs'; import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || path.join(here, '..', '.fixtures');
fs.mkdirSync(out, { recursive: true });

/* a small, valid, multi-page PDF built by hand */
export function makePdf(pages = 1, padBytes = 0) {
  const objs = [];
  const kids = Array.from({ length: pages }, (_, i) => `${3 + i} 0 R`).join(' ');
  objs.push('<< /Type /Catalog /Pages 2 0 R >>');
  objs.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages} >>`);
  const contentIndex = 3 + pages;
  for (let i = 0; i < pages; i++) {
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents ${contentIndex + i} 0 R /Resources << /Font << /F1 ${contentIndex + pages} 0 R >> >> >>`);
  }
  for (let i = 0; i < pages; i++) {
    const stream = `BT /F1 18 Tf 20 100 Td (Test page ${i + 1}) Tj ET`;
    objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  }
  objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  let s = '%PDF-1.4\n';
  const offsets = [];
  objs.forEach((o, n) => { offsets.push(s.length); s += `${n + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = s.length;
  s += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach(o => { s += String(o).padStart(10, '0') + ' 00000 n \n'; });
  s += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  if (padBytes > 0) s += '%' + 'p'.repeat(Math.max(0, padBytes - 1)) + '\n';   // trailing comment, still a valid PDF
  return Buffer.from(s, 'latin1');
}

/* a backup file in the app's own shape, with byte-equal PDF payloads */
export async function makeBackup(records) {
  const crypto = await import('crypto');
  const recs = records.map(r => {
    const data = Buffer.isBuffer(r.bytes) ? r.bytes : Buffer.from(r.bytes);
    return {
      title: r.title || 'Backup book',
      page: r.page || 1,
      savedAt: r.savedAt || Date.now(),
      sha256: crypto.createHash('sha256').update(data).digest('hex'),
      data: data.toString('base64'),
      ...(r.topic ? { topic: r.topic } : {})
    };
  });
  return JSON.stringify({ kind: 'jee-saathi-pdf-library', version: 1, exportedAt: new Date().toISOString(), records: recs });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(path.join(out, 'one-page.pdf'), makePdf(1));
  fs.writeFileSync(path.join(out, 'two-pages.pdf'), makePdf(2));
  fs.writeFileSync(path.join(out, 'backup-2-books.json'), await makeBackup([
    { title: 'Backup one', bytes: makePdf(1) }, { title: 'Backup two', bytes: makePdf(2) }
  ]));
  fs.writeFileSync(path.join(out, 'backup-20-books.json'), await makeBackup(
    Array.from({ length: 20 }, (_, i) => ({ title: 'Backup book ' + (i + 1), bytes: makePdf(1) }))));
  fs.writeFileSync(path.join(out, 'backup-21-books.json'), await makeBackup(
    Array.from({ length: 21 }, (_, i) => ({ title: 'Backup book ' + (i + 1), bytes: makePdf(1) }))));
  console.log('fixtures written to', out, fs.readdirSync(out).join(', '));
}
