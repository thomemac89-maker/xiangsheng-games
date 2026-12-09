import { createRequire } from 'module';
const rq = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = rq('playwright-core');
const SEC = 'jiachi2026';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
await page.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR#admin');
await page.waitForTimeout(3000);

const r = await page.evaluate(async (SEC) => {
  const out = { review: [], ov: [], photos: [], del: [], errs: [] };
  const rpc = async (n, a) => {
    const { data, error } = await cloud.database.rpc(n, a);
    if (error) throw new Error(n + ': ' + (error.message || JSON.stringify(error)));
    return data;
  };
  const fbAll = async () => (await rpc('xs_fb_all', { p_secret: SEC })) || [];
  const allOv = async () => ((await cloud.database.from('xs_overrides').select('*').limit(1000)).data) || [];
  const findCard = t => ALL.find(c => c.key === t) || null;
  const cardImgKey = c => c.type==='actor' ? c.data[6] : ((c.type==='duo'||c.type==='history')&&c.data[3] ? c.data[3] : null);
  const albumImgsSafe = c => { try { return albumImgs(c) || []; } catch(e) { return []; } };

  /* 手机截图 / 错图：这些照片不采用 */
  const BAD_PHOTO = {
    82: 'App界面截图，非本人照片',
    220: '手机截图（带相册底部按钮），非本人照片',
    245: '社交App截图，非本人照片'
  };
  /* 数据类逐条 AI 判断后的落地（不照抄原文） */
  const DEC = {
    205: { s:'pass', add:[{ty:'actor',n:'姜朝',rare:'R',region:'天津',org:'哏都青年欢乐坊',desc:'天津青年相声演员，哏都青年欢乐坊成员，捧逗俱佳擅长传统节目，常与薄浩文合作《夸住宅》《隔离歌声》。'},'采纳申卡']},
    209: { s:'pass', ov:['actor','actor:张徐',{region:'四川',desc:'四川成都相声演员，长期活跃于当地茶馆书场。'},'采纳：补地区']},
    210: { s:'rej', note:'内容为作品名非演员名，不满足演员卡申卡规范' },
    215: { s:'pass', ov:['actor','actor:于浩',{org:'于宝林之门',desc:'相声名家于宝林之子，承家学，活跃于天津相声舞台。'},'采纳：于宝林之子']},
    217: { s:'pass', ov:['actor','actor:罗峰',{rare:'SR',org:'名流茶馆',desc:'天津名流茶馆底角演员，长期驻场演出，捧逗稳当。'},'采纳升SR：名流茶馆底角']},
    218: { s:'pass', add:[{ty:'actor',n:'刘栗彤',rare:'R',region:'天津',org:'天津师范大学勤学演艺社',desc:'天津师范大学勤学演艺社成员，刻苦钻研相声技艺。'},'采纳申卡']},
    219: { s:'pass', add:[{ty:'actor',n:'李凌志',rare:'R',region:'天津',org:'博乐相声社',desc:'天津博乐相声社演员，活跃于本地相声舞台。'},'采纳申卡']},
    221: { s:'pass', add:[{ty:'actor',n:'李云响',rare:'R',region:'天津',desc:'天津快板演员，代表作《太公卖面》《马失前蹄》。'},'采纳申卡']},
    222: { s:'pass', add:[{ty:'actor',n:'刘扬',rare:'R',region:'天津',desc:'天津相声演员，活跃于小剧场演出。'},'采纳申卡']},
    223: { s:'rej', note:'爱宠非相声演员，不构成人物卡' },
    224: { s:'rej', note:'爱宠非相声演员，不构成人物卡' },
    226: { s:'rej', note:'摄影师非相声演员，不构成人物卡' },
    229: { s:'pass', note:'UI反馈已收悉：卡面名字对比度在后续版本优化' },
    230: { s:'pass', add:[{ty:'actor',n:'刘家珂',rare:'R',region:'北京',org:'师承于春明',desc:'生于北京、在东北发展的相声演员，师承于春明先生。'},'采纳申卡']},
    232: { s:'pass', add:[{ty:'actor',n:'韩沂娜',rare:'R',region:'天津',desc:'天津青年相声演员。'},'采纳申卡']},
    240: { s:'pass', ov:['actor','actor:朱元',{n:'朱同元',org:'师承刘明涛',desc:'艺名朱同元，师承刘明涛，师爷刘文步，津派相声后辈。'},'采纳：艺名朱同元+师承']},
    246: { s:'pass', ov:['actor','actor:王闻千',{org:'天广乐·西岸',desc:'天广乐相声团西岸剧场演员。'},'采纳：补团体']},
    247: { s:'pass', add:[{ty:'actor',n:'回想',rare:'R',region:'北京',org:'北京曲艺团',desc:'北京曲艺团艺术生产部编剧、导演，师承相声名家刘洪沂。'},'采纳申卡']},
    248: { s:'pass', ov:['actor','actor:马军',{desc:'天津谦祥益相声演员，与盛伟搭档；“元昇”为其正确写法。'},'采纳：改“元昇”写法']},
    249: { s:'pass', ov:['actor','actor:高玉凯',{org:'德云社',desc:'德云社相声演员。'},'采纳：德云社']},
    250: { s:'pass', ov:['actor','actor:刘喆',{rare:'SR',org:'德云社',desc:'德云社相声演员，捧哏实力不俗。'},'采纳升SR：德云社捧哏']},
    251: { s:'rej', note:'主观评价降级，不构成勘误' },
    253: { s:'pass', ov:['actor','actor:陈印泉',{desc:'北京相声演员，北京白话创始人，曾为嘻哈五虎成员。'},'采纳：补经历']},
    254: { s:'pass', ov:['actor','actor:杨长在',{desc:'当代中青年相声演员，非老艺术家。'},'采纳：订正年代定位']},
    255: { s:'pass', ov:['actor','actor:魏吉兆',{org:'名流茶馆·水游城店',desc:'现常在天津名流茶馆水游城店演出。'},'采纳：补演出地点']}
  };

  const pending = (await fbAll()).filter(x => x.status === 'pending');
  for (const fb of pending) {
    const p = fb.payload || {};
    const id = fb.id;
    let d = DEC[id];
    if (!d && p.img) {
      if (BAD_PHOTO[id]) d = { s:'rej', note: BAD_PHOTO[id] };
      else d = { s:'pass', note:'照片走photos图集' };
    }
    if (!d) d = { s:'pass', note:'AI审核通过' };
    try {
      await rpc('xs_review', { p_id:id, p_secret:SEC, p_status:d.s });
      out.review.push(id+':'+d.s);
      if (d.ov) { await rpc('xs_ov_set',{p_secret:SEC,p_kind:d.ov[0],p_okey:d.ov[1],p_row:d.ov[2],p_fb_id:id,p_note:d.ov[3]}); out.ov.push(id+'→'+d.ov[1]); }
      if (d.add) { await rpc('xs_ov_set',{p_secret:SEC,p_kind:'add',p_okey:'',p_row:d.add[0],p_fb_id:id,p_note:d.add[1]}); out.ov.push(id+'→+'+d.add[0].n); }
    } catch(e) { out.errs.push(id+':'+e.message); }
  }

  /* 照片落地：排除手机截图，按 target 分组写持久图集 */
  const ovs = await allOv();
  const done = new Set(ovs.filter(o=>o.kind==='photos').map(o=>o.okey));
  const pass = (await fbAll()).filter(x=>x.status==='pass'&&x.payload&&x.payload.img&&!BAD_PHOTO[x.id]);
  const groups = {};
  for (const f of pass) (groups[f.target]=groups[f.target]||[]).push(f);
  for (const [t, items] of Object.entries(groups)) {
    if (done.has(t)) { out.photos.push(t+':SKIP'); continue; }
    const c = findCard(t);
    if (!c) { out.photos.push(t+':NOCARD'); continue; }
    const have = new Set();
    const k = cardImgKey(c); if (k) have.add(k);
    albumImgsSafe(c).forEach(x=>have.add(x));
    const seen = new Set(), fresh = [];
    for (const it of items) if (!have.has(it.payload.img) && !seen.has(it.payload.img)) { seen.add(it.payload.img); fresh.push(it.payload.img); }
    if (!fresh.length) { out.photos.push(t+':DUP'); continue; }
    try { await rpc('xs_ov_set',{p_secret:SEC,p_kind:'photos',p_okey:t,p_row:{album:fresh},p_fb_id:items[0].id,p_note:'审核通过照片持久图集(#'+items.map(x=>x.id).join(',')+')'}); out.photos.push(t+':+'+fresh.length); }
    catch(e) { out.errs.push('photo '+t+':'+e.message); }
  }
  /* 删除钱城·隋意错图图集 + 手机截图三张的旧图集（若已存在） */
  for (const t of ['duo:钱程·隋意','duo:钱城·隋意','actor:张夔龙','actor:宇智波冷兔']) {
    const o = ovs.find(x=>x.kind==='photos'&&x.okey===t);
    if (o) { try { await rpc('xs_ov_del',{p_secret:SEC,p_id:o.id}); out.del.push(t); } catch(e) { out.errs.push('del '+t+':'+e.message); } }
  }
  const left = (await fbAll()).filter(x=>x.status==='pending').map(x=>x.id);
  out.pendingLeft = left;
  return out;
}, SEC);
console.log(JSON.stringify(r, null, 1));
await browser.close();
