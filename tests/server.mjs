import http from 'http';
import fs from 'fs';
import path from 'path';

const MIME = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.pdf':'application/pdf'};

export function serve(root, port = 0) {
  /* batch 770: resolve the root first. With ROOT '.' the guard compared 'candidate.html' against '.'
     and 403'd every request, which is the default the test file headers advertise. */
  const base = path.resolve(root);
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/') p = '/candidate.html';
    const f = path.resolve(base, '.' + p);
    if (f !== base && !f.startsWith(base + path.sep)) { res.writeHead(403); return res.end('no'); }
    fs.readFile(f, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, {'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control':'no-store'});
      res.end(buf);
    });
  });
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r({srv, port: srv.address().port})));
}
