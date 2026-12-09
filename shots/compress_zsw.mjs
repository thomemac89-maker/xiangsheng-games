import { chromium } from 'file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.mjs';
import fs from 'fs';
const browser=await chromium.launch({channel:'msedge',headless:true});
const page=await browser.newPage();
const b64=fs.readFileSync('C:/Users/12464/.workbuddy/clipboard-images/clipboard-2026-12-02T06-11-17-125Z-2dd586a6.png').toString('base64');
const out=await page.evaluate(async(src)=>{
  const img=new Image();img.src=src;
  await new Promise((r,j)=>{img.onload=r;img.onerror=()=>j(new Error('load fail'))});
  const MAX=900;
  let w=img.width,h=img.height;
  const sc=Math.min(1,MAX/Math.max(w,h));w=Math.round(w*sc);h=Math.round(h*sc);
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const ctx=cv.getContext('2d');ctx.drawImage(img,0,0,w,h);
  return cv.toDataURL('image/jpeg',.82);
},'data:image/png;base64,'+b64);
await browser.close();
fs.writeFileSync('zhushaowen_img.txt',out);
console.log('compressed:',out.length,'chars');
