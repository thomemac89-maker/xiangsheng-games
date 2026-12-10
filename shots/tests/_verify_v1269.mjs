import fs from 'fs';
const R=(p)=>fs.readFileSync(p,'utf8');
const idx=R('shots/index.html'), lin=R('shots/lineage.html');
let pass=0,fail=0;
const ok=(n,c,extra='')=>{if(c){pass++;console.log('  ok  '+n)}else{fail++;console.log('  FAIL '+n+' '+extra)}};

// --- 抽出 linNoteClean 并执行 ---
const m=idx.match(/function linNoteClean\(n\)\{[\s\S]*?\n\}/);
ok('index.html 存在 linNoteClean',!!m);
const linNoteClean=eval('('+m[0].replace(/^function linNoteClean/,'function')+')');
const cases=[
  ['作者定谱 · 审查站 #3905',''],
  ['作者定谱 · 审查站#3905',''],
  ['作者定谱',''],
  ['谱系页作者定谱',''],
  ['谱系页改关系',''],
  ['作者定谱 · 据《相声师承录》','据《相声师承录》'],
  ['据侯宝林口述','据侯宝林口述'],
  ['EVJSON:{"t":"拜师照片","d":"X"}｜作者定谱 · 审查站 #12',''],
  ['EVJSON:{"t":"拜师照片"}｜另见家谱','另见家谱'],
];
for(const [inp,exp] of cases){
  const got=linNoteClean(inp);
  ok('clean('+JSON.stringify(inp)+') = '+JSON.stringify(exp),got===exp,'got='+JSON.stringify(got));
}

// --- 渲染点必须走清洗 ---
ok('师承栏用 noteTxt 而非 primary.note 直出',/const noteTxt=primary\?linNoteClean\(primary\.note\):'';/.test(idx)&&!/primary&&primary\.note\?'📜 '/.test(idx));
ok('线上源码不再出现「审查站 #」写入',!/p_note:'作者定谱 · 审查站'/.test(idx));
ok('index.html 无「📜 '+'.*primary.note」直出残留',!idx.includes("'📜 '+linEsc(primary.note)"));

// --- lineage 侧 ---
ok('lineage 存在 evNoteText 清洗',/审查站\\s\*#\?\\s\*\\d\*/g.test(lin)||lin.includes('审查站\\s*#?\\s*\\d*'));
const lm=lin.match(/function evNoteText\(note\)\{[\s\S]*?\n\}/);
ok('lineage evNoteText 可抽出',!!lm);
const evNoteText=eval('('+lm[0].replace(/^function evNoteText/,'function')+')');
const lcases=[
  ['作者定谱 · 审查站 #3905',''],
  ['作者定谱',''],
  ['据《相声师承录》','据《相声师承录》'],
  ['EVJSON:{"t":"师徒合影","d":"2001年"}','【佐证·师徒合影】2001年'],
];
for(const [inp,exp] of lcases){
  const got=evNoteText(inp);
  ok('linEv('+JSON.stringify(inp)+') = '+JSON.stringify(exp),got===exp,'got='+JSON.stringify(got));
}

// --- 语法完整性 ---
ok('index.html 版本号已升级',/XS_VER\s*=\s*'20261210c'/.test(idx)||/XS_VER\s*=\s*'20261210/.test(idx));
console.log('\n通过 '+pass+' / 失败 '+fail);
process.exit(fail?1:0);
