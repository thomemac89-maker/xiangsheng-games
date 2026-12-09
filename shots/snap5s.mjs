import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
const html='file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html';
const out='C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots';
const browser=await chromium.launch({channel:'msedge',headless:true});
const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true});
const page=await ctx.newPage();
const errors=[];
page.on('pageerror',e=>errors.push('PAGEERROR: '+e.message));
page.on('console',m=>{if(m.type()==='error')errors.push('CONSOLE: '+m.text())});
await page.goto(html,{waitUntil:'networkidle'});
await page.evaluate(()=>document.fonts.ready);
await page.waitForTimeout(800);
// 关闭免责声明
await page.click('#okBtn');
await page.waitForTimeout(300);
await page.screenshot({path:`${out}/s5-home.png`});
// 开一包
await page.click('.packCard .pbtn.open');
await page.waitForTimeout(600);
await page.screenshot({path:`${out}/s5-pack.png`});
await page.click('#pack3d',{force:true});
await page.waitForTimeout(1400);
await page.screenshot({path:`${out}/s5-card.png`});
// 点大卡看详情（退出键）
await page.click('#bigCardWrap');
await page.waitForTimeout(600);
await page.screenshot({path:`${out}/s5-detail.png`});
// 点退出键
await page.click('#dtClose');
await page.waitForTimeout(300);
await page.screenshot({path:`${out}/s5-after-close.png`});
// 收下结果，回到主页
await page.click('#opClose3');
await page.waitForTimeout(400);
// 再开一次，十连?（classic 是单卡）直接测勘误入口：点图鉴
await page.click('#codexBtn');
await page.waitForTimeout(700);
await page.screenshot({path:`${out}/s5-codex.png`});
// 点一个格子看详情
await page.click('.cell');
await page.waitForTimeout(500);
await page.screenshot({path:`${out}/s5-codex-detail.png`});
// 勘误表单
await page.click('.fixBtn');
await page.waitForTimeout(400);
await page.fill('#fixMsg','测试勘误：年代应为清光绪');
await page.click('#fixSubmit');
await page.waitForTimeout(500);
await page.screenshot({path:`${out}/s5-fix.png`});
console.log('ERRORS:', errors.length?errors.join('\n'):'none');
await browser.close();console.log('done');
