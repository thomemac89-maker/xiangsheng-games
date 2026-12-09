import { createRequire } from 'module';
const req=createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const {chromium}=req('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await ctx.addInitScript(() => { localStorage.setItem('lin_pass', '1'); localStorage.setItem('xs_cards_v4', JSON.stringify({ got: {}, man: 0 })); });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 160)); });
await p.goto('http://127.0.0.1:4183/lineage.html', { waitUntil: 'load' });
await p.waitForTimeout(4500);
const info = await p.evaluate(() => {
  const nodes = document.querySelectorAll('#nodes .node');
  const gens = {};
  nodes.forEach(n => { const g = n.dataset.gen; gens[g] = (gens[g] || 0) + 1; });
  const apex = [...document.querySelectorAll('#nodes .node.root')].map(n => n.textContent.trim().slice(0, 12));
  return {
    nodes: nodes.length, gens, apex,
    hq: TREE.hq.length, par: Object.keys(TREE.par).length,
    maxGen: Math.max(...Object.keys(TREE.gen).filter(k => TREE.reach[k]).map(k => TREE.gen[k])),
    edges: document.querySelectorAll('#edgesG .edge-line').length,
    trace: (() => { const c = traceUp('actor:岳云鹏'); return c.map(x => nmOf(x)).join(' → '); })()
  };
});
console.log(JSON.stringify(info, null, 1));
await p.screenshot({ path: '_lin_total.png' });
// 文字模式
await p.evaluate(() => setViewMode('text'));
await p.waitForTimeout(600);
await p.screenshot({ path: '_lin_text.png', fullPage: false });
// 海清页
await p.evaluate(() => setViewMode('hq'));
await p.waitForTimeout(500);
const hqInfo = await p.evaluate(() => ({ rows: document.querySelectorAll('.hqRow').length, intro: !!document.querySelector('.hqIntro') }));
console.log('HQ', JSON.stringify(hqInfo));
await p.screenshot({ path: '_lin_hq.png' });
// 溯源弹层
await p.evaluate(() => { setViewMode('canvas'); showTrace('actor:岳云鹏'); });
await p.waitForTimeout(700);
await p.screenshot({ path: '_lin_trace.png' });
console.log('ERR', errs.slice(0, 6).join(' | ') || 'none');
await b.close();
