# -*- coding: utf-8 -*-
"""v11.0 holo3d+frame：真·WebGL 五层光栅卡 + 4 款相框外挂层
在 v10.1 基础上：SSR+ 过滤、读 data-frame/data-rare、四款不规则内边框走 uiTex 通道。
自包含，可整体移除；主工程混淆重建后重跑本脚本即可恢复。
"""
import io, re, sys, os

_HERE = os.path.dirname(os.path.abspath(__file__))
BG64 = io.open(os.path.join(_HERE, 'bg-embed.b64'), encoding='utf-8').read().strip()

CSS = '''
/* ===== v10.1 holo3d：160% overscan 光栅卡（光晕溢出 + 真 3D 视差） ===== */
.card-art.has-holo{overflow:visible}
.card-face.holo-face{overflow:visible}
.card-art.has-holo .artStack,.card-art.has-holo>img{opacity:0}
.card-art.has-holo .card-art-bg,.card-art.has-holo .art-none{display:none}
.card-art .p-holo{position:absolute;left:-30%;top:-30%;width:160%;height:160%;z-index:2;pointer-events:none;display:block;
  filter:drop-shadow(0 0 14px rgba(255,214,140,.28)) drop-shadow(0 6px 18px rgba(0,0,0,.5))}
/* 游戏原本没有 perspective，rotateY 只会压扁；补上真 3D 透视 */
.dcard3d{transform:perspective(1100px) rotateY(var(--ry,0deg)) rotateX(var(--rx,0deg))!important;transform-origin:50% 50%}
.card3d{transform:perspective(1100px) rotateY(var(--ry,180deg)) rotateX(var(--rx,0deg))!important;transform-origin:50% 50%}
'''

JS = r'''<script id="holo3d-js">
/* ===== v10.0 holo3d（自包含，可整体移除）：共享单例 WebGL 光栅渲染器 ===== */
(function(){
'use strict';
var TAG='holo3d';
var BG_URI='data:image/jpeg;base64,__BG64__';

/* ---------- 渲染器（LerSent001/holo-card 快照：纹理支持热更新/直传 canvas） ---------- */
const vertex=`attribute vec2 position;varying vec2 uv;void main(){uv=position*.5+.5;gl_Position=vec4(position,0.,1.);}`;
const fragment=`precision highp float;
varying vec2 uv; uniform sampler2D art,bg,uiTex,bloomNear,bloomWide,structureTex; uniform float extracted, cardAspect; uniform vec2 view; uniform float depth, contourBrightness, power, glowPass, pixelWidth;
vec4 encodeHDR(vec3 c){float m=clamp(ceil(max(max(c.r,c.g),c.b)/64.*255.)/255.,1./255.,1.);return vec4(c/(64.*m),m);}
vec3 decodeHDR(vec4 c){return c.rgb*c.a*64.;}
vec3 hsv(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.);vec4 p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g));vec4 q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);return vec3(abs(q.z+(q.w-q.y)/(6.*d+.00001)),d/(q.x+.00001),q.x);}
float ink(vec2 p){vec4 c=texture2D(art,p);vec3 h=hsv(pow(c.rgb,vec3(2.2)));return smoothstep(.035,.065,h.x)*(1.-smoothstep(.17,.21,h.x))*smoothstep(.4,.67,h.y)*smoothstep(.065,.25,h.z)*c.a;}
float structure(vec2 p){if(extracted>.5)return texture2D(structureTex,p).a;float a=ink(p);float b=min(min(ink(p+vec2(.0025,0.)),ink(p-vec2(.0025,0.))),min(ink(p+vec2(0.,.0018)),ink(p-vec2(0.,.0018))));return smoothstep(.025,.22,max(0.,a-b));}
vec3 rainbow(float t){return .52+.48*cos(6.28318*(t+vec3(0.,.33,.67)));}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float band(vec2 p){float f=p.x*.65+p.y*.4+view.x*1.9+view.y*.85;return pow(max(0.,1.-abs(fract(f+.16)-.5)*2.),3.);}
void main(){
 vec2 p=(uv-.5)*1.6+.5;vec2 u=p;
 vec2 edge=abs((p-.5)*vec2(1.,cardAspect))-(vec2(.5,cardAspect*.5)-vec2(.045));
 float edgeDistance=length(max(edge,0.))+min(max(edge.x,edge.y),0.)-.045;
 float cardMask=1.-smoothstep(-pixelWidth,pixelWidth,edgeDistance);
 float foregroundMask=depth>0.?1.:cardMask;vec2 a=(p-.5)*1.25+.5+view*.40;vec2 b=(p-.5)*.5+.5-view*.25;
 if(extracted>.5){a=p-view*(depth<0.?.06:.08)*depth;u=p-view*.14*max(depth,0.);b=(p-.5)*.5+.5-view*.25;}
 vec4 ch=texture2D(art,a);ch.a*=step(0.,a.x)*step(a.x,1.)*step(0.,a.y)*step(a.y,1.);
 ch.a*=foregroundMask;
 vec4 background=texture2D(bg,b);background.a*=cardMask;background.a*=step(0.,b.x)*step(b.x,1.)*step(0.,b.y)*step(b.y,1.);
 float baseAlpha=cardMask+(1.-cardMask)*ch.a;
 vec3 base=mix(background.rgb*cardMask,ch.rgb,ch.a);
 vec3 ui=texture2D(uiTex,u).rgb;vec3 uh=hsv(ui);float um=max(smoothstep(.105,.23,uh.y),1.-smoothstep(.35,.62,uh.z));
 if(extracted>.5)um=texture2D(uiTex,u).a*step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);
 vec2 uiEdge=abs((u-.5)*vec2(1.,cardAspect))-(vec2(.5,cardAspect*.5)-vec2(.045));
 float uiDistance=length(max(uiEdge,0.))+min(max(uiEdge.x,uiEdge.y),0.)-.045;
 float uiMask=1.-smoothstep(-pixelWidth,pixelWidth,uiDistance);
 um*=uiMask*foregroundMask;
 float finalAlpha=clamp(baseAlpha+(1.-baseAlpha)*um,0.,1.);
 if(finalAlpha<=0.){gl_FragColor=glowPass>.5?encodeHDR(vec3(0.)):vec4(0.);return;}
 float phase=p.x*.62+p.y*.36+view.x*1.9+view.y*.8;
 vec3 spectrum=rainbow(phase*2.2);float light=band(p);
 float micro=pow(hash(floor(p*vec2(620.,868.))),28.);
 base=mix(base,base*(.64+spectrum*.7)+spectrum*.07*baseAlpha,light*.48*power);
 float line=structure(a)*ch.a;
 float envelope=smoothstep(.025,.42,light);
 vec3 emission=(spectrum*.85+vec3(.15))*line*envelope*power*40.*contourBrightness;
 vec2 cell=fract(p*vec2(24.,34.))-.5;float seed=hash(floor(p*vec2(24.,34.)));float star=pow(max(0.,1.-abs(cell.x)*18.),14.)*pow(max(0.,1.-abs(cell.y)*2.),6.)+pow(max(0.,1.-abs(cell.y)*18.),14.)*pow(max(0.,1.-abs(cell.x)*2.),6.);
 base+=spectrum*(star*step(.965,seed)*light*.65+micro*light*.12)*power*(1.-ch.a)*cardMask;
 base=mix(base,ui,um);
 float glare=pow(max(0.,1.-length((p-vec2(.5+view.x,.6+view.y))*vec2(1.,.75))),5.);
 base+=vec3(glare*.12*power)*finalAlpha;
 base/=max(finalAlpha,.0001);
 vec2 corner=abs((p-.5)*vec2(1.,cardAspect))-(vec2(.485,cardAspect*.5-.015)-vec2(.030));
 float distanceToInner=length(max(corner,0.))+min(max(corner.x,corner.y),0.)-.030;
 float inside=1.-smoothstep(-pixelWidth,pixelWidth,distanceToInner);
 float rim=(1.-inside)*(1.-extracted);
 base=mix(base,mix(vec3(.76,.67,.32),spectrum*.5+.5,.35*power)+glare*.15,rim);
 emission*=(1.-um)*foregroundMask;
 if(glowPass>.5){gl_FragColor=encodeHDR(max(emission-vec3(1.),vec3(0.)));return;}
 vec3 bloom=decodeHDR(texture2D(bloomNear,uv))*.55+decodeHDR(texture2D(bloomWide,uv))*.8;
 bloom*=foregroundMask*(1.-um)*line;
 vec3 linear=pow(clamp(base,0.,1.),vec3(2.2));
 vec3 combined=1.-(1.-linear)*exp(-(emission*.38+bloom*.85));
 gl_FragColor=vec4(pow(clamp(combined,0.,1.),vec3(1./2.2))*finalAlpha,finalAlpha);
}`;
const blurFragment=`precision highp float;varying vec2 uv;uniform sampler2D source;uniform vec2 stepSize;
vec3 decodeHDR(vec4 c){return c.rgb*c.a*64.;}
vec4 encodeHDR(vec3 c){float m=clamp(ceil(max(max(c.r,c.g),c.b)/64.*255.)/255.,1./255.,1.);return vec4(c/(64.*m),m);}
void main(){vec3 c=vec3(0.);float total=0.;for(int i=-4;i<=4;i++){float f=float(i);float w=exp(-f*f/8.);c+=decodeHDR(texture2D(source,uv+stepSize*f))*w;total+=w;}gl_FragColor=encodeHDR(c/total);}`;

async function createCardRenderer(canvas, layers) {
  const gl = canvas.getContext('webgl', {alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
  if (!gl) throw new Error('WebGL unavailable');
  const shaders=[],programs=[],textures=[],frames=[];
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
  function compile(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)||'Shader error');shaders.push(s);return s;}
  function program(source){const p=gl.createProgram();gl.attachShader(p,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,source));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('Shader link error');programs.push(p);return p;}
  const scene=program(fragment),blur=program(blurFragment);
  function use(p){gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);const a=gl.getAttribLocation(p,'position');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);}
  function texture(filter){const t=gl.createTexture();textures.push(t);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;}
  function resolveSrc(src){if(typeof src==='string'){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>rej(new Error('Asset unavailable'));im.src=src;});}return Promise.resolve(src);}
  function placeholder(){const c=document.createElement('canvas');c.width=c.height=2;return Promise.resolve(c);}
  const names=['character','background','ui','structure'];
  const images=await Promise.all(names.map((n,i)=>layers[n]?resolveSrc(layers[n]):placeholder()));
  const artTextures=images.map(image=>{const t=texture(gl.LINEAR);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);return t;});
  const aspect=layers.aspect||1.4;
  canvas.width=window.innerWidth<640?760:1024;
  canvas.height=Math.round(canvas.width*aspect);
  function target(scale){const w=Math.round(canvas.width*scale),h=Math.round(canvas.height*scale);const t=texture(gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);const f=gl.createFramebuffer();frames.push(f);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error('Bloom framebuffer unavailable');return{t,f,w,h};}
  const emission=target(0.5),temp=target(0.5),near=target(0.5),wideTemp=target(0.25),wide=target(0.25);
  const sceneU={view:gl.getUniformLocation(scene,'view'),power:gl.getUniformLocation(scene,'power'),depth:gl.getUniformLocation(scene,'depth'),contourBrightness:gl.getUniformLocation(scene,'contourBrightness'),pass:gl.getUniformLocation(scene,'glowPass')};
  use(scene);
  gl.uniform1f(gl.getUniformLocation(scene,'cardAspect'),canvas.height/canvas.width);
  gl.uniform1f(gl.getUniformLocation(scene,'extracted'),1);
  gl.uniform1i(gl.getUniformLocation(scene,'structureTex'),5);
  gl.uniform1f(gl.getUniformLocation(scene,'pixelWidth'),1/canvas.width);
  ['art','bg','uiTex','bloomNear','bloomWide'].forEach((name,i)=>gl.uniform1i(gl.getUniformLocation(scene,name),i));
  use(blur);
  gl.uniform1i(gl.getUniformLocation(blur,'source'),0);
  const step=gl.getUniformLocation(blur,'stepSize');
  function bind(t,unit){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);}
  function blurPass(src,dst,x,y){use(blur);bind(src.t,0);gl.bindFramebuffer(gl.FRAMEBUFFER,dst.f);gl.viewport(0,0,dst.w,dst.h);gl.uniform2f(step,x/src.w,y/src.h);gl.drawArrays(gl.TRIANGLES,0,6);}
  return{
    setLayers(arr){return Promise.all(arr.map((src,i)=>src?resolveSrc(src).then(im=>{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.bindTexture(gl.TEXTURE_2D,artTextures[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);}).catch(e=>console.warn('[holo3d] texture upload failed:',e)):null));},
    draw(x,y,strength,depth=0,contourBrightness=0.15){
      use(scene);
      artTextures.forEach((t,i)=>bind(t,i===3?5:i));
      bind(near.t,3);bind(wide.t,4);
      gl.uniform2f(sceneU.view,Math.sin((y*Math.PI)/180)*0.65,Math.sin((x*Math.PI)/180)*0.65);
      gl.uniform1f(sceneU.power,strength);
      gl.uniform1f(sceneU.depth,depth);
      gl.uniform1f(sceneU.contourBrightness,contourBrightness);
      gl.uniform1f(sceneU.pass,1);
      gl.bindFramebuffer(gl.FRAMEBUFFER,emission.f);
      gl.viewport(0,0,emission.w,emission.h);
      gl.drawArrays(gl.TRIANGLES,0,6);
      blurPass(emission,temp,1.2,0);
      blurPass(temp,near,0,1.2);
      blurPass(near,wideTemp,5,0);
      blurPass(wideTemp,wide,0,2.5);
      use(scene);
      artTextures.forEach((t,i)=>bind(t,i===3?5:i));
      bind(near.t,3);bind(wide.t,4);
      gl.uniform1f(sceneU.pass,0);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.drawArrays(gl.TRIANGLES,0,6);
    },
    dispose(){frames.forEach(f=>gl.deleteFramebuffer(f));textures.forEach(t=>gl.deleteTexture(t));shaders.forEach(s=>gl.deleteShader(s));programs.forEach(p=>gl.deleteProgram(p));gl.deleteBuffer(buffer);}
  };
}

/* ---------- 运行时层生成 ---------- */
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
function dia(g,x,y,r,fill){g.fillStyle=fill;g.beginPath();g.moveTo(x,y-r);g.lineTo(x+r,y);g.lineTo(x,y+r);g.lineTo(x-r,y);g.closePath();g.fill();}

/* 照片装裱层：透明底 + 深木金边底框 + 照片 cover 裁切 + 内亮线 */
function makeCharLayer(photo,W,H){
  var c=document.createElement('canvas');c.width=W;c.height=H;
  var g=c.getContext('2d');
  var ax=W*.16,ay=H*.12,aw=W*.68,ah=H*.74,rad=Math.round(W*.022);
  rr(g,ax-W*.013,ay-H*.011,aw+W*.026,ah+H*.022,rad+6);g.fillStyle='rgba(36,19,8,.92)';g.fill();
  g.lineWidth=Math.max(3,W*.006);g.strokeStyle='#d9b45c';
  rr(g,ax-W*.010,ay-H*.008,aw+W*.020,ah+H*.016,rad+4);g.stroke();
  var sw=photo.naturalWidth||photo.width,sh=photo.naturalHeight||photo.height;
  if(sw&&sh){
    var s=Math.max(aw/sw,ah/sh),cw=aw/s,chh=ah/s;
    var sx=(sw-cw)/2,sy=(sh-chh)*.18;
    g.save();rr(g,ax,ay,aw,ah,rad);g.clip();
    g.drawImage(photo,sx,sy,cw,chh,ax,ay,aw,ah);
    g.restore();
  }
  g.lineWidth=2;g.strokeStyle='rgba(255,246,214,.5)';
  rr(g,ax+2,ay+2,aw-4,ah-4,Math.max(2,rad-2));g.stroke();
  return c;
}

/* 轮廓光遮罩：从装裱层 alpha 提取内向边缘 */
function makeStructureLayer(src,W,H){
  var c=document.createElement('canvas');c.width=W;c.height=H;
  var g=c.getContext('2d');
  g.drawImage(src,0,0,W,H);
  var d=g.getImageData(0,0,W,H);
  var a=new Uint8ClampedArray(W*H);
  for(var i=0;i<W*H;i++)a[i]=d.data[i*4+3];
  var out=g.createImageData(W,H);
  var D=3;
  for(var y=0;y<H;y++)for(var x=0;x<W;x++){
    var i2=y*W+x,av=a[i2];
    if(av<8)continue;
    var mn=255;
    if(x>D)mn=Math.min(mn,a[i2-D]);if(x<W-D)mn=Math.min(mn,a[i2+D]);
    if(y>D)mn=Math.min(mn,a[i2-W*D]);if(y<H-D)mn=Math.min(mn,a[i2+W*D]);
    var edge=Math.max(0,av-mn),o=i2*4;
    out.data[o]=255;out.data[o+1]=235;out.data[o+2]=190;
    out.data[o+3]=Math.min(255,edge*2.2);
  }
  g.putImageData(out,0,0);
  return c;
}

/* 华丽金框 UI 层：双线内框 + 四角菱花 + 红印「相聲」 */
function makeUILayer(W,H){
  var c=document.createElement('canvas');c.width=W;c.height=H;
  var g=c.getContext('2d');
  var lw=Math.max(4,W*.006);
  g.strokeStyle='rgba(222,183,96,.55)';g.lineWidth=lw;
  rr(g,W*.030,H*.032,W*.940,H*.936,Math.round(W*.030));g.stroke();
  g.strokeStyle='rgba(222,183,96,.9)';g.lineWidth=Math.max(2,W*.0028);
  rr(g,W*.043,H*.046,W*.914,H*.908,Math.round(W*.024));g.stroke();
  var dr=Math.max(8,W*.011);
  dia(g,W*.066,H*.062,dr,'rgba(222,183,96,.95)');dia(g,W*.934,H*.062,dr,'rgba(222,183,96,.95)');
  dia(g,W*.066,H*.938,dr,'rgba(222,183,96,.95)');dia(g,W*.934,H*.938,dr,'rgba(222,183,96,.95)');
  var pw=W*.085,ph=W*.19,px=W*.058,py=H*.115;
  g.save();g.translate(px,py);
  g.fillStyle='rgba(158,44,36,.92)';rr(g,0,0,pw,ph,Math.round(pw*.1));g.fill();
  g.strokeStyle='rgba(222,183,96,.9)';g.lineWidth=2;rr(g,3,3,pw-6,ph-6,Math.round(pw*.08));g.stroke();
  g.fillStyle='#f2dfae';g.textAlign='center';g.textBaseline='middle';
  g.font='600 '+Math.round(pw*.42)+'px KaiTi,"Noto Serif SC",serif';
  g.fillText('相',pw/2,ph*.28);g.fillText('聲',pw/2,ph*.72);
  g.restore();
  return c;
}

/* ===== v11 四款不规则内边框：透明底 canvas，走 uiTex 通道随视角流动 =====
   全部保留左上红印「相聲」（px≈W*.058, py≈H*.115），不得被框饰遮挡。
   边缘有机曲线起伏，禁止纯直角矩形。 */
function seal(g,W,H,tone){
  var pw=W*.085,ph=W*.19,px=W*.058,py=H*.115;
  g.save();g.translate(px,py);
  g.fillStyle=tone||'rgba(158,44,36,.92)';rr(g,0,0,pw,ph,Math.round(pw*.1));g.fill();
  g.strokeStyle='rgba(240,220,170,.92)';g.lineWidth=2;rr(g,3,3,pw-6,ph-6,Math.round(pw*.08));g.stroke();
  g.fillStyle='#f6e6bd';g.textAlign='center';g.textBaseline='middle';
  g.font='600 '+Math.round(pw*.42)+'px KaiTi,"Noto Serif SC",serif';
  g.fillText('相',pw/2,ph*.28);g.fillText('聲',pw/2,ph*.72);
  g.restore();
}
/* 沿四边起伏的有机波形路径（贝塞尔），inset 为边距比例 */
function vinePath(g,W,H,inset,amp,phase){
  var L=W*inset,R=W*(1-inset),T=H*inset,B=H*(1-inset);
  g.beginPath();g.moveTo(L,T);
  var steps=14;
  for(var i=1;i<=steps;i++){var t=i/steps,x=L+(R-L)*t,y=T+Math.sin(t*Math.PI*6+phase)*amp;g.lineTo(x,y)}
  for(var i=1;i<=steps;i++){var t=i/steps,y=T+(B-T)*t,x=R+Math.sin(t*Math.PI*6+phase+1.6)*amp;g.lineTo(x,y)}
  for(var i=1;i<=steps;i++){var t=i/steps,x=R-(R-L)*t,y=B+Math.sin(t*Math.PI*6+phase+3.1)*amp;g.lineTo(x,y)}
  for(var i=1;i<=steps;i++){var t=i/steps,y=B-(B-T)*t,x=L+Math.sin(t*Math.PI*6+phase+4.7)*amp;g.lineTo(x,y)}
  g.closePath();
}
function makeFrameUILayer(W,H,frameId){
  var c=document.createElement('canvas');c.width=W;c.height=H;var g=c.getContext('2d');
  var gold='#d9b45c',platinum='#d8dde6',copper='#b9793a';
  /* 滤镜联动：fx-noir→铂银、fx-sepia→铜金（当前卡 class 由调用方传入色调） */
  var col=gold;
  if(frameId==='__noir__')col=platinum;else if(frameId==='__sepia__')col=copper;
  var base=frameId.replace(/^__/,'');
  /* gilded_vine 鎏金缠枝：金色缠枝沿四边起伏 + 四角花头 + 双线 */
  if(base==='gilded_vine'){
    g.strokeStyle=col;g.lineWidth=Math.max(4,W*.006);g.shadowColor=col;g.shadowBlur=10;
    vinePath(g,W,H,.028,W*.010,0);g.stroke();
    g.shadowBlur=0;g.lineWidth=Math.max(2,W*.0026);vinePath(g,W,H,.040,W*.007,1.1);g.stroke();
    [[.06,.06],[.94,.06],[.06,.94],[.94,.94]].forEach(function(p){
      g.fillStyle=col;g.beginPath();g.arc(W*p[0],H*p[1],W*.018,0,7);g.fill();
      for(var a=0;a<5;a++){var an=a*1.257;g.beginPath();g.arc(W*p[0]+Math.cos(an)*W*.024,H*p[1]+Math.sin(an)*W*.024,W*.006,0,7);g.fill()}
    });
  }
  /* baroque_ornate 巴洛克华框：波浪卷草凸起 + 四角涡卷 + 内缘珠链 + 红印位 */
  else if(base==='baroque_ornate'){
    g.strokeStyle=col;g.lineWidth=Math.max(5,W*.008);g.shadowColor=col;g.shadowBlur=14;
    vinePath(g,W,H,.022,W*.014,.6);g.stroke();g.shadowBlur=0;
    g.lineWidth=Math.max(2,W*.0028);vinePath(g,W,H,.046,W*.005,2.2);g.stroke();
    [[.055,.09],[.945,.09],[.055,.91],[.945,.91]].forEach(function(p){
      g.strokeStyle=col;g.lineWidth=Math.max(3,W*.005);
      g.beginPath();g.arc(W*p[0],H*p[1],W*.03,.3,5.2);g.stroke();
      g.beginPath();g.arc(W*p[0],H*p[1],W*.015,3.3,8);g.stroke();
    });
    /* 内缘珠链：右上与右下，避开左上红印 */
    for(var i=0;i<16;i++){var y=H*(.16+i*.043);g.fillStyle=col;g.beginPath();g.arc(W*.955,y,W*.0035,0,7);g.fill()}
  }
  /* elegance_line 典雅素框：极细双线 + 四角小菱花 + 大留白 */
  else if(base==='elegance_line'){
    g.strokeStyle=col;g.lineWidth=Math.max(3,W*.0045);vinePath(g,W,H,.035,W*.0025,0);g.stroke();
    g.globalAlpha=.6;g.lineWidth=Math.max(1,W*.0016);vinePath(g,W,H,.048,W*.0018,0);g.stroke();g.globalAlpha=1;
    [[.07,.07],[.93,.07],[.07,.93],[.93,.93]].forEach(function(p){dia(g,W*p[0],H*p[1],Math.max(6,W*.008),col)});
  }
  /* ink_orchid 幽兰墨韵：墨色细框 + 四角兰叶笔触探入 + 右下小印章位 */
  else if(base==='ink_orchid'){
    var ink='#2b3a33';g.strokeStyle=ink;g.lineWidth=Math.max(3,W*.004);vinePath(g,W,H,.038,W*.003,0);g.stroke();
    g.strokeStyle='rgba(40,70,55,.85)';g.lineWidth=Math.max(3,W*.005);g.lineCap='round';
    [[.08,.08,1,1],[.92,.08,-1,1],[.08,.92,1,-1],[.92,.92,-1,-1]].forEach(function(p){
      var ox=W*p[0],oy=H*p[1],sx=p[2],sy=p[3];
      g.beginPath();g.moveTo(ox,oy);g.quadraticCurveTo(ox+sx*W*.05,oy+sy*H*.02,ox+sx*W*.085,oy+sy*H*.075);g.stroke();
      g.beginPath();g.moveTo(ox+sx*W*.02,oy+sy*H*.01);g.quadraticCurveTo(ox+sx*W*.03,oy+sy*H*.055,ox+sx*W*.012,oy+sy*H*.08);g.stroke();
    });
    /* 右下小印章（龙） */
    g.save();g.translate(W*.90,H*.87);g.fillStyle='rgba(158,44,36,.8)';rr(g,0,0,W*.05,W*.05,3);g.fill();
    g.fillStyle='#f6e6bd';g.font='600 '+Math.round(W*.032)+'px KaiTi,serif';g.textAlign='center';g.textBaseline='middle';g.fillText('墨',W*.025,W*.025);g.restore();
  }
  /* default 标准金框 */
  else{return makeUILayer(W,H)}
  seal(g,W,H);
  return c;
}

/* ---------- 服务单例 ---------- */
var svc=null,svcP=null,sharedUI=null;
var uiCache={};                       /* v11：按 frameId+色调 缓存 UI 纹理源 canvas */
function getUI(frameId,ratio){
  var key=(frameId||'default')+'|'+ratio.toFixed(2);
  if(uiCache[key])return uiCache[key];
  var W=1024,H=Math.round(1024*ratio);
  return (uiCache[key]=makeFrameUILayer(W,H,frameId||'default'));
}
function loadImg(src){return new Promise(function(res,rej){var im=new Image();im.onload=function(){res(im);};im.onerror=function(){rej(new Error('img'));};im.src=src;});}
function ensureService(rect){
  if(svc)return Promise.resolve(svc);
  if(svcP)return svcP;
  svcP=(async function(){
    var ratio=Math.max(.55,Math.min(1.5,(rect.height||210)/Math.max(1,rect.width||350)));
    var bg=await loadImg(BG_URI);
    return {bgLoaded:true, ratio:ratio, bg:bg, renderer:null, glc:null, W:0, H:0};
  })().then(async function(s){
    var glc=document.createElement('canvas');
    sharedUI=getUI('default',s.ratio);
    var renderer=await createCardRenderer(glc,{character:null,background:s.bg,ui:sharedUI,structure:null,aspect:s.ratio});
    s.glc=glc;s.renderer=renderer;s.W=glc.width;s.H=glc.height;
    svc=s;return s;
  }).catch(function(e){console.warn('[holo3d] renderer init failed:',e);svcP=null;return null;});
  return svcP;
}

/* ---------- 每卡增强 ---------- */
function buildLayers(img,W,H){
  var src=img.currentSrc||img.src;
  if(!src)return Promise.reject(new Error('no src'));
  return loadImg(src).then(function(p){return makeCharLayer(p,W,H);}).then(function(ch){
    var st=makeStructureLayer(ch,W,H);   // 污染画布时这里抛 SecurityError
    return {character:ch,structure:st};
  });
}
/* v11.1：照片堆叠靠 class=st0 标记当前置顶（滑动切换不改 src），必须取置顶那张，否则光栅永远显示第一张 */
function findImg(art){return art.querySelector('.artStack img.st0')||art.querySelector('.artStack img')||art.querySelector('img');}
function enhance(art){
  if(art.dataset[TAG])return;
  /* v11：只对 SSR+ 带照片的卡增强，SSR- 保持原卡面 */
  var rare=art.getAttribute('data-rare')||'';
  if(['SSR','UR','SH'].indexOf(rare)<0)return;
  art.dataset[TAG]='1';
  var img=findImg(art);
  if(!img){
    if(art.dataset[TAG]!=='r'){
      art.dataset[TAG]='r';
      var m2=new MutationObserver(function(){
        var im=findImg(art);
        if(im&&(im.complete||im.clientWidth>0)){m2.disconnect();art.dataset[TAG]='';enhance(art);}
      });
      m2.observe(art,{childList:true,subtree:true,attributes:true});
    }
    return;
  }
  doEnhance(art,img);
}
async function doEnhance(art,img){
  var r=art.getBoundingClientRect();
  var s=await ensureService(r);
  if(!s)return;
  var layers=null;
  try{ layers=await buildLayers(img,s.W,s.H); }
  catch(e){ console.warn('[holo3d] layers failed (tainted canvas?), skip:',e&&e.message); return; }
  if(!art.isConnected)return;
  art.classList.add('has-holo');
  var face=art.closest('.card-face');if(face)face.classList.add('holo-face');
  var dpr=Math.min(2,window.devicePixelRatio||1);
  var ov=document.createElement('canvas');ov.className='p-holo';
  ov.width=Math.max(320,Math.round((r.width||350)*1.6*dpr));
  ov.height=Math.max(240,Math.round((r.height||210)*1.6*dpr));
  art.appendChild(ov);
  /* v11：读当前佩戴的相框 + 特效滤镜色调（fx-noir→铂银 / fx-sepia→铜金） */
  var frame=art.getAttribute('data-frame')||'default';
  var face0=art.closest('.card-face');
  var colKey=frame;
  if(face0&&face0.classList.contains('fx-noir'))colKey=frame+'__noir__';
  else if(face0&&face0.classList.contains('fx-sepia'))colKey=frame+'__sepia__';
  art.__holo={ov:ov,layers:layers,texed:false,texReady:false,uiKey:colKey,photoSrc:img.getAttribute('src')||''};
  /* 照片切换（详情 1/2、抽卡流换图）→ 重建纹理层 */
  var stack=art.querySelector('.artStack')||art;
  if(stack&&!art.__holoWatch){
    art.__holoWatch=true;
    var mo3=new MutationObserver(function(){
      clearTimeout(art.__holoRT);
      art.__holoRT=setTimeout(function(){
        var im=findImg(art);
        if(!im||!art.__holo||!svc)return;
        /* v11.1：滑动换照片只改 class=st0（src 不变），靠置顶 img 的 src 指纹判定是否真换了照片 */
        var src=im.getAttribute('src')||'';
        if(src===art.__holo.photoSrc)return;   /* 只是动画/样式抖动，不重建 */
        art.__holo.photoSrc=src;
        buildLayers(im,svc.W,svc.H).then(function(L){
          art.__holo.layers=L;art.__holo.texed=false;
          queueStatic(art);
          if(cur===art||last===art)kick();
        }).catch(function(){});
      },180);
    });
    /* v11：相框/滤镜切换（data-frame / class 变化）→ 重新生成 UI 纹理 */
    var mo4=new MutationObserver(function(){
      if(!art.__holo)return;
      clearTimeout(art.__holoRT2);
      art.__holoRT2=setTimeout(function(){
        if(!art.__holo||!svc)return;
        var fr=art.getAttribute('data-frame')||'default';
        var fc=art.closest('.card-face');
        var ck=fr;
        if(fc&&fc.classList.contains('fx-noir'))ck=fr+'__noir__';
        else if(fc&&fc.classList.contains('fx-sepia'))ck=fr+'__sepia__';
        if(ck!==art.__holo.uiKey){art.__holo.uiKey=ck;art.__holo.uiDirty=true;if(cur===art||last===art)kick();else queueStatic(art)}
      },120);
    });
    mo4.observe(art,{attributes:true,attributeFilter:['data-frame']});
    if(face0)mo4.observe(face0,{attributes:true,attributeFilter:['class']});
    /* v11.1：滑动换照片改的是 class(st0/st1) 且发生在 img 子节点上 → 必须监听 class + subtree */
    mo3.observe(stack,{childList:true,subtree:true,attributes:true,attributeFilter:['src','class']});
  }
  queueStatic(art);
}

/* ---------- 渲染执行 ---------- */
function renderCard(card,ax,ay,depth){
  if(!svc||!card.__holo)return;
  var h=card.__holo;
  if(!h.texed||h.uiDirty){
    h.texed=true;h.uiDirty=false;
    var ui=getUI(h.uiKey||'default',svc.ratio);
    svc.renderer.setLayers([h.layers.character,null,ui,h.layers.structure])
      .then(function(){h.texReady=true;renderCard(card,ax,ay,depth);});
    return;
  }
  if(!h.texReady)return;
  svc.renderer.draw(ax,ay,1,depth,0.15);
  var ctx=h.ovCtx||(h.ovCtx=h.ov.getContext('2d'));
  ctx.clearRect(0,0,h.ov.width,h.ov.height);
  ctx.drawImage(svc.glc,0,0,h.ov.width,h.ov.height);
}
/* 静态帧队列：每帧处理一张，避免初始化卡顿 */
var queue=[];
function queueStatic(card){if(queue.indexOf(card)<0)queue.push(card);pump();}
function pump(){
  if(!queue.length)return;
  requestAnimationFrame(function(){
    var c=queue.shift();
    if(c&&c.isConnected&&c.__holo&&svc)renderCard(c,0,0,0);
    pump();
  });
}

/* ---------- 扫描 ---------- */
function scan(root){
  (root.matches&&root.matches('.card-face')?[root]:root.querySelectorAll('.card-face'))
    .forEach(function(face){
      if(face.closest('.cell,.tenCell,.stagedCell'))return;
      var art=face.querySelector('.card-art');
      if(art)enhance(art);
    });
}
var mo=new MutationObserver(function(muts){
  for(var i=0;i<muts.length;i++){
    var n=muts[i].addedNodes;
    for(var j=0;j<n.length;j++){
      var el=n[j];
      if(el.nodeType===1){
        if(el.matches&&el.matches('.card-face,.dcard3d,.card3d'))scan(el);
        else if(el.querySelectorAll)scan(el);
      }
    }
  }
});
function start(){mo.observe(document.body,{childList:true,subtree:true});scan(document);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();

/* ---------- 指针驱动（外壳 .card3d → 内层 .card-art，三段命中兜底） ---------- */
var cur=null,last=null,tx=0,ty=0,hx=0,hy=0,raf=null;
function bigCard(){return document.querySelectorAll('.dcard3d,.card3d');}
function artOf(el){if(!el)return null;if(el.__holo)return el;var a=el.querySelector?el.querySelector('.card-art'):null;return a&&a.__holo?a:null;}
function pick(e){
  var el=e.target&&e.target.closest?e.target.closest('.dcard3d,.card3d'):null;
  if(!el&&e.clientX!=null){
    var t=document.elementFromPoint(e.clientX,e.clientY);
    el=t&&t.closest?t.closest('.dcard3d,.card3d'):null;
    if(!el){
      var cs=bigCard();
      for(var i=0;i<cs.length;i++){var r=cs[i].getBoundingClientRect();
        if(r.width>80&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){el=cs[i];break}}
    }
  }
  return el;
}
function tiltDetail(host,rx,ry){
  if(!host||!host.classList||!host.classList.contains('dcard3d'))return;
  var base=host.classList.contains('flipped')?180:0;
  host.style.setProperty('--ry','calc('+base+'deg + '+ry+'deg)');
  host.style.setProperty('--rx',rx+'deg');
}
function frame(){
  hx+=(tx-hx)*.16;hy+=(ty-hy)*.16;
  var t=artOf(cur)||artOf(last);
  if(cur)tiltDetail(cur,-hy*36,hx*52);
  if(t&&t.isConnected&&svc)renderCard(t,hx*48,-hy*36,0);
  if(Math.abs(tx-hx)>.0025||Math.abs(ty-hy)>.0025){raf=requestAnimationFrame(frame);}
  else{raf=null;if(t&&t.isConnected&&svc)renderCard(t,hx*48,-hy*36,0);}
}
function kick(){if(raf==null)raf=requestAnimationFrame(frame);}
document.addEventListener('pointermove',function(e){
  var el=pick(e);
  if(el!==cur){
    if(!el&&cur)tiltDetail(cur,0,0);
    cur=el;
  }
  if(cur){last=cur;
    var r=cur.getBoundingClientRect();
    if(r.width>0){
      tx=Math.max(-.5,Math.min(.5,(e.clientX-r.left)/r.width-.5));
      ty=Math.max(-.5,Math.min(.5,(e.clientY-r.top)/r.height-.5));
      kick();
    }
  }
},{passive:true});
/* 待机微动：即使不碰鼠标，背景视差与虹光也持续缓慢流动 */
setInterval(function(){
  if(document.visibilityState!=='visible')return;
  var t=artOf(cur)||artOf(last);
  if(!t||!t.isConnected||!svc)return;
  var time=Date.now()*.001;
  if(!cur&&last)tiltDetail(last,Math.sin(time*.9)*1.8,Math.sin(time*.7)*2.5);
  renderCard(t,Math.sin(time*.55)*12,Math.sin(time*.83)*9,0);
},90);
})();
</script>
'''

def patch(path):
    s = io.open(path, encoding='utf-8', newline='').read()
    orig = len(s)
    # 移除 v9.60 pcard 层与本层（支持重打）
    s2 = re.sub(r'<style id="pcard-css">.*?</style>\n?', '', s, flags=re.S)
    s2 = re.sub(r'<script id="pcard-js">.*?</script>\n?', '', s2, flags=re.S)
    s2 = re.sub(r'<style id="holo3d-css">.*?</style>\n?', '', s2, flags=re.S)
    s2 = re.sub(r'<script id="holo3d-js">.*?</script>\n?', '', s2, flags=re.S)
    removed = orig - len(s2)
    if 'holo3d-js' in s2:
        print('SKIP(已打):', path); return
    js = JS.replace('__BG64__', BG64)
    style = '<style id="holo3d-css">'+CSS+'</style>'
    i = s2.find('</style>')
    assert i > 0, path
    s2 = s2[:i+8] + '\n' + style + s2[i+8:]
    j = s2.rindex('</body>')
    s2 = s2[:j] + js + s2[j:]
    # 统一 LF 写入（newline='' 防止 Windows 文本模式把 \n 转 \r\n —— \r 会弄坏 GLSL shader）
    s2 = s2.replace('\r\n', '\n')
    io.open(path, 'w', encoding='utf-8', newline='').write(s2)
    print('OK:', path, len(s2)//1024, 'KB (移除旧层', removed//1024, 'KB)')

_ROOT = os.environ.get('XS_ROOT', 'C:/Users/12464/WorkBuddy/2026-12-01-20-23-15')
_TARGETS = [
    os.path.join(_ROOT, 'deploy-xs', 'index.html'),
    os.path.join(_ROOT, 'deploy-xs', 'xiangsheng-single.html'),
    os.path.join(_ROOT, 'deploy-xs-test', 'index.html'),
    os.path.join(_ROOT, 'deploy-xs-test', 'xiangsheng-single.html'),
]
if len(sys.argv) > 1:
    _TARGETS = sys.argv[1:]
for _t in _TARGETS:
    if os.path.exists(_t):
        patch(_t)
    else:
        print('SKIP(不存在):', _t)
