/** 用降级后的 SDK 真打一次线上只读 RPC，确认网络+鉴权+PostgREST 全链路可用 */
import fs from 'fs';
import vm from 'vm';
import crypto from 'crypto';

const src = fs.readFileSync(process.argv[2], 'utf8');
const ctx = {console, TextEncoder, TextDecoder, URL, URLSearchParams, Headers, Request, Response,
  setTimeout, clearTimeout, setInterval, clearInterval, crypto: crypto.webcrypto, fetch, AbortController};
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
ctx.location = {origin: 'https://xiangsheng-cards.app.workbuddy.host', href: 'https://xiangsheng-cards.app.workbuddy.host/'};
ctx.navigator = {userAgent: 'node', language: 'zh-CN'};
vm.createContext(ctx);
vm.runInContext(src, ctx, {filename: 'wbc-sdk.js'});

const client = ctx.WorkBuddyCloud.createWorkBuddyCloud({
  endpoint: 'https://xiangsheng-cards.app.workbuddy.host',
  publishableKey: 'wbpk_SyoIU1bJJNd8mDXQSrW1tE_4cu0UdmZCVkDHsv3hG7JpCcvzR6Xuyfz'
});
const t0 = Date.now();
const r = await client.database.rpc('xs_leaderboard_v2', {p_metric: 'cards', p_limit: 3, p_code: null});
const ms = Date.now() - t0;
if (r && r.error) { console.log('RPC 失败:', JSON.stringify(r.error).slice(0, 300)); process.exit(1); }
const d = r && r.data;
console.log('耗时', ms, 'ms');
console.log('metric=', d && d.metric, ' total=', d && d.total);
console.log('rows:', JSON.stringify((d && d.rows || []).slice(0, 3)));
console.log(d && d.rows && d.rows.length ? '\n✓ 线上 RPC 链路正常' : '\n✗ 返回为空');
