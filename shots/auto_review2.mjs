import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const SEC = 'jiachi2026';
const IDS = [187, 169, 200, 198, 189, 191]; /* 崔津箔/郝梦春/柳秋行/张伯鑫/封飞宇/陈涌泉 的新图 */
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html');
await page.waitForTimeout(2800);
const r = await page.evaluate(async ({ SEC, IDS }) => {
  const out = [];
  const rpc = async (n, a) => { const { data, error } = await cloud.database.rpc(n, a); if (error) throw new Error(error.message || JSON.stringify(error)); return data; };
  const { data: fb } = await cloud.database.from('xs_feedback').select('id,target,payload').in('id', IDS);
  for (const f of fb || []) {
    const img = f.payload && f.payload.img;
    if (!img) { out.push(f.id + ':noimg'); continue; }
    const c = ALL.find(x => x.key === f.target);
    if (!c) { out.push(f.id + ':nocard'); continue; }
    const have = new Set([cardImgKey(c)].filter(Boolean));
    try { const al = albumImgs(c); if (al) al.forEach(x => have.add(x)); } catch (e) {}
    if (have.has(img)) { out.push(f.target + ':already'); continue; }
    await rpc('xs_ov_set', { p_secret: SEC, p_kind: 'photos', p_okey: f.target, p_row: { album: [img] }, p_fb_id: f.id, p_note: '审核通过照片持久图集(#' + f.id + ')' });
    out.push(f.target + ':+1');
  }
  return out;
}, { SEC, IDS });
console.log(r);
await browser.close();
