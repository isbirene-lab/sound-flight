// A moving, screen-printed finale. All drawing coordinates use a 600-unit-high
// stage; the distance between the two poppers follows the real viewport.
import { drawAvatar } from './paper-art.js';

const turn = Math.PI * 2;
const pine = '#142e27';
const paper = ['#f3e8c9','#d9543d','#d2ad63','#afc5bd','#dc9776','#84a38a'];
const clamp = (v,lo,hi) => Math.min(hi,Math.max(lo,v));
let threadTile;
const stocks = new Map();

function sheet(w,h) {
  const out=document.createElement('canvas'); out.width=w; out.height=h; return out;
}
function seeded(seed){
  return () => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296);
}
function stockTile(){
  if(threadTile)return threadTile;
  threadTile=sheet(220,220);
  const c=threadTile.getContext('2d'), rand=seeded(9461);
  for(let i=0;i<4750;i++){
    const x=rand()*220,y=rand()*220;
    c.fillStyle=i%3?'rgba(255,247,213,.19)':'rgba(20,30,24,.19)';
    c.fillRect(x,y,.4+rand()*1.1,.38+rand()*.85);
    if(i%13===0){
      c.strokeStyle=i%2?'rgba(252,242,216,.20)':'rgba(17,32,25,.15)';
      c.lineWidth=.55+rand()*.5;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+1+rand()*3.8,y-1+rand()*2);c.stroke();
    }
  }
  return threadTile;
}
function stock(color){
  if(stocks.has(color))return stocks.get(color);
  const out=sheet(200,200), c=out.getContext('2d');
  c.fillStyle=color;c.fillRect(0,0,200,200);c.drawImage(stockTile(),0,0,200,200);
  stocks.set(color,out);return out;
}
function cut(c,d,color,textured=false){
  const path=new Path2D(d);
  c.fillStyle=textured ? c.createPattern(stock(color),'repeat') : color;
  c.fill(path);return path;
}
function disk(c,x,y,a,b,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,turn);c.fill();
}
function spark(c,x,y,r,color,rotate=0){
  c.save();c.translate(x,y);c.rotate(rotate);
  c.beginPath();c.moveTo(0,-r);c.lineTo(r*.17,-r*.2);
  c.lineTo(r*.87,0);c.lineTo(r*.16,r*.20);c.lineTo(0,r);
  c.lineTo(-r*.19,r*.16);c.lineTo(-r*.84,0);c.lineTo(-r*.16,-r*.19);
  c.closePath();c.fillStyle=color;c.fill();c.restore();
}
function curve(c,d,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(d));
}
const flakes=Array.from({length:75},((r)=>()=>({
  x:r(), y:r(), speed:35+77*r(), amplitude:5+11*r(), a:r()*turn, w:2+4*r(),
  color:paper[Math.floor(r()*paper.length)],kind:Math.floor(r()*4),
}))(seeded(1964)));

function confetti(c,w,t) {
  const count=Math.round(clamp(w/11,32,75));
  for(const bit of flakes.slice(0,count)){
    const x=w*bit.x+Math.sin(bit.a+t*.96)*bit.amplitude;
    const y=(bit.y*660+t*bit.speed)%660-30;
    c.save();c.translate(x,y);c.rotate(bit.a+t*1.17);
    const r=bit.w;
    if(bit.kind===0)spark(c,0,0,r,bit.color);
    else if(bit.kind===1)disk(c,0,0,r*.8,r*.45,bit.color);
    else{
      c.fillStyle=bit.color;
      c.fillRect(-r*.45,-r,r*.9*(.65+.33*Math.sin(t*2+bit.a)),r*2);
    }
    c.restore();
  }
}

const bursts=[
  {x:.19,y:166, r:111, offset:.18, color:'#eea778',fold:'#db6250',seed:11},
  {x:.78,y:110, r:131, offset:.06, color:'#e2c57f',fold:'#a88c56',seed:37},
  {x:.36,y:51,  r:85,  offset:.71, color:'#b4ccc3',fold:'#8aa5a0',seed:19},
  {x:.88,y:280, r:80,  offset:.43, color:'#ed9276',fold:'#ac5443',seed:57},
  {x:.09,y:319, r:63,  offset:.54, color:'#c3d1c6',fold:'#a2aea0',seed:87},
];
function fireworks(c,w,t) {
  const compact=clamp(w/800,.63,1.04);
  for(const b of bursts){
    const life=(t/3.9+b.offset)%1;
    if(life>.88)continue;
    const norm=life/.88, pushed=1-Math.pow(1-norm,2.45);
    c.save();c.translate(w*b.x,b.y);
    c.globalAlpha=Math.min(1,(1-norm)*4.8+.10);
    const max=b.r*compact, rand=seeded(b.seed);
    for(let i=0;i<20;i++){
      const angle=(i+.24*rand())*turn/20;
      const extent=max*(.69+.38*rand());
      const r=Math.max(1,pushed*extent);
      const len=(13+29*rand())*compact*(.56+Math.sin(norm*Math.PI)*.66);
      const thick=2.6+4.1*rand();
      const end=r+len;
      c.save();c.rotate(angle+b.seed*.035);
      // Each spoke is a long scissor-cut, folded in two like a sliver of foil.
      c.beginPath();c.moveTo(r,-thick*.22);c.lineTo(r+len*.34,-thick*.57);
      c.lineTo(end,-thick*.18);c.lineTo(end+2,.5);c.lineTo(r+len*.32,thick*.69);
      c.closePath();c.fillStyle=b.color;c.fill();
      c.fillStyle=b.fold;c.beginPath();c.moveTo(r+len*.2,0);c.lineTo(end,.3);
      c.lineTo(r+len*.32,thick*.69);c.closePath();c.fill();
      if(i%5===0) spark(c,end+5,0,2.8,b.color,angle);
      else if(i%3===0) disk(c,end+4+rand()*4,0,1.8,1.35,'#efe0ac');
      if(i%4===0 && norm<.8) {
        c.fillStyle=b.fold;c.fillRect(r*.52,-.58,2+len*.18,1.15);
      }
      c.restore();
    }
    spark(c,0,0,(1-norm)*8.5+1,b.color,norm*.2);
    c.restore();
  }
}

function ribbon(c,k,p,t,mirror) {
  // A thin drop shadow just under one side of the paper gives the spiral a front and back.
  const extent=.20+.8*Math.sin(p*Math.PI);
  for(let side=0;side<2;side++){
    c.beginPath();
    for(let j=0;j<=38;j++){
      const u=j/38*extent;
      const x=(49+k*25)*u+(6+k*2)*u*Math.sin(u*(15+k*1.5)+t*2+k);
      const y=-(161-15*k)*u+28*u*u+(7+k)*u*Math.cos(u*18+t+k)+side*1.2;
      if(j)c.lineTo(x,y);else c.moveTo(x,y);
    }
    c.lineWidth=side?2.6+k*.35:4.5+k*.35;
    c.strokeStyle=side ? (mirror?['#e7d5a5','#b3c4bf','#c17056'][k]:['#ddb26e','#de775f','#c9d4b7'][k]) : '#776f4b';
    c.stroke();
  }
}
function popper(c,x,y,scale,mirror,t){
  c.save();c.translate(x,y);c.scale(mirror?-scale:scale,scale);
  const progress=(t*.61+(mirror?.41:0))%1;
  for(let k=0;k<3;k++)ribbon(c,k,(progress+k*.18)%1,t,mirror);
  for(let i=0;i<12;i++){
    const u=(progress+i*.081)%1, angle=(-98+i*7.3)*Math.PI/180;
    const speed=135+(i*31)%84;
    const px=Math.cos(angle)*speed*u+45*u,py=Math.sin(angle)*speed*u+57*u*u;
    c.save();c.globalAlpha=clamp((1-u)*5,0,1);
    if(i%3===0)spark(c,px,py,3+(i%4),paper[i%6],i+u*.9);
    else{c.translate(px,py);c.rotate(u*4+i);c.fillStyle=paper[i%6];c.fillRect(-2,-3,4,6);}
    c.restore();
  }
  c.rotate(.65+.028*Math.sin(progress*turn));
  const tube='M-35 1L-17 3L19 2L36 0L25 43L8 109L3 123L-1 119Z';
  c.save();c.translate(2,3);cut(c,tube,'#0d201b');c.restore();
  const edge=cut(c,tube,mirror?'#aebfb6':'#d9634d',true);
  c.save();c.clip(edge);
  for(let i=-35;i<132;i+=21)curve(c,'M-43 '+i+'Q-4 '+(i+16)+' 43 '+(i+21), '#f0d9ab',8);
  cut(c,'M-18 2L2 123L-37 0Z','rgba(72,49,36,.18)');
  c.restore();
  disk(c,0,0,35.6,8.1,'#e2bb80');disk(c,0,-.8,31,5.45,'#594e39');
  c.restore();
}

function mitten(c){
  cut(c,'M-10 9L-15 2L-23 -9Q-26 -14 -21 -16L-11 -10L-14 -27Q-14 -32 -9 -32L-3 -18L-3 -35Q-1 -41 4 -36L6 -18L10 -32Q12 -36 16 -32L14 -15L20 -23Q25 -27 26 -21L20 -7L16 1L8 8Z','#f4e5bf',true);
  cut(c,'M-13 6L9 6L11 13L-13 16Z','#d8aa66',true);
}
function arm(c,side,jump,t){
  c.save();c.translate(side*33,-139);c.scale(side,1);
  c.rotate(-.18*jump+.045*Math.sin(t*5+side));
  const sleeve='M-10 5L9 13L43 -11L53 -24L76 -65L59 -75L36 -43L22 -25Z';
  cut(c,sleeve,'#d26449',true);cut(c,'M57 -74L76 -62L80 -70L62 -81Z','#f1d8a5',true);
  c.translate(70,-78);c.rotate(-.14+.15*Math.sin(t*5+side));mitten(c);c.restore();
}
function leg(c,side,jump,t){
  c.save();c.translate(side*16,-66);c.scale(side,1);
  c.rotate((-jump*.32+.04*Math.sin(t*4))*(side>0?1:.6));
  // The hem, socks and shoe separate more at the apex of the jump.
  const kick=(side>0?20:13)*jump;
  c.translate(kick*.2,-kick*.42);c.rotate(-kick*.011);
  cut(c,'M-11 -3L12 -4L17 21L13 37L-3 38L-7 23Z','#b6c9b7',true);
  cut(c,'M-4 34L13 32L15 55L1 56Z','#fbebc4',true);
  curve(c,'M0 42l13 -2m-13 9l14 -1','#c95f42',3.7);
  cut(c,'M0 52L14 51L18 54L28 55Q35 57 34 63L25 66L2 66L-2 63Z','#ba5d42',true);
  cut(c,'M-2 63L14 63L34 59L34 63L26 67L1 68Z','#e0b977');
  c.restore();
}
function pilot(c,face,x,floor,scale,t){
  const phase=(t*.67)%1;
  const u=clamp((phase-.1)/.81,0,1);
  const jump=4*u*(1-u);
  // The apex is a little higher every other jump. A short landing squash gives weight.
  const height=jump*(42+5*Math.sin(Math.floor(t*.67)*1.9));
  const squash=phase<.1 ? .075*Math.sin(Math.PI*phase/.1) :
    phase>.91 ? .06*Math.sin(Math.PI*(phase-.91)/.09) : 0;
  disk(c,x,floor+6,scale*(55-18*jump),scale*(7-3.4*jump),'#101d18a8');
  c.save();c.translate(x+Math.sin(t*2.1)*2.3*scale,floor-height*scale);
  c.scale(scale*(1+squash*.37),scale*(1-squash));
  c.rotate(Math.sin(t*3)*.016);
  leg(c,-1,jump,t);leg(c,1,jump,t);arm(c,-1,jump,t);arm(c,1,jump,t+.2);

  const jacket='M-30 -158L-9 -152L7 -151L31 -159L42 -145L40 -121L53 -70L34 -62L-33 -64L-52 -72L-39 -130Z';
  const shape=cut(c,jacket,'#bd543c',true);
  c.save();c.clip(shape);
  cut(c,'M-37 -153L-18 -147L-28 -91L-37 -64L-54 -68Z','#a74835',true);
  for(let n=0;n<4;n++) curve(c,'M-47 '+(-114+n*12)+'q43 7 97 -2','#d67c54',2.6);
  curve(c,'M1 -149q-5 48 2 81','#9b4c37',2);
  c.restore();
  cut(c,'M-31 -157L1 -151L29 -158L20 -144L4 -141L-16 -143Z','#eed3a0',true);
  cut(c,'M19 -148Q36 -142 56 -149L65 -142L55 -138L63 -134L43 -134L15 -141Z','#d9ac68',true);
  disk(c,2,-121,2.6,2.7,'#f4dfac');disk(c,3,-101,2.7,2.7,'#f4dfac');
  disk(c,4,-80,2.6,2.7,'#f4dfac');
  c.save();c.translate(0,-262);c.rotate(-.025+.037*Math.sin(t*3.3));drawAvatar(c,0,0,253,face);c.restore();
  c.restore();
}

function stage(c,w){
  const floor=522,platform=clamp(w*.315,101,306);
  c.fillStyle='#193b31';c.beginPath();c.moveTo(0,559);c.bezierCurveTo(w*.22,539,w*.7,552,w,529);
  c.lineTo(w,600);c.lineTo(0,600);c.closePath();c.fill();
  const center=w*.5;
  disk(c,center,floor+15,platform+3,22,'#10251e');disk(c,center,floor+11,platform,19,'#ac6850');
  disk(c,center,floor+6,platform,18,'#ddaa71');
  c.save();c.lineWidth=1;c.strokeStyle='#8d694b';
  for(const k of [.55,.78,.88]){
    c.beginPath();c.ellipse(center,floor+6,platform*k,16*k,.001,0,turn);c.stroke();
  }
  c.restore();return floor;
}
function illustration(c,w,face,t){
  c.fillStyle=pine;c.fillRect(0,0,w,600);
  // Inked record grooves are printed into the pine paper behind the fireworks.
  c.save();c.strokeStyle='#afc3a51b';c.lineWidth=.9;
  for(const r of [209,227,235,247]){
    c.beginPath();c.ellipse(w*.5,286,r*1.15,r,-.19,Math.PI*.13,Math.PI*1.03);c.stroke();
    c.beginPath();c.ellipse(w*.5,286,r*1.15,r,-.19,Math.PI*1.23,Math.PI*1.69);c.stroke();
  }
  c.restore();
  const floor=stage(c,w);
  fireworks(c,w,t);confetti(c,w,t);
  const compact=clamp(w/780,.52,1), popScale=clamp(w/780,.60,1.15);
  const side=Math.min(w*.23,Math.max(w*.11,84));
  popper(c,side,474,popScale,false,t);
  popper(c,w-side,474,popScale,true,t+.14);
  pilot(c,face,w*.5,floor,.88+.18*compact,t);
  c.save();c.globalAlpha=.28;c.fillStyle=c.createPattern(stockTile(),'repeat');c.fillRect(0,0,w,600);c.restore();
}
export function drawVictory(canvas,face=null,seconds=0){
  if(!canvas.width||!canvas.height)return;
  const c=canvas.getContext('2d'), scale=canvas.height/600;
  c.save();c.setTransform(scale,0,0,scale,0,0);
  illustration(c,canvas.width/scale,face,Math.max(0,Number(seconds)||0));
  c.restore();
}
export function makeVictoryCard(face=null){
  const out=sheet(1320,1584);
  out.setAttribute('role','img');out.setAttribute('aria-label','겨울 비행을 마친 나의 축하 카드');
  const c=out.getContext('2d');
  c.scale(1.5,1.5);
  const w=880,h=1056;
  c.fillStyle=c.createPattern(stock('#eee5cb'),'repeat');c.fillRect(0,0,w,h);
  c.fillStyle=pine;c.textAlign='center';c.textBaseline='middle';
  c.font='italic 80px Baskerville, Georgia, serif';c.fillText('Congratulations!',w/2,118,w-90);
  c.font='500 22px Baskerville, Georgia, serif';c.fillText('You finished the Sound Flight',w/2,187);
  c.save();c.translate(32,249);const scale=728/600;c.scale(scale,scale);illustration(c,816/scale,face,2.2);c.restore();
  c.strokeStyle='#b09a72';c.lineWidth=1;c.beginPath();c.moveTo(66,222);c.lineTo(396,222);
  c.moveTo(484,222);c.lineTo(814,222);c.stroke();spark(c,w/2,222,9,'#bc8f52');
  for(const [x,size,ink] of [[402,4,'#cb7f5c'],[440,8,'#b08c54'],[478,4,'#73917d']])spark(c,x,1012,size,ink);
  return out;
}
