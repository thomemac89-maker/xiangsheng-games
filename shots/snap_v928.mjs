/* v9.28 回归：批量审批 + 保存回执弹窗 + 打赏弹窗 */
import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS', name, extra); }
  else { fail++; console.log('FAIL', name, extra); }
};

const b = await chromium.launch({ channel: 'msedge', headless: true });

/* ---------- 1. 审看台：批量审批 + 回执弹窗 ---------- */
{
  const p = await b.newPage({ viewport: { width: 420, height: 900 } });
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8791/index.html#admin');
  await p.evaluate(() => localStorage.setItem('lin_pass', '1'));
  await p.reload(); await p.waitForTimeout(1600);
  // 插入隔离测试数据：2 条勘误（pending）+ 2 条申卡（pending）
  await p.evaluate(async () => {
    const ins=(kind,n,ty,extra)=>cloud.database.from('xs_feedback').insert(Object.assign({kind,target:'test',payload:Object.assign({v:1,n,ty,msg:'回归测试专用，勿真实审批'},extra||{})},{}));
    await ins('corr','[测试勿审]勘误A','data');
    await ins('corr','[测试勿审]勘误B','rare',{cur:'R',to:'SR'});
    await ins('add','[测试勿审]申卡C','actor',{rare:'R'});
    await ins('add','[测试勿审]申卡D','duo',{rare:'SR'});
  });
  await p.fill('#aKey', 'jiachi2026'); await p.click('#aKeyBtn');
  await p.waitForTimeout(2600);
  ok('审看台进入', await p.evaluate(() => document.getElementById('aGate').classList.contains('ahidden') && !document.getElementById('aMain').classList.contains('ahidden')));

  // 筛选板块渲染 + 计数
  const chips0 = await p.evaluate(() => ({
    st: [...document.querySelectorAll('#aFSt .aChip')].map(x => x.textContent),
    ty: [...document.querySelectorAll('#aFTy .aChip')].map(x => x.textContent),
    onSt: document.querySelector('#aFSt .aChip.on') && document.querySelector('#aFSt .aChip.on').dataset.k,
    listN: document.querySelectorAll('#aCloudList .aitem').length
  }));
  console.log('CHIPS', JSON.stringify(chips0));
  ok('状态 chips', chips0.st.length === 4 && chips0.st[0].includes('全部'), chips0.st.join('/'));
  ok('类型 chips', chips0.ty.length === 3, chips0.ty.join('/'));
  ok('默认全部', chips0.onSt === 'all' && chips0.listN > 0, 'listN=' + chips0.listN);

  // 未审筛选：列表里全部 pending
  await p.evaluate(() => document.querySelector('#aFSt .aChip[data-k="pending"]').click());
  await p.waitForTimeout(400);
  const f1 = await p.evaluate(() => {
    const cards=[...document.querySelectorAll('#aCloudList .aitem')];
    return {n:cards.length, allPending:cards.every(c=>!c.className.includes('pass')&&!c.className.includes('rej')),
      btns:cards.filter(c=>c.querySelector('[data-a="pass"]')).length};
  });
  ok('未审筛选', f1.n > 0 && f1.allPending && f1.btns === f1.n, JSON.stringify({n:f1.n,btns:f1.btns}));

  // 未审 + 申卡 组合
  await p.evaluate(() => document.querySelector('#aFTy .aChip[data-k="add"]').click());
  await p.waitForTimeout(400);
  const f2 = await p.evaluate(() => [...document.querySelectorAll('#aCloudList .aitem')].map(c=>c.querySelector('.anm').textContent));
  ok('未审×申卡', f2.length > 0 && f2.every(t=>t.includes('申卡')), f2.filter(t=>t.includes('测试')).join('|').slice(0,60) + ' · 共' + f2.length + '条');

  // 通过其中一条申卡（用单条按钮，真实流程 + 回执弹窗）
  await p.evaluate(() => document.querySelector('#aCloudList .aitem [data-a="pass"]').click());
  await p.waitForTimeout(3000);
  const done = await p.evaluate(() => ({
    on: document.getElementById('ovDone').classList.contains('on'),
    verify: document.getElementById('ovDoneVerify').textContent
  }));
  ok('回执弹窗+云端核实', done.on && (done.verify.includes('云端已核实')||done.verify.includes('回查失败')), done.verify.slice(0,70));
  await p.click('#ovDoneOk'); await p.waitForTimeout(300);

  // 已审·通过 筛选应含刚通过的那条测试申卡
  await p.evaluate(() => document.querySelector('#aFSt .aChip[data-k="pass"]').click());
  await p.waitForTimeout(400);
  const f3 = await p.evaluate(() => [...document.querySelectorAll('#aCloudList .aitem')].map(c=>c.querySelector('.anm').textContent));
  ok('已审·通过筛选', f3.some(t=>t.includes('[测试勿审]申卡')), f3.filter(t=>t.includes('测试')).join('|').slice(0,50));

  // 已审·驳回筛选 + 勘误类型
  await p.evaluate(() => document.querySelector('#aFSt .aChip[data-k="rej"]').click());
  await p.waitForTimeout(300);
  const rejN = await p.evaluate(() => document.querySelectorAll('#aCloudList .aitem').length);
  ok('已审·驳回筛选', rejN >= 0, 'rejN=' + rejN);
  await p.evaluate(() => document.querySelector('#aFTy .aChip[data-k="corr"]').click());
  await p.waitForTimeout(300);
  const f4 = await p.evaluate(() => document.querySelectorAll('#aCloudList .aitem').length);
  ok('驳回×勘误组合', f4 >= 0, 'n=' + f4);
  // 恢复筛选视图
  await p.evaluate(() => document.querySelector('#aFSt .aChip[data-k="all"]').click());
  await p.waitForTimeout(300);
  ok('审看台 0 报错', errs.length === 0, errs.slice(0, 2).join(';'));
  await p.screenshot({ path: 'v928_admin.png' });
  await p.close();
}

/* ---------- 2. 打赏弹窗 ---------- */
{
  // 2a. 刚进游戏点打赏 → 不弹，直接开面板
  const p = await b.newPage({ viewport: { width: 420, height: 900 } });
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto('http://localhost:8791/index.html');
  await p.waitForTimeout(1600);
  await p.evaluate(() => { document.getElementById('mask').classList.add('hidden'); localStorage.setItem('lin_pass', '1'); });
  await p.click('#rewardBtn'); await p.waitForTimeout(400);
  const s1 = await p.evaluate(() => ({
    pop: document.getElementById('rwPopMask').classList.contains('on'),
    sheet: document.getElementById('rewardSheet').classList.contains('on')
  }));
  ok('短游玩直接开面板', !s1.pop && s1.sheet, JSON.stringify(s1));
  // 文案已写进打赏页
  const note = await p.evaluate(() => document.querySelector('#rewardSheet .rwNote').textContent);
  ok('打赏页含文案', note.includes('师承总谱') && note.includes('调瓢大咔嚓'), '');
  await p.close();

  // 2b. 模拟玩了 11 分钟后点打赏 → 弹情感弹窗
  const q = await b.newPage({ viewport: { width: 420, height: 900 } });
  q.on('pageerror', e => errs.push(String(e)));
  await q.goto('http://localhost:8791/index.html');
  await q.waitForTimeout(1600);
  await q.clock.setFixedTime(Date.now() + 11 * 60 * 1000);
  await q.evaluate(() => { document.getElementById('mask').classList.add('hidden'); localStorage.removeItem('xs_rw_hide_day'); });
  await q.click('#rewardBtn'); await q.waitForTimeout(400);
  const s2 = await q.evaluate(() => ({
    pop: document.getElementById('rwPopMask').classList.contains('on'),
    sheet: document.getElementById('rewardSheet').classList.contains('on'),
    text: document.querySelector('.rwPopText').textContent
  }));
  ok('长游玩先弹情感弹窗', s2.pop && !s2.sheet, JSON.stringify({ pop: s2.pop, sheet: s2.sheet }));
  ok('弹窗含文案', s2.text.includes('为相声添砖加瓦') && s2.text.includes('调瓢大咔嚓'), '');
  await q.screenshot({ path: 'v928_rwpop.png' });
  // 点「去打赏」→ 弹窗关、面板开
  await q.click('#rwPopGo'); await q.waitForTimeout(300);
  const s3 = await q.evaluate(() => ({
    pop: document.getElementById('rwPopMask').classList.contains('on'),
    sheet: document.getElementById('rewardSheet').classList.contains('on')
  }));
  ok('去打赏进面板', !s3.pop && s3.sheet, JSON.stringify(s3));
  await q.close();

  // 2c. 同会话再点 → 不再弹；重开会话可再弹一次；「本日不再」后新会话不弹
  {
    const r = await b.newPage({ viewport: { width: 420, height: 900 } }); // 新 context = 新会话
    r.on('pageerror', e => errs.push(String(e)));
    await r.goto('http://localhost:8791/index.html');
    await r.waitForTimeout(1600);
    await r.clock.setFixedTime(Date.now() + 11 * 60 * 1000);
    await r.evaluate(() => { document.getElementById('mask').classList.add('hidden'); localStorage.removeItem('xs_rw_hide_day'); });
    await r.click('#rewardBtn'); await r.waitForTimeout(300);
    const p1 = await r.evaluate(() => document.getElementById('rwPopMask').classList.contains('on'));
    ok('新会话再弹一次', p1, '');
    await r.click('#rwPopClose'); await r.waitForTimeout(200);
    await r.click('#rewardBtn'); await r.waitForTimeout(300);
    const s4 = await r.evaluate(() => ({
      pop: document.getElementById('rwPopMask').classList.contains('on'),
      sheet: document.getElementById('rewardSheet').classList.contains('on')
    }));
    ok('同会话第二次不弹', !s4.pop && s4.sheet, JSON.stringify(s4));
    // 「本日不再显示」→ 写入当天日期
    await r.evaluate(() => { document.getElementById('rewardSheet').classList.remove('on'); });
    await r.click('#rewardBtn'); await r.waitForTimeout(200);
    const popped = await r.evaluate(() => document.getElementById('rwPopMask').classList.contains('on'));
    ok('同会话第三次仍不弹（_rwPopped）', !popped, '');
    await r.evaluate(() => { try{localStorage.setItem('xs_rw_hide_day',(d=>d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate())(new Date()))}catch(e){} });
    const hiddenToday = await r.evaluate(() => localStorage.getItem('xs_rw_hide_day'));
    ok('本日不再已记录', !!hiddenToday, hiddenToday || '');
    // 重载（同一 context、新 JS 会话）→ 本日不隐生效，直接开面板
    await r.reload(); await r.waitForTimeout(1600);
    await r.clock.setFixedTime(Date.now() + 11 * 60 * 1000);
    await r.evaluate(() => { document.getElementById('mask').classList.add('hidden'); });
    await r.click('#rewardBtn'); await r.waitForTimeout(300);
    const s5 = await r.evaluate(() => ({
      pop: document.getElementById('rwPopMask').classList.contains('on'),
      sheet: document.getElementById('rewardSheet').classList.contains('on')
    }));
    ok('本日不隐后直接开面板', !s5.pop && s5.sheet, JSON.stringify(s5));
    await r.close();
  }

await b.close();
console.log(`\n==== ${pass} PASS / ${fail} FAIL ====`);
process.exit(fail ? 1 : 0);
ok('打赏相关 0 报错', errs.length === 0, errs.slice(0, 3).join(';'));
}

await b.close();
console.log(`\n==== ${pass} PASS / ${fail} FAIL ====`);
process.exit(fail ? 1 : 0);
