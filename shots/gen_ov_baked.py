# -*- coding: utf-8 -*-
"""把云端 xs_ov_all_v2 的完整 override 烘焙成本地静态数据 shots/ov_baked.js。

背景：约 600 张审核通过的新卡 + 37 张内置卡的照片排版只在云端，
断网/弱网/登录态异常的用户 ALL 只有内置 1248 张且大量格子无图。
本脚本产出 BAKED_OVR 作为「离线基线」随包下发：
  - 结构行（add/del/actor/...）原样保留 —— 体积仅几百 KB
  - photos/cover 行的 album 大图压成 260px 宽 JPEG 缩略图 —— 18MB 降到几 MB
  - note / created_at 等玩家端用不到的字段剥离
联网成功后 loadOverrides() 会用云端原图整份覆盖，高清图不受影响。

用法：node _dump_ov.mjs 导出 _ov_raw.json → python gen_ov_baked.py
"""
import json, base64, io, os, sys
from PIL import Image, ImageOps

RAW = '_ov_raw.json'
OUT = 'ov_baked.js'
W = 260
Q = 58

if not os.path.exists(RAW):
    sys.exit('缺少 _ov_raw.json，请先运行 node _dump_ov.mjs')

rows = json.load(open(RAW, encoding='utf-8'))
n_img = 0
n_fail = 0
bytes_before = 0
bytes_after = 0


def thumb(uri, w=W, q=Q):
    global n_img, n_fail
    if not isinstance(uri, str) or not uri.startswith('data:image'):
        return None
    try:
        head, b64 = uri.split(',', 1)
        im = Image.open(io.BytesIO(base64.b64decode(b64)))
        im = ImageOps.exif_transpose(im)
        if im.mode in ('RGBA', 'LA', 'P'):
            rgba = im.convert('RGBA')
            bg = Image.new('RGB', im.size, (255, 255, 255))
            bg.paste(rgba, mask=rgba.split()[-1])
            im = bg
        else:
            im = im.convert('RGB')
        if im.width > w:
            im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, 'JPEG', quality=q, optimize=True)
        n_img += 1
        return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
    except Exception:
        n_fail += 1
        return None


out = []
for o in rows:
    if not isinstance(o, dict):
        continue
    bytes_before += len(json.dumps(o, ensure_ascii=False))
    r = {
        'id': o.get('id'),
        'kind': o.get('kind'),
        'okey': o.get('okey'),
        'enabled': o.get('enabled'),
    }
    row = o.get('row')
    if isinstance(row, dict):
        nr = {}
        for k, v in row.items():
            if k == 'album':
                arr = v if isinstance(v, list) else []
                nr['album'] = [x for x in (thumb(u) for u in arr) if x]
            elif k in ('img', 'photo', 'photos', 'data', 'imgs'):
                # 非 photos 行理论上已被 RPC 剥离；保险起见，任何大图字段都不进包
                continue
            elif isinstance(v, (str, int, float, bool)) or v is None or isinstance(v, (list, dict)):
                nr[k] = v
        # album 被压缩过，cover 序号 clamp 到有效范围
        if 'album' in nr and 'cover' in nr and isinstance(nr['cover'], int):
            nr['cover'] = max(0, min(nr['cover'], max(0, len(nr['album']) - 1)))
        r['row'] = nr
    else:
        r['row'] = None
    bytes_after += len(json.dumps(r, ensure_ascii=False))
    out.append(r)

# 玩家直发照片存在 xs_feedback，不在 override 表里：有 436 张卡「只有」直发照片，
# 断网时会完全没图。这里只烘这些 key 的首张封面（云端图集已有的不重复烘），
# 用更小的规格，联网后由 loadDirectPhotos() 换成云端原图。
DIRECT_RAW = '_ov_direct_raw.json'
baked_direct = {}
n_direct = 0
if os.path.exists(DIRECT_RAW):
    drows = json.load(open(DIRECT_RAW, encoding='utf-8'))
    photo_keys = set(o.get('okey') for o in rows
                     if o.get('kind') == 'photos' and (o.get('row') or {}).get('album'))
    first = {}
    for r in drows:
        t, img = r.get('t'), r.get('img')
        if t and img and t not in photo_keys and t not in first:
            first[t] = img
    for k, u in first.items():
        v = thumb(u, 200, 48)
        if v:
            baked_direct[k] = [v]
            n_direct += 1

js = ('/* XS_BAKED_DATA — 云端卡池离线基线，由 gen_ov_baked.py 生成；纯数据，勿手改。\n'
      '   联网成功后 loadOverrides() / loadDirectPhotos() 会用云端原图整份覆盖。 */\n'
      'const BAKED_OVR=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
      'const BAKED_DIRECT=' + json.dumps(baked_direct, ensure_ascii=False, separators=(',', ':')) + ';\n')
# 内联进 HTML 时，数据里若出现 </script> 会提前闭合 script 块；JS 字符串里 <\/script 等价
js = js.replace('</script', '<\\/script')
open(OUT, 'w', encoding='utf-8').write(js)
print('rows:', len(rows), '-> ', len(out))
print('thumbs:', n_img, 'failed:', n_fail, '| direct-only covers:', n_direct)
print('struct KB: %.1f -> %.1f' % (bytes_before / 1024, bytes_after / 1024))
print('ov_baked.js: %.2f MB' % (os.path.getsize(OUT) / 1024 / 1024))
