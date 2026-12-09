import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const fs=require('fs');
const dir='_phcheck';
const files=fs.readdirSync(dir).filter(f=>/\.(jpg|png)$/i.test(f));
// 两页:第一页模拟卡面裁切(center 18%),第二页原图 contain 看全貌
const cells=files.map(f=>`<div style="position:relative"><div style="width:150px;height:210px;overflow:hidden;border:1px solid #999"><img src="${f}" style="width:100%;height:100%;object-fit:cover;object-position:center 18%"></div><div style="font:9px sans-serif;max-width:150px;word-break:break-all">${f}</div></div>`).join('');
fs.writeFileSync('_phcheck/_sheet.html',`<!doctype html><meta charset="utf8"><body style="margin:0;background:#fff;display:flex;flex-wrap:wrap;gap:6px;padding:6px">${cells}</body>`);
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:1000,height:1400}});
await p.goto('file://'+process.cwd().replace(/\\/g,'/')+'/_phcheck/_sheet.html',{waitUntil:'networkidle'});
const h=await p.evaluate(()=>document.body.scrollHeight);
let page=1;
for(let y=0;y<h;y+=1300){
  await p.evaluate(_y=>scrollTo(0,_y),y);await p.waitForTimeout(250);
  await p.screenshot({path:`_sheet_crop_${page}.png`});page++;
}
await b.close();
console.log('pages',page-1,'files',files.length);
