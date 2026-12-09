import {createRequire} from 'module';
const r=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=r('playwright-core');
let pass=0,fail=0;
const ok=(n,c,d='')=>{if(c){pass++;console.log('  ✅ '+n)}else{fail++;console.log('  ❌ '+n+' '+(d||''))}};

const b=await chromium.launch({channel:'msedge',headless:true});
const ctx=await b.newContext({viewport:{width:390,height:844}});
/* data.js 磁盘直读，绕开 http.server 的 Last-Modified 启发式缓存坑 */
const fs=await import('fs');
await ctx.route('**/data.js*',route=>route.fulfill({status:200,contentType:'application/javascript',body:fs.readFileSync('data.js','utf8')}));
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto('http://127.0.0.1:4190/lineage.html',{waitUntil:'load',timeout:30000});
await p.waitForTimeout(2500);
await p.evaluate(()=>{
  const d=document.getElementById('mask');if(d&&!d.classList.contains('hidden'))document.getElementById('okBtn').click();
});

console.log('== A. 自降一辈代数（冯家门整支 +1） ==');
const gens=await p.evaluate(()=>{
  const need=['actor:冯昆志','actor:冯振声','actor:杨海荃','actor:常福荃','actor:祝敏','actor:冯大全','actor:杨振华','actor:金炳昶','actor:王志涛','actor:冯景顺','actor:杨金声','actor:高凤山','actor:高德亮','actor:高德明','actor:高德光','actor:高闻元','actor:石富宽','actor:李少杰','actor:于谦','actor:孙越','actor:陈子贞','actor:谭伯儒','actor:陈涌泉','actor:赵世忠'];
  const out={};need.forEach(k=>out[k]=TREE.gen[k]);
  out._parGF=TREE.par['actor:高凤山']?TREE.par['actor:高凤山'].parent_key:'';
  return out;
});
ok('冯昆志=第3代(自降后)',gens['actor:冯昆志']===3,'gen='+gens['actor:冯昆志']);
ok('冯振声=第4代',gens['actor:冯振声']===4,'gen='+gens['actor:冯振声']);
ok('杨海荃=第5代',gens['actor:杨海荃']===5,'gen='+gens['actor:杨海荃']);
ok('常福荃=第5代',gens['actor:常福荃']===5,'gen='+gens['actor:常福荃']);
ok('祝敏=第5代',gens['actor:祝敏']===5,'gen='+gens['actor:祝敏']);
ok('冯大全=第5代',gens['actor:冯大全']===5,'gen='+gens['actor:冯大全']);
ok('杨振华=第6代',gens['actor:杨振华']===6,'gen='+gens['actor:杨振华']);
ok('金炳昶=第6代',gens['actor:金炳昶']===6,'gen='+gens['actor:金炳昶']);
ok('王志涛=第6代',gens['actor:王志涛']===6,'gen='+gens['actor:王志涛']);
ok('冯景顺=第6代',gens['actor:冯景顺']===6,'gen='+gens['actor:冯景顺']);
ok('杨金声=第6代',gens['actor:杨金声']===6,'gen='+gens['actor:杨金声']);

console.log('== B. 高德亮自降一辈（考据定谱） ==');
ok('高凤山=第5代(宝字辈)',gens['actor:高凤山']===5,'gen='+gens['actor:高凤山']);
ok('高凤山师承=高德亮(干爹不改师承)',gens._parGF==='actor:高德亮',gens._parGF);
ok('高德亮=第4代(降后寿字位置)',gens['actor:高德亮']===4,'gen='+gens['actor:高德亮']);
ok('高德明=第4代(叩师卢德俊,寿字辈)',gens['actor:高德明']===4,'gen='+gens['actor:高德明']);
ok('高德光=第4代(家谱通说归冯昆志)',gens['actor:高德光']===4,'gen='+gens['actor:高德光']);
ok('高氏三兄弟同辈(兄寿弟不高于兄)',gens['actor:高德亮']===gens['actor:高德明']&&gens['actor:高德明']===gens['actor:高德光'],'亮'+gens['actor:高德亮']+' 明'+gens['actor:高德明']+' 光'+gens['actor:高德光']);
ok('石富宽=第6代(世称自降一辈)',gens['actor:石富宽']===6,'gen='+gens['actor:石富宽']);
ok('李少杰=第6代',gens['actor:李少杰']===6,'gen='+gens['actor:李少杰']);
ok('于谦=第7代(世称自降一辈)',gens['actor:于谦']===7,'gen='+gens['actor:于谦']);
ok('孙越=第7代',gens['actor:孙越']===7,'gen='+gens['actor:孙越']);
ok('高闻元=第2代(父,沈春和之徒)',gens['actor:高闻元']===2,'gen='+gens['actor:高闻元']);

console.log('== C. 陈子贞一脉 ==');
ok('陈子贞=第4代(降后寿字辈)',gens['actor:陈子贞']===4,'gen='+gens['actor:陈子贞']);
ok('谭伯儒=第4代(寿字辈,师承郭瑞林)',gens['actor:谭伯儒']===4,'gen='+gens['actor:谭伯儒']);
ok('陈涌泉=第5代(宝字辈)',gens['actor:陈涌泉']===5,'gen='+gens['actor:陈涌泉']);
ok('赵世忠=第5代',gens['actor:赵世忠']===5,'gen='+gens['actor:赵世忠']);

console.log('== D. 标注 UI ==');
const ui=await p.evaluate(()=>{
  const infoKeys=Object.keys(DEMOTE_INFO);
  document.querySelectorAll('[data-key]').forEach(()=>{});
  /* 文字版 ⤵ */
  const btns=[...document.querySelectorAll('button')];
  const tvBtn=btns.find(x=>/文字/.test(x.textContent));
  if(tvBtn)tvBtn.click();
  return {
    infoN:infoKeys.length,
    hasGF:!!infoKeys['actor:高凤山']!==undefined&&!!DEMOTE_INFO['actor:高凤山'],
    hasCZZ:!!DEMOTE_INFO['actor:陈子贞'],
    hasFKZ:!!DEMOTE_INFO['actor:冯昆志'],
  };
});
ok('DEMOTE_INFO 四条齐(含高德亮考据)',ui.infoN===4&&ui.hasGF&&ui.hasCZZ&&ui.hasFKZ,JSON.stringify(ui));
const detail=await p.evaluate(()=>{
  const row=document.querySelector('.treeRow[data-key="actor:高凤山"]');
  if(row)row.click();
  const mask=document.getElementById('detailMask');
  const on=mask&&mask.classList.contains('on');
  const note=document.querySelector('.djNote');
  const txt=note?note.textContent:'';
  const dm=document.getElementById('detailMask');if(dm)dm.classList.remove('on');
  return {on,hasNote:!!note,txt:txt.slice(0,60)};
});
ok('详情页弹出自降说明条',detail.on&&detail.hasNote&&/自降一辈/.test(detail.txt),JSON.stringify(detail));
const tvDj=await p.evaluate(()=>{
  const rows=[...document.querySelectorAll('.treeRow')];
  const gf=rows.find(r=>r.dataset.key==='actor:高凤山');
  return gf?!!gf.querySelector('.trDj'):'noRow';
});
ok('文字版高凤山带 ⤵',tvDj===true,String(tvDj));

console.log('== E. 冯家门整支在谱（不再待考） ==');
const hqOk=await p.evaluate(()=>({
  fkz:!TREE.hq.includes('actor:冯昆志'),
  fzs:!TREE.hq.includes('actor:冯振声'),
  yhq:!TREE.hq.includes('actor:杨海荃'),
  wzT:!TREE.hq.includes('actor:王志涛'),
  tbR:!TREE.hq.includes('actor:谭伯儒'),
}));
ok('冯昆志/冯振声/杨海荃/王志涛/谭伯儒 均入谱',hqOk.fkz&&hqOk.fzs&&hqOk.yhq&&hqOk.wzT&&hqOk.tbR,JSON.stringify(hqOk));

ok('谱系页零报错',errs.length===0,errs.join(' | ').slice(0,200));

console.log('\n===== '+pass+' PASS / '+fail+' FAIL =====');
await b.close();process.exit(fail?1:0);
