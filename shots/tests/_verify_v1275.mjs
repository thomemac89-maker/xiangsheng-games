/* v12.75 术语用字统一：全站「海清」→「海青」
   走真实渲染路径：伪造已拥有卡 → 打开图鉴 → 读 DOM 分组标题；真海青卡 → 读师承栏 DOM。 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:4221';
/* 线上站点直接访问 /index.html 会 403，只能从根路径进；本地 http server 反之 */
const ROOT_URL = BASE + '/?sharecode=DGZL52ZCWR';
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => {
  try { localStorage.setItem('ann_v12490', '1') } catch (e) { }
  setInterval(() => { const a = document.getElementById('annMask'); if (a) a.style.display = 'none' }, 250);
});

/* ---------- 一、主站 ---------- */
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.goto(ROOT_URL, { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);

/* 1) 术语常量（全局） */
const r1 = await p.evaluate(() => ({
  relLabel: (typeof LIN_LABEL !== 'undefined') ? LIN_LABEL.haiqing : null,
  ovSrcHasNew: typeof ovEdit === 'function' ? String(ovEdit).includes('海青') : null,
  ovSrcHasOld: typeof ovEdit === 'function' ? String(ovEdit).includes('海清') : null,
  wholeSrcOld: document.documentElement.innerHTML.includes('海清'),
  homeTextOld: document.body.innerText.includes('海清')
}));
ok('LIN_LABEL.haiqing → 海青', r1.relLabel === '海青', r1.relLabel);
ok('审核端编辑器文案用「海青」', r1.ovSrcHasNew === true, r1.ovSrcHasNew);
ok('审核端编辑器无「海清」', r1.ovSrcHasOld === false, r1.ovSrcHasOld);
ok('页面源码无「海清」', r1.wholeSrcOld === false);
ok('首页可见文本无「海清」', r1.homeTextOld === false);

/* 2) 图鉴按辈分：伪造已拥有（内存，不写档）→ 真实打开图鉴 → 读 DOM 分组标题 */
const r2 = await p.evaluate(() => {
  const hqKeySet = new Set(Object.keys(genIndex().hq));
  const pick = ALL.filter(c => c.type === 'actor' && hqKeySet.has(linBaseKey(c)));
  pick.slice(0, 40).forEach(c => { save.got[c.key] = 1 });
  /* 再放几张"第 N 代"的，确保不是只剩一个桶 */
  ALL.filter(c => c.type === 'actor').slice(0, 60).forEach(c => { save.got[c.key] = 1 });
  curSortMode = 'gen';
  buildGrid();
  document.getElementById('codexSheet').classList.add('on');
  const heads = [...document.querySelectorAll('#grid .secGen b')].map(x => x.textContent.trim());
  const tails = [...document.querySelectorAll('#grid .secGen')].map(x => x.textContent.replace(/\s+/g, ' ').trim());
  return { heads, tails, got: Object.keys(save.got).length };
});
ok('图鉴辈分分组出现「海青 · 无师承」', r2.heads.includes('海青 · 无师承'), r2.heads);
ok('图鉴辈分分组无「海清」', !r2.heads.some(x => x.includes('海清')) && !r2.tails.some(x => x.includes('海清')), r2.heads);

/* 3) 真海青卡（hq 且无代）的师承栏：文案 + 按钮 */
const r3 = await p.evaluate(() => {
  const idx = genIndex();
  /* 取样要求：只有海青边、没有任何真实师承边（排除"既海青又清门"这类矛盾数据） */
  const realRel = ['shicheng', 'tiaomen', 'qingmen'];
  const hasReal = k => (LIN_EDGES || []).some(e => e.child_key === k && realRel.includes(e.rel) && e.status !== 'rejected');
  const k = Object.keys(idx.hq).find(x => idx.hq[x] && idx.depth[x] == null && !hasReal(x));
  if (!k) return { none: true };
  const card = ALL.find(c => linBaseKey(c) === k);
  if (!card) return { noCard: k };
  const el = buildLinSlot(card);
  return {
    key: k, name: card.name,
    val: (el.querySelector('.linVal') || {}).textContent || '',
    chips: [...el.querySelectorAll('.linChip')].map(x => x.textContent.trim()),
    sub: (el.querySelector('.linSub') || {}).textContent || ''
  };
});
ok('找到真实海青卡', !r3.none && !r3.noCard, r3.key || r3);
ok('该卡师承栏写「海青」', /海青/.test(r3.val || '') && /无师承/.test(r3.val || ''), r3.val);
ok('该卡师承栏无「海清」', !/海清/.test((r3.val || '') + (r3.sub || '')), (r3.val || '').slice(0, 40));

/* 3b) 尚未标海青的卡：按钮文案应为「标为海青」 */
const r3b = await p.evaluate(() => {
  const idx = genIndex();
  const card = ALL.find(c => c.type === 'actor' && !idx.hq[linBaseKey(c)] && !EXCL_KEYS.includes(c.key)
    && !(LIN_EDGES || []).some(e => e.child_key === linBaseKey(c) && e.status !== 'rejected'));
  if (!card) return { none: true };
  const el = buildLinSlot(card);
  return { name: card.name, chips: [...el.querySelectorAll('.linChip')].map(x => x.textContent.trim()) };
});
ok('未标海青的卡显示「标为海青」', (r3b.chips || []).includes('标为海青'), { name: r3b.name, chips: r3b.chips });
ok('按钮无旧字「标为海清」', !(r3b.chips || []).includes('标为海清'), r3b.chips);

/* 4) 图鉴内可见文本整体检查 */
const r4 = await p.evaluate(() => {
  curSortMode = 'gen'; buildGrid();
  const t = document.getElementById('codexSheet').innerText;
  return { hasOld: t.includes('海清'), hasNew: t.includes('海青'), snip: (t.match(/.{0,10}海清.{0,10}/g) || []).slice(0, 3) };
});
ok('图鉴界面无「海清」', r4.hasOld === false, r4.snip);
ok('图鉴界面含「海青」', r4.hasNew === true);

ok('主站无脚本报错', errs.length === 0, errs.slice(0, 2));
await p.close();

/* ---------- 二、谱系页 ---------- */
const p2 = await ctx.newPage();
const errs2 = [];
p2.on('pageerror', e => errs2.push(String(e).slice(0, 200)));
await p2.goto(BASE + '/lineage.html?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 180000 });
await p2.waitForTimeout(9000);

const r5 = await p2.evaluate(() => ({
  relName: (typeof REL !== 'undefined' && REL.haiqing) ? REL.haiqing.name : null,
  desc: (typeof REL !== 'undefined' && REL.haiqing) ? REL.haiqing.desc : null,
  tabs: [...document.querySelectorAll('button[data-v]')].map(x => x.textContent.trim()),
  textOld: document.body.innerText.includes('海清'),
  textNew: document.body.innerText.includes('海青'),
  oldSnip: (document.body.innerText.match(/.{0,12}海清.{0,12}/g) || []).slice(0, 5)
}));
ok('谱系页 REL.haiqing.name → 海青', r5.relName === '海青', r5.relName);
ok('谱系页 REL 描述用「海青」', /海青/.test(r5.desc || '') && !/海清/.test(r5.desc || ''), r5.desc);
ok('谱系页视图按钮为「海青」且无「海清」', r5.tabs.includes('海青') && !r5.tabs.includes('海清'), r5.tabs);
ok('谱系页可见文本无「海清」', r5.textOld === false, r5.oldSnip);
ok('谱系页可见文本含「海青」', r5.textNew === true);

/* 进海青页再查一遍 */
await p2.evaluate(() => { try { setView('hq') } catch (e) { } });
await p2.waitForTimeout(1800);
const r6 = await p2.evaluate(() => {
  const t = document.body.innerText;
  return { hasOld: t.includes('海清'), hasNew: t.includes('海青'), intro: (t.match(/.{0,20}海青.{0,30}/g) || []).slice(0, 2) };
});
ok('海青页无「海清」', r6.hasOld === false);
ok('海青页有「海青」说明文字', r6.hasNew === true, r6.intro);
ok('谱系页无脚本报错', errs2.length === 0, errs2.slice(0, 2));

await b.close();
console.log('\n失败 ' + fail);
process.exit(fail ? 1 : 0);
