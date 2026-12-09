/* v9.31 塑料膜卡包回归：拖拽撕开 / 回弹 / 轻点 / 快速模式 / 层结构 */
import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const BASE = process.env.XS_BASE || 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const SAVE = { lv:5, exp:120, man:3000, draws:42, seen:true, packs:{classic:5,shiny:2,golden:1}, ach:{}, got:{} };
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport:{width:390,height:844} });
await ctx.addInitScript(s => { localStorage.setItem('xs_cards_v4', s); localStorage.setItem('ann_v932','1'); localStorage.setItem('ann_v933','1');localStorage.setItem('ann_v936','1'); }, JSON.stringify(SAVE));
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('PE: ' + String(e).slice(0,200)));
p.on('console', m => { if (m.type() === 'error') errs.push('CE: ' + m.text().slice(0,150)); });
await p.goto(BASE, { waitUntil:'load', timeout:30000 });
await p.waitForTimeout(1500);
const ok = t => console.log(t);
let pass=0, fail=0;
const chk=(name,cond)=>{ if(cond){pass++;ok('✅ '+name)}else{fail++;ok('❌ '+name)} };

// 1. 结构
await p.evaluate(() => startOpen('classic',1));
await p.waitForTimeout(400);
const st = await p.evaluate(() => {
  const pk = document.getElementById('pack3d');
  return { isPack: pk.classList.contains('p-pack'),
    layers: ['p-inside','p-film','p-orange','p-pattern','p-crease','p-streak','p-rim','p-tear','p-crimp top','p-crimp bottom','p-seal'].every(c=>pk.querySelector('.'+c.split(' ')[0])||(c.includes('crimp')&&pk.querySelectorAll('.p-crimp').length===2)),
    seal: pk.querySelector('#packSeal').textContent,
    ink1: pk.style.getPropertyValue('--ink-1'),
    crimp: getComputedStyle(pk.querySelector('.p-crimp.top')).backgroundImage.includes('repeating-linear-gradient') };
});
chk('DOM=塑料膜层结构(11层)', st.isPack && st.layers);
chk('开光题字=包种印', st.seal==='笑');
chk('换肤生效 ink-1='+st.ink1, st.ink1==='184,40,30');
chk('封边热压齿条', st.crimp);
await p.screenshot({ path:'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/online_pack_red.png' });

/* v9.36：headless Edge 鼠标注入失效（浏览器更新所致），改用 JS 派发 pointer 序列模拟真实拖拽。
   产品撕包逻辑本身已用本方式验证正常：tear 0.88→1→出卡。 */
const drag = (px) => p.evaluate((dy) => {
  const pk = document.getElementById('pack3d');
  const r = pk.getBoundingClientRect();
  const cx = r.left + r.width/2, cy = r.top + r.height*0.75;
  const fire = (type, y) => pk.dispatchEvent(new PointerEvent(type, {bubbles:true, cancelable:true, pointerId:1, clientX:cx, clientY:y, isPrimary:true}));
  fire('pointerdown', cy);
  let y = cy;
  for(let i=1;i<=dy/16;i++){ y -= 16; fire('pointermove', y); }
  fire('pointerup', y);
  return pk.style.getPropertyValue('--tear');
}, px);

// 2. 拖拽不足 42% → 回弹，不出卡
const back = await drag(36);
await p.waitForTimeout(600);
const backV = await p.evaluate(() => parseFloat(document.getElementById('pack3d').style.getPropertyValue('--tear')||'0'));
chk('小拖 36px 回弹 tear≈0 ('+backV+')', backV < 0.05);
chk('回弹后未出卡', !(await p.evaluate(() => document.getElementById('opResult').classList.contains('on'))));

// 3. 拖满 160px → 撕开 → 出卡
await drag(160);
await p.waitForTimeout(1600);
chk('撕开出卡', await p.evaluate(() => document.getElementById('opResult').classList.contains('on')));
chk('撕口齿形存在', await p.evaluate(() => getComputedStyle(document.querySelector('.p-tear'),'::after').clipPath.includes('polygon')));

// 4. 收下 → 快速模式自动开
await p.evaluate(() => document.getElementById('opClose3').click());
await p.waitForTimeout(300);
await p.evaluate(() => { save.quick = true; persist(); });
await p.evaluate(() => startOpen('classic',1));
await p.waitForTimeout(900);
chk('快速模式自动出卡', await p.evaluate(() => document.getElementById('opResult').classList.contains('on')));
await p.evaluate(() => document.getElementById('opClose3').click());
await p.waitForTimeout(200);

// 5. 十连包直接进结果 & 闪卡包换肤
await p.evaluate(() => startOpen('shiny',1));
await p.waitForTimeout(300);
const ink = await p.evaluate(() => document.getElementById('pack3d').style.getPropertyValue('--ink-2'));
chk('闪卡包换肤 ink-2='+ink, ink==='141,100,22');
await p.screenshot({ path:'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/online_pack_gold.png' });
await p.evaluate(() => startOpen('classic',3));
await p.waitForTimeout(900);
chk('×3 连开自动出结果', await p.evaluate(() => document.getElementById('opResult').classList.contains('on')));

console.log('errs:', errs.length ? errs.slice(0,8) : '0 ✅');
console.log(`RESULT: ${pass} pass / ${fail} fail`);
await b.close();
