import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const URL='http://127.0.0.1:8931/index.html';
const browser=await chromium.launch({channel:'msedge',headless:true});
const ctx=await browser.newContext();
const page=await ctx.newPage();
await page.goto(URL);await page.waitForTimeout(400);
await page.evaluate(()=>localStorage.setItem('t_probe','HELLO'));
await page.reload();await page.waitForTimeout(800);
console.log('probe after reload:',await page.evaluate(()=>localStorage.getItem('t_probe')));
console.log('save after reload:',await page.evaluate(()=>localStorage.getItem('xs_cards_v4')?.slice(0,120)));
/* 二次 reload 再看 */
await page.reload();await page.waitForTimeout(800);
console.log('probe after reload2:',await page.evaluate(()=>localStorage.getItem('t_probe')));
await browser.close();
