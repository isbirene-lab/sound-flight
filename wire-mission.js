// Fractions of the complete flight field. The origin is at its top-left, with
// x increasing to the right and y increasing toward the bottom of the screen.
const houses = [
  { source:{x:.42,y:.55}, outlet:{x:.235,y:.82}, socketX:98 },
  { source:{x:.64,y:.37}, outlet:{x:.765,y:.80}, socketX:50 },
  { source:{x:.27,y:.34}, outlet:{x:.50,y:.85}, socketX:77 },
];
export const WIRE_GOAL=houses.length;
const TAU=Math.PI*2;
const limit=(n,low,high)=>Math.min(high,Math.max(low,n));
const reach=w=>limit(w*.112,24,35);
const close=(x,y,p,w,h,r)=>Math.hypot(x-p.x*w,y-p.y*h)<=r;
const paper=new Map();

function polygon(c,ink,points) {
  c.fillStyle=ink;c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();c.fill();
}
function stroke(c,ink,weight,points) {
  c.strokeStyle=ink;c.lineWidth=weight;c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
}
function circle(c,x,y,r,ink) {
  c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
function windowPane(c,x,y,w,h,lit) {
  c.fillStyle=lit?'#836546':'#52635a';c.fillRect(x-1.5,y-1.5,w+3,h+3);
  c.fillStyle=lit?'#ffe197':'#283c3a';c.fillRect(x,y,w,h);
  if(lit) polygon(c,'#fff1b9',[[x+1,y],[x+w-2,y],[x+3,y+h],[x,y+h]]);
  stroke(c,lit?'#886246':'#52615b',1.8,[[x+w*.5,y],[x+w*.5,y+h]]);
  stroke(c,lit?'#886246':'#52615b',1.7,[[x,y+h*.52],[x+w,y+h*.52]]);
  stroke(c,'#c9d0b9',2,[[x-2,y+h+1],[x+w+2,y+h+1]]);
}

function drawPlate(c,sx,lit) {
  // Raised outlet plate. Its centre is also the destination used by collision detection.
  polygon(c,'#24372f',[[sx-9,79],[sx+9,79],[sx+10,97],[sx-8,98]]);
  polygon(c,lit?'#e5bd70':'#a7af96',[[sx-9,78],[sx+8,77],[sx+8,95],[sx-9,96]]);
  circle(c,sx,86,6.4,lit?'#ffe39b':'#596c60');
  circle(c,sx-2.4,86,1.35,'#35453a');circle(c,sx+2.4,86,1.35,'#35453a');
}

function clockHouse(c,lit) {
  // A narrow ochre clock house leaves snow between the two wider cottages,
  // including on a portrait phone. The socket sits below the clock face.
  polygon(c,'#293e37',[[25,120],[54,114],[98,115],[127,120],[119,130],[55,133],[24,127]]);
  polygon(c,'#d4d9c5',[[26,118],[57,114],[94,113],[123,119],[115,124],[78,124],[45,127]]);
  polygon(c,'#967645',[[44,52],[81,45],[108,55],[108,115],[83,120],[45,117]]);
  polygon(c,'#785f40',[[94,54],[108,54],[108,115],[97,117]]);
  for(let y=60;y<115;y+=8) {
    stroke(c,'#b09159',.9,[[46,y],[67,y+1],[95,y]]);
    stroke(c,'#705b41',.65,[[51+(y%16),y+2],[51+(y%16),y+7]]);
  }
  polygon(c,'#32474a',[[34,56],[47,48],[57,18],[76,6],[95,21],[103,47],[119,56],[95,59],[61,57],[42,61]]);
  polygon(c,'#56706b',[[57,47],[65,22],[76,9],[75,50],[61,53]]);
  polygon(c,'#dfe1c8',[[34,55],[46,46],[55,17],[76,4],[94,18],[100,39],[92,31],[88,21],[77,13],[60,23],[53,46],[65,43],[72,45],[61,49],[49,50]]);
  polygon(c,'#c3c7ad',[[46,56],[65,53],[91,53],[111,55],[101,58],[81,57],[65,59]]);
  stroke(c,'#d0af66',1.5,[[76,6],[76,0],[82,3],[76,3]]);
  circle(c,77,64,10.6,'#5a4c37');circle(c,77,64,8.6,lit?'#fff1aa':'#a2a897');
  for(let i=0;i<4;i++) {
    const a=i*TAU/4;
    stroke(c,'#776746',1,[[77+Math.cos(a)*6,64+Math.sin(a)*6],[77+Math.cos(a)*7.5,64+Math.sin(a)*7.5]]);
  }
  stroke(c,'#594f39',1.4,[[74,61],[77,64],[81,62]]);
  windowPane(c,49,83,12,19,lit);windowPane(c,92,83,10,19,lit);
  polygon(c,'#564c39',[[68,116],[68,105],[71,100],[77,99],[82,101],[84,105],[84,117]]);
  circle(c,79,109,1.2,lit?'#f7df8e':'#978a65');
}
function housePrint(index,lit) {
  const key=index+'-'+lit;
  if(paper.has(key)) return paper.get(key);
  const sheet=document.createElement('canvas');sheet.width=154*2;sheet.height=143*2;
  const c=sheet.getContext('2d');c.scale(2,2);c.lineJoin='round';
  if(index===2) {
    clockHouse(c,lit);drawPlate(c,houses[index].socketX,lit);
    paper.set(key,sheet);return sheet;
  }
  const tall=index===1, eave=tall?53:57;
  // Each building sits on a separate, ragged slip of snow-covered ground.
  polygon(c,'#293e37',[[2,122],[20,117],[85,116],[139,119],[152,126],[121,134],[58,136],[10,129]]);
  polygon(c,'#b2c3ba',[[4,121],[35,115],[81,117],[102,115],[142,119],[149,123],[117,128],[66,128],[33,126]]);
  polygon(c,'#deDEc8',[[8,120],[32,115],[77,116],[100,114],[144,120],[120,122],[66,121],[39,124]]);
  const wall=tall?'#586e65':'#995f51', side=tall?'#3b514d':'#714c44';
  polygon(c,wall,[[23,eave],[79,21],[123,eave+1],[122,118],[85,121],[24,116]]);
  polygon(c,side,[[104,eave+1],[127,eave+4],[127,115],[108,118]]);
  c.save();c.clip();
  for(let y=eave+7;y<120;y+=8)stroke(c,'#ffffff26',.8,[[102,y],[131,y+1]]);
  c.restore();
  for(let yy=eave+7;yy<116;yy+=8) {
    stroke(c,tall?'#7a8c79':'#b17e67',1,[[25,yy],[64,yy+1],[102,yy]]);
    stroke(c,tall?'#415c53':'#80574b',.7,[[25,yy+1.7],[62,yy+2],[102,yy+1.5]]);
  }
  // A chimney, layered roof and slivers of hand-cut snow.
  const chimney=tall?104:45;
  polygon(c,'#654c42',[[chimney-5,17],[chimney+5,16],[chimney+5,42],[chimney-4,43]]);
  polygon(c,'#c7c5aa',[[chimney-7,15],[chimney+7,14],[chimney+7,18],[chimney-7,19]]);
  const roof=tall?[[10,57],[27,38],[61,17],[90,17],[130,47],[137,58],[112,59],[76,32],[32,62]]:
    [[10,61],[62,22],[73,17],[83,21],[138,61],[114,65],[74,32],[31,66]];
  polygon(c,'#35494a',roof);
  c.save();c.clip();
  for(let i=-18;i<165;i+=6)stroke(c,'#84958a',.75,[[i,64],[i+21,20]]);
  c.restore();
  if(tall){
    polygon(c,'#dbe0cb',[[10,56],[27,35],[60,15],[90,14],[130,44],[137,53],[120,48],[117,49],[88,24],[62,24],[34,42],[31,46],[25,45]]);
    polygon(c,'#aebfb3',[[113,59],[80,33],[73,33],[32,62],[29,61],[74,29],[81,30]]);
    windowPane(c,62,43,17,13,lit);windowPane(c,78,71,18,23,lit);
    windowPane(c,31,68,15,16,lit);
  }else{
    polygon(c,'#dae0ce',[[11,57],[64,19],[74,15],[84,18],[138,57],[131,58],[119,49],[115,50],[82,25],[72,23],[41,46],[38,46],[26,55],[22,54]]);
    windowPane(c,38,68,25,23,lit);windowPane(c,70,41,12,13,lit);
  }
  const door=tall?56:71;
  polygon(c,tall?'#364c49':'#58483e',[[door,88],[door+13,86],[door+14,118],[door,119]]);
  circle(c,door+10,103,1.35,lit?'#f7db8d':'#988c72');
  for(let i=0;i<49;i++){
    const x=26+(i*47%77), y=66+(i*71%46);
    c.fillStyle=i%2?'#fff2cf25':'#1e302926';c.fillRect(x,y,i%3===0?2:.85,.6);
  }
  drawPlate(c,houses[index].socketX,lit);
  paper.set(key,sheet);return sheet;
}

function drawHouse(c,index,w,h,lit,time,stampedAt) {
  const house=houses[index],x=house.outlet.x*w,y=house.outlet.y*h;
  const scale=Math.min(.93,w/440);
  if(lit) {
    const spread=72*scale, cx=x+(index?12:-15)*scale,cy=y-5*scale;
    const flash=limit(1-(time-stampedAt)/1.5,0,1);
    const halo=c.createRadialGradient(cx,cy,0,cx,cy,spread*(1+.34*flash));
    halo.addColorStop(0,'rgba(255,207,112,.57)'); halo.addColorStop(.49,'rgba(247,193,100,.16)');
    halo.addColorStop(1,'rgba(247,193,100,0)');c.fillStyle=halo;
    c.fillRect(cx-spread*1.4,cy-spread*1.4,spread*2.8,spread*2.8);
  }
  c.drawImage(housePrint(index,lit),x-house.socketX*scale,y-86*scale,154*scale,143*scale);
}

function plug(c,x,y,scale,angle) {
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
  c.lineJoin='round';
  stroke(c,'#2f4238',4.4,[[-3,-9],[-3,-16]]);
  stroke(c,'#2f4238',4.4,[[3,-9],[3,-16]]);
  stroke(c,'#fff1bb',2.4,[[-3,-9],[-3,-16]]);
  stroke(c,'#fff1bb',2.4,[[3,-9],[3,-16]]);
  polygon(c,'#5e4e36',[[-8,-8],[8,-9],[9,-1],[5,5],[-5,6],[-8,2]]);
  polygon(c,'#e6b866',[[-8,-10],[7,-11],[8,-2],[4,4],[-5,4],[-8,0]]);
  stroke(c,'#886f44',1.1,[[-5,-6],[5,-7]]);
  stroke(c,'#886f44',1.1,[[-5,-3],[5,-4]]);c.restore();
}
function ring(c,x,y,r,color,dashes=[]) {
  c.beginPath();c.setLineDash(dashes);c.strokeStyle=color;c.lineWidth=1.5;
  c.arc(x,y,r,0,TAU);c.stroke();c.setLineDash([]);
}
function drawSource(c,at,w,h,time,state) {
  const x=at.x*w,y=at.y*h,near=state==='ready';
  c.save(); c.lineCap='round';
  if (state!=='carrying') {
    const tick=(Math.sin(time*3)+1)/2;
    ring(c,x,y,near?25+tick*3:20+tick*2,near?'#ffeba2':'rgba(232,209,138,.74)',near?[]:[2,4]);
  }
  // The short loose loop at the hook is distinct from the rings on sound ornaments.
  c.beginPath();c.moveTo(x-17,y+12);c.bezierCurveTo(x-31,y+21,x-23,y+1,x-15,y+7);
  c.bezierCurveTo(x-9,y+14,x-5,y+16,x+1,y+7);
  c.strokeStyle='#65583e';c.lineWidth=4.8;c.stroke();c.strokeStyle='#e7c27b';c.lineWidth=2.5;c.stroke();
  if(state!=='carrying')plug(c,x+1,y,1.17,-.35);
  else circle(c,x+1,y+6,3.3,'#efd18b');
  c.restore();
}
function keycap(c,source,w,h,ready,touch,playerX,unit) {
  const text=touch?'탭':'SPACE', px=source.x*w,py=source.y*h;
  // Use CSS-pixel minimums so the letters survive the small height of a
  // landscape phone. The keycap is painted after all moving sprites.
  const font=Math.max(11.6,12*unit), pad=Math.max(4.3,5*unit), margin=3*unit;
  c.save();
  c.font='bold '+font+'px '+(touch?'system-ui, sans-serif':'ui-monospace, monospace');
  c.textAlign='center';c.textBaseline='middle';
  const ww=c.measureText(text).width+pad*2, hh=font+pad*1.55, gap=Math.max(11,11*unit);
  const side=playerX>px+2 ? -1 : playerX<px-2 ? 1 : (px<w/2?1:-1);
  const cx=limit(px+side*(ww/2+gap),margin+ww/2,w-margin-ww/2);
  const cy=limit(py-gap-hh/2,margin+hh/2,h-margin-hh/2-2);
  const x=cx-ww/2,y=cy-hh/2;
  c.lineJoin='round';
  stroke(c,ready?'#f6d58b':'#c5bd8e',1.25,[[px+side*4,py-6],[cx-side*ww*.35,cy+hh*.37]]);
  polygon(c,'#283d34',[[x,y+2],[x+ww,y+2],[x+ww,y+hh+2],[x,y+hh+2]]);
  polygon(c,ready?'#f6daa0':'#2c4236',[[x,y+1],[x+ww-1,y],[x+ww,y+hh-1],[x+1,y+hh]]);
  c.lineWidth=1.05;c.strokeStyle=ready?'#ffedbd':'#d7c99b';c.stroke();
  c.fillStyle=ready?'#2f3a2e':'#eee6c6';c.fillText(text,cx,cy+.45);
  c.restore();
}
function glowSocket(c,outlet,w,h,t,carrying) {
  const x=outlet.x*w,y=outlet.y*h,pulse=(Math.sin(t*(carrying?4.8:2.4))+1)*.5;
  const radius=carrying?13+pulse*4:10.5+pulse;
  c.save();c.lineCap='round';
  ring(c,x,y,radius,carrying?'#ffe6a0':'rgba(202,211,171,.8)',carrying?[6,3]:[3,4]);
  if(carrying) {
    const halo=c.createRadialGradient(x,y,2,x,y,35);halo.addColorStop(0,'rgba(255,213,117,.28)');halo.addColorStop(1,'rgba(255,213,117,0)');
    c.fillStyle=halo;c.fillRect(x-35,y-35,70,70);
    for(let i=0;i<4;i++) {
      const a=Math.PI*.5*i;
      stroke(c,'#f3d997',1.5,[[x+Math.cos(a)*(radius+2),y+Math.sin(a)*(radius+2)],
        [x+Math.cos(a)*(radius+5),y+Math.sin(a)*(radius+5)]]);
    }
  }
  c.restore();
}
function drawLine(c,path,w,h,live,end=null) {
  if(!path.length)return;
  c.save();c.lineJoin='round';c.lineCap='round';c.beginPath();
  c.moveTo(path[0].x*w,path[0].y*h);
  for(let i=1;i<path.length;i++) c.lineTo(path[i].x*w,path[i].y*h);
  if(end)c.lineTo(end.x,end.y);
  c.lineWidth=live?4.5:3.4;c.strokeStyle=live?'#4e4934':'#4c4d37';c.stroke();
  c.lineWidth=live?2.4:1.7;c.strokeStyle=live?'#f3cc77':'#c4a15f';c.stroke();
  c.setLineDash([1.8,11]);c.lineWidth=1;c.strokeStyle=live?'#fff0ae':'#ebcd8b';c.stroke();
  c.restore();
}

// Store the actual route as normalized coordinates. Suppress stationary repeats
// and merge consecutive straight samples so lingering by the socket is cheap.
function appendPoint(path,p,w,h,minDistance=5) {
  const b=path[path.length-1];
  if(b) {
    const dx=(p.x-b.x)*w,dy=(p.y-b.y)*h;
    if(Math.hypot(dx,dy)<=minDistance)return;
    const a=path[path.length-2];
    if(a) {
      const ux=(b.x-a.x)*w,uy=(b.y-a.y)*h,total=Math.hypot(ux+dx,uy+dy);
      if(total && ux*dx+uy*dy>0 && Math.abs(ux*dy-uy*dx)/total<.85) path.pop();
    }
  }
  path.push({...p});
}

// One circuit in each direction supplies all three streets before repeating.
const circuit=[[2,0],[0,1],[1,2],[2,1],[1,0],[0,2]];
const glass=['#ffe0a1','#f09b7c','#a8d4d2','#eab9c8','#d7dda6'];

function housePair(n) {
  return n<WIRE_GOAL ? [null,n] : circuit[(n-WIRE_GOAL)%circuit.length];
}
function eave(index,right,w,h) {
  const house=houses[index],scale=Math.min(.93,w/440);
  const px=index===2 ? (right?106:48) : (right?112:36), py=52;
  return {x:house.outlet.x+(px-house.socketX)*scale/w,y:house.outlet.y+(py-86)*scale/h};
}
function routeFor(count,w,h) {
  const [fromHouse,targetHouse]=housePair(count), destination=houses[targetHouse].outlet;
  if(fromHouse===null) return {fromHouse,targetHouse,bonus:false,source:houses[targetHouse].source,outlet:destination};
  // Hang the loose end on the far lip, so even adjacent houses on a narrow
  // screen require the player to carry the plug across to the destination.
  const source=eave(fromHouse,houses[fromHouse].outlet.x>destination.x,w,h);
  return {fromHouse,targetHouse,bonus:true,source,outlet:destination};
}

// Measure in current world units. A U-turn or a stepped route gets bulbs on
// its legs regardless of how frequently the pilot's position was sampled.
function layoutStrand(event,w,h) {
  const path=event.path.slice();
  if(event.bonus) {
    const right=houses[event.fromHouse].outlet.x>houses[event.targetHouse].outlet.x;
    path[0]=eave(event.fromHouse,right,w,h);
  }
  const lengths=[0];
  for(let i=1;i<path.length;i++) {
    lengths.push(lengths[i-1]+Math.hypot((path[i].x-path[i-1].x)*w,(path[i].y-path[i-1].y)*h));
  }
  const total=lengths[lengths.length-1], bulbs=[];
  if(total>0) {
    const count=limit(Math.round(total/24),2,18);
    let segment=1;
    for(let i=0;i<count;i++) {
      const distance=total*(i+.5)/count;
      while(segment<path.length-1 && lengths[segment]<distance)segment++;
      const a=path[segment-1],b=path[segment];
      const fraction=(distance-lengths[segment-1])/(lengths[segment]-lengths[segment-1]);
      bulbs.push({x:(a.x+(b.x-a.x)*fraction)*w,y:(a.y+(b.y-a.y)*fraction)*h});
    }
  }
  return {w,h,path,bulbs};
}

function drawStrand(c,strand,w,h,time,reduced) {
  if(!strand.layout || strand.layout.w!==w || strand.layout.h!==h) {
    strand.layout=layoutStrand(strand.event,w,h);
  }
  const {path,bulbs}=strand.layout;
  drawLine(c,path,w,h,false);
  const age=time-strand.event.t;
  c.save();c.lineCap='round';
  for(let i=0;i<bulbs.length;i++) {
    const {x,y}=bulbs[i];
    // The lamp nearest the newly connected socket lights on the delivery
    // frame. Its neighbours catch the current in reverse flight order.
    const ignition=.48*(bulbs.length-1-i)/(bulbs.length-1);
    const on=reduced || age>=ignition;
    const pulse=on && !reduced ? limit(1-(age-ignition)/.30,0,1) : 0;
    const shade=on ? glass[(i+strand.color)%glass.length] : '#758070';
    const size=on ? 3.2+pulse : 2.6, cy=y+4.3;
    if(on) {
      circle(c,x,cy,size*(1.55+pulse*.8),'rgba(255,214,131,'+(.13+pulse*.20)+')');
      if(pulse>.45)circle(c,x,cy,size*2.95,'rgba(255,227,152,'+(.09*pulse)+')');
    }
    stroke(c,'#665a46',1.7,[[x,y],[x,cy-.9]]);
    polygon(c,shade,[[x-size*.49,cy-size*.68],[x+size*.45,cy-size*.72],
      [x+size*.87,cy],[x+size*.56,cy+size*.75],[x,cy+size*1.06],
      [x-size*.66,cy+size*.62],[x-size*.85,cy-.1]]);
    if(on)circle(c,x-size*.22,cy-.3,size*.30,'#fff6d8');
  }
  c.restore();
}

export function createWireMission() {
  const coarse=window.matchMedia?.('(pointer: coarse)');
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let state='waiting', availableAt=1.4, trail=[], lights=[], latchedAt=-10;
  let latchPoint=null, carried=false;
  const litAt=houses.map(()=>-10);
  const strands=new Map();
  const lit=()=>Math.min(lights.length,WIRE_GOAL);
  const bonus=()=>Math.max(0,lights.length-WIRE_GOAL);
  const route=(w,h)=>routeFor(lights.length,w,h);
  function reset() {
    state='waiting';availableAt=1.4;trail=[];lights=[];latchedAt=-10;
    latchPoint=null;carried=false;litAt.fill(-10);
    strands.clear();
  }
  function hook(time,x,y,w,h) {
    if(state==='carrying'||time<availableAt)return false;
    const task=route(w,h);
    if(!close(x,y,task.source,w,h,reach(w)))return false;
    state='carrying';latchedAt=time;trail=[{...task.source}];
    latchPoint={x:x/w,y:y/h};carried=!task.bonus;
    appendPoint(trail,latchPoint,w,h,0);
    return true;
  }
  function drop() {
    if(state!=='carrying')return;
    trail=[];state='seeking';latchedAt=-10;latchPoint=null;carried=false;
  }
  function update(time,x,y,w,h) {
    if(time<availableAt)return false;
    const task=route(w,h);
    if(state!=='carrying') {
      state=close(x,y,task.source,w,h,reach(w))?'ready':'seeking';
      return false;
    }
    const end={x:x/w,y:y/h};
    if(task.bonus) {
      trail[0].x=task.source.x;trail[0].y=task.source.y;
      if(!carried && !close(x,y,latchPoint,w,h,Math.min(14,w*.07)))carried=true;
    }
    if(!carried || !close(x,y,task.outlet,w,h,reach(w)*.90)) {
      appendPoint(trail,end,w,h);return false;
    }
    appendPoint(trail,end,w,h,0);appendPoint(trail,task.outlet,w,h,0);
    const event={t:time,path:trail,bonus:task.bonus,fromHouse:task.fromHouse,targetHouse:task.targetHouse};
    lights.push(event);
    // Three house leads and just the newest flight for each house pair remain
    // on the field. The complete flight history still goes to the sound tree.
    const {fromHouse:from,targetHouse:to}=event;
    const key=event.bonus ? 'pair-'+Math.min(from,to)+'-'+Math.max(from,to) : 'house-'+to;
    strands.delete(key);
    strands.set(key,{event,color:(lights.length+to)%glass.length,layout:null});
    litAt[task.targetHouse]=time;trail=[];latchPoint=null;carried=false;
    availableAt=time+(lights.length>=WIRE_GOAL ? .72 : 1.3);state='waiting';
    return true;
  }
  function draw(c,w,h,time,x,y) {
    c.save();
    for(let i=0;i<houses.length;i++) drawHouse(c,i,w,h,i<lit(),time,litAt[i]);
    for(const strand of strands.values())drawStrand(c,strand,w,h,time,reduced?.matches);
    if(state!=='waiting') {
      const task=route(w,h);
      if(state==='carrying')drawLine(c,trail,w,h,true,{x,y});
      glowSocket(c,task.outlet,w,h,time,state==='carrying');
      drawSource(c,task.source,w,h,time,state);
    }
    c.restore();
  }
  function drawPrompt(c,w,h,playerX,unit) {
    const ready=state==='ready', touch=Boolean(coarse?.matches);
    if(!ready && state!=='seeking')return;
    if(lights.length===0 || ready || touch)keycap(c,route(w,h).source,w,h,ready,touch,playerX,unit);
  }
  function tapAt(u,v,w,h,unit) {
    return state==='ready' && close(u*w,v*h,route(w,h).source,w,h,Math.max(19,22*unit));
  }
  function drawHeld(c,time,x,y,size) {
    if(state!=='carrying')return;
    const px=x+size*.19,py=y+size*.22;
    c.save();c.lineCap='round';
    stroke(c,'#f4ce78',2.3,[[x,y],[px-3,py+7],[px+1,py+3]]);plug(c,px,py,.77,.78);
    const age=time-latchedAt;
    if(age<.48)ring(c,px,py,5+age*43,'rgba(255,235,161,'+(1-age/.48)+')');
    c.restore();
  }
  return {reset,hook,drop,update,draw,drawHeld,drawPrompt,tapAt,route,
    get state(){return state;},get lights(){return lights;},get lit(){return lit();},get bonus(){return bonus();}};
}
