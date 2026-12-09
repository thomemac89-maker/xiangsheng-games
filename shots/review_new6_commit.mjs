import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const SEC = 'jiachi2026';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(3000);
const r = await page.evaluate(async ({ SEC }) => {
  const rpc = async (n, a) => { const { data, error } = await cloud.database.rpc(n, a); if (error) throw error; return data; };
  const allOv = async () => ((await cloud.database.from('xs_overrides').select('*').limit(1000)).data) || [];
  const fbAll = async () => (await rpc('xs_fb_all', { p_secret: SEC })) || [];
  const out = { reviewed: [], ov: [], photos: [], errs: [] };

  const ovs = await allOv();
  const photoKeys = new Set(ovs.filter(o => o.kind === 'photos').map(o => o.okey));

  // 262 栾云平照片 / 263 SR→SSR / 264 赵魁然 SSR→SR / 265 驳回 / 266 驳回 / 267 宁培楷照片
  const decisions = [
    { id: 262, s: 'pass', note: '真人演出照，采纳照片' },
    { id: 263, s: 'pass', note: '采纳评级 SR→SSR' },
    { id: 264, s: 'pass', note: '采纳评级 SSR→SR' },
    { id: 265, s: 'rej', note: '师承/团体勘误需权威来源核实，暂不采纳' },
    { id: 266, s: 'rej', note: '疑问非明确勘误，信息不足不采纳' },
    { id: 267, s: 'pass', note: '宁培楷真人演出照，采纳照片' }
  ];
  for (const d of decisions) {
    try {
      await rpc('xs_review', { p_id: d.id, p_secret: SEC, p_status: d.s, p_note: d.note });
      out.reviewed.push(d.id + ':' + d.s);
    } catch (e) { out.errs.push('review ' + d.id + ':' + e.message); }
  }

  // 评级改动
  for (const [id, key, rare] of [[263, 'actor:栾云平', 'SSR'], [264, 'actor:赵魁然', 'SR']]) {
    try {
      await rpc('xs_ov_set', { p_secret: SEC, p_kind: 'actor', p_okey: key, p_row: { rare }, p_fb_id: id, p_note: '采纳评级调整(#' + id + ')' });
      out.ov.push(key + '→' + rare);
    } catch (e) { out.errs.push('ov ' + key + ':' + e.message); }
  }

  // 照片落地（去重，避免重复行）
  const fb = await fbAll();
  for (const [id, key, nm] of [[262, 'actor:栾云平', '栾云平'], [267, 'actor:宁培楷', '宁培楷']]) {
    const item = fb.find(x => x.id === id);
    if (!item || !(item.payload && item.payload.img)) { out.photos.push(key + ':NOIMG'); continue; }
    if (photoKeys.has(key)) { out.photos.push(key + ':已有图集SKIP'); continue; }
    try {
      await rpc('xs_ov_set', { p_secret: SEC, p_kind: 'photos', p_okey: key, p_row: { album: [item.payload.img] }, p_fb_id: id, p_note: '审核通过照片持久图集(#' + id + ')' });
      out.photos.push(key + ':+1');
    } catch (e) { out.errs.push('photo ' + key + ':' + e.message); }
  }

  const left = (await fbAll()).filter(x => x.status === 'pending').map(x => x.id);
  out.pendingLeft = left;
  return out;
}, { SEC });
console.log(JSON.stringify(r, null, 2));
await browser.close();
