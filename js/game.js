/* ============================================================
   pixel-field — コードで描くドット絵のフィールド（残光 ZANKO の操作を載せた版）
   - ルールは ZANKO の sim.js（v0.6.0）をそのまま使用。差し替えたのはステージだけ
   - 絵はすべてコードで生成。低解像度の1枚に番号（パレット）で描き、整数倍で拡大
   - 主人公はコマ絵なし：状態から骨組みを決め、ドットで描く
   ============================================================ */
(function () {
'use strict';
const Z = ZankoSim, T = Z.T, C = Z.C, ATK = Z.ATK, AU = window.ZankoAudio;
const VERSION = 'v0.1.11';                     // 画面の左上にも出す（Pages に反映されたかを見分けるため）。上げるときは README も
const VIEWER = window.PIXEL_VIEW || false;   // false=ゲーム 'size'=大きさと頭身の見比べ 'eyes'=目の見せ方の見比べ 'hero'=主人公の見比べ（今の主人公とフードの男） 'chibi'=大きい頭身（約50px・顔を出す絵柄）との見比べ 'chibieyes'=大きい頭身のオペレーターの目の形の見比べ（ページ側で window.PIXEL_VIEW を立てる）
const SEED = 1, VWMAX = 640, VHMAX = 340, LREF = 214;      // LREF: 背景の層の絵で「地面」にあたる行
let sim = Z.create();
const LV = sim.L, WORLD = LV.W * T, WORLDH = LV.H * T, GROUNDY = LV.GY * T;

// ---- 乱数とノイズ ----
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
let rnd = mulberry(SEED);
function hash2(x,y){let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+SEED*1442695|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296}
function n1(x){const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return hash2(i,7)*(1-u)+hash2(i+1,7)*u}
function n2(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy);
  const a=hash2(ix,iy),b=hash2(ix+1,iy),c=hash2(ix,iy+1),d=hash2(ix+1,iy+1);return (a*(1-ux)+b*ux)*(1-uy)+(c*(1-ux)+d*ux)*uy}
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, TAU=Math.PI*2;
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const bay=(x,y)=>BAYER[((y&3)<<2)|(x&3)];

// ---- パレット（番号） ----
const P={SKY0:1,SKY1:2,SKY2:3,SKY3:4,SKY4:5,SUN:6,CL1:7,CL2:8,MT1:9,MT2:10,PN1:11,PN2:12,
  ST0:13,ST1:14,ST2:15,ST3:16,LF0:17,LF1:18,LF2:19,LF3:20,LF4:21,BK0:22,BK1:23,BK2:24,
  SO0:25,SO1:26,SO2:27,WA0:28,WA1:29,WA2:30,WD0:31,WD1:32,LAMP:33,WIN:34,FL1:35,FL2:36,
  CK0:37,CK1:38,CK2:39,SC1:40,SC2:41,FACE:42,EYE:43,LTH:44,INK:45,HAZE:46,FLY:47,
  NV0:48,NV1:49,NV2:50,SK0:51,SK1:52,HR0:53,HR1:54,HR2:55,BLW:56,BL1:57,BL2:58,BL3:59,AMB:60,AMD:61,CAVE:62,SBW:63,SB1:64,SB2:65,SB3:66,
  SKO:67,BLS:68,MTH:69,IB0:70,IB1:71,IB2:72,IV0:73,IV1:74,IV2:75,HRD:76,HRO:77,CKO:78};      // SB*：刃と剣閃（色は BL* と同じ。にじみの強さだけ別に持つ）
const NPAL=84, M_EARTH=200, M_BACK=201, M_WATER=202;
const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const DAY=new Array(NPAL).fill([0,0,0]);
const setc=(k,h)=>DAY[P[k]]=hex(h);
setc('MT1','#7686a8');setc('MT2','#5c6a92');setc('PN1','#2b4648');setc('PN2','#3d5e50');
setc('ST0','#45455a');setc('ST1','#6b6a78');setc('ST2','#93908e');setc('ST3','#c0b9a2');
setc('LF0','#1c3540');setc('LF1','#285040');setc('LF2','#3c763c');setc('LF3','#6c9e3a');setc('LF4','#b6c450');
setc('BK0','#33252f');setc('BK1','#573c36');setc('BK2','#82603e');
setc('SO0','#35262f');setc('SO1','#553a36');setc('SO2','#775640');setc('CAVE','#241a26');
setc('WA0','#1d4460');setc('WA1','#2d6880');setc('WA2','#86bcc2');
setc('WD0','#46302e');setc('WD1','#9a7446');setc('LAMP','#ffe08a');setc('WIN','#ffc860');
setc('FL1','#a878d0');setc('FL2','#f2eeda');
setc('CK0','#8f8794');setc('CK1','#d6cdb8');setc('CK2','#f6f0de');
setc('SC1','#c6402c');setc('SC2','#f27c48');
setc('FACE','#2a2032');setc('EYE','#fff4c0');setc('LTH','#5c3c34');setc('INK','#1a1628');setc('FLY','#dcff8c');
// 主人公：紺のスーツ、銀の髪、肌
setc('NV0','#1c2440');setc('NV1','#2c3c68');setc('NV2','#4a6498');
setc('SK0','#c08a74');setc('SK1','#f0c4a4');
setc('HR0','#7c88a8');setc('HR1','#c4cce0');setc('HR2','#f4f6ff');
// 大きい頭身のキャラ（js/chibi.js）で足した色：輪郭（肌・髪・白い服）、頬、口、瞳（青と紫）、髪の一番暗い影
setc('SKO','#8a5048');setc('BLS','#f0a090');setc('MTH','#c4706a');setc('IB0','#1c2c5c');setc('IB1','#3a6cc0');setc('IB2','#7cc4f0');
setc('IV0','#3c1c50');setc('IV1','#8a4cc0');setc('IV2','#d49cf0');setc('HRD','#5c6690');setc('HRO','#444c70');setc('CKO','#5c5670');
// 光る色（時間帯で変えない）：刃は水色、敵は琥珀色
setc('BLW','#ffffff');setc('BL1','#a8f6ff');setc('BL2','#52d6ff');setc('BL3','#2a86d0');
setc('SBW','#ffffff');setc('SB1','#a8f6ff');setc('SB2','#52d6ff');setc('SB3','#2a86d0');setc('AMB','#ffb84d');setc('AMD','#b8641c');
const EMIT=[P.EYE,P.FLY,P.BLW,P.BL1,P.BL2,P.BL3,P.AMB,P.SBW,P.SB1,P.SB2,P.SB3];
const SKYRAMP=[
  ['#3c6cae','#5a8ec6','#86b4d8','#b6d6e2','#e4eedc'],
  ['#35356a','#684c84','#ae5e7c','#e08862','#f8c878'],
  ['#060a1c','#0c132e','#142044','#1e3156','#2c4864'],
  ['#3e4e7c','#786e98','#c48e9c','#f0b898','#fae4b6']].map(r=>r.map(hex));
const SUNCOL=['#fff8d8','#ffe2a0','#e2eaf2','#fff0d0'].map(hex);
const TODNAME=['昼','夕','夜','朝'], NIGHTNESS=[0,0.55,1,0.45];
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
function grade(c,k){
  const lum=(c[0]*0.3+c[1]*0.55+c[2]*0.15)/255;
  if(k===0)return c;
  if(k===1)return mix([c[0]*1.02,c[1]*0.80,c[2]*0.72],[72,40,92],(1-lum)*0.38);
  if(k===2)return mix([c[0]*0.36,c[1]*0.48,c[2]*0.72],[10,16,42],0.2);
  return mix([c[0]*0.92,c[1]*0.82,c[2]*0.88],[92,80,124],(1-lum)*0.26);
}
const PALG=[0,1,2,3].map(k=>{
  const p=DAY.map(c=>grade(c,k));
  for(let i=0;i<5;i++)p[1+i]=SKYRAMP[k][i];
  p[P.SUN]=SUNCOL[k];
  p[P.CL1]=mix(SKYRAMP[k][4],[255,255,255],k===2?0.08:0.45);
  p[P.CL2]=mix(SKYRAMP[k][2],SKYRAMP[k][3],0.55);
  p[P.HAZE]=mix(mix(SKYRAMP[k][3],SKYRAMP[k][4],0.3),SKYRAMP[k][2],0.22);
  const n=Math.min(1,NIGHTNESS[k]*1.8);
  p[P.LAMP]=mix([176,168,150],hex('#ffe08a'),n);
  p[P.WIN]=mix(p[P.ST0],hex('#ffc860'),n);
  for(const e of EMIT)p[e]=DAY[e];
  return p;
});

// ---- 番号で描く板 ----
class Buf{
  constructor(w,h){this.w=w;this.h=h;this.d=new Uint8Array(w*h)}
  set(x,y,c){x=Math.round(x);y=Math.round(y);if(x>=0&&y>=0&&x<this.w&&y<this.h)this.d[y*this.w+x]=c}
  get(x,y){x|=0;y|=0;return(x>=0&&y>=0&&x<this.w&&y<this.h)?this.d[y*this.w+x]:0}
  rect(x,y,w,h,c){for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.set(x+i,y+j,c)}
  line(x0,y0,x1,y1,c){x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
    const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy;
    for(;;){this.set(x0,y0,c);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}}
}
const isStone=c=>c>=P.ST0&&c<=P.ST3;
function stoneTex(b,x0,y0,x1,y1,bw,bh){
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    if(b.get(x,y)!==P.ST1)continue;
    const row=Math.floor(y/bh),ox=(row&1)*(bw>>1),bx=Math.floor((x+ox)/bw);
    let c=P.ST1;if(hash2(bx,row+11)>0.84)c=P.ST2;
    if(y%bh===0&&hash2((x+ox)>>2,row)>0.28)c=P.ST0;
    if((x+ox)%bw===0&&hash2(bx,row+50)>0.3)c=P.ST0;
    b.set(x,y,c);
  }
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    if(!isStone(b.get(x,y)))continue;
    const up=b.get(x,y-1),rt=b.get(x+1,y),lf=b.get(x-1,y);
    if(!isStone(up)&&up!==M_EARTH)b.set(x,y,hash2(x>>2,y+3)>0.55?P.ST3:P.ST2);
    else if(!isStone(rt)&&rt!==M_EARTH)b.set(x,y,P.ST0);
    else if(!isStone(lf)&&lf!==M_EARTH)b.set(x,y,P.ST2);
  }
}
function moss(b,x0,x1,k,vines){   // 上が空いている石の天面に苔、ときどき蔦
  for(let x=x0;x<=x1;x++)for(let y=1;y<b.h;y++){
    if(!isStone(b.get(x,y))||b.get(x,y-1)!==0)continue;
    if(n1(x*0.13+k)>0.42){
      b.set(x,y,P.LF2);if(hash2(x>>1,k)>0.5)b.set(x,y-1,P.LF3);
      const d=(hash2(x>>1,k+9)*4)|0;for(let i=1;i<=d;i++)if(isStone(b.get(x,y+i)))b.set(x,y+i,P.LF1);
    }
    if(vines&&hash2(x,k+31)>1-vines){
      const len=6+(hash2(x,k+5)*26|0);
      for(let i=1;i<len&&isStone(b.get(x,y+i));i++){b.set(x,y+i,P.LF1);if(i%3===1)b.set(x+((i/3|0)&1?1:-1),y+i,P.LF2)}
    }
  }
}
function makeClump(r,tone,sd){
  const s=r*2+3,b=new Buf(s,s),c=r+1;
  for(let y=0;y<s;y++)for(let x=0;x<s;x++){
    const dx=x-c,dy=y-c;
    const d=Math.hypot(dx,dy*1.18)/r+(n2((x+sd)*0.36,(y+sd)*0.36)-0.5)*0.55;
    if(d>=1)continue;
    let t=(-dx*0.55-dy*0.83)/r*0.5+0.5;
    t+=(hash2(((x+(y>>1))>>1)+sd,(y>>1)+sd*3)-0.5)*0.36+tone;
    b.set(x,y,t>0.84?P.LF4:t>0.64?P.LF3:t>0.43?P.LF2:t>0.24?P.LF1:P.LF0);
  }
  for(let y=0;y<s;y++)for(let x=0;x<s;x++)if(b.get(x,y)&&(!b.get(x,y+1)||!b.get(x+1,y))&&b.get(x,y)>P.LF1)b.set(x,y,P.LF1);
  return b;
}

// ============================================================
//  層を作る
// ============================================================
const layers=[];
function addLayer(sx,sy,lay,h,anchor){const w=VWMAX+Math.ceil(WORLD*sx)+4;const L={buf:new Buf(w,h||270),sx,sy,lay,clumps:[],anchor:anchor||'ref'};layers.push(L);return L}
function addClump(L,x,y,r,tone){L.clumps.push({x:x-r-1,y:y-r-1,cx:x,buf:makeClump(r,tone,(rnd()*999)|0),ph:(rnd()*4)|0})}
function baseHaze(b,y0,y1){for(let y=y0;y<y1;y++)for(let x=0;x<b.w;x++)if(b.get(x,y)){const r=(y-y0)/(y1-y0);if(r>0.7?((x+y)&1)||bay(x,y)<4:r>0.4?(x+y)&1:r>0.15&&!(x&1)&&!(y&1)&&((x>>1)+(y>>1))&1)b.set(x,y,P.HAZE)}}

const cloud=new Buf(720,140);
(function(){for(let i=0;i<11;i++){
  const cx=(rnd()*720)|0,cy=24+(rnd()*96)|0,L=22+rnd()*44,hh=3+(rnd()*5|0);
  for(let r=-hh;r<=hh;r++){
    const half=Math.round(L*Math.sqrt(1-(r/(hh+0.5))**2)*(0.7+hash2(i,r)*0.5)/4)*4;
    const off=((hash2(i+9,r)*5)|0)*4-8;
    for(let x=-half;x<=half;x++){const X=((cx+x+off)%720+720)%720;let c=r<0?P.CL1:P.CL2;if(r===0&&bay(X,cy)<8)c=P.CL1;cloud.set(X,cy+r,c)}}}})();

// 1: 遠い稜線
(function(){const L=addLayer(0.06,0.06,1),b=L.buf;
  const rg=x=>150-n1(x*0.011+3)*62-n1(x*0.045+9)*16-n1(x*0.17)*4;
  for(let x=0;x<b.w;x++){const t=Math.round(rg(x));
    for(let y=t;y<b.h;y++)b.set(x,y,P.MT1);
    if(rg(x+3)>rg(x-3)+0.8){const d=14+n1(x*0.09)*26;for(let y=t;y<t+d;y++)if(d-(y-t)>4||bay(x,y)<8)b.set(x,y,P.MT2)}}
  const tx=318,tb=Math.round(rg(tx));
  for(let y=tb-34;y<tb+4;y++)for(let x=tx-4;x<=tx+4;x++)if(y>tb-34+((x-tx+4)>5?5:(x-tx+4)>2?2:0))b.set(x,y,P.MT2);
  b.rect(tx-6,tb-18,13,2,P.MT2);b.set(tx-1,tb-26,P.WIN);b.set(tx-1,tb-25,P.WIN);b.set(tx+2,tb-12,P.WIN);
  baseHaze(b,150,200);})();
// 2: 針葉樹の丘
(function(){const L=addLayer(0.16,0.14,2),b=L.buf;
  const ha=x=>170-n1(x*0.018+20)*24-n1(x*0.07)*5, hb=x=>190-n1(x*0.022+40)*16;
  function row(h,col,lit,hmin,hmax,k){
    for(let x=0;x<b.w;x++){const t=Math.round(h(x));for(let y=t;y<b.h;y++)b.set(x,y,col)}
    for(let x=-4;x<b.w+4;x+=3+(hash2(x,k)*5|0)){
      const base=Math.round(h(x))+2,hh=hmin+(hash2(x,k+1)*(hmax-hmin)|0);
      for(let i=0;i<hh;i++){const half=Math.round((i%5)*0.55+i*0.2);
        for(let d=-half;d<=half;d++)b.set(x+d,base-hh+i,d===-half&&half>0?lit:col)}}}
  row(ha,P.PN2,P.PN2,7,15,1);baseHaze(b,172,196);row(hb,P.PN1,P.PN2,12,24,2);baseHaze(b,205,250);})();
// 3: 中景 — 崩れた水道橋と門塔
(function(){const L=addLayer(0.4,0.36,3),b=L.buf;
  const g=x=>203+n1(x*0.03+60)*7;
  const secs=[];for(let x=70;x<b.w-80;){const len=62*(2+(rnd()*4|0))+14;secs.push([x,x+len]);x+=len+50+(rnd()*90|0)}
  for(const s of secs)for(let x=s[0];x<=s[1];x++){
    if(x<s[0]+((hash2(x>>2,90)*5)|0)||x>s[1]-((hash2(x>>2,91)*5)|0))continue;
    for(let y=116;y<130;y++)b.set(x,y,P.ST1);
    const bay_=(x-s[0])%62;
    if(bay_<14){for(let y=130;y<g(x)+3;y++)b.set(x,y,P.ST1)}
    else{const dx=bay_-14-24;for(let y=130;y<156;y++)if(dx*dx+(y-156)*(y-156)>24*24)b.set(x,y,P.ST1)}
  }
  for(const s of secs)for(const ex of [s[0],s[1]])for(let i=0;i<10;i++){const cut=(hash2(ex+i,95)*10)|0;for(let y=116;y<116+cut;y++)b.set(ex+i-5,y,0)}
  const towers=[];for(let i=1;i<secs.length;i+=2){const tx=secs[i][0]-34;towers.push(tx);b.rect(tx,128,30,90,P.ST1);for(let k=0;k<4;k++)b.rect(tx+k*8,123,5,5,P.ST1)}
  stoneTex(b,0,100,b.w-1,230,10,6);
  for(let x=0;x<b.w;x++)for(let y=131;y<134;y++)if(b.get(x,y)===P.ST1&&b.get(x,y-2))b.set(x,y,P.ST0);
  for(const tx of towers){b.rect(tx+8,150,3,6,P.WIN);b.rect(tx+20,168,3,6,P.WIN);b.rect(tx+12,186,3,5,P.INK)}
  moss(b,0,b.w-1,3,0.05);
  for(let x=0;x<b.w;x++){const t=Math.round(g(x));for(let y=t;y<b.h;y++)b.set(x,y,y===t?P.LF2:P.LF1);if(hash2(x>>1,70)>0.6)b.set(x,t-1,P.LF2)}
  for(let i=0,x=40;x<b.w-20;i++,x+=70+(rnd()*40|0)){const t=Math.round(g(x));
    if(i%3===1){b.rect(x-1,t-20,3,22,P.BK0);addClump(L,x-6,t-24,10,-0.12);addClump(L,x+6,t-27,11,-0.06);addClump(L,x,t-36,10,0)}
    else addClump(L,x,t-2,6+(rnd()*4|0),-0.1)}
  baseHaze(b,212,262);})();
// 4: 手前の背景 — 壁の残りと細い木
(function(){const L=addLayer(0.75,0.7,4),b=L.buf;
  const g=x=>208+n1(x*0.04+80)*4;
  for(let x=120;x<b.w-80;x+=150+(rnd()*150|0)){const w=30+(rnd()*36|0),hh=20+(rnd()*28|0);
    for(let i=0;i<=w;i++){const top=Math.round(g(x+i))-hh+((hash2((x+i)>>3,x)*10)|0);for(let y=top;y<g(x+i)+4;y++)b.set(x+i,y,P.ST1)}
    if(w>48){const wx=x+(w>>1),wy=Math.round(g(wx))-hh+18;for(let y=wy-7;y<wy+8;y++)for(let i=-6;i<6;i++)if(i*i+(y-wy)*(y-wy)*0.6<40||y>wy)b.set(wx+i,y,0)}}
  stoneTex(b,0,140,b.w-1,230,12,7);moss(b,0,b.w-1,4,0.07);
  for(let tx=84;tx<b.w-40;tx+=280+(rnd()*140|0)){const t=Math.round(g(tx));
    for(let y=t-96;y<t+3;y++){const hw=2+((y-(t-96))/60|0),cx=tx+Math.round(Math.sin(y*0.045+tx)*2);
      for(let d=-hw;d<=hw;d++)b.set(cx+d,y,d<=-hw?P.BK2:d>=hw-1?P.BK0:P.BK1)}
    const top=t-96;
    for(const c of [[-18,6,13,-0.14],[17,2,14,-0.1],[0,-10,15,-0.04],[-9,-2,12,0.02],[10,-8,12,0.04],[-22,20,9,-0.08],[21,18,9,-0.05]]){
      b.line(tx,top+10,tx+c[0],top+c[1]+4,P.BK0);addClump(L,tx+c[0],top+c[1],c[2],c[3])}}
  for(let x=0;x<b.w;x++){const t=Math.round(g(x));for(let y=t;y<b.h;y++)b.set(x,y,y<t+2?P.LF2:P.LF1);if(hash2(x>>1,71)>0.55)b.set(x,t-1,P.LF3)}
  for(let x=20;x<b.w;x+=70+(rnd()*50|0))addClump(L,x,Math.round(g(x))-3,7+(rnd()*5|0),-0.06);
})();

// 5: 遊ぶ層 — ステージのタイルから地形の絵を起こす
const play={buf:new Buf(WORLD,WORLDH),sx:1,sy:1,lay:5,clumps:[],tufts:[],anchor:'world'};layers.push(play);
const LAMPS=[], POND={x0:26*T,x1:32*T-1,y0:GROUNDY+5,y1:GROUNDY+T-1};
(function(){const b=play.buf,L=LV;
  const cell=(i,j)=>(i<0||i>=L.W)?1:(j<0?0:(j>=L.H?1:(L.t[j*L.W+i]===1?L.mat[j*L.W+i]:0)));
  for(let j=0;j<L.H;j++)for(let i=0;i<L.W;i++){const m=cell(i,j);
    const pond=j===L.GY&&i*T>=POND.x0&&i*T<=POND.x1;
    const c=m===2?P.ST1:m===1?M_EARTH:(j>=L.GY&&!pond?M_BACK:0);if(c)b.rect(i*T,j*T,T,T,c)}
  for(let y=POND.y0;y<=POND.y1;y++)for(let x=POND.x0;x<=POND.x1;x++)b.set(x,y,M_WATER);
  stoneTex(b,0,0,WORLD-1,WORLDH-1,12,6);moss(b,0,WORLD-1,6,0.08);
  // 土：上が空なら草をかぶせ、横が空なら縁を締める
  const surf=[];
  for(let x=0;x<WORLD;x++){let top=-1,above=0;
    for(let y=0;y<WORLDH;y++){const c=b.d[y*WORLD+x];
      if(c!==M_EARTH){top=-1;above=c;continue}
      if(top<0){top=y;b._ab=above}
      const d=y-top,ab=b._ab;let col=P.SO1;
      const k=hash2((x+(y>>2)*3)>>2,y>>1);
      if(k>0.82)col=P.SO2;else if(k<0.15)col=P.SO0;
      if(d>24&&bay(x,y)<(d-24)/16*16)col=P.SO0;
      if(d>40)col=hash2(x>>2,y>>2)>0.9?P.SO1:P.SO0;
      if(ab===0){const dr=4+(hash2(x>>1,5)*5|0);
        if(d===0){col=hash2(x>>1,1)>0.55?P.LF4:P.LF3;surf.push([x,y])}
        else if(d===1)col=hash2(x>>2,2)>0.6?P.LF3:P.LF2;
        else if(d<4)col=P.LF2;else if(d<dr)col=P.LF1;else if(d===dr)col=P.SO0;
      }else if(ab===M_WATER||ab===M_BACK){if(d<2)col=P.SO0}
      const l=b.get(x-1,y),r=b.get(x+1,y);
      if((l===M_BACK||l===0||r===M_BACK||r===0)&&d>3)col=hash2(x,y>>2)>0.7?P.LF1:P.SO0;
      b.d[y*WORLD+x]=col|0x80;       // 仮の印（後で外す）：隣の列の判定に M_EARTH を残すため
    }}
  for(let i=0;i<b.d.length;i++){const c=b.d[i];if(c===M_EARTH)continue;if(c>=0x80&&c<M_EARTH)b.d[i]=c&0x7f}
  // 地面より下の空間（穴の奥）と水
  for(let y=0;y<WORLDH;y++)for(let x=0;x<WORLD;x++){const c=b.d[y*WORLD+x];
    if(c===M_BACK){const k=hash2((x+(y>>2)*3)>>2,y>>1);b.d[y*WORLD+x]=k>0.86?P.SO0:k<0.3?P.INK:P.CAVE;
      if(y<GROUNDY+10&&bay(x,y)<(GROUNDY+10-y)*1.2)b.d[y*WORLD+x]=P.SO0}
    else if(c===M_WATER)b.d[y*WORLD+x]=P.WA1}
  // 埋まった石
  for(let i=0;i<60;i++){const x=(rnd()*WORLD)|0,y=(rnd()*WORLDH)|0,rx=3+(rnd()*4|0),ry=2+(rnd()*2|0);
    let ok=true;for(let j=-ry-3;j<=ry+3&&ok;j++)for(let k=-rx-3;k<=rx+3;k++){const c=b.get(x+k,y+j);if(!(c>=P.SO0&&c<=P.SO2)){ok=false;break}}
    if(ok)for(let j=-ry;j<=ry;j++)for(let k=-rx;k<=rx;k++)if((k/rx)**2+(j/ry)**2<=1)b.set(x+k,y+j,j===-ry?P.ST2:j===ry||k===rx?P.ST0:P.ST1)}
  const surfY=(x,near)=>{for(let y=near-60;y<near+60;y++){const c=b.get(x,y);if(c&&b.get(x,y-1)===0)return y}return near};
  // 奥の大樹
  function tree(tx,near,hgt,baseW,cl){
    const t=surfY(tx,near)+3,top=t-hgt;
    for(let y=top;y<t;y++){const u=(y-top)/(t-top);let hw=Math.round(3+(baseW-3)*u*u+(u>0.9?(u-0.9)*36:0));
      const cx=tx+Math.round(Math.sin(y*0.05)*2);
      for(let d=-hw;d<=hw;d++){let c=P.BK1;const k=hash2((cx+d)>>1,y>>2);
        if(k>0.72)c=P.BK0;else if(k<0.1)c=P.BK2;if(d<=-hw+1)c=P.BK2;if(d>=hw-Math.max(1,hw*0.45|0))c=P.BK0;
        if(!isStone(b.get(cx+d,y)))b.set(cx+d,y,c)}}
    for(const s of [-1,1]){b.line(tx+s*baseW,t-6,tx+s*(baseW+9),t-1,P.BK0);b.line(tx+s*baseW,t-5,tx+s*(baseW+7),t-1,P.BK1)}
    for(const c of cl)for(let k=0;k<2;k++)b.line(tx+k,top+8,tx+c[0]+k,top+c[1]+6,c[3]<0?P.BK0:P.BK1);
    for(const c of cl)addClump(play,tx+c[0],top+c[1],c[2],c[3]);
  }
  const BIG=[[-36,-12,20,-0.2],[40,-18,22,-0.18],[0,-34,24,-0.14],[-60,8,14,-0.2],[64,4,15,-0.16],[-18,-22,18,-0.02],[20,-26,19,0],[-46,-4,15,0.02],[46,-6,16,0.04],[0,-8,17,0.02],[0,-48,16,0.08],[-28,-42,14,0.08],[30,-44,14,0.1]];
  const SMALL=[[-22,-8,15,-0.16],[20,-12,16,-0.12],[0,-24,17,-0.04],[-12,-2,12,0.04],[14,-4,12,0.06],[0,-36,11,0.1]];
  tree(19*T,GROUNDY,118,10,BIG);tree(42*T,GROUNDY,96,7,SMALL);tree(78*T+8,GROUNDY,122,10,BIG);
  tree(98*T,LV.UY*T,100,8,SMALL);tree(107*T,LV.UY*T,118,10,BIG);
  // 街灯
  function lamp(lx,near){const lb=surfY(lx,near);
    b.rect(lx,lb-32,2,33,P.INK);b.set(lx+1,lb-20,P.ST0);b.rect(lx-1,lb-1,4,2,P.ST0);
    b.line(lx,lb-32,lx+6,lb-30,P.INK);b.set(lx+7,lb-29,P.INK);
    b.rect(lx+5,lb-28,5,6,P.INK);b.rect(lx+6,lb-27,3,4,P.LAMP);b.set(lx+7,lb-22,P.INK);
    LAMPS.push({x:lx+7,y:lb-25})}
  lamp(23*T+4,GROUNDY);lamp(57*T,GROUNDY);lamp(70*T,GROUNDY-7*T);lamp(89*T+4,GROUNDY);lamp(94*T+8,LV.UY*T);
  // 茂み、草、花
  for(let i=0;i<26;i++){const s=surf[(rnd()*surf.length)|0];addClump(play,s[0],s[1]-3,5+(rnd()*4|0),0)}
  for(let i=0;i<420;i++){const s=surf[(rnd()*surf.length)|0],fl=rnd()<0.2;
    play.tufts.push({x:s[0],y:s[1],h:fl?4+(rnd()*3|0):2+(rnd()*4|0),lean:(rnd()*3|0)-1,fl:fl?(rnd()<0.5?P.FL1:P.FL2):0,ph:(rnd()*4)|0})}
})();

// 6: 最前面の影（上端の枝葉と、下端のシダ）
(function(){const L=addLayer(1.3,1.2,6,96,'top'),b=L.buf;
  for(let x=140;x<b.w-40;x+=190+(rnd()*200|0)){const r=17+(rnd()*10|0),y=-8+(rnd()*10|0);
    addClump(L,x,y,r,-0.1);if(rnd()<0.6)addClump(L,x+r,y-4,r-6,-0.1);
    for(let k=0;k<3;k++){const vx=x-r+(rnd()*r*2)|0,len=14+(rnd()*34|0);
      for(let i=0;i<len;i++){b.set(vx+Math.round(Math.sin(i*0.2)*1.5),y+8+i,P.LF0);if(i%4===2)b.rect(vx+((i>>2)&1?1:-2),y+8+i,2,2,P.LF1)}}}
})();
(function(){const L=addLayer(1.3,1.2,6,60,'bottom'),b=L.buf;
  function fern(x,y,len,dir){
    for(let i=0;i<len;i++){const u=i/len,px=x+dir*i*0.75,py=y-Math.sin(u*1.45)*len*0.8;
      b.set(px,py,P.LF0);b.set(px,py+1,P.LF0);
      if(i%2===0&&i>2){const l=Math.round((1-Math.abs(u-0.45))*7);for(let k=1;k<=l;k++){b.set(px-dir*k*0.5,py+k,P.LF1);b.set(px+dir*k*0.3,py-k*0.8,P.LF1)}}}}
  for(let cx=110;cx<b.w-30;cx+=170+(rnd()*120|0)){const n=4+(rnd()*3|0);for(let i=0;i<n;i++)fern(cx+(rnd()*36-18),b.h+2,22+rnd()*22,rnd()<0.5?-1:1)}
})();

// ---- 敵の絵（番号の小さな板。光る所は琥珀色） ----
const SPR={};
(function(){
  // 標的：藁を巻いた杭に古い兜
  const d=new Buf(17,31);
  d.rect(4,28,9,3,P.ST1);d.rect(4,28,9,1,P.ST2);d.rect(11,29,2,2,P.ST0);
  for(let y=8;y<28;y++){d.set(7,y,P.WD1);d.set(8,y,P.WD1);d.set(9,y,P.WD0)}
  d.rect(1,12,15,2,P.WD1);d.rect(1,13,15,1,P.WD0);d.rect(0,11,2,4,P.SO2);d.rect(15,11,2,4,P.SO2);
  for(let y=-7;y<=7;y++)for(let x=-5;x<=5;x++)if((x/5.4)**2+(y/7.4)**2<=1){
    let c=hash2(x>>1,y)>0.6?P.WD1:P.BK2;if(x>=3)c=P.BK1;if(x<=-4)c=P.WD1;d.set(8+x,19+y,c)}
  d.rect(3,15,11,1,P.WD0);d.rect(3,23,11,1,P.WD0);
  for(const q of [[7,18],[8,18],[9,18],[7,19],[9,19],[7,20],[8,20],[9,20]])d.set(q[0],q[1],P.AMB);d.set(8,19,P.AMD);
  for(let y=-4;y<=3;y++)for(let x=-4;x<=4;x++)if(x*x+y*y<=18)d.set(8+x,5+y,y<-1?(x<1?P.ST3:P.ST2):x>2?P.ST0:P.ST1);
  d.rect(4,6,9,1,P.ST0);d.rect(6,7,5,2,P.INK);d.set(8,0,P.ST2);
  SPR.dummy=[d];
  // 這う番兵：苔むした石の甲羅に琥珀の目（右向きで描き、左向きは反転）
  SPR.patrol=[0,1].map(fr=>{const b=new Buf(21,17);
    for(let x=-9;x<=9;x++){const top=13-Math.round(Math.sqrt(1-(x/9.6)**2)*12);
      for(let y=top;y<=13;y++){let c=P.ST1;const u=(y-top);
        if(u<2&&x<4)c=P.ST2;if(u===0&&x<0)c=P.ST3;if(x>5||y>11)c=P.ST0;
        if((x+30)%6===0&&u>1&&hash2(x,y>>1)>0.3)c=P.ST0;
        b.set(10+x,y,c)}}
    for(let x=-6;x<=2;x++)if(hash2(x>>1,40)>0.4){b.set(10+x,13-Math.round(Math.sqrt(1-(x/9.6)**2)*12),P.LF2);if(hash2(x,41)>0.5)b.set(10+x,12-Math.round(Math.sqrt(1-(x/9.6)**2)*12),P.LF3)}
    b.rect(14,7,4,4,P.INK);b.rect(15,8,2,2,P.AMB);b.set(16,8,P.EYE);
    b.set(20,11,P.INK);b.set(20,12,P.ST0);
    const legs=fr?[[3,14,2],[9,14,3],[15,14,2]]:[[4,14,3],[10,14,2],[16,14,3]];
    for(const l of legs){b.rect(l[0],l[1],2,l[2],P.INK);b.set(l[0]+(fr?1:0),l[1]+l[2]-1,P.ST0)}
    return b});
  // 中継点の石碑
  const c=new Buf(9,18);c.rect(1,3,7,15,P.ST1);c.rect(2,1,5,2,P.ST1);c.rect(0,16,9,2,P.ST1);
  for(let y=0;y<18;y++)for(let x=0;x<9;x++)if(c.get(x,y)){if(!c.get(x,y-1))c.set(x,y,P.ST3);else if(!c.get(x+1,y))c.set(x,y,P.ST0);else if(!c.get(x-1,y))c.set(x,y,P.ST2)}
  SPR.check=c;
})();

// ============================================================
//  画面
// ============================================================
const POST={on:true,bloom:true,dof:true,dofFront:false,soft:true,fog:true,grade:true,fx:true,ok:false,lights:[],waves:[],ca:0,haze:[0.5,0.5,0.5],cx:0,cy:0};
let W=480,H=270,N=W*H,REF=194,fbI,fbL,lit,out;
let aux=null;
function alloc(){N=W*H;REF=Math.round(H*0.72);fbI=new Uint8Array(N);fbL=new Uint8Array(N);lit=new Uint8Array(N);out=new Uint32Array(N);aux=new Uint32Array(N)}
alloc();
const LUT=[0,1,2,3,4].map(()=>new Uint32Array(7*NPAL));
const HAZEAMT=[0,0.72,0.42,0.26,0.10,0,0], LITAMT=[0,0,0,0,0.5,1,0];
let nightness=0,lutTod=-1;
const EMIPACK=new Uint32Array(NPAL);                 // 後処理用：光る色の「にじみに渡す色」（番号ごと）
function buildLUT(tod){
  if(tod===lutTod)return;lutTod=tod;
  const a=Math.floor(tod)%4,bb=(a+1)%4,f=tod-Math.floor(tod),s=f*f*(3-2*f);
  nightness=NIGHTNESS[a]+(NIGHTNESS[bb]-NIGHTNESS[a])*s;
  const pal=[];for(let i=0;i<NPAL;i++)pal.push(mix(PALG[a][i],PALG[bb][i],s));
  const haze=pal[P.HAZE],ink=pal[P.INK],cool=Math.max(0.4,nightness);
  const pack=c=>(0xff000000|(clamp(c[2],0,255)<<16)|(clamp(c[1],0,255)<<8)|clamp(c[0],0,255))>>>0;
  {const E={};E[P.BLW]=0.42;E[P.BL1]=0.7;E[P.BL2]=0.85;E[P.BL3]=0.6;E[P.SBW]=0.21;E[P.SB1]=0.35;E[P.SB2]=0.42;E[P.SB3]=0.3;E[P.AMB]=1;E[P.FLY]=1;E[P.EYE]=0.55;E[P.SUN]=0.45;
    E[P.LAMP]=nightness;E[P.WIN]=nightness*0.8;E[P.WA2]=0.12;
    for(let i=0;i<NPAL;i++){const e=E[i]||0,c=pal[i];EMIPACK[i]=e?(((c[2]*e)&255)<<16|((c[1]*e)&255)<<8|((c[0]*e)&255))>>>0:0}
    POST.haze=[haze[0]/255,haze[1]/255,haze[2]/255]}
  for(let lay=0;lay<7;lay++)for(let i=0;i<NPAL;i++){
    let c=lay===6?mix(pal[i],ink,0.8):mix(pal[i],haze,HAZEAMT[lay]);
    if(i===P.HAZE)c=haze;
    const k=lay*NPAL+i;LUT[0][k]=pack(c);
    if(EMIT.includes(i)&&lay===5){for(let v=1;v<5;v++)LUT[v][k]=pack(c);continue}
    if(lay>=4&&lay<6){
      const warm=mix(DAY[i],[255,196,110],0.3),kw=LITAMT[lay]*nightness;
      LUT[1][k]=pack(mix(c,warm,0.5*kw));LUT[2][k]=pack(mix(c,warm,0.92*kw));
      const cl=mix(DAY[i],[130,225,255],0.42),kc=LITAMT[lay]*cool;     // 刃の光（昼でも少し効く）
      LUT[3][k]=pack(mix(c,cl,0.42*kc));LUT[4][k]=pack(mix(c,cl,0.85*kc));
    }else{const kk=lay===6?0:1;
      LUT[1][k]=pack(mix(c,[255,200,120],0.10*nightness*kk));LUT[2][k]=pack(mix(c,[255,200,120],0.22*nightness*kk));
      LUT[3][k]=pack(mix(c,[130,225,255],0.06*cool*kk));LUT[4][k]=pack(mix(c,[130,225,255],0.14*cool*kk))}
  }
}
function put(x,y,c,lay){if(x>=0&&y>=0&&x<W&&y<H){const p=y*W+x;fbI[p]=c;fbL[p]=lay}}
function lineFB(x0,y0,x1,y1,c,lay){x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
  const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy,n=0;
  for(;n<200;n++){put(x0,y0,c,lay);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}}
function spriteFB(buf,x,y,lay,flip,mono){const w=buf.w,h=buf.h,d=buf.d;
  for(let j=0;j<h;j++){const Y=y+j;if(Y<0||Y>=H)continue;for(let i=0;i<w;i++){const c=d[j*w+(flip?w-1-i:i)];if(!c)continue;const X=x+i;if(X<0||X>=W)continue;const p=Y*W+X;fbI[p]=mono||c;fbL[p]=lay}}}
function compLayer(L,ox,oy,repeat){const b=L.buf,w=b.w,d=b.d,lay=L.lay,bh=b.h;
  for(let y=0;y<H;y++){let ly=y-oy;if(ly<0)continue;if(ly>=bh){if(!repeat)break;ly=bh-1}
    const r=ly*w+ox,p=y*W;for(let x=0;x<W;x++){const c=d[r+x];if(c){fbI[p+x]=c;fbL[p+x]=lay}}}}
function addLight(sx,sy,r1,r2,r3,base){
  if(POST.lights.length<12)POST.lights.push(sx,sy,r3,base);
  for(let y=Math.max(0,sy-r3);y<=Math.min(H-1,sy+r3);y++)for(let x=Math.max(0,sx-r3);x<=Math.min(W-1,sx+r3);x++){
    const d=Math.hypot(x-sx,(y-sy)*1.1);if(d>r3)continue;
    let v;const b=bay(x,y);
    if(d<r1)v=2;else if(d<r2)v=(r2-d)/(r2-r1)*16>b+4?2:1;else v=(r3-d)/(r3-r2)*16>b?1:0;
    if(!v)continue;v+=base;const p=y*W+x;if(v>lit[p])lit[p]=v}}
function windAmp(t,x){const g=Math.sin(t*0.45-x*0.006)+0.6*Math.sin(t*0.19-x*0.0023+1.3);return g<0.15?0:g<0.95?1:g<1.35?2:3}
const LOOP=[[0,0],[1,0],[1,1],[0,1]];
function sway(t,x,ph){const a=windAmp(t,x);if(!a)return LOOP[0];const p=(Math.floor((t-x*0.004)*10)+ph)&3;return [LOOP[p][0]*a,LOOP[p][1]]}

// ============================================================
//  主人公：骨組み → ドット
// ============================================================
// 振りの角度（0=前、負=上）と届く距離。当たり判定の持続に合わせて、出だしが速く終わりが粘る
const SWEEP={s1:[-2.2,0.95,31],s2:[1.25,-1.95,34],s3:[-2.75,1.3,43],air:[-2.45,1.35,37],dash:[-1.0,0.6,43],wall:[-2.2,1.0,33],charge:[-3.05,1.5,53]};
const R={t:0,parts:[],shake:0,cam:{x:0,y:0}};let ACT=[];
function sweepAngle(atk){const a=ATK[atk.id],sw=SWEEP[atk.id],u=clamp((atk.f-a.act[0]+1)/(a.act[1]-a.act[0]-1),0,1);
  return{ang:lerp(sw[0],sw[1],1-Math.pow(1-u,3)),u,from:sw[0],reach:sw[2]}}
function ik(ax,ay,bx,by,l1,l2,bend){let dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy)||0.001;const max=l1+l2-0.02;
  if(d>max){bx=ax+dx/d*max;by=ay+dy/d*max;dx=bx-ax;dy=by-ay;d=max}
  const a=Math.atan2(dy,dx),k=Math.acos(clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1));
  return[ax+Math.cos(a-bend*k)*l1,ay+Math.sin(a-bend*k)*l1,bx,by]}
function skeleton(h){
  let hipX=0,hipY=-13,lean=0.02,f1=[2.8,0],f2=[-2.6,0],aF=1.45,aB=1.8,head=0,el=0.3;
  const th=h.phase;
  switch(h.kind){
    case'idle':hipY+=Math.sin(h.t*0.07)*0.4;aF=1.5+Math.sin(h.t*0.07)*0.04;break;
    case'run':{const ft=a=>[Math.sin(a)*7,-Math.max(0,Math.cos(a))*5];f1=ft(th);f2=ft(th+Math.PI);
      hipY=-12.2-Math.abs(Math.cos(th))*1.0;lean=0.26;aF=1.75-Math.sin(th)*0.95;aB=1.75+Math.sin(th)*0.95;el=0.75;break}
    case'dash':hipY=-8.6;hipX=-1;lean=0.86;f1=[8,0];f2=[-11,-1];aF=2.95;aB=3.1;head=-0.5;break;
    case'airdash':hipY=-9.5;hipX=-1;lean=0.8;f1=[7,-3];f2=[-10.5,-2.5];aF=2.95;aB=3.1;head=-0.5;break;
    case'rise':lean=0.08;f1=[2.6,-6.2];f2=[-3.6,-1];aF=0.9;aB=2.5;el=0.6;break;
    case'fall':lean=-0.05;f1=[3.6,-2.6];f2=[-2.6,0.4];aF=-0.35;aB=3.6;break;
    case'slide':hipX=-1.6;lean=-0.14;f1=[-3.2,-0.5];f2=[-4.6,-7];aF=1.25;aB=4.0;head=0.25;break;
    case'hurt':case'dead':lean=-0.42;f1=[3,-2.5];f2=[-3.5,0];aF=-0.7;aB=3.7;head=-0.3;break;
  }
  // フードの男だけの姿勢（見た目だけ。v0.1.5 で一通り変えたうち、好評だったジャンプと落下だけを残した。攻撃・走り・着地は今の主人公と同じ）
  let hdx=0.6;      // 頭を肩より前に出す量
  if(h.look){
    if(h.kind==='idle'&&!h.atk){lean=-0.04;hdx=-0.3;hipY+=0.5;f1=[4.2,0];f2=[-3.8,0];aF=1.28+Math.sin(h.t*0.07)*0.03;aB=1.72;el=0.38}      // 立ち：胸を張り、頭を肩の真上に、足を開いて腰を少し落とす。腕は体から少し離す
    else if(h.kind==='rise'){lean=0.16;f1=[2.6,-6.6];f2=[-1,-5.2];aF=2.25;aB=2.7;el=0.2}            // 両膝を畳んで上がる
    else if(h.kind==='fall'){lean=0.04;f1=[3.4,-1.4];f2=[-3.6,-0.4];aF=0.2;aB=2.95;el=0.1}}    // 落下で両腕を広げる
  if(h.land>0&&h.kind!=='dash'){hipY+=h.land*0.5;f1[0]+=1;f2[0]-=1}
  let blade=null;
  if(h.atk){
    const a=ATK[h.atk.id],sw=sweepAngle(h.atk),wind=clamp(h.atk.f/Math.max(1,a.act[0]),0,1);
    aF=sw.ang;blade={ang:sw.ang,reach:sw.reach};el=0.12;
    const swing=(sw.u-0.5)*(h.atk.id==='s2'?-1:1);
    lean+=0.1+swing*0.34*wind;aB=2.6-swing*0.7;
    if(h.look&&h.atk.id==='dash'){      // フードの男のダッシュ斬りは「突き」（見た目だけ。当たり判定は低くて前に長い箱なので、突きの形のほうが合う）
      const e=1-Math.pow(1-sw.u,3),pull=1-wind;          // 出だしで腕を引き、当たり判定が出る所で一気に伸ばす
      aF=0.1+pull*0.5;el=0.04+pull*0.9;aB=2.95;lean+=0.12*e-swing*0.34*wind;blade={ang:0.07,reach:lerp(26,sw.reach+3,e),thrust:true}}
    if(h.kind==='idle'||h.kind==='run'){const big=a.heavy?1:0;
      f1=[5.6+big*2+sw.u*1.2,0];f2=[-5-big*1.5,0];hipY=-11.4+big*0.8;hipX=0.6+sw.u*(big?3:1.4)}
    else if(h.kind==='rise'||h.kind==='fall'){f1=[3.2,-5];f2=[-3.4,-2.6]}
  }else if(h.charge>12&&h.kind!=='hurt'&&h.kind!=='dead'){aF=2.35;blade={ang:2.6,reach:24,held:true}}
  const sh=[hipX+Math.sin(lean)*10,hipY-Math.cos(lean)*10];
  const hd=[sh[0]+Math.sin(lean+head)*5.2+hdx,sh[1]-Math.cos(lean+head)*5.2];
  const legF=ik(hipX+0.9,hipY,f1[0],f1[1],6.9,6.9,1),legB=ik(hipX-0.9,hipY,f2[0],f2[1],6.9,6.9,1);
  const arm=(ang,l)=>[sh[0]+Math.cos(ang+el)*4.8*l,sh[1]+Math.sin(ang+el)*4.8*l,sh[0]+Math.cos(ang)*9.2*l,sh[1]+Math.sin(ang)*9.2*l];
  return{hipX,hipY,sh,hd,legF,legB,armF:arm(aF,1),armB:arm(aB,0.95),blade,lean};
}
// 3頭身寄りの版：体は32px版のまま、頭だけ13pxにして目を描く（全身 約36px）
const HEAD3=["....LLLLL....","..LLLLLLLLH..",".LLLHHLLLHHH.",".LHHHHHHHHHHH","hHHHHHHHHHHHH","hHHHHHHSHHSH.","hHHHHHSSEESS.","hHHHHHSSIESSS","hhHHHHSSIWSS.",".hHHHHSSSSSS.",".hhHHLsSSMS..","..hHH.sSSS...","...hH........"];
function headPos(A,sk){return A.big?[sk.sh[0]+(sk.hd[0]-sk.sh[0])*1.4,sk.sh[1]+(sk.hd[1]-sk.sh[1])*1.4]:sk.hd}
// ポニーテール（紐の物理）
function mkChain(n,seg){return{n,seg,init:false,p:Array.from({length:n},()=>({x:0,y:0,px:0,py:0}))}}
R.bangs=false;R.eye=5;
const EYES=['出す','房の間から','前髪の影','隠して光らせる','隠す','房の間・目は影色'],EYE_ORDER=[0,1,5,2,3,4];
// 役者：主人公1人ぶんの見た目の状態（S は描く大きさ。1=約32px、1.5=約48px）
function mkActor(S,ox){return{S,ox:ox||0,pony:mkChain(8,2.3*S),tailA:mkChain(5,2.3),tailB:mkChain(5,2.1),chest:{x:0,y:0,vx:0,vy:0,ox:0,oy:0,init:false},arcs:[],ghosts:[],phase:0,lastX:0,landT:0,pose:null}}
function simChain(ch,ax,ay,g,wind,floor){const p=ch.p;
  if(!ch.init){ch.init=true;for(let i=0;i<ch.n;i++){p[i].x=p[i].px=ax;p[i].y=p[i].py=ay+i*ch.seg}}
  p[0].x=ax;p[0].y=ay;
  for(let i=1;i<ch.n;i++){const q=p[i],vx=(q.x-q.px)*0.86,vy=(q.y-q.py)*0.86;q.px=q.x;q.py=q.y;q.x+=vx+wind;q.y+=vy+g}
  for(let k=0;k<3;k++)for(let i=1;i<ch.n;i++){const a=p[i-1],b=p[i];let dx=b.x-a.x,dy=b.y-a.y;const d=Math.hypot(dx,dy)||0.001,e=(d-ch.seg)/d;b.x-=dx*e;b.y-=dy*e;if(b.y>floor)b.y=floor}
}
// 大きい頭身のキャラ（js/chibi.js）。見比べ compare/chibi.html でだけ使う
const CH=((VIEWER==='chibi'||VIEWER==='chibieyes')&&window.PixelChibi)?window.PixelChibi({P,put,addLight,mkChain,simChain,W:()=>W}):null;
function chibiStep(){const p=ACT[0][1].p;
  for(const c of CH.list){
    if(c.kind==='hero'){const dx=p.x-34-c.x;      // 32px の主人公の左隣へ、歩いてついていく
      if(Math.abs(dx)>(c.walk?1:7)){c.walk=1;c.face=dx>0?1:-1;c.x+=clamp(dx,-1,1)}else{c.walk=0;c.face=p.face}}
    else if(!c.fixed)c.face=NPC.face;
    CH.step(c,simT,windAmp(simT,c.x))}}
const S3=[[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1]],S2=[[0,0],[1,0],[0,1],[1,1]],S1=[[0,0]];
function drawHero(A,h,cx,cy,mode,gk){      // mode 0:通常 1:残像（市松で水色） 2:白く光る
  if(A.S>1)return drawHeroBig(A,h,cx,cy,mode,gk);
  if(A.look)return drawHood(A,h,cx,cy,mode,gk);
  const pony=A.pony;
  const sk=skeleton(h),f=h.face,X0=Math.round(h.x)-cx,Y0=Math.round(h.y)-cy-1;
  const pen=(lx,ly,c)=>{const x=X0+f*lx,y=Y0+ly;if(mode===1){if(((x+y)&1)&&bay(x,y)<gk)put(x,y,P.BL3,5)}else put(x,y,mode===2?P.BLW:c,5)};
  const seg=(x0,y0,x1,y1,st,c,c2,cut)=>{x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
    const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy,n=0;const tot=Math.max(dx,-dy)||1;
    for(;n<60;n++){const col=(c2&&n/tot>=cut)?c2:c;for(const o of st)pen(x0+o[0],y0+o[1],col);
      if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}};
  const r=Math.round,hx=r(sk.hipX),hy=r(sk.hipY),sx=r(sk.sh[0]),sy=r(sk.sh[1]),hp=headPos(A,sk),kx=sx+r(hp[0]-sk.sh[0]),ky=sy+r(hp[1]-sk.sh[1])+(A.big?0:1);      // 頭は「丸めた肩」からの決まった距離に置く（別々に丸めると、待機の呼吸で首が 2px と 3px を行き来する）。32px 版は首を 1px 短く（v0.1.3。night-street で見つけて直したもの）
  // 奥の腕と脚
  seg(sx,sy,sk.armB[0],sk.armB[1],S2,P.CK0);seg(sk.armB[0],sk.armB[1],sk.armB[2],sk.armB[3],S2,P.NV0);pen(r(sk.armB[2]),r(sk.armB[3]),P.SK0);
  seg(hx-1,hy,sk.legB[0],sk.legB[1],S3,P.NV0);seg(sk.legB[0],sk.legB[1],sk.legB[2],sk.legB[3]-1,S3,P.NV0,P.CK0,0.45);
  {const fx=r(sk.legB[2]),fy=r(sk.legB[3]);for(let i=0;i<=2;i++){pen(fx+i,fy,P.CK0);if(i<2)pen(fx+i,fy-1,P.CK0)}}
  // 髪の尾（世界の座標で持つので pen を通さない）
  if(mode!==1){const pp=pony.p;for(let i=1;i<pony.n;i++){const c=mode===2?P.BLW:i>5?P.HR2:P.HR1;
    lineFB(pp[i-1].x-cx,pp[i-1].y-cy,pp[i].x-cx,pp[i].y-cy,c,5);
    if(i<6)lineFB(pp[i-1].x-cx,pp[i-1].y-cy+1,pp[i].x-cx,pp[i].y-cy+1,mode===2?P.BLW:P.HR0,5)}}
  // 首、胴（下はスーツ、上は短い上着）
  seg(sx,sy,kx,ky,S2,P.SK0);
  {const n=Math.max(Math.abs(sx-hx),Math.abs(sy-hy))||1;
    for(let i=0;i<=n;i++){const u=i/n,x=r(lerp(hx,sx,u)),y=r(lerp(hy-1,sy+1,u)),top=u>0.4;
      for(let d=-2;d<=2;d++){let c=top?P.CK1:P.NV1;if(d===2)c=top?P.CK2:P.NV2;if(d===-2)c=top?P.CK0:P.NV0;pen(x+d,y,c)}
      if(Math.abs(u-0.4)<0.5/n)for(let d=-2;d<=2;d++)pen(x+d,y,P.INK)}}
  for(let j=-1;j<=1;j++)for(let d=-2;d<=2;d++)pen(hx+d,hy+j,d===-2?P.NV0:P.NV1);
  {// 胸：胴の線の上に別の形で置き、ばねで遅れて揺らす
    const bx=r(lerp(sk.hipX,sk.sh[0],0.7)),by=r(lerp(sk.hipY-1,sk.sh[1]+1,0.7)),ox=mode===1?0:A.chest.ox*f,oy=mode===1?0:A.chest.oy;
    const SH=[[3,-2,P.CK2],[4,-2,P.CK2],[3,-1,P.CK2],[4,-1,P.CK2],[5,-1,P.CK2],[3,0,P.CK1],[4,0,P.CK2],[5,0,P.CK2],[3,1,P.CK1],[4,1,P.CK1],[5,1,P.CK1],[3,2,P.CK0],[4,2,P.CK0]];
    for(const q of SH)pen(bx+q[0]+ox,by+q[1]+oy,q[2])}
  // 手前の脚（腿に水色のライン）とブーツ
  seg(hx+1,hy,sk.legF[0],sk.legF[1],S3,P.NV1);seg(hx+1,hy,sk.legF[0],sk.legF[1],S1,P.BL2);
  seg(sk.legF[0],sk.legF[1],sk.legF[2],sk.legF[3]-1,S3,P.NV1,P.CK1,0.45);
  {const fx=r(sk.legF[2]),fy=r(sk.legF[3]);for(let i=-1;i<=3;i++){pen(fx+i,fy,i===3?P.CK2:P.CK1);if(i<3)pen(fx+i,fy-1,P.CK2)}pen(fx-1,fy,P.CK0)}
  if(A.big){const C={L:P.HR2,H:P.HR1,h:P.HR0,S:P.SK1,s:P.SK0,E:P.INK,I:P.NV2,W:P.HR2,M:P.SK0};
    for(let j=0;j<13;j++)for(let i=0;i<13;i++){const ch=HEAD3[j][i];if(ch!=='.')pen(kx+i-6,ky+j-6,C[ch])}
    pen(kx-7,ky-3,P.SC1);pen(kx-6,ky-4,P.SC1);pen(kx-7,ky-2,P.SC2)}
  else{
  // 頭：銀の髪、顔は前側だけ肌
  for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){if(dx*dx+dy*dy>11)continue;
    let c=P.HR1;if(dy<=-2&&dx<=1||dy===-3)c=P.HR2;if(dx<=-2&&dy>=1)c=P.HR0;
    if(dx>=0&&dy>=0)c=dy===3?P.SK0:P.SK1;if(dx===3&&dy===-1)c=P.SK1;
    pen(kx+dx,ky+dy,c)}
  {const e=A.eye===undefined?R.eye:A.eye;      // 目の見せ方：0 出す 1 房の間 2 前髪の影 3 隠して光らせる 4 隠す 5 房の間（目は顔の影色）
    if(e===0)pen(kx+2,ky,P.INK);
    else if(e===1||e===5){pen(kx+2,ky,e===5?P.SK0:P.INK);pen(kx+3,ky-1,P.HR1);pen(kx+3,ky,P.HR1);pen(kx+3,ky+1,P.HR0)}
    else if(e===2){pen(kx+1,ky,P.HR0);pen(kx+2,ky,P.NV2);pen(kx+3,ky,P.HR0);pen(kx+3,ky-1,P.HR1)}
    else{pen(kx+1,ky,P.HR0);pen(kx+2,ky,e===3?P.BL2:P.HR1);pen(kx+3,ky,P.HR1);pen(kx+3,ky-1,P.HR1);pen(kx+2,ky+1,P.HR0)}}
  pen(kx+2,ky-1,P.HR1);pen(kx+1,ky-1,P.HR1);pen(kx,ky,P.HR1);pen(kx,ky+1,P.HR1);pen(kx-1,ky+2,P.HR1);
  pen(kx-3,ky-2,P.SC1);pen(kx-4,ky-2,P.SC1);                                   // 髪留め
  }
  // 手前の腕（上腕に赤い腕章）
  seg(sx,sy,sk.armF[0],sk.armF[1],S2,P.CK1,P.SC1,0.55);seg(sk.armF[0],sk.armF[1],sk.armF[2],sk.armF[3],S2,P.NV1);
  {const ax=r(sk.armF[2]),ay=r(sk.armF[3]);for(const o of S2)pen(ax+o[0],ay+o[1],P.SK1)}
  // 刃
  let tip=null;
  if(sk.blade&&mode!==1){const b=sk.blade,ax=sk.armF[2],ay=sk.armF[3],tx=sk.sh[0]+Math.cos(b.ang)*b.reach,ty=sk.sh[1]+Math.sin(b.ang)*b.reach;
    seg(ax,ay,tx,ty,S3,b.held?P.SB3:P.SB2);seg(ax,ay,tx,ty,S2,b.held?P.SB2:P.SB1);seg(ax,ay,tx,ty,S1,b.held?P.SB1:P.SBW);
    tip=[X0+f*r((ax+tx)/2),Y0+r((ay+ty)/2),b.held];}
  return{sk,tip};
}
// ---- フードの男（約32px）。骨組みと動きは今の主人公と同じで、置くドットだけが違う ----
// 見分けの印：前に突き出たフードのつば（目の代わりの「前に出る形」）、腰の後ろに垂れる裾2枚（紐の物理）、腰の帯と前に垂れる結び、手前の腕の籠手
const HOOD=["...LLL...","..LLLLL..",".HHLLLLL.",".hHHHLLLL",".hHHHFFS.",".hHHHfSS.","..hHHsS..","..hhH...."];
const LOOKS={      // どちらも白いローブ・濃紺の服・赤い帯・茶の籠手とブーツ。違いは、袖・帯の垂れ・裾の長さ・腿のベルト
  white:{r0:P.CK0,r1:P.CK1,r2:P.CK2,i0:P.NV0,i1:P.NV1,sash:P.SC1,sash2:P.SC2,b0:P.BK0,b1:P.LTH,gl:P.LTH,sashLen:7,sleeve:'wide',tn:5},      // ファンタジー風：広い袖、前に長く垂れる帯、長い裾
  modern:{r0:P.CK0,r1:P.CK1,r2:P.CK2,i0:P.NV0,i1:P.NV1,sash:P.SC1,sash2:P.SC2,b0:P.BK0,b1:P.LTH,gl:P.LTH,sashLen:3,sleeve:'rolled',tn:4,strap:true}};   // 現代風：まくった袖（前腕は素肌と籠手）、短い結び、やや短い裾、腿のベルト
function drawHood(A,h,cx,cy,mode,gk){
  const K=LOOKS[A.look],sk=skeleton(h),f=h.face,X0=Math.round(h.x)-cx,Y0=Math.round(h.y)-cy-1;
  const pen=(lx,ly,c)=>{const x=X0+f*lx,y=Y0+ly;if(mode===1){if(((x+y)&1)&&bay(x,y)<gk)put(x,y,P.BL3,5)}else put(x,y,mode===2?P.BLW:c,5)};
  const seg=(x0,y0,x1,y1,st,c,c2,cut)=>{x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
    const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy,n=0;const tot=Math.max(dx,-dy)||1;
    for(;n<60;n++){const col=(c2&&n/tot>=cut)?c2:c;for(const o of st)pen(x0+o[0],y0+o[1],col);
      if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}};
  const r=Math.round,hx=r(sk.hipX),hy=r(sk.hipY),sx=r(sk.sh[0]),sy=r(sk.sh[1]),kx=sx+r(sk.hd[0]-sk.sh[0]),ky=sy+r(sk.hd[1]-sk.sh[1])+1;   // 頭は「丸めた肩」からの決まった距離（首の件と同じ置き方）
  // 裾（世界の座標で持つので pen を通さない）。w：付け根の幅
  // 線ではなく四角い判を並べて、布の幅を出す（線だと紐に見えた）。後ろ側と下側の縁は暗い色
  const tail=(ch,c,edge,w)=>{if(mode===1)return;const pp=ch.p;for(let i=1;i<K.tn;i++){const ww=i>K.tn-3?w-1:w,ax=Math.round(pp[i-1].x)-cx,ay=Math.round(pp[i-1].y)-cy,bx=Math.round(pp[i].x)-cx,by=Math.round(pp[i].y)-cy,n=Math.max(Math.abs(bx-ax),Math.abs(by-ay))||1;
    for(let j=0;j<=n;j++){const x=Math.round(ax+(bx-ax)*j/n),y=Math.round(ay+(by-ay)*j/n);
      for(let u=0;u<ww;u++)for(let v=0;v<ww;v++)put(x-f*u,y+v,mode===2?P.BLW:(u===ww-1||(v===ww-1&&ww>2)?edge:c),5)}}};
  // 奥の腕、奥の裾、奥の脚
  seg(sx,sy,sk.armB[0],sk.armB[1],S2,K.r0);seg(sk.armB[0],sk.armB[1],sk.armB[2],sk.armB[3],S2,K.r0);pen(r(sk.armB[2]),r(sk.armB[3]),P.SK0);
  tail(A.tailB,K.r0,K.r0,2);
  seg(hx-1,hy,sk.legB[0],sk.legB[1],S3,K.i0);seg(sk.legB[0],sk.legB[1],sk.legB[2],sk.legB[3]-1,S3,K.i0,K.b0,0.4);
  {const fx=r(sk.legB[2]),fy=r(sk.legB[3]);for(let i=0;i<=2;i++){pen(fx+i,fy,K.b0);if(i<2)pen(fx+i,fy-1,K.b0)}}
  // 胴：ローブ。前は開いていて、中の服が1列見える。腰に帯
  {const n=Math.max(Math.abs(sx-hx),Math.abs(sy-hy))||1;
    for(let i=0;i<=n;i++){const u=i/n,x=r(lerp(hx,sx,u)),y=r(lerp(hy-1,sy+1,u)),belt=u>0.12&&u<0.34;
      for(let d=-2;d<=2;d++){let c=K.r1;if(d===-2)c=K.r0;else if(d===1)c=K.r2;else if(d===2)c=K.i1;if(belt)c=d===-2?K.sash:K.sash2;pen(x+d,y,c)}
      if(u>0.45){pen(x+2,y,K.r2);pen(x+3,y,u>0.9?K.r2:K.i1)}           // 胸から上を前へ 1px 厚く（胸板。無いと、頭だけが体より前に出て猫背に見えた）
      if(u>0.8)pen(x-3,y,K.r0)}}                                       // 肩まわりを 1px 広く（首の後ろに溜まるフードの布）
  for(let j=-1;j<=1;j++)for(let d=-2;d<=2;d++)pen(hx+d,hy+j,d===-2?K.r0:d===2?K.i1:K.r1);
  // 手前の脚とブーツ、手前の裾
  seg(hx+1,hy,sk.legF[0],sk.legF[1],S3,K.i1);
  seg(sk.legF[0],sk.legF[1],sk.legF[2],sk.legF[3]-1,S3,K.i1,K.b1,0.4);
  {const fx=r(sk.legF[2]),fy=r(sk.legF[3]);for(let i=-1;i<=3;i++){pen(fx+i,fy,K.b1);if(i<3)pen(fx+i,fy-1,K.b1)}pen(fx-1,fy,K.b0)}
  // 腰から腿にかかるローブの裾（前は開けて、脚の動きを見せる）
  for(let j=1;j<=4;j++)for(let d=-3;d<=(j>2?0:1);d++)pen(hx+d,hy+j,d===-3||j===4?K.r0:d>=0&&j<3?K.r2:K.r1);
  tail(A.tailA,K.r1,K.r0,3);
  if(K.strap){const mx=r((hx+1+sk.legF[0])/2),my=r((hy+sk.legF[1])/2)+1;for(let d=-1;d<=1;d++)pen(mx+d,my,P.INK)}      // 腿のベルト
  // 帯の結びが前に垂れる（目の代わりの「前に出る形」の2つ目）。長い版は、走りと落下で先が後ろへ流れる
  {const sway=h.kind==='run'?-1:h.kind==='dash'||h.kind==='airdash'?-2:h.kind==='fall'?-1:0;
    for(let j=0;j<K.sashLen;j++){const o=j>3?sway:j>1?Math.sign(sway)*(Math.abs(sway)>1?1:0):0,y=h.kind==='rise'&&j>3?hy-1+3-(j-3):hy-1+j;
      pen(hx+3+o,y,j===K.sashLen-1?K.sash:j%3===1?K.sash:K.sash2);if(j<2)pen(hx+2+o,y,K.sash)}}
  // フード：顔はあごだけ肌。目はつばの影の中
  {const C={L:K.r2,H:K.r1,h:K.r0,F:P.FACE,f:P.SK0,S:P.SK1,s:P.SK0};
    for(let j=0;j<8;j++)for(let i=0;i<9;i++){const ch=HOOD[j][i];if(ch!=='.')pen(kx+i-4,ky+j-4,C[ch])}}
  // 手前の腕：広い袖、前腕に籠手
  seg(sx,sy,sk.armF[0],sk.armF[1],S2,K.r2);
  if(K.sleeve==='wide'){const ex=sk.armF[0],ey=sk.armF[1],mx=lerp(ex,sk.armF[2],0.5),my=lerp(ey,sk.armF[3],0.5);
    seg(ex,ey,sk.armF[2],sk.armF[3],S2,K.gl);seg(ex,ey,mx,my,S3,K.r1);pen(r(mx),r(my)+2,K.r0);pen(r(mx)-1,r(my)+2,K.r0)}      // 肘から先へ広がる袖。袖口の下に影
  else{pen(r(sk.armF[0]),r(sk.armF[1])+1,K.r0);seg(sk.armF[0],sk.armF[1],sk.armF[2],sk.armF[3],S2,P.SK0,K.gl,0.35)}                    // まくった袖：肘に折り返し、前腕は素肌から籠手
  {const ax=r(sk.armF[2]),ay=r(sk.armF[3]);for(const o of S2)pen(ax+o[0],ay+o[1],P.SK1)}
  let tip=null;
  if(sk.blade&&mode!==1){const b=sk.blade,ax=sk.armF[2],ay=sk.armF[3],tx=sk.sh[0]+Math.cos(b.ang)*b.reach,ty=sk.sh[1]+Math.sin(b.ang)*b.reach;
    seg(ax,ay,tx,ty,S3,b.held?P.SB3:P.SB2);seg(ax,ay,tx,ty,S2,b.held?P.SB2:P.SB1);seg(ax,ay,tx,ty,S1,b.held?P.SB1:P.SBW);
    tip=[X0+f*r((ax+tx)/2),Y0+r((ay+ty)/2),b.held];}
  return{sk,tip};
}
// 大きい版（約48px）：骨組みは同じで1.5倍。手足は先細りの形、胴はくびれ、顔は描き分ける
const HEAD=["...LLLLL...","..LLLLLLH..",".LLHHLLHHH.","hHHHHHHHHHH","hHHHHHSHSH.","hHHHHHSESS.","hhHHHHSESSS",".hHHHHSSSS.",".hhHHLsSMS.","..hHH.sSS..","...hH......"];
const HEADB=["...LLLLL...","..LLLLLLH..",".LLHHLLHHH.","hHHHHHHHHHH","hHHHHHHHHHH","hHHHHHHHHS.","hhHHHHHhSSS",".hHHHHSSSS.",".hhHHLsSMS.","..hHH.sSS..","...hH......"];
function drawHeroBig(A,h,cx,cy,mode,gk){
  const S=A.S,k0=skeleton(h),sc=v=>v*S,pony=A.pony;
  const sk={hipX:k0.hipX*S,hipY:k0.hipY*S,sh:k0.sh.map(sc),hd:k0.hd.map(sc),legF:k0.legF.map(sc),legB:k0.legB.map(sc),armF:k0.armF.map(sc),armB:k0.armB.map(sc),
    blade:k0.blade&&{ang:k0.blade.ang,reach:k0.blade.reach*S,held:k0.blade.held}};
  const f=h.face,X0=Math.round(h.x)-cx,Y0=Math.round(h.y)-cy-1,r=Math.round;
  const pen=(lx,ly,c)=>{const x=X0+f*lx,y=Y0+ly;if(mode===1){if(((x+y)&1)&&bay(x,y)<gk)put(x,y,P.BL3,5)}else put(x,y,mode===2?P.BLW:c,5)};
  const disc=(x,y,rad,base,shade)=>{const m=Math.ceil(rad),rr=rad*rad+0.4;x=r(x);y=r(y);
    for(let dy=-m;dy<=m;dy++)for(let dx=-m;dx<=m;dx++)if(dx*dx+dy*dy<=rr)pen(x+dx,y+dy,(dx*f*0.7+dy*0.7)<rad-0.95?base:shade)};
  const limb=(x0,y0,x1,y1,r0,r1,base,shade,c2,cut)=>{const n=Math.ceil(Math.hypot(x1-x0,y1-y0))||1;
    for(let i=0;i<=n;i++){const u=i/n,two=c2&&u>=cut;disc(lerp(x0,x1,u),lerp(y0,y1,u),lerp(r0,r1,u),two?c2[0]:base,two?c2[1]:shade)}};
  const line=(x0,y0,x1,y1,c)=>{x0=r(x0);y0=r(y0);x1=r(x1);y1=r(y1);const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let e=dx+dy,n=0;
    for(;n<90;n++){pen(x0,y0,c);if(x0===x1&&y0===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x0+=sx}if(e2<=dx){e+=dx;y0+=sy}}};
  const hx=sk.hipX,hy=sk.hipY,sx=sk.sh[0],sy=sk.sh[1],kx=r(sk.hd[0]),ky=r(sk.hd[1]);
  // 奥の腕と脚
  limb(sx-1,sy,sk.armB[0],sk.armB[1],1.7,1.5,P.CK0,P.NV0);limb(sk.armB[0],sk.armB[1],sk.armB[2],sk.armB[3],1.5,1.2,P.NV0,P.INK);disc(sk.armB[2],sk.armB[3],1.3,P.SK0,P.SK0);
  limb(hx-1.5,hy,sk.legB[0],sk.legB[1],2.6,2.1,P.NV0,P.INK);limb(sk.legB[0],sk.legB[1],sk.legB[2],sk.legB[3]-2,2.1,1.6,P.NV0,P.INK,[P.CK0,P.ST0],0.48);
  {const fx=r(sk.legB[2]),fy=r(sk.legB[3]);for(let i=-1;i<=4;i++){pen(fx+i,fy,P.ST0);pen(fx+i,fy-1,P.CK0);if(i<3)pen(fx+i,fy-2,P.CK0)}}
  // 髪の尾
  if(mode!==1){const pp=pony.p;for(let i=1;i<pony.n;i++){const w=mode===2,ax=pp[i-1].x-cx,ay=pp[i-1].y-cy,bx=pp[i].x-cx,by=pp[i].y-cy;
    if(i<5)lineFB(ax,ay-1,bx,by-1,w?P.BLW:P.HR2,5);
    lineFB(ax,ay,bx,by,w?P.BLW:P.HR1,5);if(i<7)lineFB(ax,ay+1,bx,by+1,w?P.BLW:i<4?P.HR1:P.HR0,5);if(i<4)lineFB(ax,ay+2,bx,by+2,w?P.BLW:P.HR0,5)}}
  // 首、胴（腰→くびれ→胸→肩）
  limb(sx,sy,lerp(sx,kx,0.6),lerp(sy,ky,0.6),1.5,1.4,P.SK0,P.SK0);
  {const n=Math.ceil(Math.hypot(sx-hx,sy-hy))||1;
    for(let i=0;i<=n;i++){const u=i/n,x=r(lerp(hx,sx,u)),y=r(lerp(hy-1,sy+1,u)),top=u>0.4;
      const hw=u<0.35?lerp(3.4,2.5,u/0.35):u<0.75?lerp(2.5,3.4,(u-0.35)/0.4):lerp(3.4,2.9,(u-0.75)/0.25),m=Math.round(hw);
      for(let d=-m;d<=m;d++){let c=top?P.CK1:P.NV1;if(d>=m)c=top?P.CK2:P.NV2;if(d<=-m+(top?0:0))c=top?P.CK0:P.NV0;if(top&&d===-m+1&&m>2)c=P.CK0;pen(x+d,y,c)}
      if(Math.abs(u-0.4)<0.6/n)for(let d=-m-1;d<=m+1;d++)pen(x+d,y,d>=m?P.CK1:P.CK0)}}                  // 上着の裾
  disc(hx,hy,3.4,P.NV1,P.NV0);
  // 手前の脚、ブーツ
  limb(hx+1.5,hy,sk.legF[0],sk.legF[1],2.9,2.3,P.NV1,P.NV0);line(hx+1.5,hy+1,sk.legF[0],sk.legF[1],P.BL2);
  limb(sk.legF[0],sk.legF[1],sk.legF[2],sk.legF[3]-2,2.3,1.7,P.NV1,P.NV0,[P.CK1,P.CK0],0.48);
  {const qx=lerp(sk.legF[0],sk.legF[2],0.48),qy=lerp(sk.legF[1],sk.legF[3]-2,0.48);disc(qx,qy,2.5,P.CK2,P.CK0)}
  {const fx=r(sk.legF[2]),fy=r(sk.legF[3]);for(let i=-1;i<=5;i++){pen(fx+i,fy,P.CK0);pen(fx+i,fy-1,i===5?P.CK2:P.CK1);if(i<4)pen(fx+i,fy-2,P.CK2)}}
  // 胸：ばねで遅れ、行き過ぎた分だけ形もつぶす
  {const bx=lerp(hx,sx,0.68),by=lerp(hy-1,sy+1,0.68),oy=mode===1?0:A.chest.oy,ox=mode===1?0:A.chest.ox;
    const rx=3.7,ry=3.3-Math.abs(oy)*0.25+(oy>0?0.4:0),ccx=r(bx+4+ox),ccy=r(by+oy);
    for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++)if((dx/rx)**2+(dy/ry)**2<=1.08)pen(ccx+dx,ccy+dy,dy>=ry-1.3?P.CK0:(dy<=-1&&dx<=2||dx<=-2)?P.CK2:P.CK1);
    pen(ccx+3,ccy,P.CK2)}
  // 頭
  {const map=(R.eye===3||R.eye===4)?HEADB:HEAD,C={L:P.HR2,H:P.HR1,h:P.HR0,S:P.SK1,s:P.SK0,E:P.INK,M:P.SK0};
    for(let j=0;j<11;j++)for(let i=0;i<11;i++){const ch=map[j][i];if(ch!=='.')pen(kx+i-5,ky+j-5,C[ch])}
    pen(kx-6,ky-3,P.SC1);pen(kx-5,ky-4,P.SC1);pen(kx-6,ky-2,P.SC2)}
  // 手前の腕（肩、腕章、手）
  disc(sx,sy+1,2.2,P.CK2,P.CK1);
  limb(sx,sy+1,sk.armF[0],sk.armF[1],2.0,1.8,P.CK1,P.CK0);
  {const ux=lerp(sx,sk.armF[0],0.62),uy=lerp(sy+1,sk.armF[1],0.62);disc(ux,uy,2.0,P.SC2,P.SC1);disc(lerp(sx,sk.armF[0],0.8),lerp(sy+1,sk.armF[1],0.8),1.9,P.SC1,P.SC1)}
  limb(sk.armF[0],sk.armF[1],sk.armF[2],sk.armF[3],1.7,1.4,P.NV1,P.NV0);disc(sk.armF[2],sk.armF[3],1.6,P.SK1,P.SK0);
  // 刃
  let tip=null;
  if(sk.blade&&mode!==1){const b=sk.blade,ax=sk.armF[2],ay=sk.armF[3],tx=sk.sh[0]+Math.cos(b.ang)*b.reach,ty=sk.sh[1]+Math.sin(b.ang)*b.reach;
    disc(ax,ay,1.5,P.ST1,P.ST0);
    limb(ax,ay,tx,ty,2.3,1.6,b.held?P.SB3:P.SB2,b.held?P.SB3:P.SB2);limb(ax,ay,tx,ty,1.4,0.9,b.held?P.SB2:P.SB1,b.held?P.SB2:P.SB1);line(ax,ay,tx,ty,b.held?P.SB1:P.SBW);
    tip=[X0+f*r((ax+tx)/2),Y0+r((ay+ty)/2),b.held];}
  return{sk,tip};
}
// 剣閃：肩を中心にした三日月。外側に白い芯、内側は水色がディザで抜ける
function drawThrust(a,cx,cy){
  const k=a.live?1:1-a.fade/10;if(k<=0||!a.burst)return;      // burst の無いものは、振りが終わった後に作られる空の剣閃（三日月では見えないが、突きでは描かれてしまう）
  const ox=Math.round(a.x)+a.face*Math.round(a.sx)-cx,oy=Math.round(a.y)+Math.round(a.sy)-cy-1+Math.round(Math.sin(0.07)*a.reach*0.5);
  const L=Math.round(a.reach*(a.live?(1-Math.pow(1-(a.u||0),3)):1))+4,x0=a.live?8:Math.round(8+(L-8)*(a.fade/10)*0.8);
  const dot=(dx,dy,c,th)=>{const x=ox+a.face*dx,y=oy+dy,b=bay(x,y);if((k<1&&b>=k*16)||(th!==undefined&&b>=th*16))return;put(x,y,c,5)};
  // 刃のまわりのエネルギー：根もとから中ほどが太く、先は尖る。外側はディザで抜く
  for(let dx=x0;dx<=L;dx++){const t=(dx-8)/((L-8)||1),w=t>0.9?0:t>0.75?1:t>0.5?2:3;
    for(let dy=-w;dy<=w;dy++){const d=Math.abs(dy);
      if(d===0)dot(dx,dy,P.SBW);else if(d===1)dot(dx,dy,t>0.3?P.SB1:P.SB2);else dot(dx,dy,d===2?P.SB2:P.SB3,d===2?0.3+t*0.9:0.15+t*0.5)}}
  // 突撃の衝撃波：後ろへ開く「く」の字を3重に。切っ先に小さく鋭いもの、体を包む大きいもの、その後ろにまばらなもの。2コマごとに 1px 前後して、ゆらぐ
  const jit=(R.t>>1)&1;
  for(const [n,ax0,len,sl] of [[0,L+3,9,0.62],[1,L*0.6+4,19,0.8],[2,L*0.22+2,23,0.92]]){const ax=Math.round(ax0)-jit*(n?1:0);
    for(let q=0;q<=len;q++){const yy=Math.round(1.5+q*sl),u=q/len;
      for(const sg of [-1,1]){
        if(n===0){dot(ax-q,sg*yy,u<0.45?P.SBW:P.SB1,1.15-u*0.5);if(u<0.6)dot(ax-q-1,sg*yy,P.SB2,0.7)}
        else{dot(ax-q,sg*yy,n===1?P.SB1:P.SB2,(n===1?1.05:0.7)*(1-u*0.55));if(n===1&&u<0.5)dot(ax-q+1,sg*yy,P.SBW,0.8-u)}}}}
  // 後ろへ流れる短い線（勢い）
  for(const [yy,x1,x2] of [[-6,0,L*0.5],[5,-4,L*0.42],[-11,-8,L*0.28],[9,-10,L*0.2]])for(let dx=Math.round(x1);dx<=x2;dx++)if((dx+yy)&1)dot(dx,yy,P.SB3,0.45);
}
function drawArc(a,cx,cy){
  if(a.thrust)return drawThrust(a,cx,cy);
  const k=a.live?1:1-a.fade/10,sign=a.to>=a.from?1:-1,span=Math.abs(a.to-a.from);
  if(span<0.05||k<=0)return;
  const tail=a.live?0:(a.fade/10)*0.7,ox=Math.round(a.x)+a.face*Math.round(a.sx)-cx,oy=Math.round(a.y)+Math.round(a.sy)-cy-1;
  const R1=a.reach+1.5,thick=a.heavy?0.46:0.36,core=a.heavy?0.13:0.09,rr=Math.ceil(R1)+1;
  for(let dy=-rr;dy<=rr;dy++)for(let dx=-rr;dx<=rr;dx++){
    const rad=Math.hypot(dx,dy);if(rad>R1||rad<a.reach*0.45)continue;
    const ang=Math.atan2(dy,dx*a.face);let s=(ang-a.from)*sign/span;
    if(s<tail||s>1)continue;
    const u=(s-tail)/((1-tail)||1),w=Math.pow(u,1.25);
    const inner=a.reach*(1-thick*w);if(rad<inner)continue;
    const x=ox+dx,y=oy+dy,b=bay(x,y);
    if(k<1&&b>=k*16)continue;
    const g=(rad-inner)/(R1-inner);
    if(rad>=a.reach*(1-core*w)-0.5)put(x,y,P.SBW,5);
    else if(g>0.55)put(x,y,P.SB1,5);
    else if(b<(0.25+g*1.3)*16)put(x,y,g>0.25?P.SB2:P.SB3,5);
  }
}

// ---- オペレーター（立っているだけの人物。骨組みは使わず、行ごとに形を置く） ----
// 銀髪のボブ、片耳のヘッドセット、白いブラウスに紺の肩掛けとスカート、手に端末。目は主人公と同じく見せない
const NPC={x:3*T+12,y:GROUNDY,face:1,bob:0,look:0,cy:0,cv:0,oy:0};
function npcStep(){
  const p=ACT[0][1].p,dx=p.x-NPC.x;if(Math.abs(dx)>12)NPC.face=dx>0?1:-1;
  const target=Math.sin(R.t*0.045)>0.25?-1:0;NPC.bob=target;             // 呼吸：上半身だけ1px上下
  const g=R.t%460;NPC.look=g>330&&g<430?1:0;                             // ときどき端末を持ち上げて見る
  const goal=target-(NPC.look?1:0);
  NPC.cv=(NPC.cv+(goal-NPC.cy)*0.1)*0.86;NPC.cy+=NPC.cv;NPC.oy=clamp(Math.round((NPC.cy-goal)*1.7),-1,2);
}
function drawOperator(cx,cy){
  const n=NPC,f=n.face,X0=Math.round(n.x)-cx,Y0=n.y-cy-1,t=simT,b=n.bob,look=n.look;
  if(X0<-24||X0>W+24)return;
  const pen=(lx,ly,c)=>put(X0+f*lx,Y0+ly,c,5),U=(lx,ly,c)=>pen(lx,ly+b,c);
  const w=windAmp(t,n.x),ph=Math.floor((t-n.x*0.004)*10)&3,sw=(w&&LOOP[ph][0]?1:0)*f;      // 風で裾と毛先が1pxなびく
  // ブーツとタイツ
  for(const lx of [-2,1]){for(let y=0;y>=-2;y--){pen(lx,y,P.LTH);pen(lx+1,y,P.LTH)}pen(lx+2,0,P.LTH);pen(lx,-3,P.BK2);pen(lx+1,-3,P.BK2);
    for(let y=-4;y>=-9;y--){pen(lx,y,P.NV0);pen(lx+1,y,lx>0?P.NV1:P.NV0)}}
  // スカート（腰が広く、裾に水色の縁）
  for(let y=-8;y>=-16;y--){const hw=y>=-14?4:3,off=y>=-9?sw:0;
    for(let d=-hw;d<=hw;d++){let c=P.NV1;if(d===hw)c=P.NV2;if(d<=-hw+1)c=P.NV0;if(y===-8)c=d<=-hw+1?P.BL3:P.BL2;pen(d+off,y,c)}}
  for(let d=-3;d<=2;d++)pen(d,-17,P.INK);
  // 奥の腕
  for(let y=-22;y<=-16;y++)U(-4,y,P.CK0);U(-4,-15,P.SK0);
  // 胴（白いブラウス）と紺の肩掛け
  for(let y=-18;y>=-24;y--)for(let d=-3;d<=2;d++)U(d,y,d===2?P.CK2:d<=-2?P.CK0:P.CK1);
  for(let y=-23;y>=-25;y--)for(let d=-4;d<=(y===-23?-1:3);d++)U(d,y,d<=-3?P.NV0:d>=3?P.NV2:P.NV1);
  // 胸（ばねで遅れる）
  {const oy=n.oy,S=[[3,-23,P.CK2],[4,-23,P.CK2],[3,-22,P.CK2],[4,-22,P.CK2],[5,-22,P.CK2],[3,-21,P.CK1],[4,-21,P.CK2],[5,-21,P.CK2],[6,-21,P.CK2],
    [3,-20,P.CK1],[4,-20,P.CK1],[5,-20,P.CK1],[6,-20,P.CK1],[3,-19,P.CK0],[4,-19,P.CK0],[5,-19,P.CK0]];for(const q of S)U(q[0],q[1]+oy,q[2])}
  // 首とリボン
  U(0,-26,P.SK0);U(1,-26,P.SK0);U(1,-25,P.FL1);U(2,-25,P.FL1);U(2,-24,P.FL1);
  // 手前の腕と端末（画面は水色に光る）
  {const ty=look?-2:0;for(let y=-23;y<=-19;y++){U(1,y,P.CK1);U(2,y,P.CK2)}
    for(let x=3;x<=6;x++){const yy=-18+(x>4?ty:Math.round(ty/2));U(x,yy,P.CK1);if(x<6)U(x,yy+1,P.CK0)}
    U(7,-18+ty,P.SK1);U(7,-19+ty,P.SK1);
    for(let y=-24;y<=-19;y++){U(8,y+ty,y===-24||y===-19?P.INK:P.BL1);U(9,y+ty,P.INK)}
    addLight(X0+f*7,Y0-21+ty+b,2,5,9,2)}
  // 頭：ボブ、ヘッドセット
  {const kx=0,ky=-29+b+(look?1:0);
    for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){if(dx*dx+dy*dy>11)continue;
      let c=P.HR1;if(dy<=-2&&dx<=1||dy===-3)c=P.HR2;if(dx<=-2&&dy>=1)c=P.HR0;if(dx>=1&&dy>=0)c=dy===3?P.SK0:P.SK1;pen(kx+dx,ky+dy,c)}
    for(let dy=0;dy<=2;dy++)pen(kx-4,ky+dy,dy?P.HR0:P.HR1);                                 // 後ろのふくらみ
    for(let dx=-3;dx<=0;dx++)pen(kx+dx+sw,ky+3,dx<-1?P.HR0:P.HR1);for(let dx=-3;dx<=-1;dx++)pen(kx+dx+sw,ky+4,P.HR0);   // 毛先
    for(let dy=0;dy<=3;dy++)pen(kx,ky+dy,P.HR1);                                           // 顔の横の房
    pen(kx+1,ky-1,P.HR1);pen(kx+2,ky-1,P.HR1);pen(kx+2,ky,P.SK0);pen(kx+3,ky-1,P.HR1);pen(kx+3,ky,P.HR1);pen(kx+3,ky+1,P.HR0);
    pen(kx-4,ky-1,P.HR1);pen(kx-3,ky-3,P.HR2);pen(kx+3,ky-2,P.HR1);                          // 丸みを足す
    pen(kx-2,ky-3,P.INK);pen(kx-2,ky-2,P.INK);pen(kx-2,ky-1,P.INK);                         // ヘッドセットの帯
    pen(kx-2,ky,P.INK);pen(kx-1,ky,P.INK);pen(kx-2,ky+1,P.INK);pen(kx-1,ky+1,P.BL2)}        // 耳当てと水色の灯り
}

// ---- 粒と出来事 ----
function dust(x,y,n,vx,vy){for(let i=0;i<n;i++)R.parts.push({k:'dust',x:x+(Math.random()-0.5)*3,y,vx:(vx||0)+(Math.random()-0.5)*0.5,vy:(vy||0)-Math.random()*0.3,life:16,max:16})}
function sparks(x,y,n,speed,c,face){for(let i=0;i<n;i++){const a=(face?(face>0?0:Math.PI)+(Math.random()-0.5)*2.2:Math.random()*TAU),v=speed*(0.4+Math.random());
  R.parts.push({k:'spark',x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-0.3,life:10+Math.random()*10|0,max:20,c,grav:0.12,drag:0.93})}}
const ring=(x,y,size,life,c)=>R.parts.push({k:'ring',x,y,vx:0,vy:0,size,life,max:life,c});
const wave=(x,y,max,s)=>{if(POST.waves.length>=4)POST.waves.shift();POST.waves.push({x,y,t:0,max,s})};
function fxEvent(e,A){
  if(e.t==='hit')wave(e.x,e.y,e.heavy?24:15,e.heavy?5:2.6);else if(e.t==='kill')wave(e.x,e.y,26,5);else if(e.t==='charged')wave(e.x,e.y,18,3);
  else if(e.t==='die')wave(e.x,e.y,34,7);else if(e.t==='airdash')wave(e.x,e.y,12,1.6);else if(e.t==='hurt')POST.ca=3.2;
  switch(e.t){
    case'jump':dust(e.x,e.y,3,0,-0.1);break;
    case'land':dust(e.x-3,e.y,2,-0.5,0);dust(e.x+3,e.y,2,0.5,0);A.landT=6;break;
    case'dash':dust(e.x-e.face*4,e.y,5,-e.face*0.9,-0.1);break;
    case'kick':dust(e.x,e.y,4,e.dir*0.3,0.2);break;
    case'airdash':ring(e.x-e.face*4,e.y,13,10,P.BL1);sparks(e.x-e.face*6,e.y,6,1.6,P.BL1,-e.face);break;
    case'hit':sparks(e.x,e.y,e.heavy?16:9,e.heavy?3.6:2.6,P.BL1,e.face);R.parts.push({k:'star',x:e.x,y:e.y,vx:0,vy:0,life:e.heavy?9:6,max:e.heavy?9:6,size:e.heavy?13:8});R.shake=Math.max(R.shake,e.heavy?4.5:1.8);break;
    case'kill':sparks(e.x,e.y,22,3.2,P.AMB);ring(e.x,e.y,24,14,P.AMB);R.shake=Math.max(R.shake,3);break;
    case'hurt':sparks(e.x,e.y,10,2.4,P.SC2);R.shake=Math.max(R.shake,3.5);break;
    case'die':sparks(e.x,e.y,30,3.5,P.BL1);ring(e.x,e.y,40,22,P.BL1);R.shake=6;break;
    case'charged':ring(e.x,e.y,22,12,P.BLW);break;
    case'check':ring(e.x,e.y-20,30,20,P.BL1);break;
    case'spawn':ring(e.x,e.y,20,14,P.BLW);break;
    case'respawn':ring(e.x,e.y-14,20,14,P.BLW);A.pony.init=false;A.chest.init=false;A.tailA.init=A.tailB.init=false;break;
  }
}
let prnd=mulberry(SEED*7+3);
const flies=Array.from({length:44},()=>({x:prnd()*WORLD,y:GROUNDY-10-prnd()*60,ph:prnd()*6.28,by:0}));
for(const q of flies)q.by=q.y;
const leaves=[];
let tod=1,todHold=1100,todGo=false,simT=0;

function actorStep(A,s){
  const p=s.p,S=A.S,moved=p.x-A.lastX;A.lastX=p.x;
  let kind='idle';
  if(p.dead)kind='dead';else if(p.stun>0)kind='hurt';else if(p.sliding)kind='slide';
  else if(p.airDashT>0)kind='airdash';else if(!p.ground)kind=p.vy<0?'rise':'fall';else if(p.dashT>0)kind='dash';else if(Math.abs(p.vx)>0.1)kind='run';
  if(kind==='run')A.phase+=Math.abs(moved)/24*TAU;else if(kind!=='dash')A.phase=0;
  if(A.landT>0)A.landT--;
  const pose={x:p.x+A.ox,y:p.y,face:p.face,kind,phase:A.phase,t:R.t,vy:p.vy,atk:p.atk?{id:p.atk.id,f:p.atk.f}:null,look:A.look,charge:p.charge,inv:p.inv,land:A.landT};
  A.pose=pose;const sk=skeleton(pose);
  // 剣閃：振っている間は刃に追従し、終わった所で消えていく
  const live=A.arcs.find(a=>a.live);
  if(p.atk&&p.atk.f>=ATK[p.atk.id].act[0]-1){
    const sw=sweepAngle(p.atk);
    if(live&&live.key===p.atk)live.to=sw.ang;
    else{if(live)live.live=false;A.arcs.push({key:p.atk,live:true,x:pose.x,y:p.y,face:p.face,from:sw.from,to:sw.ang,reach:sw.reach*S,heavy:!!ATK[p.atk.id].heavy,fade:0,sx:1.2,sy:-22*S,thrust:!!A.look&&p.atk.id==='dash'})}
    const cur=A.arcs[A.arcs.length-1];cur.x=pose.x;cur.y=p.y;cur.face=p.face;cur.sx=sk.sh[0]*S;cur.sy=sk.sh[1]*S;cur.u=sw.u;
    if(cur.thrust&&cur.live&&p.atk.f<=ATK[p.atk.id].act[1]){const f=p.face,by=p.y-1+sk.sh[1]+2,e=1-Math.pow(1-sw.u,3),L=sw.reach*e;
      if(!cur.burst){cur.burst=true;ring(pose.x+f*6,by,13,8,P.BL1);wave(pose.x+f*14,by,16,3.2);dust(pose.x-f*6,p.y,6,-f*1.3,-0.25);R.shake=Math.max(R.shake,1.2)}
      for(let i=0;i<3;i++){const u=Math.random();      // 刃の上の一点から、後ろ斜めへ散る粒。重力は弱く、すぐ減速する
        R.parts.push({k:'spark',x:pose.x+f*(8+u*L),y:by+(Math.random()-0.5)*5,vx:-f*(1.2+Math.random()*2.6)+p.vx*0.5,vy:(Math.random()-0.5)*2.2,life:7+(Math.random()*8|0),max:15,c:Math.random()<0.5?P.BL1:P.BL2,grav:0.03,drag:0.9})}
      if(R.t%2===0)R.parts.push({k:'spark',x:pose.x+f*(L+6),y:by,vx:f*0.6,vy:(Math.random()<0.5?-1:1)*(1.4+Math.random()*1.2),life:6,max:8,c:P.BLW,drag:0.88})}      // 切っ先から上下へはじける粒
    if(p.atk.f>ATK[p.atk.id].act[1])cur.live=false;
  }else if(live)live.live=false;
  for(let i=A.arcs.length-1;i>=0;i--){const a=A.arcs[i];if(!a.live&&++a.fade>9)A.arcs.splice(i,1)}
  if(!p.dead&&(p.dashT>0||p.airDashT>0||(p.airFast&&!p.ground))&&R.t%4===0)A.ghosts.push({pose:Object.assign({},pose),life:9});
  for(let i=A.ghosts.length-1;i>=0;i--)if(--A.ghosts[i].life<=0)A.ghosts.splice(i,1);
  {const c=A.chest,ax=pose.x+p.face*(lerp(sk.hipX,sk.sh[0],0.7)+4)*S,ay=p.y-1+lerp(sk.hipY-1,sk.sh[1]+1,0.7)*S;
    if(!c.init||Math.abs(c.x-ax)>14*S||Math.abs(c.y-ay)>14*S){c.init=true;c.x=ax;c.y=ay;c.vx=c.vy=0}
    c.vx=(c.vx+(ax-c.x)*0.2)*0.74;c.vy=(c.vy+(ay-c.y)*0.11)*0.86;c.x+=c.vx;c.y+=c.vy;
    c.ox=clamp(Math.round((c.x-ax)*0.5),-1,1);c.oy=clamp(Math.round((c.y-ay)*1.5),-Math.round(2*S),Math.round(2*S))}
  if(A.look){const ax=pose.x+p.face*(sk.hipX-2),ay=p.y-1+sk.hipY+3,w=-p.face*0.05+windAmp(simT,p.x)*0.03+Math.sin(R.t*0.13)*0.015;
    simChain(A.tailA,ax,ay,0.2,w,p.y-3);simChain(A.tailB,ax+p.face,ay,0.17,w*1.3-p.face*0.03,p.y-2);
    for(const ch of [A.tailA,A.tailB])for(let i=1;i<ch.n;i++){const q=ch.p[i];if((q.x-ch.p[0].x)*p.face>0)q.x=ch.p[0].x}}      // 裾は体の前へ回りこませない
  const hp=headPos(A,sk);
  simChain(A.pony,pose.x+p.face*(hp[0]-(A.big?6.5:3.5))*S,p.y-(A.big||S>1?1:0)+(hp[1]-(A.big?2.5:1.5))*S,0.1*S,(-p.face*0.06+windAmp(simT,p.x)*0.03+Math.sin(R.t*0.13)*0.02)*S,p.y-1);
  if(p.sliding&&R.t%4===0)dust(pose.x+p.wall*C.HW,p.y-4,1,-p.wall*0.2,-0.3);
  if(p.dashT>0&&R.t%3===0)dust(pose.x-p.face*6,p.y-1,1,-p.face*0.4,-0.2);
  if(p.charge>12&&!p.dead){const full=p.charge>=C.CHARGE_T;
    if(R.t%(full?2:4)===0){const a=Math.random()*TAU,d=(18+Math.random()*10)*S;R.parts.push({k:'spark',x:pose.x+Math.cos(a)*d,y:p.y-14*S+Math.sin(a)*d,vx:-Math.cos(a)*d/14,vy:-Math.sin(a)*d/14,life:14,max:14,c:full?P.BLW:P.BL1,home:A})}}
}
function fxStep(){
  R.t++;simT=R.t/60;
  if(!todGo){if(--todHold<=0)todGo=true}else{const nx=Math.floor(tod)+1;tod+=1/300;if(tod>=nx){tod=nx%4;todGo=false;todHold=1000}}
  for(let i=R.parts.length-1;i>=0;i--){const q=R.parts[i];q.px=q.x;q.py=q.y;q.x+=q.vx;q.y+=q.vy;
    if(q.home){const hx=q.home.pose.x;q.x+=hx-(q.hx===undefined?hx:q.hx);q.hx=hx}
    q.vy+=q.grav||0;q.vx*=q.drag||1;q.vy*=q.drag||1;if(--q.life<=0)R.parts.splice(i,1)}
  if(R.shake>0)R.shake*=0.82;
  for(let i=POST.waves.length-1;i>=0;i--)if(++POST.waves[i].t>=POST.waves[i].max)POST.waves.splice(i,1);
  POST.ca*=0.9;
  let fx=0,fy=1e9,dead=false;for(const [A,s] of ACT){fx+=A.pose.x/ACT.length;fy=Math.min(fy,s.p.y);dead=dead||s.p.dead}
  if(VIEWER==='chibi')fx-=59;                      // 4人の並びの真ん中を映す
  if(VIEWER==='chibieyes'&&W>=EYEROW.w)fx=EYEROW.cx;      // 目の形の見比べ：6人が収まる画面では、並びの真ん中に固定。狭い画面では主人公について行く
  const p0=ACT[0][1].p,tx=fx+(VIEWER?0:p0.face*W*0.07)-W/2,ty=fy-REF;
  if(!dead){R.cam.x+=(tx-R.cam.x)*0.14;R.cam.y+=(ty-R.cam.y)*(p0.ground?0.12:0.09)}
  R.cam.x=clamp(R.cam.x,0,Math.max(0,WORLD-W));R.cam.y=clamp(R.cam.y,0,Math.max(0,WORLDH-H));
  for(const c of play.clumps){if(c.buf.w>26&&windAmp(simT,c.cx)>=2&&prnd()<0.01&&leaves.length<40)leaves.push({x:c.cx+prnd()*20-10,y:c.y+c.buf.h*0.6,ph:prnd()*6,c:prnd()<0.5?P.LF3:P.LF4,life:400})}
  for(let i=leaves.length-1;i>=0;i--){const q=leaves[i];q.x+=0.25+windAmp(simT,q.x)*0.22+Math.sin(simT*5+q.ph)*0.3;q.y+=0.28+Math.cos(simT*5+q.ph)*0.12;
    if(--q.life<=0||Z.tile(LV,q.x,q.y)===1||q.x>WORLD)leaves.splice(i,1)}
  for(const q of flies){q.x+=Math.sin(simT*0.7+q.ph)*0.16;q.y=q.by+Math.sin(simT*0.5+q.ph*2)*8}
  npcStep();if(CH)chibiStep();
}

function bodies(tod){const k=Math.floor(tod)%4,f=tod-Math.floor(tod);
  const SP=[[330,40],[96,140],[60,240],[410,140]],MP=[[420,250],[420,250],[372,46],[300,250]];
  const a=SP[k],b=SP[(k+1)%4],ma=MP[k],mb=MP[(k+1)%4],sc=W/480;
  return{sun:[(a[0]+(b[0]-a[0])*f)*sc,a[1]+(b[1]-a[1])*f],moon:[(ma[0]+(mb[0]-ma[0])*f)*sc,ma[1]+(mb[1]-ma[1])*f]}}
const stars=Array.from({length:90},(_,i)=>[hash2(i,201),(hash2(i,202)*150)|0,hash2(i,203)*6]);

function render(s){
  const t=simT;buildLUT(tod);
  const shx=R.shake>0.4?Math.round((Math.random()-0.5)*R.shake*2):0,shy=R.shake>0.4?Math.round((Math.random()-0.5)*R.shake*2):0;
  const cx=clamp(Math.round(R.cam.x)+shx,0,Math.max(0,WORLD-W)),cy=Math.round(R.cam.y)+shy;
  const cy0=GROUNDY-REF,up=cy0-cy;                 // up: 基準よりカメラが上がった量
  lit.fill(0);POST.lights.length=0;
  // 空（縞の境目だけディザ）
  {const oy=REF-LREF+Math.round(up*0.04);
    for(let y=0;y<H;y++){const v=clamp((y-oy)/205*4,0,3.999),b=v|0,f=clamp((v-b-0.22)/0.56,0,1)*16,r=y*W;
      for(let x=0;x<W;x++){fbI[r+x]=1+b+(f>bay(x,y)+0.5?1:0)}}
    fbL.fill(0);
    if(nightness>0.6)for(const st of stars)if(Math.sin(t*1.3+st[2])>-0.6)put((st[0]*W)|0,st[1]+oy-40,P.EYE,0);
    const bd=bodies(tod),sx=Math.round(bd.sun[0]),sy=Math.round(bd.sun[1])+oy;
    for(let y=-15;y<=15;y++)for(let x=-15;x<=15;x++){const d=Math.hypot(x,y);
      if(d<=8.3)put(sx+x,sy+y,P.SUN,0);else if(d<15&&(15-d)/7*16>bay(sx+x,sy+y)+3)put(sx+x,sy+y,P.SKY4,0)}
    const mx=Math.round(bd.moon[0]),my=Math.round(bd.moon[1])+oy;
    for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++)if(x*x+y*y<=38&&(x-3)*(x-3)+(y+2)*(y+2)>30)put(mx+x,my+y,P.SUN,0);
    const ox=((Math.floor(t*1.5+cx*0.03)%720)+720)%720,d=cloud.d;
    for(let y=0;y<cloud.h;y++){const Y=y+oy;if(Y<0||Y>=H)continue;for(let x=0;x<W;x++){const c=d[y*720+(x+ox)%720];if(c)fbI[Y*W+x]=c}}}
  // 層を奥から
  for(const L of layers){
    const ox=Math.floor(cx*L.sx);
    const oy=L.anchor==='world'?-cy:L.anchor==='top'?Math.round(up*L.sy):L.anchor==='bottom'?H-L.buf.h+Math.round(up*L.sy):REF-LREF+Math.round(up*L.sy);
    compLayer(L,ox,oy,L.anchor==='ref');
    for(const c of L.clumps){const sx=c.x-ox;if(sx>W||sx+c.buf.w<0)continue;const o=sway(t,c.cx/L.sx,c.ph);spriteFB(c.buf,sx+o[0],c.y+oy+o[1],L.lay)}
    if(L.lay!==5)continue;
    for(const tf of L.tufts){const sx=tf.x-cx,sy=tf.y-cy;if(sx<-6||sx>W+6||sy<-2||sy>H+8)continue;
      const a=windAmp(t,tf.x),ph=(Math.floor((t-tf.x*0.004)*10)+tf.ph)&3,wv=a?(LOOP[ph][0]?a:(a>1?1:0)):0;
      for(let i=0;i<tf.h;i++){const off=Math.round((tf.lean+wv)*(i/tf.h)*(i/tf.h));put(sx+off,sy-1-i,i===tf.h-1?(tf.fl||P.LF4):(i>tf.h-3?P.LF3:P.LF2),5)}
      if(tf.fl&&tf.h>4){const off=Math.round(tf.lean+wv);put(sx+off-1,sy-tf.h,tf.fl,5);put(sx+off+1,sy-tf.h,tf.fl,5)}}
    // 中継点、敵
    if(!VIEWER)for(const c of s.checks){spriteFB(SPR.check,c.x-4-cx,c.y-18-cy,5);put(c.x-cx,c.y-12-cy,c.on?P.BL1:P.ST0,5);put(c.x-cx,c.y-11-cy,c.on?P.BL2:P.ST0,5);if(c.on)addLight(c.x-cx,c.y-12-cy,3,7,12,2)}
    if(!VIEWER)for(const e of s.enemies){if(e.dead)continue;
      const sp=e.type==='patrol'?SPR.patrol[(Math.floor(e.x/3)&1)]:SPR.dummy[0];
      const jx=e.stun>0&&e.flash>0?((R.t&1)?1:-1):0;
      spriteFB(sp,Math.round(e.x)-(sp.w>>1)-cx+jx,Math.round(e.y)-sp.h-cy,5,e.type==='patrol'&&e.dir<0,e.flash>4?P.BLW:0);
      if(e.type==='patrol'){const ex=Math.round(e.x)+e.dir*6-cx,ey=Math.round(e.y)-8-cy;addLight(ex,ey,2,5,9,0)}
      if(e.hp<e.maxHp){const w=Math.max(12,e.hw*2),x0=Math.round(e.x)-(w>>1)-cx,y0=Math.round(e.y)-e.h-5-cy;for(let i=0;i<w;i++)put(x0+i,y0,i<w*e.hp/e.maxHp?P.AMB:P.INK,5)}}
    if(!VIEWER||CH)drawOperator(cx,cy);
    if(CH)for(const c of CH.list)CH.draw(c,cx,cy,windAmp(t,c.x)>=2?1:0);
    // 残像、主人公、剣閃
    for(const [A,as] of ACT){const p=as.p;
      for(const g of A.ghosts)if(g.life<8)drawHero(A,g.pose,cx,cy,1,g.life*2+2);
      let tip=null;
      if(!p.dead&&!(p.inv>0&&p.stun<=0&&(R.t&3)<2)&&!(VIEWER==='chibieyes'&&W<EYEROW.w)){const full=p.charge>=C.CHARGE_T&&(R.t&7)<2;tip=drawHero(A,A.pose,cx,cy,full?2:0).tip}
      for(const a of A.arcs)drawArc(a,cx,cy);
      if(tip)addLight(tip[0],tip[1],tip[2]?4:9,tip[2]?9:18,tip[2]?15:30,2);
      for(const a of A.arcs){const k=a.live?1:1-a.fade/10;if(k>0.3)addLight(Math.round(a.x)-cx+a.face*Math.round(a.reach*0.55),Math.round(a.y)-Math.round(22*A.S)-cy,a.heavy?12:8,a.heavy?26:18,a.heavy?44:32,2)}}
    // 粒
    for(const q of R.parts){const x=Math.round(q.x)-cx,y=Math.round(q.y)-cy,u=q.life/q.max;
      if(q.k==='dust'){put(x,y,P.ST3,5);if(u>0.5){put(x+1,y,P.ST3,5);put(x,y-1,P.ST2,5)}}
      else if(q.k==='spark'){lineFB(Math.round(q.px)-cx,Math.round(q.py)-cy,x,y,u>0.5?P.BLW:q.c,5);if(x>0&&y>0&&x<W-1&&y<H-1)lit[y*W+x]=q.c===P.AMB||q.c===P.SC2?2:4}
      else if(q.k==='ring'){const rad=q.size*(1-u*u),n=Math.ceil(rad*6);for(let i=0;i<n;i++){const a=i/n*TAU,px=x+Math.round(Math.cos(a)*rad),py=y+Math.round(Math.sin(a)*rad);if(u>0.5||bay(px,py)<u*32)put(px,py,q.c,5)}}
      else if(q.k==='star'){const l=Math.round(q.size*u);for(let i=-l;i<=l;i++){put(x+i,y,P.BLW,5);put(x,y+i,P.BLW,5);if(Math.abs(i)<l*0.6){put(x+i,y+i,P.BL1,5);put(x+i,y-i,P.BL1,5)}}addLight(x,y,l,l*2,l*3+4,2)}}
    for(const q of leaves){const sx=Math.round(q.x)-cx,sy=Math.round(q.y)-cy;put(sx,sy,q.c,5);if(Math.sin(t*6+q.ph)>0)put(sx+1,sy,q.c,5)}
    if(nightness>0.3)for(const q of flies){if(Math.sin(t*2.2+q.ph)<-0.2)continue;const sx=Math.round(q.x)-cx,sy=Math.round(q.y)-cy;
      if(sx<1||sx>=W-1||sy<1||sy>=H-1)continue;put(sx,sy,P.FLY,5);const k=sy*W+sx;lit[k-1]=lit[k+1]=lit[k-W]=lit[k+W]=2}
    // 水面：上の景色を縦に縮めて映し、行ごとに1pxずらす。水に入った体は市松で沈める
    {const x0=Math.max(0,POND.x0-cx),x1=Math.min(W-1,POND.x1-cx),wy=POND.y0-cy;
      for(let y=Math.max(0,wy);y<=Math.min(H-1,POND.y1-cy);y++){const dr=y-wy,sy=GROUNDY-cy-1-dr*2,sh=Math.round(Math.sin(t*1.8+y*1.1));
        for(let x=x0;x<=x1;x++){const k=y*W+x,wx=x+cx,sd=Math.min(wx-POND.x0,POND.x1-wx),isW=fbI[k]>=P.WA0&&fbI[k]<=P.WA2;
          if(dr===0&&((wx+Math.floor(t*3))%11<3)){fbI[k]=P.WA2;continue}
          if(!isW){if((wx+y)&1){fbI[k]=sd<3?P.WA2:P.WA1}continue}
          if(((wx+y)&1)===0&&sy>=0){const q=sy*W+clamp(x+sh,0,W-1);fbI[k]=fbI[q];fbL[k]=fbL[q]}
          else fbI[k]=sd<3?P.WA2:sd<10||dr<3?P.WA1:P.WA0}}}
    const flick=(hash2(Math.floor(t*9),77)>0.8)?-1:0;
    for(const l of LAMPS){const sx=l.x-cx,sy=l.y-cy;if(sx>-60&&sx<W+60&&sy>-60&&sy<H+60)addLight(sx,sy,15+flick,30+flick,50,0)}
  }
  const L0=LUT[0];
  for(let k=0;k<N;k++){const v=lit[k];out[k]=v?LUT[v][fbL[k]*NPAL+fbI[k]]:L0[fbL[k]*NPAL+fbI[k]]}
  if(POST.on&&POST.ok){for(let k=0;k<N;k++)aux[k]=(EMIPACK[fbI[k]]|((fbL[k]*40)<<24))>>>0;POST.cx=cx;POST.cy=cy}
}

// ============================================================
//  入力（ZANKO と同じ：2度押しダッシュ、マウス左＝斬る・右＝ジャンプ、タッチ、パッド）
// ============================================================
const $=id=>document.getElementById(id);
const frame=$('frame'),canvas=$('c'),ctx=canvas.getContext('2d');
let img=null,view=null,isTouch=matchMedia('(pointer:coarse)').matches;

// ============================================================
//  後処理（ドットの絵の上に WebGL を重ねる。切れば元の絵のまま）
//  ブルームは「光る色の画素」だけから作る。番号で持っているので、肌や白い服はにじまない
// ============================================================
const glc=$('gl');let gl=null,GP=null,GT=null,GN=null,glScale=1;
const VS='attribute vec2 p;varying vec2 v;uniform float fy;void main(){v=vec2(p.x*.5+.5,fy>0.?1.-(p.y*.5+.5):p.y*.5+.5);gl_Position=vec4(p,0.,1.);}';
const PREC='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';      // スマホの GPU は精度が粗いことがある。使えるなら高精度にする
const FS_BLUR=PREC+'varying vec2 v;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316;c+=(texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}';
const FS_FINAL=PREC+`varying vec2 v;
uniform sampler2D tB,tA,tS,tW,tD,tN;uniform vec2 nOff;uniform vec2 res;uniform float time,uBloom,uDof,uDofF,uSoft,uGrade,uFx,uFog,uCA;
uniform vec4 wave[4];uniform vec4 lt[12];uniform vec3 ltc[12];uniform vec3 haze;
float h21(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
vec3 scene(vec2 uv){
  vec2 q=(floor(uv*res)+.5)/res;vec3 b=texture2D(tB,q).rgb;float lay=floor(texture2D(tA,q).a*6.375+.5);
  if(uDof>0.){float a=lay<.5?.25:lay<1.5?.95:lay<2.5?.8:lay<3.5?.42:lay<4.5?.1:lay<5.5?0.:.9*uDofF;b=mix(b,texture2D(tD,uv).rgb,a*uDof);}
  if(uFog>0.&&lay<3.5){float n=vn(vec2(uv.x*res.x*.011+time*.035,uv.y*res.y*.05))*vn(vec2(uv.x*res.x*.028-time*.02,uv.y*res.y*.02+3.));
    float band=smoothstep(.8,.3,abs(uv.y-.6)*2.2);b=mix(b,haze,n*band*.6*uFog*(lay<.5?.35:1.));}
  return b;}
void main(){
  vec2 uv=v,px=v*res;
  if(uFx>0.)for(int i=0;i<4;i++){vec2 d=px-wave[i].xy;float r=length(d)+.001,k=exp(-pow((r-wave[i].z)/6.,2.))*wave[i].w;uv+=d/r*k/res;}
  vec3 c;
  if(uCA>0.){vec2 o=(uv-.5)*uCA*.0045;c=vec3(scene(uv+o).r,scene(uv).g,scene(uv-o).b);}else c=scene(uv);
  if(uSoft>0.)for(int i=0;i<12;i++){vec2 d=(px-lt[i].xy)*vec2(1.,1.15);c+=ltc[i]*exp(-dot(d,d)/(lt[i].z*lt[i].z+.01))*lt[i].w*uSoft;}
  if(uBloom>0.)c+=texture2D(tS,uv).rgb*.5*uBloom+texture2D(tW,uv).rgb*.62*uBloom;
  if(uGrade>0.){c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.32);c*=vec3(1.03,1.,.98);
    float vg=smoothstep(1.05,.3,length((v-.5)*vec2(1.,.85))*1.5);c*=mix(.6,1.,vg);
    c+=(texture2D(tN,(mod(floor(px)+nOff,128.)+.5)/128.).r-.5)*.04;}
  gl_FragColor=vec4(c,1.);}`;
function glProg(fs){const mk=(t,src)=>{const sh=gl.createShader(t);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh};
  const pr=gl.createProgram();gl.attachShader(pr,mk(gl.VERTEX_SHADER,VS));gl.attachShader(pr,mk(gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(pr,0,'p');gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));
  const u={};const n=gl.getProgramParameter(pr,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(pr,i);u[a.name.replace('[0]','')]=gl.getUniformLocation(pr,a.name)}
  return{pr,u}}
function glTex(w,h){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
function glTarget(w,h){const t=glTex(w,h),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f,w,h}}
function postInit(){
  try{gl=glc.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true});if(!gl)return;
    GP={blur:glProg(FS_BLUR),fin:glProg(FS_FINAL)};
    const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    glc.addEventListener('webglcontextlost',e=>{e.preventDefault();POST.ok=false;postShow()});
    // 粒（グレイン）用のノイズ。シェーダーの中で乱数を計算すると、精度の粗い GPU で輪の模様になって流れたため、画像で持つ
    {const n=new Uint8Array(128*128*4);for(let i=0;i<n.length;i++)n[i]=(Math.random()*256)|0;GN=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,GN);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,128,0,gl.RGBA,gl.UNSIGNED_BYTE,n);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT)}
    POST.ok=true;
  }catch(err){console.warn('後処理は使えません：',err);POST.ok=false;gl=null}
}
function postResize(scale){if(!gl||!POST.ok)return;
  glScale=Math.max(1,Math.min(scale,Math.floor(Math.sqrt(2.4e6/(W*H)))));glc.width=W*glScale;glc.height=H*glScale;
  const hw=Math.max(1,W>>1),hh=Math.max(1,H>>1);
  GT={B:glTex(W,H),A:glTex(W,H),a:glTarget(W,H),b:glTarget(W,H),c:glTarget(hw,hh),d:glTarget(hw,hh),e:glTarget(W,H),f:glTarget(W,H)};
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
function postShow(){const on=POST.on&&POST.ok&&!!GT;glc.style.display=on?'block':'none';return on}
function postDraw(){
  const g=gl,bl=GP.blur,fi=GP.fin;
  g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);
  g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,GT.B);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,W,H,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(out.buffer));
  g.bindTexture(g.TEXTURE_2D,GT.A);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,W,H,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(aux.buffer));
  const pass=(src,dst,dx,dy)=>{g.bindFramebuffer(g.FRAMEBUFFER,dst.f);g.viewport(0,0,dst.w,dst.h);g.bindTexture(g.TEXTURE_2D,src);g.uniform2f(bl.u.d,dx,dy);g.drawArrays(g.TRIANGLES,0,3)};
  g.useProgram(bl.pr);g.uniform1i(bl.u.t,0);g.uniform1f(bl.u.fy,0);
  if(POST.bloom){pass(GT.A,GT.a,1/W,0);pass(GT.a.t,GT.b,0,1/H);pass(GT.b.t,GT.c,3/W,0);pass(GT.c.t,GT.d,0,3/H);pass(GT.d.t,GT.c,5/W,0);pass(GT.c.t,GT.d,0,5/H)}
  if(POST.dof){pass(GT.B,GT.e,1.1/W,0);pass(GT.e.t,GT.f,0,1.1/H);pass(GT.f.t,GT.e,1.6/W,0);pass(GT.e.t,GT.f,0,1.6/H)}
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,glc.width,glc.height);g.useProgram(fi.pr);g.uniform1f(fi.u.fy,1);
  const bind=(i,t,name)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(g.TEXTURE_2D,t);g.uniform1i(fi.u[name],i)};
  bind(0,GT.B,'tB');bind(1,GT.A,'tA');bind(2,GT.b.t,'tS');bind(3,GT.d.t,'tW');bind(4,GT.f.t,'tD');bind(5,GN,'tN');g.activeTexture(g.TEXTURE0);
  g.uniform2f(fi.u.nOff,(Math.random()*128)|0,(Math.random()*128)|0);
  g.uniform2f(fi.u.res,W,H);g.uniform1f(fi.u.time,simT);
  g.uniform1f(fi.u.uBloom,POST.bloom?1:0);g.uniform1f(fi.u.uDof,POST.dof?1:0);g.uniform1f(fi.u.uDofF,POST.dofFront?1:0);g.uniform1f(fi.u.uSoft,POST.soft?1:0);
  g.uniform1f(fi.u.uGrade,POST.grade?1:0);g.uniform1f(fi.u.uFx,POST.fx?1:0);g.uniform1f(fi.u.uFog,POST.fog?1:0);g.uniform1f(fi.u.uCA,POST.fx?0.45+POST.ca:0);
  g.uniform3f(fi.u.haze,POST.haze[0],POST.haze[1],POST.haze[2]);
  const wv=new Float32Array(16);POST.waves.forEach((w,i)=>{const u=w.t/w.max;wv[i*4]=w.x-POST.cx;wv[i*4+1]=w.y-POST.cy;wv[i*4+2]=Math.pow(u,0.6)*w.max*3;wv[i*4+3]=w.s*(1-u)});
  g.uniform4fv(fi.u.wave,wv);
  const la=new Float32Array(48),lc=new Float32Array(36),cool=Math.max(0.45,nightness);
  for(let i=0;i*4<POST.lights.length&&i<12;i++){const L=POST.lights,b=L[i*4+3];la[i*4]=L[i*4];la[i*4+1]=L[i*4+1];la[i*4+2]=L[i*4+2]*0.6;la[i*4+3]=b?0.26*cool:0.3*nightness;
    lc[i*3]=b?0.35:1.0;lc[i*3+1]=b?0.8:0.7;lc[i*3+2]=b?1.0:0.36}
  g.uniform4fv(fi.u.lt,la);g.uniform3fv(fi.u.ltc,lc);
  g.drawArrays(g.TRIANGLES,0,3);
}

function layout(){
  const fw=frame.clientWidth,fh=frame.clientHeight;if(!fw||!fh)return;
  const band=fh/fw>1.25,bh=band?Math.round(Math.min(fw*0.8,fh*0.56)):fh,dpr=window.devicePixelRatio||1;
  const f=Math.max(1,Math.round(bh*dpr/((VIEWER==='eyes'||VIEWER==='hero'||CH)?132:VIEWER?176:256)));
  const nw=clamp(Math.ceil(fw*dpr/f),160,VWMAX),nh=clamp(Math.ceil(bh*dpr/f),120,VHMAX);
  $('view').style.height=bh+'px';frame.classList.toggle('band',band);
  frame.style.setProperty('--vh',bh+'px');      // 縦持ちで、絵の下にボタンを置くための高さ（大きい頭身の見比べ）
  if(img&&nw===W&&nh===H&&canvas.style.width===(W*f/dpr)+'px'){measureButtons();return}
  W=nw;H=nh;canvas.width=W;canvas.height=H;canvas.style.width=(W*f/dpr)+'px';canvas.style.height=(H*f/dpr)+'px';
  frame.classList.toggle('band',band);$('view').style.height=bh+'px';
  alloc();img=ctx.createImageData(W,H);view=new Uint32Array(img.data.buffer);postResize(f);postShow();
  R.cam.x=clamp(R.cam.x,0,Math.max(0,WORLD-W));R.cam.y=clamp(R.cam.y,0,Math.max(0,WORLDH-H));measureButtons();
}
const KEYMAP={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'jump',KeyK:'jump',KeyX:'jump',KeyJ:'attack',KeyZ:'attack',ShiftLeft:'dash',ShiftRight:'dash',KeyL:'dash',KeyC:'dash'};
const held={left:false,right:false,jump:false,dash:false,attack:false},latch={jump:0,dash:0,attack:0};
let tapDash=null,lastTap={dir:0,at:0},dashLatch=0,rmbRecent=0,padSeen=false;
const mouse={attack:false,jump:false};
function wake(){if(AU&&!AU.ready)try{AU.start();AU.setPlay(true)}catch(_){}}
addEventListener('keydown',e=>{const act=KEYMAP[e.code];if(act)e.preventDefault();if(e.repeat)return;wake();
  if(e.code==='KeyT'){todGo=true;return}
  if(e.code==='KeyP'){POST.on=!POST.on;postShow();postUI();return}
  if(e.code==='KeyH'&&!VIEWER){setHero();return}
  if(e.code==='KeyB'){if(CH)setExpr((chExpr+1)%CH.EXPR.length);else setEye(EYE_ORDER[(EYE_ORDER.indexOf(R.eye)+1)%6]);return}
  if(e.code==='KeyM'&&AU){AU.setVol('bgm',AU.vol.bgm>0?0:50);return}
  if(!act)return;held[act]=true;if(act in latch)latch[act]=2;
  if(act==='left'||act==='right'){const dir=act==='left'?-1:1,now=performance.now();if(lastTap.dir===dir&&now-lastTap.at<240)tapDash={dir};lastTap={dir,at:now}}});
addEventListener('keyup',e=>{const act=KEYMAP[e.code];if(act)held[act]=false});
const stickEl=$('stick'),knob=$('stickKnob'),stick={id:null,ox:0,oy:0,axis:0},pointers=new Map();
let buttons=[];
function measureButtons(){buttons=[...document.querySelectorAll('.tbtn')].map(el=>{const r=el.getBoundingClientRect();return{el,act:el.dataset.act,x:r.left+r.width/2,y:r.top+r.height/2,r:r.width/2}})}
function buttonAt(x,y){let best=null,bd=1e9;for(const b of buttons){if(!b.r)continue;const d=Math.hypot(x-b.x,y-b.y)/b.r;if(d<1.75&&d<bd){best=b;bd=d}}return best}
function showButtons(on){for(const b of buttons)b.el.classList.toggle('on',!!on[b.act])}
function stickStart(e){const half=(stickEl.offsetWidth||116)/2+6;stick.id=e.pointerId;stick.ox=clamp(e.clientX,half,frame.clientWidth*0.5);stick.oy=clamp(e.clientY,half,frame.clientHeight-half);stickEl.style.left=stick.ox+'px';stickEl.style.top=stick.oy+'px';stickEl.classList.add('active');stickMove(e)}
function stickMove(e){const reach=(stickEl.offsetWidth||116)*0.31;let dx=e.clientX-stick.ox;
  if(Math.abs(dx)>reach){stick.ox=e.clientX-Math.sign(dx)*reach;stickEl.style.left=stick.ox+'px';dx=Math.sign(dx)*reach}
  stick.axis=Math.abs(dx)<reach*0.3?0:Math.sign(dx);knob.style.transform='translate('+dx+'px,'+clamp(e.clientY-stick.oy,-reach*0.4,reach*0.4)+'px)'}
function stickEnd(){stick.id=null;stick.axis=0;stickEl.classList.remove('active');stickEl.style.left=stickEl.style.top='';knob.style.transform=''}
function setTouch(v){if(isTouch===v)return;isTouch=v;document.body.classList.toggle('touch',v);layout()}
function press(act){latch[act]=2;if(act==='dash')dashLatch=C.DASH_T}
frame.addEventListener('pointerdown',e=>{wake();
  if(e.pointerType==='touch')setTouch(true);
  if(e.target.closest('button,#postPanel')||e.pointerType!=='touch')return;
  e.preventDefault();
  if(stick.id===null&&e.clientX<frame.clientWidth*0.45&&!buttonAt(e.clientX,e.clientY)){stickStart(e);return}
  const b=buttonAt(e.clientX,e.clientY);pointers.set(e.pointerId,b?b.act:null);if(b)press(b.act)});
addEventListener('pointermove',e=>{if(e.pointerId===stick.id)stickMove(e);
  else if(pointers.has(e.pointerId)){const b=buttonAt(e.clientX,e.clientY),was=pointers.get(e.pointerId),now=b?b.act:null;if(now!==was){pointers.set(e.pointerId,now);if(now)press(now)}}});
function pointerEnd(e){if(e.pointerId===stick.id)stickEnd();pointers.delete(e.pointerId)}
addEventListener('pointerup',pointerEnd);addEventListener('pointercancel',pointerEnd);
for(const type of ['touchend','touchcancel'])addEventListener(type,e=>{if(e.touches.length===0&&(stick.id!==null||pointers.size)){stickEnd();pointers.clear();showButtons({})}},{passive:true});
const mouseAct=e=>e.button===0?'attack':e.button===2?'jump':null;
frame.addEventListener('mousedown',e=>{const act=mouseAct(e);if(!act||e.target.closest('button,#postPanel'))return;e.preventDefault();mouse[act]=true;latch[act]=2;if(act==='jump')rmbRecent=3});
addEventListener('mouseup',e=>{const act=mouseAct(e);if(act)mouse[act]=false});
frame.addEventListener('contextmenu',e=>e.preventDefault());
function releaseAll(){for(const k in held)held[k]=false;mouse.attack=mouse.jump=false;dashLatch=0;tapDash=null;stickEnd();pointers.clear();showButtons({})}
addEventListener('blur',releaseAll);
$('todBtn').addEventListener('click',()=>{todGo=true});
const POSTKEYS=[['on','演出ぜんぶ'],['bloom','ブルーム（光る色だけにじむ）'],['soft','やわらかい光の輪'],['dof','被写界深度（遠景をぼかす）'],['dofFront','　└ 手前もぼかす（最前面の枝葉・シダ）'],['fog','流れる霞'],['grade','色調整・ビネット・粒'],['fx','衝撃波の歪み・色ずれ']];
function postUI(){const box=$('postList');box.innerHTML='';
  for(const [k,name] of POSTKEYS){const b=document.createElement('button');b.className='pbtn'+(POST[k]?' on':'')+(k==='on'?' master':'');b.textContent=name+'：'+(POST[k]?'ON':'OFF');
    if(k!=='on'&&!POST.on||k==='dofFront'&&!POST.dof)b.disabled=true;b.addEventListener('click',()=>{POST[k]=!POST[k];postShow();postUI()});box.appendChild(b)}
  $('postNote').textContent=POST.ok?'':'この環境では WebGL が使えないため、演出は出ません。';
  $('postBtn').textContent='演出：'+(POST.on&&POST.ok?'ON':'OFF')}
$('postBtn').addEventListener('click',()=>{$('postPanel').classList.toggle('show')});
function setEye(v){R.eye=v;$('eyeBtn').textContent='目：'+EYES[v]}
// 操作キャラの切り替え（H キー／右上のボタン）。骨組みと当たり判定は同じなので、その場で見た目だけ替わる。選択は保存しない
const HEROES=[[undefined,'今の主人公'],['white','フードの男']];
function setHero(look){const A=ACT[0][0];if(arguments.length===0)look=HEROES[(HEROES.findIndex(h=>h[0]===A.look)+1)%HEROES.length][0];A.look=look;A.tailA.init=A.tailB.init=A.pony.init=A.chest.init=false;
  const b=$('heroBtn');if(b)b.textContent='キャラ：'+(HEROES.find(h=>h[0]===look)||[0,'フードの男（現代風）'])[1]}
// 大きい頭身の見比べでは、同じボタンで主人公の目の型を替える（基準の3種：たれ目 → つり目 → 半目）
let chChest=1;function setChest(v){chChest=v;for(const c of CH.list)c.chest=v;const b=$('chestBtn');if(b)b.textContent='胸の揺れ：'+CH.CHEST[v]}
if($('chestBtn'))$('chestBtn').addEventListener('click',()=>setChest((chChest+1)%CH.CHEST.length));
let chBust=0;function setBust(v){chBust=v;for(const c of CH.list)c.bust=v;const b=$('bustBtn');if(b)b.textContent='胸の大きさ：'+CH.BUST[v]}
if($('bustBtn'))$('bustBtn').addEventListener('click',()=>setBust((chBust+1)%CH.BUST.length));
let heroEye=1;function setHeroEye(v){heroEye=v;const k=CH.EYE_BASE[v];for(const c of CH.list)if(c.kind==='hero')c.eye=k;const b=$('heroBtn');if(b)b.textContent='主人公の目：'+CH.EYE[k].name}
if($('heroBtn'))$('heroBtn').addEventListener('click',()=>CH?setHeroEye((heroEye+1)%CH.EYE_BASE.length):setHero());
// 大きい頭身の見比べでは、同じボタンで表情を切り替える（自動 → 通常 → 横目 → 微笑み → にっこり）
let chExpr=0;function setExpr(v){chExpr=v;for(const c of CH.list)c.expr=v;$('eyeBtn').textContent='表情：'+CH.EXPR[v]}
$('eyeBtn').addEventListener('click',()=>CH?setExpr((chExpr+1)%CH.EXPR.length):setEye(EYE_ORDER[(EYE_ORDER.indexOf(R.eye)+1)%6]));
let ext=null;                               // 検証用：外から入れる入力
function readInput(){
  if(ext)return Object.assign({},ext);
  const inp={left:held.left,right:held.right,jump:held.jump||mouse.jump,dash:held.dash,attack:held.attack||mouse.attack};
  if(dashLatch>0){dashLatch--;inp.dash=true}
  if(rmbRecent>0){rmbRecent--;inp.jumpAirDash=true}
  if(stick.axis<0)inp.left=true;if(stick.axis>0)inp.right=true;
  const tt={};for(const act of pointers.values())if(act){inp[act]=true;tt[act]=true}
  if(tt.dash)inp.autoDash=true;
  if(isTouch)showButtons(tt);
  const pads=navigator.getGamepads?navigator.getGamepads():[];
  for(const g of pads){if(!g)continue;const b=i=>g.buttons[i]&&g.buttons[i].pressed;
    if(b(14)||g.axes[0]<-0.5)inp.left=true;if(b(15)||g.axes[0]>0.5)inp.right=true;
    if(b(0))inp.jump=true;if(b(2))inp.attack=true;if(b(1)||b(5)||b(7))inp.dash=true;
    if(!padSeen&&(b(0)||b(1)||b(2))){padSeen=true;wake()}}
  for(const k in latch)if(latch[k]>0){inp[k]=true;latch[k]--}
  if(tapDash){const dir=(inp.right?1:0)-(inp.left?1:0);if(dir!==tapDash.dir)tapDash=null;else inp.dash=inp.autoDash=true}
  if(inp.left&&inp.right){inp.left=lastTap.dir<0;inp.right=lastTap.dir>0}
  return inp;
}

// ---- 進行 ----
// 見比べ用の台本（同じ入力を2人に流す）
const SCRIPT=[[{},50],[{right:1},32],[{right:1,dash:1},20],[{right:1},6],[{right:1,jump:1},14],[{right:1},30],[{},25],
  [{attack:1},2],[{},7],[{attack:1},2],[{},8],[{attack:1},2],[{},36],[{attack:1},52],[{},46],[{jump:1},10],[{jump:1,attack:1},2],[{},40],
  [{left:1,dash:1,jump:1},3],[{left:1,dash:1},12],[{left:1,attack:1},2],[{left:1},30],[{right:1},2],[{},40],
  [{right:1,dash:1},7],[{right:1,dash:1,attack:1},2],[{right:1},6],[{},34],[{left:1,dash:1},7],[{left:1,dash:1,attack:1},2],[{left:1},6],[{},30],[{right:1},2],[{},24]];      // 最後の2回は地上のダッシュ斬り（右と左）
const EYEROW={x0:150,dx:36,cx:150+2.5*36-10,w:236};      // 目の形の見比べの並び（左端、間隔、映す中心、収まる幅）
const SCRIPT_PAN=[[{},150],[{right:1},150],[{},150],[{left:1},150],[{},60]],SCRIPT_STAY=[[{},900]];      // 狭い画面では主人公が端から端へ歩いて、画面を送る
const SCRIPT_CALM=[[{},170],[{right:1},30],[{},130],[{left:1},30],[{},150],[{right:1},2],[{},60]];      // 大きい頭身の見比べ用：立つ・歩く・立つだけ
let auto=VIEWER,sci=0,scf=0;
function newSims(){
  if(!VIEWER){ACT=[[mkActor(1,0),sim]];const m=/[?&]hero=(\w+)/.exec(location.search);if(m&&LOOKS[m[1]])ACT[0][0].look=m[1];const hb=$('heroBtn');if(hb)hb.textContent='キャラ：'+(ACT[0][0].look==='white'?'フードの男':ACT[0][0].look?'フードの男（現代風）':'今の主人公')}      // ?hero=white / ?hero=modern で、本体をフードの男で遊べる
  else if(VIEWER==='hero'){ACT=[[mkActor(1,-44),Z.create()],[mkActor(1,0),Z.create()],[mkActor(1,44),Z.create()]];ACT[0][0].label='今の主人公';ACT[1][0].look='white';ACT[1][0].label='フードの男・ファンタジー風';ACT[2][0].look='modern';ACT[2][0].label='フードの男・現代風';for(const a of ACT){a[1].enemies.length=0;a[1].p.x+=90}sim=ACT[0][1]}
  else if(VIEWER==='chibi'){ACT=[[mkActor(1,0),Z.create()]];ACT[0][0].label='主人公 32px（今の基準）';ACT[0][1].enemies.length=0;ACT[0][1].p.x+=90;sim=ACT[0][1];
    CH.list.length=0;CH.make('op',NPC.x+42,GROUNDY,1).label='オペレーター 50px';CH.make('hero',sim.p.x-34,GROUNDY,1).label='主人公 50px・頭21px';NPC.label='オペレーター 32px';setExpr(chExpr);setHeroEye(heroEye);setChest(chChest);setBust(chBust)}
  else if(VIEWER==='chibieyes'){ACT=[[mkActor(1,0),Z.create()]];ACT[0][0].label='主人公 32px';ACT[0][1].enemies.length=0;ACT[0][1].p.x=EYEROW.x0-34;sim=ACT[0][1];NPC.label='オペレーター 32px';
    CH.list.length=0;CH.EYELIST.forEach((v,i)=>{const c=CH.make('op',EYEROW.x0+i*EYEROW.dx,GROUNDY,1);c.eye=v[0];c.fixed=true;c.label=v[1]});setExpr(chExpr)}
  else if(VIEWER==='eyes'){ACT=EYE_ORDER.map((e,i)=>{const A=mkActor(1,(i-2.5)*36);A.eye=e;A.label=EYES[e];return[A,Z.create()]});for(const a of ACT){a[1].enemies.length=0;a[1].p.x+=110}sim=ACT[0][1]}
  else{ACT=[[mkActor(1,-58),Z.create()],[mkActor(1,0),Z.create()],[mkActor(1.5,62),Z.create()]];ACT[0][0].label='今の基準（約32px・頭7px）';ACT[1][0].big=true;ACT[1][0].label='3頭身寄り（約36px・頭13px）';ACT[2][0].label='一回り大きく（約48px・頭11px）';for(const a of ACT){a[1].enemies.length=0;a[1].p.x+=60}sim=ACT[0][1]}
  if(VIEWER){for(const el of document.querySelectorAll('.tag'))el.remove();for(const A of ACT.map(a=>a[0]).concat(CH?[NPC,...CH.list]:[])){A.tag=document.createElement('div');A.tag.className='tag';A.tag.textContent=A.label;document.body.appendChild(A.tag)}}
  for(const [A,s] of ACT){A.lastX=s.p.x;actorStep(A,s)}
  sci=scf=0;
}
function scriptInput(){const SC=VIEWER==='chibieyes'?(W>=EYEROW.w?SCRIPT_STAY:SCRIPT_PAN):CH?SCRIPT_CALM:SCRIPT,st=SC[sci];if(++scf>=st[1]){scf=0;if(++sci>=SC.length){newSims();return{}}}return Object.assign({},st[0])}
function tick(){
  const inp=auto?scriptInput():readInput();
  for(const [A,s] of ACT){Z.step(s,inp);
    for(const e of s.events){fxEvent(e,A);if(A===ACT[0][0]&&AU)try{AU.event(e)}catch(_){}}
    s.events.length=0;actorStep(A,s)}
  fxStep();
}
const hpEl=$('hp'),todEl=$('tod');let hpShown=-1,todShown='';
function hud(){const hp=Math.max(0,sim.p.hp);if(hp!==hpShown){hpShown=hp;hpEl.style.width=(hp/C.HP*100)+'%'}
  const nm=TODNAME[Math.round(tod)%4];if(nm!==todShown){todShown=nm;todEl.textContent=nm}
  if(VIEWER){const k=parseFloat(canvas.style.width)/W,r=canvas.getBoundingClientRect(),cx=Math.round(R.cam.x),cy=Math.round(R.cam.y);
    ACT.forEach(([A,s],i)=>{const el=A.tag;el.style.left=(r.left+(A.pose.x-cx)*k)+'px';el.style.top=(r.top+(s.p.y-cy+7+(CH?9:(i&1)*9))*k)+'px'});
    if(VIEWER==='chibieyes')ACT[0][0].tag.style.visibility=W<EYEROW.w?'hidden':'';      // 狭い画面では主人公を描かない（画面を送る役だけ。顔に重なるため）
    if(CH){[NPC,...CH.list].forEach((c,i)=>{c.tag.style.left=(r.left+(c.x-cx)*k)+'px';c.tag.style.top=(r.top+(GROUNDY-cy+7+(i&1)*9)*k)+'px';c.tag.style.visibility=(c.x-cx<-6||c.x-cx>W+6)?'hidden':''});
      for(const el of document.querySelectorAll('.tag')){const hw=el.offsetWidth/2+4;el.style.left=clamp(parseFloat(el.style.left),hw,innerWidth-hw)+'px'}}}}
function present(){if(!img)return;if(POST.on&&POST.ok&&GT){try{postDraw()}catch(err){console.warn(err);POST.ok=false;postShow()}}
  if(!(POST.on&&POST.ok&&GT)){view.set(out);ctx.putImageData(img,0,0)}hud()}
document.body.classList.toggle('viewer',!!VIEWER);document.body.classList.toggle('eyes',VIEWER==='eyes'||VIEWER==='hero');document.body.classList.toggle('chibi',!!CH);
if(VIEWER)$('modeBtn').addEventListener('click',()=>{auto=!auto;$('modeBtn').textContent=auto?'自動再生中（押すと自分で操作）':'自分で操作中（押すと自動再生）';newSims();releaseAll()});
addEventListener('resize',layout);if(window.visualViewport)visualViewport.addEventListener('resize',layout);
$('ver').textContent='pixel-field '+VERSION;
postInit();
document.body.classList.toggle('touch',isTouch);layout();newSims();postUI();
R.cam.x=clamp(sim.p.x-W/2,0,WORLD-W);R.cam.y=clamp(sim.p.y-REF,0,WORLDH-H);
window.__game={get sim(){return sim},get view(){return[W,H]},get cam(){return[Math.round(R.cam.x),Math.round(R.cam.y)]},R,get ACT(){return ACT},
  step(n){for(let i=0;i<(n||1);i++)tick();render(sim);present()},input(k){ext=k;auto=false},
  setTod(v){tod=v;todGo=false;todHold=1e9},layout,POST,postUI,postShow};
let last=performance.now(),acc=0,camSet=false;
function loop(now){
  requestAnimationFrame(loop);                         // 先に次のコマを予約する（途中で落ちても止まらない）
  if(!img){layout();last=now;if(!img)return}           // 読みこみ時に枠の大きさが 0 だった場合は、ここで作り直す
  if(!camSet){camSet=true;R.cam.x=clamp(sim.p.x-W/2,0,Math.max(0,WORLD-W));R.cam.y=clamp(sim.p.y-REF,0,Math.max(0,WORLDH-H))}
  acc+=Math.min(0.1,(now-last)/1000);last=now;let n=0;while(acc>=1/60&&n<5){tick();acc-=1/60;n++}
  render(sim);present()}
if(window.ResizeObserver)new ResizeObserver(()=>layout()).observe(frame);
if(!/[?&]manual/.test(location.search))requestAnimationFrame(loop);
})();
