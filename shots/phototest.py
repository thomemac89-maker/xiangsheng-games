import json,urllib.request,urllib.parse,concurrent.futures

UA={'User-Agent':'WorkBuddy/1.0 (photo feasibility test)'}
def api(params):
    url='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(params)
    try:
        req=urllib.request.Request(url,headers=UA)
        return json.load(urllib.request.urlopen(req,timeout=20))
    except Exception as e:
        return {'err':str(e)}

def search(query):
    d=api({'action':'query','list':'search','srsearch':query,'srnamespace':6,'srlimit':3,'format':'json'})
    if 'query' not in d: return (query,[],d.get('err',''))
    files=[x['title'] for x in d['query']['search']]
    return (query,files,'')

# 著名相声演员（commons多为英文文件名）
names=['Guo Degang','Yu Qian','Yue Yunpeng','Ma Sanli','Hou Baolin','Liu Baorui',
       'Ma Ji','Jiang Kun','Feng Gong','Niu Qun','Li Jindou','Chang Baohua','Yang Shaohua',
       'Su Wenmao','Hou Yaowen','Cao Yunjin','He Yunwei','Li Jing','Miao Fu','Guo Qilin',
       'Zhang Yunlei','Meng Hetang','Sun Yue','Gao Feng','Luan Yunping','Jia Ling',
       'Fang Qingping','Gao Xiaopan','Li Boxiang','Zhang Shouchen','Chang Lianan','Guo Qiru']
res=[]
with concurrent.futures.ThreadPoolExecutor(8) as ex:
    for r in ex.map(search,names):
        res.append(r)
for q,files,err in res:
    print(f"{q:16} -> {files if files else err}")
