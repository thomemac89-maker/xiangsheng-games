import json, base64
payload={"v":1,"t":"actor-7","n":"马三立","ty":"rare","cur":"SSR","to":"UR","msg":"马三立应该是UR泰斗","ct":"微信 test123"}
code='XSQW1:'+base64.b64encode(json.dumps(payload,ensure_ascii=False).encode('utf-8')).decode()
print(code)
open('test_code.txt','w',encoding='utf-8').write(code)
# 再造一条带说明的资料勘误
payload2={"v":1,"t":"actor-152","n":"曹云金","ty":"data","cur":"SSR","msg":"曹云金现为听云轩班主","ct":""}
code2='XSQW1:'+base64.b64encode(json.dumps(payload2,ensure_ascii=False).encode('utf-8')).decode()
with open('test_code.txt','a',encoding='utf-8') as f: f.write('\n'+code2)
print(code2)
