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
    /* batch 654: record the practicePage wrapper chain explicitly. Comparing bindings failed because inside the 4239
       scope root.practicePage and practicePage are the same binding, so each wrapper now pushes itself onto a registry
       and the override resolves "the last entry that is not itself" at call time. */
    code = code.replace("root.practicePage=function(){coachCountDirty=false;coachPlan=null;",
      "var __pp=function(){coachCountDirty=false;coachPlan=null;");
    code = code.replace("return nativePractice.apply(this,arguments)+dropped+entry()+coachHTML()};",
      "return nativePractice.apply(this,arguments)+dropped+entry()+coachHTML()};" +
      "try{(window.__ppChain=window.__ppChain||[]).push({name:'pilot',fn:__pp});}catch(e){}root.practicePage=__pp;");
    code = code.replace("const practiceBefore=root.practicePage;root.practicePage=function(){return practiceBefore.apply(this,arguments)+'<div class=\"card\"><p class=\"eyebrow\">SEPARATE UNADOPTED PREVIEW</p><h3>Practice two checked banks</h3><a class=\"btn secondary\" href=\"#'+ROUTE+'/motion\">Open studied-topic preview</a></div>';};",
      "const practiceBefore=root.practicePage;var __pp2=function(){return practiceBefore.apply(this,arguments)+'<div class=\"card\"><p class=\"eyebrow\">SEPARATE UNADOPTED PREVIEW</p><h3>Practice two checked banks</h3><a class=\"btn secondary\" href=\"#'+ROUTE+'/motion\">Open studied-topic preview</a></div>';};try{(window.__ppChain=window.__ppChain||[]).push({name:'preview',fn:__pp2});}catch(e){}root.practicePage=__pp2;");
    code = code.replace("var _origPracticePage = practicePage;",
      "var _origPracticePage = practicePage; var __lateOrig = function(){ var c=(window.__ppChain||[]); for(var i=c.length-1;i>=0;i--){ if(c[i]&&c[i].fn&&c[i].fn!==practicePage) return c[i].fn; } return _origPracticePage; };");
    code = code.replace("if (r && r[1]) return _origPracticePage.apply(null, arguments);",
      "if (r && r[1]) return __lateOrig().apply(null, arguments);");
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
  var done = 0;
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
  /* each app script is appended in the original document order and awaited, so it behaves like a parser-blocking tag */
  function runInOrder(list, i){
    if (i >= list.length) return Promise.resolve();
    return new Promise(function(res, rej){
      var s = document.createElement('script');
      s.src = list[i].file;
      if (list[i].module) s.type = 'module';
      s.onload = function(){ res(runInOrder(list, i + 1)); };
      s.onerror = function(){ rej(new Error(list[i].file + ' failed to load')); };
      document.body.appendChild(s);
    });
  }
  function boot(){
    done = 0; paint();
    if (errEl) errEl.style.display = 'none';
    if (retry) retry.style.display = 'none';
    Promise.all(DATA_FILES.map(loadData))
      .then(function(){ return runInOrder(ORDER, 0); })
      .then(function(){
        /* one clean render now that every global is in place: the first paint can happen before the pins exist */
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
  if (retry) retry.addEventListener('click', function(){ boot(); });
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
for (const f of ['sw.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-512-maskable.png']) {
  if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(DIST, f));
}
let sw = fs.readFileSync(path.join(DIST, 'sw.js'), 'utf8');
sw = sw.replace(/const VERSION = '[^']*';/, "const VERSION = '649';");
sw = sw.replace("const SHELL = [", "const SHELL = [\n" + BLOCKS.map(b => "  './" + b.file + "',").join('\n') + "\n" + ORDER.filter(o => o.file.startsWith('app/')).map(o => "  './" + o.file + "',").join('\n'));
sw = sw.replace("./candidate.html", "./index.html");
fs.writeFileSync(path.join(DIST, 'sw.js'), sw);
fs.writeFileSync(path.join(DATA, 'manifest.json'), JSON.stringify({ generatedBy: 'tools/build-all.mjs', data: BLOCKS, order: ORDER }, null, 1));
console.log(JSON.stringify({ dataFiles: BLOCKS.length, dataBytes: BLOCKS.reduce((a, b) => a + b.bytes, 0),
  appFiles: ORDER.filter(o => o.file.startsWith('app/')).length,
  extFiles: ORDER.filter(o => !o.file.startsWith('app/')).length,
  shellBytes: Buffer.byteLength(shell) }, null, 1));
