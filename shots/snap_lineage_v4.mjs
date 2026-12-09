/* 谱系 v4 回归：整理分层 / 云端照片 / 卡背翻转 / 基础交互 */
import { createRequire } from 'module';
const require_ = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require_('playwright-core');

const URL_ = 'http://localhost:8791/lineage.html';
let fails = 0;
const ok = (name, cond, extra = '') => {
  console.log((cond ? 'PASS' : 'FAIL') + ' | ' + name + (extra ? ' | ' + extra : ''));
  if (!cond) fails++;
};

const b = await chromium.launch({ channel: 'msedge', headless: true });
const p = await b.newPage({ viewport: { width: 1360, height: 900 } });
const errs = [];
p.on('pageerror', e => errs.push(String(e)));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });

await p.goto(URL_);
await p.evaluate(() => localStorage.setItem('lin_pass', '1'));
await p.reload();
await p.waitForTimeout(3600);

const S0 = await p.evaluate(() => ({
  nodes: document.querySelectorAll('.node').length,
  edges: EDGES.length,
  imgNodes: [...document.querySelectorAll('.node .card img')].length,
  cloud: !!cloud
}));
ok('云端连接', S0.cloud);
ok('节点数>=85', S0.nodes >= 85, 'nodes=' + S0.nodes);
ok('边数>=90', S0.edges >= 90, 'edges=' + S0.edges);
ok('带图节点(卡池真实存量)', S0.imgNodes >= 20, 'imgNodes=' + S0.imgNodes);
await p.screenshot({ path: 'lin_v4_initial.png' });

/* --- 整理：按辈分分层 --- */
await p.click('#tidyBtn');
await p.waitForTimeout(700);
const T = await p.evaluate(() => {
  const y = k => posOf(k).y, x = k => posOf(k).x;
  const deps = {};
  // 用页面内逻辑复算：直接读 POS 的 y 反推层
  const keys = visibleKeys();
  const ys = new Set(keys.map(k => Math.round(y(k))));
  return {
    zhang: y('actor:张三禄'), zhu: y('actor:朱绍文'),
    shen: y('actor:沈春和'), ayi: y('actor:阿彦涛'),
    chun: y('actor:春长隆'), madelu: y('actor:马德禄'),
    masanli: y('actor:马三立'),houbaolin: y('actor:侯宝林'),
    maji: y('actor:马季'), guodegang: y('actor:郭德纲'),
    yue: y('actor:岳云鹏'), rows: ys.size,
    zhuX: x('actor:朱绍文'), shenX: x('actor:沈春和')
  };
});
const row = v => Math.round((v - 170) / 280);
ok('张三禄第0辈', row(T.zhang) === 0, 'y=' + T.zhang);
ok('朱绍文第1辈', row(T.zhu) === 1, 'y=' + T.zhu);
ok('沈春和/阿彦涛与朱绍文同行(代拉=平辈)', row(T.shen) === row(T.ayi) && row(T.shen) === row(T.zhu), `row=${row(T.shen)},${row(T.ayi)},${row(T.zhu)}`);
ok('春长隆低一辈', row(T.chun) === row(T.zhu) + 1, 'row=' + row(T.chun));
ok('马德禄低两辈', row(T.madelu) === row(T.zhu) + 2);
ok('马三立低三辈', row(T.masanli) === row(T.zhu) + 3);
ok('侯宝林低四辈', row(T.houbaolin) === row(T.zhu) + 4, 'row=' + row(T.houbaolin));
ok('马季低五辈', row(T.maji) === row(T.zhu) + 5);
ok('郭德纲低六辈', row(T.guodegang) === row(T.zhu) + 6, 'row=' + row(T.guodegang));
ok('岳云鹏低七辈', row(T.yue) === row(T.zhu) + 7);
ok('行数>=9', T.rows >= 9, 'rows=' + T.rows);

/* --- 翻转卡 --- */
await p.evaluate(() => { openDetail('actor:郭德纲'); });
await p.waitForTimeout(400);
const F1 = await p.evaluate(() => {
  const f = document.getElementById('linFlip');
  if (!f) return { exists: false };
  const backImg = f.querySelector('.face.back img');
  const frontImg = f.querySelector('.face.front img');
  return {
    exists: true, flipped: f.classList.contains('flipped'),
    backIsCBACK: !!(backImg && backImg.src.startsWith('data:image')),
    frontHasImg: !!(frontImg && frontImg.src.startsWith('data:'))
  };
});
ok('翻转卡存在', F1.exists);
ok('正面有照片', F1.frontHasImg);
ok('背面是卡背图', F1.backIsCBACK);
await p.screenshot({ path: 'lin_v4_flip_front.png' });
await p.click('#linFlip');
await p.waitForTimeout(800);
const F2 = await p.evaluate(() => document.getElementById('linFlip').classList.contains('flipped'));
ok('点击后翻转', F2);
await p.screenshot({ path: 'lin_v4_flip_back.png' });
await p.keyboard.press('Escape');
await p.evaluate(() => document.getElementById('detailMask').classList.remove('on'));

/* --- 云端照片覆盖（OVR_ALBUM 生效示例：找一张有 override 的卡） --- */
const O = await p.evaluate(() => {
  const ks = Object.keys(OVR_ALBUM || {});
  return { ovrCount: ks.length, sample: ks[0] || null, hasImg: ks.length ? !!cardImg(CARD(ks[0])) : null };
});
ok('云端照片图集载入', O.ovrCount > 0, 'ovrKeys=' + O.ovrCount);

/* --- 拖拽：线跟着走（旧回归核心） --- */
const D = await p.evaluate(async () => {
  const k = 'actor:岳云鹏';
  const el = nodeEl(k);
  const r = el.getBoundingClientRect();
  const ev = (t, x, y) => new PointerEvent(t, { bubbles: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0 });
  el.dispatchEvent(ev('pointerdown', r.x + r.width / 2, r.y + r.height / 2));
  const myEdge = EDGES.find(e => e.child_key === k || e.parent_key === k);
  const e0 = pathEls[myEdge.id].line.getAttribute('d');
  document.dispatchEvent(ev('pointermove', r.x + r.width / 2 - 120, r.y + r.height / 2 - 90));
  document.dispatchEvent(ev('pointerup', r.x + r.width / 2 - 120, r.y + r.height / 2 - 90));
  const e1 = pathEls[myEdge.id].line.getAttribute('d');
  return { moved: e0 !== e1, saved: !!JSON.parse(localStorage.getItem('lin_pos_v2'))['actor:岳云鹏'] };
});
ok('拖拽节点连线跟随', D.moved);
ok('坐标已存盘', D.saved);

await p.screenshot({ path: 'lin_v4_tidy.png', fullPage: false });

/* --- 手机端 --- */
const m = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
m.on('pageerror', e => errs.push('MOBILE ' + String(e)));
await m.goto(URL_);
await m.evaluate(() => localStorage.setItem('lin_pass', '1'));
await m.reload();
await m.waitForTimeout(3600);
await m.tap('#dfit').catch(() => {});
await m.waitForTimeout(600);
const M = await m.evaluate(() => ({ nodes: document.querySelectorAll('.node').length, scale: +scale.toFixed(2) }));
ok('手机全貌节点数', M.nodes >= 85, 'nodes=' + M.nodes);
await m.screenshot({ path: 'lin_v4_mobile.png' });

ok('无页面报错', errs.length === 0, errs.slice(0, 3).join(' ; '));
console.log('----'); console.log(fails === 0 ? 'ALL PASS' : fails + ' FAILED');
await b.close();
process.exit(fails === 0 ? 0 : 1);
