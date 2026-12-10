import fs from 'fs';
import vm from 'vm';
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const re = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
let m, i = 0, bad = 0;
while ((m = re.exec(html))) {
  const attrs = m[1] || '';
  const code = m[2] || '';
  i++;
  if (/type\s*=\s*["'](module|application\/json)["']/i.test(attrs)) { console.log(`#${i} skip (${attrs.trim()})`); continue; }
  if (/\bsrc\s*=/.test(attrs)) { console.log(`#${i} skip (src)`); continue; }
  if (!code.trim()) { console.log(`#${i} empty`); continue; }
  try {
    new vm.Script(code, { filename: `block${i}.js` });
    console.log(`#${i} OK  ${code.length} chars`);
  } catch (e) {
    bad++;
    console.log(`#${i} SYNTAX ERROR: ${e.message}`);
  }
}
console.log(bad ? `FAIL blocks=${i} bad=${bad}` : `PASS blocks=${i}`);
process.exit(bad ? 1 : 0);
