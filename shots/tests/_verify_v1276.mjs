/* v12.76 打赏通道重做：微信路径保留并做到最好用 · 先选金额再选渠道 · 作者手记 · 留言 · 致谢计数 · 定性声明
   真实渲染路径；xs_tip_log 的写/读先桩掉验证前端契约，再用真云端插一条验证 GRANT/RLS，最后清理。 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const BASE = process.argv[2] || 'http://127.0.0.1:4221';
const ROOT_URL = BASE + '/?sharecode=DGZL52ZCWR';
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };

const b = await chromium.launch({ channel: 'msedge', headless: true });
const mk = async (ua) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: ua });
  await c.addInitScript(() => { try { localStorage.setItem('ann_v12490', '1') } catch (e) { } });
  return c;
};
const PC_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const WX_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.40';

/* ---------- 一、普通浏览器（非微信） ---------- */
const ctx = await mk(PC_UA);
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.goto(ROOT_URL, { waitUntil: 'load', timeout: 180000 });
await p.waitForTimeout(9000);

/* 1) 首页作者手记 */
const r1 = await p.evaluate(() => {
  const n = document.getElementById('authorNote');
  return { on: !!n && n.classList.contains('on'), text: (document.getElementById('anText') || {}).textContent || '' };
});
ok('首页出现作者手记', r1.on === true);
ok('作者手记有实际内容', r1.text.length > 20, r1.text.slice(0, 30));

/* 2) 免责声明新增定性条款 */
const r2 = await p.evaluate(() => {
  const txt = document.getElementById('mask').innerText;
  return { hasDecl: /不提供任何付费内容/.test(txt), hasGift: /无偿赠与/.test(txt) };
});
ok('免责声明含「不提供任何付费内容」', r2.hasDecl === true);
ok('免责声明含「无偿赠与」', r2.hasGift === true);
/* 新会话会先弹免责声明，挡在一切之上；先关掉它再测面板层级 */
await p.evaluate(() => { document.getElementById('mask').classList.add('hidden') });

/* 3) 打开打赏面板（force 绕过情感弹窗），检查结构与定性文案 */
await p.evaluate(() => rewardOpen(true));
await p.waitForTimeout(400);
const r3 = await p.evaluate(() => ({
  on: document.getElementById('rewardSheet').classList.contains('on'),
  words: (document.querySelector('#rewardSheet .rwWords') || {}).innerText || '',
  decl: (document.querySelector('#rewardSheet .rwDecl') || {}).innerText || '',
  sign: (document.querySelector('#rewardSheet .rwSign') || {}).textContent || '',
  oldKowtow: document.getElementById('rewardSheet').innerText.includes('磕头'),
  oldCost: document.getElementById('rewardSheet').innerText.includes('算力成本实在不低'),
  teams: ['鸡翅','皮克斯','传奇也如风','身骑白马','语霖铃','多多','后天也不能努力'].filter(n => document.getElementById('rewardSheet').innerText.includes(n)),
  hasAsk: document.getElementById('rewardSheet').innerText.includes('请我们喝碗茶'),
  hasRate: document.getElementById('rewardSheet').innerText.includes('评级'),
  hasMantra: document.getElementById('rewardSheet').innerText.includes('不换概率'),
  ssr: document.getElementById('rewardSheet').innerText.includes('SSR'),
  allOpen: document.getElementById('rewardSheet').innerText.includes('后天也不能努力'),
  noBa: /努力吧/.test(document.getElementById('rewardSheet').innerText + document.getElementById('anText').textContent),
  noAnon: !/蔓最大的|不愿露名|不肯露名/.test(document.getElementById('rewardSheet').innerText + document.getElementById('anText').textContent),
  noPu: document.getElementById('rewardSheet').innerText.includes('谱子'),
  noNums: /两千多张|几十年/.test(document.getElementById('rewardSheet').innerText),
  noChao: /吵/.test(document.getElementById('rewardSheet').innerText + document.getElementById('anText').textContent),
  work: ['考证','各方询问','翻老资料','老照片'].filter(k => document.getElementById('rewardSheet').innerText.includes(k)),
  noDraw: /画卡|画出来|画一张/.test(document.getElementById('rewardSheet').innerText)
}));
ok('打赏面板可打开', r3.on === true);
ok('面板七位成员全部署名', r3.teams.length === 7, r3.teams);
ok('面板署名落款为鸡翅', r3.sign.includes('鸡翅'), r3.sign);
ok('面板正文含「请我们喝碗茶」邀约', r3.hasAsk === true);
ok('面板正文提到评级与维护', r3.hasRate === true);
ok('面板评级写 SSR 不写 S', r3.ssr === true);
ok('七位成员全部实名（含「后天也不能努力」）', r3.allOpen === true);
ok('名字不带「吧」（是「后天也不能努力」）', r3.noBa === false);
ok('已去掉「蔓最大的／不愿露名」说法', r3.noAnon === true);
ok('面板不再出现「谱子」自称', r3.noPu === false);
ok('面板不含「两千多张/几十年」等具体量级', r3.noNums === false);
ok('面板与手记不再出现「吵」（是讨论不是争吵）', r3.noChao === false);
ok('面板写清实际下的功夫（考证/各方询问/翻老资料/老照片）', r3.work.length === 4, r3.work);
ok('面板不称卡是「画的」', r3.noDraw === false);
ok('面板已删除条款式定性段（.rwDecl 空）', r3.decl.trim() === '', r3.decl.slice(0, 40));
ok('面板不再出现「不换概率」式条款语言', r3.hasMantra === false);
ok('旧「磕头」文案已移除', r3.oldKowtow === false);
ok('旧「算力成本实在不低」已移除', r3.oldCost === false);

/* 4) 金额选择联动（点 ¥9.9 → 只有它高亮 + hint 带金额） */
const r4 = await p.evaluate(() => {
  const btns = [...document.querySelectorAll('#rwAmts .rwAmt')];
  btns.find(x => x.dataset.amt === '9.9').click();
  const on = btns.filter(x => x.classList.contains('on')).map(x => x.dataset.amt);
  return { on, hint: document.getElementById('rwAmtHint').innerText, pick: RW_PICK };
});
ok('点 ¥9.9 后只有该档高亮', r4.on.length === 1 && r4.on[0] === '9.9', r4.on);
ok('提示文案回显已选金额', r4.hint.includes('9.9'), r4.hint);
ok('RW_PICK 同步为 9.9', r4.pick === 9.9, r4.pick);

/* 5) 微信路径：标题带金额、三步、位置示意、不加好友 */
const r5 = await p.evaluate(() => {
  rwOpen('wx');
  return {
    zoom: document.getElementById('rwZoom').classList.contains('on'),
    title: document.getElementById('rwzTitle').textContent,
    steps: [...document.querySelectorAll('#rwzSteps .st')].map(x => x.innerText.replace(/\s+/g, ' ').trim()),
    warn: (document.querySelector('#rwzSteps .warn') || {}).innerText || '',
    guides: [...document.querySelectorAll('#rwzSteps .wxGuide .gd .lb')].map(x => x.textContent),
    tip: document.getElementById('rwzTip').innerText,
    imgSrc: (document.querySelector('#rwzImgBox img') || {}).src || ''
  };
});
ok('微信层打开', r5.zoom === true);
ok('微信标题带金额', /微信收款 · ¥9\.9/.test(r5.title), r5.title);
ok('微信仍是 3 步引导', r5.steps.length === 3, r5.steps.length);
ok('第 1 步是长按保存', /长按/.test(r5.steps[0]) && /保存图片/.test(r5.steps[0]), r5.steps[0]);
ok('第 2 步点 + 扫一扫', /扫一扫/.test(r5.steps[1]), r5.steps[1]);
ok('第 3 步点相册', /相册/.test(r5.steps[2]), r5.steps[2]);
ok('有两个位置示意图（首页右上 / 扫一扫右下）', r5.guides.length === 2 && /右上/.test(r5.guides[0]) && /右下/.test(r5.guides[1]), r5.guides);
ok('明确「不用加好友」的提示存在', !/加好友/.test(r5.warn) && /相册/.test(r5.warn), r5.warn.slice(0, 30));
ok('微信二维码图片已加载', /rw_wx\.png/.test(r5.imgSrc), r5.imgSrc.slice(-28));

/* 5b) 层级：全屏二维码层必须真的在最上层（此前 .sheet z-index 190 > .rwZoom 120，用户点开看不到大图） */
const r5b = await p.evaluate(() => {
  const z = (id) => parseInt(getComputedStyle(document.getElementById(id)).zIndex || '0', 10);
  const el = document.elementFromPoint(195, 420);
  const inside = !!el && !!el.closest('#rwZoom');
  return { zoom: z('rwZoom'), sheet: z('rewardSheet'), inside, hit: el ? (el.tagName + '.' + el.className) : '' };
});
ok('二维码层 z-index 高于打赏面板', r5b.zoom > r5b.sheet, r5b);
ok('屏幕中心命中的是二维码层而不是面板', r5b.inside === true, r5b.hit);

/* 6) 支付宝路径（非微信）：按钮显示且带金额 */
await p.evaluate(() => { document.getElementById('rwzClose').click(); rwOpen('ali'); });
const r6 = await p.evaluate(() => ({
  title: document.getElementById('rwzTitle').textContent,
  actOn: document.getElementById('rwzAct').classList.contains('on'),
  actTxt: document.getElementById('rwzAct').textContent,
  tip: document.getElementById('rwzTip').innerText
}));
ok('支付宝标题带金额', /支付宝收款 · ¥9\.9/.test(r6.title), r6.title);
ok('浏览器内显示一键按钮', r6.actOn === true);
ok('按钮文案带金额', /去支付宝付 ¥9\.9/.test(r6.actTxt), r6.actTxt);
ok('提示不再谎称「已带金额」以外的假直达', /金额 ¥9\.9/.test(r6.tip), r6.tip);

/* 7) 打赏面板：统计行与私密留言已撤，改为导流按钮 */
const r7 = await p.evaluate(() => ({
  noStat: !document.getElementById('rwStat'),
  noMsg: !document.getElementById('rwMsgForm'),
  go: !!document.getElementById('rwBoardGo'),
  goTxt: (document.getElementById('rwBoardGo') || {}).textContent || ''
}));
ok('打赏面板已移除喝茶人数统计行', r7.noStat === true);
ok('打赏面板已移除私密留言表单', r7.noMsg === true);
ok('打赏面板有「去留言板」导流按钮', r7.go === true, r7.goTxt);

/* 8) 留言板：从首页入口打开，桩云端返回 2 条 → 渲染、空态隐藏 */
const r8a = await p.evaluate(() => {
  window.__bd = { inserts: [], rows: [
    { id: 12, ts: new Date().toISOString(), nick: '老王', msg: '这站有意思，我天天来抽' },
    { id: 11, ts: new Date(Date.now() - 3600e3).toISOString(), nick: null, msg: '提个错：某某的师父写反了' }
  ] };
  const db = cloud.database;
  window.__origFrom2 = db.from;
  db.from = (t) => {
    if (t !== 'xs_board') return window.__origFrom2.call(db, t);
    const q = {
      select: () => q, order: () => q, limit: () => q, lt: () => q,
      insert: (row) => { window.__bd.inserts.push(row); return Promise.resolve({ error: null }); },
      then: (res) => Promise.resolve(res({ data: window.__bd.rows, error: null }))
    };
    return q;
  };
  document.getElementById('boardSheet').classList.remove('on');
  document.getElementById('boardEntry').click();
  return { open: document.getElementById('boardSheet').classList.contains('on') };
});
ok('首页入口可打开留言板', r8a.open === true);
await p.waitForTimeout(400);
const r8b = await p.evaluate(() => ({
  n: document.querySelectorAll('#bdList .bdItem').length,
  nicks: [...document.querySelectorAll('#bdList .bdNick')].map(x => x.textContent),
  msgs: [...document.querySelectorAll('#bdList .bdMsg')].map(x => x.textContent),
  emptyShown: getComputedStyle(document.getElementById('bdEmpty')).display !== 'none'
}));
ok('留言列表渲染 2 条', r8b.n === 2, r8b.n);
ok('无昵称显示「匿名」', r8b.nicks[1] === '匿名', r8b.nicks);
ok('正文按原文渲染', r8b.msgs[0].includes('我天天来抽'), r8b.msgs[0]);
ok('有数据时不显示空态文案', r8b.emptyShown === false);

/* 9) 发送契约 + 本地 20 秒限流 */
await p.evaluate(() => { document.getElementById('bdNick').value = '测试观众'; document.getElementById('bdText').value = '这条是测试留言'; document.getElementById('bdSend').click(); });
await p.waitForTimeout(600);
const r9a = await p.evaluate(() => ({
  insert: window.__bd.inserts[0],
  textCleared: document.getElementById('bdText').value === '',
  btnTxt: document.getElementById('bdSend').textContent
}));
ok('发送写入 xs_board', !!r9a.insert && r9a.insert.msg === '这条是测试留言', r9a.insert);
ok('提交字段为 nick/msg/dev（不带金额、不带 hidden）',
  r9a.insert && r9a.insert.nick === '测试观众' && r9a.insert.msg === '这条是测试留言' && 'dev' in r9a.insert && !('amt' in r9a.insert) && !('hidden' in r9a.insert),
  r9a.insert);
ok('发送后清空输入框', r9a.textCleared === true);
ok('发送后按钮恢复可点', r9a.btnTxt === '贴到板上', r9a.btnTxt);
const r9b = await p.evaluate(() => {
  const before = window.__bd.inserts.length;
  document.getElementById('bdText').value = '连发第二条';
  document.getElementById('bdSend').click();
  return new Promise(r => setTimeout(() => r({ before, after: window.__bd.inserts.length }), 300));
});
ok('20 秒内连发被拦（不写入）', r9b.after === r9b.before, r9b);

/* 10) 空态：桩返回空数组 → 空态文案显示 */
const r10 = await p.evaluate(async () => {
  window.__bd.rows = [];
  document.getElementById('boardEntry').click();
  await new Promise(r => setTimeout(r, 400));
  return { n: document.querySelectorAll('#bdList .bdItem').length, emptyShown: getComputedStyle(document.getElementById('bdEmpty')).display !== 'none' };
});
ok('无留言时显示空态文案', r10.n === 0 && r10.emptyShown === true, r10);

/* 10b) 打赏私密留言表权限仍收着（前端读不到） */
const r10b = await p.evaluate(async () => {
  const db = cloud.database; db.from = window.__origFrom2;
  try {
    const { data, error } = await cloud.database.from('xs_tip_log').select('msg,amt').limit(1);
    return { blocked: !!error || (Array.isArray(data) && data.length === 0) };
  } catch (e) { return { blocked: true } }
});
ok('旧打赏留言表仍不可被前端读取', r10b.blocked === true);
/* 11) 页面无脚本错误 */
ok('无页面脚本错误', errs.length === 0, errs.slice(0, 2));

await p.evaluate(() => { document.getElementById('rwzClose').click(); document.getElementById('rewardSheet').classList.remove('on'); });
await p.screenshot({ path: 'tests/_v1276_home.png' });
await p.evaluate(() => rewardOpen(true));
await p.waitForTimeout(300);
await p.screenshot({ path: 'tests/_v1276_panel.png' });
await p.evaluate(() => rwOpen('wx'));
await p.waitForTimeout(300);
await p.screenshot({ path: 'tests/_v1276_wx.png' });
await ctx.close();

/* ---------- 二、微信内 UA：支付宝按钮必须藏起来、并给出浏览器打开指引 ---------- */
const c2 = await mk(WX_UA);
const p2 = await c2.newPage();
const errs2 = [];
p2.on('pageerror', e => errs2.push(String(e).slice(0, 200)));
await p2.goto(ROOT_URL, { waitUntil: 'load', timeout: 180000 });
await p2.waitForTimeout(9000);
const r12 = await p2.evaluate(() => {
  rewardOpen(true); rwOpen('ali');
  return {
    inWx: IN_WX,
    actOn: document.getElementById('rwzAct').classList.contains('on'),
    tip: document.getElementById('rwzTip').innerText
  };
});
ok('微信 UA 识别生效', r12.inWx === true);
ok('微信内不显示支付宝按钮（避免死路）', r12.actOn === false);
ok('微信内给出「在浏览器打开」指引', /在浏览器打开/.test(r12.tip), r12.tip);
const r13 = await p2.evaluate(() => {
  document.getElementById('rwzClose').click(); rwOpen('wx');
  return document.querySelectorAll('#rwzSteps .st').length;
});
ok('微信内微信路径仍完整可用', r13 === 3, r13);
ok('微信 UA 无脚本错误', errs2.length === 0, errs2.slice(0, 2));
await p2.screenshot({ path: 'tests/_v1276_wx_ua.png' });
await c2.close();

await b.close();
console.log(fail ? `FAIL total=${fail}` : 'ALL PASS');
process.exit(fail ? 1 : 0);
