import { createRequire } from 'module';
const require = createRequire('file:///C:/Users/12464/.workbuddy/binaries/node/workspace/node_modules/playwright-core/index.js');
const { chromium } = require('playwright-core');
const b = await chromium.launch({ channel: 'msedge', headless: true });
const p = await b.newPage();
await p.goto('https://xiangsheng-cards.app.workbuddy.host/?sharecode=DGZL52ZCWR', { waitUntil: 'load', timeout: 90000 });
await p.waitForFunction(() => typeof cloud !== 'undefined' && cloud && cloud.database && cloud.database.from, { timeout: 60000 });
const tables=['xs_feedback','xs_audit_v2','xs_backups_v2','xs_backup_rows_v2','xs_overrides','xs_review_drafts_v2','xs_saves','xs_lineage','xs_visits','xs_reviewers_v2','xs_admin_codes_v1','xs_admin_redeem_log_v1','xs_review_requests_v2','xs_battle','xs_battle_dispute'];
const out = await p.evaluate(async (tables) => {
  const r={};
  for (const t of tables) {
    try { const x=await cloud.database.from(t).select('*',{count:'exact',head:true}); r[t]=x.error?{error:String(x.error.message||x.error)}:{count:x.count}; }
    catch(e){ r[t]={error:String(e)}; }
  }
  return r;
}, tables);
console.log(JSON.stringify(out,null,2));
await b.close();
