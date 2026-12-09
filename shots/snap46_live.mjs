import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const BASE = 'https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR';
const SEC = 'jiachi2026';
let pass = 0, fail = 0;
const t = (name, ok, extra) => { console.log((ok ? '✓' : '✗') + ' ' + name + (extra ? ' | ' + extra : '')); ok ? pass++ : fail++; };
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(BASE); await page.waitForTimeout(3500);

/* 1. overrides 拉取 + photos 图集 */
const o1 = await page.evaluate(() => ({
  ov: OVR.length, photos: Object.keys(OVR_ALBUM).length,
  cui: (albumImgs(ALL.find(c => c.key === 'actor:崔津箔')) || []).length,
  zhou: (albumImgs(ALL.find(c => c.key === 'actor:周一凡')) || []).length,
  shengweiImg: (cardImgKey(ALL.find(c => c.key === 'actor:盛伟')) || '').length,
  shengweiDesc: (ALL.find(c => c.key === 'actor:盛伟') || {}).data?.[5]
}));
t('1.1 overrides+photos图集加载', o1.ov > 60 && o1.photos > 15, JSON.stringify({ ov: o1.ov, photoTargets: o1.photos }));
t('1.2 崔津箔图集≥3张', o1.cui >= 3, 'n=' + o1.cui);
t('1.3 周一凡双图', o1.zhou >= 2, 'n=' + o1.zhou);
t('1.4 盛伟无错图+新介绍', o1.shengweiImg === 0 && /双人成行/.test(o1.shengweiDesc || ''), 'imglen=' + o1.shengweiImg + ' desc=' + (o1.shengweiDesc || '').slice(0, 40));

/* 2. 新卡/改名/下架 */
const o2 = await page.evaluate(() => ({
  npk: !!ALL.find(c => c.key === 'actor:宁培楷'),
  pyx: !!ALL.find(c => c.key === 'actor:潘云侠'),
  myk: !!ALL.find(c => c.key === 'actor:毛煜坤'),
  cs: !!ALL.find(c => c.key === 'master:曹云金·李春熠'),
  jl: !!ALL.find(c => c.key === 'actor:贾仑'),
  hx: ALL.find(c => c.type === 'work' && c.name === '虎口遐想') ? 1 : 0,
  zqsy: ALL.find(c => c.key === 'duo:张庆森·杨少华') ? 1 : 0,
  msy: ALL.find(c => c.key === 'master:马三立·于佑福') ? 1 : 0,
  yzf: (ALL.find(c => c.key === 'actor:于佑福') || {}).rare,
  zk: (ALL.find(c => c.key === 'actor:赵魁然') || {}).rare
}));
t('2.1 新增4卡', o2.npk && o2.pyx && o2.myk && o2.cs, JSON.stringify(o2));
t('2.2 贾仑改名生效', o2.jl);
t('2.3 虎口遐想改名', o2.hx === 1);
t('2.4 错误卡已下架', o2.zqsy === 0 && o2.msy === 0);
t('2.5 于佑福SSR/赵魁然SSR', o2.yzf === 'SSR' && o2.zk === 'SSR');

/* 3. 改名存档迁移（贾伦→贾仑） */
await page.evaluate(() => {
  const s = { lv: 5, exp: 3, got: { 'actor:贾伦': 2, 'actor:岳云鹏': 1 }, blacklist: ['actor:贾伦'], draws: 10 };
  localStorage.setItem('xs_cards_v4', JSON.stringify(s));
  localStorage.setItem('xs_loadoverride_guard', '1');
  localStorage.setItem('xs_cards_v4__t', '1');
  /* 阻止 pagehide 覆盖 */
  localStorage.setItem('xs_cards_v4', JSON.stringify(s));
  window._blockSave = true;
  const orig = localStorage.setItem.bind(localStorage);
  localStorage.setItem = (k, v) => { if (k === 'xs_cards_v4' && window._blockSave) return; orig(k, v); };
});
await page.reload(); await page.waitForTimeout(3500);
const o3 = await page.evaluate(() => ({ jl: save.got['actor:贾仑'] || 0, bl: save.blacklist[0], yyp: save.got['actor:岳云鹏'] || 0 }));
t('3.1 贾伦旧key迁移+计数保留', o3.jl === 2, JSON.stringify(o3));
t('3.2 黑名单同步迁移', o3.bl === 'actor:贾仑', o3.bl);

/* 4. 详情页360°翻转 + 卡背 */
const hasBack = await page.evaluate(() => {
  const c = ALL.find(x => x.key === 'actor:贾仑');
  showDetail(c, [c]);
  const f = document.querySelector('#detailBody .dcard3d');
  return f ? { exists: true, hasImg: !!f.querySelector('.card-back img'), tag: f.querySelector('.bkTag')?.textContent || '' } : { exists: false };
});
t('4.1 详情翻转容器+卡背图', hasBack.exists && hasBack.hasImg, hasBack.tag);
const flip1 = await page.evaluate(() => document.querySelector('#detailBody .dcard3d').classList.toggle('flipped'));
t('4.2 翻转class切换', flip1 === true);
const cbackOk = await page.evaluate(() => typeof CBACK === 'string' && CBACK.startsWith('data:image/jpeg') && CBACK.length > 50000);
t('4.3 CBACK卡背图注入', cbackOk);

/* 5. 拉黑管理 */
const bl = await page.evaluate(() => {
  $('blMgrBtn').click();
  const sheet = $('blackSheet');
  const on = sheet.classList.contains('on');
  const names = [...document.querySelectorAll('#blList .sname')].map(x => x.textContent);
  return { on, names, stat: $('blStat').textContent };
});
t('5.1 拉黑面板显示真名', bl.on && bl.names.includes('贾仑'), JSON.stringify(bl.names));
const bl2 = await page.evaluate(() => {
  document.querySelector('#blList .buyBtn').click();
  return { left: save.blacklist.length };
});
t('5.2 解除拉黑', bl2.left === 0, 'left=' + bl2.left);

/* 6. 免责声明 + 撕口 + tags 编辑器 */
const o6 = await page.evaluate(() => {
  const wm = document.querySelector('.watermark');
  return {
    tearTab: !!document.querySelector('#pack3d .tearTab'),
    plastic: !!document.querySelector('#pack3d .plastic'),
    wmOk: wm && wm.textContent.includes('观众上传'),
    discOk: document.body.innerHTML.includes('免责声明') && document.body.innerHTML.includes('AI 生成'),
    tagsInput: document.body.innerHTML.includes('ov_tags'),
    blBtn: !!$('blMgrBtn')
  };
});
t('6.1 塑料袋撕口元素', o6.tearTab && o6.plastic, 'tab=' + o6.tearTab + ' plastic=' + o6.plastic);
t('6.2 水印免责更新', o6.wmOk);
t('6.3 免责声明块+AI生成', o6.discOk);
t('6.4 编辑器tags字段+拉黑按钮', o6.tagsInput && o6.blBtn);

/* 7. tags override 生效端到端 */
const tagRes = await page.evaluate(async (SEC) => {
  await cloud.database.rpc('xs_ov_set', { p_secret: SEC, p_kind: 'actor', p_okey: 'actor:盛伟', p_row: { tags: '北京曲艺团，双人成行' }, p_note: '测试tags' });
  return true;
}, SEC);
t('7.1 写入tags override', tagRes === true);
await page.reload(); await page.waitForTimeout(3500);
const o7 = await page.evaluate(() => {
  const c = ALL.find(x => x.key === 'actor:盛伟');
  return cardText(c).tags;
});
t('7.2 自定义标签生效', o7.join(',') === '北京曲艺团,双人成行', JSON.stringify(o7));
/* 清理测试 override */
await page.evaluate(async (SEC) => {
  const { data } = await cloud.database.from('xs_overrides').select('id,note').order('id', { ascending: false }).limit(10);
  const tg = (data || []).find(x => x.note === '测试tags');
  if (tg) await cloud.database.rpc('xs_ov_del', { p_secret: SEC, p_id: tg.id });
}, SEC);

/* 8. 无 JS 错误 */
t('8.1 无JS错误', errors.length === 0, errors.join(';').slice(0, 120));

console.log(`\n结果: ${pass} 通过, ${fail} 失败`);
await browser.close();
process.exit(fail ? 1 : 0);
