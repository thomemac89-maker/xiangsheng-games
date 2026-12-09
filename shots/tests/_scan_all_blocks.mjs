/** 扫构建产物里每个内联脚本块，找 15.6 不支持的语法/API */
import fs from 'fs';
import {createRequire} from 'module';
const require = createRequire('C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/tools_obf/');
const acorn = require('acorn');
const BAD = ['.toSorted(', '.toReversed(', '.toSpliced(', '.with(', 'Array.fromAsync', 'Promise.withResolvers',
  'Object.groupBy', 'Map.groupBy', '.isWellFormed(', '.toWellFormed(', 'URL.canParse', 'RegExp.escape', 'AbortSignal.timeout'];
const src = fs.readFileSync(process.argv[2], 'utf8');
const blocks = [...src.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
let bad = 0;
blocks.forEach((b, i) => {
  if (!b.trim()) return;
  const probs = [];
  try { acorn.parse(b, {ecmaVersion: 2022}); } catch (e) { probs.push('ES2022 解析失败 ' + e.message); }
  if (/\bstatic\s*\{/.test(b)) probs.push('static block');
  const lb = [...b.matchAll(/\(\?<[=!]/g)].length; if (lb) probs.push('lookbehind x' + lb);
  const vf = [...b.matchAll(/\/[^\/\n]*\/[gimsuy]*v[gimsuy]*[;,)\s]/g)].length; if (vf) probs.push('v flag?');
  const hits = BAD.filter(k => b.includes(k)); if (hits.length) probs.push('API ' + hits.join(','));
  const tag = b.trimStart().slice(0, 40).replace(/\s+/g, ' ');
  if (probs.length) { bad++; console.log(`#${i} (${b.length}B) ${tag}  ->  ${probs.join(' | ')}`); }
});
console.log(bad ? `\n✗ ${bad} 个脚本块有问题` : `\n✓ ${blocks.length} 个脚本块全部通过 15.6 体检`);
