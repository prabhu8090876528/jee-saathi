/* Batch 649 — one reproducible build.
   candidate.html  : the single-file build the owner opens from Drive (untouched)
   dist-split/     : hostable build — shell + loader, data as script files, and EVERY original <script> emitted as its
                     own file in the ORIGINAL document order, injected one after another (parser-blocking semantics). */
import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
const ROOT = process.argv[2] || process.cwd();
const DIST = path.join(ROOT, 'dist-split');
const DATA = path.join(DIST, 'data');
const APP = path.join(DIST, 'app');
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(APP, { recursive: true });
const html = fs.readFileSync(path.join(ROOT, 'candidate.html'), 'utf8');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

const DATA_IDS = ['review-source', 'pack-content', 'full-pins', 'pyq2025', 'pyq2026', 'review-pins', 'pilot-content'];

/* ---- 1. data blocks out, by id ---- */
const BLOCKS = [];
let out = html;
for (const id of DATA_IDS) {
  const om = new RegExp('<script[^>]*id="' + id + '"[^>]*type="application/json"[^>]*>').exec(out);
  if (!om) continue;
  const bodyStart = om.index + om[0].length;
  const bodyEnd = out.indexOf('</script>', bodyStart);
  const body = out.slice(bodyStart, bodyEnd);
  if (Buffer.byteLength(body) < 50000) continue;
  const bytes = Buffer.from(body, 'utf8');
  const name = id + '.js';
  fs.writeFileSync(path.join(DATA, name), 'window.__DATA=window.__DATA||{};window.__DATA["' + id + '"]=' + body + ';');
  BLOCKS.push({ id, file: 'data/' + name, bytes: bytes.length, sha256: sha(bytes) });
  out = out.slice(0, om.index) + '<!-- data ' + id + ' -->' + out.slice(bodyEnd + 9);
}

/* ---- 2. every remaining <script> becomes its own file, in order ---- */
const ORDER = [];
let html2 = '', prev = 0, m;
const re = /<script([^>]*)>([\s\S]*?)<\/script>/g;
let n = 0;
while ((m = re.exec(out))) {
  const attrs = m[1] || '', body = m[2] || '';
  if (/application\/json/.test(attrs)) { html2 += out.slice(prev, m.index) + m[0]; prev = m.index + m[0].length; continue; }
  n++;
  const idx = String(n).padStart(2, '0');
  const src = (attrs.match(/src="([^"]+)"/) || [])[1] || null;
  const isModule = /type="module"/.test(attrs);
  let file, code;
  if (src) {
    /* keep the original external file: the loader will request it directly */
    file = src;
    code = null;
  } else {
    file = 'app/' + idx + '.js';
    code = body;
    /* the five parse-time reads now come from the loaded data */
    code = code.replace('window.__reviewSource=JSON.parse(document.getElementById("review-source").textContent);window.__reviewPins=JSON.parse(document.getElementById("review-pins").textContent)',
      'window.__reviewSource=window.__DATA["review-source"];window.__reviewPins=window.__DATA["review-pins"]');
    code = code.replace('__fullPins=JSON.parse(document.getElementById("full-pins").textContent)', '__fullPins=window.__DATA["full-pins"]');
    code = code.replace('window.__pilotContent=JSON.parse(document.getElementById("pilot-content").textContent)', 'window.__pilotContent=window.__DATA["pilot-content"]');
    code = code.replace('window.__packContent=JSON.parse(document.getElementById("pack-content").textContent)', 'window.__packContent=window.__DATA["pack-content"]');
    /* batch 653: the 562 override captures _origPracticePage before the pilot wrapper is installed, so the pilot's
       entry()/coachHTML() cards are lost. Resolve the previous implementation at CALL time instead of at load time. */
    code = code.replace("var _origPracticePage = practicePage;",
      "var _origPracticePage = practicePage; var __lateOrig = function(){ try{ var p = root.practicePage; if (p && p !== practicePage) return p; }catch(e){} return _origPracticePage; };");
    /* the same late-bind for the other wrapper: it captures practiceBefore at load time too */
    code = code.replace("const practiceBefore=root.practicePage;root.practicePage=function(){return practiceBefore.apply(this,arguments)",
      "const practiceBefore=root.practicePage;root.practicePage=function(){var __pb=practiceBefore;try{if(typeof __lateOrig==='function'){var __p=__lateOrig();if(__p&&__p!==root.practicePage)__pb=__p;}}catch(e){}return __pb.apply(this,arguments)");
    code = code.replace("if (r && r[1]) return _origPracticePage.apply(null, arguments);",
      "if (r && r[1]) return __lateOrig().apply(null, arguments);");
    /* batch 652: the pilot script wraps practicePage, but in the split build the 562 override is installed
       AFTER it, so the pilot wrapper is lost. Expose the pilot's own builders and re-apply the wrapper after the gate. */
    code = code.replace("function entry(){return'<div class=\"card\" data-pilot-entry-card=\"1\">",
      "function entry(){return'<div class=\"card\" data-pilot-entry-card=\"1\">");
    code = code.replace("function coachHTML(){return'<div class=\"card\" data-coach-entry=\"1\">",
      "function coachHTML(){window.__pilotCoachHTML=coachHTML;return'<div class=\"card\" data-coach-entry=\"1\">");
    code = code.replace("function entry(){return", "function entry(){window.__pilotEntryHTML=entry;return");
    /* batch 651: packChapterMap() read the inline #pack-content element, which the split build does not have.
       Without it every pack fell back to its own title instead of its chapter title. */
    code = code.replace("var el=document.getElementById('pack-content');\n    if(el&&el.textContent){var j=JSON.parse(el.textContent);",
      "var j=(window.__DATA&&window.__DATA['pack-content'])?window.__DATA['pack-content']:null;\n    if(j){");
    code = code.replace('function pinsRouteGuard(){',
      'function pinsRouteGuard(){ if(window.__bootGatePending) return false;   /* batch 650: never redirect before the data gate */');
    code = code.replace('function applyPinGuard(){',
      'function applyPinGuard(){ if(window.__bootGatePending) return;   /* batch 650: no guard before the data gate */');
    code = code.replace(/document\.getElementById\("pyq2025"\)\.textContent/g, 'JSON.stringify(window.__DATA["pyq2025"])');
    code = code.replace(/document\.getElementById\("pyq2026"\)\.textContent/g, 'JSON.stringify(window.__DATA["pyq2026"])');
    /* batch 676: the PYQ browser reads its rows from the inline #pyq2026 / #pyq2025 blocks at script run time.
       On the split build those blocks are data/pyq2026.js and data/pyq2025.js, so the browser opened with no questions.
       Fall back to the loaded data — same rows, same order. */
    code = code.replace("try { RAW = JSON.parse(document.getElementById('pyq2026').textContent); } catch (e) { RAW = []; }",
      "try { var __p26 = document.getElementById('pyq2026'); RAW = __p26 ? JSON.parse(__p26.textContent) : ((window.__DATA && window.__DATA['pyq2026']) || []).slice(); } catch (e) { RAW = []; }");
    code = code.replace("var y25 = JSON.parse(document.getElementById('pyq2025').textContent);",
      "var __p25 = document.getElementById('pyq2025'); var y25 = __p25 ? JSON.parse(__p25.textContent) : ((window.__DATA && window.__DATA['pyq2025']) || []);");
    /* batch 665: the mock route can be painted before this file defines window.__mock636, and nothing repaints it.
       When the definition lands, repaint that route once if it is the current one. Split build only. */
    if (code.indexOf('window.__mock636 = {') >= 0) {
      code = code + '\n;try{if(/^#mocktest/.test(location.hash)&&typeof renderContent==="function")renderContent();}catch(e){}\n';
    }
    fs.writeFileSync(path.join(DIST, file), code);
  }
  ORDER.push({ index: n, file, module: isModule, bytes: src ? 0 : Buffer.byteLength(code), sha256: src ? null : sha(Buffer.from(code)) });
  html2 += out.slice(prev, m.index) + '<!-- script ' + idx + ' -->';
  prev = m.index + m[0].length;
}
html2 += out.slice(prev);

/* ---- 3. shell + loader ---- */
const loader = `
<div id="boot-cover" style="position:fixed;inset:0;z-index:9000;background:#f7f5ef;display:flex;align-items:center;justify-content:center;padding:24px">
  <div style="max-width:420px;text-align:center;font:15px Arial;color:#202c2c">
    <div style="font:700 20px Arial;color:#21473b;margin-bottom:10px">JEE Saathi</div>
    <p id="boot-line" data-boot-line="1" style="margin:0 0 12px;color:#5b6b66">Loading your study packs, 0 of ${BLOCKS.length} files</p>
    <div style="height:6px;border-radius:3px;background:#e4e5dd;overflow:hidden"><div id="boot-fill" style="height:100%;width:0%;background:#21473b"></div></div>
    <p id="boot-error" data-boot-error="1" style="display:none;margin:14px 0 0;color:#b3392b"></p>
    <button id="boot-retry" data-boot-retry="1" style="display:none;margin-top:14px;min-height:44px;padding:0 18px;border-radius:14px;border:0;background:#21473b;color:#fff;font:600 15px Arial">Retry</button>
  </div>
</div>
<script>
(function(){
  var DATA_FILES = ${JSON.stringify(BLOCKS.map(b => ({ id: b.id, file: b.file })))};
  var ORDER = ${JSON.stringify(ORDER.map(o => ({ file: o.file, module: !!o.module })))};
  window.__DATA = {}; window.__bootGatePending = true;
  /* batch 653: a reload during boot left the "last round was dropped" flag set, so the pilot wrapper printed
     "the unfinished questions were not attempted" on a screen where no round had run. Clear it at boot. */
  try { if (!sessionStorage.getItem('aaroh-round-active')) sessionStorage.removeItem('aaroh-round-dropped'); } catch (e) {}
  var done = 0; var scriptFailed = false;
  var line = document.getElementById('boot-line'), fill = document.getElementById('boot-fill');
  var errEl = document.getElementById('boot-error'), retry = document.getElementById('boot-retry');
  function paint(){ if (line) line.textContent = 'Loading your study packs, ' + done + ' of ' + DATA_FILES.length + ' files';
    if (fill) fill.style.width = Math.round(100 * done / DATA_FILES.length) + '%'; }
  function fail(msg){ console.error('[boot]', msg); if (errEl){ errEl.textContent = msg; errEl.style.display = 'block'; }
    if (retry) retry.style.display = 'inline-block'; if (line) line.textContent = 'Could not load your study packs'; }
  window.getData = function(name){
    if (!(name in window.__DATA)) throw new Error('getData("' + name + '") was called before the data gate opened');
    return window.__DATA[name];
  };
  function loadData(f){
    return new Promise(function(res, rej){
      var s = document.createElement('script');
      s.src = f.file; s.async = true;
      s.onload = function(){ if (!(f.id in window.__DATA)) return rej(new Error(f.file + ' held no data')); done++; paint(); res(true); };
      s.onerror = function(){ rej(new Error(f.file + ' could not be loaded')); };
      document.head.appendChild(s);
    });
  }
  /* batch 657: every download starts at once, execution stays in the original order.
     Technique: classic <script> with async=false inserted in one batch — parallel download, ordered execution.
     It stays inside script-src 'self', so the page CSP is unchanged (fetch()/blob would have needed connect-src). */
  function runAllInOrder(list){
    return new Promise(function(resolve, reject){
      var last = list.length - 1, failed = false, loaded = 0;
      if (last < 0) return resolve();
      list.forEach(function(item, i){
        var s = document.createElement('script');
        s.src = item.file;
        if (item.module) s.type = 'module'; else s.async = false;
        s.onerror = function(){ scriptFailed = true; if (!failed) { failed = true; reject(new Error(item.file + ' failed to load')); } };
        s.onload = function(){ loaded++; if (loaded === list.length) resolve(); };
        document.body.appendChild(s);
      });
    });
  }
  /* collected 'load' / 'DOMContentLoaded' listeners registered by the injected scripts */
  var __loadFns = [], __domFns = [];
  (function collect(){
    ['load', 'DOMContentLoaded'].forEach(function(type){
      var target = (type === 'load') ? window : document;
      var orig = target.addEventListener.bind(target);
      target.addEventListener = function(t, fn, o){
        if (t === type && typeof fn === 'function') (type === 'load' ? __loadFns : __domFns).push(fn);
        return orig(t, fn, o);
      };
    });
  })();
  function runCollectedLoadListeners(){
    var seen = [];
    __domFns.concat(__loadFns).forEach(function(fn){
      if (seen.indexOf(fn) >= 0) return;
      seen.push(fn);
      try { fn.call(window, new Event('load')); } catch (e) { console.error('[boot] listener', e && e.message); }
    });
  }
  function boot(){
    done = 0; paint();
    if (errEl) errEl.style.display = 'none';
    if (retry) retry.style.display = 'none';
    Promise.all(DATA_FILES.map(loadData))
      .then(function(){ return runAllInOrder(ORDER); })
      .then(function(){
        /* batch 661: a late failure banner must not survive a successful boot */
        if (!scriptFailed) { if (errEl) errEl.style.display = 'none'; if (retry) retry.style.display = 'none'; }
        /* one clean render now that every global is in place: the first paint can happen before the pins exist */
        /* batch 661: a script that 404s can still fire onload (an error body), leaving a half-booted page.
           If the app's own data never appeared, show the same message and Retry instead of a broken screen. */
        /* PACKS is a top-level const in a classic script: it is NOT a window property, so test the identifier */
        if (typeof PACKS === 'undefined' || !PACKS || !PACKS.length) {
          throw new Error('a study script did not load');
        }
        window.__bootGatePending = false;
        /* the app scripts are injected after the page's own load event, so listeners they registered for
           DOMContentLoaded / load never fire. Re-dispatch both once, after the last script. */
        try {
          document.dispatchEvent(new Event('DOMContentLoaded', { bubbles: true }));
          window.dispatchEvent(new Event('load'));
        } catch (e) {}
        try {
          /* the early guard may have pushed the route to practice/blocked before the pins existed */
          if (location.hash === '#practice/blocked' && typeof fullPinsMissing === 'function' && !fullPinsMissing()) {
            location.hash = 'practice';
          }
        } catch (e) {}
        try {
          /* the pilot's practicePage wrapper must sit on top of the final practicePage, whatever the script order */
          if (typeof window.practicePage === 'function' && !window.__pilotReapplied) {
            var base = window.practicePage;
            window.practicePage = function(){
              var out = base.apply(this, arguments);
              try {
                if (typeof window.__pilotEntryHTML === 'function' && out.indexOf('data-pilot-entry-card') < 0) out += window.__pilotEntryHTML();
                if (typeof window.__pilotCoachHTML === 'function' && out.indexOf('data-coach-entry') < 0) out += window.__pilotCoachHTML();
              } catch (e) { console.error('[pilot]', e && e.message); }
              return out;
            };
            window.__pilotReapplied = true;
          }
        } catch (e) {}
        try { if (typeof window.renderContent === 'function') window.renderContent(); } catch (e) {}
        /* batch 660: the app registers its service worker on the window 'load' event, but these scripts are injected
           AFTER load already fired. Instead of re-dispatching the event (which would re-run the page's own listeners),
           run ONLY the listeners registered during injection, once each, in registration order. */
        try { runCollectedLoadListeners(); } catch (e) { console.error('[boot] load listeners', e && e.message); }
        /* a late guard can push the route again right after boot: undo it once more, then settle */
        setTimeout(function(){
          try {
            if (location.hash === '#practice/blocked' && typeof fullPinsMissing === 'function' && !fullPinsMissing()) {
              location.hash = 'practice';
              if (typeof window.renderContent === 'function') window.renderContent();
            }
          } catch (e) {}
        }, 300);
        var cover = document.getElementById('boot-cover'); if (cover) cover.remove();
        if (window.__dataReadyResolve) window.__dataReadyResolve(true);
      })
      .catch(function(e){ fail('Could not load your study packs. ' + (e && e.message ? e.message : '') + ' Check your connection and tap Retry.'); });
  }
  window.__dataReady = new Promise(function(res){ window.__dataReadyResolve = res; });
  /* batch 661: Retry reloads the page instead of re-running boot() — re-injecting the scripts would re-declare
     top-level consts and leave the page half-booted. A reload re-fetches the failed file and starts clean. */
  if (retry) retry.addEventListener('click', function(){ location.reload(); });
  boot();
})();
</script>`;
let shell = html2.replace(/<!-- script \d+ -->/g, '');
shell = shell.replace(/<\/body>/, loader + '\n</body>');
fs.writeFileSync(path.join(DIST, 'index.html'), shell);

/* every external script the original page loaded must exist next to index.html */
for (const o of ORDER) {
  if (o.file.startsWith('app/')) continue;
  const from = path.join(ROOT, o.file);
  const to = path.join(DIST, o.file);
  if (fs.existsSync(from)) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); }
  else console.warn('MISSING external script:', o.file);
}
/* module imports (slope-*.mjs) are resolved relative to the page, so copy every app asset next to index.html */
for (const f of fs.readdirSync(ROOT)) {
  if (!/\.(js|mjs|css)$/.test(f)) continue;
  if (['sw.js'].includes(f)) continue;
  fs.copyFileSync(path.join(ROOT, f), path.join(DIST, f));
}
/* batch 680: a candidate.html alias of index.html, so the suites (which open candidate.html) run against dist-split as-is */
fs.copyFileSync(path.join(DIST, 'index.html'), path.join(DIST, 'candidate.html'));
/* batch 680: dist-split must be self-contained — copy the question-image folder in (copy, not a symlink). */
if (fs.existsSync(path.join(ROOT, 'pyq'))) {
  fs.rmSync(path.join(DIST, 'pyq'), { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'pyq'), path.join(DIST, 'pyq'), { recursive: true });
  /* batch 716b: the PDF reader the Notes tab opens lives in reader/; the split build must ship it too. */
  if (fs.existsSync(path.join(ROOT, 'reader'))) fs.cpSync(path.join(ROOT, 'reader'), path.join(DIST, 'reader'), { recursive: true });
}
for (const f of ['sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png']) {
  if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(DIST, f));
}
/* fix-757, kept in 758, 759 and 760: a workset without sw.js must still rebuild; the split
   build then ships with no service worker. When sw.js is present this branch changes nothing. */
if (!fs.existsSync(path.join(DIST, 'sw.js'))) {
  console.warn('MISSING sw.js in the workset — split build built without a service worker');
} else {
let sw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8');
sw = sw.replace(/const VERSION = '[^']*';/, "const VERSION = '649';");
/* insert the split file set right after the SHELL array opens, whatever whitespace follows it */
const splitFiles = BLOCKS.map(b => "  './" + b.file + "',")
  .concat(ORDER.filter(o => o.file.startsWith('app/')).map(o => "  './" + o.file + "',"));   /* batch 659: app + data; externals stay network-only */
sw = sw.replace(/const SHELL = \[/, "const SHELL = [\n" + splitFiles.join('\n'));
sw = sw.replace("./candidate.html", "./index.html");
/* batch 659 — offline reload on the split build:
   1. the worker must take control on the FIRST visit (skipWaiting) and claim the page (clients.claim);
   2. the navigation handler must cache and serve the URL that was actually requested, not a hard-coded file name. */
/* batch 666: install must finish fast. Per-file add() with cache:'reload' revalidated every request and took ~10 s
   for 68 files; addAll fetches the whole list in one parallel pass. Fall back to the tolerant loop if one file is missing. */
sw = sw.replace("    await Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null)));",
  "    try { await c.addAll(SHELL); } catch (e) { await Promise.all(SHELL.map((u) => c.add(new Request(u)).catch(() => null))); }");
sw = sw.replace("self.addEventListener('install', (e) => {",
  "self.addEventListener('install', (e) => {\n  self.skipWaiting();");
sw = sw.replace("      const cached = await caches.match('./candidate.html');",
  "      const cached = (await caches.match(req)) || (await caches.match('./index.html')) || (await caches.match('./candidate.html'));");
sw = sw.replace("        c.put('./candidate.html', net.clone()).catch(() => {});",
  "        c.put(req, net.clone()).catch(() => {});");
sw = sw.replace("        return cached || (await caches.match('./')) || new Response('Offline', { status: 503 });",
  "        return cached || (await caches.match('./index.html')) || new Response('Offline', { status: 503 });");
fs.writeFileSync(path.join(DIST, 'sw.js'), sw);
}
fs.writeFileSync(path.join(DATA, 'manifest.json'), JSON.stringify({ generatedBy: 'tools/build-all.mjs', data: BLOCKS, order: ORDER }, null, 1));
console.log(JSON.stringify({ dataFiles: BLOCKS.length, dataBytes: BLOCKS.reduce((a, b) => a + b.bytes, 0),
  appFiles: ORDER.filter(o => o.file.startsWith('app/')).length,
  extFiles: ORDER.filter(o => !o.file.startsWith('app/')).length,
  shellBytes: Buffer.byteLength(shell) }, null, 1));
