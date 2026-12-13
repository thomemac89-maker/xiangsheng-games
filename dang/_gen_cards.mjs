/* 生成 dang/cards.js 与 dang/photos.js
   照片源（按优先级合并）：
     1) shots/ov_baked.js 的 BAKED_OVR kind=photos —— 云端真图（约 469 张，平均 12KB）
     2) shots/photos.js 的 IMG —— 内置图（86 张，体积大，仅作补充）
   撕裂规则：
     单卡（人物/作品）→ 上下撕：b=上半（图/名帖） / a=下半（资料）
     搭档卡          → 左右撕：a=左半（甲）     / b=右半（乙）
*/
import fs from 'fs';
import vm from 'vm';

const SHOTS = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/';
const OUT = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/dang/';

/* ---------- 源数据 ---------- */
const ctx = { IMG: {}, console };
vm.createContext(ctx);
let src = fs.readFileSync(SHOTS + 'data.js', 'utf8');
src += '\n;globalThis.__A=ACTORS;globalThis.__W=WORKS;globalThis.__P=PAIRS;';
vm.runInContext(src, ctx);
const A = ctx.__A, W = ctx.__W, P = ctx.__P;

const pc = {};
vm.createContext(pc);
vm.runInContext(fs.readFileSync(SHOTS + 'photos.js', 'utf8') + ';globalThis.__I=IMG;', pc);
const IMG = pc.__I || {};

/* ---------- 云端真图（离线基线） ---------- */
const bakedSrc = fs.readFileSync(SHOTS + 'ov_baked.js', 'utf8');
const baked = JSON.parse(bakedSrc.match(/const BAKED_OVR=(\[.*?\]);/s)[1]);

const CLOUD = {};                 // 卡键 -> 照片数组
const CLOUD_NAME = {};            // 人名 -> 单张（从 actor: 键反推）
for (const o of baked) {
  if (o.kind !== 'photos' || o.enabled === false) continue;
  const alb = (o.row && o.row.album) || [];
  const ok = String(o.okey || '');
  if (!ok || !alb.length) continue;
  CLOUD[ok] = alb;
}
/* 卡池装配时用的取图函数：先云端、后内置 */
const cloudFirst = (keys) => {
  for (const k of keys) { if (CLOUD[k] && CLOUD[k][0]) return CLOUD[k][0]; }
  for (const k of keys) { if (IMG[k + '.jpg']) return IMG[k + '.jpg']; if (IMG[k + '.png']) return IMG[k + '.png']; }
  return null;
};

const TIER = { UR: 'UR', X: 'UR', ZR: 'UR', SSR: 'SSR', SH: 'SSR', SR: 'SR', ki: 'SR', R: 'R', H: 'R', N: 'N' };
const ORDER = { UR: 1, SSR: 2, SR: 3, R: 4, N: 5 };

const PHOTOS = {};                 // 最终照片池：键 -> dataURI
const put = (key, uri) => { if (key && uri && !PHOTOS[key]) PHOTOS[key] = uri; };

const cards = [];
let np = 0, na = 0, nw = 0;
const actorIdx = {};
A.forEach((a) => { if (!actorIdx[a[0]]) actorIdx[a[0]] = a; });

/* 1) 搭档：左右撕 */
P.forEach((p) => {
  const [n1, n2, desc] = p;
  const A1 = actorIdx[n1], A2 = actorIdx[n2];
  if (!A1 || !A2) return;
  const t1 = TIER[A1[2]] || 'N', t2 = TIER[A2[2]] || 'N';
  const tier = ORDER[t1] <= ORDER[t2] ? t1 : t2;
  np++;
  const duoKey = n1 + '·' + n2;
  const pa = cloudFirst(['actor:' + n1, n1]);
  const pb = cloudFirst(['actor:' + n2, n2]);
  const pu = cloudFirst(['duo:' + duoKey, duoKey]);
  put(n1, pa); put(n2, pb); put(duoKey, pu);
  cards.push({
    i: 'p' + String(np).padStart(3, '0'), g: 'pair', t: tier, s: 'lr',
    a: { n: n1, m: A1[1] + (A1[3] ? ' · ' + A1[3] : ''), g: A1[4] || '', p: pa ? n1 : null },
    b: { n: n2, m: A2[1] + (A2[3] ? ' · ' + A2[3] : ''), g: A2[4] || '', p: pb ? n2 : null },
    d: desc || '',
    u: pu ? duoKey : null
  });
});

/* 2) 人物：上下撕，a=下半（资料） b=上半（照片/名帖） */
const seen = new Set();
A.forEach((a) => {
  const [n, era, rare, reg, tag, bio] = a;
  if (seen.has(n)) return;
  seen.add(n);
  na++;
  const meta = (era || '') + (reg ? ' · ' + reg : '');
  const pb = cloudFirst(['actor:' + n, n]);
  put(n, pb);
  cards.push({
    i: 'a' + String(na).padStart(3, '0'), g: 'actor', t: TIER[rare] || 'N', s: 'tb',
    a: { n, m: meta, g: tag || '', d: bio || '' },
    b: { n, m: meta, p: pb ? n : null }
  });
});

/* 3) 作品：上下撕，a=下半（名目·类别·表演者·释义） b=上半（名帖/剧照） */
W.forEach((w, wi) => {
  const [n, cat, who, desc] = w;
  nw++;
  const pb = cloudFirst(['work-' + wi, n]);
  put('w' + String(nw).padStart(3, '0'), pb);
  cards.push({
    i: 'w' + String(nw).padStart(3, '0'), g: 'work', t: (who && who !== '多人') ? 'SR' : 'R', s: 'tb',
    a: { n, m: cat || '', g: who || '多人', d: desc || '' },
    b: { n, m: cat || '', p: pb ? 'w' + String(nw).padStart(3, '0') : null }
  });
});

/* ---------- 统计 ---------- */
const stat = {}, gstat = {};
cards.forEach((c) => { stat[c.t] = (stat[c.t] || 0) + 1; gstat[c.g] = (gstat[c.g] || 0) + 1; });
console.log('总卡数', cards.length, '| 分组', JSON.stringify(gstat), '| 稀有度', JSON.stringify(stat));
const withImg = cards.filter((c) => c.a.p || c.b.p || c.u).length;
console.log('有照片的卡', withImg, '/', cards.length, '| 照片池', Object.keys(PHOTOS).length, '张');

/* ---------- cards.js ---------- */
const head = '/* 搭档江湖 · 全量卡池\n'
  + '   人物 ' + na + ' · 作品 ' + nw + ' · 搭档 ' + np + '，共 ' + cards.length + ' 张\n'
  + '   s=tb 上下撕（b 上半 / a 下半）；s=lr 左右撕（a 左 / b 右）。勿手改。 */\n';
fs.writeFileSync(OUT + 'cards.js', head + 'const CARDS=' + JSON.stringify(cards) + ';\n', 'utf8');
console.log('cards.js', Math.round(fs.statSync(OUT + 'cards.js').size / 1024) + 'KB');

/* ---------- photos.js ---------- */
fs.writeFileSync(OUT + 'photos.js',
  '/* 搭档江湖 · 真实卡面照片（离线基线 + 内置图，取自旧站） */\nconst PHOTOS=' + JSON.stringify(PHOTOS) + ';\n', 'utf8');
console.log('photos.js', Object.keys(PHOTOS).length, '张', Math.round(fs.statSync(OUT + 'photos.js').size / 1024) + 'KB');

console.log('样例·搭档', JSON.stringify(cards.find((c) => c.g === 'pair')));
console.log('样例·人物', JSON.stringify(cards.find((c) => c.g === 'actor')));
console.log('样例·作品', JSON.stringify(cards.find((c) => c.g === 'work')));
