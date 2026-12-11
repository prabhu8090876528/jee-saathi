"""Section 0 — bytes of candidate.html by part."""
import re, json, sys
p='candidate.html'
s=open(p,encoding='utf-8').read()
total=len(s.encode())
def span(start_re):
    m=re.search(start_re,s)
    if not m: return 0
    i=m.end()-1
    open_ch=s[i]; close={'[':']','{':'}'}[open_ch]
    depth=0
    for k in range(i,len(s)):
        if s[k]==open_ch: depth+=1
        elif s[k]==close:
            depth-=1
            if depth==0: return k+1-m.start()
    return 0
parts={}
parts['PACKS (packs + questions)']=span(r"const PACKS\s*=\s*\[")
for name,pat in [('NOTES',r"const NOTES\s*=\s*\["),('PYQ 2025',r"const PYQ2025\s*=\s*\["),('PYQ 2026',r"const PYQ2026\s*=\s*\[")]:
    parts[name]=span(pat)
# CSS
css=sum(len(m.group(0).encode()) for m in re.finditer(r"<style>.*?</style>", s, re.S))
parts['CSS (inline <style>)']=css
# lesson scripts
les=sum(len(m.group(0).encode()) for m in re.finditer(r"<script data-lessons6[0-9]{2}[\s\S]*?</script>", s))
parts['lesson text (lesson scripts)']=les
media=sum(len(m.group(0).encode()) for m in re.finditer(r"<script data-media[\s\S]*?</script>", s))
parts['media explanations']=media
js=sum(len(m.group(0).encode()) for m in re.finditer(r"<script(?![^>]*data-lessons)(?![^>]*data-media)[^>]*>[\s\S]*?</script>", s))
parts['JS code (all other scripts)']=js
parts['HTML shell + markup']=total-css-js-les-media
rows=[(k,v) for k,v in parts.items() if v]
rows.sort(key=lambda x:-x[1])
print(f"{'part':38s} {'bytes':>12s}  {'% of file':>9s}")
for k,v in rows:
    print(f"{k:38s} {v:>12,}  {100*v/total:8.1f}%")
print(f"{'TOTAL':38s} {total:>12,}")
json.dump(dict(rows), open('/tmp/breakdown.json','w'), indent=1)
