import { drawAvatar, drawToken } from './paper-art.js';

const W = 880, H = 1120;
const mid = W/2;
const ornamentTop = 343, ornamentBottom = 921;
const limit = (n, low, high) => Math.max(low, Math.min(high, n));
let background;

function randomFrom(seed) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296);
}
function canvas() {
  const sheet=document.createElement('canvas');
  sheet.width=W; sheet.height=H;
  return sheet;
}
function polygon(c, points, color) {
  c.beginPath();
  points.forEach(([x,y],i)=>i ? c.lineTo(x,y) : c.moveTo(x,y));
  c.closePath(); c.fillStyle=color; c.fill();
}

// A small displacement along each cut lets the paper fibres catch the light.
// Corners are preserved so each tip is still visibly scissor-cut.
function torn(c, points, color, random, grain=1.6) {
  const edge=[];
  points.forEach(([x,y],i)=>{
    const [nx,ny]=points[(i+1)%points.length], dx=nx-x, dy=ny-y;
    const length=Math.hypot(dx,dy), steps=Math.max(1,Math.ceil(length/8));
    edge.push([x,y]);
    for(let j=1;j<steps;j++){
      const noise=(random()-.5)*grain;
      edge.push([x+dx*j/steps-noise*dy/length,y+dy*j/steps+noise*dx/length]);
    }
  });
  polygon(c,edge,color);
}
function grainPaper(c, area, random, amount, light, dark) {
  const [x,y,w,h]=area;
  for(let i=0; i<amount;i++){
    const xx=x+random()*w, yy=y+random()*h;
    if(i%7===0){
      c.strokeStyle=i%3 ? light : dark; c.lineWidth=.45+random()*.9;
      c.beginPath();c.moveTo(xx,yy);c.lineTo(xx+2+random()*7,yy-1.4+random()*2.8);c.stroke();
    }else{
      c.fillStyle=i%3 ? light : dark;
      c.fillRect(xx,yy,.55+random()*2.7,.6+random()*1.65);
    }
  }
}
function fleck(c,x,y,size,color) {
  polygon(c,[[x,y-size],[x+size*.17,y-size*.18],[x+size*.76,y],
    [x+size*.18,y+size*.14],[x,y+size],[x-size*.16,y+size*.19],
    [x-size*.72,y],[x-size*.18,y-size*.18]],color);
}

function bough(c, rootX, rootY, endX, endY, depth, side, color, random, index) {
  const dx=Math.abs(endX-rootX), dy=endY-rootY;
  c.save();c.translate(rootX,rootY);c.scale(side,1);
  const outline=[[0,-depth*.65],[dx*.24,dy*.12-depth*.52],[dx*.55,dy*.47-depth*.38],
    [dx*.78,dy*.76-depth*.25],[dx,dy-depth*.15]];
  // A row of scalene points like the snipped fringe on a folded strip.
  const count=4+Math.round(dx/34);
  for(let n=count;n>=1;n--){
    const t=n/count;
    const x=dx*t, y=dy*(t+.12*Math.sin(t*Math.PI))+depth*(1-.88*t);
    outline.push([x+random()*3,y+3*random()]);
    outline.push([x-dx/count*.64,y-depth*(.08+.22*random())-dy/count*.35]);
  }
  outline.push([0,depth*.77],[-12,depth*.33]);
  c.fillStyle='#000';
  c.shadowColor='rgba(34,41,29,.19)';c.shadowBlur=2;c.shadowOffsetY=2.7;
  torn(c,outline,color,random,2.2);c.shadowColor='transparent';c.clip();

  // Narrow strips of lighter screenprint run along the needles, not around the paper.
  for(let n=0;n<14+index*2;n++){
    const u=.09+.87*random();
    const x=dx*u, y=dy*(u+.09*Math.sin(u*Math.PI))-depth*.35*(1-u);
    const len=depth*(.23+.32*random());
    polygon(c,[[x,y],[x+len*.74,y+len*.98],[x+len*.65-1.7,y+len*.88]],
      n%3?'rgba(182,190,138,.31)':'rgba(6,43,37,.18)');
  }
  grainPaper(c,[-12,-depth,dx+25,dy+2*depth],random,380+index*100,
    'rgba(245,230,184,.25)','rgba(6,42,34,.24)');
  c.restore();
}

function treePaper() {
  if(background)return background;
  background=canvas();
  const c=background.getContext('2d'), random=randomFrom(146209);
  const sky=c.createLinearGradient(0,0,W*.45,H);
  sky.addColorStop(0,'#182e38');sky.addColorStop(.62,'#233c3c');sky.addColorStop(1,'#292f34');
  c.fillStyle=sky;c.fillRect(0,0,W,H);
  grainPaper(c,[0,0,W,H],random,35000,'rgba(220,223,190,.15)','rgba(3,19,24,.36)');
  // Sparse letterpress flecks live in the margin of the impression.
  for(const [x,y,s] of [[148,280,9],[724,203,6],[101,687,7],[722,453,10],[742,808,6],[162,569,4],[578,164,4]]){
    fleck(c,x,y,s,'#9d9c81');
  }
  for(let i=0;i<58;i++){
    const x=72+random()*(W-144), y=160+random()*817;
    c.beginPath();c.arc(x,y,.9+random()*1.6,0,Math.PI*2);
    c.fillStyle=i%4?'#788a80':'#ac9476';c.fill();
  }
  torn(c,[[mid-40,876],[mid+25,873],[mid+28,1000],[mid+15,1010],[mid-26,1007]],'#977250',random,2.3);
  c.save();c.clip();
  grainPaper(c,[mid-48,873,84,145],random,630,'rgba(251,223,170,.57)','rgba(63,50,29,.45)');
  for(let i=0;i<11;i++){
    const x=mid-36+7*i;
    polygon(c,[[x,940],[x+4,931],[x+5,1009],[x+3,1010]],i%3?'#ab8255':'#805f40');
  }
  c.restore();

  // The lowest branches are pasted first. Each tier has a separate left and
  // right impression so the overlapping paper remains legible on an empty tree.
  const tiers=[
    [284,365,47,40], [329,431,77,48], [378,513,111,67], [429,594,145,78],
    [498,692,186,93], [571,777,224,107], [640,867,268,113], [711,956,326,119],
  ];
  // Short inner branches fill the hollow between the two long front branches.
  // Their irregular lower tips also give the first pickups a real bough to hang from.
  const inner=[[mid-2,292],[mid+117,592],[mid+249,910],[mid+226,920],
    [mid+200,935],[mid+176,922],[mid+150,944],[mid+119,928],
    [mid+91,947],[mid+65,931],[mid+36,950],[mid+13,938],
    [mid-13,957],[mid-34,939],[mid-58,948],[mid-75,931],
    [mid-103,943],[mid-119,928],[mid-147,940],[mid-166,918],
    [mid-194,931],[mid-215,912],[mid-246,918],[mid-108,578]];
  torn(c,inner,'#4d7058',random,3.2);
  c.save();c.clip();
  for(let i=0;i<60;i++){
    const x=mid-250+random()*500, y=799+random()*135, length=11+random()*31;
    polygon(c,[[x,y],[x+(x-mid)*.11,y+length],[x+(x-mid)*.07-2,y+length-6]],
      i%3?'#5b7e62':'#3b604e');
  }
  grainPaper(c,[mid-247,775,495,187],random,2200,'rgba(245,230,184,.25)','rgba(6,42,34,.22)');
  c.restore();
  const left=['#4c7362','#527965','#426b58','#638169','#3f6c59','#4d765c','#38644f','#537451'];
  const right=['#365649','#456b57','#3c5f50','#47705e','#345d50','#3d6553','#2c5246','#365a48'];
  for(let i=tiers.length-1;i>=0;i--){
    const [from,to,span,depth]=tiers[i], center=mid+Math.sin(i*1.87)*5;
    bough(c,center+6,from,center-span-4,to+2,depth,-1,left[i],random,i);
    bough(c,center-7,from+4,center+span,to-5,depth,1,right[i],random,i);
  }
  // A few slivers of pale stock form highlights in the cut branches.
  for(const [x,y,s,r] of [[178,894,1.05,-.45],[645,851,.8,.37],[226,759,.68,-.43],[569,677,.72,.31],[355,553,.58,-.37],[492,472,.54,.3]]){
    c.save();c.translate(x,y);c.rotate(r);c.scale(s,s);
    c.strokeStyle='#809579';c.lineWidth=1.4;c.beginPath();c.moveTo(-13,26);c.quadraticCurveTo(2,4,7,-18);c.stroke();
    for(let i=0;i<4;i++){
      const xx=-7+i*3.5, yy=16-i*8;
      polygon(c,[[xx,yy],[xx-10,yy-15],[xx-6,yy-13],[xx+1,yy-2]],'#899f81');
      polygon(c,[[xx,yy],[xx+15,yy-9],[xx+13,yy-6],[xx+1,yy+2]],'#97a685');
    }
    c.restore();
  }
  return background;
}

function header(c){
  c.save();c.textAlign='center';c.textBaseline='middle';
  c.fillStyle='#f0e5ce';c.font='italic 71px Baskerville, Georgia, serif';
  c.fillText('My Sound Tree',mid,90,W-150);
  c.strokeStyle='#93866b';c.lineWidth=1;
  c.beginPath();c.moveTo(85,145);c.lineTo(392,145);c.moveTo(487,145);c.lineTo(795,145);c.stroke();
  fleck(c,mid,145,8,'#d6b778');
  c.beginPath();c.moveTo(mid-42,1054);c.lineTo(mid-10,1054);c.moveTo(mid+10,1054);c.lineTo(mid+42,1054);c.stroke();
  fleck(c,mid,1054,5,'#d6b778');c.restore();
}
function treeWidthAt(y) {
  return 45 + 242*limit((y-ornamentTop)/(ornamentBottom-ornamentTop),0,1);
}
function scoreLayout(notes,lights){
  const count=Math.min(7,Math.max(Math.ceil(Math.sqrt(notes.length)),lights.length));
  const rows=Array.from({length:count},(_,i)=>{
    const y=374+i*500/Math.max(1,count-1);
    return {y,span:treeWidthAt(y)*.94,noteIndices:[],wireIndices:[]};
  });
  lights.forEach((_,i)=>rows[Math.floor((i+.5)*count/lights.length)].wireIndices.push(i));

  // Wider lower branches can carry more notes. A long pause also advances
  // the score downward, while notes collected together tend to share a tier.
  const totalWidth=rows.reduce((sum,row)=>sum+Math.sqrt(row.span),0);
  let width=0,previous=0;
  const cutoffs=rows.map(row=>(width+=Math.sqrt(row.span))/totalWidth);
  const first=Number(notes[0]?.t)||0,last=Number(notes.at(-1)?.t)||first;
  notes.forEach((note,i)=>{
    const rank=notes.length===1 ? 0 : i/(notes.length-1);
    const time=last>first ? limit((note.t-first)/(last-first),0,1) : rank;
    const progress=(Number.isFinite(time)?time:rank)*.27+rank*.73;
    let preferred=cutoffs.findIndex(c=>progress<=c);
    if(preferred<0)preferred=count-1;
    if(notes.length>=count){
      // Leave space for every remaining tier without losing event order.
      preferred=limit(preferred,Math.max(previous,count-notes.length+i),Math.min(i,previous+1));
    }
    previous=Math.max(previous,preferred);
    rows[previous].noteIndices.push(i);
  });

  const ornaments=new Array(notes.length);
  for(const row of rows){
    const n=row.noteIndices.length;if(!n)continue;
    const bandHeight=Math.min(104,500/Math.max(1,count-1)*.68);
    const maxSize=limit(84-Math.sqrt(notes.length)*2.2,36,74);
    let bestSize=0,bands=1;
    for(let lines=1;lines<=n;lines++){
      const perLine=Math.ceil(n/lines);
      const fit=Math.min(maxSize,2*row.span/Math.max(.75,perLine-.35),bandHeight/lines);
      if(fit>bestSize+.01){bestSize=fit;bands=lines;}
      if(bandHeight/(lines+1)<=bestSize)break;
    }
    for(let j=0;j<bands;j++){
      const line=row.noteIndices.slice(Math.round(j*n/bands),Math.round((j+1)*n/bands));
      const y=row.y+(j-(bands-1)*.5)*bestSize*.96;
      const halfWidth=treeWidthAt(y)*.94;
      const step=Math.min(bestSize*.94,2*halfWidth/Math.max(1,line.length-1));
      let nextX=mid-halfWidth;
      line.forEach((index,k)=>{
        const note=notes[index];
        const ideal=mid+((Number.isFinite(note.x)?limit(note.x,0,1):.5)*2-1)*halfWidth;
        // Each physical line reads left to right. Choose the nearest place to
        // the flight's x that still leaves a slot for the notes on its right.
        const x=limit(ideal,nextX,mid+halfWidth-step*(line.length-1-k));
        nextX=x+step;
        ornaments[index]={x,y,size:bestSize,radius:bestSize*.45,index,id:note.id,t:note.t,
          tilt:Math.sin(index*2.39+.5)*.10};
      });
    }
  }
  return {rows,ornaments};
}

function drawOrnament(c,p){
  c.save();c.translate(p.x,p.y);c.rotate(p.tilt);
  const top=-p.size*.46;
  c.strokeStyle='#c6aa74';c.lineWidth=1.35;c.beginPath();c.moveTo(-3,top-8);
  c.quadraticCurveTo(1,top-2,0,top+2);c.stroke();
  c.beginPath();c.arc(-3,top-8,1.65,0,Math.PI*2);c.fillStyle='#d1bd8e';c.fill();
  drawToken(c,0,0,p.size,p.id);c.restore();
}

// Preserve the turns of the recorded wire. Its endpoints attach to a section
// of branch, with additional connections spliced into neighbouring sections.
function strandFor(row,position,lights){
  const index=row.wireIndices[position], sections=row.wireIndices.length;
  const raw=(lights[index].path||[]).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  const first=raw[0]||{x:0,y:.5}, last=raw.at(-1)||first;
  const dx=last.x-first.x,dy=last.y-first.y,chord=Math.hypot(dx,dy);
  const width=2*row.span/sections;
  function project(t){
    const loc=t*Math.max(0,raw.length-1),i=Math.floor(loc),mix=loc-i;
    const a=raw[i]||first,b=raw[i+1]||a;
    const px=a.x+(b.x-a.x)*mix-first.x,py=a.y+(b.y-a.y)*mix-first.y;
    const along=chord>.015?limit((px*dx+py*dy)/(chord*chord),0,1):t;
    const bend=chord>.015?(py*dx-px*dy)/chord:py;
    const u=(position+along)/sections;
    return {
      x:mid+(2*u-1)*row.span,
      y:row.y+27+Math.sin(Math.PI*u)*(8+row.span*.035)+Math.sin(Math.PI*t)*4+
        limit(bend*Math.min(width*.68,110),-25,25)
    };
  }
  const samples=limit(raw.length*2,18,90);
  const path=Array.from({length:samples+1},(_,i)=>project(i/samples));
  // One corner-cutting pass smooths abrupt sampled turns before bulbs are
  // distributed by arc length, including bends that double back.
  const points=[path[0]];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    points.push({x:a.x*.75+b.x*.25,y:a.y*.75+b.y*.25},{x:a.x*.25+b.x*.75,y:a.y*.25+b.y*.75});
  }
  points.push(path.at(-1));
  const curve=new Path2D(),lengths=[0];curve.moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];curve.lineTo(b.x,b.y);
    lengths.push(lengths[i-1]+Math.hypot(b.x-a.x,b.y-a.y));
  }
  const total=lengths.at(-1), bulbCount=limit(Math.round(total/37),1,13),bulbs=[];
  let p=1;
  for(let i=0;i<bulbCount;i++){
    const distance=total*(i+.5)/bulbCount;
    while(p<points.length-1&&lengths[p]<distance)p++;
    const a=points[p-1],b=points[p],f=(distance-lengths[p-1])/(lengths[p]-lengths[p-1]||1);
    bulbs.push({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f});
  }
  return {index,curve,bulbs,joint:points.at(-1),lampScale:limit(width/60,.55,1)};
}

function halo(c,x,y,rx,ry,stops){
  c.save();c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  for(const [position,color] of stops)g.addColorStop(position,color);
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}

function wiring(c,strand,lit){
  c.save();c.lineCap='round';
  if(lit){
    c.lineWidth=5;c.strokeStyle='rgba(239,178,75,.26)';c.stroke(strand.curve);
  }
  c.strokeStyle=lit?'#ffd888':'#6f7a73';c.lineWidth=lit?2.6:1.45;c.stroke(strand.curve);
  const joint=strand.joint;
  polygon(c,[[joint.x-3,joint.y-1.5],[joint.x+2,joint.y-2],[joint.x+3,joint.y+1],[joint.x,joint.y+2.2]],
    lit?'#f5d69a':'#7a7b6c');
  strand.bulbs.forEach(({x,y},i)=>{
    c.save();c.translate(x,y);c.scale(strand.lampScale,strand.lampScale);
    if(lit){
      halo(c,0,4,26,26,[[0,'#ffe4a6'],[.15,'rgba(255,207,110,.8)'],
        [.43,'rgba(255,181,69,.3)'],[1,'rgba(250,159,73,0)']]);
    }
    c.rotate(Math.sin((i+strand.index)*1.8)*.21);
    polygon(c,[[-2.8,-1],[2.3,-1.5],[3,4.3],[-2.3,5]],lit?'#cfa262':'#656e68');
    polygon(c,[[-2.3,4],[2.5,3.8],[5.1,7.9],[4,12],[.7,14],[-3.8,10.8],[-4.4,7.6]],
      lit?(i%3===1?'#ffd597':'#fff2bb'):'#747b72');
    if(lit){
      polygon(c,[[-2.3,7.2],[-.5,5.3],[.1,6.8],[-1.7,10.5]],'#ffffdc');
      if(i%3===0)fleck(c,2,5,8.2,'#fffbd6');
    }
    c.restore();
  });
  c.restore();
}

function lightPatch(source,row){
  // Crop each cache to a single bough; the complete paper relief is drawn once.
  const top=Math.floor(row.y-99),height=228;
  const patch=document.createElement('canvas');patch.width=W;patch.height=height;
  const c=patch.getContext('2d');
  c.drawImage(source,0,top,W,height,0,0,W,height);
  c.globalCompositeOperation='destination-in';
  halo(c,mid,113,row.span+90,114,[[0,'#fff'],[.48,'#fff'],[.76,'rgba(255,255,255,.68)'],[1,'rgba(255,255,255,0)']]);
  c.globalCompositeOperation='source-over';c.translate(0,-top);
  halo(c,mid,row.y+16,row.span+81,99,[[0,'rgba(255,222,131,.22)'],
    [.68,'rgba(255,213,126,.1)'],[1,'rgba(252,204,107,0)']]);
  return {patch,top};
}

let ambient;
function ambientLight(){
  if(ambient)return ambient;
  ambient=canvas();const c=ambient.getContext('2d');
  halo(c,mid,634,509,610,[[0,'rgba(253,194,101,.28)'],[.48,'rgba(249,194,118,.25)'],
    [.75,'rgba(239,184,114,.15)'],[1,'rgba(245,189,112,0)']]);
  halo(c,mid,985,326,54,[[0,'rgba(255,204,130,.21)'],[.5,'rgba(255,200,117,.09)'],[1,'rgba(255,200,117,0)']]);
  for(const [x,y,r] of [[134,294,7],[704,365,6],[212,553,8],[755,667,4],[122,847,6],[714,907,9],[606,296,5]]){
    fleck(c,x,y,r,'#d6c094');
  }
  return ambient;
}

function accentOrnaments(c,ornaments,indices){
  for(const index of indices){
    const p=ornaments[index];if(!p)continue;
    c.save();c.translate(p.x,p.y);
    halo(c,0,0,p.radius*1.52,p.radius*1.52,[[0,'rgba(254,228,142,.4)'],[1,'rgba(255,219,123,0)']]);
    c.beginPath();c.arc(0,0,p.radius+5,0,Math.PI*2);
    c.strokeStyle='#f9df9b';c.lineWidth=3;c.setLineDash([2,5]);c.stroke();
    for(const [x,y,r] of [[-.86,-.7,7],[.8,-.78,5],[1,.38,4]])fleck(c,x*p.radius,y*p.radius,r,'#fff2bc');
    c.restore();
  }
}

// The returned canvas starts in moonlight. Rows are indexed from the treetop.
// Manual ornament audition retains the last performance's cumulative lighting.
export function makeTree(result={},face=null){
  const lights=result.lights||[];
  const {rows,ornaments}=scoreLayout(result.notes||[],lights);
  const strands=rows.flatMap(row=>row.wireIndices.map((_,i)=>strandFor(row,i,lights)));
  const scene=canvas(),c=scene.getContext('2d');
  c.drawImage(treePaper(),0,0);
  for(const strand of strands)wiring(c,strand,false);
  for(const ornament of ornaments)drawOrnament(c,ornament);
  const patches=rows.map(row=>lightPatch(scene,row));
  // The sleeved night print keeps enough moonlight to pick out every ornament.
  const dark=canvas(),d=dark.getContext('2d');
  d.drawImage(scene,0,0);d.fillStyle='rgba(5,17,29,.57)';d.fillRect(0,0,W,H);
  halo(d,mid,249,114,118,[[0,'rgba(204,195,147,.15)'],[1,'rgba(204,195,147,0)']]);
  header(d);
  const topper=document.createElement('canvas');topper.width=topper.height=190;
  const topperCtx=topper.getContext('2d');topperCtx.translate(95,95);topperCtx.rotate(-.04);
  drawAvatar(topperCtx,0,0,167,face);
  const live=canvas(),liveCtx=live.getContext('2d'),stage=canvas(),stageCtx=stage.getContext('2d');
  live.setAttribute('aria-label','수집한 소리로 꾸민 밤의 트리. 꼭대기부터 아래로 불빛이 켜집니다.'+
    (lights.length?' 연결한 전선 '+lights.length+'개.':''));
  const cableLayer=canvas(),cables=cableLayer.getContext('2d');
  cables.globalCompositeOperation='screen';
  let cachedRows=-1,cachedWires=0,lit=0,litWires=0,warm=0,print=null;
  function stageAt(level){
    if(cachedRows===level)return;
    if(cachedRows<0||level<cachedRows){stageCtx.drawImage(dark,0,0);cachedRows=0;}
    // Overlapping pools of lamplight can only brighten earlier rows.
    stageCtx.globalCompositeOperation='lighten';
    for(let i=cachedRows;i<level;i++)stageCtx.drawImage(patches[i].patch,0,patches[i].top);
    stageCtx.globalCompositeOperation='source-over';
    cachedRows=level;
  }
  function render(ctx,level,warmth,wireCount){
    stageAt(level);ctx.drawImage(stage,0,0);
    if(wireCount<cachedWires){cables.clearRect(0,0,W,H);cachedWires=0;}
    while(cachedWires<wireCount)wiring(cables,strands[cachedWires++],true);
    if(wireCount){
      ctx.save();ctx.globalCompositeOperation='screen';ctx.drawImage(cableLayer,0,0);ctx.restore();
    }
    if(warmth>0){
      ctx.save();ctx.globalAlpha=warmth;ctx.globalCompositeOperation='screen';
      ctx.drawImage(ambientLight(),0,0);ctx.restore();
    }
    ctx.drawImage(topper,mid-96,136);
  }
  function drawPerformance(indices=[],litRows=0,warmth=0,litWireCount=0){
    lit=limit(Math.floor(litRows)||0,0,rows.length);
    warm=rows.length ? limit(Number(warmth)||0,0,1) : 0;
    litWires=limit(Math.floor(litWireCount)||0,0,strands.length);
    render(liveCtx,lit,warm,litWires);
    accentOrnaments(liveCtx,ornaments,indices);
    return live;
  }
  drawPerformance();
  return {
    canvas:live,ornaments,rowCount:rows.length,
    scoreRows:rows.map(({noteIndices,wireIndices})=>({noteIndices,wireIndices})),drawPerformance,
    drawHighlights(indices=[],lightIndices=[]){
      render(liveCtx,lit,warm,litWires);
      for(const index of lightIndices)if(strands[index])wiring(liveCtx,strands[index],true);
      accentOrnaments(liveCtx,ornaments,indices);return live;
    },
    exportCanvas(){
      if(!print){print=canvas();render(print.getContext('2d'),rows.length,rows.length?1:0,strands.length);}
      return print;
    }
  };
}

export function makeScore(result,face=null) {
  return makeTree(result,face).exportCanvas();
}
