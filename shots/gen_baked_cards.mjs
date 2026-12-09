/* v12.51 生成「离线卡池结构种子」baked_cards.js
   背景：ov_baked.js 是 8.1MB 外链，云端连不上的弱网环境里它自己也加载不了，
   于是离线兜底落空、ALL 退回基础 1248 —— 正是「连不上云端只有 1200 多张卡」。
   这里把「建卡/改名/删除/卡包/封面/拉黑」所需的结构记录抽出来，去掉照片排版
   与全部 base64 图片，压到 ~200KB，由 build_official.py 内联进 HTML，
   不依赖任何外链请求。照片增强仍由 ov_baked.js / 云端负责，失败只影响图片。
   重新烘焙 ov_baked.js 后必须重跑本脚本（build_official.py 开头会自动调用）。 */
import fs from 'fs';
import { fileURLToPath } from 'url';
const dir = fileURLToPath(new URL('.', import.meta.url));
const src = fs.readFileSync(dir + 'ov_baked.js', 'utf8');
const ovr = new Function(src + '\nreturn BAKED_OVR;')();
if (!Array.isArray(ovr) || !ovr.length) throw new Error('BAKED_OVR 解析失败');

let cleared = 0;
function slim(o) {
  if (typeof o === 'string') {
    if (o.startsWith('data:image')) { cleared++; return ''; }
    return o;
  }
  if (Array.isArray(o)) return o.map(slim);
  if (o && typeof o === 'object') { const n = {}; for (const k in o) n[k] = slim(o[k]); return n; }
  return o;
}
// photos 行只带图集排版，album 清成空串会被 applyOverrides 塞进 OVR_ALBUM 造成破图，整类排除
const cards = ovr.filter(r => r.kind !== 'photos').map(slim);
const adds = cards.filter(r => r.kind === 'add').length;
if (!adds) throw new Error('没有 add 记录，结构种子无效');

const head = '/* XS_BAKED_DATA — 离线卡池结构种子（内联，不依赖外链；由 gen_baked_cards.mjs 生成，勿手改）。\n' +
  '   ov_baked.js 是 8.1MB 外链，弱网/云端连不上时它自己也加载不了 —— 那正是最需要离线兜底的时候。\n' +
  '   这里只保留建卡/改名/删除/卡包/封面/拉黑所需的结构记录，内联进 HTML，\n' +
  '   保证任何网络条件下 ALL 都是全量。照片增强仍由 ov_baked.js / 云端负责。 */\n';
const out = head + 'const BAKED_CARDS=' + JSON.stringify(cards) + ';\n';
fs.writeFileSync(dir + 'baked_cards.js', out);
console.log('BAKED_CARDS rows=' + cards.length + ' add=' + adds +
  ' cleared_img=' + cleared + ' bytes=' + out.length);
