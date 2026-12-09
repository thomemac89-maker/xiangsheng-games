import fs from 'fs';
import vm from 'vm';
const file = process.argv[2] || 'index.html';
const h = fs.readFileSync(file, 'utf8');
// 用索引逐个找 <script ...> ... </script>，比正则更稳（避免 JS 内 </script> 字符串误判——本项目无此类）
let pos = 0, i = 0, bad = 0;
while (true) {
  const s = h.indexOf('<script', pos);
  if (s < 0) break;
  const gt = h.indexOf('>', s);
  if (gt < 0) break;
  const attrs = h.slice(s, gt);
  const close = h.indexOf('</script>', gt);
  if (close < 0) break;
  const code = h.slice(gt + 1, close);
  pos = close + 9;
  if (/\bsrc\s*=/.test(attrs)) continue;         // 外链跳过
  if (code.trim().startsWith('/* XS_BAKED_DATA')) continue; // 纯数据块跳过
  i++;
  try { new vm.Script(code, { filename: `${file}#block${i}` }); }
  catch (e) { bad++; console.log(`BLOCK ${i} SYNTAX ERR: ${e.message}`); }
}
console.log(`checked ${i} inline blocks, errors=${bad}`);
process.exit(bad ? 1 : 0);
