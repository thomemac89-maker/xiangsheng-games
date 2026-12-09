import fs from 'fs';
const html=fs.readFileSync('index.html','utf8');
// 提取所有内联 <script> 块（src= 的跳过）
const re=/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
let m,i=0,bad=0;
while((m=re.exec(html))){
  i++;
  const code=m[1];
  if(!code.trim())continue;
  try{ new Function(code); }
  catch(e){ bad++; console.log('SYNTAX_ERR block#'+i+':',String(e).slice(0,200)); }
}
console.log('内联script块数:',i,'语法错误块数:',bad);
process.exit(bad?1:0);
