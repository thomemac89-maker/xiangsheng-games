import { createRequire } from 'module';
const require2 = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require2('playwright-core');

const BASE = 'http://127.0.0.1:8931/index.html';
const results = [];
const t = (name, ok, extra = '') => { results.push([ok ? 'PASS' : 'FAIL', name, extra]); };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));

// ---------- Part 1: 公告 + 新档 + 概率档位 ----------
await page.goto(BASE); await page.waitForTimeout(2000);
t('1.1 无JS错误(首次加载)', errors.length === 0, errors.join('; '));

const annVisible = await page.evaluate(() => document.getElementById('annMask').style.display !== 'none');
t('1.2 v9.19更新公告弹出', annVisible);
if (annVisible) { await page.click('#annOk'); await page.waitForTimeout(300); }

await page.evaluate(() => localStorage.setItem('_dis', '1'));
await page.reload(); await page.waitForTimeout(2000);
const annGone = await page.evaluate(() => document.getElementById('annMask').style.display === 'none');
t('1.3 公告只弹一次', annGone);

const oddsT = await page.evaluate(() => ({
  l1: odds(1).SSR, l100: odds(100).SSR, l500: odds(500).SSR, l999: odds(999).SSR,
  l501: odds(501).SSR, lv: save.lv, keyver: save.__lvver, lvver: save.__lvver
}));
const near=(a,b)=>Math.abs(a-b)<1e-9;
t('1.4 概率100级一档', near(oddsT.l1,0.03) && near(oddsT.l100,0.35) && near(oddsT.l500,1.63) && near(oddsT.l501,1.63) && near(oddsT.l999,1.63), JSON.stringify(oddsT));

// ---------- Part 2: 老存档缩级迁移 ----------
// 写入老档 lv3000/exp0，随后置空 setItem 防 pagehide 覆盖
await page.evaluate(() => {
  localStorage.setItem('xs_cards_v4', JSON.stringify({ lv: 3000, exp: 0, got: { 'actor:岳云鹏': 2 }, draws: 5000 }));
  const real = localStorage.setItem.bind(localStorage);
  localStorage.setItem = () => {};
  window.__restore = real;
});
await page.reload(); await page.waitForTimeout(2000);
const mig = await page.evaluate(() => ({ lv: save.lv, exp: save.exp, lvver: save.__lvver, got: save.got['actor:岳云鹏'] }));
t('2.1 lv3000→429', mig.lv === 429, JSON.stringify(mig));
t('2.2 存档卡保留', mig.got === 2);
t('2.3 __lvver=2', mig.lvver === 2);

// 再 reload 确认幂等（不再二次迁移）
await page.evaluate(() => { const r = window.__restore; if (r) { localStorage.setItem = r; } });
await page.reload(); await page.waitForTimeout(2000);
const mig2 = await page.evaluate(() => ({ lv: save.lv, lvver: save.__lvver }));
t('2.4 迁移幂等', mig2.lv === 429, JSON.stringify(mig2));

// ---------- Part 3: overrides 端到端（测试行随后立即删除） ----------
const rpc = (name, args) => page.evaluate(([n, a]) => cloud.database.rpc(n, a), [name, args]);

// 3a 上新测试卡
let r = await rpc('xs_ov_set', { p_secret: 'jiachi2026', p_kind: 'add', p_okey: '', p_row: { n: 'ZZ测试卡919', rare: 'R', desc: '这是v919测试卡', region: '测试' }, p_fb_id: null, p_note: '临时测试' });
const addId = r.data;
t('3.1 ov_set上新成功', !!addId, JSON.stringify(r.data ?? r.error));

await page.reload(); await page.waitForTimeout(2500);
const hasNew = await page.evaluate(() => { const c = ALL.find(x => x.key === 'actor:ZZ测试卡919'); return c ? { name: c.name, rare: c.rare, desc: c.data[5] } : null; });
t('3.2 新卡实时生效', !!hasNew, JSON.stringify(hasNew));

// 3b 改名迁移：预置 got 后再改名
await page.evaluate(() => {
  save.got['actor:ZZ测试卡919'] = 3; persistNow();
  const real = localStorage.setItem.bind(localStorage);
  localStorage.setItem = () => {}; window.__restore = real;
});
r = await rpc('xs_ov_set', { p_secret: 'jiachi2026', p_kind: 'actor', p_okey: 'actor:ZZ测试卡919', p_row: { n: 'ZZ测试卡919改', rare: 'SR', desc: '改名后的介绍' }, p_fb_id: null, p_note: '改名测试' });
const renameId = r.data;
await page.evaluate(() => { const rr = window.__restore; if (rr) localStorage.setItem = rr; });
await page.reload(); await page.waitForTimeout(2500);
const ren = await page.evaluate(() => {
  const c = ALL.find(x => x.name === 'ZZ测试卡919改');
  return { found: !!c, key: c && c.key, rare: c && c.rare, gotOld: save.got['actor:ZZ测试卡919'], gotNew: save.got['actor:ZZ测试卡919改'], ovrn: (save._ovrn || []).length };
});
t('3.3 改名生效', ren.found && ren.key === 'actor:ZZ测试卡919改', JSON.stringify(ren));
t('3.4 改名自动迁移存档计数', ren.gotOld === undefined && ren.gotNew === 3, JSON.stringify(ren));
t('3.5 评级覆盖SR', ren.rare === 'SR');

// 3c 清理测试行
await rpc('xs_ov_del', { p_secret: 'jiachi2026', p_id: addId });
await rpc('xs_ov_del', { p_secret: 'jiachi2026', p_id: renameId });
await page.reload(); await page.waitForTimeout(2500);
const cleaned = await page.evaluate(() => !ALL.some(x => String(x.name).startsWith('ZZ测试卡')));
t('3.6 测试改动已撤销清理', cleaned);

// ---------- Part 4: 审核台编辑器 UI ----------
await page.goto(BASE + '#admin'); await page.reload(); await page.waitForTimeout(1500);
await page.fill('#aKey', 'jiachi2026'); await page.click('#aKeyBtn'); await page.waitForTimeout(2500);
const adm = await page.evaluate(() => ({
  ovStat: document.getElementById('aOvStat').textContent,
  anyInput: !!document.getElementById('aOvAny'),
  cloudRows: document.querySelectorAll('#aCloudList .aitem').length
}));
t('4.1 审核台加载(实时改动面板)', adm.anyInput && adm.ovStat.includes('累计'), JSON.stringify(adm));

// 任意卡查找 → 编辑器
await page.fill('#aOvAny', '朱绍文'); await page.click('#aOvAnyBtn'); await page.waitForTimeout(400);
const hitCnt = await page.evaluate(() => document.querySelectorAll('#aOvAnyList button').length);
t('4.2 任意卡查找命中', hitCnt > 0, 'hits=' + hitCnt);
await page.evaluate(() => { document.querySelectorAll('#aOvAnyList button')[0].click(); });
await page.waitForTimeout(400);
const ed = await page.evaluate(() => ({
  open: document.getElementById('ovEditor').style.display === 'block',
  hasName: !!document.getElementById('ov_n'),
  hasDesc: !!document.getElementById('ov_desc'),
  rareChips: document.querySelectorAll('#ovRareChips .fchip').length,
  hasDel: !!document.getElementById('ovDel'),
  hasGo: !!document.getElementById('ovGo')
}));
t('4.3 编辑器打开且字段齐全', ed.open && ed.hasName && ed.hasDesc && ed.rareChips >= 6 && ed.hasDel && ed.hasGo, JSON.stringify(ed));
await page.evaluate(() => document.getElementById('ovCancel').click());

t('Z 无JS错误(全程)', errors.length === 0, errors.slice(0, 3).join('; '));

console.log(results.map(x => x.join(' | ')).join('\n'));
const fails = results.filter(x => x[0] === 'FAIL').length;
console.log(fails ? `\n*** ${fails} FAIL ***` : '\nALL GREEN');
await browser.close();
process.exit(fails ? 1 : 0);
