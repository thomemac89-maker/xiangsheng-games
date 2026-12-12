import fs from 'node:fs';

const src = fs.readFileSync(new URL('../lineage.html', import.meta.url), 'utf8');
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); }
};

console.log('[v12.106 师承总谱同步]');

/* 1. 卡池有卡、总谱无边的人必须进待考页 */
ok('buildTree 建立边集合索引', /const _edgeKeys=new Set\(\)/.test(src));
ok('边集合收 child_key', /_edgeKeys\.add\(normKey\(e\.child_key\)\)/.test(src));
ok('边集合收 parent_key', /_edgeKeys\.add\(normKey\(e\.parent_key\)\)/.test(src));
ok('遍历卡池补入待考', /ALL\.forEach\(c=>\{[\s\S]{0,400}?hq\.push\(c\.key\)/.test(src));
ok('只补 actor 卡', /if\(!c\|\|c\.type!=='actor'\)return;/.test(src));
ok('塔尖不列', /if\(APEX_KEY\.indexOf\(c\.key\)>=0\)return;/.test(src));
ok('票友不列', /if\(isX\(c\.key\)\)return;/.test(src));
ok('已归三门的跳过', /if\(reach\[c\.key\]\)return;/.test(src));
ok('已有边的跳过', /if\(_edgeKeys\.has\(c\.key\)\)return;/.test(src));
ok('去重后入 hq', /if\(hq\.indexOf\(c\.key\)<0\)hq\.push\(c\.key\)/.test(src));

/* 2. noEdge 随 TREE 传给渲染层 */
ok('TREE 带 noEdge', /TREE=\{par,kids,gen,reach,hq,pend,noEdge:_edgeKeys\}/.test(src));
ok('renderHQ 读取 noEdge', /const edgeSet=TREE\.noEdge\|\|new Set\(\)/.test(src));

/* 3. 待考页单独分区，不再跟「完全无上代」混在一起 */
ok('missingTag 定义', /const missingTag=k=>!edgeSet\.has\(k\)&&!bkTag\(k\)/.test(src));
ok('卡池已收录分区', /const bM=rootless\.filter\(k=>missingTag\(k\)/.test(src));
ok('分区标题正确', /卡池已收录 · 总谱未录/.test(src));
ok('行内标注正确', /卡池已收录 · 总谱未录 · 待补师承/.test(src));
ok('b1 排除已收录者', /const b1=rootless\.filter\(k=>!bkTag\(k\)&&!missingTag\(k\)/.test(src));
ok('底部统计含未录数', /卡池另有 \$\{bM\.length\} 人未录/.test(src));
ok('说明文案改成三类', /这三类人<b>不进总谱<\/b>/.test(src));

/* 4. 渲染性能：逐行扫 EDGES 改成预算 Set */
ok('预算 bkSet', /const _bkSet=new Set\(\),_hqSet=new Set\(\)/.test(src));
ok('bkTag 走 Set', /const bkTag=k=>_bkSet\.has\(k\)/.test(src));
ok('hqTag 走 Set', /const hqTag=k=>_hqSet\.has\(k\)/.test(src));
ok('hqTag 无重复声明', (src.match(/const hqTag=/g) || []).length === 1, 'count=' + (src.match(/const hqTag=/g) || []).length);
ok('bkTag 无重复声明', (src.match(/const bkTag=/g) || []).length === 1, 'count=' + (src.match(/const bkTag=/g) || []).length);

/* 5. 不动既有金字塔规则：一人一父仍按 confirmed > 跳门 > 父子 */
ok('选父权重未改', /const sc=\(e\.status==='confirmed'\?100:0\)/.test(src));
ok('断环保护仍在', /delete par\[k\];break/.test(src));

/* 6. 双平台同步/自动刷新链路未被破坏 */
ok('XS_LIN_SYNC 监听仍在', /XS_LIN_SYNC\.listen/.test(src));
ok('refresh 仍重算树', /buildTree\(\);\s*\n\s*render\(\);/.test(src));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
