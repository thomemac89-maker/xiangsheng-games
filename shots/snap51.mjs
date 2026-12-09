import { createRequire } from 'module';
const rq=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium }=rq('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:420,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(String(e.message)));
await p.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html');
await p.waitForTimeout(1400);
// 全卡码
await p.evaluate(()=>{$('redeemInput').value='JICHI2026ALL';$('redeemBtn').click()});
await p.waitForTimeout(400);
const master=await p.evaluate(()=>({got:Object.keys(save.got).length,all:ALL.length}));
// 合成：全卡下应 ready， gate 存在
const synth=await p.evaluate(()=>({
  hCount:SYNTH_H.length,
  ready:synthReady(),
  gates:SYNTH_GATE_KEYS,
  gateGot:SYNTH_GATE_KEYS.map(k=>(save.got[k]||0)),
  sh:SYNTH_CARDS.map(c=>c.name)
}));
// 卡背入口 HTML（UR 郭德纲）
const gateHtml=await p.evaluate(()=>{const c=ALL.find(x=>x.key==='actor:郭德纲');return synthGateHtml(c)});
const gateOther=await p.evaluate(()=>{const c=ALL.find(x=>x.name==='侯宝林');return synthGateHtml(c)});
// 合成入口按钮可见逻辑：openSynthGate 打开面板
await p.evaluate(()=>openSynthGate());
await p.waitForTimeout(200);
const sheetOn=await p.evaluate(()=>$('synthSheet').classList.contains('on'));
await p.evaluate(()=>$('synthSheet').classList.remove('on'));
// 图鉴 nm 白字阴影
const nmStyle=await p.evaluate(()=>{const el=document.querySelector('.cell .nm')||document.createElement('div');const s=getComputedStyle(el);return {color:s.color,shadow:s.textShadow}});
// 卡背扫光动画
const bkAnim=await p.evaluate(()=>{const el=document.createElement('div');el.className='card-back';document.body.appendChild(el);const s=getComputedStyle(el,'::after');const r=s.animationName;el.remove();return r});
// 防吞卡合并：模拟磁盘有额外卡
const guard=await p.evaluate(()=>{
  const before=save.got['actor:测试额外卡']||0;
  _guardMerge({got:{'actor:测试额外卡':3},draws:99999,man:99999});
  return {added:save.got['actor:测试额外卡'],draws:save.draws,man:save.man,before};
});
// 审查站
await p.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html#admin');
await p.waitForTimeout(900);
await p.reload();await p.waitForTimeout(1000);
await p.evaluate(()=>{$('aKey').value='jiachi2026';$('aKeyBtn').click()});
await p.waitForTimeout(500);
const admin=await p.evaluate(()=>({
  tabs:[...document.querySelectorAll('.aTab')].map(x=>x.dataset.p),
  pages:[...document.querySelectorAll('.aPage')].map(x=>x.dataset.p),
  pickGrid:!!$('aOvAnyList'),
  photoPick:!!$('aPhotoBody'),
  fileFn:typeof aFileToDataUrl==='function',
  photoFn:typeof photoEditor==='function',
  editGridCount:document.querySelectorAll('#aOvAnyList .aPick').length,
  photoGridCount:document.querySelectorAll('#aPhotoBody .aPick').length
}));
// tab 切换
await p.evaluate(()=>{[...document.querySelectorAll('.aTab')].find(x=>x.dataset.p==='photo').click()});
await p.waitForTimeout(150);
const tabSwitch=await p.evaluate(()=>({active:[...document.querySelectorAll('.aPage')].filter(x=>x.classList.contains('on')).map(x=>x.dataset.p)}));
console.log(JSON.stringify({master,synth,gateHtml,gateOther,sheetOn,nmStyle,bkAnim,guard,admin,tabSwitch,errs},null,2));
await b.close();
