import { chromium } from 'playwright';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const url = pathToFileURL(path.resolve('yuannianzi/index.html')).href;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
await p.goto(url); await p.waitForTimeout(300);

const res = await p.evaluate(() => {
  const out = [];
  function simulate(mode, seed) {
    let s = seed || 1;
    Math.random = () => { s = (s * 16807 + 11) % 2147483647; return (s & 0xffff) / 0x10000; };
    YNZ.start();
    const S = YNZ.S;
    let guard = 0, lastActT = -1, target = -1;
    while (!S.over && guard++ < 5000) {
      YNZ._step(0.05);
      if (S.over) break;
      const t = S.t;
      const gapNeed = mode === 'human' ? 0.46 : 0.3;
      if (t - lastActT < gapNeed) continue;
      let acted = false;
      if (S.xk) {
        if (S.gcd <= 0) acted = YNZ.play(S.xk.taste);
        if (acted) { lastActT = t; target = -1; }
        continue;
      }
      if (S.raid) {
        // 先看能不能用醒木，否则接着抖（连击也会顶回去）
        if (S.props[0].n > 0 && S.props[0].cd <= 0) { acted = YNZ.useProp(0); lastActT = t; target = -1; continue; }
        if (S.gcd <= 0) { acted = YNZ.play(S.last >= 0 && S.streak < 4 ? S.last : (target >= 0 ? target : 0)); }
        if (acted) lastActT = t;
        continue;
      }
      if (mode === 'cycle' || mode === 'cycle_noprop' || mode === 'human') {
        if (mode === 'cycle' || mode === 'human') {
          // 道具：全员偏低时用手巾；开新一串前若人多用扇子
          let sum = 0, lo = 0, lowCount = 0;
          for (const f of S.fans) { sum += f.stick; if (f.stick < 0.42) lowCount++; }
          const avg = S.fans.length ? sum / S.fans.length : 1;
          if (lowCount >= 3 && S.props[2].n > 0 && S.props[2].cd <= 0) { acted = YNZ.useProp(2); lastActT = t; continue; }
          if (lowCount >= 3 && S.props[1].n > 0 && S.props[1].cd <= 0 && S.fans.length >= 6) { acted = YNZ.useProp(1); lastActT = t; continue; }
        }
        // 正在凑一串（1-3下）就接着抖完
        if (S.last >= 0 && S.streak > 0 && S.streak < 4) {
          if (S.gcd <= 0) acted = YNZ.play(S.last);
          if (acted) lastActT = t;
          continue;
        }
        // 选新目标：① 街上有对味路人且能招到，优先；② 否则圈里同味最低黏度的
        if (target < 0 || target === S.last) {
          const reach = S.Rdisp + 28 + (S.buffs.fan > 0 ? 26 : 0);
          const urgency = [0, 0, 0, 0];
          for (const w of S.walkers) { if (w.state === 'walk' && Math.abs(w.x - 195) <= reach) urgency[w.taste] += 1.25; }
          for (const f of S.fans) {
            const v = Math.max(0, 1 - f.stick);
            urgency[f.taste] += v * (f.steady ? 1.2 : 2.2);
          }
          urgency[S.last] -= 0.01; // 刚炸完，别连着（会腻）
          if (S.last >= 0 && S.streak >= 4) urgency[S.last] = -9;
          let bi = 0; for (let a = 1; a < 4; a++) if (urgency[a] > urgency[bi]) bi = a;
          target = bi;
        }
        if (mode === 'human' && Math.random() < 0.10) { lastActT = t; continue; }
        if (S.gcd <= 0) acted = YNZ.play(target);
        if (acted) lastActT = t;
        else if (S.last === target && S.streak >= 4) target = -1;
      } else if (mode === 'roundrobin') {
        // 轮着来，不凑四连
        let a = (S.last + 1) % 4;
        if (S.gcd <= 0) acted = YNZ.play(a);
        if (acted) lastActT = t;
      } else if (mode === 'mash') {
        const a = (Math.random() * 4) | 0;
        if (S.gcd <= 0) acted = YNZ.play(a);
        if (acted) lastActT = t;
      }
    }
    out.push({ mode, seed, t: +S.t.toFixed(1), kind: S.kind, fans: S.fans.length, steady: S.fans.filter(f => f.steady).length, charmed: S.charmed, lost: S.lost, bursts: S.bursts, xkOk: S.xkDone, xkFail: S.xkFail, held: S.raidsHeld, rlLost: S.raidsLost });
  }
  for (const seed of [3, 17, 29, 41, 57, 73, 91, 113, 127, 149]) {
    for (const m of ['cycle', 'human', 'roundrobin', 'mash']) simulate(m, seed);
  }
  return out;
});
const g = r => r.fans >= 16 ? '满堂彩' : r.fans >= 12 ? '攒底' : r.fans >= 8 ? '登场' : '没站住';
if (0) console.log(res.map(r => `${r.mode.padEnd(10)} s=${String(r.seed).padEnd(2)} ${('' + r.t).padEnd(5)} ${r.kind === '散了' ? '散场' : '收摊'} 场里=${String(r.fans).padStart(2)} 稳=${String(r.steady).padStart(2)} [${g(r)}] 招${r.charmed} 走${r.lost} 抖${r.bursts}`).join('\n'));
for (const m of ['cycle', 'human', 'roundrobin', 'mash']) {
  const a = res.filter(r => r.mode === m);
  console.log(m, 'avg fans=', (a.reduce((x, y) => x + y.fans, 0) / a.length).toFixed(1), 'grades=', a.map(g).join(','));
}
console.log('errs:', errs.length ? errs : 'none');
await b.close();
