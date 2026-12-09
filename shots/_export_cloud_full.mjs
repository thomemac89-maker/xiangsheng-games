import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');

const outDir = 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15/cloud-backup-2026-12-08';
const EXPORT_TOKEN = process.env.XS_EXPORT_TOKEN || '';
if (!EXPORT_TOKEN) throw new Error('XS_EXPORT_TOKEN required');
fs.mkdirSync(outDir, { recursive: true });
const tables = [
  ['xs_feedback',100],['xs_audit_v2',50],['xs_backups_v2',2],['xs_backup_rows_v2',100],
  ['xs_overrides',100],['xs_review_drafts_v2',50],['xs_saves',200],['xs_lineage',200],
  ['xs_visits',200],['xs_reviewers_v2',200],['xs_admin_codes_v1',200],
  ['xs_admin_redeem_log_v1',200],['xs_review_requests_v2',200],['xs_battle',200],['xs_battle_dispute',200]
];
const b = await chromium.launch({ channel: 'msedge', headless: true });
const p = await b.newPage();
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 90000 });
await p.waitForFunction(() => typeof cloud !== 'undefined' && cloud && cloud.database && cloud.database.rpc, { timeout: 60000 });

const manifest = { appId:'wbapp_SyoIU1bJJNd8mDXQSrW1tE', exportedAt:new Date().toISOString(), tables:{} };
for (const [table, limit] of tables) {
  let after = 0, total = 0, pages = 0;
  const file = path.join(outDir, table + '.jsonl');
  const fd = fs.openSync(file, 'w');
  const hash = crypto.createHash('sha256');
  let bytes = 0;
  try {
    while (true) {
      const r = await p.evaluate(async ({table, after, limit, token}) => {
        const x = await cloud.database.rpc('xs_export_page_tmp_v1', { p_table:table, p_after:after, p_limit:limit, p_token:token });
        if (x.error) return { error:String(x.error.message||x.error) };
        return x.data || {};
      }, {table, after, limit, token: EXPORT_TOKEN});
      if (r.error) throw new Error(r.error);
      const rows = Array.isArray(r.rows) ? r.rows : [];
      for (const row of rows) {
        const line = JSON.stringify(row) + '\n';
        fs.writeSync(fd, line);
        hash.update(line);
        bytes += Buffer.byteLength(line);
      }
      total += rows.length; pages++;
      const next = Number(r.max_id || 0);
      if (!rows.length || next <= after) break;
      after = next;
      if (rows.length < limit) break;
      if (pages > 10000) throw new Error('too many pages');
    }
  } finally { fs.closeSync(fd); }
  manifest.tables[table] = { rows: total, pages, bytes, sha256: hash.digest('hex'), file: table + '.jsonl' };
  console.log(table, total, 'rows', bytes, 'bytes', pages, 'pages');
}
fs.writeFileSync(path.join(outDir,'manifest.json'), JSON.stringify(manifest,null,2), 'utf8');
console.log('DONE', outDir);
await b.close();
