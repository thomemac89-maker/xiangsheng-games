// Permanent scenery. One seeded draw on enter/resize. No idle frame loop.
window.drawOperaNight=function(sky){
 const c=sky.getContext('2d',{alpha:false})
 let timer
 function paint(){
 const W=sky.clientWidth,H=sky.clientHeight;if(!W||!H)return
 const mobile=W<740,small=H<520,stage=document.body.dataset.act,hub=stage==='hub'
 const d=Math.min(2,devicePixelRatio||1,Math.sqrt(3600000/(W*H)))
 sky.width=Math.round(W*d);sky.height=Math.round(H*d);c.scale(d,d)
 let seed=2367
 const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const TAU=2*Math.PI
 function grad(x,y,x1,y1,...cols){let g=c.createLinearGradient(x,y,x1,y1);cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g}
 function box(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
 function dot(x,y,size,f){c.fillStyle=f;c.beginPath();c.arc(x,y,size,0,TAU);c.fill()}
 function glow(x,y,rad,col){let g=c.createRadialGradient(x,y,0,x,y,rad);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');box(x-rad,y-rad,2*rad,2*rad,g)}
 function poly(a,f,l){c.beginPath();c.moveTo(...a[0]);for(let p of a.slice(1))c.lineTo(...p);if(l){c.lineWidth=l;c.strokeStyle=f;c.stroke()}else{c.fillStyle=f;c.fill()}}
 function path(a,f,l){const p=new Path2D(a);if(l){c.strokeStyle=f;c.lineWidth=l;c.stroke(p)}else{c.fillStyle=f;c.fill(p)}}
 function at(x,y,z,fn){c.save();c.translate(x,y);c.scale(z,z);fn();c.restore()}
 const s=Math.min(W/1180,H/800),line=H*(hub?.675:.605)
 const colors=stage==='gq'?['#051d26','#134245','#41887e','#c0bd89']:stage==='dang'?['#081327','#222e54','#64628c','#e7a785']:['#051423','#102f49','#366882','#e1a586']
 box(0,0,W,H,grad(0,0,0,line,...colors))
 const x=W*(mobile?(hub?.173:.285):.245),y=H*(mobile?(hub?.133:.255):.265),R=Math.min(W*(mobile?(hub?.085:.146):.068),H*.115)
 for(let i=0;i<W*H/2400;i++)dot(W*r(),line*r(),r()*.85+.22,'rgba(255,235,182,'+(.1+r()*.6)+')')
 glow(x,y,4*R,'#ffdfa346');glow(x,y,1.6*R,'#fff4ad68');dot(x,y,R,grad(x,y-R,x,y+R,'#fff9d3','#ffe0a3','#efb379'))
 c.save();c.clip()
 for(let i=0;i<150;i++)dot(x+(r()-.5)*2*R,y+(r()-.5)*2*R,r()*R*.18,'#c985550a')
 c.restore()
 // Long bands of mist with tapering tails
 for(let i=0;i<42;i++){let a=W*r(),b=line*(.22+r()*.73),w=W*(.02+.27*r());poly([[a-w,b],[a,b-r()*7],[a+w,b],[a-.22*w,b+1+r()*2]],i%3?'#ffdaaa12':'#ffdaa32d')}
 function mountain(h,col,scale,off){
   let a=[[0,line+3]],v=0
   for(let k=0;k<=W+6;k+=3){
     v=v*.83+(r()-.5)*6
     let t=k/(mobile?220:320)+off
     let b=h+scale*(Math.sin(4*t)+Math.cos(9*t)*.39+Math.sin(t*21)*.13+Math.sin(t*38)*.06)+v
     a.push([k,b])
   }
   poly([...a,[W,line+4]],col)
 }
 mountain(line-H*.242,'#29485e66',H*.05,3)
 mountain(line-H*.177,'#233e53a0',H*.047,1)
 mountain(line-H*.137,'#19384acc',H*.033,5)
 box(0,line-H*.14,W,H*.15,grad(0,line-H*.14,0,line,'#99847200','#e6a07466'))
 for(let k=0;k<6;k++)at(x+R*(.62+k*.34),y+R*(.57+Math.sin(k*1.6)*.19-k*.13),(.39+r()*.58)*R/75,()=>path("M-13 -4 Q-4 -4 0 1 Q6 -8 13 -8 Q5 -4 0 4 Q-4 -1 -13 -4","#142a3e"))
 // Timber galleries, upturned ridges and tiles
 function roof(w,h,tone){
   const a=w/2
   for(let m of [-1,1]){c.save();c.scale(m,1)
     const p='M-1 '+(-h)+' L'+a*.36+' '+(-h*.88)+' Q'+a*.82+' '+(h*.19)+' '+a+' '+(-h*.63)+' Q'+a*.96+' 0 '+a*.81+' 2 L-1 2Z'
     path(p,tone)
     const ridge='M0 '+(-h)+' L'+a*.36+' '+(-h*.88)+' Q'+a*.82+' '+(h*.19)+' '+a+' '+(-h*.63)
     path(ridge,'#e8bd7caa',.85)
     for(let i=1;i<a*.8;i+=4)poly([[i*.44,-h*.85],[i,0]],'#89acb626',.9)
     for(let i=0;i<a*.8;i+=4)box(i,1,1.6,3,'#060e1e')
     c.restore()
   }
 }
 function house(x,y,w,h,n,dim=false){
   c.save();c.translate(x,y)
   for(let i=0;i<n;i++){
     let a=w*.33
     box(-a,-h,2*a,h+1,dim?'#173142':'#0b1a29')
     for(let j=-a+2;j<a-3;j+=4.5)if(r()>.26){box(j,-h*.76,3,h*.48,r()<.5?'#da6a31':'#ffbd5c');box(j,-h*.58,3,.7,'#542c29')}
     box(-a-3,-h*.17,2*a+6,1,'#ae7054')
     c.translate(0,-h);roof(w,h*(n===1?.63:.9),dim?'#1c3346':'#0b1929')
     w*=.89;c.translate(0,-h*.61)
   }
   if(n>1){box(-.8,-h*.97,1.6,h,'#132233');dot(0,-h,1.3,'#f7c16f')}
   c.restore()
 }
 box(0,line,W,H-line,grad(0,line,0,H,'#46647a','#162f46','#071726','#07101d'))
 for(let row=0;row<2;row++){
   for(let k=-20;k<W+70;){
    let w=30+r()*45,h=7+r()*7
    house(k,line-(1-row)*21,w,h,r()<.28?2:1,!row);k+=w*.58
   }
 }
 const z=Math.min(1.15,Math.max(.47,W/1260),H/700)
 for(let [u,f] of [[.108,4],[.851,3],[.948,5]])house(W*u,line-1,z*128,z*25,f)
 box(0,line-2,W,3,'#081520')
 const water=H-line
 for(let i=0;i<1000;i++){
  let t=r(),u=r()*W
  box(u,line+water*t*.64,(r()*26+2)*(.4+t*2),r()*1.5+.3,r()<.4?'#ffae4959':'#74b4c144')
 }
 for(let k=0;k<21;k++){
  let xl=W*r();glow(xl,line-5,10+r()*26,'#ff773633')
  for(let i=0;i<20;i++){let t=r();box(xl-8+(r()-.5)*(5+t*42),line+1+t*H*.13,3+r()*13,1,'#ec944359')}
 }
 // Foreground balcony 
 const Y=line+water*.29
 box(0,Y,W,H-Y,grad(0,Y,0,H,'#311f28','#0b1625','#050e1c'))
 for(let k=-W;k<=W*2;k+=65)poly([[k,Y],[W/2+(k-W/2)*2.7,H]],'#c670433b',1.25)
 for(let i=0;i<12;i++)box(0,Y+1+i*i*2.6,W,.8,'#ac726c38')
 const rail=Math.min(70,H*.085)
 for(let k=0;k<W+100;k+=94){
   for(let j=0;j<6;j++)box(k+j*16,Y-.65*rail,5,rail*.67,'#160f1a')
   box(k,Y-rail,11,rail,'#18131c');box(k,Y-rail,1.4,rail,'#a05433');box(k-2,Y-rail,15,3,'#92613c')
   dot(k+5,Y-rail-2,5,'#170f1a')
 }
 for(let f of [.78,.61,.11])box(0,Y-rail*f,W,7,grad(0,Y-rail*f,0,Y-rail*f+7,'#b06836','#471f1b','#160e1a'))
 // Silk lamps on both edges
 function lantern(x,y,z){
  at(x,y,z,()=>{
   box(-1.2,-1800,2.4,1800,'#986740')
   glow(0,42,140,'#f5351244');glow(0,42,68,'#ff6a2659')
   const g=grad(-40,0,40,0,'#730e13','#df3419','#ff9a42','#df3519','#640f13')
   path('M-18 0 C-48 6 -48 72 -18 78 L18 78 C48 72 48 6 18 0Z',g)
   for(let a=-16;a<=16;a+=8)path('M'+a+' 0 Q'+a*3.32+' 40 '+a+' 78','#70151477',1.4)
   for(let k of [-5,74]){box(-20,k,40,10,'#631317');box(-20,k+3,40,2,'#ffc56f')}
   box(-.9,84,2,50,'#ffa93c');dot(0,99,4,'#ed9138');dot(0,110,3,'#b52013')
   for(let m=-3;m<=3;m++)poly([[0,112],[m*1.5,154+r()*6]],m%2?'#bc2d1d':'#ff6021',1.2)
  })
 }
 for(let m of [-1,1]){
   c.save();if(m<0){c.translate(W,0);c.scale(-1,1)}
   let sw=Math.min(1.2,W/1140,H/640)
   if(!mobile){
    at(0,0,sw,()=>{
     path('M0 0H370Q235 30 44 119L0 173Z','#060e18')
     for(let i=0;i<3;i++)path('M0 '+(112+i*11)+' Q165 '+(33+i*6)+' 333 0','#9d6b3b',1)
     for(let i=10;i<310;i+=13)poly([[i*.66,-3],[i,120-i*.37]],'#d389451f',3)
    })
    if(hub){lantern(54*sw,(m===1?162:190)*sw,sw*1.17);lantern(134*sw,103*sw,sw*.54)}
    else{lantern(31*sw,101*sw,sw*.63);lantern(108*sw,81*sw,sw*.33)}
   }else if(!small){
    lantern(15,m===1?H*.201:H*.146,.34);lantern(40,78,.2)
   }
   c.restore()
 }
 // transparent falloff for readability
 box(0,0,W,H,grad(0,0,0,H,'#030c1944','#050e1b00','#03091900','#030b1e38','#050f1bdc','#040d18'))
 for(let i=0;i<145;i++){let a=W*r(),b=H*(.2+r()*.75);if(i%4===1)glow(a,b,8,'#ff922937');dot(a,b,.36+r()*1.22,'#ffdd8bba')}
 }
 paint()
 window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(paint,160)},{passive:true})
}
