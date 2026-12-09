# -*- coding: utf-8 -*-
"""合并 photos.js + data.js 进 index.html，生成单文件（图片 base64 内联）
   v9.42：单文件 JS 块混淆发布（app 主代码 + data.js；photos/SDK 跳过），
   并产出混淆后的多文件版本直接写进 ../deploy-xs-test/（测试服一键同步）。"""
from obfuscate import obf_html, obf_js
import shutil, os

html = open('index.html', encoding='utf-8').read()
# v12.15 玩家群二维码内联（换码只需换 shots/group_qr.png 重构建）
import base64 as _b64
_gqr = _b64.b64encode(open('group_qr.png', 'rb').read()).decode()
_gpop = _b64.b64encode(open('group_popular.png', 'rb').read()).decode()
assert '__GROUP_QR__' in html, 'GROUP_QR 占位符缺失'
assert '__GROUP_POP__' in html, 'GROUP_POP 占位符缺失'
html = html.replace('src="__GROUP_QR__"', 'src="data:image/png;base64,' + _gqr + '"')
html = html.replace('src="__GROUP_POP__"', 'src="data:image/png;base64,' + _gpop + '"')
sdk = open('wbc-sdk.js', encoding='utf-8').read()
photos = open('photos.js', encoding='utf-8').read()
data = open('data.js', encoding='utf-8').read()

html = html.replace('<script src="wbc-sdk.js"></script>', '<script>\n'+sdk+'\n</script>')
html = html.replace('<script src="photos.js"></script>', '<script>\n'+photos+'\n</script>')
html = html.replace('<script src="data.js"></script>', '<script>\n'+data+'\n</script>')

print('混淆单文件 JS …（约十几秒）')
html_obf, blocks = obf_html(html, 'single')
open('xiangsheng-single.html','w',encoding='utf-8').write(html_obf)
print('单文件生成:', len(html_obf), '字节（明文', len(html), '）· 混淆块数:', blocks)
print('剩余外部引用:', html_obf.count('src="photos.js"')+html_obf.count('src="data.js"')+html_obf.count('src="wbc-sdk.js"'))
print('内联图片数:', html_obf.count('data:image/'))

# ---- v9.42 测试服多文件一键同步（混淆版） ----
# v11.9 选B：测试站定位「界面预览站」，云端功能一律在正式站验证。
# 测试构建（多文件 + 测试单文件）注入预览横幅；正式构建不受影响。
PREVIEW_BANNER = ('<div style="margin:6px 18px 0;padding:7px 12px;border-radius:12px;'
                  'background:#f7ecd2;border:1px dashed #c9963c;color:#8a5a12;'
                  'font:11px/1.5 var(--kai);text-align:center">'
                  '🧪 界面预览站 · 云端功能不可用，申卡/勘误/存档请用正式站</div>')
BANNER_ANCHOR = '<div class="huiwen"></div>'
def with_banner(s):
    assert BANNER_ANCHOR in s, '预览横幅锚点丢失'
    return s.replace(BANNER_ANCHOR, BANNER_ANCHOR + '\n  ' + PREVIEW_BANNER)

os.makedirs('../deploy-xs-test', exist_ok=True)
idx_obf, _ = obf_html(with_banner(html.replace('<script>\n'+sdk+'\n</script>','<script src="wbc-sdk.js"></script>')
                          .replace('<script>\n'+photos+'\n</script>','<script src="photos.js"></script>')
                          .replace('<script>\n'+data+'\n</script>','<script src="data.js"></script>')), 'test-index')
lin_obf, _ = obf_html(open('lineage.html', encoding='utf-8').read(), 'test-lineage')
data_obf = obf_js(data, 'test-data')
open('../deploy-xs-test/index.html','w',encoding='utf-8').write(idx_obf)
open('../deploy-xs-test/lineage.html','w',encoding='utf-8').write(lin_obf)
open('../deploy-xs-test/data.js','w',encoding='utf-8').write(data_obf)
for f in ['photos.js','wbc-sdk.js','rw_ali.png','rw_wx.png']:
    shutil.copy(f, '../deploy-xs-test/' + f)
# 测试单文件：带预览横幅单独生成（shots/xiangsheng-single.html 仍是通用版，不覆盖）
single_test_obf, _ = obf_html(with_banner(html), 'test-single')
open('../deploy-xs-test/xiangsheng-single.html','w',encoding='utf-8').write(single_test_obf)
print('测试服多文件已同步（混淆版，含预览横幅）→ ../deploy-xs-test/')
# v11 外挂层：混淆重建会冲掉 holo3d，构建末尾重打（build_official 也会打正式服，这里幂等）
import subprocess, sys as _sys
print('重打 holo3d+frame 外挂层 …')
subprocess.run([_sys.executable, 'tools/xs-patch-holo3d-v11.py'], check=True)
