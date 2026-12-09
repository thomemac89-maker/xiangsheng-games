#!/usr/bin/env python3
"""通过 CODEBUDDY_MCP_CONFIG 直连 MCP，执行单条 SQL（大 payload 避免上下文搬运）。
用法: python xs_mcp_sql.py <sql文件> [参数json文件]
"""
import os, sys, json, requests

cfg = json.loads(os.environ['CODEBUDDY_MCP_CONFIG'])['mcpServers']['connector-proxy']
URL = cfg['url']
BASE = dict(cfg['headers'])
BASE.update({'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream'})

def post(payload, sid=None):
    h = dict(BASE)
    if sid: h['Mcp-Session-Id'] = sid
    r = requests.post(URL, json=payload, headers=h, timeout=180)
    return r

def body(r):
    t = r.text.strip()
    if t.startswith('event:') or '\ndata:' in t:
        for line in t.splitlines():
            if line.startswith('data:'):
                return json.loads(line[5:].strip())
    return json.loads(t) if t else {}

r = post({'jsonrpc':'2.0','id':1,'method':'initialize','params':{
    'protocolVersion':'2024-11-05','capabilities':{},
    'clientInfo':{'name':'xs-sql','version':'1'}}})
sid = r.headers.get('Mcp-Session-Id')
init = body(r)
if 'error' in init:
    print('INIT FAIL', init); sys.exit(2)
if sid: post({'jsonrpc':'2.0','method':'notifications/initialized'}, sid)

sql = open(sys.argv[1], encoding='utf-8').read().strip()
args = {'applicationId':'wbapp_SyoIU1bJJNd8mDXQSrW1tE','mode':'write','sql':sql}
if len(sys.argv) > 2:
    args['parameters'] = json.load(open(sys.argv[2], encoding='utf-8'))
r = post({'jsonrpc':'2.0','id':2,'method':'tools/call','params':{
    'name':'workbuddy_cloudservice_db_exec_sql','arguments':args}}, sid)
res = body(r)
if 'error' in res:
    print('CALL FAIL', res['error']); sys.exit(3)
content = res.get('result',{}).get('content',[])
for c in content:
    if c.get('type')=='text': print(c['text'][:3000])
if res.get('result',{}).get('isError'): sys.exit(4)
