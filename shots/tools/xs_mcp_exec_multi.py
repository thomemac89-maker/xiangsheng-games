#!/usr/bin/env python3
"""通过 CODEBUDDY_MCP_CONFIG 直连 MCP，逐条执行一个 SQL 文件里的多条语句。
正确拆分 dollar-quote($fn$/$$)、单引号、注释内的分号。
用法: python xs_mcp_exec_multi.py <sql文件> [read|write]
"""
import os, sys, json, re, requests

cfg = json.loads(os.environ['CODEBUDDY_MCP_CONFIG'])['mcpServers']['connector-proxy']
URL = cfg['url']
BASE = dict(cfg['headers'])
BASE.update({'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream'})
TOOL = 'mcp__genie-baas__workbuddy_cloudservice_db_exec_sql'

def post(payload, sid=None):
    h = dict(BASE)
    if sid: h['Mcp-Session-Id'] = sid
    return requests.post(URL, json=payload, headers=h, timeout=180)

def body(r):
    t = r.text.strip()
    if t.startswith('event:') or '\ndata:' in t:
        for line in t.splitlines():
            if line.startswith('data:'):
                return json.loads(line[5:].strip())
    return json.loads(t) if t else {}

r = post({'jsonrpc':'2.0','id':1,'method':'initialize','params':{
    'protocolVersion':'2024-11-05','capabilities':{},
    'clientInfo':{'name':'xs-exec','version':'1'}}})
sid = r.headers.get('Mcp-Session-Id')
init = body(r)
if 'error' in init: print('INIT FAIL', init); sys.exit(2)
if sid: post({'jsonrpc':'2.0','method':'notifications/initialized'}, sid)

def split_sql(sql):
    stmts=[]; buf=[]; i=0; n=len(sql)
    single=False; dq=None; line_c=False; block_c=False
    while i<n:
        c=sql[i]; nxt=sql[i+1] if i+1<n else ''
        if line_c:
            buf.append(c)
            if c=='\n': line_c=False
            i+=1; continue
        if block_c:
            if c=='*' and nxt=='/': buf.append('*/'); i+=2; block_c=False; continue
            buf.append(c); i+=1; continue
        if dq:
            if sql.startswith(dq, i): buf.append(dq); i+=len(dq); dq=None; continue
            buf.append(c); i+=1; continue
        if single:
            if c=="'" and nxt=="'": buf.append("''"); i+=2; continue
            if c=="'": single=False
            buf.append(c); i+=1; continue
        if c=='-' and nxt=='-': buf.append('--'); i+=2; line_c=True; continue
        if c=='/' and nxt=='*': buf.append('/*'); i+=2; block_c=True; continue
        if c=="'": single=True; buf.append(c); i+=1; continue
        if c=='$':
            m=re.match(r'\$[A-Za-z_][A-Za-z0-9_]*\$|\$\$', sql[i:])
            if m:
                dq=m.group(0); buf.append(dq); i+=len(dq); continue
        if c==';':
            s=''.join(buf).strip()
            if s: stmts.append(s)
            buf=[]; i+=1; continue
        buf.append(c); i+=1
    s=''.join(buf).strip()
    if s: stmts.append(s)
    return stmts

sql=open(sys.argv[1],encoding='utf-8').read()
stmts=split_sql(sql)
mode = sys.argv[2] if len(sys.argv)>2 else 'write'
print('mode=%s  statements=%d' % (mode, len(stmts)))
fail=0
for idx,st in enumerate(stmts,1):
    args={'applicationId':'wbapp_SyoIU1bJJNd8mDXQSrW1tE','mode':mode,'sql':st}
    r=post({'jsonrpc':'2.0','id':10+idx,'method':'tools/call','params':{
        'name':TOOL,'arguments':args}}, sid)
    res=body(r)
    content=res.get('result',{}).get('content',[])
    txt=' | '.join(c.get('text','')[:240] for c in content if c.get('type')=='text')
    iserr=res.get('result',{}).get('isError')
    err=res.get('error')
    head=re.sub(r'\s+',' ',st[:66])
    if err or iserr:
        fail+=1
        print('[%d] FAIL %s' % (idx,head))
        print('     '+(txt or str(err))[:300])
    else:
        print('[%d] ok   %s' % (idx,head))
print('DONE fail=%d' % fail)
sys.exit(1 if fail else 0)
