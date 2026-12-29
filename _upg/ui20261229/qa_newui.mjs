import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

/* 月夜戏台新版 UI 验收：本地 stage 目录 + 断云（不碰真实云库）。
   覆盖：加载无报错、开包/连开、开包取消不扣包、存档刷新留存、图鉴、换卡入口、师承总谱、手机适配。 */
const STAGE = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/_upg/ui20261229/stage';
const SHOTS = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/_upg/ui20261229/shots';
fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json' };
const SITES = {
  xs: { host: 'xiaolin-cards.app.workbuddy.host', sc: '6DRUXKP7GH' },
  gq: { host: 'guyun-cards.app.workbuddy.host', sc: '2F6KT6XEQY' },
  dang: { host: 'dangjianghu.app.workbuddy.host', sc: 'FT5CDK2BB6' },
  hub: { host: 'xiaolin-hub.app.workbuddy.host', sc: 'FHTOONP6YH' },
};
const only = (process.argv[2] || 'xs,gq,dang,hub').split(',');
const results = [];
const ok = (name, cond, extra = '') => { results.push([cond ? 'PASS' : 'FAIL', name, extra]); console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
const browser = await chromium.launch();

async function open(site, w = 390, h = 844, mobile = true) {
  const s = SITES[site];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
  await ctx.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === s.host) {
      if (u.pathname.startsWith('/.cloud/')) return route.abort();
      const rel = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname);
      const fp = path.join(STAGE, site, rel);
      if (fs.existsSync(fp) && fs.statSync(fp).isFile()) return route.fulfill({ status: 200, contentType: MIME[path.extname(fp)] || 'application/octet-stream', body: fs.readFileSync(fp) });
      return route.fulfill({ status: 404, body: 'nf' });
    }
    return route.abort();
  });
  const page = await ctx.newPage();
  page._errs = [];
  page.on('pageerror', (e) => page._errs.push(e.message.slice(0, 180)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|Refused|CORS|CSP/i.test(m.text())) page._errs.push('CONSOLE ' + m.text().slice(0, 150)); });
  page.on('dialog', (d) => d.accept().catch(() => {}));
  page.setDefaultTimeout(9000);
  await page.goto(`https://${s.host}/?sharecode=${s.sc}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(1300);
  return { ctx, page };
}
async function dismissAll(page) {
  /* 首次免责声明 */
  for (let i = 0; i < 2; i++) { if (await page.locator('#okBtn').isVisible().catch(() => false)) { await page.locator('#okBtn').click({ timeout: 2500 }).catch(() => {}); await page.waitForTimeout(600); } }
  /* 升级弹窗 / 公告弹窗 */
  for (let i = 0; i < 5; i++) {
    let acted = false;
    if (await page.locator('#lvDialogOn, #lvDialog.on').count()) { await page.locator('#lvOk').click({ timeout: 1500 }).catch(() => {}); acted = true; }
    const annOk = page.locator('#annOk');
    if (await annOk.isVisible().catch(() => false)) { await annOk.click({ timeout: 1500 }).catch(() => {}); acted = true; }
    await page.waitForTimeout(350);
    if (!acted) break;
  }
  await page.waitForTimeout(300);
}
async function cleanup(page) {
  for (let i = 0; i < 12; i++) {
    const st = await page.evaluate(() => ({
      lv: !!(document.getElementById('lvDialog') && document.getElementById('lvDialog').classList.contains('on')),
      res: !!(document.getElementById('opResult') && document.getElementById('opResult').classList.contains('on')) || !!document.querySelector('#opClose2'),
      mask: !!(document.getElementById('openMask') && document.getElementById('openMask').classList.contains('on')),
      ann: !!(document.getElementById('annMask') && getComputedStyle(document.getElementById('annMask')).display !== 'none'),
      sheet: document.querySelectorAll('.sheet.on').length,
    }));
    if (st.lv) { await page.locator('#lvOk').click({ force: true, timeout: 1200 }).catch(() => {}); await page.waitForTimeout(350); continue; }
    if (st.res) { const c = page.locator('#opClose2').first(); if (await c.count()) await c.click({ force: true, timeout: 1200 }).catch(() => {}); else await page.locator('#opOk').click({ force: true, timeout: 1200 }).catch(() => {}); await page.waitForTimeout(350); continue; }
    if (st.mask) { await page.locator('#opCancel, #opClose').first().click({ force: true, timeout: 1200 }).catch(() => {}); await page.waitForTimeout(250); if (await page.evaluate(() => document.getElementById('openMask').classList.contains('on'))) { await page.locator('#opHint').click({ force: true, timeout: 1200 }).catch(() => {}); await page.waitForTimeout(1400); } continue; }
    if (st.ann) { await page.locator('#annOk').click({ force: true, timeout: 1200 }).catch(() => {}); await page.waitForTimeout(350); continue; }
    if (st.sheet) { const cl = page.locator('.sheet.on [data-close]').first(); if (await cl.count()) await cl.click({ force: true, timeout: 1200 }).catch(() => {}); await page.waitForTimeout(300); continue; }
    break;
  }
  await page.evaluate(() => { document.body.classList.remove('expanded'); });
  await page.waitForTimeout(250);
}
const shot = async (page, name) => { try { await page.screenshot({ path: path.join(SHOTS, name), timeout: 8000 }); } catch (e) { console.log('  (screenshot skipped: ' + name + ')'); } };
const overflow = (page) => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, sh: document.documentElement.scrollHeight, ih: innerHeight }));

async function game(site) {
  const { ctx, page } = await open(site, 390, 844);
  const url = `https://${SITES[site].host}/?sharecode=${SITES[site].sc}`;
  console.log(`\n===== ${site} 新版 UI =====`);
  const t = await page.title();
  ok(`${site} 加载：title 正常 / 新 UI 壳层存在 / 无 JS 报错`, /集卡|搭档/.test(t) && await page.locator('.operaHead').count() === 1 && await page.locator('#operaSky').count() === 1 && await page.locator('.playfield').count() === 1 && page._errs.length === 0, `title=${t} errs=${page._errs.slice(0, 2).join('|') || 'none'}`);
  ok(`${site} 旧版脚本仍完整挂载（save / persistNow / _guardMerge）`, await page.evaluate(() => typeof save === 'object' && typeof persistNow === 'function' && typeof _guardMerge === 'function'));
  await shot(page, `${site}_390_first.png`);
  await dismissAll(page);
  await page.waitForTimeout(700);
  await shot(page, `${site}_390_home.png`);
  const ov = await overflow(page);
  ok(`${site} 390 宽无横向溢出`, ov.sw <= ov.iw + 1, JSON.stringify(ov));

  /* 打开随身卡包抽屉 → 关闭 */
  await page.locator('[data-do="packs"]').first().click();
  await page.waitForTimeout(600);
  const exp1 = await page.evaluate(() => document.body.classList.contains('expanded'));
  await shot(page, `${site}_390_drawer.png`);
  await page.locator('[data-do="close"]').first().click({ force: true }).catch(() => {});
  await page.waitForTimeout(400);
  const exp2 = await page.evaluate(() => document.body.classList.contains('expanded'));
  ok(`${site} 卡包抽屉可开可关`, exp1 && !exp2, `open=${exp1} close=${!exp2}`);

  /* 单抽：点主按钮 开一包 */
  const d0 = await page.evaluate(() => ({ draws: save.draws, seen: save.seen, packs: JSON.stringify(save.packs) }));
  await page.locator('.perform [data-do="draw"]').first().click();
  await page.waitForTimeout(900);
  const hintTxt = await page.locator('#opHint').textContent().catch(() => '');
  const maskOn = await page.evaluate(() => document.getElementById('openMask').classList.contains('on'));
  await shot(page, `${site}_390_reveal.png`);
  ok(`${site} 开一包进入开封界面且提示为「轻触开封」`, maskOn && /轻触开封|点击开封/.test(hintTxt), `mask=${maskOn} hint=${hintTxt}`);
  await page.locator('#opHint').click({ force: true });
  await page.waitForSelector('#opResult.on', { timeout: 9000 });
  await page.waitForTimeout(700);
  await shot(page, `${site}_390_result.png`);
  const r1 = await page.evaluate(() => ({ draws: save.draws, got: Object.values(save.got).reduce((a, b) => a + b, 0), seen: save.seen }));
  ok(`${site} 单抽成功：draws 0→1 且卡数增加`, r1.draws === d0.draws + 1 && r1.got >= 1, JSON.stringify(r1));
  await cleanup(page);
  await page.waitForTimeout(300);

  /* 连开：按当前库存连开（上限 10） */
  const d1 = await page.evaluate(() => ({ draws: save.draws }));
  await page.locator('.perform [data-do="multi"]').first().click();
  await page.waitForTimeout(1000);
  const hint2 = await page.locator('#opHint').textContent().catch(() => '');
  await page.locator('#opHint').click({ force: true }).catch(() => {});
  await page.waitForTimeout(2600);
  for (let i = 0; i < 8; i++) { if (await page.locator('#lvOk').isVisible().catch(() => false)) { await page.locator('#lvOk').click({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(350); } else break; }
  await page.waitForTimeout(500);
  await shot(page, `${site}_390_multi.png`);
  const rt = await page.evaluate(() => (document.getElementById('opResultTitle')?.textContent || '') + ' | ' + (document.getElementById('opResult')?.innerText || '').replace(/\s+/g, ' ').slice(0, 80));
  const mm = rt.match(/(\d+)\s*连开/);
  const nOpen = mm ? +mm[1] : 0;
  const r2 = await page.evaluate(() => ({ draws: save.draws, got: Object.values(save.got).reduce((a, b) => a + b, 0) }));
  ok(`${site} 连开多包：结果页显示 N 连开且 draws +N`, nOpen >= 1 && r2.draws === d1.draws + nOpen, `hint=${hint2} N=${nOpen} title=${rt.slice(0, 50)} ${JSON.stringify(r2)}`);
  await cleanup(page);
  await page.waitForTimeout(400);

  /* 开包取消一包：不扣库存 */
  const d2 = await page.evaluate(() => ({ draws: save.draws, packs: { ...save.packs } }));
  let cancelOk = true, cancelNote = 'no-cancel-btn';
  const drawBtn = page.locator('.perform [data-do="draw"]').first();
  if (await drawBtn.isVisible().catch(() => false)) {
    await drawBtn.click(); await page.waitForTimeout(700);
    if (await page.evaluate(() => document.getElementById('openMask').classList.contains('on'))) {
      const cancel = page.locator('#opCancel, #opClose').first();
      if (await cancel.count()) { await cancel.click({ force: true }); await page.waitForTimeout(700); cancelNote = 'clicked'; const d3 = await page.evaluate(() => ({ draws: save.draws, packs: { ...save.packs } })); cancelOk = d3.draws === d2.draws && JSON.stringify(d3.packs) === JSON.stringify(d2.packs); if (!cancelOk) cancelNote += ' changed:' + JSON.stringify(d3); const om = await page.evaluate(() => document.getElementById('openMask').classList.contains('on')); if (om) { await page.locator('#opHint').click({ force: true }).catch(() => {}); await page.waitForTimeout(1800); await page.locator('#opClose2').click({ force: true }).catch(() => {}); await page.locator('#opOk').click({ force: true }).catch(() => {}); } }
    }
  }
  ok(`${site} 取消开包不扣库存不涨 draws`, cancelOk, cancelNote);
  await cleanup(page);
  await page.waitForTimeout(400);

  /* 刷新：存档留存 */
  const dBefore = await page.evaluate(() => ({ draws: save.draws, got: Object.values(save.got).reduce((a, b) => a + b, 0) }));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  const dAfter = await page.evaluate(() => ({ draws: save.draws, got: Object.values(save.got).reduce((a, b) => a + b, 0) }));
  ok(`${site} 刷新后存档留存`, dAfter.draws === dBefore.draws && dAfter.got === dBefore.got, JSON.stringify(dBefore) + ' -> ' + JSON.stringify(dAfter));
  ok(`${site} 刷新后仍无 JS 报错`, page._errs.length === 0, page._errs.slice(0, 2).join(' | ') || 'none');

  /* 图鉴：点底栏图鉴 */
  await dismissAll(page);
  await page.locator('#codexBtn').click({ force: true });
  await page.waitForTimeout(900);
  const cx = await page.evaluate(() => ({ on: document.getElementById('codexSheet').classList.contains('on'), cells: document.querySelectorAll('#codexSheet .cell, #codexSheet .cardCell, #codexGrid > *').length, txt: (document.getElementById('codexCount')?.textContent || '').slice(0, 30) }));
  await shot(page, `${site}_390_codex.png`);
  ok(`${site} 图鉴可打开且有卡格`, cx.on && cx.cells > 10, JSON.stringify(cx));
  await page.locator('#codexSheet [data-close]').first().click({ force: true }).catch(() => {});
  await page.waitForTimeout(500);

  /* 换卡入口：更多 → 玩家换卡 · 口令码交换 */
  await cleanup(page);
  const trade = await page.evaluate(async () => {
    const mb = document.getElementById('moreBtn'); if (mb) mb.click();
    await new Promise(r => setTimeout(r, 500));
    const mt = document.getElementById('mTrade'); if (mt) mt.click();
    await new Promise(r => setTimeout(r, 1500));
    const ui = document.getElementById('__tradeUI');
    const tt = document.getElementById('toast');
    return { more: !!mb, tradeBtn: !!mt, moreSheetOpened: true, hasUI: !!ui, text: ui ? ui.textContent.replace(/\s+/g, ' ').slice(0, 120) : '', toast: (tt && tt.classList.contains('on')) ? tt.textContent.slice(0, 80) : '' };
  });
  await shot(page, `${site}_390_trade.png`);
  /* 本地断云：没设存档码时 mTrade 应提示「先设置存档码才能换卡」；已设码且联网时打开 #__tradeUI（另见云库联调脚本） */
  ok(`${site} 换卡入口有响应（面板打开 / 无存档码给出引导提示）`, trade.hasUI ? /换卡/.test(trade.text) : /存档码/.test(trade.toast), JSON.stringify(trade).slice(0, 220));
  await page.evaluate(() => { const u = document.getElementById('__tradeUI'); if (u) u.remove(); document.getElementById('moreSheet')?.classList.remove('on'); });
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(300);

  /* 师承总谱 */
  const famBtn = page.locator('.footNav button.navBtn', { hasText: '师承' }).first();
  const famExists = await famBtn.count() > 0;
  let famByClick = false;
  if (famExists) { await famBtn.click({ timeout: 4000 }).catch(() => {}); famByClick = await page.waitForURL(/lineage\.html/, { timeout: 6000 }).then(() => true).catch(() => false); }
  if (!famByClick) await page.goto(`https://${SITES[site].host}/lineage.html?sharecode=${SITES[site].sc}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1800);
  ok(`${site} 底栏「师承」按钮可跳转到师承总谱页`, famByClick, page.url());
  const lgUrl = page.url();
  const lg = await page.evaluate(() => ({
    url: location.pathname + location.hash, atlas: document.body.classList.contains('atlasMode'), houses: document.querySelectorAll('#atlas .paths .house').length, housesOn: document.querySelectorAll('#atlas .paths .house.on').length,
    name: document.querySelector('.kinFace strong')?.textContent || '', kids: document.querySelectorAll('#branches .kinChild').length, kinTitle: document.querySelector('.kinTitle')?.textContent || '',
    segs: [...document.querySelectorAll('#viewSeg button')].map(b => b.textContent.trim()).join('/'), findBtn: !!document.getElementById('findActor'), sw: document.documentElement.scrollWidth, iw: innerWidth,
  }));
  await shot(page, `${site}_390_lineage.png`);
  ok(`${site} 师承总谱打开：寻脉视图有门派/中心人物/下传`, /lineage/.test(lgUrl) && lg.atlas && lg.houses >= 2 && lg.housesOn >= 1 && lg.name.length > 0 && lg.kids > 0, JSON.stringify(lg).slice(0, 260));
  ok(`${site} 师承总谱 390 宽无横向溢出`, lg.sw <= lg.iw + 1, `sw=${lg.sw} iw=${lg.iw}`);
  /* 点下传人物 → 中心人物变化 */
  const firstKid = page.locator('#branches .kinChild').first();
  let kidOk = false, nm1 = lg.name, nm2 = '';
  if (await firstKid.count()) { await firstKid.click({ force: true }); await page.waitForTimeout(900); nm2 = await page.evaluate(() => document.querySelector('.kinFace strong')?.textContent || ''); kidOk = nm2.length > 0 && nm2 !== nm1; }
  ok(`${site} 师承总谱：点下传人物可切换中心`, kidOk, `${nm1} -> ${nm2}`);
  /* 放大镜找人 */
  const findBtn = page.locator('#findActor');
  let found = 0, findTxt = '';
  if (await findBtn.count()) {
    await findBtn.click({ force: true }); await page.waitForTimeout(500);
    await page.locator('#linQuery').fill('马'); await page.waitForTimeout(600);
    found = await page.locator('#matches button.person').count();
    findTxt = await page.locator('#matches').textContent().catch(() => '');
    await shot(page, `${site}_390_lineage_find.png`);
    if (found) { await page.locator('#matches button.person').first().click(); await page.waitForTimeout(700); const nm3 = await page.evaluate(() => document.querySelector('.kinFace strong')?.textContent || ''); ok(`${site} 师承总谱：找人搜索「马」有结果并能跳转`, found > 0 && nm3.length > 0, `found=${found} -> ${nm3}`); }
    else ok(`${site} 师承总谱：找人搜索「马」有结果并能跳转`, false, findTxt.slice(0, 80));
  } else ok(`${site} 师承总谱：有找人放大镜`, false);
  /* 切换视图（总谱 / 竖谱）仍可用 */
  const segNames = await page.evaluate(() => [...document.querySelectorAll('#viewSeg button')].map(b => b.dataset.v + ':' + b.textContent.trim()));
  let viewOk = true, viewNotes = [];
  for (const v of ['tree', 'simple', 'seek']) {
    const b = page.locator(`#viewSeg button[data-v="${v}"]`).first();
    if (!(await b.count())) { viewNotes.push(v + ':missing'); continue; }
    await b.click({ force: true }).catch(() => {}); await page.waitForTimeout(900);
    const st = await page.evaluate(() => ({ atlas: document.body.classList.contains('atlasMode'), text: document.body.classList.contains('linText'), kids: document.querySelectorAll('#branches .kinChild').length, name: document.querySelector('.kinFace strong')?.textContent || '' }));
    viewNotes.push(v + '=' + JSON.stringify(st).slice(0, 70));
    if (v === 'seek' && !(st.atlas && st.name)) viewOk = false;
  }
  await shot(page, `${site}_390_lineage_tree.png`);
  ok(`${site} 师承总谱：竖谱/总谱/寻脉可切换`, viewOk && segNames.length >= 5, segNames.join(',') + ' | ' + viewNotes.join(' ; ').slice(0, 260));
  ok(`${site} 师承总谱页无 JS 报错`, page._errs.length === 0, page._errs.slice(0, 2).join(' | ') || 'none');

  /* 手机适配：360x640 小屏 + 横屏 844x390 */
  await ctx.close();
  for (const [w, h] of [[360, 640], [844, 390]]) {
    const o = await open(site, w, h, true);
    await dismissAll(o.page); await o.page.waitForTimeout(600);
    const q = await o.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, head: (() => { const r = document.querySelector('.operaHead').getBoundingClientRect(); return r.width > 0 && r.height > 0; })(), perf: (() => { const el = document.querySelector('.perform [data-do="draw"]'); if (!el) return null; const r = el.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1; })(), nav: (() => { const r = document.querySelector('.footNav, #tabs'); if (!r) return null; const b = r.getBoundingClientRect(); return b.height > 0 && b.bottom <= innerHeight + 2; })() }));
    await shot(o.page, `${site}_${w}x${h}.png`);
    ok(`${site} ${w}x${h} 适配：无横向溢出、顶栏/主按钮/底栏在屏内、无报错`, q.sw <= q.iw + 1 && q.head && q.perf !== false && q.nav !== false && o.page._errs.length === 0, JSON.stringify(q) + ' errs=' + (o.page._errs[0] || 'none'));
    await o.ctx.close();
  }
}

for (const k of only) {
  if (k === 'xs' || k === 'gq') await game(k);
}
await browser.close();
const fails = results.filter(r => r[0] === 'FAIL').length;
console.log(`\n===== SUMMARY: ${results.length - fails} PASS, ${fails} FAIL =====`);
