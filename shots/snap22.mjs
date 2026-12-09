import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL = 'file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
const browser = await chromium.launch({ channel: 'msedge', headless: true });

function assert(name, cond, extra) {
  console.log((cond ? 'PASS' : 'FAIL') + ' | ' + name + (extra !== undefined ? ' | ' + extra : ''));
  if (!cond) process.exitCode = 1;
}

// 1. 新存档：SH 卡不可抽、图鉴不含 SH
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(URL); await page.waitForTimeout(700);
  const r = await page.evaluate(() => {
    const sh = ALL.filter(c => c.rare === 'SH').map(c => c.name);
    const pools = ['mixed', 'shiny', 'x', 'tianjin', 'beijing', 'duo', 'master', 'work', 'spring', 'history', 'region', 'women'];
    const shLeak = pools.filter(p => poolFor({ pool: p }).some(c => c.rare === 'SH'));
    // 全池模拟抽 3000 次验证 SH 不出现
    let leaked = 0;
    for (let i = 0; i < 3000; i++) if (drawCard({ pool: 'mixed' }).rare === 'SH') leaked++;
    return { sh, shLeak, leaked, codexTotal: CODEX_ALL.length, allTotal: ALL.length };
  });
  assert('SH卡=东方朔+穷不怕:朱绍文', r.sh.join(',') === '东方朔,穷不怕:朱绍文', r.sh.join(','));
  assert('所有卡池不含SH', r.shLeak.length === 0, JSON.stringify(r.shLeak));
  assert('模拟抽3000次无SH泄漏', r.leaked === 0, 'leaked=' + r.leaked);
  assert('图鉴总数不含SH', r.codexTotal === r.allTotal - 2, r.codexTotal + '/' + r.allTotal);
  assert('无JS错误', errs.length === 0, errs.join(';'));
  await page.close();
}

// 2. 全图鉴存档：重铸解锁 → 合成东方朔 → 消耗/入账/弹窗/图鉴回落
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => {
    const seed = {};
    window.__seedDone = false;
    // 无法在 init 拿 ALL，用标记让页面加载后注入
    sessionStorage.setItem('_wantComplete', '1');
  });
  await page.goto(URL); await page.waitForTimeout(700);
  // 注入全图鉴存档（用页面内 CODEX_ALL 生成）
  await page.evaluate(() => {
    const got = {};
    CODEX_ALL.forEach(c => got[c.key] = (c.rare === 'SSR' ? 1 : 2)); // 每种至少1张，部分2张
    save.got = got; save.man = 100; persistNow();
  });
  await page.reload(); await page.waitForTimeout(700);
  await page.evaluate(() => { document.getElementById('wxDialog').classList.remove('on'); document.getElementById('mask').classList.add('hidden'); }); // 全图鉴触发万象归春+开场免责，先关掉
  await page.click('#codexBtn'); await page.waitForTimeout(300);
  const st1 = await page.evaluate(() => ({
    entryVisible: document.getElementById('synthEntry').style.display !== 'none',
    codexCount: document.getElementById('codexCount').textContent
  }));
  assert('全图鉴后重铸入口显示', st1.entryVisible);
  assert('图鉴计数含全部', st1.codexCount.endsWith('/1223'), st1.codexCount);
  // 打开重铸面板并合成东方朔
  const before = await page.evaluate(() => ({ man: save.man, keys: Object.keys(save.got).length, df: save.got['actor:东方朔'] || 0, total: Object.values(save.got).reduce((a, b) => a + b, 0) }));
  await page.click('#synthEntry');
  await page.waitForTimeout(300);
  const panelOk = await page.evaluate(() => document.querySelectorAll('#synthList .synthCard').length === 2);
  assert('重铸面板显示两张神卡', panelOk);
  await page.evaluate(() => doSynth(ALL.find(c => c.name === '东方朔')));
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({
    popup: document.getElementById('shMask').classList.contains('on'),
    name: document.getElementById('shName').textContent,
    man: save.man, df: save.got['actor:东方朔'] || 0,
    zeroKeys: Object.entries(save.got).filter(([k, v]) => v === 0).length,
    total: Object.values(save.got).reduce((a, b) => a + b, 0),
    keyCount: Object.keys(save.got).length
  }));
  assert('神卡大弹窗弹出', after.popup);
  assert('弹窗名=东方朔', after.name === '东方朔', after.name);
  assert('蔓显著增加(含+9999/成就/万象)', after.man >= before.man + 9999, before.man + '→' + after.man);
  assert('东方朔入账1张', after.df === 1, 'df=' + after.df);
  assert('每种卡少1张(总数减1223)', after.total === before.total - 1223 + 1, after.total + ' vs ' + (before.total - 1223 + 1));
  assert('无计数为0的残留key', after.zeroKeys === 0);
  // 关弹窗 → 图鉴回落、入口隐藏
  await page.click('#shOk'); await page.waitForTimeout(200);
  const st2 = await page.evaluate(() => ({
    entry: document.getElementById('synthEntry').style.display,
    codex: document.getElementById('codexCount').textContent,
    gridHasSH: false
  }));
  assert('重铸后图鉴未满入口隐藏', st2.entry === 'none', st2.entry);
  // 刷新：SH 卡保留
  await page.reload(); await page.waitForTimeout(700);
  const st3 = await page.evaluate(() => ({ df: save.got['actor:东方朔'] || 0, zsb: save.got['actor:穷不怕:朱绍文'] || 0 }));
  assert('刷新后神卡保留', st3.df === 1 && st3.zsb === 0, JSON.stringify(st3));
  assert('无JS错误', errs.length === 0, errs.join(';'));
  await page.close();
}

// 3. 普通存档：入口隐藏
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(URL); await page.waitForTimeout(600);
  const v = await page.evaluate(() => document.getElementById('synthEntry').style.display);
  assert('未集齐时重铸入口隐藏', v === 'none', v);
  await page.close();
}

await browser.close();
console.log('DONE');
