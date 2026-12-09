import { createRequire } from 'module';
const require2 = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require2('playwright-core');

const BASE = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const results = [];
const t = (name, ok, extra = '') => { results.push([ok ? 'PASS' : 'FAIL', name, extra]); };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' })).newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));

await page.goto(BASE); await page.waitForTimeout(3500);
t('L1 无JS错误', errors.length === 0, errors.slice(0, 2).join('; '));
const ann = await page.evaluate(() => document.getElementById('annMask') && document.getElementById('annMask').style.display !== 'none');
t('L2 更新公告弹出', ann);
if (ann) { await page.click('#annOk'); await page.waitForTimeout(300); }
const core = await page.evaluate(() => ({
  lv: save.lv, actors: ACTORS.length, total: ALL.length,
  odds500: odds(500).SSR, ov: OVR.length, ver: document.querySelector('#ruleSheet h2 span').textContent
}));
t('L3 版本v9.19', core.ver === 'v9.19', JSON.stringify(core));
t('L4 卡池正常', core.actors === 881 && core.total > 1200, JSON.stringify({ a: core.actors, t: core.total }));
t('L5 overrides拉取成功', core.ov === 0, 'ov=' + core.ov);

// 审核台线上可用
await page.goto(BASE + '#admin'); await page.reload(); await page.waitForTimeout(2500);
await page.fill('#aKey', 'jiachi2026'); await page.click('#aKeyBtn'); await page.waitForTimeout(3000);
const adm = await page.evaluate(() => ({
  ov: document.getElementById('aOvStat').textContent,
  any: !!document.getElementById('aOvAny'),
  rows: document.querySelectorAll('#aCloudList .aitem').length,
  editBtns: [...document.querySelectorAll('#aCloudList button')].filter(b => b.textContent.includes('编辑发布')).length
}));
t('L6 审核台+改动面板', adm.any && adm.ov.includes('累计') && adm.rows > 0 && adm.editBtns > 0, JSON.stringify(adm));

// 编辑器打开（线上真实数据）
await page.fill('#aOvAny', '常贵田'); await page.click('#aOvAnyBtn'); await page.waitForTimeout(500);
await page.evaluate(() => { const b = document.querySelector('#aOvAnyList button'); if (b) b.click(); });
await page.waitForTimeout(600);
const ed = await page.evaluate(() => ({
  open: document.getElementById('ovEditor').style.display === 'block',
  name: document.getElementById('ov_n') && document.getElementById('ov_n').value,
  descLen: document.getElementById('ov_desc') ? document.getElementById('ov_desc').value.length : 0
}));
t('L7 线上编辑器可用', ed.open && ed.name === '常贵田' && ed.descLen > 5, JSON.stringify(ed));

t('Z 线上全程无JS错误', errors.length === 0, errors.slice(0, 2).join('; '));
console.log(results.map(x => x.join(' | ')).join('\n'));
console.log(results.some(x => x[0] === 'FAIL') ? '\n*** FAIL ***' : '\nALL GREEN');
await browser.close();
process.exit(results.some(x => x[0] === 'FAIL') ? 1 : 0);
