import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

/* 月夜戏台新版 UI：搭档江湖 (dang) + 入口站 (hub) 验收（断云，不碰云库） */
const STAGE = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/_upg/ui20261229/stage';
const SHOTS = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/_upg/ui20261229/shots';
fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const hostOf = { dang: 'dangjianghu.app.workbuddy.host', hub: 'xiaolin-hub.app.workbuddy.host' };
const scOf = { dang: 'FT5CDK2BB6', hub: 'FHTOONP6YH' };
const results = [];
const ok = (name, cond, extra = '') => { results.push([cond ? 'PASS' : 'FAIL', name, extra]); console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? '  ' + extra : '')); };
const shot = async (page, name) => { try { await page.screenshot({ path: path.join(SHOTS, name), timeout: 8000 }); } catch (e) {} };

const browser = await chromium.launch();
async function open(site, w = 390, h = 844, mobile = true) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
  await ctx.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === hostOf[site]) {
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
  page.setDefaultTimeout(8000);
  await page.goto(`https://${hostOf[site]}/?sharecode=${scOf[site]}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(1300);
  return { ctx, page };
}

/* ================= dang ================= */
{
  const { ctx, page } = await open('dang');
  const init = await page.evaluate(() => ({
    cu: document.querySelector('#cuNum')?.textContent,
    tabs: [...document.querySelectorAll('#tabs [data-t]')].map((b) => b.textContent.trim()),
    hasCloud: typeof DANG_CLOUD !== 'undefined',
    cfg: (typeof CLOUD_CONFIG !== 'undefined' && CLOUD_CONFIG) || (typeof DANG_CLOUD !== 'undefined' && DANG_CLOUD.url) || null,
    pairs: [...document.querySelectorAll('[data-pk]')].length,
  }));
  ok('dang 加载：标题/杵数/底部导航存在且无 JS 报错', init.cu !== null && init.cu !== '' && init.tabs.length >= 6 && page._errs.length === 0, JSON.stringify(init).slice(0, 220) + ' errs=' + page._errs.slice(0, 2).join('|'));
  ok('dang 云配置对象仍在（cloud-config 未被改动）', init.hasCloud, 'DANG_CLOUD=' + init.hasCloud);

  /* 首次遮罩/引导全部关掉 */
  for (let i = 0; i < 6; i++) {
    const acted = await page.evaluate(async () => {
      const click = (sel) => { const e = document.querySelector(sel); if (e && e.offsetParent !== null) { e.click(); return true; } return false; };
      if (document.querySelector('#guide.on') && click('#gSkip')) return 'guide';
      if (click('#opClose')) return 'opClose';
      if (click('#okBtn')) return 'okBtn';
      if (click('#opBack')) return 'opBack';
      if (click('#codexClose')) return 'codexClose';
      return '';
    });
    if (!acted) break;
    await page.waitForTimeout(350);
  }
  await page.waitForTimeout(300);
  await shot(page, 'dang_new_390_home.png');

  /* 开包：取消不扣杵 */
  const clickSel = async (sel) => { const el = page.locator(sel).first(); if (!(await el.count())) return false; await el.click({ force: true, timeout: 3000 }).catch(() => {}); await page.waitForTimeout(500); return true; };
  const cuNow = () => page.evaluate(() => document.querySelector('#cuNum')?.textContent || '');
  const before = await cuNow();
  ok('dang 有开包按钮（开包 · 1 杵）', await page.locator('[data-do="draw"]').count() > 0);
  await clickSel('[data-do="draw"]');
  await page.waitForTimeout(500);
  await shot(page, 'dang_new_390_open.png');
  const mask1 = await page.evaluate(() => ({ on: !!document.querySelector('#openMask.on'), hint: document.querySelector('#opHint')?.textContent?.trim().slice(0, 40) || '', close: !!document.querySelector('#opClose') }));
  ok('dang 点开包进入撕包层（#openMask.on 且含提示）', mask1.on && mask1.hint.length > 0, JSON.stringify(mask1));
  await clickSel('#opClose');
  await page.waitForTimeout(700);
  const afterCancel = await cuNow();
  ok('dang 开包取消不扣杵', afterCancel === before, before + '->' + afterCancel);

  /* 真开一包：扣 1 杵，结果落盘 */
  await clickSel('[data-do="draw"]');
  await clickSel('#opHint');
  await page.waitForTimeout(1800);
  await shot(page, 'dang_new_390_reveal.png');
  const afterOpen = await cuNow();
  ok('dang 真开一包扣 1 杵', Number(afterOpen) === Number(before) - 1, before + '->' + afterOpen);
  await clickSel('#opBack');
  await page.waitForTimeout(600);
  /* 关掉可能的结果/升级弹层 */
  for (let i = 0; i < 4; i++) { const c = await page.evaluate(() => { const b = document.querySelector('#opBack'); if (b && b.offsetParent !== null) { b.click(); return 1; } const l = document.querySelector('#lvOk'); if (l && l.offsetParent !== null) { l.click(); return 2; } return 0; }); if (!c) break; await page.waitForTimeout(350); }

  /* 刷新后杵数与存档留存 */
  const savedBefore = await page.evaluate(() => ({ cu: document.querySelector('#cuNum')?.textContent, local: !!localStorage.getItem('DANG_SAVE_V1') }));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  for (let i = 0; i < 4; i++) { await page.evaluate(() => { document.querySelector('#opClose')?.offsetParent && document.querySelector('#opClose').click(); document.querySelector('#guide.on') && document.querySelector('#gSkip')?.click(); }); await page.waitForTimeout(250); }
  const savedAfter = await page.evaluate(() => document.querySelector('#cuNum')?.textContent);
  ok('dang 刷新后存档留存（杵数不回涨）', savedAfter === afterOpen, `${afterOpen} -> ${savedAfter}`);

  /* 图鉴 */
  await clickSel('[data-do="mCodex"]');
  await page.waitForTimeout(800);
  const codex = await page.evaluate(() => { const c = document.querySelector('#codex'); const cells = document.querySelectorAll('#codexBody .cell, #codexBody [data-k], #codexBody > *').length; return { on: !!c && (c.classList.contains('on') || getComputedStyle(c).display !== 'none'), cells, txt: (document.querySelector('#codexStat')?.textContent || '').trim().slice(0, 40) }; });
  await shot(page, 'dang_new_390_codex.png');
  ok('dang 图鉴可打开且有卡格', codex.on && codex.cells > 0, JSON.stringify(codex));
  const img = await page.evaluate(() => { const ims = [...document.images].filter((i) => (i.getAttribute('src') || '').includes('media/')); return { total: ims.length, loaded: ims.filter((i) => i.complete && i.naturalWidth > 0).length }; });
  ok('dang 图鉴卡图加载', img.total > 0 && img.loaded > 0, JSON.stringify(img));
  await clickSel('#codexClose');
  await page.waitForTimeout(400);

  /* 换卡台 */
  await clickSel('[data-t="swap"]');
  await page.waitForTimeout(1200);
  const swap = await page.evaluate(() => ({ txt: (document.querySelector('#main')?.innerText || document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 120), hit: /换卡|挂单|合璧/.test(document.body.innerText) }));
  await shot(page, 'dang_new_390_swap.png');
  ok('dang 换卡台可打开', swap.hit, swap.txt);
  await clickSel('[data-t="pack"]');
  await page.waitForTimeout(500);

  /* 选搭档抽屉 */
  await clickSel('[data-do="packs"]');
  await page.waitForTimeout(600);
  const pk = await page.evaluate(() => ({ n: document.querySelectorAll('[data-pk]').length, txt: document.body.innerText.replace(/\s+/g, ' ').slice(0, 60) }));
  ok('dang 选搭档面板可打开（列出搭档）', pk.n > 0, 'pairs=' + pk.n);
  await clickSel('#opClose'); await clickSel('#opBack');
  await page.waitForTimeout(300);
  ok('dang 全流程无 JS 报错', page._errs.length === 0, page._errs.slice(0, 3).join(' | ') || 'none');
  await ctx.close();

  /* 手机适配 */
  for (const [w, h, mob] of [[360, 640, true], [844, 390, false]]) {
    const o = await open('dang', w, h, mob);
    await o.page.waitForTimeout(600);
    const info = await o.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, head: !!document.querySelector('header'), nav: !!document.querySelector('#tabs') && document.querySelector('#tabs').getBoundingClientRect().bottom <= innerHeight + 1, main: !!document.querySelector('#main') }));
    await shot(o.page, `dang_new_${w}x${h}.png`);
    ok(`dang ${w}x${h} 适配：无横向溢出、头/底栏在屏内、无报错`, info.sw <= info.iw + 1 && info.head && info.nav && info.main && o.page._errs.length === 0, JSON.stringify(info) + ' errs=' + o.page._errs.slice(0, 2).join('|'));
    await o.ctx.close();
  }
}

/* ================= hub ================= */
{
  for (const [w, h, mob] of [[390, 844, true], [1366, 844, false]]) {
    const { ctx, page } = await open('hub', w, h, mob);
    await page.waitForTimeout(800);
    const info = await page.evaluate(() => ({
      title: document.title,
      sw: document.documentElement.scrollWidth, iw: window.innerWidth,
      links: [...document.querySelectorAll('nav a')].map((a) => a.getAttribute('href')),
      svgs: [...document.images].map((i) => [i.getAttribute('src'), i.complete && i.naturalWidth > 0, i.naturalWidth]),
      canvas: (() => { const c = document.getElementById('operaSky'); return c ? [c.width, c.height] : null; })(),
      symbols: [...document.querySelectorAll('[data-symbol]')].filter((e) => e.innerHTML.trim().length > 0).length,
    }));
    await shot(page, `hub_new_${w}.png`);
    ok(`hub ${w} 无横向溢出`, info.sw <= info.iw + 1, `sw=${info.sw} iw=${info.iw}`);
    const want = ['https://xiaolin-cards.app.workbuddy.host/?sharecode=6DRUXKP7GH', 'https://guyun-cards.app.workbuddy.host/?sharecode=2F6KT6XEQY', 'https://dangjianghu.app.workbuddy.host/?sharecode=FT5CDK2BB6'];
    ok(`hub ${w} 三个入口链接与分享码正确`, info.links.length === 3 && want.every((u) => info.links.includes(u)), info.links.join(' , '));
    ok(`hub ${w} 三张馆图 SVG 解码成功`, info.svgs.length >= 3 && info.svgs.every((s) => s[1]), JSON.stringify(info.svgs));
    ok(`hub ${w} 夜景 canvas 已绘制且图标已注入`, info.canvas && info.canvas[0] > 0 && info.canvas[1] > 0 && info.symbols >= 3, JSON.stringify(info.canvas) + ' symbols=' + info.symbols);
    if (w === 390) {
      let opened = 0;
      for (const id of ['cloud', 'news']) {
        await page.locator(`[data-window="${id}"]`).first().click({ force: true }).catch(() => {});
        await page.waitForTimeout(400);
        const isOpen = await page.evaluate((i) => !!document.getElementById(i)?.open, id);
        if (isOpen) { opened++; await page.evaluate((i) => { const d = document.getElementById(i); const f = d.querySelector('form'); if (f) f.submit(); else d.close(); }, id); await page.waitForTimeout(300); }
      }
      ok('hub 390 存档指南/公告弹窗可开关', opened === 2, 'opened=' + opened);
      const txt = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 200));
      ok('hub 390 文案含三馆与新站说明', /笑林集卡/.test(txt) && /鼓韵集卡/.test(txt) && /搭档江湖/.test(txt), txt.slice(0, 120));
      ok('hub 无 JS 报错', page._errs.length === 0, page._errs.slice(0, 3).join(' | ') || 'none');
    }
    await ctx.close();
  }
  /* review.html 仍可访问 */
  const { ctx, page } = await open('hub', 390, 844);
  await page.goto(`https://${hostOf.hub}/review.html?sharecode=${scOf.hub}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  ok('hub review.html 可访问且无报错', (await page.title()).length > 0 && page._errs.length === 0, (await page.title()) + ' errs=' + page._errs.slice(0, 2).join('|'));
  await ctx.close();
}

console.log(`\n===== SUMMARY: ${results.filter(r => r[0] === 'PASS').length} PASS, ${results.filter(r => r[0] === 'FAIL').length} FAIL =====`);
await browser.close();
