import fs from 'node:fs';
import path from 'node:path';
const [src, dest] = process.argv.slice(2);
if (!src || !dest) throw new Error('usage: src dest');
if (!fs.existsSync(path.join(src, 'index.html'))) throw new Error('src has no index.html: ' + src);
for (const name of fs.readdirSync(dest)) fs.rmSync(path.join(dest, name), { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true });
const count = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? count(path.join(d, e.name)) : 1), 0);
console.log('synced', dest, 'files', count(dest));
