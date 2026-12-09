# -*- coding: utf-8 -*-
"""补充葫芦相声社 + 各团体遗漏成员"""
import re, json, subprocess

src = open('data.js', encoding='utf-8').read()
m = re.search(r'(const ACTORS = \[)([\s\S]*?)(\n\];)', src)
body = m.group(2)
lines = [l.strip() for l in body.split('\n') if l.strip()]

def parse_line(line):
    ph=[]
    def repl(mo): ph.append(mo.group(0)); return '"__FP%d__"'%(len(ph)-1)
    tmp=re.sub(r'FP\("[^"]*"\)', repl, line).rstrip(',')
    try: arr=json.loads(tmp)
    except: return None
    for i,v in enumerate(ph): arr=[ph[i] if x=='__FP%d__'%i else x for x in arr]
    return arr
actors=[a for a in (parse_line(l) for l in lines) if a]
existing={a[0] for a in actors}

NEW = [
# 葫芦相声社（天津·乐呵兄弟）
("张斌","当代","SR","天津","葫芦相声社团长·乐呵兄弟","天津葫芦相声社创办人、团长，与张峰岩组成乐呵兄弟，现挂能力极强，被称天津第一混人。"),
("张峰岩","当代","SR","天津","葫芦相声社副团长·乐呵兄弟","葫芦相声社副团长，乐呵兄弟捧哏，曾在德云社学员班进修，团队智囊。"),
("刘岳","当代","R","天津","葫芦相声社·科班","中国北方曲艺学校科班出身，葫芦相声社技术担当，模仿能力极强。"),
("王朝正","当代","R","天津","葫芦相声社·津味搭档","葫芦相声社演员，擅长天津方言，与孟庆龙搭档。"),
("孟庆龙","当代","R","天津","葫芦相声社·津味搭档","葫芦相声社演员，善用天津话解构生活，与王朝正搭档。"),
("李浩然","当代","N","天津","葫芦相声社","葫芦相声社青年演员，科班出身。"),
("王淳熙","当代","N","天津","葫芦相声社","葫芦相声社主要演员。"),
("杨明曌","当代","N","天津","葫芦相声社","葫芦相声社主要演员。"),
("魏莹","当代","N","天津","葫芦相声社","葫芦相声社主要演员。"),
("夏璟华","当代","N","天津","葫芦相声社","葫芦相声社演员，参加第十四届天津相声节。"),
# 青曲社补
("吕纳超","当代","R","陕西","青曲社","陕西青曲社演员，苗阜搭档之一。"),
("张再驰","当代","R","陕西","青曲社","陕西青曲社演员。"),
("贺强","当代","N","陕西","青曲社","陕西青曲社演员。"),
("马乐","当代","N","陕西","青曲社","陕西青曲社演员。"),
# 相声新势力
("房鹤迪","当代","R","陕西","相声新势力","卢鑫玉浩领衔相声新势力成员。"),
("辛杰","当代","N","陕西","相声新势力","相声新势力成员。"),
("窦晨光","当代","N","陕西","相声新势力","相声新势力成员。"),
("常鹏旭","当代","N","陕西","相声新势力","相声新势力成员。"),
("董蛟","当代","N","陕西","相声新势力","相声新势力成员。"),
("申方园","当代","N","陕西","相声新势力","相声新势力成员。"),
# 红壶相声社
("郭阳","当代","R","北京","红壶相声社·双胞胎","贾旭明红壶相声社演员，与郭亮为双胞胎兄弟。"),
("郭亮","当代","R","北京","红壶相声社·双胞胎","贾旭明红壶相声社演员，与郭阳为双胞胎兄弟。"),
("王凯","当代","N","北京","红壶相声社","红壶相声社演员。"),
("李羽虤","当代","N","北京","红壶相声社","红壶相声社演员。"),
# 听云轩补
("刘连喜","当代","R","北京","听云轩","曹云金听云轩成员。"),
("郭鸿斌","当代","N","北京","听云轩","曹云金听云轩成员。"),
("程连升","当代","N","北京","听云轩","曹云金听云轩成员。"),
("李春熠","当代","N","北京","听云轩","曹云金听云轩成员。"),
# 嘻哈包袱铺补
("张伯鑫","当代","R","北京","嘻哈包袱铺","高晓攀嘻哈包袱铺演员。"),
("冯启南","当代","N","北京","嘻哈包袱铺","高晓攀嘻哈包袱铺演员。"),
# 众友社补
("刘孝春","当代","R","天津","众友社","天津众友相声艺术团演员。"),
("刘磊","当代","N","天津","众友社","天津众友相声艺术团演员。"),
("佟楠","当代","N","天津","众友社","天津众友相声艺术团演员。"),
("马勇","当代","N","天津","众友社","天津众友相声艺术团演员。"),
# 天津大金台/九河补
("刘国君","当代","N","天津","九河相声","见已有"),
("管新成","当代","N","天津","九河相声","见已有"),
]
added=0
for n,e,r,reg,tag,desc in NEW:
    if n in existing: continue
    if desc=='见已有': continue
    actors.append([n,e,r,reg,tag,desc]);existing.add(n);added+=1

def ser(a):
    return '['+','.join(v if (isinstance(v,str) and v.startswith('FP(')) else json.dumps(v,ensure_ascii=False) for v in a)+']'
newbody='\n'+',\n'.join(ser(a) for a in actors)
src=src[:m.start(2)]+newbody+src[m.end(2):]

# 补师承搭档
def addrows(name, rows):
    global src
    mm=re.search(r'(const '+name+r'=\s*\[)([\s\S]*?)(\n\];)',src)
    b=mm.group(2).rstrip()
    valid=[r for r in rows if r[0] in existing and r[1] in existing]
    add='\n'+',\n'.join(json.dumps(r,ensure_ascii=False) for r in valid)
    src=src[:mm.start(2)]+b+(',' if add.strip() else '')+add+src[mm.end(2):]
addrows('MASTERS',[("张斌","张峰岩","乐呵兄弟，葫芦相声社创始搭档。")])
addrows('PAIRS',[
 ("张斌","张峰岩","乐呵兄弟，葫芦相声社流量担当。"),
 ("朱明鑫","刘岳","葫芦相声社科班双煞。"),
 ("王朝正","孟庆龙","葫芦相声社津味搭档。"),
 ("郭阳","郭亮","红壶相声社双胞胎兄弟。"),
 ("卢鑫","房鹤迪","相声新势力成员组合。"),
])
open('data.js','w',encoding='utf-8').write(src)

chk=subprocess.run(['node','-e','''
const fs=require("fs"),vm=require("vm");
const d=vm.runInNewContext(fs.readFileSync("data.js","utf8")+";({ACTORS,MASTERS,PAIRS})",{});
const bad=d.ACTORS.filter(a=>!Array.isArray(a)||a.length<6||a.length>7);
const rb={};d.ACTORS.forEach(a=>rb[a[2]]=(rb[a[2]]||0)+1);
const names=d.ACTORS.map(a=>a[0]);
console.log("演员:",d.ACTORS.length,"异常:",bad.length,"重复:",names.filter((n,i)=>names.indexOf(n)!==i).join(",")||"无");
console.log("分级:",JSON.stringify(rb),"师承:",d.MASTERS.length,"搭档:",d.PAIRS.length);
'''],capture_output=True,text=True)
print('新增:',added)
print(chk.stdout,chk.stderr)
