/**
 * wbc-sdk.js 语法降级：ES2022 class static block -> 类所在的 var 语句之后补一句赋值
 * 目标基线：Safari / iOS 15.6（不支持 static block，整段脚本直接 SyntaxError）
 *
 *   var T=class extends Error{static{a(this,"X")}constructor(){}};
 * => var T=class extends Error{constructor(){}};a(T,"X");
 *
 * 为什么不用 static field（static _sn=a(this,"X")）：
 *   那仍然是 ES2022 class field。Safari 14.1 起支持，15.6 能用，但会让「老引擎解析」这条
 *   门槛失效 —— 门槛一松，下次再混进别的新语法就查不出来。这里直接退到 ES2015 形态。
 *
 * 用法：node tools/xs-sdk-es2021.mjs ../wbc-sdk.js
 */
import fs from 'fs';
import {createRequire} from 'module';

const require = createRequire('C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/tools_obf/');
const acorn = require('acorn');

const file = process.argv[2] || 'wbc-sdk.js';
const src = fs.readFileSync(file, 'utf8');
const ast = acorn.parse(src, {ecmaVersion: 2022, sourceType: 'script'});

const parent = new Map();
(function walk(n, p){
  if (!n || typeof n !== 'object') return;
  if (Array.isArray(n)) return n.forEach(c => walk(c, p));
  if (typeof n.type === 'string') parent.set(n, p);
  for (const k of Object.keys(n)) {
    if (k === 'type' || k === 'start' || k === 'end') continue;
    walk(n[k], n);
  }
})(ast, null);

const BLOCK = /^static\s*\{\s*a\(this,"([A-Za-z0-9_$]+)"\)\s*;?\s*\}$/;
const edits = [];
let done = 0;

(function walk(n){
  if (!n || typeof n !== 'object') return;
  if (Array.isArray(n)) return n.forEach(walk);
  if (n.type === 'ClassBody' && n.body.some(e => e.type === 'StaticBlock')) {
    const cls = parent.get(n);
    const decl = parent.get(cls);
    if (!decl || decl.type !== 'VariableDeclarator' || decl.id.type !== 'Identifier') {
      throw new Error('无法识别的类绑定形式，需人工确认 @' + cls.start);
    }
    // 一个 var 语句可能带多个声明符（var A=class{...},B=class{...}），逗号处插语句会炸；
    // 统一把赋值挂到整个 var 语句之后。
    const vd = parent.get(decl);
    if (!vd || vd.type !== 'VariableDeclaration') {
      throw new Error('类不在 var 声明里，需人工确认 @' + cls.start);
    }
    const host = parent.get(vd);
    if (host && /^For(In|Of)?Statement$/.test(host.type)) {
      throw new Error('类定义出现在 for 头部，无法后置赋值 @' + cls.start);
    }
    for (const el of n.body.filter(e => e.type === 'StaticBlock')) {
      const m = BLOCK.exec(src.slice(el.start, el.end).trim());
      if (!m) throw new Error('静态块内容非预期：' + src.slice(el.start, el.end).slice(0, 120));
      edits.push({start: el.start, end: el.end, text: ''});
      edits.push({start: vd.end, end: vd.end, text: 'a(' + decl.id.name + ',"' + m[1] + '");'});
      done++;
    }
  }
  for (const k of Object.keys(n)) { if (k === 'type') continue; walk(n[k]); }
})(ast);

edits.sort((a, b) => b.start - a.start || b.end - a.end);
let out = src;
for (const e of edits) out = out.slice(0, e.start) + e.text + out.slice(e.end);

if (/\bstatic\s*\{/.test(out)) throw new Error('仍有 static block 残留');
acorn.parse(out, {ecmaVersion: 2022, sourceType: 'script'});
fs.writeFileSync(file, out);
console.log(`OK ${file}: ${done} 处 static block -> 类后置赋值，${src.length} -> ${out.length} 字节`);
