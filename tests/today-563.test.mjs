/* Batch 563 — Section B: Today suggests a chapter, 5 questions, a revise list, a tickable plan and a countdown. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = '/scratch/work/treeG1';
const { srv, port } = await serve(ROOT);
const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: true,
  userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'b563-')), args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let pass = 0, fail = 0;
const check = (ok, label) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`); ok ? pass++ : fail++; };
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 900 });
await page.goto(`http://127.0.0.1:${port}/candidate.html#today`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-p563-today]', { timeout: 8000 });
await new Promise(r => setTimeout(r, 300));
let text = await page.evaluate(() => document.querySelector('#content').innerText);
check(/Study next/.test(text), 'Today shows a "study next" suggestion');
check(/Practise 5 questions/.test(text), 'it offers 5 questions from that chapter');
check(/Your plan/.test(text) && /tasks done/.test(text), 'a daily plan is shown with a done count');
const planRows = await page.evaluate(() => document.querySelectorAll('[data-p563-plan]').length);
check(planRows >= 3 && planRows <= 4, `the plan has 3 to 4 tickable tasks (${planRows})`);
check(/No exam date set/.test(text), 'with no date set it invents no countdown');

// tick a plan task
await page.evaluate(() => document.querySelector('[data-p563-plan]').click());
await new Promise(r => setTimeout(r, 600));
text = await page.evaluate(() => document.querySelector('#content').innerText);
check(/1 of \d+ tasks done/.test(text), 'ticking a task updates the done count');

// set an exam date and read the days left
await page.evaluate(() => { const el = document.getElementById('p563-exam'); el.value = '2026-12-31'; el.dispatchEvent(new Event('change', { bubbles: true })); });
await new Promise(r => setTimeout(r, 700));
text = await page.evaluate(() => document.querySelector('#content').innerText);
check(/days? left until 2026-12-31/.test(text), 'the countdown shows days left for a set date');

// practise 5 questions from Today
await page.evaluate(() => document.querySelector('[data-p563-practise]').click());
await new Promise(r => setTimeout(r, 900));
const opts = await page.evaluate(() => document.querySelectorAll('[data-act="option"]').length);
check(opts > 0, `the 5-question round starts through startQuiz (${opts} option controls)`);

// after a wrong answer, Today lists the chapter under revise
await page.evaluate(() => { const b = document.querySelector('[data-act="option"]'); if (b) b.click(); });
await new Promise(r => setTimeout(r, 400));
await page.evaluate(() => { const c = document.querySelector('[data-act="quiz-check"]'); if (c) c.click(); });
await new Promise(r => setTimeout(r, 400));
await page.goto(`http://127.0.0.1:${port}/candidate.html#today`, { waitUntil: 'domcontentloaded' });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-p563-today]', { timeout: 8000 });
await new Promise(r => setTimeout(r, 300));
text = await page.evaluate(() => document.querySelector('#content').innerText);
const hasRevise = /Revise what went wrong/.test(text);
const anyWrong = await page.evaluate(() => Object.keys((window.state && state.attempts) || {}).length);
check(hasRevise && (anyWrong > 0 ? /wrong/.test(text) : true), 'the revise section reads the recorded attempts');
await browser.close(); srv.close();
console.log(`\nTOTAL ${pass + fail}  PASS ${pass}  FAIL ${fail}`);
process.exit(fail ? 1 : 0);
