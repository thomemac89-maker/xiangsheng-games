import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const SEC = 'jiachi2026';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('file:///C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/deploy-xs/index.html');
await page.waitForTimeout(2800);

const r = await page.evaluate(async (SEC) => {
  const out = { review: [], ovs: [], adds: [], dels: [], photos: [], errs: [] };
  const rpc = async (n, a) => {
    const { data, error } = await cloud.database.rpc(n, a);
    if (error) throw new Error(n + ': ' + (error.message || JSON.stringify(error)));
    return data;
  };
  const fbAll = async () => {
    const data = await rpc('xs_fb_all', { p_secret: SEC });
    return data || [];
  };
  const allOv = async () => {
    const { data, error } = await cloud.database.from('xs_overrides').select('id,kind,okey,note,row').limit(1000);
    if (error) throw new Error('ov: ' + error.message);
    return data || [];
  };

  /* 旧 target 名 → 现名（改名迁移映射） */
  const REN = { 'actor:薄皓文':'actor:薄浩文','duo:孙弢·薄皓文':'duo:孙弢·薄浩文','master:裘英俊·薄皓文':'master:裘英俊·薄浩文','actor:钱程':'actor:钱城','duo:钱程·隋意':'duo:钱城·隋意','master:侯耀文·贾伦':'master:侯耀文·贾仑' };
  const findCard = (t) => { t = REN[t] || t; return ALL.find(c => c.key === t) || null; };

  /* ========= 1. pending 逐条裁决 ========= */
  const DEC = {
    44:{s:'pass', ov:['actor','actor:赵魁然',{rare:'SSR',desc:'河马喜聚班主，天津人气青年演员，网感现挂与津味传统兼具，巅峰状态可越级挑战。'},'采纳升SSR+补介绍']},
    165:{s:'rej', note:'主观评价，不构成勘误'},
    166:{s:'pass', ov:['actor','actor:贾伦',{n:'贾仑',desc:'侯耀文大徒弟，中国铁路文工团说唱团演员，基本功扎实，说学逗唱俱佳。'},'采纳改名贾仑+补介绍'], ov2:['master','master:侯耀文·贾伦',{a:'侯耀文',b:'贾仑',desc:'侯耀文收贾仑为徒，侯门大弟子，铁路文工团薪火相传。'},'师徒卡同步改名']},
    171:{s:'pass', ov:['actor','actor:张庆森',{desc:'与相声泰斗马三立搭档多年的捧哏名家，传统功底深厚，转行宣传后淡出舞台，行家念念不忘。'},'采纳：改马三立搭档介绍']},
    173:{s:'pass', ov:['duo','duo:赵魁然·杜健',{desc:'天津人气青年搭档，以网感现挂和津味段子走红，「友谊北路下午五点半的狗摇头」等名场面出圈，一逗一捧默契十足。'},'采纳改写介绍']},
    175:{s:'pass', ov:['actor','actor:赵泽',{region:'北京',org:'大逗相声',desc:'大逗相声演员，北京本土青年力量，说学逗唱逐项打磨，正往台上立自己的范儿。'},'采纳：大逗相声']},
    176:{s:'pass', del:['duo','duo:张庆森·杨少华','查证无搭档关系，下架该双人卡']},
    181:{s:'pass', ov:['master','master:侯宝林·侯耀文',{desc:'侯家父子——父子而非师徒，侯耀文师承赵佩茹；父子同台传为佳话，耀文后自成一家。'},'采纳：父子非师徒']},
    182:{s:'pass', note:'查证洪顺曲艺社「王朝政」用「政」无误，不改'},
    185:{s:'pass', add:[{ty:'actor',n:'潘云侠',rare:'R',region:'北京',org:'听云轩',desc:'听云轩演员，早年为郭德纲开蒙弟子、李菁大徒弟，天赋出众擅贯口与文哏，现为听云轩副总。'},'申卡采纳']},
    187:{s:'pass', note:'照片走photos图集'},
    188:{s:'pass', add:[{ty:'master',a:'曹云金',b:'李春熠',rare:'R',desc:'曹云金收李春熠为徒；听云轩行五，快板《对唱绕口令》直播观众破十万，为师争气泪洒直播间。'},'申卡实为师徒关系，转师徒卡采纳']},
    190:{s:'pass', ov:['actor','actor:于佑福',{rare:'SSR',desc:'寿字辈女相声演员先驱，师承高德明，捧哏严丝合缝，台风稳健，存世录音足见大师风范。'},'采纳升SSR+修正师承'], del:['master','master:马三立·于佑福','查证师承高德明，马三立师徒卡有误下架']},
    193:{s:'pass', ov:['actor','actor:何信言',{org:'河马喜聚·煜华相声社',desc:'师承赵旭，河马喜聚演员；新华中学煜华相声社2021年社长，学生时代台柱子，现活跃于天津与南京剧场。'},'采纳补师承']},
    194:{s:'pass', add:[{ty:'actor',n:'毛煜坤',rare:'R',region:'宁夏',org:'砚家班',desc:'宁夏砚家班成员，听云杯相声大赛一等奖。'},'申卡采纳']},
    195:{s:'pass', ovWork:{name:'虎口脱险', row:{n:'虎口遐想',desc:'1987年春晚，姜昆、唐杰忠，落入虎口的奇遇，新相声经典。'}}, note:'采纳：虎口遐想'}
  };

  const pending = (await fbAll()).filter(x => x.status === 'pending');
  for (const fb of pending) {
    let d = DEC[fb.id];
    if (!d && fb.payload && fb.payload.img) d = { s: 'pass', note: '照片走photos图集' };
    if (!d) { out.review.push(fb.id + ':NO-DEC'); continue; }
    try {
      await rpc('xs_review', { p_id: fb.id, p_secret: SEC, p_status: d.s });
      out.review.push(fb.id + ':' + d.s);
      if (d.ov) { await rpc('xs_ov_set', { p_secret: SEC, p_kind: d.ov[0], p_okey: d.ov[1], p_row: d.ov[2], p_fb_id: fb.id, p_note: d.ov[3] }); out.ovs.push(fb.id + '+' + d.ov[1]); }
      if (d.ov2) { await rpc('xs_ov_set', { p_secret: SEC, p_kind: d.ov2[0], p_okey: d.ov2[1], p_row: d.ov2[2], p_fb_id: fb.id, p_note: d.ov2[3] }); out.ovs.push(fb.id + '+' + d.ov2[1]); }
      if (d.add) { await rpc('xs_ov_set', { p_secret: SEC, p_kind: 'add', p_okey: '', p_row: d.add[0], p_fb_id: fb.id, p_note: d.add[1] }); out.adds.push(d.add[0].n || (d.add[0].a + '·' + d.add[0].b)); }
      if (d.del) { await rpc('xs_ov_set', { p_secret: SEC, p_kind: 'del', p_okey: d.del[1], p_row: null, p_fb_id: fb.id, p_note: d.del[2] }); out.dels.push(d.del[1]); }
    } catch (e) { out.errs.push(fb.id + ': ' + e.message); }
  }

  /* ========= 2. 专项（幂等）：贾仑 195 虎口遐想 / 盛伟 / 宁培楷 / 姜昆 ========= */
  const ovs = await allOv();
  const hasOv = (pred) => ovs.some(pred);
  try {
    if (!hasOv(o => o.note === '采纳：虎口遐想')) {
      await rpc('xs_review', { p_id: 195, p_secret: SEC, p_status: 'pass' });
      const wc = ALL.find(c => c.type === 'work' && c.name === '虎口脱险');
      if (wc) { await rpc('xs_ov_set', { p_secret: SEC, p_kind: 'work', p_okey: wc.key, p_row: { n: '虎口遐想', desc: '1987年春晚，姜昆、唐杰忠，落入虎口的奇遇，新相声经典。' }, p_fb_id: 195, p_note: '采纳：虎口遐想' }); out.ovs.push('195+' + wc.key); }
    } else out.ovs.push('195:SKIP');
    if (!hasOv(o => o.okey === 'actor:姜昆' && o.note === '代表作名同步虎口遐想')) {
      const jk = ALL.find(c => c.key === 'actor:姜昆');
      if (jk && jk.data[5].includes('虎口脱险')) {
        await rpc('xs_ov_set', { p_secret: SEC, p_kind: 'actor', p_okey: 'actor:姜昆', p_row: { desc: jk.data[5].replace(/虎口脱险/g, '虎口遐想') }, p_note: '代表作名同步虎口遐想' });
        out.ovs.push('姜昆desc');
      }
    } else out.ovs.push('姜昆:SKIP');
  } catch (e) { out.errs.push('195: ' + e.message); }

  /* ========= 3. 专项（幂等）：盛伟（删错图 override + 修 desc，不带图） ========= */
  try {
    if (!hasOv(o => o.okey === 'actor:盛伟' && (o.note || '').includes('修正介绍'))) {
      for (const id of [12, 13, 18]) { try { await rpc('xs_ov_del', { p_secret: SEC, p_id: id }); } catch (e) {} }
      await rpc('xs_ov_set', { p_secret: SEC, p_kind: 'actor', p_okey: 'actor:盛伟', p_row: { desc: '天津谦祥益相声演员，与马军搭档；现就职北京曲艺团，与回想合作双人喜剧《双人成行》反响火爆。' }, p_note: '修正介绍（用户反馈原图有误，已移除）' });
      out.ovs.push('盛伟desc');
    } else out.ovs.push('盛伟:SKIP');
  } catch (e) { out.errs.push('盛伟: ' + e.message); }

  /* ========= 4. 专项（幂等）：宁培楷（作者点名新增） ========= */
  try {
    if (!hasOv(o => o.kind === 'add' && o.row && o.row.n === '宁培楷')) {
      await rpc('xs_ov_set', { p_secret: SEC, p_kind: 'add', p_okey: '', p_row: { ty: 'actor', n: '宁培楷', rare: 'R', region: '天津', org: '连兴茶社·佟门弟子', desc: '天津青年相声演员，师承佟守本，连兴茶社、众友茶馆主力，2010年天津市原创相声大赛二等奖，常演《舞台轶事》《偷斧子》《借火》。' }, p_note: '作者点名新增' });
      out.adds.push('宁培楷');
    } else out.adds.push('宁培楷:SKIP');
  } catch (e) { out.errs.push('宁培楷: ' + e.message); }

  /* ========= 5. photos 持久图集（幂等）：全部 pass 照片补齐（跳过盛伟错图、已在卡上的图、已有 photos 的目标） ========= */
  try {
    const donePhotos = new Set(ovs.filter(o => o.kind === 'photos').map(o => o.okey));
    const pass = (await fbAll()).filter(x => x.status === 'pass' && x.payload && x.payload.img);
    const SKIP = new Set(['actor:盛伟']);
    const groups = {};
    for (const f of pass) {
      const t = REN[f.target] || f.target;
      if (SKIP.has(t)) continue;
      (groups[t] = groups[t] || []).push({ id: f.id, img: f.payload.img });
    }
    for (const [t, items] of Object.entries(groups)) {
      if (donePhotos.has(t)) { out.photos.push(t + ':OV-EXISTS-SKIP'); continue; }
      const c = findCard(t);
      if (!c) { out.photos.push(t + ':NO-CARD-SKIP'); continue; }
      /* 过滤已在卡上的图（原图 FP / ALBUM 相册内） */
      const k = cardImgKey(c);
      const have = new Set();
      if (k) have.add(k);
      try { const al = albumImgs(c); if (al) al.forEach(x => have.add(x)); } catch (e) {}
      const fresh = [];
      const seen = new Set();
      for (const it of items) { if (!have.has(it.img) && !seen.has(it.img)) { seen.add(it.img); fresh.push(it.img); } }
      if (!fresh.length) { out.photos.push(t + ':ALREADY-ON-CARD'); continue; }
      await rpc('xs_ov_set', { p_secret: SEC, p_kind: 'photos', p_okey: t, p_row: { album: fresh }, p_fb_id: items[0].id, p_note: '审核通过照片持久图集(#' + items.map(x => x.id).join(',') + ')' });
      out.photos.push(t + ':+' + fresh.length);
    }
  } catch (e) { out.errs.push('photos: ' + e.message); }

  /* ========= 6. 终态检查 ========= */
  try {
    const left = (await fbAll()).filter(x => x.status === 'pending').map(x => x.id);
    out.pendingLeft = left;
    const { data: ovc } = await cloud.database.from('xs_overrides').select('id', { count: 'exact', head: true });
    out.ovCount = ovc;
  } catch (e) { out.errs.push('check: ' + e.message); }
  return out;
}, SEC);

console.log(JSON.stringify(r, null, 1));
await browser.close();
