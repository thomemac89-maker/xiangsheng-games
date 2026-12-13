import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');

const URL = 'http://127.0.0.1:8901/index.html';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('pageerror: ' + e.message));
p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

const LS = 'DANG_HJ_V3';

// 预置存档：p001 已合璧还留着半边；a483（已下架）残留半边；p005 正常半边
await ctx.addInitScript(([ls]) => {
  localStorage.setItem(ls, JSON.stringify({
    v: 3, cu: 40, fulls: { p001: 1 }, halfs: { p001_b: 1, a483_b: 1, p005_a: 1 },
    offers: {}, rr: {}, pk: {}, dry: {}, dt: {}, log: [], nf: 0, ms: 0, day: '',
    ann: 'ann-v12', gd: 1, st: { op: 1, of: 0, sw: 0, hb: 1, how: 1, gd: 1, sd: 0 }, ach: {}, bp: 'v11'
  }));
}, [LS]);

await p.goto(URL, { waitUntil: 'load' });
await p.waitForTimeout(600);

// 1) 半边页
await p.click('#tabs button[data-t="half"]');
await p.waitForTimeout(300);
const halfs = await p.evaluate(() => Object.keys(window.__qa.state().halfs));
const halfText = await p.$eval('#main', el => el.innerText.replace(/\s+/g, ' '));
console.log('1) 半边页残留清理 ->', JSON.stringify(halfs), '| 文案:', halfText.slice(0, 60));

// 2) 假云：offer 返回 done，看是否自愈成整卡
await p.evaluate(() => {
  DANG_CLOUD.isOn = () => true;
  DANG_CLOUD.mine = () => Promise.resolve({ ok: true, mine: [], done: [] });
  DANG_CLOUD.sync = () => Promise.resolve({ ok: true });
  DANG_CLOUD.offer = () => Promise.resolve({ ok: false, code: 'done' });
  window.__qa.offer('p005', 'a');
});
await p.waitForTimeout(400);
const box = await p.evaluate(() => {
  const d = document.querySelector('#mask .dlg');
  return { on: document.querySelector('#mask').classList.contains('on'), txt: d ? d.innerText.replace(/\s+/g, ' ').slice(0, 50) : '' };
});
const st = await p.evaluate(() => ({ full: !!window.__qa.state().fulls.p005, half: Object.keys(window.__qa.state().halfs) }));
console.log('2) done 自愈 ->', JSON.stringify(box), JSON.stringify(st));

// 3) 换卡台 + 拉黑
await p.evaluate(() => {
  window.__close();
  DANG_CLOUD.board = () => Promise.resolve({
    ok: true, open: [
      { id: 11, cid: 'p005', side: 'b', uid: 'uAAA', nick: '甲' },
      { id: 12, cid: 'p006', side: 'b', uid: 'uBBB', nick: '乙' }
    ]
  });
  document.querySelector('#tabs button[data-t="swap"]').click();
});
await p.waitForTimeout(500);
const before = await p.$$eval('#boardList .pitem', els => els.length);
const blkBtn = await p.$eval('#boardList .pitem .pblk', el => el.textContent);
await p.click('#boardList .pitem .pblk');
await p.waitForTimeout(200);
await p.click('#blkOk');
await p.waitForTimeout(400);
const after = await p.$$eval('#boardList .pitem', els => els.length);
const cnt = await p.$eval('#swapCnt', el => el.textContent);
console.log('3) 拉黑 -> 按钮「' + blkBtn + '」', before, '->', after, '| 计数:', cnt);

// 4) 更多 → 黑名单
await p.click('#tabs button[data-t="more"]');
await p.waitForTimeout(300);
const rowTxt = await p.$eval('#mBlk', el => el.innerText.replace(/\s+/g, ' '));
await p.click('#mBlk');
await p.waitForTimeout(300);
const blkTxt = await p.$eval('#mask .dlg', el => el.innerText.replace(/\s+/g, ' '));
console.log('4) 黑名单 ->', rowTxt, '|', blkTxt.slice(0, 60));
await p.click('#mask [data-unblk]');
await p.waitForTimeout(300);
const emptyTxt = await p.$eval('#mask .dlg', el => el.innerText.replace(/\s+/g, ' '));
console.log('   解除后 ->', emptyTxt.slice(0, 40));

// 5) 公告 v12
await p.evaluate(() => { window.__close(); document.querySelector('#tabs button[data-t="more"]').click(); });
await p.waitForTimeout(200);
await p.click('#mAnn');
await p.waitForTimeout(300);
const annTxt = await p.$eval('#mask .dlg', el => el.innerText.replace(/\s+/g, ' ').slice(0, 80));
console.log('5) 公告 ->', annTxt);

// 截图
await p.evaluate(() => window.__close());
await p.evaluate(() => {
  DANG_CLOUD.board = () => Promise.resolve({
    ok: true, open: [
      { id: 11, cid: 'p005', side: 'b', uid: 'uAAA', nick: '甲' },
      { id: 12, cid: 'p006', side: 'b', uid: 'uBBB', nick: '乙' }
    ]
  });
  document.querySelector('#tabs button[data-t="swap"]').click();
});
await p.waitForTimeout(500);
await p.screenshot({ path: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/_v12_swap.png' });

console.log('报错：', errs.length ? errs.join(' | ') : '无');
await b.close();
