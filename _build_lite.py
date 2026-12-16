# -*- coding: utf-8 -*-
import os, base64, shutil, subprocess, sys
ROOT=os.path.dirname(os.path.abspath(__file__))
S=os.path.join(ROOT,'shots'); D=os.path.join(ROOT,'deploy-xs-lite')
NEW_KEY='wbpk_oVRd2786dqg4tHiaxSMj6e_NhN6RvzrVDfUlSaciqYT3ULAX5KGne5k'
OLD_KEY='wbpk_SyoIU1bJJNd8mDXQSrW1tE_4cu0UdmZCVkDHsv3hG7JpCcvzR6Xuyfz'
OLD_DOM='https://xiangsheng-cards.app.workbuddy.host'
NEW_DOM='https://xiaolin-cards.app.workbuddy.host'

def b64png(name):
    return 'data:image/png;base64,'+base64.b64encode(open(os.path.join(S,name),'rb').read()).decode()

html=open(os.path.join(S,'index.html'),encoding='utf-8').read()
html=html.replace('src="__GROUP_TWO__"','src="'+b64png('group_qr_two.png')+'"')
html=html.replace('src="__GROUP_POP__"','src="'+b64png('group_popular.png')+'"')
html=html.replace('src="__GROUP_AUD__"','src="'+b64png('group_qr_audience.png')+'"')
assert 'const XS_BETA_BUILD=true' in html
html=html.replace('const XS_BETA_BUILD=true','const XS_BETA_BUILD=false')
# 公告里若还有对战条目去掉
lines=[l for l in html.split('\n') if '⑤ <b>对战更好玩</b>' not in l]
html='\n'.join(lines)
# config
assert OLD_KEY in html and OLD_DOM in html
html=html.replace(OLD_KEY,NEW_KEY).replace(OLD_DOM,NEW_DOM)
# 改掉旧公告里的版本/联系? 保留原样
open(os.path.join(D,'index.html'),'w',encoding='utf-8',newline='\n').write(html)

lin=open(os.path.join(S,'lineage.html'),encoding='utf-8').read()
assert OLD_KEY in lin and OLD_DOM in lin
lin=lin.replace(OLD_KEY,NEW_KEY).replace(OLD_DOM,NEW_DOM)
open(os.path.join(D,'lineage.html'),'w',encoding='utf-8',newline='\n').write(lin)

os.makedirs(os.path.join(D,'font'),exist_ok=True)
shutil.copy(os.path.join(S,'font','mashanzheng.woff2'), os.path.join(D,'font','mashanzheng.woff2'))

for f in ['wbc-sdk.js','photos.js','lin_sync.js','ov_baked.js','baked_cards.js','data.js','apply-fields.js','review.js','rw_ali.png','rw_wx.png']:
    shutil.copy(os.path.join(S,f), os.path.join(D,f))

# 特效外挂层
for script in ['tools/xs-patch-holo3d-v11.py','tools/xs-patch-capybara-v1.py']:
    r=subprocess.run([sys.executable, script, os.path.join(D,'index.html'), os.path.join(D,'lineage.html')], cwd=S, capture_output=True)
    print(script, r.returncode, r.stdout.decode('utf-8','replace')[-200:], r.stderr.decode('utf-8','replace')[-200:])
print('index bytes', len(html))
