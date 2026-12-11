import { drawAvatar, drawToken, drawFire } from './paper-art.js';
import { FLIGHT_TIME, MAX_HEARTS, PHASES, weatherAt } from './levels.js';
import { createFlightMusic } from './flight-music.js';
import { createWireMission, WIRE_GOAL } from './wire-mission.js';
import { IMPACT_TIME, FINAL_IMPACT_TIME, applyRecoil, drawImpact } from './fire-impact.js';
import { unlock, playItem, playWireLight, judgeOffset, stopSounds } from './rain-sound.js';

const H = 560;
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const lerp = (a, b, t) => a + (b - a) * t;
const SNOW = ['#e4dbbf','#b9cdb9','#e4d5b9','#d4cbb0'];
const WINTER = [
  [[17,43,37], [30,68,52], [60,88,67]],
  [[12,39,37], [25,63,55], [53,82,67]],
  [[12,33,37], [25,55,50], [52,71,63]],
];

function noise(seed) {
  const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function paperGrain(ctx) {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 128;
  const brush = sheet.getContext('2d');
  for (let i = 0; i < 2800; i++) {
    brush.fillStyle = i % 3 ? 'rgba(222,210,164,.10)' : 'rgba(4,25,20,.24)';
    const size = .25 + noise(i+28);
    brush.fillRect(noise(i+128)*128, noise(i+2501)*128, size, size*(i%6 ? .8 : 3.1));
  }
  return ctx.createPattern(sheet, 'repeat');
}

// Tapered cuts leave thin, broken edges along each printed spruce.
function spruce(c, x, base, height, wide, shade) {
  c.fillStyle = shade;
  c.beginPath();
  c.moveTo(x,base-height);
  for (let i=1; i<=6; i++) {
    const d=i/6, y=base-height*(1-d*.89);
    c.lineTo(x+wide*d,y);
    c.lineTo(x+wide*d*.52,y-height*.027);
  }
  c.lineTo(x+wide*.11,base-height*.06);
  c.lineTo(x+wide*.09,base);
  c.lineTo(x-wide*.10,base);
  for (let i=6; i>=1; i--) {
    const d=i/6, y=base-height*(1-d*.89);
    c.lineTo(x-wide*d*.53,y-height*.032);
    c.lineTo(x-wide*d*.94,y+height*.018);
  }
  c.closePath(); c.fill();
}

function panorama(width) {
  const strip = document.createElement('canvas');
  strip.width=Math.max(1,Math.ceil(width)); strip.height=215;
  const c=strip.getContext('2d');
  for (let layer=0; layer<2; layer++) {
    const spacing=layer ? 27 : 17;
    for (let i=-1; i<=width/spacing+1; i++) {
      const x=i*spacing+noise(i+72*layer)*10;
      const side=Math.pow(Math.min(1,Math.abs(x/width-.5)*2),2);
      const h=17+side*100+noise(i+43+layer)*25+layer*6;
      const base=197+10*layer+Math.sin(x/71)*4;
      spruce(c,x,base,h,Math.min(h*.27,24),layer ? '#173c32' : '#2c5342');
    }
    c.fillStyle=layer ? '#173c32' : '#2c5342';
    c.fillRect(0,layer ? 203 : 196,strip.width,19);
  }
  return strip;
}

function flake(c,x,y,r,tilt) {
  c.beginPath();
  for (let i=0; i<6; i++) {
    const a=tilt+i*Math.PI/3;
    const dx=Math.cos(a), dy=Math.sin(a);
    c.moveTo(x,y); c.lineTo(x+r*dx,y+r*dy);
    if (r>2) {
      const bx=x+r*.61*dx, by=y+r*.61*dy;
      c.moveTo(bx-r*.1*dx-r*.19*dy,by-r*.1*dy+r*.19*dx);c.lineTo(bx,by);
      c.lineTo(bx-r*.1*dx+r*.19*dy,by-r*.1*dy-r*.19*dx);
    }
  }
  c.stroke();
}

function drawSky(c,w,t,weather,grain,forest) {
  const stage=weather.number-1;
  const fade=stage ? clamp((t-weather.start)/3.5,0,1) : 1;
  const before=WINTER[Math.max(0,stage-1)], after=WINTER[stage];
  const density=stage+fade;
  const bg=c.createLinearGradient(0,0,w*.18,H);
  for (let i=0;i<3;i++) {
    const rgb=after[i].map((channel,j)=>Math.round(lerp(before[i][j],channel,fade)));
    bg.addColorStop([0,.63,1][i], 'rgb('+rgb.join(',')+')');
  }
  c.fillStyle=bg; c.fillRect(0,0,w,H);

  // Low-contrast layers of torn tissue follow the upper wind. The angled strips
  // are deliberately much softer and broader than the bright, edged fire warnings.
  for (let layer=0; layer<3; layer++) {
    const y=(t*(1.9+layer*.8)+layer*117+62)%(H+140)-76;
    c.fillStyle=['rgba(145,165,130,.055)','rgba(182,185,146,.042)','rgba(136,165,147,.086)'][layer];
    c.beginPath(); c.moveTo(0,y);
    for (let i=0; i<=12; i++) c.lineTo(w*i/12,y-35*Math.sin(i*.27+layer)+7*noise(i+layer));
    for (let i=12; i>=0; i--) c.lineTo(w*i/12,y+32-34*Math.sin(i*.27+layer+.31)+9*noise(i+layer+33));
    c.closePath(); c.fill();
  }
  const forestHeight = forest.height;
  c.drawImage(forest,0,H-forestHeight+24+Math.sin(t*.055)*8,w,forestHeight);

  const flakes=Math.ceil(w/10.5);
  const drift=t*6 + (1-Math.cos(t*.22))*12 + Math.max(0,t-15)*7 + Math.max(0,t-40)*9;
  for (let i=0;i<flakes;i++) {
    const f=noise(i+23), depth=.34+.66*f;
    const x=((noise(i+400)*w+drift*depth+Math.sin(t*.42+i)*4)%(w+12))-6;
    const y=((noise(i+110)*H+t*(8+depth*18))%(H+18))-9;
    const r=.5+depth*(i%11 ? .85 : 3);
    c.globalAlpha=(.17+depth*.28)*(1+density*.09);
    c.fillStyle=SNOW[i%4];
    if (i%11) c.fillRect(x,y,r,r*(1+stage*.28));
    else {
      c.strokeStyle=SNOW[i%4]; c.lineWidth=.65;
      flake(c,x,y,r,i+t*.05);
    }
  }
  c.globalAlpha=1;
  c.fillStyle=grain; c.fillRect(0,0,w,H);
}

function entryPoint(fire) {
  const {x,y,vx,vy,worldWidth} = fire;
  // Extend the same ray as the projectile to the screen edge. A shallow
  // diagonal can enter a long way from its offscreen launch coordinate.
  const tx=x<0 ? -x/vx : x>worldWidth ? (worldWidth-x)/vx : 0;
  const ty=y<0 ? -y/vy : y>H ? (H-y)/vy : 0;
  const travel=Math.max(0,tx,ty);
  const px=x+travel*vx, py=y+travel*vy;
  if (!Number.isFinite(px+py) || px<-.01 || px>worldWidth+.01 || py<-.01 || py>H+.01) return null;
  // Place the arrow eight units down the same line so it remains visible.
  const inset=8/Math.hypot(vx,vy);
  return {x:clamp(px+vx*inset,1,worldWidth-1),y:clamp(py+vy*inset,1,H-1)};
}

function warning(c,fire,left) {
  const origin=entryPoint(fire);
  if (!origin) return;
  c.save(); c.translate(origin.x,origin.y); c.rotate(Math.atan2(fire.vy,fire.vx));
  c.globalAlpha=.72+.20*Math.cos(left*11);
  c.strokeStyle='#efb577';c.lineWidth=1.2;c.setLineDash([2.7,4.3]);
  c.beginPath();c.moveTo(8,0);c.lineTo(48,0);c.stroke();c.setLineDash([]);
  c.strokeStyle='#ce7047';c.lineWidth=2;
  c.beginPath();c.moveTo(-4,-6);c.lineTo(3,0);c.lineTo(-4,6);c.stroke();
  c.restore();
}

function glow(c,t,echo) {
  if (t<0||t>.48) return;
  const alpha=1-t/.48, radius=26+t*62;
  c.save();
  const light=c.createRadialGradient(0,0,1,0,0,radius+9);
  light.addColorStop(0,'rgba(255,245,185,.67)'); light.addColorStop(1,'rgba(255,245,185,0)');
  c.globalAlpha=alpha;c.fillStyle=light;
  c.beginPath();c.arc(0,0,radius+9,0,TAU);c.fill();
  c.strokeStyle='#ffedaa';c.lineWidth=.8+alpha;
  c.beginPath();c.arc(0,0,radius,0,TAU);c.stroke();
  if (echo) {c.beginPath();c.arc(0,0,radius+6,0,TAU);c.stroke();}
  c.restore();
}

function shuffledMotifs() {
  const order=[0,1,2,3,4,5];
  for (let i=order.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [order[i],order[j]]=[order[j],order[i]];
  }
  return order;
}

export function createFlight(canvas,{onStats=()=>{},onPickup=()=>{},onEnd=()=>{}}={}) {
  const c=canvas.getContext('2d');
  const grain=paperGrain(c);
  const wire=createWireMission();
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let struckAt=-IMPACT_TIME,struckSide=1,fatalBeganAt=null;
  let width=400, scale=1, unit=1, forest=panorama(width);
  let mode='idle', raf=0, lastClock=0, time=0, face=null;
  const music=createFlightMusic(()=>time);
  let hearts=MAX_HEARTS, immuneUntil=0, weather=PHASES[0], lastStats=-1;
  let x=width*.5, y=H*.69, vx=0, vy=0, dx=0, dy=0, target=null;
  let tokens=[], fires=[], dust=[], bag=[], notes=[], path=[];
  let nextTrace=0, nextToken=0, nextWave=0, wave=0, lastWall=-10, lastGlow=-1, visualEcho=false;
  const avatarSize=()=>Math.min(width*.55,clamp(width*.23,62,78));
  const xBorder=()=>avatarSize()*.32;
  const yBorder=()=>avatarSize()*.64;
  const horizontalSpeed=()=>clamp(width*1.07,245,980);
  const verticalSpeed=295;

  function trace() {
    path.push({t:time,x:x/width,y:y/H});
    nextTrace=time+.11;
  }
  function stats(force=false) {
    const tick=Math.floor(time*10);
    if (force || tick!==lastStats) {
      lastStats=tick;
      const {fromHouse,targetHouse}=wire.route(width,H);
      onStats({hearts,hits:MAX_HEARTS-hearts,elapsed:time,phase:weather.number,count:notes.length,
        lit:wire.lit,bonus:wire.bonus,fromHouse,targetHouse,wireState:wire.state});
    }
  }
  function spawnToken(px=rand(18,width-18),py=-32) {
    if (!bag.length) bag=shuffledMotifs();
    tokens.push({id:bag.pop(),anchor:px,x:px,y:py,size:rand(36,46),
      speed:rand(85,120),wave:rand(0,TAU),sway:rand(4,11)});
  }
  function fireSize() {
    return clamp(width*.29,65,81)*rand(.91,1.10);
  }
  function ember(px,py,speedX,speedY,delay=0) {
    fires.push({x:px,y:py,vx:speedX,vy:speedY,size:fireSize(),at:time+weather.warning+delay,
      seed:rand(0,TAU),worldWidth:width});
  }

  // An occasional broken row crosses the field while earlier shots are still in play.
  function brokenRow(side) {
    const extent=side ? H : width;
    const player=side ? y : x;
    const margin=side ? yBorder() : xBorder();
    const gap=Math.min(weather.rowGap,extent*.55);
    const shift=Math.min(extent*.26,112);
    const sign=player<extent*.5 ? 1 : -1;
    const opening=clamp(player+sign*rand(shift*.7,shift),margin+gap*.35,extent-margin-gap*.35);
    const fromLeft=x>width*.5;
    const speed=side ? clamp(width*.70,171,720)*(1+(weather.number-1)*.105) : weather.fall;
    const spacing=clamp(extent/6.8,58,92);
    const points=[];
    for (let p=opening-gap*.5; p>=margin*.2; p-=spacing) points.push(p);
    for (let p=opening+gap*.5; p<=extent-margin*.2; p+=spacing) points.push(p);
    for (const p of points) {
      if (side) ember(fromLeft?-41:width+41,p,fromLeft?speed:-speed,0,rand(0,.095));
      else ember(p,-43,0,speed,rand(0,.095));
    }
    lastWall=time;
  }

  function aimed(side) {
    const fromLeft=x>width*.5;
    const sx=side ? (fromLeft?-42:width+42) : clamp(x+rand(-width*.34,width*.34),15,width-15);
    const sy=side ? clamp(y+rand(-H*.34,H*.34),38,H-34) : -43;
    // Aim once at the position before the warning. No projectile steers toward
    // the player after launch, including when the pointer moves during the cue.
    const vol=side ? clamp(width*.74,178,770) : weather.fall;
    const travel=side ? Math.max(.52,Math.abs(x-sx)/vol) : Math.max(.51,(y-sy)/vol);
    const primary=(x-sx)/travel, secondary=(y-sy)/travel;
    ember(sx,sy,primary,secondary);
    const spread=clamp((side?H:width)*.22,48,93);
    const count=weather.number===1 && wave%3===1 ? 1 : (weather.number===3 && wave%3 ? 3 : 2);
    const flank=wave%2 ? 1 : -1;
    for (let i=1;i<count;i++) {
      const offset=(i===1?flank:-flank)*spread;
      if (side) ember(sx,clamp(sy+offset,18,H-18),primary,secondary,rand(.09,.28));
      else ember(clamp(sx+offset,12,width-12),sy,primary,secondary,rand(.09,.28));
    }
  }

  function launch() {
    wave++;
    const wall=(wave%5===3 || (weather.number===3 && wave%5===0)) && time-lastWall>3.6;
    const side=wall ? wave%2===0 : wave%4===0 || (weather.number>1 && wave%4===2);
    if (wall) brokenRow(side); else aimed(side);
    nextWave=time+weather.interval*rand(.91,1.09)+(wall ? .66 : 0);
  }

  function burst(px,py,colors,amount) {
    for (let i=0;i<amount;i++) dust.push({x:px,y:py,vx:rand(-66,66),vy:rand(-83,42),
      life:rand(.25,.51),at:time,color:colors[i%colors.length],size:rand(1.3,3.5),spin:rand(-5,5)});
  }
  function take(item) {
    const prev=notes[notes.length-1];
    // The upstream timing window adds a second printed ring only. Each catch
    // always plays precisely one sound, live and on the finished score.
    visualEcho=Boolean(prev && judgeOffset((time-prev.t-.5)*1000)); lastGlow=time;
    const note={id:item.id,t:time,x:clamp(item.x/width,0,1),y:clamp(item.y/H,0,1),echoed:visualEcho};
    notes.push(note); music.duck(); playItem(note.id); onPickup({...note});
    burst(item.x,item.y,['#fff0bc','#dbce8d','#f0e6ca'],8); item.dead=true;
  }
  function finish(reason) {
    mode='ended'; music.stop(); dx=dy=vx=vy=0; target=null;
    if (path[path.length-1]?.t!==time) trace();
    fatalBeganAt=reason==='fire' ? performance.now() : null;
    stats(true); draw();
    onEnd({reason,elapsed:time,hits:MAX_HEARTS-hearts,hearts,phase:weather.number,
      notes:notes.map(n=>({...n})),path:path.map(p=>({...p})),
      lit:wire.lit,bonus:wire.bonus,
      lights:wire.lights.map(light=>({...light,path:light.path.map(point=>({...point}))}))});
    if(mode==='ended' && fatalBeganAt!==null && !reduced?.matches) raf=requestAnimationFrame(fatalFrame);
  }
  function fatalFrame(now) {
    if(mode!=='ended'||fatalBeganAt===null||document.hidden||canvas.hidden)return;
    const age=Math.max(0,(now-fatalBeganAt)/1000);
    draw(Math.min(age,FINAL_IMPACT_TIME));
    if(age<FINAL_IMPACT_TIME)raf=requestAnimationFrame(fatalFrame);
  }
  function step(dt) {
    time=Math.min(FLIGHT_TIME,time+dt);
    weather=weatherAt(time);
    const sx=horizontalSpeed(), sy=verticalSpeed;
    const length=Math.max(1,Math.hypot(dx,dy));
    let goalX=sx*dx/length, goalY=sy*dy/length;
    if (target) {
      goalX=clamp((target.x-x)*12,-sx*1.18,sx*1.18);
      goalY=clamp((target.y-y)*12,-sy*1.18,sy*1.18);
    }
    const k=1-Math.exp(-19*dt);
    vx+=(goalX-vx)*k; vy+=(goalY-vy)*k;
    const nextX=x+vx*dt, nextY=y+vy*dt;
    if (target && (target.x-x)*(target.x-nextX)<=0) {x=target.x;vx=0;} else x=nextX;
    if (target && (target.y-y)*(target.y-nextY)<=0) {y=target.y;vy=0;} else y=nextY;
    x=clamp(x,xBorder(),width-xBorder());
    y=clamp(y,yBorder(),H-yBorder());
    if (time>=nextTrace) trace();
    if (time>=nextToken) {
      spawnToken();
      nextToken=time+rand(.46,.82)/clamp(width/435,.75,2.8);
    }
    if (time>=nextWave) launch();
    for (const item of tokens) {
      item.y+=item.speed*dt;
      item.x=item.anchor+item.sway*Math.sin(time*1.45+item.wave);
      const rx=(x-item.x)/(item.size*.38+14), ry=(y-item.y)/(item.size*.4+16);
      if (rx*rx+ry*ry<1) take(item);
    }
    tokens=tokens.filter(item=>!item.dead && item.y<H+40);
    for (const fire of fires) {
      if (time<fire.at) continue;
      fire.x+=fire.vx*dt; fire.y+=fire.vy*dt;
      const speed=Math.hypot(fire.vx,fire.vy);
      const centerOffset=fire.size*.13;
      const fx=fire.x+fire.vx/speed*centerOffset, fy=fire.y+fire.vy/speed*centerOffset;
      const nx=(x-fx)/(fire.size*.183+11), ny=(y-fy)/(fire.size*.183+13);
      if (time>=immuneUntil && nx*nx+ny*ny<=1) {
        fire.dead=true;hearts--;struckAt=time;struckSide=fx>=x?1:-1;
        immuneUntil=time+IMPACT_TIME;wire.drop();
        burst(x,y,['#e65d36','#e79d53','#ffdc91'],19); stats(true);
        if (hearts===0) { finish('fire'); return; }
      }
    }
    // Only retire an ember after its tail has left the playfield.
    fires=fires.filter(f=>!f.dead &&
      !(f.x< -70 && f.vx<=0 || f.x>width+70 && f.vx>=0 ||
        f.y< -70 && f.vy<=0 || f.y>H+70 && f.vy>=0));
    for (const p of dust) {p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=135*dt;}
    dust=dust.filter(p=>time-p.at<p.life);
    const beforeWire=wire.state;
    if (wire.update(time,x,y,width,H)) { music.duck(); playWireLight(); }
    if (time>=FLIGHT_TIME) {finish(wire.lit>=WIRE_GOAL?'time':'unlit');return;}
    stats(beforeWire!==wire.state);
  }

  function draw(tail=fatalBeganAt===null || reduced?.matches ? 0 :
    clamp((performance.now()-fatalBeganAt)/1000,0,FINAL_IMPACT_TIME)) {
    c.setTransform(scale,0,0,scale,0,0);
    drawSky(c,width,time,weather,grain,forest);
    if (mode==='idle') return;
    wire.draw(c,width,H,time,x,y);
    for (const item of tokens) drawToken(c,item.x,item.y,item.size,item.id,Math.sin(time*1.65+item.wave)*.16);
    for (const fire of fires) {
      if (fire.dead) continue;
      if (time<fire.at) { warning(c,fire,fire.at-time); continue; }
      const angle=-Math.atan2(fire.vx,fire.vy), speed=Math.hypot(fire.vx,fire.vy);
      const ux=fire.vx/speed, uy=fire.vy/speed;
      for (let i=0;i<4;i++) {
        const d=fire.size*(.38+.13*i), side=Math.sin(time*11+fire.seed+i)*3;
        const px=fire.x-d*ux-side*uy, py=fire.y-d*uy+side*ux;
        c.fillStyle=i%2 ? '#bb7549' : '#e9ae70';
        c.globalAlpha=.69-.11*i;c.fillRect(px,py,2.9-i*.38,2.6-i*.33);
      }
      c.globalAlpha=1;
      drawFire(c,fire.x,fire.y,fire.size,angle,time+fire.seed);
    }
    c.save();c.translate(x,y);glow(c,time-lastGlow,visualEcho);
    const hitAge=time-struckAt+tail, size=avatarSize(), quiet=Boolean(reduced?.matches);
    applyRecoil(c,hitAge,struckSide,size,quiet);
    c.rotate(clamp(vx*.00028,-.14,.14));drawAvatar(c,0,0,size,face);
    drawImpact(c,hitAge,struckSide,size,quiet);c.restore();
    wire.drawHeld(c,time,x,y,avatarSize());
    for (const p of dust) {
      const age=time-p.at+tail;
      if(age>=p.life)continue;
      c.save();c.translate(p.x+tail*p.vx,p.y+tail*p.vy+67*tail*tail);c.rotate(age*p.spin);
      c.globalAlpha=1-age/p.life;c.fillStyle=p.color;c.fillRect(-p.size/2,-p.size,p.size,p.size*1.7);c.restore();
    }
    wire.drawPrompt(c,width,H,x,unit);
  }
  function tick(now) {
    if (mode!=='playing') return;
    let span=Math.min(.22,Math.max(0,(now-lastClock)/1000));
    lastClock=now;
    while (span>.000001 && mode==='playing') {
      const dt=Math.min(1/90,span);step(dt);span-=dt;
    }
    if (mode==='playing') {draw();raf=requestAnimationFrame(tick);}
  }
  function resize() {
    const rect=canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio=Math.min(window.devicePixelRatio||1,2.5,Math.sqrt(4600000/(rect.width*rect.height)));
    const pw=Math.max(1,Math.round(rect.width*ratio)), ph=Math.max(1,Math.round(rect.height*ratio));
    const newWidth=H*pw/ph;
    if (Math.abs(width-newWidth)>.001) {
      const f=newWidth/width;
      x*=f;vx*=f;
      if (target) target.x*=f;
      for (const item of tokens) {item.x*=f;item.anchor*=f;}
      for (const fire of fires) {fire.x*=f;fire.vx*=f;fire.worldWidth=newWidth;}
      for (const p of dust) {p.x*=f;p.vx*=f;}
      width=newWidth; forest=panorama(width);
      x=clamp(x,xBorder(),width-xBorder());
      y=clamp(y,yBorder(),H-yBorder());
    }
    if (canvas.width!==pw || canvas.height!==ph) {canvas.width=pw;canvas.height=ph;}
    scale=ph/H;unit=H/rect.height;draw();
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();

  function start(cutout=null) {
    cancelAnimationFrame(raf);stopSounds();unlock();mode='idle';resize();
    struckAt=-IMPACT_TIME;struckSide=1;fatalBeganAt=null;
    face=cutout; time=0; hearts=MAX_HEARTS; immuneUntil=0; weather=PHASES[0]; lastStats=-1;
    x=width*.5;y=H*.69;dx=dy=vx=vy=0;target=null;
    tokens=[];fires=[];dust=[];bag=[];notes=[];path=[];nextTrace=0;trace();
    nextWave=1.15;wave=0;lastWall=-10;lastGlow=-1;visualEcho=false;wire.reset();
    spawnToken(width*.5,y-90);
    for (let i=0;i<Math.ceil(width/100);i++) spawnToken(rand(17,width-17),rand(10,H*.42));
    nextToken=.38;mode='playing';lastClock=performance.now();music.start(time);stats(true);draw();raf=requestAnimationFrame(tick);
  }
  function pause() {
    if (mode!=='playing') return;
    mode='paused';cancelAnimationFrame(raf);music.stop();stopSounds();dx=dy=vx=vy=0;target=null;
  }
  function resume() {
    if (mode!=='paused') return;
    mode='playing';unlock();lastClock=performance.now();music.start(time);raf=requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(raf);music.stop();stopSounds();mode='idle';face=null;time=0;weather=PHASES[0];fatalBeganAt=null;struckAt=-IMPACT_TIME;
    dx=dy=vx=vy=0;target=null;draw();
  }
  function release() {
    dx=dy=vx=vy=0;target=null;
  }
  function move(horizontal,vertical=0) {
    if (mode!=='playing'||!Number.isFinite(horizontal)||!Number.isFinite(vertical)) return;
    dx=clamp(horizontal,-1,1);dy=clamp(vertical,-1,1);target=null;
    if (!dx || Math.sign(vx)!==Math.sign(dx)) vx=0;
    if (!dy || Math.sign(vy)!==Math.sign(dy)) vy=0;
  }
  function steer(u,v=y/H) {
    if (mode!=='playing'||!Number.isFinite(u)||!Number.isFinite(v)) return;
    dx=dy=0;target={x:clamp(u*width,xBorder(),width-xBorder()),y:clamp(v*H,yBorder(),H-yBorder())};
  }
  function hookWire() {
    if (mode!=='playing' || !wire.hook(time,x,y,width,H)) return false;
    stats(true);return true;
  }
  function tapWire(u,v) {
    if (mode!=='playing'||!Number.isFinite(u)||!Number.isFinite(v)||!wire.tapAt(u,v,width,H,unit)) return false;
    return hookWire();
  }
  return {start,pause,resume,stop,move,steer,release,hookWire,tapWire,prepareMusic:music.prepare};
}
