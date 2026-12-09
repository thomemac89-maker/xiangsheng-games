/** 线上终验：审查站选卡网格两属性 + 版本 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 Version/15.6 Mobile/15E148 Safari/604.1'});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await p.goto(URL,{waitUntil:'load',timeout:120000});await p.waitForTimeout(7000);
const st=await p.evaluate(()=>{const g=document.querySelector('.aPickGrid');const cs=g?getComputedStyle(g):null;
  return{ver:XS_VER,found:!!g,autoRows:cs&&cs.gridAutoRows,alignContent:cs&&cs.alignContent,cloud:!!cloud,admin:document.body.classList.contains('adminMode')}});
console.log('LIVE',JSON.stringify(st));
ok('版本=20261209i',st.ver==='20261209i',st.ver);
ok('审查站模式',st.admin===true);
ok('选卡网格存在',st.found===true);
ok('grid-auto-rows=max-content',st.autoRows==='max-content',st.autoRows);
ok('align-content=start',st.alignContent==='start',st.alignContent);
ok('云端可用',st.cloud===true);
ok('无页面错误',errs.length===0,errs.slice(0,3));
await b.close();console.log(fail?'\n✗ '+fail+' 项失败':'\n✓ 线上终验全过');process.exit(fail?1:0);
