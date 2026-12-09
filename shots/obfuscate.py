# -*- coding: utf-8 -*-
"""v9.42 构建产物混淆：把 HTML 里的内联 <script> 和 data.js 喂给 javascript-obfuscator。
   源码（shots/）永远保留明文，只加密发布目录里的产物。
   用法：from obfuscate import obf_html, obf_js
        html = obf_html(html)          # 处理内联 script 块
        data_js = obf_js(data_js)      # 处理独立 js 文本
   依赖：../tools_obf/node_modules/javascript-obfuscator（npm install --prefix ../tools_obf）
   混淆强度取中档：字符串数组 base64 + 旋转/打乱 + 十六进制变量名；
   不开 control-flow-flattening / self-defending（手机端性能与调试优先）。"""
import os, re, subprocess, tempfile, shutil

_OBF_PKG = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tools_obf', 'node_modules', 'javascript-obfuscator')

_RUNNER = r'''
const obf = require(%r);
const src = require('fs').readFileSync(process.argv[2], 'utf8');
const out = obf.obfuscate(src, {
  compact: true,
  comment: false,
  stringArray: true,
  stringArrayEncoding: ['base64'],
  stringArrayRotate: true,
  stringArrayShuffle: true,
  stringArrayThreshold: 0.8,
  identifierNamesGenerator: 'hexadecimal',
  renameGlobals: process.argv[6] === '1',
  selfDefending: true,
  splitStrings: true,
  splitStringsChunkLength: 140,
  transformObjectKeys: true,
  controlFlowFlattening: true,
  controlFlowFlatteningThreshold: 0.7,
  deadCodeInjection: false,
  unicodeEscapeSequence: false,
  disableConsoleOutput: false
}).getObfuscatedCode();
require('fs').writeFileSync(process.argv[3], out);
''' % os.path.abspath(_OBF_PKG)

_runner_path = None
def _runner():
    global _runner_path
    if _runner_path is None:
        _runner_path = os.path.join(tempfile.gettempdir(), '_obf_runner.cjs')
        open(_runner_path, 'w', encoding='utf-8').write(_RUNNER)
    return _runner_path

def obf_js(code, label='js', rename_globals=False):
    if not code or not code.strip():
        return code
    tmp_in = os.path.join(tempfile.gettempdir(), '_obf_in_%d.js' % os.getpid())
    tmp_out = os.path.join(tempfile.gettempdir(), '_obf_out_%d.js' % os.getpid())
    open(tmp_in, 'w', encoding='utf-8').write(code)
    r = subprocess.run(['node', _runner(), tmp_in, tmp_out,
                        '1' if rename_globals else '0'],
                       capture_output=True, text=True, timeout=300)
    if r.returncode != 0 or not os.path.exists(tmp_out):
        # v12.2：全量加密要求——混淆失败即中止发布，绝不退回明文（宁可不发，也不公开源码）
        raise RuntimeError('混淆失败，已中止发布（%s）：%s' % (label, r.stderr[:300]))
    out = open(tmp_out, encoding='utf-8').read()
    os.remove(tmp_in); os.remove(tmp_out)
    return out

def sys_warn(label, err):
    print('  ⚠ 混淆失败（%s），该块保留明文：%s' % (label, err))

_SCRIPT_RE = re.compile(r'<script>([\s\S]*?)</script>')

def obf_html(html, label='html'):
    """把 HTML 中所有裸 <script> 内联块混淆；<script src=...> 与带 type= 的不动。
    photos.js 内联块（const IMG= 开头，2MB+ 的 base64 大字符串）混淆纯浪费手机性能，跳过。"""
    n = [0]
    def repl(m):
        n[0] += 1
        code = m.group(1)
        # 跳过非 JS 的块（JSON-LD 等通常带 type=，已被正则排除）；超小块混淆无意义
        if len(code.strip()) < 400:
            return m.group(0)
        # photos.js 内联块：全是 base64 图片常量，混淆只会拖慢首屏
        if 'const IMG={' in code or code.lstrip().startswith('/* 内联真实照片'):
            return m.group(0)
        # wbc-sdk 内联块：第三方 SDK 本身已是压缩产物，不再二次混淆
        if 'var WorkBuddyCloud=' in code:
            return m.group(0)
        # v12.42 云端卡池离线基线（4MB+ 纯数据 + 缩略图 base64）：混淆极慢且毫无收益
        if code.lstrip().startswith('/* XS_BAKED_DATA'):
            return m.group(0)
        done = obf_js(code, '%s#%d' % (label, n[0]), rename_globals=True)
        return '<script>\n' + done + '\n</script>'
    return _SCRIPT_RE.sub(repl, html), n[0]
