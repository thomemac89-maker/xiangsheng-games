import https from 'https';
const url='https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
https.get(url,r=>{
  let b='';r.on('data',d=>b+=d);
  r.on('end',()=>{
    const ann=[...b.matchAll(/v12\.(\d+)/g)].map(m=>'v12.'+m[1]);
    console.log('http',r.statusCode,'bytes',b.length);
    console.log('BAKED_CARDS_inline',(b.match(/const BAKED_CARDS=/g)||[]).length);
    console.log('capy-css',(b.match(/id="capy-css"/g)||[]).length,'capy-js',(b.match(/id="capy-js"/g)||[]).length);
    console.log('mask_z300',/z-index:\s*300/.test(b));
    console.log('publish_fix_hint',b.includes('发布未生效'));
    console.log('ann_versions',[...new Set(ann)].slice(-8));
  });
}).on('error',e=>console.log('ERR',e.message));
