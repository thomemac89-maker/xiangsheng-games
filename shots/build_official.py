# -*- coding: utf-8 -*-
"""v9.40 正式服构建：从 shots/index.html 生成「去掉对战与体验服入口」的正式版，同步 ../deploy-xs/
   测试服（deploy-xs-test）始终用未替换开关的 shots 原版。
   注意：卡面特效自 v9.40 起全服开放（fxOpen()），不随 XS_BETA_BUILD 下线。"""
import shutil, os

html = open('index.html', encoding='utf-8').read()
# v12.50 三个群二维码内联（换码只需换对应 png 重构建）
import base64 as _b64
_gtwo = _b64.b64encode(open('group_qr_two.png', 'rb').read()).decode()
_gpop = _b64.b64encode(open('group_popular.png', 'rb').read()).decode()
_gaud = _b64.b64encode(open('group_qr_audience.png', 'rb').read()).decode()
assert '__GROUP_TWO__' in html, 'GROUP_TWO 占位符缺失'
assert '__GROUP_POP__' in html, 'GROUP_POP 占位符缺失'
assert '__GROUP_AUD__' in html, 'GROUP_AUD 占位符缺失'
html = html.replace('src="__GROUP_TWO__"', 'src="data:image/png;base64,' + _gtwo + '"')
html = html.replace('src="__GROUP_POP__"', 'src="data:image/png;base64,' + _gpop + '"')
html = html.replace('src="__GROUP_AUD__"', 'src="data:image/png;base64,' + _gaud + '"')

# v12.51 离线卡池结构种子：随 ov_baked.js 同步重生成，并内联进 HTML。
# 根因——8.1MB 的 ov_baked.js 在「云端连不上」的弱网里自己也加载不了，兜底不能只放外链。
# 生成物以 /* XS_BAKED_DATA 开头，obf_html 会跳过这块纯数据、不做混淆。
import subprocess as _sp, sys as _sys
try:
    _sp.run(['node', 'gen_baked_cards.mjs'], check=True,
            cwd=os.path.dirname(os.path.abspath(__file__)))
except Exception as _e:
    print('  ⚠ 种子重生成跳过（node 不可用），沿用已有 baked_cards.js:', _e)
_cards = open('baked_cards.js', encoding='utf-8').read()
assert 'const BAKED_CARDS=' in _cards, 'baked_cards.js 结构种子无效'
html = html.replace('<script src="baked_cards.js"></script>', '<script>\n' + _cards + '\n</script>')
assert '<script src="baked_cards.js"></script>' not in html, '结构种子未内联'

assert 'const XS_BETA_BUILD=true' in html, '构建开关缺失'

# 1) 关闭对战与体验服入口
html = html.replace('const XS_BETA_BUILD=true', 'const XS_BETA_BUILD=false')

# 1.5) v12.14d 审核台保留在正式站（#admin 为作者审查通道，玩家侧无任何可见入口）。
#      密钥已 base64 化（防混淆 stringArray 漏明文），DOM note 不含密钥明文。
for _k in ('jiachi2026', 'ADMIN_DEFAULT'):
    assert _k not in html, f'正式站明文残留: {_k}'
# v12.42 特权全卡码一律不落前端（判定在云端 xs_admin_redeem_v1），构建时硬校验
for _k in ('XSADMIN2026', 'JICHI2026ALL'):
    assert _k not in html, f'特权兑换码明文残留: {_k}'

# 2) 公告去掉对战、体验服两条，重排编号
lines = html.split('\n')
drop_keys = ('⑤ <b>对战更好玩</b>',)
dropped = 0
out = []
for ln in lines:
    if any(k in ln for k in drop_keys):
        dropped += 1
        continue
    out.append(ln)
html = '\n'.join(out)
assert dropped <= 1, f'公告条目删除数不对: {dropped}'  # v12.7 起公告为版本增量，对战条目可能已不存在
html = html.replace('② <b>图鉴师承投票看得清了</b>', '② <b>图鉴师承投票看得清了</b>')
html = html.replace('③ <b>卡面特效全服开放</b>', '③ <b>卡面特效全服开放</b>')
html = html.replace('⑤ <b>打赏入口回来了</b>', '④ <b>打赏入口回来了</b>')

# 3) 同步多文件到 deploy-xs（v9.42：JS 混淆发布，源码保留明文）
from obfuscate import obf_html, obf_js
import os as _os
os.makedirs('../deploy-xs', exist_ok=True)
html_src = html  # 单文件拼装要用「未混淆」的原 html，避免 app 块被二次混淆
# v12.22 根治 cloud=false：wbc-sdk.js 内联进多文件版 index.html。
# 根因——个别老用户微信把外链 wbc-sdk.js 缓存成错误响应(平台无sharecode时返回403 HTML)，
# window.WorkBuddyCloud 不存在 → cloud 建不起来 → 卡池停1245/申卡照片全挂。
# 内联后 SDK 随 HTML 一起走，不再单独发请求，缓存/鉴权问题彻底消除。
# 混淆器 obf_html 已内置「var WorkBuddyCloud= 开头跳过二次混淆」，SDK 保持原样可用。
_sdk_inline = open('wbc-sdk.js', encoding='utf-8').read()
html = html.replace('<script src="wbc-sdk.js"></script>', '<script>\n' + _sdk_inline + '\n</script>')
print('混淆正式服 JS …（约十几秒）')
html, blocks = obf_html(html, 'official-index')
lin_obf, _ = obf_html(open('lineage.html', encoding='utf-8').read(), 'official-lineage')
data_obf = obf_js(open('data.js', encoding='utf-8').read(), 'official-data')
open('../deploy-xs/index.html', 'w', encoding='utf-8').write(html)
open('../deploy-xs/lineage.html', 'w', encoding='utf-8').write(lin_obf)
open('../deploy-xs/data.js', 'w', encoding='utf-8').write(data_obf)
for f in ['photos.js', 'wbc-sdk.js', 'apply-fields.js', 'review.js', 'ov_baked.js', 'baked_cards.js', 'lin_sync.js', 'rw_ali.png', 'rw_wx.png']:
    shutil.copy(f, '../deploy-xs/' + f)
print('  混淆块数:', blocks)

# 4) 正式服单文件（同 merge2 逻辑，同样混淆）
sdk = open('wbc-sdk.js', encoding='utf-8').read()
photos = open('photos.js', encoding='utf-8').read()
data = open('data.js', encoding='utf-8').read()
single = html_src.replace('<script src="wbc-sdk.js"></script>', '<script>\n' + sdk + '\n</script>')
single = single.replace('<script src="photos.js"></script>', '<script>\n' + photos + '\n</script>')
single = single.replace('<script src="lin_sync.js"></script>', '<script>\n' + open('lin_sync.js', encoding='utf-8').read() + '\n</script>')
# v12.42 离线卡池基线也要进单文件版（obfuscate.py 按 XS_BAKED_DATA 标记跳过混淆）
single = single.replace('<script src="ov_baked.js"></script>', '<script>\n' + open('ov_baked.js', encoding='utf-8').read() + '\n</script>')
single = single.replace('<script src="data.js"></script>', '<script>\n' + data + '\n</script>')
single = single.replace('<script src="apply-fields.js"></script>', '<script>\n' + open('apply-fields.js', encoding='utf-8').read() + '\n</script>')
single = single.replace('<script src="review.js"></script>', '<script>\n' + open('review.js', encoding='utf-8').read() + '\n</script>')
single, sb = obf_html(single, 'official-single')
open('../deploy-xs/xiangsheng-single.html', 'w', encoding='utf-8').write(single)

# 5) v11 外挂层：holo3d 光栅卡 + 相框（混淆重建会冲掉，构建末尾必须重打）
import subprocess, sys as _sys
print('重打 holo3d+frame 外挂层 …')
subprocess.run([_sys.executable, 'tools/xs-patch-holo3d-v11.py'], check=True)
# v12.51 张天奇 · 卡皮巴拉探头专属特效（外挂层必须在混淆之后重打）
print('重打 卡皮巴拉探头 外挂层 …')
subprocess.run([_sys.executable, 'tools/xs-patch-capybara-v1.py'], check=True)

print('正式服构建完成')
print('  index.html:', len(html), '字节')
print('  single    :', len(single), '字节')
print('  对战残留  :', html.count('battleBtn'), '(隐藏开关应生效)')
print('  体验服开关:', 'XS_BETA_BUILD=false' in html)
