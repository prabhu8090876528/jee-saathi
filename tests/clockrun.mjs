/* Batch 722 — run a suite with the browser clock faked to a given moment.
   usage: node tests/clockrun.mjs <suite> <root> <page> <tag> <ISO-local e.g. 2026-12-07T10:00:00> */
import { spawn } from 'child_process';
const [suite,root,page,tag,when]=process.argv.slice(2);
process.env.FAKE_NOW=when;
const p=spawn(process.execPath,['tests/'+suite+'.test.mjs',root,page,tag],{stdio:'inherit',env:process.env});
p.on('exit',c=>process.exit(c||0));
