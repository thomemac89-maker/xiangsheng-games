/* v9.29b 回归：带闫鹤祥存档的老玩家场景 */
import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const SAVE = {
  lv: 5, exp: 120, man: 3000, draws: 42, seen: true, author10: false, quick: false,
  packs: { classic: 2 }, ach: {},
  got: { 'actor:闫鹤祥': 2, 'actor:郭德纲': 1, 'actor:于谦': 1 }
};
const errs = [];
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
p.on('pageerror', e => errs.push('PAGEERROR: ' + String(e).slice(0, 300)));
p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
await p.goto(BASE, { waitUntil: 'load', timeout: 45000 });
await p.evaluate(s => localStorage.setItem('xs_cards_v4', s), JSON.stringify(SAVE));
await p.reload({ waitUntil: 'load' });
await p.waitForTimeout(2500);

const r1 = await p.evaluate(() => ({
  pageErrors: 0,
  disclaimerShown: !document.getElementById('mask').classList.contains('hidden'),
  yanInGot: (JSON.parse(localStorage.getItem('xs_cards_v4') || '{}').got || {})['actor:阎鹤祥'] || 0,
  yanOld: (JSON.parse(localStorage.getItem('xs_cards_v4') || '{}').got || {})['actor:闫鹤祥'] || 0,
}));
console.log('1.存档迁移:', JSON.stringify(r1), 'errs:', errs.length);

// 免责声明 → 确定
await p.click('#okBtn', { timeout: 5000 }).catch(e => errs.push('okBtn: ' + e.message.slice(0, 120)));
await p.waitForTimeout(400);
console.log('2.免责确定生效:', await p.evaluate(() => document.getElementById('mask').classList.contains('hidden')));

// 长按 brand → 口令 → 确定
const bb = await p.locator('.brand').first().boundingBox();
await p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2).catch(() => {});
// 长按需用 pointerdown 持续 1.5s：改用 mouse 事件按住
await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
await p.mouse.down(); await p.waitForTimeout(1700); await p.mouse.up();
await p.waitForTimeout(400);
const maskOn = await p.evaluate(() => document.getElementById('pwMask').classList.contains('on'));
console.log('3.长按开口令:', maskOn);
if (maskOn) {
  await p.fill('#pwInput', 'jizhidejichi');
  const nav = p.waitForNavigation({ timeout: 8000 }).then(() => '跳转成功').catch(() => '未跳转');
  await p.click('#pwOk');
  console.log('4.口令确定:', await nav);
}

// 审查站
await p.goto(BASE + '#admin', { waitUntil: 'load', timeout: 45000 });
await p.waitForTimeout(2000);
await p.fill('#aKey', 'jiachi2026');
await p.click('#aKeyBtn', { timeout: 5000 }).catch(e => errs.push('aKeyBtn: ' + e.message.slice(0, 120)));
await p.waitForTimeout(1500);
console.log('5.审查站确定:', await p.evaluate(() => !document.getElementById('aMain').classList.contains('ahidden')));
console.log('6.全程报错:', errs.length ? errs.slice(0, 8) : '0 条 ✅');
await b.close();
