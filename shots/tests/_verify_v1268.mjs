import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:4220/index.html';
const TAG = process.argv[3] || 'dev';
const SHOT = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/ad_video/frames';

const out = [];
const ok = (n, c, extra = '') => { out.push(`${c ? 'PASS' : 'FAIL'}  ${n}${extra ? '  ' + extra : ''}`); return c; };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => { const s = String(e); if (!/localStorage|ResizeObserver/.test(s)) errs.push(s.slice(0, 200)); });
p.on('dialog', async d => { await d.accept(); });
/* 公告/免责遮罩会拦截点击：全程轮询压掉，只压这两个，不动业务弹窗 */
await p.addInitScript(() => {
  setInterval(() => {
    const a = document.getElementById('annMask'); if (a && a.style.display !== 'none') a.style.display = 'none';
    const m = document.getElementById('mask');
    if (m && !m.classList.contains('hidden')) m.classList.add('hidden');
  }, 250);
});

await p.goto(BASE, { waitUntil: 'load', timeout: 120000 });
await p.waitForTimeout(6000);
await p.evaluate(() => {
  try { dismissDisclaimer() } catch (e) {}
  try { closeAnn && closeAnn() } catch (e) {}
  document.querySelectorAll('.sheet.on').forEach(x => x.classList.remove('on'));
  const m = document.getElementById('mask'); if (m) m.classList.add('hidden');
  const a = document.getElementById('annMask'); if (a) a.style.display = 'none';
});
await p.waitForTimeout(400);

/* ---------- A. 图鉴排序 ---------- */
const chip0 = await p.textContent('#sortChip');
await p.click('#codexBtn');
await p.waitForTimeout(1200);
const rareSecs = await p.$$eval('.secRare .rb', els => els.map(e => e.textContent));
ok('图鉴默认按稀有度分组', rareSecs.length >= 3, `分组数=${rareSecs.length} chip=${chip0.trim()}`);

await p.click('#sortChip');   // → 拼音
await p.waitForTimeout(800);
const chipPy = (await p.textContent('#sortChip')).trim();

await p.click('#sortChip');   // → 辈分
await p.waitForTimeout(1200);
const chipGen = (await p.textContent('#sortChip')).trim();
ok('chip 三态循环', chip0.trim() === '按稀有度' && chipPy === '按拼音' && chipGen === '按辈分', `${chip0.trim()} → ${chipPy} → ${chipGen}`);

/* 新 profile 没有存档 → 全是未拥有。注入几张已知辈分的卡再重绘 */
const inj = await p.evaluate(() => {
  try {
    save.got = save.got || {};
    ['actor:朱绍文', 'actor:张三禄', 'actor:马三立', 'actor:侯宝林', 'actor:刘宝瑞', 'actor:马季', 'actor:姜昆', 'actor:郭德纲']
      .forEach(k => { save.got[k] = 1 });
    curSortMode = 'gen';
    /* 再补一张「海清（无师承）」的演员卡，确保海清分组能出现 */
    const idx = genIndex();
    let hq = null;
    for (const k of Object.keys(idx.hq)) { if (ALL.some(c => c.key === k && c.type === 'actor')) { hq = k; break } }
    if (hq) save.got[hq] = 1;
    buildGrid();
    return { n: Object.keys(save.got).length, hq: hq, hqN: Object.keys(idx.hq).length };
  } catch (e) { return 'ERR:' + String(e).slice(0, 80) }
});
await p.waitForTimeout(1500);
ok('可直接注入已拥有卡', inj && typeof inj.n === 'number', JSON.stringify(inj));
if (inj && inj.hqN === 0) console.log('WARN 师承谱里没有海清记录，海清分组无法验证');
const genSecs = await p.$$eval('.secGen', els => els.map(e => ({ t: e.querySelector('b').textContent, n: e.querySelector('span').textContent })));
ok('辈分模式出现分组', genSecs.length > 0, JSON.stringify(genSecs.map(x => x.t)));
const genNames = genSecs.map(x => x.t);
ok('第 1 代存在', genNames.includes('第 1 代'));
ok('未打通分组存在', genNames.includes('未打通 · 谱系未接祖师'));
ok('海清分组存在', genNames.includes('海清 · 无师承'));
ok('未拥有分组最后', genNames[genNames.length - 1] === '未拥有');
const gens = genNames.filter(t => /^第 \d+ 代$/.test(t)).map(t => +t.match(/\d+/)[0]);
ok('代数严格递增', gens.every((v, i) => i === 0 || v > gens[i - 1]), `代数=${gens.join(',')}`);

const firstSec = await p.$$eval('.secGen', els => {
  const e = els[0]; let node = e, names = [];
  while ((node = node.nextElementSibling) && !node.classList.contains('secGen')) {
    if (node.classList.contains('grGrid')) break;
    names.push(...[...node.querySelectorAll('.nm')].map(x => x.textContent.trim()));
  }
  return names.slice(0, 12);
});
ok('第 1 代包含祖师朱绍文', firstSec.some(n => n.includes('朱绍文')), firstSec.join('、'));
await p.screenshot({ path: `${SHOT}/v1268_codex_gen_${TAG}.png` });

const cellCount = await p.$$eval('#grid .cell', e => e.length);
ok('辈分模式仍正常渲染卡格', cellCount > 20, `格子=${cellCount}`);

/* ---------- B. 审查站批量评级 ---------- */
await p.evaluate(() => { location.hash = '#admin'; });
await p.reload({ waitUntil: 'load', timeout: 120000 });
await p.waitForTimeout(6000);
await p.evaluate(() => {
  try { dismissDisclaimer() } catch (e) {}
  const a = document.getElementById('annMask'); if (a) a.style.display = 'none';
});
/* 审查站未登录时把主壳 #aMain 藏起来只留登录门。本地验证 UI 行为需要把壳放出来，
   这里只改本地 DOM，不给任何云端写权限（RPC 后面会桩掉）。 */
const shell = await p.evaluate(() => {
  const m = document.getElementById('aMain');
  if (!m) return 'no-aMain';
  m.classList.remove('ahidden');
  m.style.display = 'block';
  return 'ok';
});
await p.waitForTimeout(300);

const tabOk = await p.$('.aTab[data-p="grade"]');
ok('审查站出现「评级批量」tab', !!tabOk);
await p.click('.aTab[data-p="grade"]');
await p.waitForTimeout(1500);

const grItems = await p.$$eval('#grList .grItem', els => els.map(e => ({
  nm: e.querySelector('b') ? e.querySelector('b').textContent : '',
  rt: e.querySelector('.rt2') ? e.querySelector('.rt2').textContent : '',
  no: e.classList.contains('no'),
  img: !!e.querySelector('img')
})));
ok('批量列表有卡', grItems.length > 50, `条数=${grItems.length}`);
ok('格子只有名字+等级（无图片）', grItems.length > 0 && grItems.every(x => x.nm && x.rt && !x.img));
const grSecs = await p.$$eval('#grList .grSec b', els => els.map(e => e.textContent));
ok('按等级分组', grSecs.length >= 3, grSecs.join(','));
ok('特殊档标记不参与', grItems.some(x => x.no) && grItems.some(x => !x.no));
await p.screenshot({ path: `${SHOT}/v1268_admin_grade_${TAG}.png` });

/* 选 3 张可编辑卡 + 桩掉云端，验证「升一级」计划与 RPC 参数 */
const picked = await p.evaluate(() => {
  const items = [...document.querySelectorAll('#grList .grItem')].filter(e => !e.classList.contains('no')).slice(0, 3);
  items.forEach(e => e.click());
  return items.map(e => ({ nm: e.querySelector('b').textContent, rt: e.querySelector('.rt2').textContent }));
});
const selTxt = await p.textContent('#grCount');

await p.evaluate(() => {
  window.__GR_CALLS = [];
  cloud.database.rpc = async (name, args) => {
    window.__GR_CALLS.push({ name, kind: args.p_kind, okey: args.p_okey, row: args.p_row, note: args.p_note });
    return { data: 1, error: null };
  };
});
await p.click('#grDown');       /* 首组是 UR（最高档），降一级 → SSR */
await p.waitForTimeout(2500);
const got = await p.evaluate(() => window.__GR_CALLS || []);
const LADDER = ['N', 'R', 'SR', 'SSR', 'UR'];
const want = LADDER[LADDER.indexOf(picked[0].rt) - 1];
ok('多选计数正确', /3/.test(selTxt), selTxt.trim());
ok('降一级发出 3 次云端写', got.length === 3, JSON.stringify(got.map(g => `${g.okey}→${g.row && g.row.rare}`)));
ok('降级目标档正确', got.length > 0 && got.every(g => g.row && g.row.rare === want), `${picked[0].rt} → ${want}`);
ok('只改稀有度不动其他字段', got.length > 0 && got.every(g => Object.keys(g.row).length === 1 && g.row.rare));
ok('走的是 xs_ov_set 通道', got.length > 0 && got.every(g => g.name === 'xs_ov_set'));
const after = await p.textContent('#grCount');
ok('提交后清空选择', /0/.test(after), after.trim());

ok('无 JS 报错', errs.length === 0, errs.slice(0, 2).join(' | '));
await b.close();
console.log(out.join('\n'));
const bad = out.filter(l => l.startsWith('FAIL')).length;
console.log(bad ? `\nFAILED ${bad}/${out.length}` : `\nALL PASS ${out.length}/${out.length}`);
process.exit(bad ? 1 : 0);
