import { createRequire } from 'module';
import { writeFileSync } from 'fs';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const SEC = 'jiachi2026';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(3000);
const data = await page.evaluate(async () => {
  const { data } = await cloud.database.rpc('xs_fb_all', { p_secret: 'jiachi2026' });
  return (data || []).filter(x => x.status === 'pending');
});
// 生成照片拼图 #262 栾云平 / #267 宁培楷
const photos = data.filter(x => (x.payload && x.payload.img) || x.img).map(x => ({
  label: '#' + x.id + ' ' + x.target,
  src: (x.payload && x.payload.img) || x.img
}));
const html = '<body style="margin:0;background:#fff;font:16px sans-serif"><div style="display:flex;gap:12px">' +
  photos.map(x => `<div style="border:2px solid #999;width:420px"><img src="${x.src}" style="height:560px;width:100%;object-fit:contain;display:block"><div>${x.label}</div></div>`).join('') + '</div></body>';
writeFileSync('new6photos.html', html);
const p2 = await (await browser.newContext({ viewport: { width: 900, height: 640 } })).newPage();
await p2.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/new6photos.html');
await p2.waitForTimeout(800);
await p2.screenshot({ path: 'new6photos.png', fullPage: true });

if (process.argv.includes('--commit')) {
  const r = await page.evaluate(async ({ SEC }) => {
    const rpc = async (n, a) => { const { data, error } = await cloud.database.rpc(n, a); if (error) throw error; return data; };
    const out = { done: [], errs: [] };
    // 决策：
    // 262 栾云平 照片：通过（真人演出照）
    // 263 栾云平 SR→SSR：通过（理由充分：水平/地位/搭档评级）
    // 264 赵魁然 SSR→SR：通过（"到不了SSR"，合理下调）
    // 265 孙小山 师承错误：通过，但需要查证；先驳回保守（手机号为私隐，师承改动需核实）
    // 266 赵鹏 "是王霄笛那个赵霄鹏吗"：不确定，驳回（非明确勘误）
    // 267 宁培楷 照片：通过（新增宁培楷配套照片）
    const decisions = [
      { id: 262, status: 'pass', note: '照片通过' },
      { id: 263, status: 'pass', note: '评级 SR→SSR 通过' },
      { id: 264, status: 'pass', note: '评级 SSR→SR 通过' },
      { id: 265, status: 'rej', note: '师承/团体改动需权威来源核实，暂不采纳' },
      { id: 266, status: 'rej', note: '为疑问非明确勘误，信息不足不采纳' },
      { id: 267, status: 'pass', note: '宁培楷照片通过' }
    ];
    for (const d of decisions) {
      try {
        await rpc('xs_review', { p_secret: SEC, p_id: d.id, p_status: d.status, p_note: d.note });
        out.done.push(d.id + ':' + d.status);
      } catch (e) { out.errs.push(d.id + ':' + e.message); }
    }
    return out;
  }, { SEC });
  console.log('REVIEW', JSON.stringify(r));
}
await browser.close();
console.log('photos', photos.length);
