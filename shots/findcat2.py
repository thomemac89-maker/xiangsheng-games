# -*- coding: utf-8 -*-
"""Wikidata P18/P373 发现 v2：合并请求 + 限速 + 续跑"""
import json, subprocess, urllib.parse, time, os

CANDIDATES = [
    "马三立","侯耀文","侯耀华","常宝华","常宝堃","常宝霆","常贵田","刘宝瑞","马志明",
    "苏文茂","师胜杰","唐杰忠","李金斗","牛群","张寿臣","常连安","郭全宝","白全福",
    "王凤山","罗荣寿","王长友","田立禾","魏文亮","杨少华","杨议","马敬伯","李伯祥",
    "高英培","刘文亨","王谦祥","李增瑞","赵炎","笑林","李国盛","戴志诚","李文华",
    "郝爱民","石富宽","范振钰","姜宝林","尹笑声","刘文步","于谦","孙越","岳云鹏",
    "孟鹤堂","周九良","张云雷","栾云平","陶阳","曹云金","何云伟","李菁","刘云天",
    "苗阜","王声","高晓攀","尤宪超","卢鑫","玉浩","金霏","陈曦","贾玲","白凯南",
    "李寅飞","叶蓬","董建春","李丁","王玥波","贾旭明","张康","阎鹤祥","张鹤伦",
    "秦霄贤","吴兆南","冯翊纲","宋少卿","郎祖筠","樊光耀","刘增锴","朱德刚","姬天语",
    "马季","侯宝林","姜昆","冯巩","郭德纲","郭麒麟","大山","陈佩斯","赵丽蓉",
]

OUT='wdcat.json'
found = json.load(open(OUT,encoding='utf-8')) if os.path.exists(OUT) else {}

def api(params, tries=3):
    url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode(params)
    for i in range(tries):
        r = subprocess.run(["curl","-sL","--max-time","25","-A","XiangshengCards/1.0 (contact: fan demo)",url],
                           capture_output=True)
        try:
            d = json.loads(r.stdout.decode("utf-8","replace"))
            if 'error' in d and 'ratelimit' in str(d.get('error',{})).lower():
                time.sleep(5); continue
            return d
        except Exception:
            time.sleep(2)
    return {}

for name in CANDIDATES:
    if name in found:
        continue
    s = api({"action":"wbsearchentities","search":name,"language":"zh","uselang":"zh",
             "type":"item","limit":"4","format":"json"})
    ids=[h["id"] for h in s.get("search",[])][:3]
    hit_ok=None
    if ids:
        d = api({"action":"wbgetentities","ids":"|".join(ids),
                 "props":"claims|labels|sitelinks","format":"json"})
        for eid in ids:
            e = d.get("entities",{}).get(eid,{})
            lblv = e.get("labels",{}).get("zh",{}).get("value","") or e.get("labels",{}).get("zh-cn",{}).get("value","")
            if lblv and lblv != name: continue
            is_p = any(c.get("mainsnak",{}).get("datavalue",{}).get("value",{}).get("id")=="Q5"
                       for c in e.get("claims",{}).get("P31",[]))
            if not is_p: continue
            p18 = e.get("claims",{}).get("P18",[])
            p373 = e.get("claims",{}).get("P373",[])
            img = p18[0]["mainsnak"]["datavalue"]["value"] if p18 else ""
            cat = p373[0]["mainsnak"]["datavalue"]["value"] if p373 else ""
            if img or cat:
                hit_ok={"id":eid,"img":img,"cat":cat}
                break
    if hit_ok:
        found[name]=hit_ok
        print("OK ",name,"|",hit_ok["img"][:45] or "-","|",hit_ok["cat"][:45] or "-",flush=True)
    else:
        print("MISS",name,flush=True)
    json.dump(found,open(OUT,"w",encoding="utf-8"),ensure_ascii=False,indent=1)
    time.sleep(0.8)

print("\n有素材:",len(found))
