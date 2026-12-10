/* v12.84 线上自检：搭档卡/师徒卡必填甲乙，缺一位弹回；不写云端真数据（桩掉 xs_feedback） */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const URL = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log('PASS ' + n + (d !== undefined ? '  ' + JSON.stringify(d) : '')); } else { fail++; console.log('FAIL ' + n + '  ' + JSON.stringify(d)); } };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1') } catch (e) { } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.goto(URL, { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);
await p.evaluate(() => { try { document.getElementById('mask').classList.add('hidden') } catch (e) { } });

/* 正式站 JS 经混淆，版本字符串不进产物；改用本轮功能标记（addNameB）作为新版已上线证据 */
const newMark = await p.evaluate(() => ({
  hasB: !!document.getElementById('addNameB'),
  htmlHasB: /addNameB/.test(document.documentElement.innerHTML),
  ver: (window.XS_VER || '') + ''
}));
ok('线上是本轮新产物（含 addNameB 输入框）', newMark.hasB === true || newMark.htmlHasB === true, newMark);

/* 桩掉云端写入，只捕获 payload，不产生真数据 */
await p.evaluate(() => {
  window.__cap = { adds: [] };
  const db = cloud.database;
  window.__origFrom = db.from; window.__origRpc = db.rpc;
  db.from = (t) => {
    if (t !== 'xs_feedback') return window.__origFrom.call(db, t);
    return { insert: (row) => { window.__cap.adds.push(row); return Promise.resolve({ error: null }); } };
  };
  db.rpc = (n, a) => {
    if (n === 'xs_add_check') return Promise.resolve({ data: 0, error: null });
    return window.__origRpc.call(db, n, a);
  };
  const o = document.getElementById('doneMask'); if (o) o.remove();
  openAddSheet();
});
await p.waitForTimeout(400);

const pick = (lb) => p.evaluate((l) => {
  const chips = [...document.querySelectorAll('#addTypeChips .fchip')];
  const t = chips.find(c => c.textContent.trim() === l); if (t) t.click();
  return !!t;
}, lb);

ok('线上申卡面板可打开', await p.evaluate(() => document.getElementById('addSheet').classList.contains('on')));

/* 1) 选搭档 → 出现第二个必填框 */
await pick('搭档');
await p.waitForTimeout(200);
const r1 = await p.evaluate(() => {
  const el = document.getElementById('addNameB');
  if (!el) return { missing: true };
  const cs = getComputedStyle(el), rc = el.getBoundingClientRect();
  return { shown: cs.display !== 'none' && rc.height > 0, ph: el.placeholder, h: Math.round(rc.height) };
});
ok('线上搭档卡出现「乙」输入框且可见', r1.missing !== true && r1.shown === true, r1);
ok('乙框提示写明必填', /必填/.test(r1.ph || ''), r1.ph);

/* 2) 只填甲 → 被拦，不写云端 */
const r2 = await p.evaluate(async () => {
  document.getElementById('addName').value = '张三';
  document.getElementById('addNameB').value = '';
  document.getElementById('addMsg').value = '线上自检，不会真提交';
  document.getElementById('addSubmit').click();
  await new Promise(r => setTimeout(r, 700));
  return {
    adds: window.__cap.adds.length,
    btn: document.getElementById('addSubmit').textContent,
    disabled: document.getElementById('addSubmit').disabled,
    focus: document.activeElement ? document.activeElement.id : '',
    sheetOn: document.getElementById('addSheet').classList.contains('on'),
    keepA: document.getElementById('addName').value
  };
});
ok('只填甲时没有任何云端写入', r2.adds === 0, r2.adds);
ok('被拦后按钮恢复可点（不卡死）', r2.disabled === false && /申请|提交/.test(r2.btn), r2.btn);
ok('焦点跳到乙框', r2.focus === 'addNameB', r2.focus);
ok('甲的内容保留', r2.keepA === '张三', r2.keepA);
ok('面板未关闭（留在原地重填）', r2.sheetOn === true);

/* 3) 补上乙 → 通过，payload.n 为「甲·乙」 */
const r3 = await p.evaluate(async () => {
  document.getElementById('addNameB').value = '李四';
  document.getElementById('addSubmit').click();
  await new Promise(r => setTimeout(r, 900));
  return { adds: window.__cap.adds.slice(), sheetOn: document.getElementById('addSheet').classList.contains('on') };
});
const pay = r3.adds[0] || {};
const payStr = JSON.stringify(pay);
ok('甲乙齐全后可提交（写入 1 笔到桩）', r3.adds.length === 1, r3.adds.length);
/* 正式站对象键名被混淆压缩，按值断言 */
ok('提交内容含合成姓名「张三·李四」', payStr.includes('张三·李四'), payStr.slice(0, 200));
ok('提交内容类型标记为 duo', payStr.includes('duo'), payStr.slice(0, 200));

/* 4) 师徒卡同理 */
await p.evaluate(() => { const o = document.getElementById('doneMask'); if (o) o.remove(); openAddSheet(); });
await p.waitForTimeout(300);
await pick('师徒');
await p.waitForTimeout(200);
const r4 = await p.evaluate(async () => {
  const has = !!document.getElementById('addNameB') && getComputedStyle(document.getElementById('addNameB')).display !== 'none';
  document.getElementById('addName').value = '王五';
  document.getElementById('addNameB').value = '';
  document.getElementById('addMsg').value = '线上自检';
  const before = window.__cap.adds.length;
  document.getElementById('addSubmit').click();
  await new Promise(r => setTimeout(r, 700));
  return { has, blocked: window.__cap.adds.length === before, focus: document.activeElement ? document.activeElement.id : '' };
});
ok('线上师徒卡同样出现第二个必填框', r4.has === true);
ok('师徒卡只填师父被拦、无写入', r4.blocked === true);
ok('师徒卡焦点跳到徒弟框', r4.focus === 'addNameB', r4.focus);

ok('页面无脚本错误', errs.length === 0, errs.slice(0, 2));

await b.close();
console.log(fail === 0 ? ('ALL PASS ' + pass + '/' + (pass + fail)) : ('FAILED ' + fail + '/' + (pass + fail)));
process.exit(fail === 0 ? 0 : 1);
