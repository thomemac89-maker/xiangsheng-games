# -*- coding: utf-8 -*-
"""v11.6 四类卡差异化评级：生成 RARE_OVR 覆盖表注入 index.html。
规则可解释，避免一刀切：
  搭档/师徒: 取成员演员卡评级最高值（强强联合）
  春晚: 取表演者最高评级
  事件/地区: 按历史地位 curated
  作品: 取代表表演者中最高评级（多人/无明显代表的传统名段按经典度）
"""
import re

S = open('data.js', encoding='utf-8').read()

def rows(name):
    m = re.search(r'const ' + name + r'\s*=\s*\[(.*?)\n\];', S, re.S)
    out = []
    if not m:
        return out
    for row in re.findall(r'\n\s*\[(.*?)\]\s*,?', m.group(1)):
        parts = [a or b for a, b in re.findall(r'"([^"]*)"|\'([^\']*)\'', row)]
        out.append(parts)
    return out

actor = {}
for d in rows('ACTORS'):
    if len(d) >= 3:
        actor[d[0]] = d[2]

RANK = {'N':0,'R':1,'SR':2,'SSR':3,'UR':4,'ZR':5,'SH':6,'X':1,'H':1,'ki':1}
def rankof(n):
    return RANK.get(actor.get(n, 'R'), 1)
def maxrank(names):
    rs = [rankof(n) for n in names]
    return max(rs) if rs else 1
def rname(r):
    return {0:'N',1:'R',2:'SR',3:'SSR',4:'UR',5:'ZR',6:'SH'}.get(r,'R')

def names_in(s):
    """从串里抽取所有已知演员名（长名优先，避免子串误匹配）"""
    found = []
    for n in sorted(actor.keys(), key=len, reverse=True):
        if n and n in s and len(n) >= 2:
            if not any(n in f for f in found):
                found.append(n)
    return found

ovr = {'duo':{}, 'master':{}, 'spring':{}, 'history':{}, 'region':{}, 'work':{}}

# 组合卡通用：取成员最高评级后降一档（避免 UR 泛滥），殿堂白名单保原档
def combo_rank(names, keep=None):
    r = maxrank(names)
    if keep and r >= 4:
        return r            # 白名单：殿堂级保 UR
    return max(1, r - 1)    # 其余降一档：UR→SSR, SSR→SR, SR→R

# 殿堂级搭档（公认黄金组合，保 UR）
DUO_KEEP = {'侯宝林·郭启儒','马三立·赵佩茹','郭德纲·于谦','牛群·冯巩'}
# 殿堂级师徒（开宗立派/改变相史的传承）
MASTER_KEEP = {'侯宝林·马季','朱阔泉·侯宝林','张寿臣·刘宝瑞','侯耀文·郭德纲',
               '马三立·马志明','焦德海·张寿臣','常宝堃·苏文茂'}

# 搭档：成员最高评级降一档，殿堂级保 UR
for d in rows('PAIRS'):
    if len(d) >= 2:
        key = d[0] + '·' + d[1]
        ovr['duo'][key] = rname(combo_rank([d[0], d[1]], key in DUO_KEEP))

# 师徒：师徒最高评级降一档，殿堂级保 UR
for d in rows('MASTERS'):
    if len(d) >= 2:
        key = d[0] + '·' + d[1]
        ovr['master'][key] = rname(combo_rank([d[0], d[1]], key in MASTER_KEEP))

# 春晚：表演者字段抽演员名取最高降一档；殿堂级春晚名段保 SSR/UR
SPRING_KEEP = {'宇宙牌香烟':'SSR','虎口脱险':'SSR','扰民了您':'SSR','拍卖':'SSR'}
for d in rows('SPRING'):
    if len(d) >= 2:
        nm = d[1]
        who = d[2] if len(d) > 2 else ''
        ns = names_in(who)
        r = max(1, (maxrank(ns) if ns else 2) - 1)
        if nm in SPRING_KEEP:
            r = max(r, RANK[SPRING_KEEP[nm]])
        ovr['spring'][nm] = rname(r)

# 事件：按历史地位 curated
EVENT_RARE = {
    '张三禄开创相声':'UR','朱绍文天桥献艺':'UR','相声八德扬名':'SSR',
    '启明茶社创办':'SSR','相声改进小组成立':'SSR','马三立《买猴》风波':'SSR',
    '中国广播说唱团成立':'SSR','马季开创新相声':'UR','春晚相声黄金年代开启':'SSR',
    '《宇宙牌香烟》爆红':'SSR','天津茶馆相声坚守':'SR','德云社前身创立':'SSR',
    '北京相声大会更名德云社':'SSR','郭德纲走红':'SSR','《相声五十年之现状》':'SR',
    '青曲社创立':'SR','嘻哈包袱铺创立':'SR','曹云金何云伟退出德云社':'SR',
    '云鹤九霄收徒体系':'SR','岳云鹏走红':'SSR','相声新势力崛起':'SR',
    '天津相声节持续举办':'R','相声回归小剧场':'R','大逗相声创立':'R','相声申遗与保护':'SR',
}
for d in rows('EVENTS'):
    if len(d) >= 2:
        ovr['history'][d[1]] = EVENT_RARE.get(d[1], 'R')

# 地区
REGION_RARE = {'北京':'SSR','天津':'SSR','东北':'SR','陕西':'SR','湖南':'SR',
               '上海':'SR','山东':'R','南京':'R','中国台湾':'SR'}
for d in rows('REGIONS'):
    if d:
        ovr['region'][d[0]] = REGION_RARE.get(d[0], 'R')

# 作品：代表表演者最高评级；纯"多人"的传统经典按知名度 curated
WORK_BOOST = {
    '报菜名':'SSR','八扇屏':'SSR','文章会':'SR','批三国':'SR','汾河湾':'SR',
    '卖布头':'SR','大保镖':'SR','绕口令':'SSR','十八愁绕口令':'SSR','地理图':'SR',
    '捉放曹':'SR','黄鹤楼':'SR','托妻献子':'SR','白事会':'SR','拴娃娃':'SR',
    '双簧':'SR','论捧逗':'SR','发现爱':'R',
}
for d in rows('WORKS'):
    if not d:
        continue
    nm = d[0]
    who = d[2] if len(d) > 2 else ''
    ns = names_in(who)
    r = max(1, (maxrank(ns) if ns else 1) - 1)   # 作品降一档
    if nm in WORK_BOOST:
        r = max(r, RANK[WORK_BOOST[nm]])
    ovr['work'][nm] = rname(r)

# 合并旧的 RARE_OVR 手工覆盖（用户历史勘误优先）
OLD = {'duo':{'钱城·隋意':'R','赵伟洲·杨少华':'SSR'}}
for t, mp in OLD.items():
    for k, v in mp.items():
        ovr[t][k] = v

# 生成 JS 字面量
def js_obj(d):
    items = []
    for k in sorted(d.keys()):
        items.append("'%s':'%s'" % (k.replace("'", "\\'"), d[k]))
    return '{' + ','.join(items) + '}'

js = 'const RARE_OVR=' + '{' + ','.join("%s:%s" % (t, js_obj(ovr[t])) for t in ['duo','work','spring','master','history','region']) + '};'

idx = open('index.html', encoding='utf-8').read()
pat = re.compile(r'const RARE_OVR=\{[^;]*\};')
new, n = pat.subn(lambda m: js, idx, count=1)
if n != 1:
    raise SystemExit('RARE_OVR 未找到或匹配多个: %d' % n)
open('index.html', 'w', encoding='utf-8').write(new)

print('注入完成。各类型评级覆盖条目数:')
for t in ovr:
    from collections import Counter
    print(' ', t, len(ovr[t]), dict(Counter(ovr[t].values())))
