import fs from 'fs';

const src = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const rv = fs.readFileSync(new URL('../review.js', import.meta.url), 'utf8');
let dist = '';
try { dist = fs.readFileSync(new URL('../../deploy-xs/index.html', import.meta.url), 'utf8'); } catch (e) {}
let distRv = '';
try { distRv = fs.readFileSync(new URL('../../deploy-xs/review.js', import.meta.url), 'utf8'); } catch (e) {}

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); }
};

console.log('== 1. 审核台：卡类型可改 ==');
ok('草稿 ty 优先于申请原文', /isAdd\?\(\(d\.row&&d\.row\.ty\)\|\|p\.ty\|\|'actor'\)/.test(rv));
ok('bindCard 的 ty0 也取草稿', /ty0=isAdd0\?\(\(d\.row&&d\.row\.ty\)\|\|p0\.ty\|\|'actor'\)/.test(rv));
ok('申卡编辑器有卡类型下拉', /data-field="ty"/.test(rv));
ok('下拉遍历全部 7 类', /Object\.keys\(types\)\.map\(k=>'<option value="'\+k\+'"/.test(rv));
ok('切换类型后重绘整卡', /if\(k==='ty'\)\{clearTimeout\(state\.timers\[r\.id\]\)/.test(rv));
ok('双人/师徒按类型给甲乙字段', /field\(ty==='duo'\?'甲':'师父','a'/.test(rv));
ok('作品类型给作品名+表演者', /ty==='work'\)editor=tySel\+field\('作品名','n'/.test(rv));

console.log('== 2. 发布前校验（缺字段不再静默失败） ==');
ok('draftProblem 函数存在', /function draftProblem\(r,d\)/.test(rv));
ok('搭档缺一位给明确提示', /搭档卡甲、乙都要填/.test(rv));
ok('统一发布前先校验', /const prob=ids\.map\(id=>\{const r=state\.rows\.find/.test(rv));
ok('单条通过前也校验', /if\(want==='pass'\)\{const pb=draftProblem\(r,d\)/.test(rv));

console.log('== 3. 发不出去要说清原因 ==');
ok('统一发布回显 bad 条数', /res\.bad\)msg\+='；'\+res\.bad/.test(rv));
ok('单条发布 why 含类型/卡号', /类型或卡号无法识别/.test(rv));
ok('bad 时给具体建议', /请把「卡类型」改对/.test(rv));
ok('清除确认里写明不发通知', /清除 ≠ 驳回/.test(rv));

console.log('== 4. 旧编辑器同样可改类型 ==');
ok('ov_ty 下拉存在', src.includes('id="ov_ty"'));
ok('切类型把已填内容带过去', /\['n','era','region','org','a','b','year','who'\]\.forEach/.test(src));
ok('切到搭档时名字拆给甲乙', /if\(parts\[0\]&&!snap\.a\)snap\.a=parts\[0\]/.test(src));
ok('sx/神卡在编辑器入口就被拦', /不支持在这里改内容/.test(src));
ok('发布失败给出人话提示', /水穴群口卡、神卡请勿在此改内容/.test(src));

console.log('== 5. 版本与产物 ==');
ok('版本号已升到 20261212i', /XS_VER='20261212i'/.test(src), '未找到 20261212i');
ok('产物 index 已重建', dist.length > 2000000, 'size=' + dist.length);
ok('产物 review.js 已重建且含类型下拉', distRv.includes('data-field="ty"'));

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
