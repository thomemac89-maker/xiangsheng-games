import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

/* 万象融铸材料是否真的扣掉：本地部署目录 + 断云，跑真实页面里的 doSynth() / _guardMerge / persistNow */
const SITES = [
  { k: 'xs', dir: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs-lite', host: 'xiaolin-cards.app.workbuddy.host', sc: '6DRUXKP7GH' },
  { k: 'gq', dir: 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/gq', host: 'guyun-cards.app.workbuddy.host', sc: '2F6KT6XEQY' },
];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json' };
let fails = 0;
const ok = (n, c, x = '') => { if (!c) fails++; console.log((c ? 'PASS' : 'FAIL') + ' ' + n + (x ? '  ' + x : '')); };

const browser = await chromium.launch();
for (const s of SITES) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === s.host) {
      if (u.pathname.startsWith('/.cloud/')) return route.abort();          // 断云：不碰真实云库
      const rel = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname);
      const fp = path.join(s.dir, rel);
      if (fs.existsSync(fp) && fs.statSync(fp).isFile()) return route.fulfill({ status: 200, contentType: MIME[path.extname(fp)] || 'application/octet-stream', body: fs.readFileSync(fp) });
      return route.fulfill({ status: 404, body: 'nf' });
    }
    return route.abort();
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
  await page.goto(`https://${s.host}/?sharecode=${s.sc}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(1200);
  await page.locator('#lvOk').click({ timeout: 1500 }).catch(() => {});
  await page.waitForTimeout(300);

  const r = await page.evaluate(() => {
    const g2 = (o, ks) => ks.map(k => (o || {})[k] || 0);
    const sum = a => a.reduce((x, y) => x + y, 0);
    const Hkey = SYNTH_H.map(c => c.key), Gkey = SYNTH_GATE_KEYS, Sk = SYNTH_CARDS.map(c => c.key);
    /* 造材料：11 张 H 各 2 张、两张 UR 宗师各 2 张；神卡先清零好数数 */
    Hkey.forEach(k => { save.got[k] = 2; });
    Gkey.forEach(k => { save.got[k] = 2; });
    Sk.forEach(k => { delete save.got[k]; });
    persistNow();
    const before = { H: g2(save.got, Hkey), G: g2(save.got, Gkey), S: g2(save.got, Sk), man: save.man, lv: save.lv, exp: save.exp, ready: synthReady() };
    doSynth();
    const disk1 = JSON.parse(localStorage.getItem(SKEY) || 'null');
    const after1 = { H: g2(save.got, Hkey), Hd: g2(disk1 && disk1.got, Hkey), G: g2(save.got, Gkey), Gd: g2(disk1 && disk1.got, Gkey), S: g2(save.got, Sk), Sd: g2(disk1 && disk1.got, Sk), man: save.man, lv: save.lv, exp: save.exp, ready: synthReady() };
    doSynth();
    const disk2 = JSON.parse(localStorage.getItem(SKEY) || 'null');
    const after2 = { H: g2(save.got, Hkey), Hd: g2(disk2 && disk2.got, Hkey), G: g2(save.got, Gkey), Gd: g2(disk2 && disk2.got, Gkey), S: g2(save.got, Sk), Sd: g2(disk2 && disk2.got, Sk), man: save.man, lv: save.lv, exp: save.exp, ready: synthReady() };
    /* 材料已用尽，再点一次应被挡住 */
    doSynth();
    const after3 = { S: g2(save.got, Sk), H: g2(save.got, Hkey), man: save.man };
    return { Hn: Hkey.length, Gn: Gkey.length, Sn: Sk.length, manGain: MAN_GAIN.SH, before, after1, after2, after3, hnames: SYNTH_H.map(c => c.name) };
  });

  const noSynth = r.Hn === 0 || r.Sn === 0;
  const okSyn = (n, c, x = '') => { if (noSynth) { console.log('SKIP ' + n + '（本站卡池无 H/SH 卡，融铸不可触发）'); return; } ok(n, c, x); };
  console.log(`\n===== ${s.k} (H=${r.Hn}, UR=${r.Gn}, SH=${r.Sn}, MAN_GAIN.SH=${r.manGain}) =====`);
  console.log('before :', JSON.stringify(r.before));
  console.log('after1 :', JSON.stringify(r.after1));
  console.log('after2 :', JSON.stringify(r.after2));
  console.log('after3 :', JSON.stringify(r.after3));
  console.log('H names:', r.hnames.join(' / '));

  okSyn(`${s.k} 造好材料后融铸可用`, r.before.ready === true);
  okSyn(`${s.k} 第 1 次融铸：内存里 11 张 H 各 -1`, r.after1.H.every(v => v === 1), JSON.stringify(r.after1.H));
  okSyn(`${s.k} 第 1 次融铸：内存里 UR 宗师只扣 1 张（配方 1 张）`, r.after1.G.reduce((a, b) => a + b, 0) === r.before.G.reduce((a, b) => a + b, 0) - 1, JSON.stringify(r.after1.G));
  okSyn(`${s.k} 第 1 次融铸：写进磁盘的存档里 H 也真的 -1`, r.after1.Hd.every(v => v === 1), JSON.stringify(r.after1.Hd));
  okSyn(`${s.k} 第 1 次融铸：写进磁盘的存档里 UR 宗师也真的 -1`, r.after1.Gd.reduce((a, b) => a + b, 0) === r.before.G.reduce((a, b) => a + b, 0) - 1, JSON.stringify(r.after1.Gd));
  okSyn(`${s.k} 第 1 次融铸：神卡 +1`, r.after1.S.reduce((a, b) => a + b, 0) === 1, JSON.stringify(r.after1.S));
  okSyn(`${s.k} 第 1 次融铸：蔓至少 +MAN_GAIN.SH（首铸含成就奖励）`, r.after1.man - r.before.man >= r.manGain, `${r.before.man}->${r.after1.man}`);
  okSyn(`${s.k} 第 1 次融铸：等级 +12`, r.after1.lv - r.before.lv === 12, `${r.before.lv}->${r.after1.lv}`);

  okSyn(`${s.k} 第 2 次融铸：H 各 -1（累计 2→0）`, r.after2.H.every(v => v === 0), JSON.stringify(r.after2.H));
  okSyn(`${s.k} 第 2 次融铸：UR 宗师累计扣 2 张`, r.after2.G.reduce((a, b) => a + b, 0) === r.before.G.reduce((a, b) => a + b, 0) - 2, JSON.stringify(r.after2.G));
  okSyn(`${s.k} 第 2 次融铸：磁盘里 H 为 0、UR 累计扣 2`, r.after2.Hd.every(v => v === 0) && r.after2.Gd.reduce((a, b) => a + b, 0) === r.before.G.reduce((a, b) => a + b, 0) - 2, JSON.stringify(r.after2.Hd) + '/' + JSON.stringify(r.after2.Gd));
  okSyn(`${s.k} 第 2 次融铸：神卡累计 +2`, r.after2.S.reduce((a, b) => a + b, 0) === 2, JSON.stringify(r.after2.S));
  okSyn(`${s.k} 第 2 次融铸：蔓再 +MAN_GAIN.SH`, r.after2.man - r.after1.man === r.manGain, `${r.after1.man}->${r.after2.man}`);
  okSyn(`${s.k} 第 2 次融铸：等级再 +12`, r.after2.lv - r.after1.lv === 12, `${r.after1.lv}->${r.after2.lv}`);
  okSyn(`${s.k} 材料耗尽后 ready=false`, r.after2.ready === false);
  okSyn(`${s.k} 第 3 次点融铸被挡住：神卡不再增加、蔓不变`, r.after3.S.reduce((a, b) => a + b, 0) === 2 && r.after3.man === r.after2.man, JSON.stringify(r.after3));

  /* 刷新页面：从磁盘读回，扣掉的材料不能回来 */
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(1200);
  const rl = await page.evaluate(() => {
    const g2 = (o, ks) => ks.map(k => (o || {})[k] || 0);
    const disk = JSON.parse(localStorage.getItem(SKEY) || 'null');
    return { H: g2(save.got, SYNTH_H.map(c => c.key)), G: g2(save.got, SYNTH_GATE_KEYS), S: g2(save.got, SYNTH_CARDS.map(c => c.key)), Hd: g2(disk && disk.got, SYNTH_H.map(c => c.key)), Gd: g2(disk && disk.got, SYNTH_GATE_KEYS) };
  });
  okSyn(`${s.k} 刷新页面后：H 仍为 0、UR 累计少 2 张、神卡仍在`, rl.H.every(v => v === 0) && rl.G.reduce((a, b) => a + b, 0) === r.before.G.reduce((a, b) => a + b, 0) - 2 && rl.S.reduce((a, b) => a + b, 0) === 2, JSON.stringify(rl));
  okSyn(`${s.k} 页面运行无 JS 报错`, errs.length === 0, errs.slice(0, 2).join(' | '));

  /* 防吞卡能力回归：_guardMerge 的两条性质 */
  const gm = await page.evaluate(() => {
    const out = {};
    /* 1) 平时（没有挂账）：磁盘上有本标签没有的卡，合并要把卡补回来——多标签防吞卡不变 */
    delete save.got.__gm_new__;
    _guardMerge({ _t: (save._t || 0) + 1000, got: { __gm_new__: 2 }, blacklist: [], half: {}, pairUsed: {} });
    out.rescued = save.got.__gm_new__ || 0;
    delete save.got.__gm_new__;
    /* 2) 有挂账时：磁盘旧值先减挂账再取大——别处的 +1 新卡要保留，刚扣的那 1 张不能被补回 */
    save.got.__gm_sp__ = 2; _gotSpent = {}; consumeGot('__gm_sp__', 1);          // 本标签刚扣 1：2→1
    _guardMerge({ _t: (save._t || 0) + 1000, got: { __gm_sp__: 3, __gm_other__: 1 }, blacklist: [], half: {}, pairUsed: {} });
    out.spent = save.got.__gm_sp__;     // 期望 max(1, 3-1)=2，不是 3
    out.other = save.got.__gm_other__ || 0; // 期望 1
    /* 3) 同标签旧快照（_t 不更新）：扣掉的不能被补回 */
    _gotSpent = {}; save.got.__gm_sp2__ = 1; consumeGot('__gm_sp2__', 1);        // 1→0
    _guardMerge({ _t: save._t, got: { __gm_sp2__: 1 }, blacklist: [], half: {}, pairUsed: {} });
    out.zeroed = save.got.__gm_sp2__ || 0; // 期望 0
    _gotSpent = {};
    delete save.got.__gm_sp__; delete save.got.__gm_sp2__; delete save.got.__gm_other__;
    return out;
  });
  ok(`${s.k} 防吞卡不变：无挂账时磁盘新卡仍被补回`, gm.rescued === 2, JSON.stringify(gm));
  ok(`${s.k} 挂账时：别处 +1 保留、刚扣的 1 张不补回（3-1=2）`, gm.spent === 2 && gm.other === 1, JSON.stringify(gm));
  ok(`${s.k} 同标签扣到 0 的卡不被旧快照补回`, gm.zeroed === 0, JSON.stringify(gm));
  await ctx.close();
}
await browser.close();
console.log(fails ? `\nFAILS: ${fails}` : '\nALL SYNTH CHECKS PASS');
process.exit(fails ? 1 : 0);
