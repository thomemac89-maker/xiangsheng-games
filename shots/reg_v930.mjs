/* v9.30 师承共创 线上回归 */
import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const errs = [];
let pass = 0, fail = 0;
const ok = (n, c, x = '') => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL'), n, x); };
const SAVE = { lv: 5, exp: 120, man: 3000, draws: 42, seen: true, packs: { classic: 2 }, ach: {}, got: { 'actor:郭德纲': 2, 'actor:侯耀文': 1, 'actor:朱绍文': 1 } };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
await ctx.addInitScript(s => {
  localStorage.setItem('xs_cards_v4', s);
  localStorage.removeItem('ann_v930'); localStorage.removeItem('lin_pass');
}, JSON.stringify(SAVE));
const p = await ctx.newPage();
p.on('pageerror', e => errs.push('PE: ' + String(e).slice(0, 250)));
p.on('console', m => { if (m.type() === 'error') errs.push('CE: ' + m.text().slice(0, 150)); });

await p.goto(BASE, { waitUntil: 'load', timeout: 45000 });
await p.waitForTimeout(3000);
console.log('[step0] loaded');

// 1. 公告弹出 + 关闭
const ann1 = await p.evaluate(() => document.getElementById('annMask').style.display);
ok('1a 公告自动弹出', ann1 === 'block', 'display=' + ann1);
await p.click('#annOk');
await p.waitForTimeout(300);
ok('1b 公告可关闭', await p.evaluate(() => document.getElementById('annMask').style.display === 'none'));

// 2. 图鉴：格子师承小标
await p.evaluate(() => document.getElementById('codexBtn').click());
await p.waitForTimeout(1200);
console.log('[step2] codex open');
const chip = await p.evaluate(() => {
  const cells = [...document.querySelectorAll('#grid .cell')];
  const gd = cells.find(c => c.querySelector('.nm') && c.querySelector('.nm').textContent === '郭德纲');
  return { found: !!gd, clin: gd ? (gd.querySelector('.clin') || {}).textContent || null : null };
});
ok('2 图鉴师承小标', chip.found && chip.clin && chip.clin.includes('侯耀文'), JSON.stringify(chip));

// 3. 详情师承栏
await p.evaluate(() => {
  const cells = [...document.querySelectorAll('#grid .cell')];
  const gd = cells.find(c => c.querySelector('.nm') && c.querySelector('.nm').textContent === '郭德纲');
  gd.click();
});
await p.waitForTimeout(1500);
console.log('[step3] detail open');
const slot = await p.evaluate(() => {
  const s = document.querySelector('#detailBody .linSlot');
  return s ? { master: s.querySelector('.linMaster').textContent, pend: (s.querySelector('.linPend') || {}).textContent || '', votes: [...s.querySelectorAll('.linVote')].map(b => b.textContent) } : null;
});
ok('3a 详情师承栏', !!slot, JSON.stringify(slot));
ok('3b 师承值=侯耀文·待确认', slot && slot.master === '侯耀文' && /0\/3/.test(slot.pend));

// 4. 认可投票
await p.evaluate(() => { [...document.querySelectorAll('#detailBody .linVote.yes')][0].click(); });
await p.waitForTimeout(2500);
console.log('[step4] voted');
const slot2 = await p.evaluate(() => {
  const s = document.querySelector('#detailBody .linSlot');
  const y = s.querySelector('.linVote.yes');
  return { txt: y ? y.textContent : null, pend: (s.querySelector('.linPend') || {}).textContent || '' };
});
ok('4 认可后计数 1/3', slot2 && /1/.test(slot2.txt || '') && /1\/3/.test(slot2.pend), JSON.stringify(slot2));

// 5. 有误 → 编辑弹层 → 搜索选人 → 提交
await p.evaluate(() => { [...document.querySelectorAll('#detailBody .linVote.no')][0].click(); });
await p.waitForTimeout(500);
ok('5a 有误打开编辑弹层', await p.evaluate(() => document.getElementById('linMask').classList.contains('on')));
await p.fill('#linPanel .linSearch', '侯宝林');
await p.waitForTimeout(400);
const pickOk = await p.evaluate(() => {
  const d = [...document.querySelectorAll('#linPanel .linPick')].find(x => x.textContent.includes('侯宝林'));
  if (d) { d.click(); return { own: (d.querySelector('.own') || {}).textContent || '' }; }
  return null;
});
ok('5b 搜到侯宝林可选', !!pickOk, JSON.stringify(pickOk));
await p.click('#linGo');
await p.waitForTimeout(2500);
console.log('[step5] submitted');
ok('5c 提交成功弹层关闭', await p.evaluate(() => !document.getElementById('linMask').classList.contains('on')));
console.log('[step5b] check alt');
const alt = await p.evaluate(() => {
  const s = document.querySelector('#detailBody .linSlot');
  return { alts: [...s.querySelectorAll('.linAlt span')].map(x => x.textContent), master: s.querySelector('.linMaster').textContent };
});
ok('5d 新增纠错待定边出现', alt.alts.length >= 1, JSON.stringify(alt));

// 6. 搜索不到 → 去申卡
await p.evaluate(() => { [...document.querySelectorAll('#detailBody .linChip')].find(c => c.textContent.includes('修改师承')).click(); });
await p.waitForTimeout(400);
await p.fill('#linPanel .linSearch', ' nonexistent');
await p.waitForTimeout(400);
console.log('[step6] miss search');
const hasAdd = await p.evaluate(() => !!document.getElementById('linToAdd'));
await p.evaluate(() => document.getElementById('linToAdd').click());
await p.waitForTimeout(500);
const addState = await p.evaluate(() => ({ sheet: document.getElementById('addSheet').classList.contains('on'), name: document.getElementById('addName').value, linClosed: !document.getElementById('linMask').classList.contains('on') }));
ok('6 搜不到跳申卡并预填', hasAdd && addState.sheet && addState.name.includes('nonexistent') && addState.linClosed, JSON.stringify(addState));
await p.evaluate(() => document.getElementById('addSheet').querySelector('.closeBtn').click());

// 7. 分类表单：代拉师弟
await p.evaluate(() => { [...document.querySelectorAll('#detailBody .linChip')].find(c => c.textContent.includes('代拉师弟')).click(); });
await p.waitForTimeout(400);
await p.fill('#linPanel .linSearch', '侯耀文');
await p.waitForTimeout(400);
await p.evaluate(() => { [...document.querySelectorAll('#linPanel .linPick')][0].click(); });
await p.waitForTimeout(300);
await p.click('#linGo');
await p.waitForTimeout(2500);
console.log('[step7] daila submitted');
// 8. 跳门表单出现自由文本字段
await p.evaluate(() => { [...document.querySelectorAll('#detailBody .linChip')].find(c => c.textContent.includes('跳门')).click(); });
await p.waitForTimeout(400);
const tm = await p.evaluate(() => ({ labels: [...document.querySelectorAll('#linPanel .linLabel')].map(x => x.textContent), inputs: document.querySelectorAll('#linPanel .linSearch').length }));
ok('8 跳门双字段', tm.inputs === 2 && tm.labels.some(l => l.includes('之前的师父')), JSON.stringify(tm));
await p.evaluate(() => document.getElementById('linCancel').click());

// 9. 朱绍文无师承栏
await p.evaluate(() => {
  document.querySelector('#detailBody .dtClose, #dtClose')?.click();
  const cells = [...document.querySelectorAll('#grid .cell')];
  const zs = cells.find(c => c.querySelector('.nm') && c.querySelector('.nm').textContent === '朱绍文');
  if (zs) zs.click();
});
await p.waitForTimeout(1200);
console.log('[step9] zhushaowen');
const zsSlot = await p.evaluate(() => !!document.querySelector('#detailBody .linSlot'));
ok('9 朱绍文无师承栏', !zsSlot);
const devId = await p.evaluate(() => localStorage.getItem('lin_dev_id'));
console.log('TEST_DEV=' + devId);
console.log('errs:', errs.length ? errs.slice(0, 10) : '0 ✅');
await b.close();
console.log(`==== ${pass} pass / ${fail} fail ====`);
