import { chromium } from 'playwright';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';

const url = pathToFileURL(path.resolve('yuannianzi/index.html')).href;
const OUT = path.resolve('yuannianzi/_shots');
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
const results = [];
const ok = (name, cond, extra) => { results.push([name, !!cond]); console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(extra || ''))); };

await p.goto(url);
await p.waitForTimeout(500);
ok('标题画面', await p.locator('#start').isVisible());
ok('无脚本错误(初始)', errs.length === 0, errs);
await p.screenshot({ path: path.join(OUT, '10_title.png') });

await p.click('#btnStart');
await p.waitForTimeout(900);
let st = await p.evaluate(() => ({ run: YNZ.S.running, t: +YNZ.S.t.toFixed(2), w: YNZ.S.walkers.length, hint: document.getElementById('hint').textContent }));
ok('开场运行中', st.run && st.t > 0.5, st);
await p.screenshot({ path: path.join(OUT, '11_tutorial_a.png') });

// 第一下：回头
await p.locator('.abtn[data-a="2"]').dispatchEvent('pointerdown');
await p.waitForTimeout(260);
st = await p.evaluate(() => {
  const S = YNZ.S;
  const w = S.walkers.find(x => x.taste === 2);
  return { fans: S.fans.length, hit: w ? +(S.t - w.hitT).toFixed(2) : null, slowT: w ? +w.slowT.toFixed(2) : null, hint: document.getElementById('hint').textContent };
});
ok('第一下回头(未入圈)', st.fans === 0 && st.hit !== null && st.hit <= 1, st);
await p.screenshot({ path: path.join(OUT, '12_turn.png') });

// 第二下：站住
await p.waitForTimeout(700);
await p.locator('.abtn[data-a="2"]').dispatchEvent('pointerdown');
await p.waitForTimeout(500);
st = await p.evaluate(() => ({ fans: YNZ.S.fans.length, charmed: YNZ.S.charmed, hint: document.getElementById('hint').textContent }));
ok('第二下站住入圈', st.fans === 1 && st.charmed === 1, st);
await p.screenshot({ path: path.join(OUT, '13_first_fan.png') });

// 注入推进器（真实时间外快速模拟）
await p.evaluate(() => {
  window.__bot = function (stopFn, maxSec) {
    const S = YNZ.S;
    let lastActT = -1, target = -1;
    const t0 = S.t;
    let guard = 0;
    while (!S.over && guard++ < 6000) {
      if (stopFn(S)) return 'stop';
      if (S.t - t0 > (maxSec || 200)) return 'timeout';
      YNZ._step(0.05);
      if (S.over) return 'over';
      if (stopFn(S)) return 'stop';
      const t = S.t;
      if (t - lastActT < 0.32) continue;
      let acted = false;
      if (S.xk) {
        const xt = S.xk.taste;
        if (S.gcd <= 0) { acted = YNZ.play(xt); }
        if (acted) { lastActT = t; target = -1; }
        else if (S.gcd <= 0) lastActT = t;
        continue;
      }
      if (S.raid) {
        if (S.props[0].n > 0 && S.props[0].cd <= 0) { YNZ.useProp(0); lastActT = t; target = -1; continue; }
        if (S.gcd <= 0) { acted = YNZ.play(S.last >= 0 && S.streak < 4 ? S.last : (target >= 0 ? target : 0)); if (acted) lastActT = t; }
        continue;
      }
      let lowCount = 0;
      for (const f of S.fans) if (f.stick < 0.42) lowCount++;
      if (lowCount >= 3 && S.props[2].n > 0 && S.props[2].cd <= 0) { YNZ.useProp(2); lastActT = t; continue; }
      if (lowCount >= 3 && S.props[1].n > 0 && S.props[1].cd <= 0 && S.fans.length >= 6) { YNZ.useProp(1); lastActT = t; continue; }
      if (S.last >= 0 && S.streak > 0 && S.streak < 4) { if (S.gcd <= 0) { acted = YNZ.play(S.last); if (acted) lastActT = t; } continue; }
      if (target < 0 || target === S.last) {
        const reach = S.Rdisp + 28 + (S.buffs.fan > 0 ? 26 : 0);
        const u = [0, 0, 0, 0];
        for (const w of S.walkers) if (w.state === 'walk' && Math.abs(w.x - 195) <= reach) u[w.taste] += 1.25;
        for (const f of S.fans) u[f.taste] += Math.max(0, 1 - f.stick) * (f.steady ? 1.2 : 2.2);
        if (S.last >= 0 && S.streak >= 4) u[S.last] = -9;
        let bi = 0; for (let a = 1; a < 4; a++) if (u[a] > u[bi]) bi = a;
        target = bi;
      }
      if (S.gcd <= 0) {
        acted = YNZ.play(target);
        if (acted) lastActT = t;
        else if (S.last === target && S.streak >= 4) target = -1;
      }
    }
    return 'end';
  };
});

// 推进到 40s 中盘
let r = await p.evaluate(() => __bot(S => S.t >= 40, 60));
await p.waitForTimeout(250);
st = await p.evaluate(() => ({ t: +YNZ.S.t.toFixed(1), n: YNZ.S.fans.length, st: YNZ.S.fans.filter(f => f.steady).length, bursts: YNZ.S.bursts, hud: document.getElementById('nAll').textContent + '/' + document.getElementById('nSteady').textContent }));
ok('推进到 40s 有观众', r === 'stop' && st.n >= 3, { r, st });
await p.screenshot({ path: path.join(OUT, '14_mid_40s.png') });

// 等到现挂出现
r = await p.evaluate(() => __bot(S => !!S.xk, 40));
await p.waitForTimeout(200);
st = await p.evaluate(() => ({ t: +YNZ.S.t.toFixed(1), xk: !!YNZ.S.xk, txt: document.getElementById('xkText').textContent, vis: !document.getElementById('xk').classList.contains('hidden') }));
ok('现挂卡片出现', r === 'stop' && st.xk && st.vis && st.txt.length > 0, { r, st });
await p.screenshot({ path: path.join(OUT, '15_xiankua.png') });

// 推进等到对台抢圆
r = await p.evaluate(() => __bot(S => !!S.raid, 90));
await p.waitForTimeout(200);
st = await p.evaluate(() => ({ t: +YNZ.S.t.toFixed(1), raid: !!YNZ.S.raid, rival: YNZ.S.rival, vis: !document.getElementById('raid').classList.contains('hidden'), held: YNZ.S.raidsHeld, xk: !!YNZ.S.xk }));
ok('对台抢圆横幅出现', r === 'stop' && st.raid && st.vis && st.rival, { r, st });
await p.screenshot({ path: path.join(OUT, '16_raid.png') });

// 推进到 118s 左右（傍晚/掌灯）
r = await p.evaluate(() => __bot(S => S.t >= 112, 80));
await p.waitForTimeout(250);
st = await p.evaluate(() => ({ t: +YNZ.S.t.toFixed(1), n: YNZ.S.fans.length, place: document.getElementById('place').textContent, clock: document.getElementById('clock').textContent }));
ok('推进到 112s（掌灯）', r === 'stop' && st.t >= 112, { r, st });
await p.screenshot({ path: path.join(OUT, '17_night_112s.png') });

// 走到收摊
r = await p.evaluate(() => __bot(S => false, 60));
await p.waitForTimeout(400);
st = await p.evaluate(() => ({ over: YNZ.S.over, kind: YNZ.S.kind, t: +YNZ.S.t.toFixed(1), grade: document.getElementById('ovGrade').textContent, line: document.getElementById('ovLine').textContent, vis: !document.getElementById('over').classList.contains('hidden'), stats: document.getElementById('ovStats').textContent }));
ok('收摊结算弹层', st.over && st.vis && st.grade.length > 0 && r !== 'timeout', { r, st });
await p.screenshot({ path: path.join(OUT, '18_result.png') });

// 再来一场
await p.click('#btnAgain');
await p.waitForTimeout(700);
st = await p.evaluate(() => ({ run: YNZ.S.running, t: +YNZ.S.t.toFixed(2), fans: YNZ.S.fans.length, overVis: !document.getElementById('over').classList.contains('hidden'), bursts: YNZ.S.bursts }));
ok('再来一场重置正常', st.run && st.t > 0.2 && st.fans === 0 && !st.overVis && st.bursts === 0, st);

// 空场散场：不操作时不会在开场十几秒就判死；招过人后全走光才提前结束
await p.evaluate(() => { const S = YNZ.S; for (let i = 0; i < 600 && !S.over; i++) YNZ._step(0.05); });
st = await p.evaluate(() => ({ over: YNZ.S.over, t: +YNZ.S.t.toFixed(1), kind: YNZ.S.kind }));
ok('不操作不会十几秒就散场', !st.over || st.t > 60, st);

ok('全程无脚本错误', errs.length === 0, errs);
console.log('---', results.filter(x => x[1]).length + '/' + results.length, 'passed');
await b.close();
