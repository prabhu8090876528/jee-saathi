/* Batch 735 — the calculator ENGINE. Every case drives window.__calcEval in the real page. */
import puppeteer from 'puppeteer-core';
import { serve } from './server.mjs';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT=process.argv[2]; const PAGE=process.argv[3]||'candidate.html'; const TAG=process.argv[4]||'build';
const { srv, port } = await serve(ROOT);
const b=await puppeteer.launch({executablePath:'/usr/local/bin/chromium',headless:true,userDataDir:fs.mkdtempSync(path.join(os.tmpdir(),'c735-')),args:['--no-sandbox','--disable-dev-shm-usage']});
let pass=0,fail=0; const check=(ok,l)=>{console.log(`${ok?'PASS':'FAIL'}  ${l}`);ok?pass++:fail++;};
const p=await b.newPage(); await p.setViewport({width:390,height:900});
await p.evaluateOnNewDocument(()=>{window.__net=0; const f=window.fetch; window.fetch=function(){window.__net++; return f.apply(this,arguments);};
  try{localStorage.setItem('jee-saathi-onboarding-v1',JSON.stringify({done:true,skipped:true,year:2028,cls:'11',at:'x'}));}catch(e){}});
await p.goto(`http://127.0.0.1:${port}/${PAGE}#today`,{waitUntil:'domcontentloaded'});
await p.waitForFunction(()=>typeof window.__calcEval==='function',{timeout:25000,polling:150});
check(await p.evaluate(()=>typeof window.__calcEval==='function'), 'window.__calcEval is reachable in the real page');
const run=async(expr,mode)=>p.evaluate((a)=>window.__calcEval(a.e,a.m),{e:expr,m:mode||'DEG'});
const ok=async(expr,want,mode)=>{const r=await run(expr,mode); return r.ok && Math.abs(r.value-want)<1e-9;};
const text=async(expr,mode)=>{const r=await run(expr,mode); return r.ok? r.text : ('ERR:'+r.error);};
// precedence and associativity
check(await ok('1+2*3',7), '1+2*3 = 7');
check(await ok('(1+2)*3',9), 'parentheses change precedence');
check(await ok('10-2-3',5), 'subtraction is left associative');
check(await ok('8/4/2',1), 'division is left associative');
check(await ok('2+3*4^2',50), 'power binds tighter than *');
check(await ok('2^3^2',512), '2^3^2 = 512 (right associative)');
check(await ok('-3^2',-9), '-3^2 = -9');
check(await ok('2*-3',-6), '2*-3 = -6');
check(await ok('-(2+3)',-5), '-(2+3) = -5');
check(await ok('--3',3), 'double unary minus');
check(await ok('.5+1.5',2), 'leading-dot and decimal numbers');
// constants inside expressions
check(await ok('2*e',2*Math.E), '2*e works');
check(await ok('e^2',Math.E*Math.E), 'e^2 works');
check(await ok('3+e',3+Math.E), '3+e works');
check(await ok('pi',Math.PI), 'pi works');
check(await ok('2*pi',2*Math.PI), 'pi inside an expression');
check(await ok('e',Math.E), 'e alone is the constant, not an exponent');
// functions
check(await ok('sin(30)',0.5,'DEG'), 'sin(30) = 0.5 in DEG');
check(await ok('cos(60)',0.5,'DEG'), 'cos(60) = 0.5 in DEG');
check(await ok('acos(0.5)',60,'DEG'), 'acos(0.5) = 60 in DEG');
check(await ok('tan(45)',1,'DEG'), 'tan(45) = 1 in DEG');
check(await ok('sin(pi/2)',1,'RAD'), 'sin(pi/2) = 1 in RAD');
check(await ok('asin(0.5)',Math.PI/6,'RAD'), 'asin(0.5) = pi/6 in RAD');
check(await ok('log(1000)',3), 'log is base 10');
check(await ok('ln(e)',1), 'ln is natural');
check(await ok('sqrt(16)',4), 'sqrt(16) = 4');
check(await ok('abs(-7)',7), 'abs(-7) = 7');
check(await ok('sin(cos(0))',Math.sin(Math.PI/180),'DEG'), 'nested trig sin(cos(0))');
check(await ok('sqrt(abs(-16))',4), 'nested sqrt(abs(-16)) = 4');
check(await ok('ln(e^2)',2), 'ln(e^2) = 2');
// text formatting
check((await text('sin(30)'))==='0.5', `sin(30) text is exactly '0.5' (${await text('sin(30)')})`);
check((await text('0.1+0.2'))==='0.3', `0.1+0.2 text is exactly '0.3' (${await text('0.1+0.2')})`);
check((await text('1/3'))==='0.333333333333', `1/3 is rounded to 12 significant digits (${await text('1/3')})`);
check((await text('-0'))!=='-0', 'no -0 is ever shown');
check(!/NaN|Infinity/.test(await text('2^0.5')), 'a valid result never says NaN or Infinity');
// errors, exact texts
const err=async(e,mode)=>{const r=await run(e,mode); return r.ok? ('OK:'+r.text) : r.error;};
check((await err('1/0'))==='Cannot divide by zero', `1/0 -> 'Cannot divide by zero' (${await err('1/0')})`);
check((await err('2+'))==='Check the expression', `2+ -> 'Check the expression' (${await err('2+')})`);
check((await err('(3'))==='Check the expression', `(3 -> 'Check the expression' (${await err('(3')})`);
check((await err('2)'))==='Check the expression', `2) -> 'Check the expression' (${await err('2)')})`);
check((await err('sqrt(-1)'))==='Square root of a negative number', `sqrt(-1) -> 'Square root of a negative number' (${await err('sqrt(-1)')})`);
check((await err('log(0)'))==='Log needs a positive number', `log(0) -> 'Log needs a positive number' (${await err('log(0)')})`);
check((await err('ln(-5)'))==='Log needs a positive number', `ln(-5) -> 'Log needs a positive number' (${await err('ln(-5)')})`);
check((await err('asin(2)'))==='Value out of range', `asin(2) -> 'Value out of range' (${await err('asin(2)')})`);
check((await err('sin'))==='Check the expression', `'sin' alone -> 'Check the expression' (${await err('sin')})`);
check((await err(''))==='Empty expression', `empty string -> 'Empty expression' (${await err('')})`);
check((await err('   '))==='Empty expression', 'whitespace only -> Empty expression');
check((await err('3 4'))==='Check the expression', `'3 4' -> 'Check the expression' (${await err('3 4')})`);
check((await err('2$3'))==='Check the expression', 'an unknown character -> Check the expression');
// batch 736 engine fixes: DEG trig snaps tiny values to 0, and tan has a domain error
check((await text('cos(90)'))==='0', `cos(90) in DEG is exactly 0 (${await text('cos(90)')})`);
check((await text('sin(180)'))==='0', `sin(180) in DEG is exactly 0 (${await text('sin(180)')})`);
check((await text('cos(270)'))==='0', `cos(270) in DEG is exactly 0 (${await text('cos(270)')})`);
check((await text('sin(30)'))==='0.5', 'the snapping does not disturb sin(30)');
check((await err('tan(90)'))==='Value out of range', `tan(90) in DEG -> 'Value out of range' (${await err('tan(90)')})`);
check((await err('tan(270)'))==='Value out of range', `tan(270) in DEG -> 'Value out of range' (${await err('tan(270)')})`);
check((await err('tan(-90)'))==='Value out of range', `tan(-90) in DEG -> 'Value out of range' (${await err('tan(-90)')})`);
check((await err('tan(pi/2)','RAD'))==='Value out of range', `tan(pi/2) in RAD -> 'Value out of range' (${await err('tan(pi/2)','RAD')})`);
check((await text('tan(45)'))==='1', 'tan(45) in DEG is still 1');
// no dynamic code, no network
const src=fs.readFileSync(path.join(ROOT,PAGE),'utf8');
check(!/\beval\s*\(/.test(src), 'the source contains no eval(');
check(!/new\s+Function\s*\(/.test(src), 'the source contains no new Function(');
check(await p.evaluate(()=>window.__net===0), 'no network call was made');
console.log(`\n${TAG} TOTAL ${pass+fail}  PASS ${pass}  FAIL ${fail}`);
await b.close(); srv.close();
process.exit(fail?1:0);
