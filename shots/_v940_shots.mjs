import { createRequire } from 'module';
const req = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await ctx.addInitScript(() => {
  localStorage.setItem('xs_cards_v4', JSON.stringify({ lv: 30, seen: 1, got: { 'actor:马三立': 6, 'actor:侯宝林': 3 }, man: 6000, packs: {}, draws: 20 }));
  localStorage.setItem('ann_v940', '1');
  localStorage.setItem('lin_pass', '1');
  localStorage.setItem('lin_expand', JSON.stringify(['actor:朱绍文']));
});
const p = await ctx.newPage();
p.on('dialog', d => d.accept());
await p.goto('http://127.0.0.1:4173/lineage.html', { waitUntil: 'load' });
await p.waitForTimeout(3500);
await p.evaluate(() => { setViewMode('canvas'); EXPAND = new Set(APEX_KEY); saveExpand(); layoutTree(); render(); fit(); });
await p.waitForTimeout(600);
await p.screenshot({ path: '_lin_pyramid.png' });
// 展开朱门第二代，看金字塔层次
await p.evaluate(() => { EXPAND.add('actor:徐有禄'); EXPAND.add('actor:焦德海'); layoutTree(); render(); fit(); });
await p.waitForTimeout(600);
await p.screenshot({ path: '_lin_pyramid2.png' });

// 图鉴：师承栏投票（造数据）
const p2 = await ctx.newPage();
p2.on('dialog', d => d.accept());
await p2.goto('http://127.0.0.1:4173/index.html?sharecode=DGZL52ZCWR', { waitUntil: 'load' });
await p2.waitForTimeout(1600);
await p2.evaluate(() => document.querySelectorAll('.mask.on').forEach(m => m.classList.remove('on')));
await p2.evaluate(() => {
  LIN_EDGES = [
    { id: 9201, child_key: 'actor:马三立', parent_key: 'actor:周德山', rel: 'shicheng', status: 'confirmed', yes: 3, no: 0, note: '周蛤蟆之徒' },
    { id: 9202, child_key: 'actor:马三立', parent_key: 'actor:侯宝林', rel: 'daila', status: 'pending', yes: 1, no: 0, note: '' },
    { id: 9203, child_key: 'actor:马三立', parent_key: 'actor:马德禄', rel: 'fuzi', status: 'pending', yes: 2, no: 0, note: '父子相传' }
  ];
});
await p2.evaluate(() => { codexBtn.onclick(); });
await p2.waitForTimeout(700);
await p2.evaluate(() => { const c = [...document.querySelectorAll('.cell')].find(x => !x.classList.contains('locked')); if (c) c.click(); });
await p2.waitForTimeout(1200);
// 滚到师承栏
await p2.evaluate(() => { const s = document.querySelector('.linSlot'); if (s) s.scrollIntoView({ block: 'center' }); });
await p2.waitForTimeout(500);
await p2.screenshot({ path: '_lin_vote.png' });

// 对战出阵：情报 + 包袱
await p2.evaluate(() => { document.querySelectorAll('.mask.on').forEach(m => m.classList.remove('on')); battleOpen(); BT.mode = 'bot'; BT.myHand = btPack(); BT.st = btBotSt(); BT.revealSeen = {}; renderBattlePick(); });
await p2.waitForTimeout(900);
await p2.screenshot({ path: '_bt_pick2.png' });
await b.close();
console.log('done');
