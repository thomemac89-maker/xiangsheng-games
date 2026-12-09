import fs from 'fs';
let s = fs.readFileSync('index.html', 'utf8');
function rep(old, neu, tag) {
  if (!s.includes(old)) { console.log('MISS:', tag); process.exit(1); }
  s = s.replace(old, neu); console.log('OK:', tag);
}
// C5 兑换码 UI（云端存档区后面）
rep(`    <div class="fixNote">开启后每次抽卡自动备份到云端；换微信/换手机后输入原存档码即可找回全部收藏、蔓、等级和卡包。</div>
  </div></div>`,
`    <div class="fixNote">开启后每次抽卡自动备份到云端；换微信/换手机后输入原存档码即可找回全部收藏、蔓、等级和卡包。</div>
    <div class="fixTarget" style="margin-top:14px;color:#6b4a12">🎁 兑换码 · 限定卡兑换</div>
    <input id="redeemInput" placeholder="输入兑换码">
    <button class="abtn agray" id="redeemBtn" style="width:100%">🎁 兑换</button>
    <div class="fixNote">限定卡不进常规卡池，只能靠兑换码获得。</div>
  </div></div>`, 'C5 兑换码 UI');
// C6 兑换码 JS（接在找回逻辑后）
rep(`function persist(){if(_persistTimer)return;_persistTimer=setTimeout(persistNow,120)}`,
`$('redeemBtn').onclick=()=>{
  const code=$('redeemInput').value.trim().toUpperCase();
  if(!code){toast('请输入兑换码');return}
  const key=REDEEM_CODES[code];
  if(!key){toast('兑换码无效，检查一下有没有输错');return}
  if(save.redeemed[code]){toast('该兑换码已在本存档使用过');return}
  save.got[key]=(save.got[key]||0)+1;
  save.redeemed[code]=true;
  persistNow();$('redeemInput').value='';
  toast('✓ 兑换成功！限定卡已入卡册，去图鉴看看');
};
function persist(){if(_persistTimer)return;_persistTimer=setTimeout(persistNow,120)}`, 'C6 兑换码 JS');
// D1 rollTier + genShop 改造（10 份库存 + 随机品质）
rep(`function genShop(){
  const ids=PACKS.filter(p=>p.id!=='classic'&&p.id!=='golden').map(p=>p.id);
  for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
  return ids.slice(0,3).map(id=>({id,sold:false}));
}
function ensureShop(){if(!save.shop||!Array.isArray(save.shop)||save.shop.length!==3)save.shop=genShop()}`,
`function rollTier(){const r=Math.random()*100;return r<40?1:r<68?2:r<85?3:r<95?4:5}
function genShop(){
  const ids=PACKS.filter(p=>p.id!=='classic'&&p.id!=='golden').map(p=>p.id);
  for(let i=ids.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
  return ids.slice(0,3).map(id=>({id,stock:10,tier:rollTier()}));
}
function ensureShop(){
  if(!save.shop||!Array.isArray(save.shop)||save.shop.length!==3){save.shop=genShop();return}
  save.shop.forEach(it=>{if(it.stock==null)it.stock=it.sold?0:10;if(it.tier==null)it.tier=rollTier()});
}
/* 开包时取品质：商店购入的按上架品质，其余（赠礼/时间包）开包瞬间随机定品质 */
function packTierOf(id){
  if(save.packTiers&&save.packTiers[id]&&save.packTiers[id].length)return save.packTiers[id].pop();
  return rollTier();
}
function packStars(id){
  const p=PACKS.find(x=>x.id===id);const base=p?p.tier||1:1;
  const arr=(save.packTiers&&save.packTiers[id])||[];
  if(!arr.length)return '★'.repeat(base);
  const mn=Math.min(...arr),mx=Math.max(...arr);
  return mn===mx?'★'.repeat(mn):'★'+mn+'~'+mx;
}`, 'D1 商店库存+品质');
// D2 renderShop 卡面（品质星 + 剩余 + ×10 按钮）
const d2old = [
  "    const price=SHOP_PRICE[p.id]||60;",
  "    const card=document.createElement('div');card.className='shopCard'+(item.sold?' sold':'');",
  "    card.style.setProperty('--c1',p.c1);card.style.setProperty('--c2',p.c2);",
  "    card.innerHTML=`<div class=\"spv\">${p.seal}</div><div class=\"sinfo\"><div class=\"sname\">${p.name}</div>",
  "      <div class=\"sdesc\">${p.sub}</div><div class=\"sprice\">蔓 ${price} · <span class=\"tierStars\">${'★'.repeat(p.tier||1)}</span> · ${p.size>1?p.size+'张':''}</div>${qHtml(p.q)}</div>",
  "      <button class=\"buyBtn\" ${item.sold||save.man<price?'disabled':''}>${item.sold?'已售':(save.man<price?'蔓不足':'购买')}</button>`;",
  "    card.querySelector('.buyBtn').onclick=()=>buyPack(item.id,price);"
].join('\n');
const d2new = [
  "    const price=SHOP_PRICE[p.id]||60;",
  "    const stock=item.stock==null?0:item.stock;",
  "    const sold=stock<=0,c10=price*10;",
  "    const card=document.createElement('div');card.className='shopCard'+(sold?' sold':'');",
  "    card.style.setProperty('--c1',p.c1);card.style.setProperty('--c2',p.c2);",
  "    card.innerHTML=`<div class=\"spv\">${p.seal}</div><div class=\"sinfo\"><div class=\"sname\">${p.name}</div>",
  "      <div class=\"sdesc\">${p.sub}</div><div class=\"sprice\">蔓 ${price}/包 · <span class=\"tierStars\">${'★'.repeat(item.tier||1)}</span> 品质 · 剩 ${stock} 包</div>${qHtml(p.q)}</div>",
  "      <div class=\"sbtns\"><button class=\"buyBtn\" ${sold||save.man<price?'disabled':''}>${sold?'已售':(save.man<price?'蔓不足':'购买')}</button>",
  "      <button class=\"buyBtn b10\" ${sold||stock<10||save.man<c10?'disabled':''}>${stock<10?'剩'+stock:'×10 · 蔓'+c10}</button></div>`;",
  "    card.querySelector('.buyBtn').onclick=()=>buyPack(item.id,price,1);",
  "    card.querySelector('.b10').onclick=()=>buyPack(item.id,price,10);"
].join('\n');
rep(d2old, d2new, 'D2 renderShop');
// D3 buyPack 支持 n
rep(`function buyPack(id,price){
  if(save.man<price){toast('蔓不足');return}
  const item=save.shop.find(x=>x.id===id);if(!item||item.sold)return;
  save.man-=price;item.sold=true;save.packs[id]=(save.packs[id]||0)+1;
  persist();renderShop();renderLevel();renderPacks();toast('购买成功！已放入随身卡包');
}`,
`function buyPack(id,price,n){
  n=n||1;
  const item=save.shop.find(x=>x.id===id);if(!item||item.stock<=0)return;
  if(item.stock<n){toast('这一批只剩 '+item.stock+' 包了');return}
  const cost=price*n;
  if(save.man<cost){toast('蔓不足');return}
  save.man-=cost;item.stock-=n;save.packs[id]=(save.packs[id]||0)+n;
  if(!save.packTiers)save.packTiers={};
  save.packTiers[id]=save.packTiers[id]||[];
  for(let i=0;i<n;i++)save.packTiers[id].push(item.tier);
  persist();renderShop();renderLevel();renderPacks();
  toast(n>1?('已购入 '+n+' 包（★'+item.tier+' 品质批次）'):'购买成功！已放入随身卡包');
}`, 'D3 buyPack×N');
// D4 售空判断两处
rep(`  const allSold=save.shop.every(x=>x.sold);
  $('refreshBtn').textContent=allSold?'🔄 换一批（免费）':'🔄 换一批（10 蔓）';
  $('shopBadge').textContent=save.shop.filter(x=>!x.sold).length;`,
`  const allSold=save.shop.every(x=>x.stock<=0);
  $('refreshBtn').textContent=allSold?'🔄 换一批（免费）':'🔄 换一批（10 蔓）';
  $('shopBadge').textContent=save.shop.filter(x=>x.stock>0).length;`, 'D4a renderShop 售空');
rep(`  const allSold=save.shop.every(x=>x.sold);const cost=allSold?0:10;`,
`  const allSold=save.shop.every(x=>x.stock<=0);const cost=allSold?0:10;`, 'D4b refresh 售空');
// D5 开包按品质抽
rep(`  save.packs[p.id]--;persist();
  let c=drawCard(p);`,
`  save.packs[p.id]--;persist();
  let c=drawCard(Object.assign({},p,{tier:packTierOf(p.id)}));`, 'D5 开包品质');
// D6 随身卡包库存显示品质
const d6old = "      ${qHtml(p.q)}<div class=\"packMeta\">库存 ${count} 包 · <span class=\"tierStars\">${'★'.repeat(p.tier||1)}</span></div></div>";
const d6new = "      ${qHtml(p.q)}<div class=\"packMeta\">库存 ${count} 包 · <span class=\"tierStars\">${packStars(p.id)}</span>品质</div></div>";
rep(d6old, d6new, 'D6 库存品质星');
// D7 商店按钮排版 CSS
rep(`.buyBtn:disabled{background:#d8d0c0;color:#9a8a72;cursor:default}`,
`.buyBtn:disabled{background:#d8d0c0;color:#9a8a72;cursor:default}
.sbtns{display:flex;gap:6px;align-items:center}
.sbtns .b10{background:linear-gradient(180deg,#a8c8f0,#4a7ab5);color:#fff}
.sbtns .b10:disabled{background:#d8d0c0;color:#9a8a72}`, 'D7 sbtns CSS');
fs.writeFileSync('index.html', s);
console.log('saved');
