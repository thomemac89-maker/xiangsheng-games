import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = [];
p.on('pageerror', e => errs.push('PAGEERROR ' + e.message));

// 拦截云端：探活 GET 第一次 502，第二次 200；rename 记录入参
let probeN = 0; const calls = [];
await p.route('**/.cloud/database/rest/**', async route => {
  const u = route.request().url();
  calls.push(route.request().method() + ' ' + u.replace(/^.*\/rest/, ''));
  if (u.includes('/xs_dp_saves?select=uid')) {
    probeN++;
    if (probeN === 1) return route.fulfill({ status: 502, body: 'bad gateway' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  }
  if (u.includes('xs_dp_rename_v1')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"nick":"鸡翅"}' });
  return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"list":[],"done":[],"open":[]}' });
});

await p.addInitScript(() => {
  localStorage.setItem('DANG_HJ_V3', JSON.stringify({
    v: 3, cu: 60, fulls: {}, halfs: {}, offers: {}, rr: [], pk: 0, dt: [], log: [], ms: {},
    day: '', ann: 'ann-v12', sv: 0, gd: 1, st: {}, ach: {}, bp: 'v11'
  }));
});
await p.goto('http://127.0.0.1:8901/index.html', { waitUntil: 'domcontentloaded' });

// 第 1.5 秒：首个探活刚失败，应显示「云…」而不是「云·断」
await p.waitForTimeout(1500);
console.log('1.5s 云端状态:', await p.evaluate(() => document.querySelector('#cloudBtn').textContent));

// 等退避重试（1.2s 后）成功
await p.waitForTimeout(2200);
console.log('3.7s 云端状态:', await p.evaluate(() => document.querySelector('#cloudBtn').textContent));
console.log('探活次数:', probeN);

// 改昵称
const nick = await p.evaluate(async () => {
  window.__qa && null;
  const p1 = window.DANG_CLOUD.setNick('鸡翅');
  const r = await p1;
  return { r, nick: window.DANG_CLOUD.nick };
});
console.log('改昵称结果:', JSON.stringify(nick));
console.log('是否调了 rename:', calls.filter(x => x.includes('rename_v1')).length);

console.log('errors:', errs.slice(0, 4));
await b.close();
