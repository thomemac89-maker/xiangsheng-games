import { createRequire } from 'module';
import { readFileSync } from 'fs';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const SEC='jiachi2026';
const badImgs = new Set(JSON.parse(readFileSync('contact_photos.json','utf8')).filter(x=>[33,82,163,220,245].includes(x.id)).map(x=>x.img));
console.log('坏图数量', badImgs.size);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(2800);
const r = await page.evaluate(async ({SEC, badList}) => {
  const badSet = new Set(badList);
  const out={del:[],updated:[],already:[],errs:[]};
  const rpc=async(n,a)=>{const {data,error}=await cloud.database.rpc(n,a);if(error)throw error;return data};
  const {data:ovs}=await cloud.database.from('xs_overrides').select('id,kind,okey,note,row').limit(1000);
  const photoOvs=(ovs||[]).filter(o=>o.kind==='photos');
  for(const o of photoOvs){
    const album=(o.row&&o.row.album)||[];
    const keep=album.filter(x=>!badSet.has(x));
    if(keep.length===album.length)continue; /* 无坏图 */
    if(!keep.length){
      try{await rpc('xs_ov_del',{p_secret:SEC,p_id:o.id});out.del.push(o.okey+'#'+o.id+' 删整集('+album.length+'张全坏)')}
      catch(e){out.errs.push(o.okey+':'+e.message)}
    }else{
      try{await rpc('xs_ov_set',{p_secret:SEC,p_kind:'photos',p_okey:o.okey,p_row:{album:keep},p_note:(o.note||'')+' · 剔除手机/游戏截图'+ (album.length-keep.length) +'张'});out.updated.push(o.okey+' 保留'+keep.length+'张')}
      catch(e){out.errs.push(o.okey+':'+e.message)}
    }
  }
  return out;
}, {SEC, badList:[...badImgs]});
console.log(JSON.stringify(r,null,2));
await browser.close();
