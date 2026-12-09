/** 从构建产物里抠出内联的 SDK 块，单独体检；同时全文件扫 static block / 版本号 */
import fs from 'fs';
const file = process.argv[2];
const src = fs.readFileSync(file, 'utf8');
const blocks = [...src.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const sdk = blocks.filter(b => b.trimStart().startsWith('var WorkBuddyCloud='));
console.log('script 块数:', blocks.length, ' 命中 SDK 块:', sdk.length);
if (sdk.length !== 1) { console.log('✗ 没有唯一的内联 SDK 块'); process.exit(1); }
fs.writeFileSync(process.argv[3] || '_inline_sdk.js', sdk[0]);
console.log('SDK 块字节:', sdk[0].length);
console.log('全文件 static 块:', (src.match(/\bstatic\s*\{/g) || []).length);
console.log('版本号:', (src.match(/2026120\w[a-z]/g) || []).slice(0, 3).join(','));
console.log('SDK 里 static 块:', (sdk[0].match(/\bstatic\s*\{/g) || []).length);
