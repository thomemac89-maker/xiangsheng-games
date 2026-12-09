import fs from 'fs';
const MAP={45:'机智的鸡翅.jpg',72:'羽修.jpg',74:'马驰·康云飞.jpg',79:'康云飞.jpg',80:'王雨珩.jpg',84:'杨晓彤.jpg',86:'李春熠.jpg',89:'煎饼果子.jpg',90:'传奇也如风.jpg',91:'朱绍文天桥.jpg',92:'常贵田.jpg',93:'陈涌泉.jpg',97:'孙薪蕊.jpg',100:'封飞宇.jpg',101:'皮克斯.jpg',102:'郭永佳.jpg'};
let s=fs.readFileSync('photos.js','utf8');
const newOnes=[];let replaced=0;
for(const [id,key] of Object.entries(MAP)){
  const uri=fs.readFileSync('fb_'+id+'.txt','utf8').trim();
  if(!uri.startsWith('data:image'))throw new Error(id+' bad uri');
  const idx=s.indexOf('"'+key+'":');
  if(idx>=0){
    const vStart=s.indexOf('"',idx+'"'+key+'":'.length-1);
    const vEnd=s.indexOf('"',vStart+1);
    s=s.slice(0,vStart)+'"'+uri+'"'+s.slice(vEnd+1);
    replaced++;
    console.log('REPLACE',key,uri.length);
  }else{
    newOnes.push('"'+key+'": "'+uri+'",');
    console.log('NEW',key,uri.length);
  }
}
// 插入新条目到 IMG 对象末尾（IMG 的第一个 "\n};" 之前）
const imgStart=s.indexOf('const IMG={');
const imgEnd=s.indexOf('\n};',imgStart);
if(imgEnd<0)throw new Error('IMG end not found');
s=s.slice(0,imgEnd)+'\n'+newOnes.join('\n')+s.slice(imgEnd);
fs.writeFileSync('photos.js',s);
console.log('done, replaced='+replaced+' new='+newOnes.length+' totalLen='+s.length);
