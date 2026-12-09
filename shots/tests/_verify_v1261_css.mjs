/** 验证审查站选卡网格的两个 CSS 属性已生效 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL='http://127.0.0.1:4210/index.html?sharecode=DGZL52ZCWR#admin';
const b=await chromium.launch({channel:'msedge',headless:true});
let fail=0;const ok=(n,c,i)=>{console.log((c?'PASS ':'FAIL ')+n+(i!==undefined?'  ['+JSON.stringify(i)+']':''));if(!c)fail++};
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await p.goto(URL,{waitUntil:'load',timeout:120000});await p.waitForTimeout(5000);
const st=await p.evaluate(()=>{
  const g=document.querySelector('.aPickGrid');
  if(!g)return{ver:XS_VER,found:false};
  const cs=getComputedStyle(g);
  return{ver:XS_VER,found:true,autoRows:cs.gridAutoRows,alignContent:cs.alignContent};
});
console.log('STATE',JSON.stringify(st));
ok('版本=20261209i',st.ver==='20261209i',st.ver);
ok('选卡网格存在',st.found===true);
ok('grid-auto-rows=max-content',st.autoRows==='max-content',st.autoRows);
ok('align-content=start',st.alignContent==='start',st.alignContent);
ok('无页面错误',errs.length===0,errs.slice(0,3));
await b.close();
console.log(fail?'\n✗ '+fail+' 项失败':'\n✓ 任务1 CSS 验证全过');
process.exit(fail?1:0);
