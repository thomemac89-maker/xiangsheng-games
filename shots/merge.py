# -*- coding: utf-8 -*-
"""把 data.js 内联进 index.html，生成单文件完全体"""
html = open('index.html', encoding='utf-8').read()
data = open('data.js', encoding='utf-8').read()
html = html.replace('<script src="data.js"></script>', '<script>\n' + data + '\n</script>')
open('xiangsheng-single.html', 'w', encoding='utf-8').write(html)
print('单文件生成:', len(html), '字节')
