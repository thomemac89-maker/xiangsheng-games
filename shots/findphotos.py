# -*- coding: utf-8 -*-
"""在 Wikidata 上按中文名搜索实体并读取 P18 图片文件名"""
import json, subprocess, urllib.parse, time

CANDIDATES = [
    # 已有14张之外的大师与名家
    "马三立","侯耀文","侯耀华","常宝华","常宝堃","常宝霆","常贵田","刘宝瑞","马志明",
    "苏文茂","师胜杰","唐杰忠","李金斗","陈涌泉","牛群","马三立","张寿臣","常连安",
    "郭全宝","白全福","王凤山","罗荣寿","王长友","田立禾","魏文亮","杨少华","杨议",
    "马敬伯","李伯祥","高英培","刘文亨","王谦祥","李增瑞","赵炎","笑林","李国盛",
    "戴志诚","李文华","郝爱民","石富宽","范振钰","姜宝林","尹笑声","刘文步",
    # 当代
    "岳云鹏","于谦","孙越","孟鹤堂","周九良","张云雷","栾云平","陶阳","曹云金","何云伟",
    "李菁","刘云天","苗阜","王声","高晓攀","尤宪超","卢鑫","玉浩","金霏","陈曦",
    "贾玲","白凯南","李寅飞","叶蓬","董建春","李丁","王玥波","贾旭明","张康",
    "郭阳","郭亮","阎鹤祥","张鹤伦","烧饼","朱云峰","王九龙","张九龄","秦霄贤",
    # 港台海外
    "吴兆南","冯翊纲","宋少卿","郎祖筠","樊光耀","刘增锴","朱德刚","姬天语",
    "大山","路志正",
]

def api(params):
    url = "https://www.wikidata.org/w/api.php?" + urllib.parse.urlencode(params)
    r = subprocess.run(["curl","-sL","--max-time","25","-A","XiangshengCards/1.0",url],
                       capture_output=True)
    try: return json.loads(r.stdout.decode("utf-8","replace"))
    except Exception: return {}

out, miss = {}, []
for name in CANDIDATES:
    if name in out: continue
    s = api({"action":"wbsearchentities","search":name,"language":"zh","uselang":"zh",
             "type":"item","limit":"5","format":"json"})
    ent, img = None, None
    for hit in s.get("search",[]):
        eid = hit["id"]
        d = api({"action":"wbgetentities","ids":eid,"props":"claims|labels|descriptions",
                 "languages":"zh","format":"json"})
        e = d.get("entities",{}).get(eid,{})
        lbl = (e.get("labels",{}).get("zh",{}) or e.get("labels",{}).get("zh-cn",{}) or {}).get("zh", e.get("labels",{}).get("zh",{}).get("value",""))
        lblv = e.get("labels",{}).get("zh",{}).get("value","") or e.get("labels",{}).get("zh-cn",{}).get("value","")
        desc = e.get("descriptions",{}).get("zh",{}).get("value","") or e.get("descriptions",{}).get("zh-cn",{}).get("value","")
        p18 = e.get("claims",{}).get("P18",[])
        # 人物判定：有P18且有实例 of (P31) Q5
        is_p = any(c.get("mainsnak",{}).get("datavalue",{}).get("value",{}).get("id")=="Q5"
                   for c in e.get("claims",{}).get("P31",[]))
        if p18 and is_p:
            f = p18[0]["mainsnak"]["datavalue"]["value"]
            ent, img = eid, f
            out.setdefault(name, {"id":eid,"label":lblv,"desc":desc,"img":f})
            break
    if name not in out: miss.append(name)
    time.sleep(0.25)
    print(("OK  " if name in out else "MISS"), name, out.get(name,{}).get("img",""))

json.dump({"found":out,"miss":miss}, open("wdmore.json","w",encoding="utf-8"), ensure_ascii=False, indent=1)
print("\n找到:", len(out), "未找到:", len(miss))
