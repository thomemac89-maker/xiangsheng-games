/**
 * Safari / iOS 15.6 语法与 API 体检
 * 用法: node _sdk_safari156_check.mjs <file.js> [...]
 *
 * 判定口径（WebKit 实际支持时间）：
 *   语法 —— 15.6 只到 ES2021 + class fields/static fields(Safari 14.1)。
 *           不支持：class static block(16.4)、正则 lookbehind(16.4)、v flag(16.4)。
 *   API  —— 不支持 16.0+ 的东西：toSorted/toReversed/toSpliced/with、AbortSignal.timeout；
 *           16.4+ 的：Array.fromAsync、Promise.withResolvers、Object/Map.groupBy、
 *           String.isWellFormed、URL.canParse、RegExp.escape。
 *           （structuredClone / Array.at / findLast / Object.hasOwn 是 15.4，可用，不算问题）
 */
import fs from 'fs';
import {createRequire} from 'module';
const require = createRequire('C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/tools_obf/');
const acorn = require('acorn');

const BAD_API = [
  'Array.fromAsync', 'Promise.withResolvers', 'Object.groupBy', 'Map.groupBy',
  '.isWellFormed(', '.toWellFormed(',
  'URL.canParse', 'RegExp.escape', 'AbortSignal.timeout',
  '.toSorted(', '.toReversed(', '.toSpliced(', '.with(',
];

let bad = 0;
for (const file of process.argv.slice(2)) {
  const src = fs.readFileSync(file, 'utf8');
  const out = [];
  let ast;
  try {
    ast = acorn.parse(src, {ecmaVersion: 2022, sourceType: 'script'});
    out.push(['parse ES2022', 'ok']);
  } catch (e) {
    out.push(['parse ES2022', 'FAIL ' + e.message]);
    bad++;
  }
  if (ast) {
    let blocks = 0, lookbehind = 0, vflag = 0, fields = 0, priv = 0;
    (function walk(n){
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) return n.forEach(walk);
      if (n.type === 'StaticBlock') blocks++;
      if (n.type === 'PropertyDefinition') fields++;
      if (n.type === 'PrivateIdentifier') priv++;
      if (n.type === 'Literal' && n.regex) {
        if (n.regex.flags.includes('v')) vflag++;
        if (/\(\?<[=!]/.test(n.regex.pattern)) lookbehind++;
      }
      for (const k of Object.keys(n)) { if (k === 'type') continue; walk(n[k]); }
    })(ast);
    out.push(['class static block', blocks ? blocks + ' 处 ✗ 需降级' : '0 处 ok']);
    if (blocks) bad++;
    out.push(['正则 lookbehind', lookbehind ? lookbehind + ' 处 ✗' : '0 处 ok']);
    if (lookbehind) bad++;
    out.push(['正则 v flag', vflag ? vflag + ' 处 ✗' : '0 处 ok']);
    if (vflag) bad++;
    out.push(['class fields', fields + ' 处（Safari 14.1+ 支持，15.6 可用）']);
    out.push(['private #字段', priv + ' 处（Safari 14.1+ 支持）']);
    try {
      acorn.parse(src, {ecmaVersion: 2021, sourceType: 'script'});
      out.push(['parse ES2021', 'ok（更严）']);
    } catch (e) {
      const ctx = src.slice(Math.max(0, e.pos - 40), e.pos + 40);
      out.push(['parse ES2021', '停在 ' + e.message + ' :: …' + ctx.replace(/\n/g, ' ') + '…']);
    }
  }
  const hits = BAD_API.filter(k => src.includes(k));
  out.push(['16.0+ API', hits.length ? hits.join(', ') + ' ✗' : '无 ok']);
  if (hits.length) bad++;

  console.log('\n== ' + file + ' ==');
  for (const [k, v] of out) console.log('  ' + k.padEnd(18, ' ') + v);
}
console.log(bad ? '\n✗ 有 ' + bad + ' 项不通过' : '\n✓ Safari 15.6 体检通过');
process.exit(bad ? 1 : 0);
