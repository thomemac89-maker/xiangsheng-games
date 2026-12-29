import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const [,, relDir, host, sharecode, ...assets] = process.argv;
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const local = path.resolve(relDir, 'index.html');
const lb = fs.readFileSync(local);
let ok = true;
const url = `https://${host}/?sharecode=${sharecode}`;
const r = await fetch(url);
const b = Buffer.from(await r.arrayBuffer());
const same = sha(b) === sha(lb);
console.log(`index ${r.status} live=${b.length}B local=${lb.length}B sha=${sha(b).slice(0,12)} match=${same}`);
if (!same) ok = false;
for (const a of assets) {
  const u = `https://${host}/${a}${a.includes('?') ? '&' : '?'}sharecode=${sharecode}`;
  const rr = await fetch(u);
  const bb = Buffer.from(await rr.arrayBuffer());
  let tag = '';
  const lp = path.resolve(relDir, a.split('?')[0]);
  if (fs.existsSync(lp)) {
    const sameL = sha(bb) === sha(fs.readFileSync(lp));
    tag = ` localMatch=${sameL}`;
    if (!sameL) ok = false;
  }
  const ct = rr.headers.get('content-type');
  console.log(`  ${rr.status} ${bb.length}B ${ct} ${a}${tag}`);
  if (rr.status !== 200) ok = false;
}
console.log(ok ? 'LIVE_VERIFY_OK' : 'LIVE_VERIFY_FAIL');
