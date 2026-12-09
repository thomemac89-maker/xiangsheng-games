import fs from 'fs';
let s = fs.readFileSync('index.html', 'utf8');
function rep(old, neu, tag) {
  if (!s.includes(old)) { console.log('MISS:', tag); process.exit(1); }
  s = s.replace(old, neu); console.log('OK:', tag);
}
// A2 名字匿名 + 点击行为
const a2old = `      if(got){cell.classList.toggle('blacked',isBlacked(c));bindTap(cell,()=>showDetail(c,[c]),()=>toggleBlack(c))}`;
const a2new = `      if(got&&isBlacked(c)){bindTap(cell,()=>toast('该卡已屏蔽 · 长按可解除拉黑'),()=>toggleBlack(c))}
      else if(got){bindTap(cell,()=>showDetail(c,[c]),()=>toggleBlack(c))}`;
rep(a2old, a2new, 'A2 黑卡点击拦截');
const a3old = `<div class="nm">\${got?c.name:'未收录'}</div>`;
const a3new = `<div class="nm">\${got?(isBlacked(c)?'已屏蔽':c.name):'未收录'}</div>`;
rep(a3old, a3new, 'A3 黑卡名字匿名');
// B blChip 不列人名
const bold = String.raw`$('blChip').onclick=()=>{const bl=save.blacklist||[];toast(bl.length?('已拉黑 '+bl.length+' 张：'+bl.map(k=>(k.split(':')[1]||k)).join('、')+'\n（长按图鉴中的灰卡可解除）'):'还没拉黑任何卡：长按图鉴中已拥有的卡即可拉黑，最多 '+BL_MAX+' 张')};`;
const bnew = `$('blChip').onclick=()=>{const bl=save.blacklist||[];toast(bl.length?('已拉黑 '+bl.length+' 张，图鉴中显示为灰色「已屏蔽」（长按灰卡可解除）'):'还没拉黑任何卡：长按图鉴中已拥有的卡即可拉黑，最多 '+BL_MAX+' 张')};`;
rep(bold, bnew, 'B blChip 不列人名');
// C1 专属卡常量 + 老档删除（放在 blacklist 初始化后）
const c1old = `if(!Array.isArray(save.blacklist))save.blacklist=[];`;
const c1new = `if(!Array.isArray(save.blacklist))save.blacklist=[];
/* 专属兑换卡：不入卡池、不进图鉴（拥有后可见）、不计入集齐，仅兑换码可得 */
const EXCL_KEYS=['actor:后天也不能努力'];
const REDEEM_CODES={KILUKIYA:'actor:后天也不能努力'};
if(!save.redeemed)save.redeemed={};
EXCL_KEYS.forEach(k=>{if(save.got[k]&&!save.redeemed[REDEEM_CODES[Object.keys(REDEEM_CODES).find(c=>REDEEM_CODES[c]===k)]||k])delete save.got[k]});`;
rep(c1old, c1new, 'C1 专属卡常量+老档删除');
// C2 drawCard 过滤专属卡
const c2old = `function drawCard(p){
  const pool=poolFor(p).filter(c=>!(save.blacklist||[]).includes(c.key));if(!pool.length)return ALL.filter(c=>!(save.blacklist||[]).includes(c.key))[Math.floor(Math.random()*ALL.length)]||ALL[0];`;
const c2new = `function drawCard(p){
  const _poolFilter=c=>!(save.blacklist||[]).includes(c.key)&&!EXCL_KEYS.includes(c.key);
  const pool=poolFor(p).filter(_poolFilter);if(!pool.length)return ALL.filter(_poolFilter)[Math.floor(Math.random()*ALL.filter(_poolFilter).length)]||ALL[0];`;
rep(c2old, c2new, 'C2 抽卡池过滤专属卡');
// C3 图鉴列表：专属卡未拥有则隐藏
const c3old = `  const list=ALL.filter(c=>c.rare!=='SH'&&(curFilter==='all'||c.type===curFilter)&&(curRareFilter==='all'||c.rare===curRareFilter)
    &&(!curBlOnly||isBlacked(c))`;
const c3new = `  const list=ALL.filter(c=>c.rare!=='SH'&&(curFilter==='all'||c.type===curFilter)&&(curRareFilter==='all'||c.rare===curRareFilter)
    &&(!EXCL_KEYS.includes(c.key)||!!save.got[c.key])
    &&(!curBlOnly||isBlacked(c))`;
rep(c3old, c3new, 'C3 图鉴隐藏未拥有专属卡');
// C4 CODEX_ALL 排除专属卡（集齐/重铸不要求兑换卡）
const c4old = `const CODEX_ALL=ALL.filter(c=>c.rare!=='SH');`;
const c4new = `const CODEX_ALL=ALL.filter(c=>c.rare!=='SH'&&!EXCL_KEYS.includes(c.key));`;
rep(c4old, c4new, 'C4 重铸集齐排除专属卡');
fs.writeFileSync('index.html', s);
console.log('saved');
