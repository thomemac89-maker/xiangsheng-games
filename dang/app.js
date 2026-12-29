/* 园子穴头模拟器 · 玩法（v38）
   一包 25 张，1 杵。每一对搭档只能开到自己的一半，另一半必须找人换，两面都到手才算整卡。
   开包结果回到旧站的样子：先看这一包的评级，点哪张看哪张。
   v38：全服限量 20 张「马三立·张庆森」，藏在任意一个包里，只在档上传过云存档的人里抽；
        抽到整卡才搭得上台，身价二十倍、撬价天价、台上效果格外响。
   新手指引拿「侯宝林·郭启儒」当样例：一半先给你，另一半换回来，合璧后进收藏。
   v12：换卡台可以拉黑（双向）；挂单先清旧单，云端已合璧的自愈成整卡；搜不出的半边自动收干净。
   v13：修「成就打不开 / 关不上」「改昵称不生效」「云端集体显示不通」——
        index.html 的面板缺了就现补（旧缓存 HTML 也能跑），启动绑定全加空保护，
        探活改走轻量 GET 并退避重试，改昵称同步到云端历史记录。
   v14：新增「园子」页（拾笑园）——收藏里的人都进班子，一个人可跟搭过的任何一位重配；
        卡详情补五维（活/量/底/稳/火）与同门搭档；园子进度随云存档一起走。
   v38：限量传奇 20 张（云端小表 ≤20 行，只有抽中才调一次）；酥粘改回粘子要散；情绪并了急了、补回想走/一走了之。
   v39：限量传奇身价提到常人两百倍（六十万保底）；马三立·张庆森要等有人抽到整卡，才刷得到人市里。
*/
(function () {
  'use strict';
  window.__APP_VER = '39';
  var $ = function (s) { return document.querySelector(s); };
  var main = $('#main');
  var LS = 'DANG_HJ_V3';
  var SEED = 'dang-hebi-2026';

  var GROUP = { pair: '搭档', actor: '人物', work: '作品' };
  var PACK_SIZE = 25;      /* 一包 25 张 */
  var PACK_COST = 1;       /* 一包 1 杵 */
  var HALF_RATE = 0.1;     /* 这一对还没到手时，每包出其中一边的概率 */
  var LEGEND_RATE = 0.004; /* 限量传奇：每个包 0.4% 掷一次（还要有云存档、还要没抽完 20 张） */
  var LEGEND_ID = 'p070';
  var LEGEND_MAX = 20;     /* 全服限量 20 张 */
  var DEMO_ID = 'p001';    /* 新手指引的样例卡：侯宝林·郭启儒 */
  var CU_START = 20;
  var CU_SIGN = 8;
  var CU_FULL = 5;         /* 合璧一对 */
  var CU_MILE = 6;         /* 图鉴每满 50 张 */
  var MILE_STEP = 50;
  var TASK = { open: 5, offer: 1, swap: 1 };
  var TASK_CU = { open: 2, offer: 2, swap: 4 };
  var MERGE_MILE = [5, 10, 20];  /* 合璧里程碑：凑到 5 / 10 / 20 对 */
  var CU_MERGE = 30;             /* 每档都是 30 杵 */
  var BP_MARK = 'v11';           /* 补发标记：认过就不认第二次 */
  var BP_CU = 30;                /* 给已经在玩的人补的 30 杵 */
  var RETIRED = {};        /* 下架的卡（真删会挪号，所以只在这里挡） */

  /* 评级：旧站那套 UR / SSR / SR / R / N，配色沿用旧站 set-* */
  var TIERS = ['UR', 'SSR', 'SR', 'R', 'N'];
  var TIER_GLOW = {
    UR: ['#ff9fd4', '#fff2d8'], SSR: ['#ffb53a', '#fff2b8'], SR: ['#a96cff', '#efe2ff'],
    R: ['#5aa2ff', '#dfeeff'], N: ['#7fe0b0', '#e6fbf1']
  };

  /* ---------- 成就 ----------
     k 是进度来源（见 achCur），goal 是达标线，cu 是这一条能领多少杵。
     前三条是合璧里程碑：5 / 10 / 20 对，各 30 杵。 */
  var ACHS = [
    /* 合璧里程碑：累计凑成几对整卡，各 30 杵 */
    { id: 'm5',  g: 'mile', k: 'hb', goal: 5,  cu: 30, n: '合璧五对', d: '凑成 5 对搭档整卡' },
    { id: 'm10', g: 'mile', k: 'hb', goal: 10, cu: 30, n: '合璧十对', d: '凑成 10 对搭档整卡' },
    { id: 'm20', g: 'mile', k: 'hb', goal: 20, cu: 30, n: '合璧二十对', d: '凑成 20 对搭档整卡' },
    { id: 'm30', g: 'mile', k: 'hb', goal: 30, cu: 30, n: '合璧三十对', d: '凑成 30 对搭档整卡' },

    /* 卡池 */
    { id: 'c01', g: 'card', k: 'op',   goal: 1,  cu: 5,  n: '头一包',     d: '开出第一包' },
    { id: 'c02', g: 'card', k: 'half', goal: 1,  cu: 5,  n: '起手半边',   d: '拿到第一张半边' },
    { id: 'c03', g: 'card', k: 'hb',   goal: 1,  cu: 10, n: '头一回合璧', d: '第一次把一对凑齐' },
    { id: 'c04', g: 'card', k: 'how',  goal: 1,  cu: 5,  n: '读过规矩',   d: '把玩法说明翻一遍' },
    { id: 'c05', g: 'card', k: 'gd',   goal: 1,  cu: 8,  n: '走过一遍',   d: '跟新手指引走完四步' },
    { id: 'c06', g: 'card', k: 'gt',   goal: 10, cu: 8,  n: '十张在手',   d: '收齐 10 张卡' },
    { id: 'c07', g: 'card', k: 'gt',   goal: 30, cu: 12, n: '三十张',     d: '收齐 30 张卡' },
    { id: 'c08', g: 'card', k: 'gt',   goal: 50, cu: 15, n: '半柜子',     d: '收齐 50 张卡' },
    { id: 'c09', g: 'card', k: 'gt',   goal: 100,cu: 20, n: '一整柜',     d: '收齐 100 张卡' },
    { id: 'c10', g: 'card', k: 'gt',   goal: 200,cu: 30, n: '两柜子',     d: '收齐 200 张卡' },
    { id: 'c11', g: 'card', k: 'ur',   goal: 1,  cu: 12, n: '头一位泰斗', d: '拿到第一张 UR 整卡' },
    { id: 'c12', g: 'card', k: 'ur',   goal: 3,  cu: 30, n: '三位泰斗',   d: '集齐 3 张 UR 整卡' },
    { id: 'c13', g: 'card', k: 'ur',   goal: 5,  cu: 40, n: '五位泰斗',   d: '集齐 5 张 UR 整卡' },
    { id: 'c14', g: 'card', k: 'of',   goal: 1,  cu: 5,  n: '头一挂',     d: '第一次往换卡台挂单' },
    { id: 'c15', g: 'card', k: 'of',   goal: 5,  cu: 8,  n: '摆摊的',     d: '挂单 5 次到换卡台' },
    { id: 'c16', g: 'card', k: 'sw',   goal: 1,  cu: 6,  n: '头一单',     d: '在换卡台成交一单' },
    { id: 'c17', g: 'card', k: 'sw',   goal: 5,  cu: 15, n: '老主顾',     d: '在换卡台成交 5 单' },
    { id: 'c18', g: 'card', k: 'sw',   goal: 20, cu: 25, n: '换卡台的常客', d: '在换卡台成交 20 单' },
    { id: 'c19', g: 'card', k: 'op',   goal: 5,  cu: 8,  n: '五包',       d: '累计开 5 包' },
    { id: 'c20', g: 'card', k: 'op',   goal: 20, cu: 10, n: '手气稳',     d: '累计开满 20 包' },
    { id: 'c21', g: 'card', k: 'op',   goal: 40, cu: 15, n: '一箱一箱拆', d: '累计开满 40 包' },
    { id: 'c22', g: 'card', k: 'sd',   goal: 1,  cu: 5,  n: '头一天',     d: '第一次签到' },
    { id: 'c23', g: 'card', k: 'sd',   goal: 7,  cu: 15, n: '常来',       d: '累计签到 7 天' },
    { id: 'c24', g: 'card', k: 'sd',   goal: 14, cu: 20, n: '半月',       d: '累计签到 14 天' },
    { id: 'c25', g: 'card', k: 'sd',   goal: 30, cu: 25, n: '风雨无阻',   d: '累计签到 30 天' },
    { id: 'c26', g: 'card', k: 'sv',   goal: 1,  cu: 8,  n: '云上有人',   d: '上传一次云存档' },
    { id: 'c27', g: 'card', k: 'lg',   goal: 1,  cu: 100,n: '缘分到了',   d: '抽到限量传奇的马三立·张庆森' },
    { id: 'c28', g: 'card', k: 'ppairrank', goal: 1, cu: 20, n: '搭档榜前十', d: '全服搭档榜进过前 10' },

    /* 园子 */
    { id: 'p01', g: 'park', k: 'pwin', goal: 1,  cu: 8,  n: '头一夜',     d: '开一回锣' },
    { id: 'p02', g: 'park', k: 'pwin', goal: 10, cu: 15, n: '十夜',       d: '开满 10 夜' },
    { id: 'p03', g: 'park', k: 'pwin', goal: 30, cu: 20, n: '满月',       d: '开满 30 夜' },
    { id: 'p04', g: 'park', k: 'pwin', goal: 60, cu: 25, n: '两季',       d: '开满 60 夜' },
    { id: 'p05', g: 'park', k: 'pwin', goal: 100,cu: 40, n: '百夜',       d: '开满 100 夜' },
    { id: 'p06', g: 'park', k: 'ptotal', goal: 10000,  cu: 15, n: '第一万', d: '累计净利到 1 万洋' },
    { id: 'p07', g: 'park', k: 'ptotal', goal: 50000,  cu: 25, n: '五万',   d: '累计净利到 5 万洋' },
    { id: 'p08', g: 'park', k: 'ptotal', goal: 100000, cu: 35, n: '十万',   d: '累计净利到 10 万洋' },
    { id: 'p09', g: 'park', k: 'pbest', goal: 3000,  cu: 12, n: '一夜三千', d: '单夜净利 3,000 洋' },
    { id: 'p10', g: 'park', k: 'pbest', goal: 8000,  cu: 20, n: '一夜八千', d: '单夜净利 8,000 洋' },
    { id: 'p11', g: 'park', k: 'pbest', goal: 15000, cu: 30, n: '一夜万五', d: '单夜净利 15,000 洋' },
    { id: 'p12', g: 'park', k: 'pocc', goal: 60,  cu: 10, n: '六十位',   d: '一夜坐进 60 位观众' },
    { id: 'p13', g: 'park', k: 'pocc', goal: 120, cu: 18, n: '满棚',     d: '一夜坐进 120 位观众' },
    { id: 'p14', g: 'park', k: 'pocc', goal: 200, cu: 30, n: '两百位',   d: '一夜坐进 200 位观众' },
    { id: 'p15', g: 'park', k: 'pfull', goal: 1,  cu: 15, n: '站票卖完', d: '一场坐满九成五' },
    { id: 'p16', g: 'park', k: 'pfull', goal: 10, cu: 30, n: '十回满座', d: '十场坐满九成五' },
    { id: 'p17', g: 'park', k: 'pstreak', goal: 5,  cu: 15, n: '连演五夜',   d: '连着 5 夜开门' },
    { id: 'p18', g: 'park', k: 'pstreak', goal: 10, cu: 22, n: '连演十夜',   d: '连着 10 夜开门' },
    { id: 'p19', g: 'park', k: 'pstreak', goal: 20, cu: 30, n: '连演二十夜', d: '连着 20 夜开门' },
    { id: 'p20', g: 'park', k: 'pback', goal: 1,  cu: 5,  n: '回场',     d: '头一回因为人少回场' },
    { id: 'p21', g: 'park', k: 'pback', goal: 3,  cu: 12, n: '回场三回', d: '三回人不够、票全退' },
    { id: 'p22', g: 'park', k: 'pbetw', goal: 1,  cu: 8,  n: '押中一回', d: '押底第一次押中' },
    { id: 'p23', g: 'park', k: 'pbetw', goal: 10, cu: 25, n: '押中十回', d: '累计押中 10 次' },
    { id: 'p24', g: 'park', k: 'pbetbest', goal: 3, cu: 20, n: '三连中', d: '押底连中 3 把' },
    { id: 'p25', g: 'park', k: 'pbetbest', goal: 5, cu: 35, n: '五连中', d: '押底连中 5 把' },
    { id: 'p26', g: 'park', k: 'pbetnet', goal: 5000, cu: 25, n: '赌运', d: '押底净赢 5,000 洋' },
    { id: 'p27', g: 'park', k: 'pbetn', goal: 20, cu: 15, n: '老赌客', d: '押过 20 把' },
    { id: 'p28', g: 'park', k: 'psign', goal: 500,  cu: 10, n: '招牌五百',   d: '招牌攒到 500' },
    { id: 'p29', g: 'park', k: 'psign', goal: 1500, cu: 18, n: '招牌一千五', d: '招牌攒到 1,500' },
    { id: 'p30', g: 'park', k: 'psign', goal: 3000, cu: 28, n: '金字招牌',   d: '招牌攒到 3,000' },
    { id: 'p31', g: 'park', k: 'plevel', goal: 4, cu: 30, n: '五星园子', d: '把字号挂到顶' },
    { id: 'p32', g: 'park', k: 'pmed', goal: 1,  cu: 8,  n: '头一回捧人', d: '把一个人送上电台' },
    { id: 'p33', g: 'park', k: 'pmed', goal: 5,  cu: 12, n: '捧过五个',   d: '累计捧人 5 次' },
    { id: 'p34', g: 'park', k: 'pmed', goal: 20, cu: 20, n: '老经纪人',   d: '累计捧人 20 次' },
    { id: 'p35', g: 'park', k: 'pfam6', goal: 1, cu: 30, n: '捧出一个角儿', d: '把一个人捧到六级名气' },
    { id: 'p36', g: 'park', k: 'pfam6', goal: 2, cu: 35, n: '两个台柱子',   d: '两个人都到六级名气' },
    { id: 'p37', g: 'park', k: 'pfam6', goal: 3, cu: 45, n: '三个台柱子',   d: '三个人都到六级名气' },
    { id: 'p38', g: 'park', k: 'pcheer', goal: 1, cu: 8,  n: '捧个场',   d: '去别家园子捧一回场' },
    { id: 'p39', g: 'park', k: 'psmash', goal: 1, cu: 10, n: '砸场子',   d: '头一回砸人场子' },
    { id: 'p40', g: 'park', k: 'psmash', goal: 5, cu: 22, n: '惯砸',     d: '累计砸成 5 回' },
    { id: 'p41', g: 'park', k: 'pevt', goal: 10, cu: 18, n: '奇遇连连', d: '累计撞上 10 桩插曲' },
    { id: 'p42', g: 'park', k: 'pride', goal: 1,  cu: 8,  n: '骑一道',   d: '头一回把人派到外头' },
    { id: 'p43', g: 'park', k: 'pride', goal: 10, cu: 18, n: '骑十道',   d: '累计派出去 10 次' },
    { id: 'p44', g: 'park', k: 'priderclean', goal: 5, cu: 20, n: '五道不翻车', d: '捂杵没被听出来 5 回' },
    { id: 'p45', g: 'park', k: 'pkept', goal: 5000, cu: 20, n: '捂了五千', d: '骑一道累计捂下 5,000 洋' },
    { id: 'p46', g: 'park', k: 'plands', goal: 2, cu: 25, n: '开分号',   d: '手上第二块地' },
    { id: 'p47', g: 'park', k: 'plands', goal: 3, cu: 35, n: '三块地',   d: '手上三块地' },
    { id: 'p48', g: 'park', k: 'plands', goal: 4, cu: 42, n: '四块地',   d: '手上四块地' },
    { id: 'p49', g: 'park', k: 'plands', goal: 5, cu: 50, n: '五块地',   d: '手上五块地' },
    { id: 'p50', g: 'park', k: 'plandbuy', goal: 1, cu: 15, n: '买地',     d: '从系统手里买第一块新地' },
    { id: 'p51', g: 'park', k: 'plandbuy', goal: 3, cu: 28, n: '连开三号', d: '从系统手里买 3 块地' },
    { id: 'p52', g: 'park', k: 'plandsell', goal: 1, cu: 8, n: '卖地', d: '把一块地卖回给系统' },
    { id: 'p53', g: 'park', k: 'plandlist', goal: 1, cu: 10, n: '头一回挂牌', d: '在地市挂出一块地' },
    { id: 'p54', g: 'park', k: 'planddeal', goal: 1, cu: 25, n: '地市头一单', d: '在地市把地卖出去' },
    { id: 'p55', g: 'park', k: 'plandgot', goal: 1, cu: 25, n: '从同行手里收地', d: '在地市买进一块地' },
    { id: 'p56', g: 'park', k: 'pg3n', goal: 1,  cu: 10, n: '头一回群口', d: '排一场三人群口' },
    { id: 'p57', g: 'park', k: 'pg3n', goal: 10, cu: 20, n: '群口十夜',   d: '群口上了 10 夜' },
    { id: 'p58', g: 'park', k: 'pyue', goal: 1,  cu: 8,  n: '头一回越了', d: '撞了一回活' },
    { id: 'p59', g: 'park', k: 'pyue', goal: 10, cu: 15, n: '十回越了',   d: '累计撞了 10 回' },
    { id: 'p60', g: 'park', k: 'ppress', goal: 1, cu: 8, n: '倒二压了底', d: '倒二真比底线响，被压了一回' },
    { id: 'p61', g: 'park', k: 'palltop', goal: 1, cu: 35, n: '五场全兜四角', d: '一夜五场都在兜四角以上' },
    { id: 'p62', g: 'park', k: 'ppairopen', goal: 1, cu: 10, n: '一对开场', d: '拿一对搭档开场（打九折也认）' },
    { id: 'p63', g: 'park', k: 'psoloopen', goal: 50, cu: 15, n: '五十场单口开场', d: '单口开场满 50 场' },
    { id: 'p64', g: 'park', k: 'pcashmax', goal: 100000, cu: 30, n: '十万现洋', d: '账上到过 10 万洋' },
    { id: 'p65', g: 'park', k: 'ppalbest', goal: 20, cu: 20, n: '老搭档', d: '一对同台满 20 夜' },
    { id: 'p66', g: 'park', k: 'penc', goal: 1, cu: 10, n: '头一回返场', d: '攒底到兜四角，台下送花篮' },
    { id: 'p67', g: 'park', k: 'penc', goal: 5, cu: 20, n: '五回返场',   d: '返场 5 回' },
    { id: 'p68', g: 'park', k: 'pencmine', goal: 1000, cu: 20, n: '花篮抽成一千', d: '花篮钱里落下一千洋' },
    { id: 'p69', g: 'park', k: 'pseason', goal: 2, cu: 30, n: '走过一季', d: '开满三十夜、进第二季' },
    { id: 'p70', g: 'park', k: 'pmoneyrank50', goal: 1, cu: 12, n: '赚洋榜前五十', d: '全服赚洋榜进过前 50' },
    { id: 'p71', g: 'park', k: 'pmoneyrank10', goal: 1, cu: 30, n: '赚洋榜前十', d: '全服赚洋榜进过前 10' },
    { id: 'p72', g: 'park', k: 'plandrank10', goal: 1, cu: 25, n: '分店榜前十', d: '全服分店榜进过前 10' },
    { id: 'p73', g: 'park', k: 'pgift', goal: 1,  cu: 10, n: '添份子',   d: '头一回掏钱添份子' },
    { id: 'p74', g: 'park', k: 'pgift', goal: 10, cu: 25, n: '拢人心',   d: '添过 10 回份子' },
    { id: 'p75', g: 'park', k: 'pwalk', goal: 1,  cu: 15, n: '散了',     d: '有个铁了心的人走了' },
    { id: 'p76', g: 'park', k: 'prehire', goal: 1, cu: 25, n: '请回来',   d: '花两成身价把走了的人请回来' },
    { id: 'p77', g: 'park', k: 'pfire', goal: 1,  cu: 12, n: '淤了',     d: '把人踢出园子' },
    { id: 'p78', g: 'park', k: 'pchase', goal: 1, cu: 10, n: '赶场',     d: '同一夜让一个人赶了两个场子' },
    { id: 'p79', g: 'park', k: 'pdui', goal: 1,  cu: 10, n: '对活',     d: '在后台对活里连上一对真搭档' },
    { id: 'p80', g: 'park', k: 'pdui', goal: 10, cu: 20, n: '对活十回', d: '后台对活累计连上 10 对' },
    { id: 'p81', g: 'park', k: 'pduiclear', goal: 1, cu: 20, n: '一桌对完', d: '后台对活清盘一回' },
    { id: 'p82', g: 'park', k: 'pduicalm', goal: 1, cu: 15, n: '把话对开了', d: '后台对活清盘时把寒了心的人拢回来' },
    { id: 'p83', g: 'park', k: 'pduifail', goal: 1, cu: 8,  n: '散了桌',   d: '后台对活没对完就散了（桌上对子闹裂穴）' },

    /* 两头打通 */
    { id: 'x01', g: 'link', k: 'lopwin', goal: 1, cu: 10, n: '两头都沾', d: '开过包，也开过锣' },
    { id: 'x02', g: 'link', k: 'lpair',  goal: 1, cu: 20, n: '台上有对，园里有客', d: '合璧 5 对，园子开满 10 夜' },
    { id: 'x03', g: 'link', k: 'lland',  goal: 1, cu: 25, n: '藏卡也置地', d: '收满 50 张卡，手上 3 块地' },
    { id: 'x04', g: 'link', k: 'lur',    goal: 1, cu: 30, n: '捧的是泰斗', d: '集齐 3 张 UR，并捧出一个六级名气' },
    { id: 'x05', g: 'link', k: 'lcheer', goal: 1, cu: 20, n: '又捧又砸', d: '既捧过场，也砸过场子' },
    { id: 'x06', g: 'link', k: 'lbetyue', goal: 1, cu: 25, n: '赌运压过越了', d: '押底三连中，且越了还赚钱', hid: 1 },
    { id: 'x07', g: 'link', k: 'ltrade', goal: 1, cu: 25, n: '买卖都做过', d: '换卡台成交 5 单，地市也卖过地' },
    { id: 'x08', g: 'link', k: 'lg3top', goal: 1, cu: 35, n: '两段群口还满堂', d: '一晚两段群口，五场还全兜四角', hid: 1 },
    { id: 'x09', g: 'link', k: 'lcomeback', goal: 1, cu: 40, n: '死过一回', d: '关张过，又从关张里爬回 5 万洋', hid: 1 },
    { id: 'x10', g: 'link', k: 'pren', goal: 1, cu: 10, n: '换个招牌', d: '给园子改过名' },
    { id: 'x11', g: 'link', k: 'lcloudland', goal: 1, cu: 15, n: '云上也有分号', d: '传过云存档，手上有 2 块地' },
    { id: 'x12', g: 'link', k: 'lweek', goal: 1, cu: 20, n: '七天不断', d: '签到 7 天，园子也开满 7 夜' },

    /* 藏着的：触发之前只写「？？？」 */
    { id: 'h01', g: 'hid', k: 'pbroke', goal: 1, cu: 15, n: '关张', d: '欠到撑不住，园子关了一回', hid: 1 },
    { id: 'h02', g: 'hid', k: 'ppress10', goal: 10, cu: 20, n: '十夜压底', d: '倒二压了攒底十回', hid: 1 },
    { id: 'h03', g: 'hid', k: 'pbetcold', goal: 1, cu: 15, n: '十押十空', d: '押满十把，一把没中', hid: 1 },
    { id: 'h04', g: 'hid', k: 'pindebt', goal: 1, cu: 20, n: '欠着开锣', d: '账上是负数，锣还开了', hid: 1 },
    { id: 'h05', g: 'hid', k: 'pback5', goal: 5, cu: 15, n: '回场五回', d: '回场回满五回', hid: 1 },
    { id: 'h06', g: 'hid', k: 'pallbad', goal: 1, cu: 12, n: '砸了满堂', d: '一夜五场全在闭住了以下', hid: 1 },
    { id: 'h07', g: 'hid', k: 'pmis', goal: 1, cu: 12, n: '误场', d: '赶场没赶上，误了一场', hid: 1 }
  ];


  /* ---------- 索引 ---------- */
  for (var ri = CARDS.length - 1; ri >= 0; ri--) if (RETIRED[CARDS[ri].i]) CARDS.splice(ri, 1);
  var BYID = {}, GROUPS = { pair: [], actor: [], work: [] };
  CARDS.forEach(function (c) { BYID[c.i] = c; GROUPS[c.g].push(c); });
  var NORMAL = GROUPS.actor.concat(GROUPS.work);
  var PAIRS = GROUPS.pair;
  var PAIR_IDX = {};
  PAIRS.forEach(function (c, i) { PAIR_IDX[c.i] = i; });

  /* 门派索引：同一班社 / 家族 / 院团出来的算同门。
     只收有搭档卡的人——点进去得有卡可看。
     惰性建：app.js 先于 park-data.js 加载，顶层拿不到 PARK_DATA。 */
  var GUILD = null, P_FIRST = {};
  function ensureGuild() {
    if (GUILD) return GUILD;
    GUILD = {};
    var P = window.PARK_DATA; if (!P) return GUILD;
    PAIRS.forEach(function (c) {
      [c.a.n, c.b.n].forEach(function (n) {
        if (!P_FIRST[n]) P_FIRST[n] = c.i;
        var k = P[n] && P[n].k; if (!k) return;
        if (!GUILD[k]) GUILD[k] = [];
        if (GUILD[k].indexOf(n) < 0) GUILD[k].push(n);
      });
    });
    return GUILD;
  }

  /* 卡包配色：旧站 PACKS 的 c1/c2 走法，这里按序轮排 */
  var TONES = [
    ['#b8281e', '#6e140f'], ['#1f5f66', '#0d3336'], ['#4a2a70', '#241436'],
    ['#a8721e', '#5a3a08'], ['#2d6b4a', '#123a26'], ['#8a2a44', '#4a1022'],
    ['#2b4a8a', '#122546'], ['#6b3a1a', '#33180a'], ['#7a2f6a', '#3d1236']
  ];
  function toneOf(cid) { return TONES[(PAIR_IDX[cid] || 0) % TONES.length]; }

  /* ---------- 存档 ---------- */
  var S = load();
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(LS) || 'null');
      if (d && (d.v === 3 || d.v === 2)) {
        d.v = 3;
        d.fulls = d.fulls || {}; d.halfs = d.halfs || {};
        d.offers = d.offers || {}; d.rr = d.rr || {}; d.pk = d.pk || {};
        d.dry = d.dry || {};
        d.dt = d.dt || {};
        d.log = d.log || [];
        d.cu = typeof d.cu === 'number' ? d.cu : CU_START;
        d.day = d.day || '';
        d.nf = d.nf || 0;
        d.ms = typeof d.ms === 'number' ? d.ms : 0;
        d.ann = d.ann || '';
        d.gd = d.gd || 0;
        /* v11：累计统计 + 成就进度 + 补发标记 */
        d.st = d.st || {};
        ['op', 'of', 'sw', 'hb', 'how', 'gd', 'sd'].forEach(function (k) {
          d.st[k] = typeof d.st[k] === 'number' ? d.st[k] : 0;
        });
        d.ach = d.ach || {};
        /* 已经在玩的人：认过这一版就补一次 30 杵，之后再进不再补 */
        if (d.bp !== BP_MARK) {
          d.cu += BP_CU;
          d.bp = BP_MARK;
          d._bf = BP_CU;
        }
        return d;
      }
    } catch (e) { }
    return {
      v: 3, cu: CU_START, fulls: {}, halfs: {}, offers: {}, rr: {}, pk: {},
      dry: {}, dt: {}, log: [], nf: 0, ms: 0, day: '', ann: '', gd: 0,
      st: { op: 0, of: 0, sw: 0, hb: 0, how: 0, gd: 0, sd: 0 }, ach: {}, bp: BP_MARK
    };
  }
  function save() {
    try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) { }
    /* v52：每次落盘都叫醒自动云同步（几秒后统一推一次） */
    if (window.DANG_AUTOSYNC) { try { window.DANG_AUTOSYNC.mark(); } catch (e) { } }
  }
  /* 补发只提示一次，标记立刻从存档里去掉，别带进下一次保存 */
  var JUST_BF = S._bf || 0;
  delete S._bf;

  /* ---------- 拥有判定 ---------- */
  function hasFull(cid) { return !!S.fulls[cid]; }
  function halfSideOf(cid) {
    if (S.halfs[cid + '_a']) return 'a';
    if (S.halfs[cid + '_b']) return 'b';
    return null;
  }
  function pairState(cid) {
    if (hasFull(cid)) return 'full';
    if (halfSideOf(cid)) return 'half';
    return 'none';
  }

  /* ---------- 黑名单 ----------
     拉黑一个人：换卡台上不再显示他的挂单，也不再和他配对成交。
     这个标记同时记到云端（xs_dp_blocks），两个方向都看不见对方的单。
     本机存一份方便离线也能过滤；每次进站从云端拉回来对齐。 */
  var LS_BLOCK = 'DANG_BLOCK_V1';
  var BLOCK = {};
  (function () {
    try {
      (JSON.parse(localStorage.getItem(LS_BLOCK) || '[]') || []).forEach(function (x) {
        if (x && x.u) BLOCK[x.u] = { n: x.n || '', at: x.t || 0 };
      });
    } catch (e) { }
  })();
  function saveBlock() {
    try {
      localStorage.setItem(LS_BLOCK, JSON.stringify(Object.keys(BLOCK).map(function (u) {
        return { u: u, n: BLOCK[u].n, t: BLOCK[u].at };
      })));
    } catch (e) { }
  }
  function blockN() { return Object.keys(BLOCK).length; }
  function isBlocked(u) { return !!(u && BLOCK[u]); }
  function blockUid(u, nick) {
    if (!u) return;
    if (u === DANG_CLOUD.uid) { toast('这是你自己挂的单'); return; }
    BLOCK[u] = { n: nick || '某人', at: Date.now() }; saveBlock();
    if (DANG_CLOUD.isOn()) DANG_CLOUD.block(u, true);
    render();
    toast('不再看 ' + (nick || '他') + ' 挂的单');
  }
  function unblockUid(u) {
    if (!BLOCK[u]) return;
    delete BLOCK[u]; saveBlock();
    if (DANG_CLOUD.isOn()) DANG_CLOUD.block(u, false);
    toast('放回来了');
    if (view.tab !== 'swap') { render(); return; }
    render();
  }
  /* 云端那份是权威：换了设备、清了缓存，拉回来接着用 */
  function syncBlock() {
    if (!DANG_CLOUD.isOn() || !DANG_CLOUD.blocks) return;
    DANG_CLOUD.blocks().then(function (r) {
      var arr = (r && r.list) || [];
      var add = 0;
      arr.forEach(function (x) {
        if (!x || !x.uid || BLOCK[x.uid]) return;
        BLOCK[x.uid] = { n: x.nick || '', at: x.at ? Date.parse(x.at) || 0 : 0 }; add++;
      });
      if (add) { saveBlock(); if (view.tab === 'swap') loadBoard(); }
    });
  }
  function showBlock() {
    var keys = Object.keys(BLOCK);
    var h = '<h3>黑名单</h3><div class="sub">拉黑之后，换卡台上不显示他的单，他也看不到你的单</div>';
    if (!keys.length) {
      h += '<div class="empty" style="padding:22px 0">还没有拉黑谁<br>换卡台上每单右边有个「拉黑」</div>';
    } else {
      h += '<div class="taskBox"><div class="ledger">'
        + keys.map(function (u) {
          return '<div class="lrow"><span>' + esc(BLOCK[u].n || ('玩家 ' + String(u).slice(-4).toUpperCase())) + '</span>'
            + '<button class="btn ghost" data-unblk="' + esc(u) + '" style="width:auto;height:28px;padding:0 12px;font-size:11px">解除</button></div>';
        }).join('')
        + '</div></div>';
      h += '<p class="achTip">拉黑只挡换卡台，不影响已经成交的记录；换了设备也会跟过来。</p>';
    }
    h += '<button class="btn ghost" onclick="__close()">关上</button>';
    sheet(h);
    document.querySelectorAll('#mask [data-unblk]').forEach(function (b) {
      b.addEventListener('click', function () {
        unblockUid(b.dataset.unblk);
        showBlock();
      });
    });
  }

  /* ---------- 提示 / 弹层 ---------- */
  var toastT = null;
  function toast(m) {
    var el = $('#toast');
    el.textContent = m; el.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { el.classList.remove('on'); }, 2300);
  }
  function sheet(html) {
    var m = $('#mask');
    /* 弹层一开，指引就别再来抢：两层全屏叠一起，玩家只会觉得点不动 */
    clearTimeout(GUIDE_T);
    var g = $('#guide'); if (g) g.classList.remove('on');
    m.innerHTML = '<div class="dlg"><button class="x" onclick="__close()">×</button>' + html + '</div>';
    /* 开包结果层比弹层高，从结果页点卡详情时要把弹层再抬一层 */
    m.classList.toggle('over', !!document.querySelector('#openMask.on'));
    m.classList.add('on');
  }
  function closeSheet() {
    var m = $('#mask'); m.classList.remove('on'); m.innerHTML = '';
    /* 公告、弹层关掉之后，还没走过指引的补一次（别让它跟别的面板抢同一时刻） */
    if (!S.gd && !guideBusy() && !document.body.dataset.act) {
      clearTimeout(GUIDE_T);
      GUIDE_T = setTimeout(function () {
        if (!S.gd && !guideBusy()) startGuide();
      }, 1200);
    }
  }
  window.__close = closeSheet;
  /* 园子每演完一夜叫一次：隐藏成就触发就现形，不等到翻成就页 */
  window.__achAuto = function () { return autoHiddenAch(); };
  /* 园子里那些「看榜」都往这走：跳到榜单页并定到那一段 */
  window.__goRank = function (kind) {
    RANK_KIND = kind === 'land' ? 'land' : kind === 'pair' ? 'pair' : 'money';
    view.tab = 'rank';
    render();
    try { window.scrollTo(0, 0); } catch (e) { }
  };
  $('#mask').addEventListener('click', function (e) { if (e.target.id === 'mask') closeSheet(); });

  function copyText(t) {
    /* v39：剪贴板被拒（没给权限 / 老浏览器）时退回老办法；两样都不行才算失败，别让按钮白点 */
    function legacy() {
      try {
        var ta = document.createElement('textarea');
        ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var ok = false; try { ok = document.execCommand('copy'); } catch (e) { }
        document.body.removeChild(ta);
        return !!ok;
      } catch (e) { return false; }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(t).catch(function () {
        return legacy() ? null : Promise.reject(new Error('copy fail'));
      });
    }
    return new Promise(function (res, rej) { if (legacy()) res(); else rej(new Error('copy fail')); });
  }

  /* ---------- 卡面（旧站 .card-face 结构；一律普通卡 set-N，不出评级徽章） ---------- */
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m];
    });
  }
  var WM = '仅供娱乐 · 非官方 · 图文整理自公开资料与观众上传 · 非商用 · 侵权请联系删除';

  function imgTag(k) {
    if (!k || !PHOTOS[k]) return '';
    return '<img src="' + PHOTOS[k] + '" alt="" loading="lazy"'
      + ' onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'flex\'">';
  }
  /* 照片按「默认键 → 人名」两条路找：旧站的图有人名键，云端图有 actor: 键，
     卡池里烘的 p 标记可能过期，所以这里一律再按人名兜一次。 */
  function photoKeyOf(p) {
    if (!p) return '';
    if (p.p && PHOTOS[p.p]) return p.p;
    if (PHOTOS[p.n]) return p.n;
    return '';
  }
  function photoOf(p) { return imgTag(photoKeyOf(p)); }
  function artNone(name) {
    return '<div class="art-none"><div class="seal">' + esc(String(name || '？').slice(0, 1)) + '</div>'
      + '<div class="vname">' + esc(name || '') + '</div>'
      + '<div class="none-tip">暂无影像资料 · 名帖代之</div></div>';
  }
  function pairPhoto(c, side) {
    var p = (side === 'a') ? c.a : c.b;
    var own = photoOf(p);
    if (own) return own;
    if (c.u && PHOTOS[c.u]) {
      return '<img class="duo-cut ' + (side === 'a' ? 'l' : 'r') + '" src="' + PHOTOS[c.u] + '" alt="">';
    }
    return '';
  }
  function artBody(c, side) {
    var p = (side === 'a') ? c.a : c.b;
    var img = (c.g === 'pair') ? pairPhoto(c, side) : photoOf(p);
    return img
      ? img + artNone(p.n).replace('class="art-none"', 'class="art-none" style="display:none"')
      : artNone(p.n);
  }
  function artHtml(c, side, cls) {
    return '<div class="card-art' + (cls ? ' ' + cls : '') + '" style="--opos:18%">' + artBody(c, side) + '</div>';
  }
  function duoArtHtml(c) {
    return '<div class="card-art duo-art">'
      + '<div class="duo-pane">' + artBody(c, 'a') + '</div>'
      + '<div class="duo-pane">' + artBody(c, 'b') + '</div>'
      + '<div class="seam"></div>'
      + '</div>';
  }
  function duoInfoHtml(c) {
    var tags = [];
    [c.a.m, c.a.g, c.b.g].forEach(function (x) { if (x && tags.indexOf(x) < 0) tags.push(x); });
    /* 两边都没照片时卡面走名帖，名字已经在名帖上写过一遍，这里不再重复 */
    var noArt = !photoOf(c.a) && !photoOf(c.b);
    return '<div class="card-info duo-info' + (noArt ? ' noart' : '') + '">'
      + '<div class="cname">' + esc(c.a.n) + '<i>·</i>' + esc(c.b.n) + '</div>'
      + '<div class="cmeta">' + tags.slice(0, 2).map(function (x) {
        return '<span class="chip">' + esc(x) + '</span>';
      }).join('') + '</div>'
      + (c.d ? '<div class="cdesc">' + esc(c.d) + '</div>' : '')
      + '<div class="watermark">' + WM + '</div>'
      + '</div>';
  }
  function infoHtml(c, side) {
    var p = (side === 'a') ? c.a : c.b;
    var tags = [p.m, p.g].filter(Boolean);
    var desc = p.d || (c.g === 'pair' ? (c.d || '') : '');
    /* 没照片的卡面上已是一张写了大名的名帖，下面别再重复一遍名字 */
    return '<div class="card-info' + (photoOf(p) ? '' : ' noart') + '">'
      + '<div class="cname">' + esc(p.n) + '</div>'
      + (tags.length ? '<div class="cmeta">' + tags.map(function (x) {
        return '<span class="chip">' + esc(x) + '</span>';
      }).join('') + '</div>' : '')
      + (desc ? '<div class="cdesc">' + esc(desc) + '</div>' : '')
      + '<div class="watermark">' + WM + '</div>'
      + '</div>';
  }
  function faceInner(c, side) { return artHtml(c, side) + infoHtml(c, side); }

  /* 半卡：就是这一对整卡被撕下的那一半本身——宽度只有整卡一半，5:7 的一张竖卡。
     窄了以后简介挤不下，只留一张脸 + 名字；撕口在内侧那条边，锯齿 + 纸纤维白边。 */
  function halfFace(c, side) {
    var p = (side === 'a') ? c.a : c.b;
    /* 半卡窄，名帖上的小字看不清，底下的名字照留 */
    return artHtml(c, side)
      + '<div class="card-info halfInfo"><div class="cname">' + esc(p.n) + '</div>'
      + '<div class="watermark">' + WM + '</div></div>';
  }
  function halfWrap(c, side) {
    var tb = (c.s === 'tb');
    return '<div class="dcard half ' + (tb ? 'tb' : 'lr') + ' only-' + side + ' set-' + c.t + '">'
      + '<div class="card-face">' + halfFace(c, side) + '</div>'
      + (tb ? '' : '<div class="tearEdge ' + side + '"></div>')
      + '<div class="halfTag">' + sideLabel(c, side) + '</div>'
      + '<div class="halfRibbon">另半在别人手上</div>'
      + '</div>';
  }
  function fullWrap(c) {
    if (c.s === 'lr') {
      return '<div class="dcard lr full duo set-N">'
        + '<div class="card-face solo">' + duoArtHtml(c) + duoInfoHtml(c) + '</div>'
        + '</div>';
    }
    return '<div class="dcard tb full set-N">'
      + '<div class="card-face">' + artHtml(c, 'b') + infoHtml(c, 'a') + '</div>'
      + '</div>';
  }

  /* 大卡：旧站 .card3d，正反两面、可拖动旋转、松手回正 */
  var CBACK = 'data:image/svg+xml;utf8,'
    + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 236 336">'
      + '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
      + '<stop offset="0" stop-color="#2e4055"/><stop offset="1" stop-color="#0f1722"/></linearGradient></defs>'
      + '<rect width="236" height="336" fill="url(#g)"/>'
      + '<rect x="12" y="12" width="212" height="312" fill="none" stroke="#d9b97a" stroke-opacity=".45"/>'
      + '<rect x="19" y="19" width="198" height="298" fill="none" stroke="#d9b97a" stroke-opacity=".22"/>'
      + '<text x="118" y="176" text-anchor="middle" font-family="KaiTi,serif" font-size="34" fill="#d9b97a" fill-opacity=".85" letter-spacing="6">园子穴头</text>'
      + '</svg>');

  function bigCard(c, side) {
    var front, half = false;
    if (c.g === 'pair' && side) { front = faceInner(c, side); half = true; }
    else if (c.g === 'pair') { front = duoArtHtml(c) + duoInfoHtml(c); }
    else { front = artHtml(c, 'b') + infoHtml(c, 'a'); }
    var extra = '';
    if (half) {
      extra = '<div class="tearEdge ' + side + '"></div>'
        + '<div class="halfTag">' + sideLabel(c, side) + '</div>';
    }
    return '<div class="card3d' + (half ? ' is-half only-' + side : '') + '" data-flip="1">'
      + '<div class="card-face tex-gloss' + (half ? ' torn' : '') + '">' + front + '</div>'
      + '<div class="card-back">'
      + '<img src="' + CBACK + '" alt="">'
      + '<div class="bkTag">园子穴头模拟器 · 点卡翻转</div></div>'
      + extra
      + '</div>';
  }
  function bindCardSpin(el, base) {
    if (!el || el.__spin) return;
    var ry = base || 0, rx = 0, dragging = false, moved = false, sx = 0, sy = 0, ry0 = 0, rx0 = 0;
    var apply = function () {
      el.style.setProperty('--ry', ry + 'deg');
      el.style.setProperty('--rx', rx + 'deg');
    };
    /* 初始不写内联 --ry：.card3d 默认 180（背面起手），.flip 类负责翻到正面。
       一旦拖动过才用内联变量接管，否则内联会盖住 .flip。 */
    el.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      try { el.style.transition = 'none'; } catch (x) { }
      clearTimeout(el.__snapT);
      var cur = parseFloat(getComputedStyle(el).getPropertyValue('--ry'));
      var curx = parseFloat(getComputedStyle(el).getPropertyValue('--rx'));
      if (!isNaN(cur)) ry = cur;
      if (!isNaN(curx)) rx = curx;
      dragging = true; moved = false; sx = e.clientX; sy = e.clientY; ry0 = ry; rx0 = rx;
      try { el.setPointerCapture(e.pointerId); } catch (x) { }
    });
    el.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) + Math.abs(dy) > 5) moved = true;
      ry = ry0 + dx * 0.85;
      rx = Math.max(-34, Math.min(34, rx0 - dy * 0.22));
      apply();
    });
    var end = function (e) {
      if (!dragging) return;
      dragging = false;
      try { el.releasePointerCapture(e.pointerId); } catch (x) { }
      if (moved) {
        ry = Math.round(ry / 180) * 180; rx = 0;
        try { el.style.transition = 'transform .4s cubic-bezier(.2,.85,.25,1)'; } catch (x) { }
        apply();
        clearTimeout(el.__snapT);
        el.__snapT = setTimeout(function () { try { el.style.transition = ''; } catch (x) { } }, 450);
      }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('click', function (e) {
      if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; return; }
      /* 翻面：拖动过之后内联变量生效，必须由这里改，不能再靠 .flip 类 */
      var cur = parseFloat(el.style.getPropertyValue('--ry'));
      if (isNaN(cur)) cur = parseFloat(getComputedStyle(el).getPropertyValue('--ry'));
      if (isNaN(cur)) cur = 180;
      ry = Math.round((cur + 180) / 180) * 180;
      rx = 0;
      try { el.style.transition = 'transform .62s cubic-bezier(.22,.8,.28,1)'; } catch (x) { }
      apply();
      clearTimeout(el.__snapT);
      el.__snapT = setTimeout(function () { try { el.style.transition = ''; } catch (x) { } }, 650);
    }, true);
    el.__spin = true;
  }

  function cardLabel(c) {
    if (c.g === 'pair') return c.a.n + ' · ' + c.b.n;
    return c.a.n;
  }
  function sideLabel(c, side) {
    if (c.s === 'tb') return side === 'b' ? '上半' : '下半';
    return side === 'a' ? '左半' : '右半';
  }

  /* ---------- 交换码：DP-<卡号>-<面>-<持码人标记>-<签名> ----------
     带对方标记是为了「不能自己换自己」：你自己生成的两面，标记都是你自己的，输入会被拒。
     这仍是信任制（离线没法验证对方真握着那一面），只防手滑，不防存心。 */
  function uidTag() {
    var u = String(DANG_CLOUD.uid || 'guest');
    return u.slice(-6).toUpperCase();
  }
  function sig(cid, side, tag) {
    var s = SEED + '|' + cid + '|' + side + '|' + tag, h = 5381, i;
    for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) & 0x7fffffff;
    return ('000' + h.toString(36)).slice(-5).toUpperCase();
  }
  function makeCode(cid, side) {
    var tag = uidTag();
    return 'DP-' + cid.toUpperCase() + '-' + side.toUpperCase() + '-' + tag + '-' + sig(cid, side, tag);
  }
  function parseCode(t) {
    var m = String(t || '').toUpperCase().replace(/\s+/g, '')
      .match(/DP-([PAW]\d{3})-([AB])-([0-9A-Z]{4,8})-([0-9A-Z]{5})/);
    if (!m) return null;
    var cid = m[1].toLowerCase(), side = m[2].toLowerCase(), tag = m[3];
    if (!BYID[cid]) return null;
    if (sig(cid, side, tag) !== m[4]) return null;
    return { cid: cid, side: side, tag: tag };
  }

  /* ---------- 限量传奇（v38）：全服限量 20 张，本机看到的播报 ---------- */
  var LEGEND = null;      /* {n, left, holders} 已抽几张、余几张、持有人（最多 20 条） */

  /* ---------- 杵 ---------- */
  function today() { return new Date().toISOString().slice(0, 10); }
  function ensureDay() {
    var t = today();
    if (!S.dt || S.dt.d !== t) S.dt = { d: t, open: 0, offer: 0, swap: 0, got: {} };
    S.dt.got = S.dt.got || {};
    return S.dt;
  }
  function logCu(n, why) {
    S.log = S.log || [];
    S.log.unshift({ t: Date.now(), n: n, w: why });
    if (S.log.length > 12) S.log.length = 12;
  }
  function addCu(n, why) {
    S.cu = Math.max(0, S.cu + n);
    logCu(n, why || '');
    save();
    if (why) toast(why + '　+' + n + ' 杵');
    var el = $('#cuNum'); if (el) el.textContent = S.cu;
  }
  function spendCu(n, why) {
    if (S.cu < n) return false;
    S.cu -= n; logCu(-n, why || '');
    save();
    var el = $('#cuNum'); if (el) el.textContent = S.cu;
    return true;
  }
  /* 合璧计数（只有换卡台成交才算「老主顾」）；
     合璧对数本身不单独记——直接数手里的搭档整卡，整卡不会失去，
     所以老玩家一进来里程碑进度就是对的，不用从 0 重新熬。 */
  function noteMerge(n, arcade) {
    if (arcade) S.st.sw = (S.st.sw || 0) + n;
  }
  /* 每日任务：开包 / 挂单 / 换成一单，各给一点杵 */
  function taskStep(k, n) {
    var d = ensureDay();
    d[k] = (d[k] || 0) + (n || 1);
    if (d[k] >= TASK[k] && !d.got[k]) {
      d.got[k] = 1;
      S.cu += TASK_CU[k];
      logCu(TASK_CU[k], '任务完成');
      setTimeout(function () { toast('今日任务完成　+' + TASK_CU[k] + ' 杵'); }, 1200);
    }
    save();
  }

  /* 半边一变就同步到云：只同步「谁持有什么面」，大厅配对要靠它校验。
     v51：按 halfSideOf 归一化——同一对万一残留两面（旧档/合并），只报界面认的那一面，
     否则云端 holds 可能记成另一面，换卡台点「换」会被服务端判 no_side。 */
  function normHalfs() {
    var o = {};
    Object.keys(S.halfs || {}).forEach(function (k) {
      var cid = String(k).split('_')[0];
      if (!BYID[cid] || hasFull(cid)) return;
      var sd = halfSideOf(cid);
      if (sd) o[cid + '_' + sd] = 1;
    });
    return o;
  }
  function syncCloud() {
    if (!DANG_CLOUD.isOn()) return Promise.resolve({ ok: false, code: 'off' });
    return DANG_CLOUD.sync(normHalfs());
  }
  /* 服务端已合璧、但本地没有的（多半是别人换走了你的挂单）：补记整卡 + 合璧奖励 */
  function dropHalf(cid) {
    delete S.halfs[cid + '_a']; delete S.halfs[cid + '_b']; delete S.offers[cid];
  }
  function syncDone(retried) {
    if (!DANG_CLOUD.isOn()) return;
    DANG_CLOUD.mine().then(function (r) {
      if (!r || !r.ok || !r.done) return;
      var gain = 0, unknown = 0;
      r.done.forEach(function (x) {
        if (!x || !x.cid) return;
        /* 观众申请的搭档是另一支请求带回来的，到得比这一单晚也算正常：
           这一轮认不出的 cid 先记下，等它到齐再补一次，别把半边永久卡死 */
        if (!BYID[x.cid]) { unknown++; return; }
        if (S.fulls[x.cid]) return;
        S.fulls[x.cid] = 1;
        dropHalf(x.cid);
        gain++;
      });
      if (gain) {
        S.cu += CU_FULL * gain;
        logCu(CU_FULL * gain, '合璧 ×' + gain);
        noteMerge(gain, true);
        taskStep('swap', gain);
        save(); render();
        toast('有 ' + gain + ' 对成交了　+' + (CU_FULL * gain) + ' 杵');
      }
      if (unknown && !retried) setTimeout(function () { syncDone(true); }, 900);
    });
  }

  /* ---------- 视图 ---------- */
  var pairQuery='';var view = { tab: 'pack', q: '' };

  function render() {document.body.dataset.tab=view.tab;if(main.packObserver)main.packObserver.disconnect();
    $('#cuNum').textContent = S.cu;
    var tabs = document.querySelectorAll('#tabs button');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].dataset.t === view.tab);
    if (view.tab === 'pack') renderPacks();
    else if (view.tab === 'half') renderHalf();
    else if (view.tab === 'swap') renderSwap();
    else if (view.tab === 'rank') renderRank();
    else if (view.tab === 'park') {
      if (window.PARK) window.PARK.mount(main); else renderMore();
    }
    else renderMore();
    /* 换页时主内容轻轻落一下，别硬切 */
    var mn = $('#main');
    if(mn)mn.classList.add('pin');
  }

  /* ---------- 卡包页 ---------- */
  function renderPacks() {document.body.dataset.tab='pack';
    var full = 0, held = 0;
    PAIRS.forEach(function (c) {
      if (isSpecial(c)) return;
      var st = pairState(c.i);
      if (st === 'full') full++;
      if (st === 'half') held++;
    });
    var d = ensureDay();
    var h = '';
    var railN = PAIRS.filter(function (c) { return !isSpecial(c); }).length;
    var gotFullN = PAIRS.filter(function (c) { return !isSpecial(c) && hasFull(c.i); }).length;

    /* 限量传奇：一条常驻播报（全服限量 20 张） */
    var lc = BYID[LEGEND_ID];
    var gotIt = lc && hasFull(LEGEND_ID);
    var lgN = (LEGEND && typeof LEGEND.n === 'number') ? LEGEND.n : 0;
    var lgLeft = Math.max(0, LEGEND_MAX - lgN);
    var lgFull = lgN >= LEGEND_MAX;
    var lgLine;
    if (gotIt) lgLine = '已经在你的册子里了 · 全服限量 20 张，已抽 ' + lgN + '/20';
    else if (lgFull) lgLine = '二十张已经抽完 · 想要只能从别家掏天价撬';
    else if (lgN > 0) lgLine = '已抽 ' + lgN + '/20 · 还余 ' + lgLeft + ' 张 · 藏在任意一个包里';
    else lgLine = '全服限量 20 张 · 藏在任意一个包里，只有上传过云存档的人才够格';
    h += '<div class="legendBar" id="legendBar">'
      + '<div class="li">★</div><div class="lf"><b>限量传奇 · ' + (lc ? esc(lc.a.n + '·' + lc.b.n) : '马三立·张庆森') + '</b>'
      + '<span>' + lgLine + '</span></div><div class="lb">'
      + (gotIt ? '在手' : (lgFull ? '已抽完' : (lgN > 0 ? '余 ' + lgLeft + ' 张' : '待有缘')))
      + '</div></div>';

    h += '<p class="hint">一包 <b>25 张</b>，<b>1 杵</b>。每一对搭档，你自己只能开到<b>其中一边</b>；'
      + '另一边必须找人换——<b>不换，永远凑不齐</b>。</p>';
    if (!S.gd) h += '<div class="guideTip" id="guideTip">第一次来？<b>点这里看三十秒的指引</b>，用「侯宝林·郭启儒」走一遍</div>';

    h += '<div class="sec"><h2>今日</h2><span>任务做完回一点杵</span></div>'
      + '<div class="taskBox">'
      + taskRow('open', '开 ' + TASK.open + ' 包', d.open || 0)
      + taskRow('offer', '挂 ' + TASK.offer + ' 单到换卡台', d.offer || 0)
      + taskRow('swap', '换成一单（或合璧一次）', d.swap || 0)
      + '</div>';

    h += '<div class="sec"><h2>卡包</h2><span>搭档整卡 ' + gotFullN + '/' + railN
      + '　半边 ' + held + '</span></div>';
    const oldY=main.scrollTop;const entries=[];h+='<div class="pairFinder"><input type="search" id="pairSearch" placeholder="搜索搭档姓名" aria-label="搜索搭档姓名"><span id="pairMatches"></span></div><div class="packRail">';

    PAIRS.forEach(function (c) {
      if (isSpecial(c)) return;
      var st = pairState(c.i), tag = '', t = toneOf(c.i);
      var disabled = false, btn = '';
      var sub = '25 张普通卡 + 这两人之一的一边';
      if (st === 'full') {
        tag = '<span class="qchip qDone">已合璧</span>';
        disabled = true; btn = '已合璧';
        sub = '整卡在手，这一对不用再开了';
      } else if (st === 'half') {
        tag = '<span class="qchip qHold">已有' + sideLabel(c, halfSideOf(c.i)) + '</span>';
        disabled = true; btn = '去换另一边';
        sub = '你已经拿到这一边，另一边只能找人换';
      }
      if (!disabled) btn = '开包 ' + PACK_COST + ' 杵';
      const markup = '<div class="packCard" data-pk="' + c.i + '">'
        + '<div class="pv" style="--c1:' + t[0] + ';--c2:' + t[1] + '">'
        + '<div class="pv-top"></div><div class="pv-seal">' + esc(c.a.n.slice(0, 1)) + '</div>'
        + '<div class="pv-foil"></div></div>'
        + '<div class="packInfo">'
        + '<div class="packName">' + esc(c.a.n) + ' · ' + esc(c.b.n) + '</div>'
        + '<div class="packSub">' + esc(sub) + '</div>'
        + '<div class="qchips">' + tag
        + '<span class="qchip qT">普通卡 ×' + NORMAL.length + '</span>'
        + '<span class="qchip qSSR">出半边 ' + Math.round(HALF_RATE * 100) + '%</span>'
        + '</div>'
        + '<div class="packMeta">已开 ' + (S.pk[c.i] || 0) + ' 包</div>'
        + '</div>'
        + '<div class="pbtnWrap"><button class="pbtn open" data-open="' + c.i + '"'
        + (disabled ? ' disabled style="filter:grayscale(.7);opacity:.62"' : '') + '>' + btn + '</button></div>'
        + '</div>';
      entries.push({html:markup,label:(c.a.n+'·'+c.b.n).toLowerCase()});
    });
    h += '</div>';
    if(main.packObserver)main.packObserver.disconnect();main.innerHTML=h;
    const rail=main.querySelector('.packRail');
    const search=main.querySelector('#pairSearch');
    const countEl=main.querySelector('#pairMatches');
    const previous=oldY;
    let observer;
    function displayPairs(restore){
      if(observer)observer.disconnect();
      const q=search.value.toLowerCase().trim();
      const list=q?entries.filter(e=>e.label.includes(q)):entries;
      main.dataset.pairTotal=String(list.length);countEl.textContent=q?list.length+' 对':'';
      rail.replaceChildren();
      if(!list.length){
        rail.innerHTML='<div class="noPairs">没有找到搭档，换个名字试试</div>';return
      }
      let pos=0;
      const more=document.createElement('button');
      more.className='nextCards';
      rail.appendChild(more);
      function showMore(n){
        if(!more.isConnected)return;
        const batch=list.slice(pos,pos+n);
        pos+=batch.length;
        more.insertAdjacentHTML('beforebegin',batch.map(e=>e.html).join(''));
        if(pos>=list.length){more.remove();if(observer)observer.disconnect()}
        else more.textContent='再看一批 · 还有 '+(list.length-pos)+' 对'
      }
      more.onclick=()=>showMore(16);
      showMore(restore?Math.max(12,Math.ceil(previous/100)+14):12);
      if(more.isConnected && 'IntersectionObserver' in window){
        observer=new IntersectionObserver(events=>{
          if(events.some(e=>e.isIntersecting))showMore(16)
        },{root:main,rootMargin:'480px 0px'});
        observer.observe(more);
        main.packObserver=observer;
      }
      if(restore)main.scrollTop=previous;
    }
    search.value=pairQuery;
    search.oninput=()=>{pairQuery=search.value;displayPairs(false)};
    displayPairs(true);

    main.querySelector('.packRail').onclick=function(e){const b=e.target.closest('[data-open]');if(b){if(!b.disabled)openFlow(b.dataset.open);return}const el=e.target.closest('[data-pk]');if(el)peekPair(el.dataset.pk)};
    var lgb = $('#legendBar');
    if (lgb) lgb.addEventListener('click', function () { showCard(LEGEND_ID); });
    var gt = $('#guideTip');
    if (gt) gt.addEventListener('click', function () { startGuide(); });
  }

  /* 不出售专属包的特殊卡：限量传奇、指引样例 */
  function isSpecial(c) { return !!(c.legend || c.demo); }

  function taskRow(k, label, n) {
    var done = (ensureDay().got || {})[k];
    return '<div class="tk' + (done ? ' done' : '') + '">'
      + '<div class="td">' + (done ? '✓' : '') + '</div>'
      + '<div class="tt">' + esc(label) + '　' + Math.min(n, TASK[k]) + '/' + TASK[k] + '</div>'
      + '<div class="tg">+' + TASK_CU[k] + ' 杵</div></div>';
  }

  function peekPair(cid) {
    var c = BYID[cid], st = pairState(cid);
    var html = '<div class="det">'
      + '<div class="detTier set-' + c.t + '"><b>' + c.t + '</b><span>' + esc(tierName(c.t)) + '</span></div>'
      + '<h3>' + esc(c.a.n) + ' · ' + esc(c.b.n) + '</h3>'
      + '<div class="sub">' + esc(c.d || '搭档合集卡') + '</div>'
      + '<div class="stage">' + (st === 'full' ? fullWrap(c) : halfWrap(c, halfSideOf(cid) || 'a')) + '</div>';
    if (st === 'full') html += '<p class="detDesc">已经合璧，整卡在手。</p>';
    else if (st === 'half') {
      var sd = halfSideOf(cid);
      html += '<p class="detDesc">你手上是<b>' + sideLabel(c, sd) + '</b>。这一对的另一半<b>你自己开不出来</b>，'
        + '只能挂到换卡台等人换，或者把交换码发给朋友。</p>';
    } else {
      html += '<p class="detDesc">这一对，你自己<b>只能开到一边</b>。每包有 <b>' + Math.round(HALF_RATE * 100)
        + '%</b> 概率掉出其中一边，另一边只能找人换——<b>不换就凑不齐</b>。</p>';
      if (c.legend) html += '<p class="detDesc">这张是全服限量二十张的传奇整卡，<b>只有上传过云存档的人</b>才抽得到；抽完二十张就没有了。</p>';
    }
    if (st === 'none') {
      html += '<button class="btn" data-buy="' + cid + '">开包 · ' + PACK_COST + ' 杵</button>';
    }
    html += '<button class="btn ghost" onclick="__close()">关上</button></div>';
    sheet(html);
    var b = document.querySelector('#mask [data-buy]');
    if (b) b.addEventListener('click', function () { closeSheet(); openFlow(cid); });
  }

  /* ---------- 抽普通卡 ---------- */
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pickNormals(n) {
    var pool = [], got = [], i;
    for (i = 0; i < NORMAL.length; i++) (hasFull(NORMAL[i].i) ? got : pool).push(NORMAL[i]);
    var p = shuffle(pool.slice()), out = [];
    while (out.length < n && p.length) out.push(p.pop());
    /* 没收齐的人抽新卡；收齐以后补重复的，但一包里同一张不出现两次 */
    if (out.length < n && got.length) {
      var g = shuffle(got.slice()), j = 0;
      while (out.length < n) { out.push(g[j % g.length]); j++; }
    }
    while (out.length < n) out.push(NORMAL[(Math.random() * NORMAL.length) | 0]);
    return out;
  }

  /* ---------- 开包舞台（旧站 PLASTIC PACK 原样移植） ---------- */
  var tearCtl = null, opening = false;

  function hexRgb(h) {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function setPackSkin(pk, t) {
    var a = hexRgb(t[0]), b = hexRgb(t[1]);
    pk.style.setProperty('--ink-1', a.join(','));
    pk.style.setProperty('--ink-2', b.join(','));
    pk.style.setProperty('--ink-3', b.map(function (v) { return Math.round(v * 0.5); }).join(','));
  }

  /* 拖拽撕开 + 高光跟随：IDLE→ARMED→DRAGGING→SETTLE */
  function makeTear(pk, onDone) {
    var st = 'idle', sy = 0, tear = 0, twRaf = 0, peRaf = 0, pnd = null, closed = false;
    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) pk.classList.add('p-lite');
    function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
    function setTear(v) { tear = clamp(v, 0, 1); pk.style.setProperty('--tear', tear.toFixed(3)); }
    function stopTween() { if (twRaf) { cancelAnimationFrame(twRaf); twRaf = 0; } }
    function tween(to, dur, done) {
      stopTween();
      var from = tear, t0 = performance.now();
      var step = function (t) {
        var k = clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
        setTear(from + (to - from) * e);
        if (k < 1) twRaf = requestAnimationFrame(step);
        else { twRaf = 0; if (done) done(); }
      };
      twRaf = requestAnimationFrame(step);
    }
    function trackPointer(ev) {
      pnd = ev;
      if (peRaf) return;
      peRaf = requestAnimationFrame(function () {
        peRaf = 0;
        if (!pnd || closed) return;
        var r = pk.getBoundingClientRect();
        if (!r.width) return;
        var px = clamp((pnd.clientX - r.left) / r.width, 0, 1);
        var py = clamp((pnd.clientY - r.top) / r.height, 0, 1);
        pk.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        pk.style.setProperty('--my', (py * 100).toFixed(1) + '%');
        pk.style.setProperty('--tilt-y', ((px - .5) * 7).toFixed(2) + 'deg');
        pk.style.setProperty('--tilt-x', ((.5 - py) * 5).toFixed(2) + 'deg');
      });
    }
    pk.addEventListener('pointerdown', function (e) {
      if (closed) return;
      stopTween();
      try { pk.setPointerCapture(e.pointerId); } catch (x) { }
      pk.classList.add('p-grab');
      st = 'armed'; sy = e.clientY;
      trackPointer(e);
    });
    pk.addEventListener('pointermove', function (e) {
      if (closed) return;
      trackPointer(e);
      if (st === 'idle') return;
      var dy = sy - e.clientY;
      if (st === 'armed' && dy > 10) st = 'drag';
      if (st === 'drag') {
        var eased = 140 * (1 - Math.exp(-Math.max(0, dy) / 90));
        setTear(Math.max(tear, eased / 140));
      }
    });
    var up = function () {
      if (closed) return;
      pk.classList.remove('p-grab');
      if (st === 'drag') {
        st = 'idle';
        if (tear >= .42) {
          closed = true;
          tween(1, 420, function () { onDone('tear'); });
        } else tween(0, 300);
        return;
      }
      st = 'idle';
      closed = true;
      onDone('tap');
    };
    pk.addEventListener('pointerup', up);
    pk.addEventListener('pointercancel', function () {
      pk.classList.remove('p-grab'); st = 'idle'; tween(0, 300);
    });
    function tap() {
      if (closed) return;
      closed = true; st = 'idle';
      onDone('tap');
    }
    pk.addEventListener('click', tap);
    return {
      close: function () { closed = true; stopTween(); if (peRaf) cancelAnimationFrame(peRaf); },
      reset: function () { stopTween(); st = 'idle'; setTear(0); },
      tap: tap
    };
  }

  function stageHtml(c) {
    var seal = c.legend ? ('★ ' + esc(c.a.n) + ' · ' + esc(c.b.n))
      : (esc(c.a.n) + ' · ' + esc(c.b.n));
    return '<button class="opClose" id="opClose">×</button>'
      + '<div class="halo"></div><div class="orbit"><i></i></div><div class="orbit second"><i></i></div>'
      + '<div class="packShadow"></div>'
      + '<div class="p-wrap"><div class="p-pack" id="pack3d">'
      + '<div class="p-inside"></div><div class="p-film"></div><div class="p-orange"></div>'
      + '<div class="p-pattern"></div><div class="p-crease"></div><div class="p-streak"></div>'
      + '<div class="p-rim"></div><div class="p-tear"></div>'
      + '<div class="p-crimp top"></div><div class="p-crimp bottom"></div>'
      + '<div class="p-seal wide"><span>' + seal + '</span></div>'
      + '</div></div>'
      + '<div class="opHint" id="opHint">按住卡包 · 向上撕开</div>';
  }

  function openFlow(cid) {
    if (opening) return;
    var c = BYID[cid];
    if (!c) return;
    if (pairState(cid) === 'full') { toast('这一对已经合璧了'); return; }
    if (pairState(cid) === 'half') { toast('你已经有一边，另一边只能找人换'); return; }
    if (S.cu < PACK_COST) { toast('念杵啦，去「更多」看看任务和成就'); return; }

    guideDrop();var mask = $('#openMask');
    mask.innerHTML = stageHtml(c);
    mask.classList.add('on');
    opening = true;

    var pk = $('#pack3d');
    setPackSkin(pk, toneOf(cid));

    if (tearCtl && tearCtl.close) tearCtl.close();
    let revealTimer;tearCtl = makeTear(pk, function (how) {
      if (how === 'tap') {
        pk.style.animation = 'breakSeal .44s ease-in both';
        revealTimer=setTimeout(function () { if(pk.isConnected)doReveal(cid, mask); }, 460);
      } else {
        pk.style.animation = 'breakSeal .44s ease-in both';
        revealTimer=setTimeout(function () { if(pk.isConnected)doReveal(cid, mask); }, 300);
      }
    });

    $('#opHint').addEventListener('click', function () {
      if (tearCtl) tearCtl.tap();
    });

    $('#opClose').addEventListener('click', function () {clearTimeout(revealTimer);
      tearCtl && tearCtl.close();
      mask.classList.remove('on'); mask.innerHTML = ''; opening = false;
      render();
    });
  }

  function doReveal(cid, mask) {
    var c = BYID[cid];
    /* 扣杵：撕开才算数 */
    if (!spendCu(PACK_COST, '开包 · ' + cardLabel(c))) {
      mask.classList.remove('on'); mask.innerHTML = ''; opening = false; render();
      toast('念杵啦'); return;
    }
    S.pk[cid] = (S.pk[cid] || 0) + 1;
    taskStep('open', 1);

    /* 这一对还没到手：这一包可能掉出其中一边（只给一边） */
    var half = null;
    if (!c.legend && pairState(cid) === 'none' && Math.random() < HALF_RATE) {
      half = { cid: cid, side: Math.random() < 0.5 ? 'a' : 'b' };
    }

    /* 限量传奇：每个包都掷一次；已抽满 20 张就不再掷 */
    var tryLg = !hasFull(LEGEND_ID) && !(LEGEND && LEGEND.n >= LEGEND_MAX) && Math.random() < LEGEND_RATE;

    save();
    if (tryLg) { legendTry(function () { settlePair(cid, half, mask); }); return; }
    settlePair(cid, half, mask);
  }

  /* 限量传奇（v38）：服务端判定「有没有云存档」+「二十张抽完没有」，抽中才插一行 */
  function legendTry(done) {
    if (!DANG_CLOUD.isOn()) { done(); return; }
    if (!S.sv) { toast('这张要有云存档才够格 · 去「更多」上传'); done(); return; }
    DANG_CLOUD.legend().then(function (r) {
      if (r && r.ok) {
        LEGEND = {
          n: r.n || 0,
          left: (typeof r.left === 'number' ? r.left : Math.max(0, LEGEND_MAX - (r.n || 0))),
          holders: (r.holders && r.holders.length) ? r.holders : ((LEGEND && LEGEND.holders) || [])
        };
      }
      if (r && r.ok && r.taken) {
        S.fulls[LEGEND_ID] = 1;
        LEGEND.n = r.n || 1; LEGEND.left = r.left || 0;
        save(); syncCloud();
        legendWin($('#openMask')); return;
      }
      if (r && r.code === 'nosave') { S.sv = 0; save(); toast('要先上传云存档'); }
      else if (r && r.ok && r.full) toast('这二十张已经被抽完了');
      if (view.tab === 'pack') renderPacks();
      done();
    });
  }

  function legendWin(mask) {
    var c = BYID[LEGEND_ID];
    var nth = (LEGEND && LEGEND.n) ? LEGEND.n : 1;
    hiFeedback(['#ffd76a', '#fff8d0']);
    mask.innerHTML = '<div class="opResult on" style="justify-content:center">'
      + '<div class="opResultTitle">限 量 二 十</div>'
      + '<div class="card-stage"><div class="bigCardWrap" id="lgW"></div></div>'
      + '<div class="opHalfTip" style="color:#ffe4a2">'
      + '全服限量二十张，抽到的是 <b style="color:#ffd76a">' + esc(DANG_CLOUD.nick) + '</b>，'
      + '你是第 <b style="color:#ffd76a">' + nth + '</b> 张，还余 ' + Math.max(0, LEGEND_MAX - nth) + ' 张。</div>'
      + '<div class="opActions"><button class="btnGold" id="lgOk">收 好</button></div></div>';
    var w = $('#lgW');
    if (w && c) {
      w.innerHTML = bigCard(c, null);
      var cd = w.querySelector('.card3d');
      if (cd) {
        bindCardSpin(cd, 180);
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { cd.classList.add('flip'); });
        });
      }
    }
    $('#lgOk').addEventListener('click', function () {
      mask.classList.remove('on'); mask.innerHTML = ''; opening = false; render();
    });
  }

  function settlePair(cid, half, mask) {
    var c = BYID[cid];
    var list = pickNormals(PACK_SIZE - (half ? 1 : 0));
    if (half) list.unshift({ i: half.cid, half: half.side });
    list.forEach(function (x) {
      if (x.half) { S.halfs[x.i + '_' + x.half] = 1; return; }
      S.fulls[x.i] = 1;
    });
    checkMilestone();
    save(); render();

    /* 这一包的评级：各档各几张，最高那一档先亮一下 */
    var counts = {};
    list.forEach(function (x) {
      var cc = BYID[x.i]; if (!cc) return;
      counts[cc.t] = (counts[cc.t] || 0) + 1;
    });
    var top = pickTop(list);
    var topHi = !!(top && (top.c.t === 'UR' || top.c.t === 'SSR'));

    if (half) { hiFeedback(TIER_GLOW.SSR); syncCloud(); }
    else if (topHi) hiFeedback(TIER_GLOW[top.c.t]);

    renderResult(mask, {
      list: list, counts: counts, top: top, topHi: topHi, half: !!half,
      title: half ? '出 半 边 了' : '开 包 · ' + PACK_SIZE + ' 张',
      note: half ? ('这张是 <b>' + esc(cardLabel(BYID[half.cid])) + '</b> 的'
        + sideLabel(BYID[half.cid], half.side)
        + '。另一半你自己开不出来，<br>去换卡台挂单，或把交换码发给持另一边的人') : '',
      again: half ? '去换卡台' : '再开一包',
      onAgain: half
        ? function () { closeResult(); view.tab = 'swap'; render(); }
        : function () { openFlow(cid); }
    });
  }

  /* 大卡优先出有照片的，避免第一眼是空名帖 */
  function hasPic(c) {
    if (!c) return false;
    if (c.a && PHOTOS[c.a.n]) return true;
    if (c.b && PHOTOS[c.b.n]) return true;
    if (c.u && PHOTOS[c.u]) return true;
    if (c.a && c.a.p && PHOTOS[c.a.p]) return true;
    return false;
  }
  function tierRank(t) { var i = TIERS.indexOf(t); return i < 0 ? 99 : i; }
  /* 一包里最值钱的那张：先看档，同档挑有照片的 */
  function pickTop(list) {
    var best = null;
    list.forEach(function (x) {
      if (x.half) return;
      var c = BYID[x.i]; if (!c) return;
      if (!best) { best = { c: c }; return; }
      var d = tierRank(c.t) - tierRank(best.c.t);
      if (d < 0 || (d === 0 && hasPic(c) && !hasPic(best.c))) best = { c: c };
    });
    if (!best) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].half && BYID[list[i].i]) return { c: BYID[list[i].i], side: list[i].half };
      }
    }
    return best;
  }
  function pickLead(list) { return pickTop(list); }

  function checkMilestone() {
    var got = 0;
    CARDS.forEach(function (c) { if (S.fulls[c.i] || halfSideOf(c.i)) got++; });
    while (got >= (S.ms + 1) * MILE_STEP) {
      S.ms += 1; S.cu += CU_MILE;
      logCu(CU_MILE, '图鉴满 ' + (S.ms * MILE_STEP) + ' 张');
      setTimeout(function () { toast('图鉴满 ' + (S.ms * MILE_STEP) + ' 张　+' + CU_MILE + ' 杵'); }, 1400);
    }
  }

  function closeResult() {
    var mask = $('#openMask');
    if (!mask) return;
    mask.classList.remove('on'); mask.innerHTML = ''; opening = false;
    render();
  }

  function tierRowHtml(counts) {
    var h = '', i = 0;
    TIERS.forEach(function (t) {
      if (!counts[t]) return;
      h += '<span class="tp set-' + t + '" style="animation-delay:' + (0.08 + i * 0.07).toFixed(2) + 's">'
        + t + '<i>×' + counts[t] + '</i></span>';
      i++;
    });
    return h;
  }
  function cellHtml(c, x, i) {
    var key = photoKeyOf(c.a) || ((c.u && PHOTOS[c.u]) ? c.u : '');
    var pic = PHOTOS[key]
      ? '<img src="' + PHOTOS[key] + '" alt="" loading="lazy">'
      : '<div class="tplate"><span class="seal">' + esc(String(c.a.n || '？').slice(0, 1)) + '</span></div>';
    return '<div class="tenCell set-' + c.t + (x.half ? ' half' : '') + '" data-cid="' + c.i + '"'
      + (x.half ? ' data-side="' + x.half + '"' : '')
      + ' style="animation-delay:' + (Math.min(i * 0.03, 0.4)).toFixed(3) + 's">'
      + '<div class="tpic">' + pic
      + (x.half ? '<div class="tnew">' + sideLabel(c, x.half) + '</div>' : '')
      + '<span class="trare">' + c.t + '</span></div>'
      + '<div class="tname2">' + esc(c.g === 'pair' ? cardLabel(c) : c.a.n) + '</div></div>';
  }

  function renderResult(mask, o) {
    var top = o.top;
    var h = '<button class="opClose" id="opClose2">×</button>'
      + '<div class="opResult on">'
      + '<div class="opHead"><div class="opResultTitle" id="opResTitle">' + o.title + '</div>'
      + '<div class="tierRow">' + tierRowHtml(o.counts) + '</div>'
      + '<div class="opTapTip">点任意一张看详情 · 可翻面</div></div>'
      + (o.note ? '<div class="opHalfTip">' + o.note + '</div>' : '')
      + '<div class="gridWrap on" id="gridWrap"><div class="tenGrid" id="tenGrid"></div></div>'
      + '<div class="opActions">'
      + '<button class="btnGray" id="opBack">收好</button>'
      + '<button class="btnGold" id="opAgain">' + o.again + '</button></div>'
      + '</div>';
    mask.innerHTML = h;

    /* 25 张网格：评级色框 + 点开看详情 */
    var g = '';
    o.list.forEach(function (x, i) {
      var cc = BYID[x.i];
      if (!cc) return;
      g += cellHtml(cc, x, i);
    });
    $('#tenGrid').innerHTML = g;
    if (top) {
      var tc = $('#tenGrid [data-cid="' + top.c.i + '"]');
      if (tc) tc.classList.add('hi');
    }
    $('#tenGrid').addEventListener('click', function (e) {
      var cell = e.target.closest ? e.target.closest('.tenCell') : null;
      if (!cell) return;
      cardDetail(cell.dataset.cid, cell.dataset.side || null);
    });

    $('#opBack').addEventListener('click', function () {
      mask.classList.remove('on'); mask.innerHTML = ''; opening = false;
      render(); syncCloud();
    });
    $('#opAgain').addEventListener('click', function () {
      mask.classList.remove('on'); mask.innerHTML = ''; opening = false; render();
      setTimeout(o.onAgain, 70);
    });
    $('#opClose2').addEventListener('click', function () {
      mask.classList.remove('on'); mask.innerHTML = ''; opening = false;
      render(); syncCloud();
    });
  }

  function hiFeedback(g) {
    var f = $('#flash');
    if (!f) return;
    f.style.setProperty('--glow', g[0]);
    f.style.setProperty('--glow2', g[1]);
    f.classList.remove('go', 'hi', 'mid', 'soft');
    void f.offsetWidth;
    f.classList.add('hi');
    burst(g[0]);
    var mk = $('#openMask');
    if (mk) {
      mk.classList.add('boom');
      setTimeout(function () { mk.classList.remove('boom'); }, 600);
    }
  }
  function burst(color) {
    var el = document.createElement('div');
    el.className = 'burstRing';
    el.style.setProperty('--bc', color);
    el.innerHTML = '<i></i><i></i><i></i>';
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1700);
  }

  /* ---------- 半卡页 ---------- */
  function renderHalf() {
    /* 已经合璧的、以及卡池里已经没有的，都不该再算作「我的半边」：
       把残留的那条清掉，不然页面上留着一张挂不出去的死卡 */
    var dirty = 0;
    var keys = Object.keys(S.halfs).filter(function (k) {
      var cid = k.split('_')[0];
      if (!BYID[cid] || hasFull(cid)) { delete S.halfs[k]; dirty++; return false; }
      return true;
    });
    if (dirty) save();
    var h = '<p class="hint">手上的半边。挂到换卡台等人来换，或者生成<b>交换码</b>直接发给朋友；'
      + '也可以花 1 杵<b>重撕</b>，重新随机这一对的一边（每对最多 3 次，不保证换到另一边）。</p>';
    if (!keys.length) {
      h += '<div class="empty">还没有半边<br>去开卡包碰碰运气</div>';
      main.innerHTML = h; return;
    }
    h += '<div class="sec"><h2>我的半边</h2><span>' + keys.length + ' 张</span></div><div class="hgrid">';
    keys.forEach(function (k, ki) {
      var cid = k.split('_')[0], side = k.split('_')[1];
      var c = BYID[cid]; if (!c) return;
      h += '<div class="hcell" style="--d:' + (Math.min(ki, 6) * 0.05).toFixed(2) + 's">'
        + halfWrap(c, side)
        + '<div class="hlead">' + esc(cardLabel(c)) + ' · ' + sideLabel(c, side) + '</div>'
        + '<button class="btn" data-offer="' + cid + '|' + side + '">挂到换卡台</button>'
        + '<div class="row"><button class="btn ghost" data-code="' + cid + '|' + side + '">交换码</button>'
        + '<button class="btn ghost" data-rr="' + cid + '">重撕 1杵</button></div>'
        + '</div>';
    });
    h += '</div>';
    main.innerHTML = h;
    main.querySelectorAll('[data-offer]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.offer.split('|'); onOffer(p[0], p[1]);
      });
    });
    main.querySelectorAll('[data-code]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.code.split('|');
        showCode(p[0], p[1]);
      });
    });
    main.querySelectorAll('[data-rr]').forEach(function (b) {
      b.addEventListener('click', function () { rerollHalf(b.dataset.rr); });
    });
  }

  function showCode(cid, side) {
    var c = BYID[cid], code = makeCode(cid, side);
    sheet('<h3>交换码</h3><div class="sub">' + esc(cardLabel(c)) + ' · ' + sideLabel(c, side) + '</div>'
      + '<div class="code" id="codeTxt">' + code + '</div>'
      + '<p>把这一串发给持<b>另一边</b>的人。他输入你的码，你输入他的码，两人各自合璧。'
      + '码里带着各自的标记，<b>自己的码换不了自己</b>。</p>'
      + '<button class="btn" id="cpBtn">复制</button>'
      + '<button class="btn ghost" onclick="__close()">关上</button>');
    $('#cpBtn').addEventListener('click', function () {
      copyText(code).then(function () { toast('复制好了'); }).catch(function () { toast('复制不了，长按码手抄一份'); });
    });
  }

  function rerollHalf(cid) {
    var c = BYID[cid]; if (!c) return;
    if (hasFull(cid)) { toast('这一对已经合璧了'); return; }
    var cur = halfSideOf(cid);
    if (!cur) { toast('手上没有这一对的半边'); return; }
    if (S.offers[cid]) { toast('这一对还挂在换卡台上，先撤单'); return; }
    var n = S.rr[cid] || 0;
    if (n >= 3) { toast('这一对重撕过 3 次了，去换卡台找人换'); return; }
    if (!spendCu(1, '重撕')) { toast('念杵啦'); return; }
    S.rr[cid] = n + 1;
    delete S.halfs[cid + '_a']; delete S.halfs[cid + '_b'];
    var side = Math.random() < 0.5 ? 'a' : 'b';
    S.halfs[cid + '_' + side] = 1;
    save(); render(); syncCloud();
    toast(side === cur ? '还是' + sideLabel(c, side) + '，白撕一次' : '重撕成' + sideLabel(c, side));
  }

  /* ---------- 挂单 / 换卡台 ---------- */
  var OFF_ERR = {
    done: '这一对你在别处已经合璧过了',
    no_side: '云端没记到这张半边，重开一下页面再挂（刚重撕过的话等一秒再试）',
    nohold: '云端没记到这张半边，重开一下页面再挂',
    bad: '这一单参数不对',
    blocked: '这一单挂了，对面不接',
    notpair: '这不是搭档卡，挂不上',
    fast: '换得太快了，缓一分钟再来',
    fail: '云端没接住，稍后再试'
  };
  function onOffer(cid, side) {
    var c = BYID[cid];
    if (!c) return;
    /* 本地已经合璧，还留着一张半边：先收干净，别去云端碰一鼻子灰 */
    if (hasFull(cid)) {
      dropHalf(cid); save(); render();
      toast('这一对已经合璧了');
      return;
    }
    function accepted(matched, nick) {
      S.offers[cid] = side;
      S.st.of = (S.st.of || 0) + 1;
      save();
      taskStep('offer', 1);
      if (matched) {
        dropHalf(cid);
        S.fulls[cid] = 1;
        noteMerge(1, true);
        addCu(CU_FULL, '合璧');
        taskStep('swap', 1);
        save(); syncCloud(); render();
        sheet('<h3>合璧了</h3><div class="sub">对方也在等这一张</div>'
          + '<div class="stage">' + fullWrap(c) + '</div>'
          + '<p>和 <b>' + esc(nick || '某人') + '</b> 换成了整卡。<b>搭档卡 +1</b></p>'
          + '<button class="btn" onclick="__close()">收好</button>');
      } else {
        render();
        toast('挂上了，等人来换');
      }
    }
    /* 服务端说这一对早成交过：本地漏记了，补成整卡，别让这张半边一直挂在页面上 */
    function alreadyDone() {
      dropHalf(cid);
      S.fulls[cid] = 1;
      noteMerge(1, true);
      addCu(CU_FULL, '合璧');
      taskStep('swap', 1);
      save(); syncCloud(); render();
      sheet('<h3>已经合璧过</h3><div class="sub">这一对在别处成交过，本地没记上</div>'
        + '<div class="stage">' + fullWrap(c) + '</div>'
        + '<p>整卡已经补进收藏，<b>+' + CU_FULL + ' 杵</b>。这张半边收掉了。</p>'
        + '<button class="btn" onclick="__close()">收好</button>');
    }
    if (DANG_CLOUD.isOn()) {
      /* v51：先同步本机半边再挂单——云端 holds 还是旧面时 offer 会判 no_side */
      syncCloud().then(function () { return DANG_CLOUD.offer(cid, side); }).then(function (r) {
        if (r && r.ok) { accepted(r.matched, r.other_nick); return; }
        if (r && r.code === 'off') {
          S.offers[cid] = side; S.st.of = (S.st.of || 0) + 1;
          save(); render(); toast('云端不可用，先本地挂单');
          return;
        }
        if (r && r.code === 'done') { alreadyDone(); return; }
        toast(OFF_ERR[(r && r.code)] || ('挂单没成：' + ((r && r.code) || '网络')));
      });
    } else {
      S.offers[cid] = side; S.st.of = (S.st.of || 0) + 1;
      save(); taskStep('offer', 1); render();
      toast('已本地挂单（云端不通时只能靠交换码）');
    }
  }

  function renderSwap() {
    var h = '<p class="hint">换卡台是全服的：<b>你握着这一边，他握着那一边</b>，谁点一下「换」，两人同时合璧。'
      + '找不到人，就用下面的<b>交换码</b>手抄互换。谁的单不想看，点那单的<b>拉黑</b>，以后就不再显示了。</p>';
    h += '<div class="sec"><h2>台上挂着的</h2><span id="swapCnt">—</span></div>'
      + '<div class="swSearch"><input id="swapQ" placeholder="搜卡名 / 搭档名 / 挂单的人"></div>'
      + '<div class="plist" id="boardList"><div class="empty">读取中…</div></div>'
      + '<div class="row" style="margin:12px 0"><button class="btn ghost" id="refreshBoard">刷新</button></div>';
    h += '<div class="sec"><h2>我的挂单</h2><span id="myCnt">—</span></div>'
      + '<div class="plist" id="myList"><div class="empty">没有挂单</div></div>';
    h += '<div class="sec"><h2>交换码</h2><span>离线互换</span></div>'
      + '<textarea id="codeIn" placeholder="粘贴对方的交换码，例如 DP-P005-A-AB12CD-XXXXX"></textarea>'
      + '<button class="btn" id="useCode" style="margin-top:8px">用这个码换</button>';
    main.innerHTML = h;
    $('#refreshBoard').addEventListener('click', loadBoard);
    $('#swapQ').value = swapQ;
    $('#swapQ').addEventListener('input', function (e) {
      swapQ = e.target.value;
      if (!DANG_CLOUD.isOn()) return;
      paintBoard();
    });
    $('#useCode').addEventListener('click', function () {
      var v = $('#codeIn').value;
      var p = parseCode(v);
      if (!p) { toast('码不对，检查一下'); return; }
      redeemCode(p);
    });
    loadBoard(); loadMine();
  }

  var swapAll = [], swapHid = 0, swapQ = '';
  function swapRow(x) {
    var c = BYID[x.cid]; if (!c) return '';
    var mine = halfSideOf(x.cid), full = hasFull(x.cid);
    var can = !full && mine && mine !== x.side;
    return '<div class="pitem">'
      + '<div class="mini">' + (PHOTOS[c.a.p || c.a.n] ? '<img src="' + PHOTOS[c.a.p || c.a.n] + '" alt="">' : '<div class="mt-ch">' + esc(c.a.n.slice(0, 1)) + '</div>') + '</div>'
      + '<div class="pf"><b>' + esc(cardLabel(c)) + '</b>'
      + '<span>' + esc(x.nick || '某人') + ' 挂着 ' + sideLabel(c, x.side) + '</span></div>'
      + '<div class="pbtns">'
      + '<button class="btn" data-take="' + x.id + '|' + x.cid + '|' + x.side + '"' + (can ? '' : ' disabled') + '>'
      + (can ? '换' : (full ? '已合璧' : '缺另一面')) + '</button>'
      + '<button class="btn ghost pblk" data-blk="' + esc(x.uid || '') + '" data-bn="' + esc(x.nick || '') + '">拉黑</button>'
      + '</div>'
      + '</div>';
  }
  function paintBoard() {
    var el = $('#boardList');
    if (!el) return;
    var q = swapQ.trim().toLowerCase();
    var arr = !q ? swapAll : swapAll.filter(function (x) {
      var c = BYID[x.cid]; if (!c) return false;
      var str = (cardLabel(c) + ' ' + (c.a.n || '') + ' ' + (c.b ? c.b.n : '') + ' ' + (x.nick || '')).toLowerCase();
      return str.indexOf(q) >= 0;
    });
    var cnt = $('#swapCnt');
    if (cnt) cnt.textContent = arr.length + ' 单' + (q ? ' · 搜「' + swapQ.trim() + '」' : '')
      + (swapHid > 0 ? ' · 隐藏 ' + swapHid : '');
    if (!arr.length) {
      el.innerHTML = q
        ? '<div class="empty">台上没有这一张<br>换个字，或者自己去挂一单</div>'
        : '<div class="empty">台上没人<br>你先挂一单</div>';
      return;
    }
    el.innerHTML = arr.map(swapRow).join('');
    el.querySelectorAll('[data-take]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = b.dataset.take.split('|');
        takeTrade(p[0], p[1], p[2]);
      });
    });
    el.querySelectorAll('[data-blk]').forEach(function (b) {
      b.addEventListener('click', function () {
        var u = b.dataset.blk;
        if (!u) { toast('这一单没有留下身份，拉黑不了'); return; }
        sheet('<h3>拉黑</h3><div class="sub">' + esc(b.dataset.bn || '这个人') + '</div>'
          + '<p>拉黑之后，换卡台上不再显示他的单，他也看不到你的单；两个方向都不配对。'
          + '随时可以在「更多 → 黑名单」里放回来。</p>'
          + '<button class="btn" id="blkOk">拉黑</button>'
          + '<button class="btn ghost" onclick="__close()">算了</button>');
        $('#blkOk').addEventListener('click', function () {
          closeSheet(); blockUid(u, b.dataset.bn);
        });
      });
    });
  }
  function loadBoard() {
    var el = $('#boardList');
    if (!el) return;
    if (!DANG_CLOUD.isOn()) {
      el.innerHTML = '<div class="empty">云端没连上<br>先把交换码抄给对面吧</div>';
      $('#swapCnt').textContent = '离线';
      return;
    }
    DANG_CLOUD.board().then(function (r) {
      if (!r || !r.ok) { el.innerHTML = '<div class="empty">读不到台上</div>'; return; }
      var all = r.open || [];
      swapAll = all.filter(function (x) { return !isBlocked(x.uid); });
      swapHid = all.length - swapAll.length;
      paintBoard();
    });
  }
  function loadMine() {
    var el = $('#myList');
    var keys = Object.keys(S.offers);
    if (!keys.length) { el.innerHTML = '<div class="empty">没有挂单</div>'; $('#myCnt').textContent = '0'; return; }
    el.innerHTML = keys.map(function (cid) {
      var c = BYID[cid]; if (!c) return '';
      return '<div class="pitem">'
        + '<div class="mini">' + (PHOTOS[c.a.p || c.a.n] ? '<img src="' + PHOTOS[c.a.p || c.a.n] + '" alt="">' : '<div class="mt-ch">' + esc(c.a.n.slice(0, 1)) + '</div>') + '</div>'
        + '<div class="pf"><b>' + esc(cardLabel(c)) + '</b><span>挂着 ' + sideLabel(c, S.offers[cid]) + '</span></div>'
        + '<button class="btn ghost" data-cancel="' + cid + '">撤单</button>'
        + '</div>';
    }).join('');
    $('#myCnt').textContent = keys.length;
    el.querySelectorAll('[data-cancel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var cid = b.dataset.cancel;
        if (DANG_CLOUD.isOn()) DANG_CLOUD.cancel(cid, S.offers[cid]);
        delete S.offers[cid]; save(); render();
      });
    });
  }
  var TAK_ERR = {
    gone: '这一单已经被换走了', closed: '这一单已经成交了', own: '自己的单不能接',
    no_side: '你这边的半卡还没同步上（重开一下页面再试）', blocked: '这一单接不了',
    bad: '这一单参数不对', notpair: '这不是搭档卡，换不了',
    fast: '换得太频繁了（一分钟最多 4 单、一小时最多 20 单），缓一缓再来', fail: '云端没接住，稍后再试'
  };
  function takeTrade(id, cid, side) {
    /* v51：先把手上的半边同步到云端再「换」——本地有半卡但云端 holds 没登记/登记旧面时，
       服务端会回 no_side，玩家明明有左半却换不了 */
    syncCloud().then(function () { return DANG_CLOUD.take(id); }).then(function (r) {
      if (!r || !r.ok) {
        toast(TAK_ERR[(r && r.code)] || ('换不了：' + ((r && r.code) || '网络')));
        loadBoard(); syncDone();
        return;
      }
      var c = BYID[cid];
      dropHalf(cid);
      S.fulls[cid] = 1;
      noteMerge(1, true);
      addCu(CU_FULL, '合璧');
      taskStep('swap', 1);
      save(); syncCloud(); render();
      sheet('<h3>合璧了</h3><div class="stage">' + fullWrap(c) + '</div>'
        + '<p>和 <b>' + esc(r.other_nick || '某人') + '</b> 成交，<b>搭档卡 +1</b></p>'
        + '<button class="btn" onclick="__close()">收好</button>');
    });
  }
  function redeemCode(p) {
    var c = BYID[p.cid];
    if (S.fulls[p.cid]) { toast('这一对你已经合璧了'); return; }
    if (p.tag === uidTag()) { toast('这是你自己生成的码，得用对方那一串'); return; }
    var mine = halfSideOf(p.cid);
    if (!mine) { toast('你没有这一对的另一边，换不了'); return; }
    if (mine === p.side) { toast('这是你自己那一面'); return; }
    S.fulls[p.cid] = 1;
    delete S.halfs[p.cid + '_a']; delete S.halfs[p.cid + '_b']; delete S.offers[p.cid];
    noteMerge(1, false);
    addCu(CU_FULL, '合璧');
    taskStep('swap', 1);
    save(); syncCloud(); render();
    sheet('<h3>合璧了</h3><div class="stage">' + fullWrap(c) + '</div>'
      + '<p>用对面的 <b>' + sideLabel(c, p.side) + '</b> 补上了你缺的那半，<b>搭档卡 +1</b></p>'
      + '<p style="font-size:11px;color:#8fa0ae">交换码互换的整卡进图鉴，<b>不计入榜单</b>；'
      + '要上榜，走换卡台成交。</p>'
      + '<button class="btn" onclick="__close()">收好</button>');
  }

  /* ---------- 榜单 ----------
     三个榜并在一页：搭档（卡）/ 赚洋（园子累计净利）/ 分店（手上几块地）。
     后两个读的是园子那本全服榜，园子里不再另开一份。 */
  var RANK_KIND = 'pair';
  var RK_TAB = [['pair', '搭 档'], ['money', '赚 洋'], ['land', '分 店']];
  var RK_HINT = {
    pair: '只比一样：<b>手里有几张搭档整卡</b>。普通卡再多也不上榜，整卡只能靠换——自己开不出两张。'
      + '交换码互换的整卡进图鉴、不进榜；台阶上只列前 50 名，<b>你自己的名次固定挂在下面</b>。',
    money: '园子里开锣攒下的<b>累计净利</b>，不是某一夜的高低。三十天没开锣的掉榜；'
      + '开了分号也只按字号最好的那一处算。',
    land: '手上有<b>几块地</b>。一块地一套班子、一份水牌，开了就得每天开锣；'
      + '卖回系统只值三成，同行之间能挂牌议价。'
  };
  var RK_TITLE = { pair: '搭档榜', money: '赚洋榜', land: '分店榜' };
  function rkSum(n) {
    n = Math.round(+n || 0);
    if (Math.abs(n) >= 10000) {
      var v = (n / 10000).toFixed(1);
      if (v.slice(-2) === '.0') v = v.slice(0, -2);
      return v + ' 万';
    }
    return String(n);
  }
  function renderRank() {
    var h = '<div class="rktabs" id="rkTabs">';
    RK_TAB.forEach(function (k) {
      h += '<button data-rk="' + k[0] + '"' + (RANK_KIND === k[0] ? ' class="on"' : '') + '>'
        + k[1] + '</button>';
    });
    h += '</div>'
      + '<p class="hint" id="rkHint">' + RK_HINT[RANK_KIND] + '</p>'
      + '<div class="sec"><h2 id="rkTitle">' + RK_TITLE[RANK_KIND] + '</h2><span id="rankTip">—</span></div>'
      + '<div class="plist" id="rankList"><div class="empty">读取中…</div></div>';
    main.innerHTML = h;
    document.querySelectorAll('#rkTabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        if (RANK_KIND === b.dataset.rk) return;
        RANK_KIND = b.dataset.rk;
        render();
      });
    });
    if (!DANG_CLOUD.isOn()) {
      $('#rankList').innerHTML = '<div class="empty">云端没连上<br>榜要连上才看得到</div>';
      $('#rankTip').textContent = '离线';
      return;
    }
    if (RANK_KIND === 'pair') loadPairRank(); else loadParkRank(RANK_KIND);
  }

  /* 搭档榜：一人几张搭档整卡 */
  function loadPairRank() {
    DANG_CLOUD.rank().then(function (r) {
      if (!r || !r.ok) { $('#rankList').innerHTML = '<div class="empty">读不到榜单</div>'; return; }
      var arr = r.list || [];
      var me = r.me || null;
      /* 认自己那行用名次对，不靠 uid：万一客户端 uid 和云端传的对不上，也还能标出来 */
      var myRk = me ? me.rk : 0;
      if (myRk) { if (!S.st.pairRank || myRk < S.st.pairRank) S.st.pairRank = myRk; }
      $('#rankTip').textContent = arr.length + ' 人上榜' + (me ? ' · 你第 ' + me.rk : '');
      if (!arr.length) { $('#rankList').innerHTML = '<div class="empty">还没人合璧过<br>第一个合璧的就是榜首</div>'; return; }
      var rows = arr.map(function (x, i) {
        var no = x.rk || (i + 1);
        var cls = no <= 3 ? ['g', 's', 'b'][no - 1] : '';
        var mine = !!myRk && no === myRk;
        return '<div class="pitem' + (mine ? ' me' : '') + '">'
          + '<div class="rk ' + cls + '">' + no + '</div>'
          + '<div class="pf"><b>' + esc(x.nick || '无名') + (mine ? '（你）' : '') + '</b>'
          + '<span>搭档整卡 ' + x.n + ' 张</span></div>'
          + '</div>';
      }).join('');
      /* 排在 50 名以外的人，自己的名次单独补一行，不然怎么翻都找不到自己 */
      var inTop = !!myRk && arr.some(function (x, i) { return (x.rk || (i + 1)) === myRk; });

      if (me && !inTop) {
        rows += '<div class="pitem me"><div class="rk">' + me.rk + '</div>'
          + '<div class="pf"><b>' + esc(DANG_CLOUD.nick || '你') + '（你）</b>'
          + '<span>搭档整卡 ' + me.n + ' 张 · 在前 50 名之外</span></div></div>';
      }
      if (!me) {
        rows += '<div class="pitem me"><div class="rk">—</div>'
          + '<div class="pf"><b>' + esc(DANG_CLOUD.nick || '你') + '（你）</b>'
          + '<span>还没上榜 · 去换卡台成交一对就有名次</span></div></div>';
      }
      $('#rankList').innerHTML = rows;
    });
  }

  /* 赚洋榜 / 分店榜：园子的全服榜 */
  function loadParkRank(kind) {
    var C = DANG_CLOUD;
    if (!C.parkBoard2) { $('#rankList').innerHTML = '<div class="empty">这个版本读不到园子榜</div>'; return; }
    C.parkBoard2(kind, 50).then(function (r) {
      if (!r || !r.ok) { $('#rankList').innerHTML = '<div class="empty">读不到榜单</div>'; return; }
      var arr = r.list || [], me = r.me || null;
      var myUid = DANG_CLOUD.uid || '';
      var myRk = me && me.rank ? me.rank : 0;
      var land = kind === 'land';
      var val = function (x) {
        return land ? ((x.lands | 0) > 0 ? (x.lands | 0) : 1) : (+x.total || 0);
      };
      var sub = function (x) {
        return (x.nick ? esc(x.nick) + ' · ' : '') + '招牌 ' + rkSum(x.sign || 0);
      };
      var tail = function (x) { return land ? val(x) + ' 块' : rkSum(x.total) + ' 洋'; };
      $('#rankTip').textContent = (r.n || arr.length) + ' 家园子'
        + (myRk ? ' · 你第 ' + myRk : '');
      if (!arr.length) {
        $('#rankList').innerHTML = '<div class="empty">榜上还没人<br>开过一夜锣就有名次</div>';
        return;
      }
      var row = function (no, x, mine, extra) {
        var cls = no <= 3 ? ['g', 's', 'b'][no - 1] : '';
        return '<div class="pitem' + (mine ? ' me' : '') + '">'
          + '<div class="rk ' + cls + '">' + (no || '—') + '</div>'
          + '<div class="pf"><b>' + esc(x.name || x.nick || '无名园')
          + (mine ? '（你）' : '') + '</b><span>' + sub(x) + (extra || '') + '</span></div>'
          + '<div class="rkval">' + tail(x) + '</div>'
          + '</div>';
      };
      var rows = arr.map(function (x, i) {
        var no = x.rank || (i + 1);
        var mine = myUid ? x.uid === myUid : (!!myRk && no === myRk);
        return row(no, x, mine);
      }).join('');
      /* 自己不在前 50：单补一行，不然翻不到自己 */
      var inTop = arr.some(function (x, i) {
        return myUid ? x.uid === myUid : (!!myRk && (x.rank || (i + 1)) === myRk);
      });
      if (me && !inTop) {
        rows += row(myRk || 0, {
          name: me.name || DANG_CLOUD.nick || '我的园子', nick: me.nick || '',
          sign: me.sign, total: me.total, lands: me.lands
        }, true, ' · 在前 50 名之外');
      }
      if (!myRk) {
        rows += '<div class="pitem me"><div class="rk">—</div>'
          + '<div class="pf"><b>' + esc(DANG_CLOUD.nick || '你') + '（你）</b>'
          + '<span>还没上榜 · 进园子开一夜锣就有名次</span></div></div>';
      }
      $('#rankList').innerHTML = rows;
    });
  }

  /* ---------- 更多 ---------- */
  /* ---------- 成就 ---------- */
  function gotCount() {
    var n = 0;
    CARDS.forEach(function (c) { if (S.fulls[c.i] || halfSideOf(c.i)) n++; });
    return n;
  }
  function urCount() {
    var n = 0;
    Object.keys(S.fulls).forEach(function (k) {
      var c = BYID[k]; if (c && c.t === 'UR') n++;
    });
    return n;
  }
  /* 里程碑用「手里有几对搭档整卡」当进度，整卡不会失去，等于累计合璧对数 */
  function pairFullN() {
    var n = 0;
    Object.keys(S.fulls).forEach(function (k) {
      var c = BYID[k]; if (c && c.g === 'pair') n++;
    });
    return n;
  }
  /* 开包总数直接由「每对开过几包」求和，老账也认 */
  function openTimes() {
    var n = 0;
    Object.keys(S.pk || {}).forEach(function (k) { n += (S.pk[k] || 0); });
    return n;
  }
  /* 园子的计数现取现算：成就只认 PARK.stats() 这一份，不另存一套。 */
  function parkS() {
    try {
      var P = window.PARK;
      return P && P.stats ? P.stats() : {};
    } catch (e) { return {}; }
  }
  function achCur(a) {
    var ps = parkS();
    var st = S.st || {};
    switch (a.k) {
      case 'hb': return pairFullN();
      case 'op': return openTimes();
      case 'of': return st.of || 0;
      case 'sw': return st.sw || 0;
      case 'sd': return st.sd || 0;
      case 'half': return Object.keys(S.halfs).length;
      case 'gt': return gotCount();
      case 'ur': return urCount();
      case 'sv': return S.sv ? 1 : 0;
      case 'lg': return S.fulls[LEGEND_ID] ? 1 : 0;
      case 'how': return st.how ? 1 : 0;
      case 'gd': return st.gd ? 1 : 0;

      case 'pwin': return ps.win || 0;
      case 'ptotal': return ps.total || 0;
      case 'pbest': return ps.best || 0;
      case 'pocc': return ps.occ || 0;
      case 'pfull': return ps.full || 0;
      case 'pstreak': return ps.streakMax || 0;
      case 'pback': return ps.back || 0;
      case 'pbetw': return ps.betW || 0;
      case 'pbetn': return ps.betN || 0;
      case 'pbetbest': return ps.betBest || 0;
      case 'pbetnet': return ps.betNet || 0;
      case 'psign': return ps.sign || 0;
      case 'plevel': return ps.level || 0;
      case 'pmed': return ps.med || 0;
      case 'pfam6': return ps.fam6 || 0;
      case 'pcheer': return ps.cheer || 0;
      case 'psmash': return ps.smash || 0;
      case 'pevt': return ps.evt || 0;
      case 'pride': return ps.ride || 0;
      case 'priderclean': return ps.rideClean || 0;
      case 'pkept': return ps.kept || 0;
      case 'plands': return ps.lands || 1;
      case 'plandbuy': return ps.landBuy || 0;
      case 'plandsell': return ps.landSell || 0;
      case 'plandlist': return ps.landList || 0;
      case 'planddeal': return ps.landDeal || 0;
      case 'plandgot': return ps.landGot || 0;
      case 'pg3n': return ps.g3n || 0;
      case 'pyue': return ps.yue || 0;
      case 'ppress': return ps.press || 0;
      case 'palltop': return ps.allTop || 0;
      case 'pallbad': return ps.allBad || 0;
      case 'ppairopen': return ps.pairOpen || 0;
      case 'psoloopen': return ps.soloOpen || 0;
      case 'pcashmax': return ps.cashMax || 0;
      case 'ppalbest': return ps.palBest || 0;
      case 'penc': return ps.enc || 0;
      case 'pencmine': return ps.encMine || 0;
      case 'pseason': return ps.season || 1;
      case 'ppairrank': return (st.pairRank && st.pairRank <= 10) ? 1 : 0;
      case 'pmoneyrank50': return (ps.moneyRank && ps.moneyRank <= 50) ? 1 : 0;
      case 'pmoneyrank10': return (ps.moneyRank && ps.moneyRank <= 10) ? 1 : 0;
      case 'plandrank10': return (ps.landRank && ps.landRank <= 10) ? 1 : 0;
      case 'pren': return ps.name && ps.name !== '笑林园' ? 1 : 0;
      case 'pbroke': return ps.broke || 0;
      case 'ppress10': return ps.press || 0;
      case 'pbetcold': return (ps.betN >= 10 && ps.betW === 0) ? 1 : 0;
      case 'pindebt': return ps.inDebt || 0;
      case 'pback5': return ps.back || 0;
      case 'pgift': return ps.gift || 0;
      case 'pwalk': return ps.walk || 0;
      case 'prehire': return ps.rehire || 0;
      case 'pfire': return ps.fire || 0;
      case 'pchase': return ps.chase || 0;
      case 'pdui': return ps.dui || 0;
      case 'pduiclear': return ps.duiClear || 0;
      case 'pduicalm': return ps.duiCalm || 0;
      case 'pduifail': return ps.duiFail || 0;
      case 'pmis': return ps.mis || 0;

      /* 两头打通：都到位才算一条 */
      case 'lopwin': return (openTimes() >= 1 && (ps.win || 0) >= 1) ? 1 : 0;
      case 'lpair': return (pairFullN() >= 5 && (ps.win || 0) >= 10) ? 1 : 0;
      case 'lland': return (gotCount() >= 50 && (ps.lands || 1) >= 3) ? 1 : 0;
      case 'lur': return (urCount() >= 3 && (ps.fam6 || 0) >= 1) ? 1 : 0;
      case 'lcheer': return ((ps.cheer || 0) >= 1 && (ps.smash || 0) >= 1) ? 1 : 0;
      case 'lbetyue': return ((ps.betBest || 0) >= 3 && (ps.yueWin || 0) >= 1) ? 1 : 0;
      case 'ltrade': return ((st.sw || 0) >= 5 && (ps.landDeal || 0) >= 1) ? 1 : 0;
      case 'lg3top': return ((ps.g3x2 || 0) >= 1 && (ps.allTop || 0) >= 1) ? 1 : 0;
      case 'lcomeback': return ((ps.broke || 0) >= 1 && (ps.comeback || 0) >= 1) ? 1 : 0;
      case 'lcloudland': return (S.sv && (ps.lands || 1) >= 2) ? 1 : 0;
      case 'lweek': return ((st.sd || 0) >= 7 && (ps.win || 0) >= 7) ? 1 : 0;
    }
    return 0;
  }
  function achGot(a) { return !!S.ach[a.id]; }
  function achOk(a) { return achCur(a) >= a.goal; }
  function achDoneN() { var n = 0; ACHS.forEach(function (a) { if (achGot(a)) n++; }); return n; }
  function achReadyN() {
    var n = 0;
    ACHS.forEach(function (a) { if (!achGot(a) && achOk(a)) n++; });
    return n;
  }
  function achById(id) {
    for (var i = 0; i < ACHS.length; i++) if (ACHS[i].id === id) return ACHS[i];
    return null;
  }
  function claimAch(id) {
    var a = achById(id); if (!a || achGot(a)) return;
    if (!achOk(a)) { toast('还差一点'); return; }
    S.ach[a.id] = 1;
    addCu(a.cu, '成就 · ' + a.n);
    save(); renderAch();
  }
  function claimAllAch() {
    var n = 0, sum = 0;
    ACHS.forEach(function (a) {
      if (!achGot(a) && achOk(a)) { S.ach[a.id] = 1; n++; sum += a.cu; }
    });
    if (!n) { toast('还没有能领的'); return; }
    S.cu += sum; logCu(sum, '成就 ×' + n);
    save();
    var el = $('#cuNum'); if (el) el.textContent = S.cu;
    renderAch();
    toast('领了 ' + n + ' 条　+' + sum + ' 杵');
  }
  function achRowHtml(a) {
    var cur = achCur(a), got = achGot(a), ok = cur >= a.goal;
    if (a.hid && !got) {
      return '<div class="arow hide">'
        + '<div class="ai">？</div>'
        + '<div class="at"><b>？？？</b><span>触发了才知道是什么</span></div>'
        + '<div class="ab"><span class="pr">藏</span></div></div>';
    }
    var flag = (a.k === 'how' || a.k === 'gd' || a.k === 'sv' || a.k === 'lg');
    var prog = flag ? (ok ? '已达成' : '未达成') : (Math.min(cur, a.goal) + ' / ' + a.goal);
    var right = got ? '<span class="ok">已领</span>'
      : ok ? '<button data-claim="' + a.id + '">领 ' + a.cu + '</button>'
        : '<span class="pr">' + prog + '</span>';
    return '<div class="arow' + (a.g === 'mile' ? ' mile' : '')
      + (got ? ' done' : (ok ? ' ready' : '')) + '">'
      + '<div class="ai">' + (got ? '已' : (a.hid ? '隐' : '成')) + '</div>'
      + '<div class="at"><b>' + esc(a.n) + '</b><span>' + esc(a.d) + '</span>'
      + '<i>+' + a.cu + ' 杵</i></div>'
      + '<div class="ab">' + right + '</div></div>';
  }
  /* 隐藏成就：条件一到就自己进账，不等玩家来点 */
  function autoHiddenAch() {
    var n = 0;
    ACHS.forEach(function (a) {
      if (!a.hid || S.ach[a.id]) return;
      if (achOk(a)) {
        S.ach[a.id] = 1;
        addCu(a.cu, '隐藏成就 · ' + a.n);
        n++;
      }
    });
    return n;
  }
  function renderAch() {
    var box = $('#achBody'); if (!box) return;
    autoHiddenAch();
    var ready = achReadyN(), done = achDoneN();
    var all = ACHS.reduce(function (s, a) { return s + a.cu; }, 0);
    $('#achStat').innerHTML = '已领 <b>' + done + '</b> / ' + ACHS.length
      + '　能领 <b>' + ready + '</b> 条　全部领完共 ' + all + ' 杵';
    var btn = $('#achClaimAll');
    btn.textContent = ready ? '一键领 ' + ready + ' 条' : '一键领';
    btn.disabled = !ready;
    var h = '';
    [['mile', '合璧里程碑 · 每档 30 杵'],
     ['card', '卡 池'],
     ['park', '园 子'],
     ['link', '两 头 通'],
     ['hid', '藏 着 的（触发才现形）']].forEach(function (g) {
      var rows = ACHS.filter(function (a) { return a.g === g[0]; });
      if (!rows.length) return;
      h += '<div class="grpTitle">' + g[1] + '</div>';
      rows.forEach(function (a) { h += achRowHtml(a); });
    });
    h += '<p class="achTip">成就是一次性的，领过就没了。园子那几条读的是园子里的真账'
      + '（开过几夜、赚过多少、捧过谁、砸过谁），不是另记一套。'
      + '<b>藏着的</b>不写条件——触发了才告诉你是什么，也会自动进账。</p>';
    box.innerHTML = h;
    box.querySelectorAll('[data-claim]').forEach(function (b) {
      b.addEventListener('click', function () { claimAch(b.dataset.claim); });
    });
  }
  function openAch() {
    ensureDom();
    var el = $('#ach'); if (!el) return;
    /* 成就面板压在全屏遮罩（公告 / 弹层）上面才点得到；顺手把挡路的遮罩收掉 */
    guideDrop();
    var m = $('#mask');
    if (m && m.classList.contains('on')) closeSheet();
    el.classList.add('on');
    renderAch();
  }
  function closeAch() {
    var el = $('#ach'); if (el) el.classList.remove('on');
    if (view.tab === 'more') renderMore();
  }

  function renderMore() {
    var todayS = today();
    var signed = S.day === todayS;
    var gotN = 0;
    CARDS.forEach(function (c) { if (S.fulls[c.i] || halfSideOf(c.i)) gotN++; });
    var d = ensureDay();    var h = '<div class="sec"><h2>我的收藏</h2><span>' + gotN + '/' + CARDS.length + '</span></div>'
      + '<div class="cuBox"><div class="cuBig"><b>' + S.cu + '</b><span>杵</span></div>'
      + '<div class="cuTip">一包 1 杵 · 25 张<br>今日任务回 ' + (TASK_CU.open + TASK_CU.offer + TASK_CU.swap) + ' 杵</div></div>';
    var aReady = achReadyN();

    h += '<div class="sec"><h2>今日任务</h2><span>' + todayS + '</span></div>'
      + '<div class="taskBox">'
      + taskRow('open', '开 ' + TASK.open + ' 包', d.open || 0)
      + taskRow('offer', '挂 ' + TASK.offer + ' 单到换卡台', d.offer || 0)
      + taskRow('swap', '换成一单（或合璧一次）', d.swap || 0)
      + '</div>';

    if (S.log && S.log.length) {
      h += '<div class="sec"><h2>杵的流水</h2><span>最近 ' + Math.min(S.log.length, 6) + ' 笔</span></div>'
        + '<div class="taskBox"><div class="ledger">'
        + S.log.slice(0, 6).map(function (x) {
          return '<div class="lrow' + (x.n > 0 ? ' plus' : '') + '"><span>' + esc(x.w || '—') + '</span>'
            + '<b>' + (x.n > 0 ? '+' : '') + x.n + '</b></div>';
        }).join('')
        + '</div></div>';
    }

    h += '<div class="menuList">'
      + '<div class="menuRow" id="mAnn"><span class="mi">📣</span><span class="mt">更新公告 · 这一版改了什么</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mCodex"><span class="mi">📖</span><span class="mt">图鉴 · 全部 ' + CARDS.length + ' 张</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mAch"><span class="mi miAch">奖</span><span class="mt">成就 · '
      + (aReady ? '有 ' + aReady + ' 条能领' : '已领 ' + achDoneN() + ' / ' + ACHS.length)
      + '</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mGuide"><span class="mi">🧭</span><span class="mt">新手指引 · 用「侯宝林·郭启儒」走一遍</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mApply"><span class="mi">✉️</span><span class="mt">申请一对搭档 · 可以传照片</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mBlk"><span class="mi miBlk">黑</span><span class="mt">黑名单 · '
      + (blockN() ? '已拉黑 ' + blockN() + ' 人，点这里解除' : '拉黑的人在这解除') + '</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mSign"><span class="mi">🪙</span><span class="mt">每日签到 +' + CU_SIGN + ' 杵' + (signed ? '（今天已签）' : '') + '</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mNick"><span class="mi">✏️</span><span class="mt">改昵称 · 榜单与换卡台上显示</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mHow"><span class="mi">📜</span><span class="mt">玩法说明 · 规则全文</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mSave"><span class="mi">💾</span><span class="mt">存档备份 / 云存档' + (S.sv ? '（已上传）' : '') + '</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mPay"><span class="mi">🍵</span><span class="mt">请作者喝碗茶</span><span class="mgo">›</span></div>'
      + '<div class="menuRow" id="mAbout"><span class="mi">ℹ️</span><span class="mt">关于本站</span><span class="mgo">›</span></div>'
      + '</div>';
    main.innerHTML = h;
    $('#mAnn').addEventListener('click', function () { showAnn(true); });
    $('#mCodex').addEventListener('click', openCodex);
    $('#mAch').addEventListener('click', openAch);
    $('#mGuide').addEventListener('click', function () { startGuide(true); });
    $('#mApply').addEventListener('click', showApply);
    $('#mBlk').addEventListener('click', showBlock);
    $('#mSign').addEventListener('click', doSign);
    $('#mNick').addEventListener('click', showNick);
    $('#mHow').addEventListener('click', showHow);
    $('#mSave').addEventListener('click', showSave);
    $('#mPay').addEventListener('click', payShow);
    $('#mAbout').addEventListener('click', showAbout);
  }

  function doSign() {
    var todayS = today();
    if (S.day === todayS) { toast('今天签过了，明天再来'); return; }
    S.day = todayS;
    S.st.sd = (S.st.sd || 0) + 1;
    save();
    addCu(CU_SIGN, '签到');
    render();
  }
  function showNick() {
    var cur = DANG_CLOUD.nick || '';
    sheet('<h3>改昵称</h3><div class="sub">榜单和换卡台上显示这个名字</div>'
      + '<input id="nickIn" value="' + esc(cur) + '" maxlength="12" '
      + 'style="width:100%;height:42px;border-radius:10px;border:1px solid #4a5a68;background:#0d141b;'
      + 'color:#f0dfb4;font:14px var(--kai);padding:0 12px;text-align:center">'
      + '<button class="btn" id="nickOk">存下</button>'
      + '<button class="btn ghost" onclick="__close()">不改</button>');
    $('#nickOk').addEventListener('click', function () {
      var v = ($('#nickIn').value || '').trim();
      if (!v) { toast('名字不能空着'); return; }
      if (v === cur) { closeSheet(); return; }
      var p = DANG_CLOUD.setNick(v);
      closeSheet();
      render();
      toast('改好了：' + DANG_CLOUD.nick);
      if (p && p.then) {
        p.then(function (r) {
          if (r && r.ok) {
            if (view.tab === 'rank') renderRank();
            if (view.tab === 'swap') loadBoard();
            toast('改好了，榜单和台上都换成新名字了');
          } else {
            toast('本机改好了，云端还没同步上，下次进站会自己补');
          }
        });
      }
    });
  }
  function showHow() {
    S.st.how = 1; save();
    sheet('<h3>规则全文</h3>'
      + '<p><b>一、一行 25 张，1 杵。</b>师傅手里那一沓，一次摊 25 张；抽到的普通卡直接进图鉴，重复的也算收藏进度。</p>'
      + '<p><b>二、评级。</b>每张卡带一档：<b>UR 泰斗 / SSR 台柱 / SR 名角 / R 熟脸 / N 科班</b>。'
      + '开包先看这一包的评级分布，点哪张看哪张。</p>'
      + '<p><b>三、每一对搭档，你自己只能开到一边。</b>这一对还没到手时，每包有 <b>'
      + Math.round(HALF_RATE * 100) + '%</b> 概率掉出其中一边——给了甲，就不会再给你乙。'
      + '手上的半边会标<b>左半 / 右半</b>，撕口就在卡片内侧那条边。</p>'
      + '<p><b>四、不换，永远凑不齐。</b>缺的那一边只能去<b>换卡台</b>找持对面的人，'
      + '或者用<b>交换码</b>手抄互换。合璧一对，<b>+' + CU_FULL + ' 杵</b>，整卡进收藏。</p>'
      + '<p><b>五、一人可以有好几对搭档。</b>同一个角儿换个人捧，就是另一张卡：'
      + '高峰与栾云平是一张，与裘英俊又是一张；马三立既配赵佩茹，也配王凤山，各自独立算。</p>'
      + '<p><b>六、全服限量二十张。</b>马三立·张庆森，全服限量 <b>20 张</b>，藏在任意一个包里；'
      + '只有<b>上传过云存档</b>的人才够格抽，抽完二十张就再没有了。抽到整卡才搭得上台，'
      + '这两位身价是常人的两百倍（六十万保底），想撬走更得掏天价；台上使出来效果格外响。'
      + '得等有人抽到整卡之后，他们才会在人市里刷得出来。</p>'
      + '<p><b>七、榜。</b>榜在页签「榜单」里，三个口：<b>搭档</b>只数搭档整卡，普通卡不算，'
      + '交换码互换来的整卡进图鉴、不上榜；<b>赚洋</b>比园子攒下的累计净利；'
      + '<b>分店</b>比手上有几块地。都只列前 50 名，你自己的名次固定挂在下面。</p>'
      + '<p><b>八、可以自己申请搭档。</b>更多 → 申请一对搭档，填两边的名字、简介、传两张照片，'
      + '过了审查就会进卡池，大家都能开到。</p>'
      + '<p><b>九、可以拉黑。</b>换卡台上每单右边有「拉黑」。拉黑之后，你不再看到他的单，'
      + '他也看不到你挂的，两个方向都不再配对；在「更多 → 黑名单」里随时能放回来。</p>'
      + '<p><b>十、园子是一层新的玩法。</b>页签「园子」里，你是穴头：班子只认抽到的卡——'
      + '抽到演员卡他自动进班子，抽到搭档卡（整卡或合璧）两个人都进班子；'
      + '没抽到的演员、没凑齐的搭档，上不了台，开局不送人；人市不歇——'
      + '人市里买断、撬来、请回来、收下的人，入手就发一张他的演员卡，进图鉴也进班子。'
      + '园子里还有名声、两百多桩极小概率的插曲、酥粘、演员情绪表情，以及街坊之间的捧场和砸场子——'
      + '班子排五场、座位分池子 / 雅座 / 单间、想赌再押一把攒底；台上的一对必须是真搭过的一对。'
      + '招牌攒够了花匾银挂匾升字号，门脸、茶房、后台、科班四项设施各三级。'
      + '来的观众不满座位的一成半就回场，那一晚白过。洋只在园子里花，兑不成杵。'
      + '园子里还有名声（0~100）、每夜的随机插曲、街坊之间的捧场和砸场子——'
      + '还有「对活」六关「叠垛搭子局」：一关一关往上开——开场 3 层 38 张一路到绝活 8 层 76 张，清盘一关才开下一关；'
      + '每关随机抽垛阵模板、随机镜像、随机发真搭档对（对子隔着半张桌、不挨着放）；牌都扣在垛里，只露垛顶一张，'
      + '拆掉顶上那张才翻出下面一张；第 3 关起还有错配陷阱（同一位角儿两张牌，搭错人会把别人晾成单张，错配走死）；'
      + '带「点醒 / 重排」次数；整桌清盘才发奖（对活、拢心、解腻、满堂对活），半路收手或走死会散桌、桌上对子有裂穴风险。'
      + '细则进园子点右上角的「?」。</p>'
      + '<p><b>杵从哪来。</b>开局 ' + CU_START + ' 杵；每日签到 +' + CU_SIGN
      + '；今日任务三项共 +' + (TASK_CU.open + TASK_CU.offer + TASK_CU.swap)
      + '；合璧一对 +' + CU_FULL + '；图鉴每满 ' + MILE_STEP + ' 张 +' + CU_MILE
      + '；<b>合璧满 ' + MERGE_MILE.join(' / ') + ' 对，每档再 +' + CU_MERGE + '</b>；'
      + '另有<b>成就</b>一批，够条件就领（更多 → 成就）。杵不卖。</p>'
      + '<button class="btn" id="howGuide">看一遍新手指引</button>'
      + '<button class="btn ghost" onclick="__close()">知道了</button>');
    $('#howGuide').addEventListener('click', function () { closeSheet(); startGuide(true); });
  }

  /* ---------- 新手指引：用「侯宝林·郭启儒」走一遍 ---------- */
  var G_STEP = 0, GUIDE_T = 0;
  /* 有人正开着面板就别把指引压上去——成就 / 图鉴 / 公告弹层的上面再来一层，
     玩家看到的就是「点不动、关不上」 */
  function guideBusy() {
    return !!($('#openMask.on') || $('#guide.on') || $('#mask.on') || $('#ach.on') || $('#codex.on'));
  }
  function guideDrop() {
    clearTimeout(GUIDE_T);
    var g = $('#guide');
    if (g) g.classList.remove('on');
  }
  function startGuide(force) {
    var el = $('#guide');
    if (!el) return;
    if (!force && guideBusy()) return;
    GUIDE_T = 0;
    G_STEP = 0;
    el.classList.add('on');
    guideRender();
  }
  function guideClose() {
    var el = $('#guide');
    el.classList.remove('on');
    /* 走到合璧那一步（第 4 步）才认「走过一遍」，中途点先不看的不算 */
    if (G_STEP >= 3) S.st.gd = 1;
    S.gd = 1;
    save();
    render();
  }
  function guideRender() {
    var c = BYID[DEMO_ID];
    var box = $('#guideBox');
    var an = c ? c.a.n : '侯宝林', bn = c ? c.b.n : '郭启儒';
    var steps = [
      {
        k: '01 / 04', t: '一沓卡，25 张',
        b: '这里是「' + an + ' · ' + bn + '」——相声台上一对正经搭档。<br>'
          + '<b>' + an + '是逗哏</b>，<b>' + bn + '是捧哏</b>，一人一张半边，合起来才是一对。'
      },
      {
        k: '02 / 04', t: '先给你一半',
        b: '一个存档里，每一对搭档你<b>只能开到其中一边</b>。<br>'
          + '这张卡，你拿到的是<b>左半</b>：' + an + '。'
      },
      {
        k: '03 / 04', t: '右半得找人换',
        b: '另一半（' + bn + '）你自己开不出来。<br>'
          + '现在假装对面那个人把他的交换码给了你——<b>换一次</b>。'
      },
      {
        k: '04 / 04', t: '合璧，进收藏',
        b: '<b>' + an + ' · ' + bn + '</b> 合璧，整卡进你的图鉴。<br>'
          + '往后每一对，都是这么来的：一半自己开，一半找人换。'
      }
    ];
    var s = steps[Math.min(G_STEP, 3)];
    var body = '<div class="gStep">' + s.k + '</div><h3>' + s.t + '</h3>'
      + '<div class="gText">' + s.b + '</div>';

    body += '<div class="gStage">';
    if (G_STEP === 0) {
      body += '<div class="gFullWrap in"><div class="gFloat full">' + duoMini(c) + '</div></div>';
    } else if (G_STEP === 1) {
      body += '<div class="gTwo"><div class="gSide a in">'
        + '<span class="gTag">你的左半 · ' + an + '</span>' + paneMini(c, 'a') + '</div>'
        + '<div class="gGhost"><span>右半 · ' + bn + '<br>在别人手上</span></div></div>';
    } else if (G_STEP === 2) {
      body += '<div class="gTwo">'
        + '<div class="gSide a in"><span class="gTag">左半 · ' + an + '</span>' + paneMini(c, 'a') + '</div>'
        + '<div class="gArrow">⇄</div>'
        + '<div class="gSide b in"><span class="gTag">右半 · ' + bn + '</span>' + paneMini(c, 'b') + '</div>'
        + '</div>';
    } else {
      body += '<div class="gFullWrap in"><div class="gFloat full">' + duoMini(c) + '</div>'
        + '<div class="gDoneTag">已 入 册</div></div>';
    }
    body += '</div>';

    body += '<div class="gAct">';
    if (G_STEP === 3) body += '<button class="btn" id="gEnd">学 会 了</button>';
    else body += '<button class="btn" id="gNext">' + (G_STEP === 2 ? '换 过 来' : '下 一 步') + '</button>';
    body += '<button class="btn ghost" id="gSkip">先不看</button></div>';
    box.innerHTML = body;

    $('#gSkip').addEventListener('click', guideClose);
    var nb = $('#gNext');
    if (nb) nb.addEventListener('click', function () {
      /* 指引只演示，不往你真实的收藏里塞卡、也不动你已有的半边 */
      if (G_STEP === 2) hiFeedback(TIER_GLOW.SSR);
      G_STEP = Math.min(G_STEP + 1, 3);
      guideRender();
    });
    var eb = $('#gEnd');
    if (eb) eb.addEventListener('click', function () {
      S.gd = 1; save(); guideClose();
      toast('换卡就这么换——去卡包开一包试试');
    });
  }
  function paneMini(c, side) {
    return '<div class="dcard half lr only-' + side + ' set-' + c.t + '">'
      + '<div class="card-face">' + halfFace(c, side) + '</div>'
      + '<div class="tearEdge ' + side + '"></div>'
      + '<div class="halfTag">' + sideLabel(c, side) + '</div></div>';
  }
  function duoMini(c) {
    return '<div class="dcard lr full duo set-' + c.t + '">'
      + '<div class="card-face solo">' + duoArtHtml(c) + duoInfoHtml(c) + '</div></div>';
  }

  /* ---------- 申请一对搭档 ---------- */
  var APPLY_IMG_A = '', APPLY_IMG_B = '';
  function showApply() {
    sheet('<h3>申请一对搭档</h3>'
      + '<div class="sub">两边的名字、一句话简介，最好各带一张照片。过了审查就进卡池。</div>'
      + '<div class="aplRow"><label>逗哏</label><input id="apA" maxlength="12" placeholder="名字"></div>'
      + '<div class="aplRow"><label>捧哏</label><input id="apB" maxlength="12" placeholder="名字"></div>'
      + '<div class="aplRow"><label>简介</label><input id="apD" maxlength="40" placeholder="一句话就行"></div>'
      + '<div class="aplPics">'
      + '<label class="aplPic" id="apPickA"><input type="file" accept="image/*" hidden><span>传逗哏照片</span><img alt=""></label>'
      + '<label class="aplPic" id="apPickB"><input type="file" accept="image/*" hidden><span>传捧哏照片</span><img alt=""></label>'
      + '</div>'
      + '<p style="font-size:11px">照片只用来做卡面，会压到 480px 存储。没有照片也能交，卡面用名帖代。</p>'
      + '<button class="btn" id="apGo">交上去</button>'
      + '<button class="btn ghost" id="apMine">看我交过的</button>'
      + '<button class="btn ghost" onclick="__close()">算了</button>');
    bindPick('#apPickA', function (uri) { APPLY_IMG_A = uri; });
    bindPick('#apPickB', function (uri) { APPLY_IMG_B = uri; });
    $('#apGo').addEventListener('click', function () {
      var a = ($('#apA').value || '').trim(), b = ($('#apB').value || '').trim();
      var d = ($('#apD').value || '').trim();
      if (!a || !b) { toast('两边的名字都要填'); return; }
      if (a === b) { toast('逗哏和捧哏得是两个人'); return; }
      if (!DANG_CLOUD.isOn()) { toast('云端没连上，稍后再交'); return; }
      var btn = $('#apGo'); btn.disabled = true; btn.textContent = '提交中…';
      DANG_CLOUD.apply({ a: a, b: b, d: d, img_a: APPLY_IMG_A, img_b: APPLY_IMG_B }).then(function (r) {
        btn.disabled = false; btn.textContent = '交上去';
        if (r && r.ok) {
          APPLY_IMG_A = APPLY_IMG_B = '';
          toast('收到了，等审查');
          showApplyMine();
        } else toast('没交上：' + ((r && r.code) || '网络'));
      });
    });
    $('#apMine').addEventListener('click', showApplyMine);
  }
  function bindPick(sel, cb) {
    var lab = $(sel);
    var inp = lab.querySelector('input');
    lab.addEventListener('click', function (e) {
      if (e.target.tagName !== 'INPUT') { inp.click(); e.preventDefault(); }
    });
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      shrinkImage(f, 480, function (uri) {
        cb(uri);
        lab.classList.add('has');
        var im = lab.querySelector('img'); im.src = uri; im.style.display = 'block';
        var sp = lab.querySelector('span'); sp.style.display = 'none';
      });
    });
  }
  function shrinkImage(file, max, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var im = new Image();
      im.onload = function () {
        var w = im.width, h = im.height, k = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement('canvas');
        cv.width = Math.round(w * k); cv.height = Math.round(h * k);
        cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        try { cb(cv.toDataURL('image/jpeg', 0.72)); } catch (e) { cb(''); }
      };
      im.onerror = function () { cb(''); };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function showApplyMine() {
    sheet('<h3>我交过的搭档</h3><div class="sub">过了审查就会出现在卡包里</div>'
      + '<div id="apList"><div class="empty">读取中…</div></div>'
      + '<button class="btn" id="apBack">再交一对</button>'
      + '<button class="btn ghost" onclick="__close()">关上</button>');
    $('#apBack').addEventListener('click', showApply);
    if (!DANG_CLOUD.isOn()) { $('#apList').innerHTML = '<div class="empty">云端没连上</div>'; return; }
    DANG_CLOUD.applyMine().then(function (r) {
      var arr = (r && r.list) || [];
      if (!arr.length) { $('#apList').innerHTML = '<div class="empty">还没交过</div>'; return; }
      var st = { wait: ['等审查', ''], ok: ['已通过', 'ok'], no: ['没通过', 'no'] };
      $('#apList').innerHTML = arr.map(function (x) {
        var m = st[x.status] || st.wait;
        return '<div class="apItem"><b>' + esc(x.a) + ' · ' + esc(x.b) + '</b>'
          + '<span>' + esc(x.d || '') + '</span>'
          + '<i class="' + m[1] + '">' + m[0] + (x.note ? '：' + esc(x.note) : '') + '</i></div>';
      }).join('');
    });
  }

  /* ---------- 已过审的搭档：开机并入卡池，同时并进园子档案 ---------- */
  /* 园子只认 PARK_DATA 里的五维档和 p（搭过的人）：过审搭档的两个演员
     如果本来不在档案里（比如张鹤擎），或者互相没挂上 p，卡进了卡池也排不上台。
     所以这里直接补齐：缺档案按演员卡的介绍建一份，两边互相挂上。 */
  function parkActor(name, fallbackG) {
    var P = window.PARK_DATA;
    if (!P) return null;
    if (!P[name]) {
      var g = '';
      for (var i = 0; i < CARDS.length; i++) {
        var c = CARDS[i];
        if (c && c.g === 'actor' && c.a && c.a.n === name && c.a.g) { g = c.a.g; break; }
      }
      P[name] = { v: [10, 10, 10, 10, 10], g: g || fallbackG || '青年演员', k: '', p: [], s: 0 };
    }
    if (!P[name].p) P[name].p = [];
    return P[name];
  }
  function syncParkPair(x) {
    var P = window.PARK_DATA;
    if (!P || !x || !x.a || !x.b) return false;
    var A = parkActor(x.a), B = parkActor(x.b);
    if (!A || !B) return false;
    var changed = false;
    if (A.p.indexOf(x.b) < 0) { A.p.push(x.b); changed = true; }
    if (B.p.indexOf(x.a) < 0) { B.p.push(x.a); changed = true; }
    return changed;
  }
  function loadPairs() {
    if (!DANG_CLOUD.isOn()) return;
    DANG_CLOUD.pairs().then(function (r) {
      var arr = (r && r.list) || [];
      var added = 0, synced = false;
      arr.forEach(function (x) {
        if (!x || !x.a || !x.b) return;
        if (syncParkPair(x)) synced = true;
        var id = 'x' + String(x.id).padStart(3, '0');
        if (BYID[id]) return;
        var ka = 'ap' + x.id + 'a', kb = 'ap' + x.id + 'b';
        if (x.img_a) PHOTOS[ka] = x.img_a;
        if (x.img_b) PHOTOS[kb] = x.img_b;
        var card = {
          i: id, g: 'pair', t: x.tier || 'SR', s: 'lr',
          a: { n: x.a, m: '观众申请', g: '逗哏', p: x.img_a ? ka : null },
          b: { n: x.b, m: '观众申请', g: '捧哏', p: x.img_b ? kb : null },
          d: x.d || '', u: null, ap: 1
        };
        CARDS.push(card);
        BYID[id] = card;
        /* PAIRS 就是 GROUPS.pair（第 42 行同一引用），只 push 一次。
           以前这里 GROUPS.pair.push + PAIRS.push 各来一遍，
           同一对在数组里存了两份，卡包页就一变成二。 */
        PAIRS.push(card);
        PAIR_IDX[id] = PAIRS.length - 1;
        added++;
      });
      if (synced && window.PARK && window.PARK.dataSync) window.PARK.dataSync();
      if (added && view.tab === 'pack') render();
    });
  }

  /* 园子存档跟着收集进度一起备份：只裁流水和货架，人心/默契/训练全留 */
  function parkLite(p) {
    if (!p) return p;
    var o = {}, k;
    for (k in p) { if (Object.prototype.hasOwnProperty.call(p, k)) o[k] = p[k]; }
    o.history = (p.history || []).slice(0, 12);
    o.market = null;
    return o;
  }
  function saveData() {
    var d = { fulls: S.fulls, halfs: S.halfs, ms: S.ms, cu: S.cu, pk: S.pk, dt: S.dt, park: parkLite(S.park) };
    /* v52：成就、累计统计、签到等小字段一并上云，换机不用重刷成就 */
    if (S.st) d.st = S.st;
    if (S.ach) d.ach = S.ach;
    if (typeof S.gd === 'number') d.gd = S.gd;
    if (typeof S.nf === 'number') d.nf = S.nf;
    if (typeof S.day === 'string') d.day = S.day;
    if (S.rr) d.rr = S.rr;
    if (S.log) d.log = S.log.slice(0, 12);
    if (S.dry) d.dry = S.dry;
    return d;
  }

  /* v45：把一份云存档接进本机（存档备份「从云端取回」与联网自动接回共用）。
     quiet=true 时不关面板、不弹错（启动自动接回走这条） */
  function applyCloudData(d, quiet) {
    if (!d || !d.fulls) { if (!quiet) toast('这段存档里没有收集进度'); return false; }
    S.fulls = d.fulls;
    if (d.halfs) S.halfs = d.halfs;
    if (typeof d.ms === 'number') S.ms = d.ms;
    if (typeof d.cu === 'number') S.cu = d.cu;
    if (d.pk) S.pk = d.pk;
    if (d.dt) S.dt = d.dt;
    if (d.park) S.park = d.park;
    if (d.st) S.st = d.st;
    if (d.ach) S.ach = d.ach;
    if (typeof d.gd === 'number') S.gd = d.gd;
    if (typeof d.nf === 'number') S.nf = d.nf;
    if (typeof d.day === 'string') S.day = d.day;
    if (d.rr) S.rr = d.rr;
    if (Array.isArray(d.log)) S.log = d.log;
    if (d.dry) S.dry = d.dry;
    if (window.DANG_AUTOSYNC) { try { window.DANG_AUTOSYNC.noteRestore(); } catch (e) { } }
    S.sv = 1; save(); if (!quiet) closeSheet(); render(); syncCloud();
    return true;
  }

  function showSave() {
    var dump = JSON.stringify(S);
    var kb = Math.max(1, Math.round(dump.length / 1024));
    var shortCode = DANG_CLOUD.code || '';
    sheet('<h3>存档备份</h3>'
      + '<div class="sub" id="syncLine">本机 ' + kb + 'KB · ' + esc(window.DANG_AUTOSYNC ? window.DANG_AUTOSYNC.status() : '云存档 ' + (S.sv ? '已上传' : '未上传')) + '</div>'
      + '<textarea id="saveTxt" style="min-height:96px">' + esc(dump) + '</textarea>'
      + '<button class="btn" id="upBtn">上传云存档（可抽限量传奇那张）</button>'
      + '<div class="row" style="margin-top:8px"><button class="btn ghost" id="expBtn">复制</button>'
      + '<button class="btn ghost" id="downBtn">从云端取回</button>'
      + '<button class="btn ghost" id="histBtn">历史版本</button></div>'
      + '<div id="histBox" style="display:none;margin-top:8px"></div>'
      + '<textarea id="codeIn" placeholder="云存档码 / 8 位转移码（换手机、换链接时填）" style="min-height:40px;height:40px;margin-top:9px"></textarea>'
      + '<div class="row"><button class="btn ghost" id="codeBtn">用码取回</button>'
      + '<button class="btn ghost" id="linkBtn">复制转移链接</button></div>'
      + '<button class="btn ghost" id="impBtn" style="margin-top:8px">贴入恢复</button>'
      + '<div class="sub" style="margin-top:10px">我的转移码：<b id="myCode" style="color:#ffd76a;user-select:all">' + esc(shortCode || '生成中…') + '</b> '
      + '<button class="btn ghost" id="codeCp" style="margin-top:4px;display:inline-block;width:auto;padding:4px 10px">复制码</button></div>'
      + '<div class="sub" style="font-size:10px;word-break:break-all">旧长码：' + esc(DANG_CLOUD.uid) + '</div>'
      + '<div style="margin-top:12px;border-top:1px solid #2a3a48;padding-top:10px">'
      + '<div class="sub" style="margin-bottom:6px">绑定账号（换手机不丢）：新设备登录同一个账号，自动取回这份存档</div>'
      + '<div class="row"><button class="btn ghost" id="wbBtn">使用 WorkBuddy 登录</button>'
      + '<button class="btn ghost" id="wxBtn">微信登录</button></div>'
      + '<div class="sub" id="bindStat" style="margin-top:6px">' + esc(window.DANG_ACCOUNT ? window.DANG_ACCOUNT.statusText() : '未绑定') + '</div></div>'
      + '<p style="font-size:11px">每几秒自动备份到云端，不用再手点上传。云端留最近 8 个历史版本，误覆盖可以回滚。换设备先别点「上传云存档」，用转移码 / 转移链接、或绑定账号取回。</p>');

    function applyCloud(d) { return applyCloudData(d, false); }
    function refreshLine() {
      var e = $('#syncLine'); if (!e) return;
      e.textContent = '本机 ' + kb + 'KB · ' + (window.DANG_AUTOSYNC ? window.DANG_AUTOSYNC.status() : '云存档 ' + (S.sv ? '已上传' : '未上传'));
    }
    function paintCode() {
      var e = $('#myCode'); if (e) e.textContent = DANG_CLOUD.code || '生成中…';
    }
    function shareLink() {
      var sc = '';
      try { sc = new URL(location.href).searchParams.get('sharecode') || ''; } catch (e) { }
      return location.origin + '/' + (sc ? '?sharecode=' + encodeURIComponent(sc) + '&' : '?') + 'take=' + encodeURIComponent(DANG_CLOUD.code || DANG_CLOUD.uid);
    }
    $('#expBtn').addEventListener('click', function () {
      copyText(dump).then(function () { toast('复制好了'); }).catch(function () { toast('复制不了，长按存档手抄一份'); });
    });
    $('#codeCp').addEventListener('click', function () {
      var cp = function () { copyText(DANG_CLOUD.code || DANG_CLOUD.uid).then(function () { toast('转移码复制好了'); }).catch(function () { toast('复制不了，长按上面的码手抄一份'); }); };
      if (!DANG_CLOUD.code && DANG_CLOUD.isOn()) DANG_CLOUD.codeGet().then(function (r) { if (r && r.ok) paintCode(); cp(); }); else cp();
    });
    $('#linkBtn').addEventListener('click', function () {
      var doCopy = function () {
        copyText(shareLink()).then(function () { toast('转移链接复制好了，发给新手机点开就行'); }).catch(function () { toast('复制不了，用转移码吧'); });
      };
      if (!DANG_CLOUD.code && DANG_CLOUD.isOn()) DANG_CLOUD.codeGet().then(function (r) { if (r && r.ok) paintCode(); doCopy(); }); else doCopy();
    });
    $('#upBtn').addEventListener('click', function () {
      if (!DANG_CLOUD.isOn()) { toast('云端没连上，先用复制带走'); return; }
      DANG_CLOUD.saveCloud(saveData(), { reason: 'manual' }).then(function (r) {
        if (r && r.ok) { S.sv = 1; save(); closeSheet(); render(); toast('云存档上传好了'); }
        else if (r && (r.code === 'stale' || r.code === 'stale_park')) toast('云端已有更高进度，本机这份没有覆盖云端');
        else if (r && r.code === 'conflict') toast('云端版本更新过，先点「从云端取回」或稍后自动同步');
        else toast('上传失败：' + ((r && r.code) || '网络'));
      });
    });
    $('#downBtn').addEventListener('click', function () {
      if (!DANG_CLOUD.isOn()) { toast('云端没连上'); return; }
      DANG_CLOUD.loadCloud().then(function (r) {
        if (!r || !r.ok || !r.row) { toast('云端没有这个设备的存档'); return; }
        var cloudRev = r.row.rev;
        if (applyCloud(r.row.data || {})) { if (typeof cloudRev === 'number' && DANG_CLOUD.adoptUid) DANG_CLOUD.adoptUid(r.row.uid || DANG_CLOUD.uid, r.row.nick, cloudRev); toast('从云端接上了'); }
      });
    });
    $('#codeBtn').addEventListener('click', function () {
      var code = ($('#codeIn').value || '').trim();
      if (!code) { toast('先填云存档码 / 转移码'); return; }
      if (!DANG_CLOUD.isOn()) { toast('云端没连上，稍后再试'); return; }
      DANG_CLOUD.loadCloudBy(code).then(function (r) {
        if (!r || !r.ok || !r.row) { toast(r && r.code === 'bad' ? '码不对（8 位转移码或旧长码）' : '没找到这个存档码'); return; }
        /* 认回旧档的号（uid+昵称+版本），以后榜单/换卡台/园子都记在同一个号上 */
        if (DANG_CLOUD.adoptUid) DANG_CLOUD.adoptUid(r.row.uid || code, r.row.nick, typeof r.row.rev === 'number' ? r.row.rev : undefined);
        if (!applyCloud(r.row.data || {})) return;
        DANG_CLOUD.saveCloud(saveData(), { reason: 'restore', rev: typeof r.row.rev === 'number' ? r.row.rev : undefined }).then(function () { });
        toast('接上了' + (r.row.nick ? ' · ' + r.row.nick : ''));
      });
    });
    $('#impBtn').addEventListener('click', function () {
      try {
        var d = JSON.parse($('#saveTxt').value);
        if (!d || !d.fulls) { toast('这段不像存档'); return; }
        d.v = 3; d.halfs = d.halfs || {}; d.offers = d.offers || {}; d.rr = d.rr || {};
        d.pk = d.pk || {}; d.dt = d.dt || {}; d.log = d.log || []; d.ms = d.ms || 0;
        S = d; save(); closeSheet(); render(); syncCloud(); toast('恢复好了');
      } catch (e) { toast('解析失败'); }
    });
    $('#histBtn').addEventListener('click', function () {
      var box = $('#histBox'); if (!box) return;
      if (!DANG_CLOUD.isOn()) { toast('云端没连上'); return; }
      if (box.style.display !== 'none') { box.style.display = 'none'; return; }
      box.style.display = ''; box.innerHTML = '<div class="sub">正在读历史版本…</div>';
      DANG_CLOUD.histList().then(function (r) {
        var list = (r && r.ok && r.list) || [];
        if (!list.length) { box.innerHTML = '<div class="sub">还没有历史版本（首次覆盖前会自动留一份）</div>'; return; }
        function when(t) { var d = new Date(t); var p = function (n) { return (n < 10 ? '0' : '') + n; }; return (d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }
        box.innerHTML = list.map(function (h) {
          var nm = h.name ? ' · ' + h.name : '';
          return '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid #1f2b36">'
            + '<span style="font-size:11px;color:#b8c6d2">' + when(h.ts) + nm + ' · ' + (h.nfull || 0) + ' 卡 · 夜' + (h.nights || 0) + ' · ' + Math.round(h.cu || 0) + ' 杵</span>'
            + '<button class="btn ghost" style="width:auto;margin:0;padding:4px 8px;font-size:11px" data-hid="' + h.id + '">回到这版</button></div>';
        }).join('');
        box.querySelectorAll('[data-hid]').forEach(function (b) {
          b.addEventListener('click', function () {
            var id = +b.dataset.hid;
            if (!window.confirm('把存档回到这一版？\n当前进度会先自动存一份历史，随时能再滚回来。')) return;
            DANG_CLOUD.histRestore(id).then(function (r2) {
              if (!r2 || !r2.ok) { toast('回滚没成功：' + ((r2 && r2.code) || '稍后再试')); return; }
              if (window.DANG_AUTOSYNC) window.DANG_AUTOSYNC.noteRestore();
              applyCloudData(r2.data || {}, false);
              toast('回到这一版了');
            });
          });
        });
      });
    });
    $('#wbBtn').addEventListener('click', function () { if (window.DANG_ACCOUNT) window.DANG_ACCOUNT.login('workbuddy'); });
    $('#wxBtn').addEventListener('click', function () { if (window.DANG_ACCOUNT) window.DANG_ACCOUNT.login('wechat'); });
    /* 打开面板顺手拉一下短码，让玩家直接能复制 */
    if (!shortCode && DANG_CLOUD.isOn()) {
      DANG_CLOUD.codeGet().then(function (r) { if (r && r.ok) { paintCode(); refreshLine(); } }).catch(function () { });
    }
  }

  function showAbout() {
    sheet('<h3>关于</h3><p>《园子穴头模拟器》是《相声人物志》的变体玩法：所有卡都是普通卡，'
      + '只有搭档需要两面合璧。抽卡凑搭档、开园子当穴头——班子只认抽到的卡，'
      + '台上的一对得是真搭过的一对。</p>'
      + '<p style="font-size:11px;color:#8fa0ae">' + WM + '</p>'
      + '<button class="btn ghost" onclick="__close()">关上</button>');
  }

  /* ---------- 打赏 ---------- */
  var RW_PICK = 0.9;
  var RW_ALI = 'https://qr.alipay.com/fkx134659s7sii5uqego5d9';
  var IN_WX = /MicroMessenger/i.test(navigator.userAgent);
  var RW_GAP = 30 * 60 * 1000;
  var RW_DAY = 'DANG_RW_DAY', RW_LAST = 'DANG_RW_LAST';

  function payShow() {
    var m = $('#payMask');
    var amts = [0.9, 4.9, 9.9, 19.9];
    m.innerHTML = '<div class="payCard">'
      + '<button class="x" id="payX">×</button>'
      + '<h3>请 作 者 喝 碗 茶</h3>'
      + '<div class="payWords">制作不易，算力成本实在不低——每一张 AI 卡面、每一次师承考证，都是真金白银一点点烧出来的。<br>'
      + '感谢您的打赏，您的每一次打赏，都为相声谱系图的完善做出了巨大贡献。<br>'
      + '集卡永不收费 · 打赏全凭心意<br>'
      + '祝您生活笑口常开，舞台上张口山崩地，调瓢大咔嚓！<br>'
      + '<b style="color:#a8763a">给您磕头了 🍵</b></div>'
      + '<div class="payAmts" id="payAmts">'
      + amts.map(function (a) {
        return '<button class="payAmt' + (a === RW_PICK ? ' on' : '') + '" data-amt="' + a + '">¥' + a + '</button>';
      }).join('')
      + '<button class="payAmt" data-amt="0">自定义</button></div>'
      + '<div class="payHint" id="payHint"></div>'
      + '<div class="payGrid">'
      + '<div class="payBox" data-pay="wx"><img src="rw_wx.png" alt="微信收款码"><b>微信</b></div>'
      + '<div class="payBox" data-pay="ali"><img src="rw_ali.png" alt="支付宝收款码"><b>支付宝</b></div>'
      + '</div>'
      + '<div class="payNote">集卡永不收费 · 打赏全凭心意</div>'
      + '</div>';
    m.classList.add('on');

    function hint() {
      $('#payHint').innerHTML = RW_PICK > 0
        ? ('已选 <b>¥' + RW_PICK + '</b> · 点下面的码完成')
        : '自定义金额 · 付款页自己填';
    }
    hint();
    m.querySelectorAll('#payAmts .payAmt').forEach(function (b) {
      b.addEventListener('click', function () {
        RW_PICK = parseFloat(b.dataset.amt);
        m.querySelectorAll('#payAmts .payAmt').forEach(function (x) { x.classList.toggle('on', x === b); });
        hint();
      });
    });
    m.querySelectorAll('[data-pay]').forEach(function (b) {
      b.addEventListener('click', function () { payZoom(b.dataset.pay); });
    });
    $('#payX').addEventListener('click', payClose);
    m.addEventListener('click', function (e) { if (e.target.id === 'payMask') payClose(); });
  }
  function payClose() { var m = $('#payMask'); m.classList.remove('on'); m.innerHTML = ''; }

  function payZoom(kind) {
    var img = document.createElement('img');
    img.src = kind === 'wx' ? 'rw_wx.png' : 'rw_ali.png';
    img.alt = '收款码';
    var box = $('#pzImg'); box.innerHTML = ''; box.appendChild(img);

    var raw = $('#pzRaw');
    var z = $('#payZoom');
    z.classList.remove('raw');
    raw.style.display = '';
    raw.textContent = '长按不了？点这里放大原图再长按';
    raw.onclick = function (e) {
      if (e && e.preventDefault) e.preventDefault();
      z.classList.toggle('raw');
      raw.textContent = z.classList.contains('raw') ? '缩 回 去' : '长按不了？点这里放大原图再长按';
    };

    var steps = $('#pzSteps'), act = $('#pzAct');
    act.classList.remove('on'); act.onclick = null;

    if (kind === 'wx') {
      $('#pzTitle').textContent = RW_PICK > 0 ? ('微信收款 · ¥' + RW_PICK) : '微信收款 · 金额自填';
      steps.style.display = '';
      steps.innerHTML =
        '<div class="st"><span class="n">1</span><span><b>长按</b>上面的码 → 选「保存图片」</span></div>'
        + '<div class="st"><span class="n">2</span><span>回微信首页，点右上角 <b>「+」→「扫一扫」</b></span></div>'
        + '<div class="st"><span class="n">3</span><span>点扫一扫 <b>右下角「相册」</b> → 选刚存的那张 → 付款</span></div>';
      act.style.display = 'none';
      $('#pzTip').textContent = '微信不让长按直接识别个人收款码，只能走「扫一扫 → 相册」这条路。';
    } else {
      $('#pzTitle').textContent = RW_PICK > 0 ? ('支付宝收款 · ¥' + RW_PICK) : '支付宝收款';
      steps.style.display = 'none';
      if (IN_WX) {
        act.style.display = 'none';
        $('#pzTip').innerHTML = '微信里打不开支付宝：<br>点右上角 ··· 选「在浏览器打开」再来。';
      } else {
        act.style.display = '';
        act.textContent = RW_PICK > 0 ? ('去支付宝付 ¥' + RW_PICK) : '打开支付宝';
        act.classList.add('on');
        act.onclick = function () {
          toast('正在打开支付宝 · 金额请在页面填 ¥' + RW_PICK);
          setTimeout(function () { location.href = RW_ALI; }, 300);
        };
        $('#pzTip').textContent = '金额在支付宝页面自己填，这里选多少只是个提醒。';
      }
    }
    $('#payZoom').classList.add('on');
  }

  /* 三分钟一弹：跟旧站一样，进站满 3 分钟问一次；当天不想看就不再弹 */
  function payMaybe() {
    try {
      if (localStorage.getItem(RW_DAY) === today()) return;
      if (Date.now() - (+localStorage.getItem(RW_LAST) || 0) < RW_GAP) return;
      if ($('#openMask') && $('#openMask').classList.contains('on')) return;
      localStorage.setItem(RW_LAST, String(Date.now()));
      var m = $('#payMask');
      m.innerHTML = '<div class="payCard" style="max-width:340px;text-align:center">'
        + '<button class="x" id="ppX">×</button>'
        + '<h3 style="letter-spacing:2px">🍵 请 作 者 喝 碗 茶</h3>'
        + '<div class="payWords" style="text-align:center;background:transparent;border:0;font-size:13px;line-height:2">'
        + '<b>制作不易，算力成本实在不低。</b><br>感谢您的打赏，<br>每一次打赏都为相声谱系图的完善<br>增添了实实在在的一笔。<br>给您磕头了 🍵</div>'
        + '<button class="btn" id="ppGo">去打赏</button>'
        + '<button class="btn ghost" id="ppToday" style="margin-top:8px">今天别再弹了</button></div>';
      m.classList.add('on');
      $('#ppX').addEventListener('click', payClose);
      $('#ppGo').addEventListener('click', function () { payClose(); payShow(); });
      $('#ppToday').addEventListener('click', function () {
        try { localStorage.setItem(RW_DAY, today()); } catch (e) { }
        payClose();
      });
    } catch (e) { }
  }
  setTimeout(payMaybe, 3 * 60 * 1000);

  /* ---------- 公告 ---------- */
  var ANN_KEY = 'ann-v39';
  function showAnn(manual) {
    var m = $('#mask');
    m.innerHTML = '<div class="dlg ann">'
      + '<button class="x" onclick="__close()">×</button>'
      + '<h3>园 子 穴 头 模 拟 器</h3>'
      + '<div class="sub">2026-12-16 · v39</div>'
      + '<div class="annBody">'
      + '<p><b>一、「急了」就是「夯了」。</b>演员情绪里把「急了」并进了「夯了」——夯了的台词多了一倍，'
      + '两副脸也并成一张。另补回两条：铁了心还没走叫<b>「想走」</b>，收拾东西走了的叫<b>「一走了之」</b>，'
      + '班子、详情、水牌上都看得见，点开照样有台词。</p>'
      + '<p><b>二、酥粘是粘子要散。</b>行话本义摆正了：沾上<b>酥粘</b>，接下来几夜实收少 8%、招牌只涨九成；'
      + '撞上<b>圆粘子</b>把场子兜住，酥粘也就解了。原来错挂在好事上的酥粘，挪回了它该在的地方。</p>'
      + '<p><b>三、马三立·张庆森：全服限量 20 张，天价。</b>抽到整卡才搭得上台——没整卡，这二位搭不上；'
      + '抽到了台上效果格外响。两位身价抬到常人的<b>两百倍</b>（六十万保底），想从别家撬走更得掏一笔天价；'
      + '而且<b>得等有人抽到整卡之后</b>，这二位才会在人市里刷得出来。'
      + '云端只多一张极小的表（最多 20 行），不轮询、不传存档，几乎不占资源。</p>'
      + '<p><b>四、身价折线图。</b>点开任何一位演员，五维下面挂着他的身价折线：近十四夜每夜记一笔，'
      + '涨红跌绿；人市行尾也有小折线。身价随名气走，捧得越高线越陡。</p>'
      + '<p><b>五、照旧。</b>两百多条插曲、街坊走动、押底、返场、骑一道、开分店、卖地——都在。'
      + '云端旧表没动，不用重新上传存档。</p>'
      + '<p style="color:#8a7a5e"><b>说明：</b>园子里点右上角「?」有全部细则。'
      + '插曲和街坊的细账，自己玩着看，不在这里写死。</p>'
      + '</div>'
      + '<button class="btn" onclick="__close()">知道了</button>'
      + '</div>';

    m.classList.add('on');
    if (!manual) { S.ann = ANN_KEY; save(); }
  }

  /* ---------- 图鉴 ---------- */
  function openCodex() {
    ensureDom();
    var el = $('#codex'); if (!el) return;
    guideDrop();
    var m = $('#mask');
    if (m && m.classList.contains('on')) closeSheet();
    el.classList.add('on');
    renderCodex();
  }
  function closeCodex() {
    var el = $('#codex'); if (el) el.classList.remove('on');
    if (view.tab === 'more') renderMore();
  }

  function renderCodex() {
    var q = (view.q || '').trim();
    var groups = [['pair', '搭档'], ['actor', '人物'], ['work', '作品']];
    var body = $('#codexBody');
    var totalGot = 0;
    CARDS.forEach(function (c) { if (S.fulls[c.i] || halfSideOf(c.i)) totalGot++; });
    var pGot = PAIRS.filter(function (c) { return hasFull(c.i); }).length;
    $('#codexStat').innerHTML = '已收集 <b>' + totalGot + '</b> / ' + CARDS.length
      + '　搭档整卡 <b>' + pGot + '</b> / ' + PAIRS.length;

    var h = '';const pages=[];let count=0;
    if (q) {
      var allHit = 0;
      groups.forEach(function (g) {
        allHit += GROUPS[g[0]].filter(function (c) {
          return (c.a.n + (c.b ? c.b.n : '') + (c.a.g || '') + (c.d || '') + c.i)
            .toLowerCase().indexOf(q.toLowerCase()) >= 0;
        }).length;
      });
      h += '<div class="grpTitle">搜「' + esc(q) + '」· 共 ' + allHit + ' 张</div>';
    }
    groups.forEach(function (g) {
      var arr = GROUPS[g[0]].filter(function (c) {
        if (!q) return true;
        var s = (c.a.n + (c.b ? c.b.n : '') + (c.a.g || '') + (c.d || '') + c.i).toLowerCase();
        return s.indexOf(q.toLowerCase()) >= 0;
      });
      if (!arr.length) return;
      var got = arr.filter(function (c) { return S.fulls[c.i] || halfSideOf(c.i); }).length;
      h += '<div class="grpTitle">' + g[1] + ' · ' + got + '/' + arr.length + '</div><div class="grid">';
      arr.forEach(function (c) {
        if(count && !(count%48)){pages.push(h+'</div>');h='<div class="grid">'}count++;var st = pairState(c.i);
        var hs = (st === 'half') ? halfSideOf(c.i) : null;
        /* 半卡在图鉴里也该露「那一半」的脸：右半就取捧哏的照片 */
        var who = (hs === 'b' && c.b) ? c.b : c.a;
        var key = photoKeyOf(who);
        if (c.g === 'pair' && !key && c.u && PHOTOS[c.u]) key = c.u;
        var owned = (c.g === 'pair') ? (st === 'full') : hasFull(c.i);
        var cls = owned ? 'cell got set-' + c.t
          : (st === 'half' ? 'cell half half-' + hs + ' set-' + c.t : 'cell locked');
        var thumb = PHOTOS[key] ? '<img loading="lazy" decoding="async" src="' + PHOTOS[key] + '" alt="">'
          : (owned || st === 'half') ? '<div class="tplate"><span class="seal">' + esc(who.n.slice(0, 1)) + '</span></div>' : '';
        h += '<div class="' + cls + '" data-cid="' + c.i + '">'
          + '<div class="thumb">' + thumb + '</div>'
          + '<div class="rt set-' + c.t + '">' + c.t + '</div>'
          + (st === 'half' ? '<div class="halfBadge">' + sideLabel(c, hs) + '</div>' : '')
          + '<div class="nm">' + esc(owned || st === 'half'
            ? (c.g === 'pair' ? c.a.n + '·' + c.b.n : c.a.n)
            : c.i.replace(/^[a-z]/, '').toUpperCase()) + '</div></div>';
      });
      h += '</div>';
    });
    if(body.pagesObserver)body.pagesObserver.disconnect();
    body.replaceChildren();
    body.scrollTop=0;
    pages.push(h || '<div class="empty">没找到</div>');
    const more=document.createElement('button');
    more.className='nextCards';
    more.textContent='查看更多';
    body.appendChild(more);
    function next(){
      if(!pages.length||!more.isConnected)return;
      more.insertAdjacentHTML('beforebegin',pages.shift());
      if(!pages.length){
        more.remove();
        if(body.pagesObserver)body.pagesObserver.disconnect()
      }
    }
    more.onclick=next;
    next();
    if(pages.length && 'IntersectionObserver' in window){
      const watcher=new IntersectionObserver(entries=>{
        if(entries.some(e=>e.isIntersecting))next()
      },{root:body,rootMargin:'250px 0px'});
      watcher.observe(more);
      body.pagesObserver=watcher;
    }

    body.onclick=function(e){const el=e.target.closest('[data-cid]');if(el)cardDetail(el.dataset.cid,null)};
  }

  var TIER_NOTE = {
    UR: '泰斗一级', SSR: '台柱一级', SR: '名角一级', R: '熟脸一级', N: '科班一级'
  };
  function tierName(t) { return TIER_NOTE[t] || ''; }

  /* 卡详情：抽到的卡、图鉴里的卡，都从这里点进去 */
  /* 五维与同门搭档：数据来自 park-data.js（由 cards.js 按行当与成就生成） */
  var DIMK = ['活', '量', '底', '稳', '火'];
  function dimsHTML(c) {
    var P = window.PARK_DATA;
    if (!P) return '';
    var names = c.g === 'pair' ? [c.a.n, c.b.n] : [c.a.n];
    var h = '<div class="detDv">';
    names.forEach(function (n) {
      var d = P[n];
      if (!d) return;
      h += '<div class="dvRow"><b>' + esc(n) + '</b>';
      for (var i = 0; i < 5; i++) h += '<span>' + DIMK[i] + '<b>' + d.v[i] + '</b></span>';
      h += '</div>';
    });
    var me = names[0], others = [];
    PAIRS.forEach(function (pc) {
      if (pc.a.n === me && names.indexOf(pc.b.n) < 0) others.push({ n: pc.b.n, cid: pc.i });
      else if (pc.b.n === me && names.indexOf(pc.a.n) < 0) others.push({ n: pc.a.n, cid: pc.i });
    });
    if (others.length) {
      h += '<div class="dvLink">他还搭过：' + others.map(function (o) {
        return '<a data-pair="' + o.cid + '">' + esc(o.n) + '</a>';
      }).join('') + '<i>一个人能跟搭过的任何一位重配</i></div>';
    }
    /* 同门：不要求搭过，同一个班社 / 家族 / 院团就算 */
    var G = ensureGuild(), seenG = {};
    names.forEach(function (nm) {
      var gk = P[nm] && P[nm].k;
      if (!gk || !G[gk] || !G[gk].length || seenG[gk]) return;
      seenG[gk] = 1;
      var mates = G[gk].filter(function (x) { return names.indexOf(x) < 0; });
      if (!mates.length) return;
      var show = mates.slice(0, 8);
      /* 一张卡上两人门派不同、或只有一人有门派时，标清楚是谁的同门，
         否则「同门「德云社」」摆在刘颖·于谦下面，会让人以为刘颖也是德云社的 */
      var same = names.filter(function (x) { return P[x] && P[x].k === gk; });
      var who = same.length < names.length ? esc(same[0]) + ' 的' : '';
      h += '<div class="dvLink gm"><em>' + who + '同门</em>「' + esc(gk) + '」：'
        + show.map(function (x) {
          return P_FIRST[x] ? '<a data-pair="' + P_FIRST[x] + '">' + esc(x) + '</a>' : esc(x);
        }).join('')
        + (mates.length > show.length ? '<i>另 ' + (mates.length - show.length) + ' 位</i>' : '') + '</div>';
    });
    return h + '</div>';
  }

  function cardDetail(cid, side) {
    var c = BYID[cid]; if (!c) return;
    var st = pairState(cid);
    var useSide = side || (st === 'half' ? halfSideOf(cid) : null);
    var html = '<div class="det">'
      + '<div class="detTier set-' + c.t + '"><b>' + c.t + '</b><span>' + esc(tierName(c.t)) + '</span></div>'
      + '<h3>' + esc(cardLabel(c)) + '</h3>';
    if (c.g === 'pair') {
      html += '<div class="sub">' + (c.legend ? '限量 20 · '
        : (st === 'full' ? '整卡在手 · ' : (useSide ? '半边 · ' + sideLabel(c, useSide) + ' · ' : '还没到手 · ')))
        + esc(c.a.m || '') + '</div>'
        + '<div class="stage">' + (useSide ? halfWrap(c, useSide) : fullWrap(c)) + '</div>'
        + '<div class="detPeople">'
        + '<div class="dp"><i>逗</i><b>' + esc(c.a.n) + '</b><span>' + esc(c.a.g || '') + '</span></div>'
        + '<div class="dp"><i>捧</i><b>' + esc(c.b.n) + '</b><span>' + esc(c.b.g || '') + '</span></div>'
        + '</div>'
        + dimsHTML(c);
      /* 卡面里已经有简介和免责声明，就不在卡下再重复一遍；半边卡卡面只剩名字，才补大字 */
      if (c.d && useSide) html += '<p class="detDesc">' + esc(c.d) + '</p>';
      if (st === 'none' && !isSpecial(c)) {
        html += '<p style="font-size:11.5px;color:#9fb0be">这一对你自己只能开到一边，另一半得找人换。</p>'
          + '<button class="btn" data-buy="' + cid + '">开包 · ' + PACK_COST + ' 杵</button>';
      }
    } else {
      html += '<div class="sub">' + (c.g === 'work' ? '段子' : '人物') + ' · ' + esc(c.a.m || '') + '</div>'
        + '<div class="stage">' + fullWrap(c) + '</div>'
        + (c.g === 'actor' ? dimsHTML(c) : '');
      if (c.g === 'actor' && window.TALK) {
        html += '<div class="detTalk" id="detTalk">' + esc(window.TALK.line(c.a.n, 'card').text) + '</div>'
          + '<button class="btn ghost" data-say="' + esc(c.a.n) + '" style="margin-top:8px">再 说 一 句</button>';
      }
    }
    html += '<div class="detWm">' + WM + '</div>'
      + '<button class="btn ghost" onclick="__close()">关上</button></div>';
    sheet(html);
    var b = document.querySelector('#mask [data-buy]');
    if (b) b.addEventListener('click', function () { closeSheet(); openFlow(cid); });
  }

  function showCard(cid) { cardDetail(cid, null); }

  /* 卡牌详情里也能跟他搭话：点一下，他换一句 */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-say]') : null;
    if (!b) return;
    e.preventDefault();
    var box = document.getElementById('detTalk');
    if (box && window.TALK) {
      box.textContent = window.TALK.line(b.getAttribute('data-say'), 'card').text;
      box.classList.remove('pop');
      void box.offsetWidth;
      box.classList.add('pop');
    }
  });

  /* 同门搭档：点一下看那一对 */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('[data-pair]') : null;
    if (!a) return;
    e.preventDefault();
    cardDetail(a.getAttribute('data-pair'), null);
  });

  /* ---------- 页签 ---------- */
  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.addEventListener('click', function () { view.tab = b.dataset.t; render(); });
  });

  bind('#pzClose', 'click', function () { $('#payZoom').classList.remove('on'); });

  /* 云状态 */
  function paintCloud() {
    var b = $('#cloudBtn'); if (!b) return;
    if (DANG_CLOUD.isOn()) { b.textContent = '云·通'; b.className = 'cnl on'; }
    else if (DANG_CLOUD.mode === 'probing') { b.textContent = '云…'; b.className = 'cnl'; }
    else { b.textContent = '云·断'; b.className = 'cnl off'; }
  }
  bind('#cloudBtn', 'click', function () {
    if (DANG_CLOUD.isOn()) { toast('云端已连上：换卡走大厅'); return; }
    toast('正在重连云…');
    DANG_CLOUD.ping(true).then(function (ok) {
      paintCloud();
      toast(ok ? '连上了' : '还是不通，过会儿再点一次');
      if (ok) kickCloud();
    });
  });

  /* v45：换设备/换链接后本机只剩个空档，云端却存着旧号完整的档——
     一联网先把云端那份接回本机。只在本机明显是空档（卡片极少）时才接，
     本机自己玩出来的进度不会被盖掉；设备号保持不动，不会在榜上多出第二个号 */
  function autoReclaim(then) {
    var once = false;
    function fin() { if (once) return; once = true; try { if (then) then(); } catch (e) { } }
    if (!DANG_CLOUD.loadCloud) return fin();
    DANG_CLOUD.loadCloud().then(function (r) {
      try {
        var row = r && r.ok && r.row;
        var d = row && row.data;
        /* v46：本机还没起过自定义昵称（仍挂着系统默认 游侠+设备码后四位）时，
           跟随云端记录的名字——换设备后默认名把旧名字顶掉的话，这里认回旧名 */
        if (row && row.nick && DANG_CLOUD.adoptUid) {
          var myNick = DANG_CLOUD.nick || '';
          var defNick = '游侠' + String(DANG_CLOUD.uid || '').slice(-4).toUpperCase();
          if (myNick === defNick && row.nick !== myNick) {
            DANG_CLOUD.adoptUid(row.uid || DANG_CLOUD.uid, row.nick, typeof row.rev === 'number' ? row.rev : undefined);
          }
        }
        if (d && d.fulls) {
          var cn = Object.keys(d.fulls).length, ln = Object.keys(S.fulls || {}).length;
          if (cn >= 200 && ln < 60) {
            if (DANG_CLOUD.adoptUid) DANG_CLOUD.adoptUid(row.uid || DANG_CLOUD.uid, row.nick, typeof row.rev === 'number' ? row.rev : undefined);
            if (applyCloudData(d, true)) toast('云存档接回来了 · ' + (row.nick || '') + ' 共 ' + cn + ' 张');
          }
        }
      } catch (e) { }
      fin();
    }).catch(fin);
  }

  /* 连上之后要做的几件事，启动和手动重连共用 */
  function kickCloud() {
    autoReclaim(function () {
      /* 上次改名如果只落到本机，这里补推一次，顺手把历史记录里的旧名也改掉 */
      if (DANG_CLOUD.nick && DANG_CLOUD.rename) DANG_CLOUD.rename(DANG_CLOUD.nick);
      loadPairs();
      syncCloud();
      syncDone();
      syncBlock();
      if (window.DANG_AUTOSYNC) { try { window.DANG_AUTOSYNC.start(); } catch (e) { } }
      if (window.DANG_ACCOUNT) { try { window.DANG_ACCOUNT.autoBind(); } catch (e) { } }
      DANG_CLOUD.legendGet().then(function (r) {
        if (r && r.ok) {
          LEGEND = {
            n: r.n || 0,
            left: (typeof r.left === 'number' ? r.left : Math.max(0, LEGEND_MAX - (r.n || 0))),
            holders: r.holders || []
          };
          if (view.tab === 'pack') renderPacks();
        }
      });
    });
  }

  /* ---------- v52：自动云同步 + 历史版本 + 账号绑定（换手机不丢档） ---------- */
  var AS = { t: 0, dirty: false, busy: false, lastOk: 0, lastErr: '', restReason: '', started: false, conflictToast: 0 };
  function hhmm(t) { var d = new Date(t); var p = function (n) { return (n < 10 ? '0' : '') + n; }; return p(d.getHours()) + ':' + p(d.getMinutes()); }
  function localScore() {
    var nf = Object.keys(S.fulls || {}).length, nh = Object.keys(S.halfs || {}).length;
    var p = S.park || {};
    return nf * 10 + nh * 3 + (+p.nights || 0) * 2 + Math.min((+p.total || 0) / 100000, 1000);
  }
  function cloudScore(d) {
    d = d || {};
    var nf = 0, nh = 0, k;
    if (d.fulls && typeof d.fulls === 'object') for (k in d.fulls) if (Object.prototype.hasOwnProperty.call(d.fulls, k)) nf++;
    if (d.halfs && typeof d.halfs === 'object') for (k in d.halfs) if (Object.prototype.hasOwnProperty.call(d.halfs, k)) nh++;
    var p = d.park || {};
    return nf * 10 + nh * 3 + (+p.nights || 0) * 2 + Math.min((+p.total || 0) / 100000, 1000);
  }
  function hasProgress() {
    return Object.keys(S.fulls || {}).length > 0 || Object.keys(S.halfs || {}).length > 0
      || !!(S.park && S.park.nights) || (S.cu || 0) > CU_START || !!S.sv;
  }
  function paintSyncLine() {
    var e = $('#syncLine'); if (!e) return;
    e.textContent = '云同步：' + (window.DANG_AUTOSYNC ? window.DANG_AUTOSYNC.status() : '');
  }
  function scheduleSync(delay) {
    if (!DANG_CLOUD.isOn()) return;
    if (AS.t) return;
    var d = typeof delay === 'number' ? delay : 3500;
    /* 连续玩的时候别每 3 秒都推几百 KB：两次自动备份至少隔 12 秒（切后台仍会立刻补推） */
    if (AS.lastOk) {
      var gap = 12000 - (Date.now() - AS.lastOk);
      if (gap > d) d = gap;
    }
    AS.t = setTimeout(function () { AS.t = 0; syncNow({}); }, d);
  }
  function syncNow(opt) {
    opt = opt || {};
    if (!DANG_CLOUD.isOn() || AS.busy) { AS.dirty = true; return Promise.resolve(null); }
    if (!opt.manual && !hasProgress() && !S.sv) return Promise.resolve(null);
    AS.busy = true; AS.dirty = false;
    var reason = AS.restReason || opt.reason || 'auto'; AS.restReason = '';
    paintSyncLine();
    return DANG_CLOUD.saveCloud(saveData(), { reason: reason, keepalive: !!opt.keepalive }).then(function (r) {
      AS.busy = false;
      if (r && r.ok) {
        AS.lastOk = Date.now(); AS.lastErr = '';
      } else if (r && r.code === 'conflict') {
        return DANG_CLOUD.loadCloud().then(function (lr) {
          if (lr && lr.code === 'none') {
            return DANG_CLOUD.saveCloud(saveData(), { reason: 'auto', noRev: true }).then(function (r2) {
              if (r2 && r2.ok) { AS.lastOk = Date.now(); AS.lastErr = ''; } else AS.lastErr = '稍后自动重试';
              paintSyncLine();
            });
          }
          if (!lr || !lr.ok || !lr.row) { AS.lastErr = '稍后自动重试'; paintSyncLine(); return; }
          var cs = cloudScore(lr.row.data || {});
          if (localScore() >= cs - 0.01) {
            /* 本机进度不落后：拿云端最新版本号再推一次 */
            return DANG_CLOUD.saveCloud(saveData(), { reason: 'auto' }).then(function (r2) {
              if (r2 && r2.ok) { AS.lastOk = Date.now(); AS.lastErr = ''; }
              else if (r2 && (r2.code === 'stale' || r2.code === 'stale_park')) AS.lastErr = '云端已有更高进度，未覆盖';
              else AS.lastErr = '稍后自动重试';
              paintSyncLine();
            });
          }
          AS.lastErr = '云端有更新的进度，去「存档备份 → 从云端取回」';
          if (Date.now() - AS.conflictToast > 60000) { AS.conflictToast = Date.now(); toast('云端有更新的存档，可在「更多 → 存档备份」接回来'); }
        }).then(function () { if (AS.dirty) scheduleSync(1500); });
      } else if (r && (r.code === 'stale' || r.code === 'stale_park')) {
        AS.lastErr = '云端已有更高进度，本次没有覆盖';
      } else if (r && r.code === 'off') {
        AS.lastErr = '云·断，连上后自动补传';
      } else {
        AS.lastErr = '稍后自动重试';
      }
      paintSyncLine();
      if (AS.dirty) scheduleSync(1200);
      return r;
    }).catch(function () {
      AS.busy = false; AS.lastErr = '稍后自动重试'; paintSyncLine();
      if (AS.dirty) scheduleSync(1500);
    });
  }
  function flushSync(keepalive) {
    if (!AS.dirty && !AS.t) return;
    if (AS.t) { clearTimeout(AS.t); AS.t = 0; }
    syncNow({ keepalive: !!keepalive });
  }
  function takeFromUrl() {
    var u; try { u = new URL(location.href); } catch (e) { return; }
    var code = u.searchParams.get('take'); if (!code) return;
    if (!DANG_CLOUD.isOn()) return;
    if (Object.keys(S.fulls || {}).length >= 30 || S.sv) {
      toast('本机已有存档；要换用转移码，去「更多 → 存档备份」填这张码');
      return;
    }
    DANG_CLOUD.loadCloudBy(code).then(function (r) {
      if (!r || !r.ok || !r.row) { toast('转移链接里的存档没找到'); return; }
      DANG_CLOUD.adoptUid(r.row.uid || code, r.row.nick, typeof r.row.rev === 'number' ? r.row.rev : undefined);
      AS.restReason = 'restore';
      if (applyCloudData(r.row.data || {}, true)) {
        try { var u2 = new URL(location.href); u2.searchParams.delete('take'); history.replaceState(null, '', u2.pathname + u2.search + u2.hash); } catch (e) { }
        toast('转移接上了 · ' + (r.row.nick || '') + '（本机旧档已留历史备份）');
      }
    });
  }
  function startAutoSync() {
    AS.started = true;
    paintSyncLine();
    setTimeout(takeFromUrl, 500);
    if (DANG_CLOUD.isOn() && hasProgress()) scheduleSync(2200);
  }
  window.DANG_AUTOSYNC = {
    mark: function () { AS.dirty = true; scheduleSync(); },
    start: startAutoSync,
    flush: flushSync,
    noteRestore: function () { AS.restReason = 'restore'; },
    status: function () {
      if (!DANG_CLOUD.isOn()) return '云·断（离线改动先存本机，连上自动补传）';
      if (AS.busy) return '正在自动备份…';
      if (AS.lastErr) return AS.lastErr;
      if (AS.lastOk) return '已自动备份 · ' + hhmm(AS.lastOk);
      return '自动备份已开启';
    }
  };
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { try { flushSync(false); } catch (e) { } }
  });
  window.addEventListener('pagehide', function () { try { flushSync(true); } catch (e) { } });

  /* ---------- v52：账号绑定（WorkBuddy / 微信登录） ---------- */
  var AC = { sdk: null, session: null, sdkErr: false };
  function authReason(e) {
    var m = (e && (e.message || e.code || e.error_description)) || '未知原因';
    if (/未打开|not enabled|disabled/i.test(m)) return '这个登录方式还没开通（' + m + '）';
    return m;
  }
  function getSdkCloud() {
    if (AC.sdk) return AC.sdk;
    var CFG = window.DANG_CLOUD_CFG || {};
    if (!window.WorkBuddyCloud || !window.WorkBuddyCloud.createWorkBuddyCloud) throw new Error('登录组件没加载出来');
    AC.sdk = window.WorkBuddyCloud.createWorkBuddyCloud({
      endpoint: CFG.endpoint, oauthRelayBaseUrl: CFG.oauthRelayBaseUrl, publishableKey: CFG.publishableKey
    });
    return AC.sdk;
  }
  function withSdk(cb) {
    if (AC.sdk || (window.WorkBuddyCloud && window.WorkBuddyCloud.createWorkBuddyCloud)) {
      try { cb(null, getSdkCloud()); } catch (e) { cb(e); }
      return;
    }
    if (AC.sdkErr) { cb(new Error('登录组件没加载出来，检查网络后刷新再试')); return; }
    var CFG = window.DANG_CLOUD_CFG || {};
    var sc = document.createElement('script');
    sc.src = CFG.sdkUrl || 'https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js';
    sc.onload = function () { try { cb(null, getSdkCloud()); } catch (e) { cb(e); } };
    sc.onerror = function () { AC.sdkErr = true; cb(new Error('登录组件没加载出来，检查网络后刷新再试')); };
    document.head.appendChild(sc);
  }
  function paintBindStat() {
    var e = $('#bindStat'); if (e) e.textContent = window.DANG_ACCOUNT.statusText();
  }
  function finishBind(sess) {
    var nm = (sess && sess.user && (sess.user.name || sess.user.nickname)) || '';
    try { localStorage.setItem('DANG_BOUND_V1', JSON.stringify({ at: Date.now(), name: nm })); } catch (e) { }
    AC.session = sess || null;
    toast('已绑定账号' + (nm ? ' · ' + nm : '') + '，换设备登录就能取回');
    paintBindStat();
  }
  function switchToBound(saveUid) {
    DANG_CLOUD.loadCloudBy(saveUid).then(function (r) {
      if (!r || !r.ok || !r.row) { toast('账号里的存档没找到'); return; }
      DANG_CLOUD.adoptUid(r.row.uid || saveUid, r.row.nick, typeof r.row.rev === 'number' ? r.row.rev : undefined);
      AS.restReason = 'restore';
      if (applyCloudData(r.row.data || {}, false)) toast('接上了 · ' + (r.row.nick || '账号存档'));
      paintBindStat();
    });
  }
  function doBind(sess) {
    if (!DANG_CLOUD.isOn()) { toast('云端没连上，稍后再试'); return; }
    withSdk(function (err, cloud) {
      if (err) { toast(err.message || '登录组件没加载出来'); return; }
      function rpcBind(force) {
        return cloud.database.rpc('xs_dp_bind_v1', {
          p_uid: DANG_CLOUD.uid, p_nick: DANG_CLOUD.nick || '', p_force: !!force
        }).then(function (r) {
          var d = r && r.data;
          if (r && r.error) { toast('绑定失败：' + authReason(r.error)); return null; }
          if (d && d.ok) { finishBind(sess); return d; }
          if (d && d.code === 'nologin') { toast('登录没生效，再点一次登录'); return null; }
          if (d && d.code === 'taken') { toast('这份存档已经绑在别的账号上'); return null; }
          if (d && d.code === 'bound') {
            if (window.confirm('这个账号已经绑着一份存档' + (d.nick ? '（' + d.nick + '）' : '') + '。\n\n点「确定」= 取回账号里那份存档\n点「取消」= 把本机当前存档绑到这个账号')) {
              switchToBound(d.uid);
            } else {
              return rpcBind(true);
            }
            return null;
          }
          if (d && d.code === 'nosave') {
            /* 本机这个新号还没建云档：先落一份再绑 */
            return DANG_CLOUD.saveCloud(saveData(), { reason: 'manual' }).then(function (r2) {
              if (!r2 || !r2.ok) { toast('绑定前先存一份失败：' + ((r2 && r2.code) || '稍后再试')); return null; }
              return rpcBind(force);
            });
          }
          toast('绑定没成功：' + ((d && d.code) || '稍后再试'));
          return null;
        }).catch(function (e) { toast('绑定失败：' + authReason(e)); return null; });
      }
      /* 先看这个账号有没有绑过存档：绑过 → 问要不要取回；没绑 → 绑本机 */
      cloud.database.rpc('xs_dp_bind_info_v1').then(function (ri) {
        var info = ri && ri.data;
        if (ri && ri.error) { toast('账号没查明：' + authReason(ri.error)); return; }
        if (info && info.ok && info.bound) {
          if (info.uid === DANG_CLOUD.uid) { finishBind(sess); return; }
          if (window.confirm('这个账号已经绑着一份存档' + (info.nick ? '（' + info.nick + '）' : '') + '。\n\n点「确定」= 取回账号里那份存档\n点「取消」= 把本机当前存档绑到这个账号')) {
            switchToBound(info.uid);
          } else {
            rpcBind(true);
          }
          return;
        }
        rpcBind(false);
      }).catch(function (e) { toast('账号没查明：' + authReason(e)); });
    });
  }
  window.DANG_ACCOUNT = {
    login: function (provider) {
      if (!DANG_CLOUD.isOn()) { toast('云端没连上，稍后再试'); return; }
      withSdk(function (err, cloud) {
        if (err) { toast(err.message || '登录组件没加载出来'); return; }
        cloud.auth.getSession().then(function (res) {
          var sess = res && res.data;
          if (sess && sess.user) { doBind(sess); return; }
          var back = new URL(location.href);
          back.pathname = '/';
          ['code', 'state', 'provider', 'rv', 'error', 'bind', 'take'].forEach(function (k) { back.searchParams.delete(k); });
          back.searchParams.set('bind', '1');
          cloud.auth.signInWithOAuth({ provider: provider, redirectTo: back.toString() }).then(function (r) {
            if (r && r.error) { toast('登录开不起来：' + authReason(r.error)); return; }
            if (!r || !r.data || !r.data.url) { toast('登录地址没拿到，再点一次'); return; }
            location.assign(r.data.url);
          });
        }).catch(function (e) { toast('登录组件没响应：' + authReason(e)); });
      });
    },
    autoBind: function () {
      var u; try { u = new URL(location.href); } catch (e) { return; }
      if (u.searchParams.get('bind') !== '1') return;
      withSdk(function (err, cloud) {
        if (err) return;
        cloud.auth.getSession().then(function (res) {
          var sess = res && res.data;
          if (!sess || !sess.user) return;
          try { var u2 = new URL(location.href); u2.searchParams.delete('bind'); history.replaceState(null, '', u2.pathname + u2.search + u2.hash); } catch (e) { }
          doBind(sess);
        }).catch(function () { });
      });
    },
    statusText: function () {
      try {
        var m = JSON.parse(localStorage.getItem('DANG_BOUND_V1') || 'null');
        if (m && m.at) return '已绑定账号' + (m.name ? ' · ' + m.name : '') + '（换设备用同一个账号登录就能取回）';
      } catch (e) { }
      return '未绑定。绑定后换设备登录同一账号，自动接回这份存档';
    }
  };

  /* ---------- 启动 ---------- */
  window.__qa = {
    full: fullWrap, half: halfWrap, byId: function (i) { return BYID[i]; },
    state: function () { return S; }, save: save, code: makeCode, parse: parseCode,
    open: openFlow, reroll: rerollHalf, big: bigCard,
    cost: function () { return PACK_COST; },
    legend: function () { return LEGEND; }, legendMax: LEGEND_MAX,
    win: legendWin, pay: payShow, pop: payMaybe,
    guide: startGuide, detail: cardDetail, apply: showApply,
    pairs: function () { return PAIRS.map(function (c) { return c.i; }); },
    halfs: function () { return Object.keys(S.halfs); },
    ach: openAch, claim: claimAch, claimAll: claimAllAch,
    achs: function () { return ACHS; }, achCur: achCur,
    blk: showBlock, block: blockUid, unblock: unblockUid, blocks: function () { return BLOCK; },
    offer: onOffer, board: loadBoard
  };

  /* 打赏面板给园子用：#payMask 的 z-index 比 .p2-mask 低，从园子里开要抬到最上层 */
  window.DANG_PAY = {
    show: function (over) {
      var m = $('#payMask');
      if (!m) return;
      if (over) m.classList.add('over'); else m.classList.remove('over');
      payShow();
    },
    close: payClose
  };

  /* ---------- 启动兜底 ----------
     index.html 里 #codex / #ach 这两个面板是静态 DOM，但玩家浏览器可能缓存着旧版
     HTML（旧版没有 #ach）。旧 HTML 配新 JS 时 $('#achClose') 是 null，直接在启动阶段
     抛错，把后面的 render / paintCloud / ping 全部带停——表现就是「成就打不开、
     云端一直显示不通」。所以缺什么就地补一个，绑定一律走 bind()。 */
  function ensureDom() {
    if (!$('#codex')) {
      var c = document.createElement('div');
      c.id = 'codex';
      c.innerHTML = '<div class="codexTop"><b>图鉴</b>'
        + '<input id="codexSearch" placeholder="搜名字 / 团体" style="flex:1;height:30px;'
        + 'border-radius:15px;border:1px solid #3d4a56;background:#0d141b;color:#dfe7ee;'
        + 'font:12px var(--kai);padding:0 12px;min-width:0">'
        + '<button id="codexClose">关上</button></div>'
        + '<div class="codexStat" id="codexStat"></div>'
        + '<div class="codexBody" id="codexBody"></div>';
      document.body.appendChild(c);
    }
    if (!$('#ach')) {
      var a = document.createElement('div');
      a.id = 'ach';
      a.innerHTML = '<div class="codexTop"><b>成就</b>'
        + '<button id="achClaimAll">一键领</button>'
        + '<button id="achClose">关上</button></div>'
        + '<div class="codexStat" id="achStat"></div>'
        + '<div class="codexBody" id="achBody"></div>';
      document.body.appendChild(a);
    }
  }
  function bind(sel, ev, fn, root) {
    var e = (root || document).querySelector(sel);
    if (e) e.addEventListener(ev, fn);
    return e;
  }

  ensureDom();
  bind('#achClose', 'click', closeAch);
  bind('#achClaimAll', 'click', claimAllAch);
  /* 点成就面板的空白处也能关，省得只认那一个小按钮 */
  bind('#ach', 'click', function (e) { if (e.target && e.target.id === 'ach') closeAch(); });
  bind('#codexClose', 'click', closeCodex);
  let searchWait;bind('#codexSearch','input',function(e){view.q=e.target.value;clearTimeout(searchWait);searchWait=setTimeout(renderCodex,120)});

  /* 启动每一步都单独兜住：任何一处 DOM/接口对不上，也不能把后面全带停 */
  function safe(fn) { try { fn(); } catch (e) { if (window.console) console.warn('[boot]', e && e.message); } }

  safe(render);
  /* load() 里可能刚补过 30 杵，立刻落盘，别让下一次刷新再补一遍 */
  safe(save);
  if (JUST_BF) setTimeout(function () { toast('已经在玩的，补 ' + JUST_BF + ' 杵，到手了'); }, 1000);
  paintCloud();
  if (DANG_CLOUD.ping) {
    /* 首次放通、以及断线后后台重试探通，都走同一个入口，免得重试成功了界面还挂着「断」 */
    DANG_CLOUD.onUp(function () { safe(paintCloud); safe(kickCloud); });
  /* 审查站那边通过后切回游戏页，不用刷新也把新过审的搭档拉回来 */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && DANG_CLOUD.isOn()) safe(loadPairs);
  });
    DANG_CLOUD.ping().then(function () { safe(paintCloud); })
      .catch(function () { safe(paintCloud); });
  }
  window.opShowNews=()=>showAnn(false);window.opGuide=()=>startGuide(true);window.opList=k=>k==="mAch"?openAch():openCodex();
  /* 第一次来：公告关掉之后再上指引，别两层压一起；公告一直不关就干脆不弹，
     免得上线当天两头夹击，人只看到一坨东西点不动 */
  (function guideAuto(n) {if(document.body.dataset.act)return;
    if (S.gd) return;
    GUIDE_T = setTimeout(function () {
      if (guideBusy()) {
        if (n > 0) { guideAuto(n - 1); return; }
        return;
      }
      startGuide();
    }, n === 4 ? 3000 : 1500);
  })(4);
})();
