import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const fs=require('fs');
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage();
await p.goto('file://'+process.cwd().replace(/\\/g,'/')+'/_phcheck/Feng%20Gong%20in%20December%202019.jpg');
const out=await p.evaluate(async()=>{
  const img=document.querySelector('img');
  const W=img.naturalWidth,H=img.naturalHeight;
  // 裁上部 55%，保住头和上半身
  const ch=Math.round(H*.55);
  const cv=document.createElement('canvas');cv.width=W;cv.height=ch;
  cv.getContext('2d').drawImage(img,0,0,W,ch,0,0,W,ch);
  return {w:W,h:H,chw:cv.width,chh:cv.height,data:cv.toDataURL('image/jpeg',.8)};
});
console.log('src',out.w+'x'+out.h,'-> crop',out.chw+'x'+out.chh,'len',out.data.length);
fs.writeFileSync('_fg_new.txt',out.data);
await b.close();
