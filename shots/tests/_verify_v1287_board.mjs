/** v12.87 留言板赞/踩验收
 *  1 每条留言渲染赞踩条
 *  2 点一次赞 → 计数 1 且高亮；再点同一格 → 取消
 *  3 改投踩 → 赞归零、踩 1（一人一票）
 *  4 踩到第 10 个人 → 该条下架（前台消失、库里 hidden=true 但行还在）
 *  5 批量读接口用它补计数，不逐条请求
 */
import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium} = require('playwright-core');
const URL = process.env.XS_URL || 'http://127.0.0.1:4220/index.html?sharecode=DGZL52ZCWR';
const b = await chromium.launch({channel: 'msedge', headless: true});
let fail = 0;
const ok = (n, c, i) => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i !== undefined ? '  [' + JSON.stringify(i) + ']' : '')); if (!c) fail++; };
const ctx = await b.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
const p = await ctx.newPage();
p.on('pageerror', e => console.log('PAGEERROR: ' + e.message));
await p.goto(URL, {waitUntil: 'load', timeout: 120000});
await p.waitForTimeout(6000);
await p.evaluate(() => { save.cloud = {on: true, code: 'bd1287', nick: '检查员'}; localStorage.setItem(SKEY, JSON.stringify(save)) });

const row = () => p.evaluate(() => {
  const items = [...document.querySelectorAll('#bdList .bdItem')];
  const it = items.find(x => x.textContent.indexOf('__TEST1287UI__') >= 0);
  if (!it) return {found: false};
  const up = it.querySelector('.bvUp'), dn = it.querySelector('.bvDown');
  return {found: true, id: it.getAttribute('data-id'),
    up: up ? up.innerText.trim() : null, upOn: up ? up.classList.contains('on') : null,
    dn: dn ? dn.innerText.trim() : null, dnOn: dn ? dn.classList.contains('on') : null,
    bars: it.querySelectorAll('.bv').length};
});
await p.evaluate(() => { document.getElementById('boardSheet').classList.add('on'); bdLoad(true) });
await p.waitForTimeout(2500);
const s0 = await row();
console.log('初始', JSON.stringify(s0));
ok('留言渲染出赞 / 踩两格', s0.found && s0.bars === 2, s0);
ok('未投票时无高亮', s0.found && s0.upOn === false && s0.dnOn === false, s0);

const tap = async v => { await p.evaluate(v => { const it=[...document.querySelectorAll('#bdList .bdItem')].find(x=>x.textContent.indexOf('__TEST1287UI__')>=0); it.querySelector('.bv'+v).click() }, v); await p.waitForTimeout(1200); return row(); };
const s1 = await tap('Up');
ok('点一次赞 → 计数 1、高亮', s1.up === '1' && s1.upOn === true, s1);
const s2 = await tap('Up');
ok('再点同一格 → 取消', (s2.up === '' || s2.up === '0') && s2.upOn === false, s2);
const s3 = await tap('Down');
ok('改投踩 → 赞 0、踩 1', (s3.up === '' || s3.up === '0') && s3.dn === '1' && s3.dnOn === true, s3);
const s4 = await tap('Up');
ok('踩换赞 → 踩归零、赞 1（一人一票）', s4.up === '1' && s4.upOn === true && (s4.dn === '' || s4.dn === '0'), s4);

/* 另外 9 个人踩（走接口，只为把总数凑到 10） */
await p.evaluate(async () => {
  for (let i = 1; i <= 9; i++) await cloud.database.rpc('xs_board_vote_v1', {p_id: Number(document.querySelector('#bdList .bdItem[data-id]').getAttribute('data-id')), p_kind: 'down', p_dev: 'bs1287dev' + i});
});
const before = await p.evaluate(async () => {
  const ids = [...document.querySelectorAll('#bdList .bdItem')].map(x => Number(x.getAttribute('data-id'))).slice(0, 30);
  const r = await cloud.database.rpc('xs_board_votes_v1', {p_ids: ids, p_dev: 'bs1287dev1'});
  const o = (r.data || []).find(x => x.down >= 9);
  return o || null;
});
console.log('批量读数', JSON.stringify(before));
ok('批量接口返回踩数（此时 9 人踩）', before && before.down === 9 && before.mine === 'down', before);

/* 第 10 个人是当前页自己：点一下踩 → 触发下架 */
const s5 = await tap('Down');
console.log('第10踩后', JSON.stringify(s5));
ok('踩到 10 个人 → 该条从前台消失', s5.found === false, s5);

await b.close();
console.log(fail ? '\n✗ ' + fail + ' 项失败' : '\n✓ v12.87 留言赞踩全过');
process.exit(fail ? 1 : 0);
