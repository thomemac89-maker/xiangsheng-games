/* v12.108 水穴 · 搭档秘境（对台十档 + 隐藏一档）静态验证
   机制在浏览器里另有运行时探针（24 项），这里只钉住「源码里必须存在的结构与守卫」，
   防止后续改图鉴/改水穴时把这些关键判断顺手删掉。 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const idx = readFileSync(join(root, 'index.html'), 'utf8');
const data = readFileSync(join(root, 'data.js'), 'utf8');

let pass = 0, fail = 0;
const ok = (name, cond, detail) => {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (detail ? ' :: ' + detail : '')); }
};
const has = (s, re) => re.test(s);

/* ---- 数据层 ---- */
ok('PAIR_LIST 定义在 data.js', has(data, /const PAIR_LIST=\[/));
const pairBlock = (data.match(/const PAIR_LIST=\[[\s\S]*?\n\];/) || [''])[0];
ok('十档 + 一档隐藏 = 11 条', (pairBlock.match(/\{id:'dp/g) || []).length === 11,
  'n=' + (pairBlock.match(/\{id:'dp/g) || []).length);
ok('隐藏档标记', has(pairBlock, /hidden:true/));
ok('隐藏档只有一档', (pairBlock.match(/hidden:true/g) || []).length === 1);
ok('每档都有 a/b 两人', (pairBlock.match(/a:'/g) || []).length === 11 && (pairBlock.match(/b:'/g) || []).length === 11);
ok('不再另存图片字段（半卡借单人照、整卡借 duo 相册）', !/img:/.test(pairBlock));

/* ---- 卡池构造 ---- */
ok('整卡进 ALL', has(idx, /PAIR_LIST\.forEach\(\(pp,i\)=>\{[\s\S]{0,400}ALL\.push\(c\)/));
ok('整卡 type=pair', has(idx, /type:'pair',data:pp/));
ok('整卡 rare=SX（不压 SH）', has(idx, /rare:'SX',\s*\n?\s*pairIdx/));
ok('未合璧不进图鉴标记', has(idx, /hideUntilOwned:true/));
ok('albumKey 指向同对 duo 卡', has(idx, /albumKey:/));

/* ---- 图鉴口径（两处都必须过滤，漏一处就会把十对名字摊给玩家） ---- */
ok('codexAll 过滤未合璧', has(idx, /c\.hideUntilOwned&&!\(save\.got\[c\.key\]\|\|0\)/));
ok('buildGrid 的 pass 也过滤', has(idx, /!c\.hideUntilOwned\|\|\(save\.got\[c\.key\]\|\|0\)>0/));
ok('对台独立成节', has(idx, /label:'对台'/));
ok('主进度分母排除 pair', has(idx, /CODEX_ALL\.filter\(c=>c\.rare!=='SH'&&c\.type!=='pair'\)/));
ok('稀有度统计排除 pair', has(idx, /c\.rare===r&&c\.type!=='pair'/));
ok('榜单白名单排除 pair', has(idx, /c\.type!=='pair'&&!EXCL_KEYS/));

/* ---- 存档字段与防回档 ---- */
ok('pairUsed 初始化', has(idx, /if\(!save\.pairUsed\|\|typeof save\.pairUsed!=='object'\)save\.pairUsed=\{\}/));
ok('half 初始化', has(idx, /if\(!save\.half\|\|typeof save\.half!=='object'\)save\.half=\{\}/));
ok('半卡合并进 _guardMerge', has(idx, /if\(disk\.half&&typeof disk\.half==='object'\)/));
ok('半卡墓碑 halfRm 挡住复活', has(idx, /!\(save\.halfRm&&save\.halfRm\[dp\]\)/));
ok('池子只增不减', has(idx, /if\(!save\.pairUsed\[dp\]\)save\.pairUsed\[dp\]=disk\.pairUsed\[dp\]/));

/* ---- 开池 ---- */
ok('开池扣杵', has(idx, /function pairOpen\(dpId\)/));
ok('开过一次即拒', has(idx, /if\(save\.pairUsed&&save\.pairUsed\[dpId\]\)\{toast\('此池已闭'\)/));
ok('随机二选一', has(idx, /side=Math\.random\(\)<\.5\?'a':'b'/));
ok('隐藏档低概率', has(idx, /PAIR_HID_RATE/));
ok('先直写磁盘再 persist（防 _guardMerge 盖掉刚写的半卡）',
  has(idx, /save\.pairUsed\[dpId\]=side;[\s\S]{0,300}localStorage\.setItem\(SKEY,JSON\.stringify\(save\)\)/));

/* ---- 合璧链路 ---- */
ok('云端出码函数名', has(idx, /rpc\('xs_pair_offer_v1'/));
ok('云端对码函数名', has(idx, /rpc\('xs_pair_join_v1'/));
ok('云端回执函数名', has(idx, /rpc\('xs_pair_mine_v1'/));
ok('合璧后销毁半卡并立墓碑', has(idx, /delete save\.half\[dpId\];[\s\S]{0,120}halfRm\[dpId\]=1/));
ok('搭对前强制同步存档', has(idx, /async function pairEnsureSave/));
ok('同步失败即中止', has(idx, /if\(!syncOk\)\{btn\.disabled=false/));

/* ---- 界面：零说明 ---- */
ok('水穴有对台板块容器', has(idx, /<div class="pairGrid" id="pairGrid"><\/div>/));
ok('板块标题不解释机制', has(idx, /秘 藏 · 对 台/));
ok('说明块里不写搭档规则', (() => {
  const sec = (idx.match(/<div style="font:11px\/1\.9 var\(--kai\);color:#79b894[\s\S]{0,700}?<\/div>/) || [''])[0];
  return sec.length > 100 && !/搭档|对台|半张|合璧|另一半/.test(sec);
})());
ok('池面只给序号不给姓名', has(idx, /秘藏 · '\+PAIR_CN\[i\]/));
ok('半卡 alt 不含人名', has(idx, /alt="半"/));
ok('渲染时跳过隐藏档', has(idx, /PAIR_LIST\.forEach\(\(pp,i\)=>\{\s*\n\s*if\(pp\.hidden\)return;/));

/* ---- 半卡视觉 ---- */
ok('半卡黑白灰度', has(idx, /filter:grayscale\(1\) contrast\(1\.18\) brightness\(\.82\)/));
ok('撕裂边方向相对（a 右 / b 左）', has(idx, /\.halfCard\.a:after\{right:0/));
ok('半卡不切裁人脸（width:100% 而非 2 倍宽）',
  has(idx, /\.halfCard \.hcImg\{position:absolute;top:0;left:0;width:100%;height:100%/));

/* ---- 整卡取图 ---- */
ok('albumImgs 借 duo 相册', has(idx, /if\(c\.type==='pair'&&c\.albumKey\)/));
ok('coverImg 对 pair 走 duo 封面', has(idx, /if\(c\.type==='pair'\)\{\s*\n\s*const d=c\.albumKey/));

/* ---- 版本号 ---- */
ok('版本号已推进', has(idx, /XS_VER='20261213a'/));

console.log(`\n${pass}/${pass + fail} 通过`);
process.exit(fail ? 1 : 0);
