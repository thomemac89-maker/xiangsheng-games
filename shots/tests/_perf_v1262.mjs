/** 满卡存档下选卡面板性能：首屏/搜索/滚动加载耗时（混淆版） */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='http://127.0.0.1:4220/index.html?sharecode=DGZL52ZCWR';
const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await p.goto(URL,{waitUntil:'load',timeout:120000});
await p.waitForTimeout(6500);
const perf=await p.evaluate(async()=>{
  save.cloud=save.cloud||{};save.cloud.on=true;save.cloud.code='PERFTEST';
  // 满卡：全部 1947 张各 1 张
  save.got={};ALL.forEach(c=>save.got[c.key]=1);
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const out={};
  // 全量选卡首屏
  let t0=performance.now();
  openTradePick(()=>{},false);
  await sleep(50);
  out.fullFirst={ms:Math.round(performance.now()-t0),rows:document.querySelectorAll('#__tpList [data-k]').length,counter:document.getElementById('__tpCount').textContent};
  // 搜索
  t0=performance.now();
  const s=document.getElementById('__tpSearch');s.value='郭德纲';s.dispatchEvent(new Event('input'));
  await sleep(50);
  out.search={ms:Math.round(performance.now()-t0),rows:document.querySelectorAll('#__tpList [data-k]').length};
  // 滚动加载
  s.value='';s.dispatchEvent(new Event('input'));await sleep(30);
  const list=document.getElementById('__tpList');
  t0=performance.now();
  list.scrollTop=list.scrollHeight;list.dispatchEvent(new Event('scroll'));
  await sleep(50);
  out.scrollMore={ms:Math.round(performance.now()-t0),rows:document.querySelectorAll('#__tpList [data-k]').length};
  const tp=document.getElementById('__tradePick');if(tp)tp.remove();
  // SR+ 选卡首屏（念招换）
  t0=performance.now();
  openTradePick(()=>{},true);
  await sleep(50);
  out.srFirst={ms:Math.round(performance.now()-t0),rows:document.querySelectorAll('#__tpList [data-k]').length,counter:document.getElementById('__tpCount').textContent};
  return out;
});
console.log('PERF',JSON.stringify(perf,null,1));
console.log('errs',errs.length,errs.slice(0,2));
const ok=perf.fullFirst.rows<=40&&perf.fullFirst.ms<1500&&perf.search.ms<500&&perf.scrollMore.rows>40&&perf.srFirst.rows<=40&&errs.length===0;
console.log(ok?'\n✓ 性能达标（满卡 1947 不卡顿）':'\n✗ 性能未达标');
await b.close();
process.exit(ok?0:1);
