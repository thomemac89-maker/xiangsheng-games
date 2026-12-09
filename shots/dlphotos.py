# -*- coding: utf-8 -*-
"""下载 data.js 里所有 FP() 图片，转 base64，生成 photos.js (const IMG=...)"""
import re, urllib.parse, base64, os, subprocess, json

src = open('data.js', encoding='utf-8').read()
files = sorted(set(re.findall(r'FP\("([^"]+)"\)', src)))
os.makedirs('imgs', exist_ok=True)
imgdict = {}
fail = []
try:
    from PIL import Image
    import io
    HAS_PIL = True
except Exception:
    HAS_PIL = False

for i, f in enumerate(files):
    url = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + urllib.parse.quote(f) + '?width=380'
    out = 'imgs/%d.img' % i
    r = subprocess.run(['curl','-sL','--max-time','35','-A','Mozilla/5.0 (XiangshengDemo/1.0)',url,'-o',out],
                       capture_output=True, text=True)
    ok = False
    if os.path.exists(out):
        data = open(out,'rb').read()
        # jpg ffd8 / png 89504e47 / webp RIFF
        if len(data) > 2000 and (data[:2]==b'\xff\xd8' or data[:4]==b'\x89PNG' or data[:4]==b'RIFF'):
            mime = 'image/jpeg' if data[:2]==b'\xff\xd8' else ('image/png' if data[:4]==b'\x89PNG' else 'image/webp')
            # PNG/webp 压成 JPEG 控制体积
            if HAS_PIL and mime != 'image/jpeg':
                try:
                    im = Image.open(io.BytesIO(data)).convert('RGB')
                    buf = io.BytesIO()
                    im.save(buf,'JPEG',quality=80,optimize=True)
                    data = buf.getvalue(); mime = 'image/jpeg'
                except Exception:
                    pass
            imgdict[f] = 'data:'+mime+';base64,'+base64.b64encode(data).decode()
            ok = True
    print(('OK  ' if ok else 'FAIL'), f, len(imgdict.get(f,'')))
    if not ok: fail.append(f)

with open('photos.js','w',encoding='utf-8') as fp:
    fp.write('/* 内联真实照片 base64（Wikimedia Commons 可公开引用素材） */\n')
    fp.write('const IMG=' + json.dumps(imgdict, ensure_ascii=False) + ';\n')
print('\n成功:', len(imgdict), '失败:', len(fail))
print('photos.js 大小:', os.path.getsize('photos.js'), '字节')
print('失败列表:', fail)
