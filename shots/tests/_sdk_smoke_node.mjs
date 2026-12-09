/** 在 Node 里把 SDK 跑起来，确认降级后行为没变（类名、导出、client 构造） */
import fs from 'fs';
import vm from 'vm';
import crypto from 'crypto';

const file = process.argv[2];
const src = fs.readFileSync(file, 'utf8');
const ctx = {console, TextEncoder, TextDecoder, URL, URLSearchParams, Headers, Request, Response,
  setTimeout, clearTimeout, setInterval, clearInterval, crypto: crypto.webcrypto, fetch: async () => new Response('{}'), AbortController};
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
ctx.location = {origin: 'https://xiangsheng-cards.app.workbuddy.host', href: 'https://xiangsheng-cards.app.workbuddy.host/'};
ctx.navigator = {userAgent: 'node', language: 'zh-CN'};
vm.createContext(ctx);
vm.runInContext(src, ctx, {filename: file});

const C = ctx.WorkBuddyCloud;
if (!C) throw new Error('window.WorkBuddyCloud 未挂载');
const names = Object.keys(C);
const need = ['createWorkBuddyCloud', 'WorkBuddyCloudClient', 'WorkBuddyDatabaseModule', 'AuthModule', 'LlmModule'];
const missing = need.filter(k => !names.includes(k));
if (missing.length) throw new Error('导出缺失: ' + missing.join(','));

const client = C.createWorkBuddyCloud({
  endpoint: 'https://xiangsheng-cards.app.workbuddy.host',
  publishableKey: 'wbpk_SyoIU1bJJNd8mDXQSrW1tE_4cu0UdmZCVkDHsv3hG7JpCcvzR6Xuyfz'
});
if (!client) throw new Error('createWorkBuddyCloud 返回空');
if (!client.database || typeof client.database.rpc !== 'function') throw new Error('database.rpc 不可用');

const rows = [
  ['window.WorkBuddyCloud', 'ok'],
  ['导出项', names.length + ' 个'],
  ['client 构造', client.constructor.name],
  ['client.database.rpc', typeof client.database.rpc],
  ['WorkBuddyCloudClient.name', C.WorkBuddyCloudClient.name],
  ['AuthModule.name', C.AuthModule.name],
  ['LlmModule.name', C.LlmModule.name],
  ['WorkBuddyDatabaseModule.name', C.WorkBuddyDatabaseModule.name],
];
for (const [k, v] of rows) console.log('  ' + k.padEnd(28) + v);
const okName = C.WorkBuddyCloudClient.name === 'WorkBuddyCloudClient' && C.AuthModule.name === 'AuthModule';
console.log(okName ? '\n✓ 类名保留（a() 重命名仍生效）' : '\n✗ 类名丢失');
process.exit(okName ? 0 : 1);
