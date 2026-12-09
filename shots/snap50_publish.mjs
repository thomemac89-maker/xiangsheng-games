import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
// 拦截 rpc，记录调用但不真发云端（本地单文件没 cloud 时也不会真发）
await page.addInitScript(() => {
  window.__rpcCalls = [];
});
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/shots/xiangsheng-single.html#admin');
await page.reload();
await page.waitForTimeout(1200);
await page.evaluate(() => { $('aKey').value='jiachi2026'; $('aKeyBtn').click() });
await page.waitForTimeout(500);

const out = {};

// 1. 新建卡按钮能打开编辑器（不依赖 cloud）
out.newCard = await page.evaluate(() => {
  document.querySelector('#aAddTypes button[data-ty="actor"]').click();
  return {
    editorVisible: $('ovEditor').style.display === 'block',
    hasName: !!$('ov_n'), hasEra: !!$('ov_era'), hasDesc: !!$('ov_desc'),
    hasTags: !!$('ov_tags'), hasGo: !!$('ovGo')
  };
});
await page.evaluate(() => $('ovCancel').click());

// 2. 编辑现有卡：全字段（era/region/org/img）
out.editAll = await page.evaluate(() => {
  const c = ALL.find(x => x.name === '侯宝林');
  ovEdit({ kind:'free', payload:{ t:c.key } });
  return { hasEra:!!$('ov_era'), hasRegion:!!$('ov_region'), hasOrg:!!$('ov_org'), hasImg:!!$('ov_img'), hasDesc:!!$('ov_desc') };
});
await page.evaluate(() => $('ovCancel').click());

// 3. 卡包编辑面板：选项 + 加卡
out.pack = await page.evaluate(() => {
  const sel = $('aPackSel'); sel.value = 'classic'; sel.onchange();
  $('pkAdd').value = '马三立';
  $('pkAddBtn').click();
  const picks = document.querySelectorAll('#pkHits .pkpick').length;
  if (picks) document.querySelector('#pkHits .pkpick').click();
  return { picks, hasGo: !!$('pkGo'), hasWhitelistChip: document.querySelectorAll('#aPackBody .pill.no').length };
});

// 4. 图片排版面板：查找 + 编辑器
out.photo = await page.evaluate(() => {
  $('aPhotoCard').value = '崔津箔';
  $('aPhotoBtn').click();
  const picks = document.querySelectorAll('#aPhotoBody .phpick').length;
  if (picks) document.querySelector('#aPhotoBody .phpick').click();
  return { picks, hasUp:!!document.querySelector('.phUp'), hasCov:!!document.querySelector('.phCov'), hasGo:!!$('phGo'), hasAdd:!!$('phAdd') };
});

out.errors = errors;
console.log(JSON.stringify(out, null, 2));
await browser.close();
