import fs from 'node:fs';

const rv = fs.readFileSync(new URL('../review.js', import.meta.url), 'utf8');
const idx = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); }
};

console.log('[v12.107 审查站正序/倒序可选]');

/* --- 审查站（review.js）--- */
ok('state 带 order', /order:'desc'\}/.test(rv) || /compactOpen:new Set\(\),order:'desc'/.test(rv));
ok('搜索行有排序下拉', /id="rvOrder"/.test(rv));
ok('下拉两个选项', /最新提交优先[\s\S]{0,120}最早提交优先/.test(rv));
ok('切换时重置分页与勾选', /state\.order=orderSel\.value==='asc'\?'asc':'desc';state\.offset=0;state\.selected\.clear\(\)/.test(rv));
ok('师承分栏转 loadLinPending', /if\(state\.tab==='lin'\)loadLinPending\(\);else loadPage\(true\)/.test(rv));
ok('主列表传 p_order', /p_limit:size,p_order:state\.order\|\|'desc'/.test(rv));
ok('师承改调 v5 并传序', /adminRpc\('xs_lin_pending_v5',\{p_order:state\.order\|\|'desc'\}\)/.test(rv));
ok('无残留 v4 调用', !/xs_lin_pending_v4/.test(rv));
ok('切分栏不清 order', !/setTab[\s\S]{0,200}state\.order=/.test(rv));

/* --- 管理台（index.html）用户上传分栏 --- */
ok('aUpOrder 变量存在', /aUpQ='',aUpOrder='desc'/.test(idx));
ok('用户上传传 p_order', /p_limit:BATCH,p_order:aUpOrder\|\|'desc'/.test(idx));
ok('用户上传有排序下拉', /id="aUpOrder"/.test(idx));
ok('aUpInit 绑定排序', /aUpOrder=od\.value==='asc'\?'asc':'desc';aUpLoad\(true\)/.test(idx));
ok('上传栏文案已纠正为过审制', /一律先进审核台/.test(idx) && !/观众上传的照片不经审核直接上线/.test(idx));
ok('版本号已升', /const XS_VER='20261212j'/.test(idx));

/* --- 默认行为不变（不传 p_order 时后端仍按最新在前）--- */
ok('默认仍是 desc 兜底', (rv.match(/\|\|'desc'/g) || []).length >= 2);
ok('保留统一发布入口', /id="reviewPublish"/.test(rv));
ok('保留五个分栏', /rvTabAdd[\s\S]{0,400}rvTabHold/.test(rv));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
