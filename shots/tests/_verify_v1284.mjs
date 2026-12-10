/* v12.84 申卡必填校验：搭档卡/师徒卡必须甲、乙都填，缺一个弹回重填；审核端兜底不许发布半张卡 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:4221';
const ROOT_URL = BASE + '/?sharecode=DGZL52ZCWR';
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1') } catch (e) { } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.goto(ROOT_URL, { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);

/* 关掉免责声明 */
await p.evaluate(() => { try { document.getElementById('mask').classList.add('hidden') } catch (e) { } });

/* 桩：xs_feedback 写入截获，xs_add_check 恒返回 0（无重复申请） */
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
});

const openAdd = () => p.evaluate(() => { const o = document.getElementById('doneMask'); if (o) o.remove(); openAddSheet(); });
const pickType = (label) => p.evaluate((lb) => {
  const chips = [...document.querySelectorAll('#addTypeChips .fchip')];
  const t = chips.find(c => c.textContent.trim() === lb);
  if (t) t.click();
  return !!t;
}, label);
const fill = (o) => p.evaluate((v) => {
  document.getElementById('addName').value = v.a || '';
  document.getElementById('addNameB').value = v.b || '';
  document.getElementById('addMsg').value = v.msg || '';
  document.getElementById('addErr').textContent = '';
}, o);
const submit = async () => {
  await p.evaluate(() => { const b = document.getElementById('addSubmit'); b.disabled = false; b.click(); });
  await p.waitForTimeout(700);
  return p.evaluate(() => ({
    inert: document.getElementById('addErr').innerText.trim(),
    btnDisabled: document.getElementById('addSubmit').disabled,
    btnText: document.getElementById('addSubmit').textContent.trim(),
    adds: window.__cap.adds.length,
    last: window.__cap.adds[window.__cap.adds.length - 1] || null,
    active: document.activeElement ? document.activeElement.id : '',
    sheetOpen: document.getElementById('addSheet').classList.contains('on')
  }));
};

/* 1) 搭档卡：第二个输入框出现，占位是「甲/乙」 */
await openAdd();
ok('点「搭档」切到双人卡', await pickType('搭档') === true);
const r1 = await p.evaluate(() => ({
  vis: getComputedStyle(document.getElementById('addNameB')).display !== 'none',
  phA: document.getElementById('addName').placeholder,
  phB: document.getElementById('addNameB').placeholder
}));
ok('搭档卡出现第二个必填输入框', r1.vis === true);
ok('甲框提示「甲（第一位，必填）」', /甲/.test(r1.phA) && /必填/.test(r1.phA), r1.phA);
ok('乙框提示「乙（第二位，必填）」', /乙/.test(r1.phB) && /必填/.test(r1.phB), r1.phB);

/* 2) 只填甲不填乙 → 拦下，不写云端 */
await fill({ a: '测试甲', b: '', msg: '这是一条自动验证用的介绍' });
const r2 = await submit();
ok('只填甲被拦下（无云端写入）', r2.adds === 0, r2.adds);
ok('拦截文案点名「乙」没填', /乙/.test(r2.inert), r2.inert);
ok('弹回后焦点落在乙输入框', r2.active === 'addNameB', r2.active);
ok('拦截后提交按钮恢复可点（没卡死）', r2.btnDisabled === false, r2.btnText);
ok('弹回后申卡面板仍开着（内容没被清掉）', r2.sheetOpen === true);
const keep = await p.evaluate(() => document.getElementById('addName').value);
ok('已填的甲保留，不用重输', keep === '测试甲', keep);

/* 3) 甲、乙都填 → 拼成「甲·乙」提交 */
await fill({ a: '测试甲', b: '测试乙', msg: '这是一条自动验证用的介绍' });
const r3 = await submit();
ok('甲乙齐全时提交成功', r3.adds === 1, r3.adds);
ok('payload.n 用「·」拼成两位', !!(r3.last && r3.last.payload && r3.last.payload.n === '测试甲·测试乙'), r3.last && r3.last.payload && r3.last.payload.n);
ok('payload 类型标为 duo', !!(r3.last && r3.last.payload && r3.last.payload.ty === 'duo'), r3.last && r3.last.payload && r3.last.payload.ty);

/* 4) 老习惯：整串写「甲·乙」到第一个框，也能认出来 */
await p.evaluate(() => { window.__cap.adds = [] });
await openAdd();
await pickType('搭档');
await fill({ a: '测试丙·测试丁', b: '', msg: '这是一条自动验证用的介绍' });
const r4 = await submit();
ok('只把「甲·乙」写进第一个框也能提交', r4.adds === 1, r4.adds);
ok('整串输入被正确拆成两位', !!(r4.last && r4.last.payload && r4.last.payload.n === '测试丙·测试丁'), r4.last && r4.last.payload && r4.last.payload.n);

/* 5) 师徒卡同样强制两人 */
await p.evaluate(() => { window.__cap.adds = [] });
await openAdd();
ok('点「师徒」切到师徒卡', await pickType('师徒') === true);
await fill({ a: '测试师父', b: '', msg: '这是一条自动验证用的介绍' });
const r5 = await submit();
ok('师徒卡只填师父被拦下', r5.adds === 0, r5.adds);
ok('拦截文案点名「徒弟」没填', /徒弟/.test(r5.inert), r5.inert);
await fill({ a: '测试师父', b: '测试徒弟', msg: '这是一条自动验证用的介绍' });
const r5b = await submit();
ok('师徒两人齐全后提交成功', r5b.adds === 1, r5b.adds);

/* 6) 切回单人卡：乙框隐藏且内容并回第一个框，避免丢失 */
await p.evaluate(() => { window.__cap.adds = [] });
await openAdd();
await pickType('搭档');
await fill({ a: '测试戊', b: '测试己', msg: '' });
await pickType('演员');
const r6 = await p.evaluate(() => ({
  vis: getComputedStyle(document.getElementById('addNameB')).display !== 'none',
  a: document.getElementById('addName').value,
  b: document.getElementById('addNameB').value
}));
ok('切回演员卡后第二框隐藏', r6.vis === false);
ok('第二框的内容并回第一个框（不丢字）', r6.a === '测试戊·测试己', r6.a);
ok('第二框已清空', r6.b === '', r6.b);

/* 7) 演员卡姓名仍然必填 */
await fill({ a: '', b: '', msg: '这是一条自动验证用的介绍' });
const r7 = await submit();
ok('演员卡不填姓名被拦下', r7.adds === 0 && /姓名/.test(r7.inert), r7.inert);

/* 8) 审核端兜底：正式站 JS 经混淆，字符串只存在于源码。
      行为层无法在无密钥下调用 collectRow，故做源码静态防退化检查（改回/删掉就报错）。 */
import { readFileSync } from 'fs';
const _src = readFileSync(new URL('../index.html', import.meta.url), 'utf-8');
ok('源码含审核端兜底「双人卡甲、乙都要填」', /双人卡甲、乙都要填/.test(_src));
ok('源码含审核端兜底「师徒卡师父、徒弟都要填」', /师徒卡师父、徒弟都要填/.test(_src));
ok('审核端兜底在发布前校验（同一行含 row.a/row.b 判定）', /\|\|!row\.b\)\)return \{err:/.test(_src));

/* 9) 顺带确认正式站对战入口仍隐藏（构建开关生效） */
const r9 = await p.evaluate(() => {
  const b = document.getElementById('battleBtn');
  return { exists: !!b, visible: !!b && getComputedStyle(b).display !== 'none' && b.offsetParent !== null };
});
ok('正式站对战入口不可见', r9.visible === false, r9);

ok('页面无脚本错误', errs.length === 0, errs.slice(0, 2));

await b.close();
console.log(fail === 0 ? 'ALL PASS' : ('FAILED ' + fail));
process.exit(fail === 0 ? 0 : 1);
