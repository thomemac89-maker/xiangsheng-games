import { createRequire } from 'module';
const require=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=require('playwright-core');
const b=await chromium.launch({channel:'msedge',headless:true});
const p=await b.newPage({viewport:{width:1280,height:860}});
p.on('pageerror',e=>console.log('ERR',String(e)));
await p.goto('http://localhost:8791/lineage.html');
await p.waitForTimeout(3000);
await p.evaluate(()=>{localStorage.setItem('lin_pass','1');location.reload()});
await p.waitForTimeout(3000);

async function measure(tag){
  const r=await p.evaluate(()=>{
    const key='actor:阿彦涛';
    const node=nodeEl(key).getBoundingClientRect();
    // 找到指向阿彦涛的线
    const e=EDGES.find(x=>x.child_key===key);
    const line=pathEls[e.id].line.getBoundingClientRect();
    // 线的右端应接近阿彦涛节点左边缘
    return {nodeL:Math.round(node.left),nodeR:Math.round(node.right),nodeT:Math.round(node.top),nodeB:Math.round(node.bottom),
      lineL:Math.round(line.left),lineR:Math.round(line.right),lineT:Math.round(line.top),lineB:Math.round(line.bottom),
      scale:+scale.toFixed(3),tx:Math.round(tx),ty:Math.round(ty)};
  });
  console.log(tag,JSON.stringify(r));
  return r;
}
const a=await measure('BEFORE_ZOOM');
await p.evaluate(()=>zoomAt(1.5,innerWidth/2,innerHeight/2));
await p.waitForTimeout(300);
const c=await measure('AFTER_ZOOM_IN');
await p.evaluate(()=>zoomAt(1/1.5,innerWidth/2,innerHeight/2));
await p.waitForTimeout(300);
const d=await measure('AFTER_ZOOM_OUT');
await p.evaluate(()=>{tx+=137;ty+=89;applyTransform()});
await p.waitForTimeout(300);
const e2=await measure('AFTER_PAN');
// 误差分析：线右端到节点左边的距离（世界坐标下应恒定）
function gap(r){return (r.nodeL-r.lineL)}
console.log('GAP zoom-in',gap(c)-gap(a)*c.scale/a.scale,'pan',gap(e2)-gap(a));
await p.screenshot({path:'zoom_line_check.png'});
await b.close();
