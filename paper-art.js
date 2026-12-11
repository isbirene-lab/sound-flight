// Original collage artwork. Coordinates within the small illustrations use a
// 100 × 100 paper square. Rotation arguments are in radians.
const ink = '#312c2a';
const ivory = '#fff1ce';
const sprites = new Map();
const TAU = Math.PI * 2;

function path(d) { return new Path2D(d); }
function shape(c, d, color) {
  c.fillStyle = color;
  c.fill(path(d), 'evenodd');
}
function oval(c, x, y, rx, ry, color, rotation = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rotation, 0, TAU);
  c.fillStyle = color;
  c.fill();
}
function line(c, d, color, width = 1) {
  c.beginPath();
  c.lineWidth = width;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = color;
  c.stroke(path(d));
}
function speckles(c, seed, area = [0, 0, 100, 100], count = 300) {
  let number = seed;
  function random() {
    number = (Math.imul(1664525, number) + 1013904223) >>> 0;
    return number / 4294967296;
  }
  const [x, y, w, h] = area;
  for (let i = 0; i < count; i++) {
    c.fillStyle = i % 3 ? 'rgba(255,250,223,.23)' : 'rgba(59,38,31,.19)';
    c.fillRect(x + random() * w, y + random() * h, .28 + random() * 1.0, .25 + random() * .7);
  }
}
function flower(c, x, y, r, color, center) {
  for (let i = 0; i < 5; i++) {
    const angle = i * TAU / 5;
    oval(c, x + Math.cos(angle) * r * .52, y + Math.sin(angle) * r * .52,
      r * .54, r * .42, color, angle);
  }
  oval(c, x, y, r * .27, r * .25, center);
}

function pattern(c, kind, color, seed) {
  c.save();
  if (kind === 'dots') {
    for (let j = -1; j < 12; j++) for (let i = -1; i < 11; i++) {
      oval(c, i * 12 + (j % 2) * 6, j * 10.5, 2.8, 2.5, color, .22);
    }
  } else if (kind === 'checks') {
    c.globalAlpha = .42;
    c.fillStyle = color;
    for (let i = -10; i < 115; i += 13) {
      c.fillRect(i, -5, 6.5, 115); c.fillRect(-5, i, 115, 6.5);
    }
  } else if (kind === 'stripes') {
    for (let i = -100; i < 130; i += 12) {
      line(c, 'M' + i + ' -5l72 111', color, 3.7);
    }
  } else if (kind === 'flowers') {
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
      flower(c, i * 18 + (j % 2) * 7, j * 17, 4.4, color, '#b75055');
    }
  } else if (kind === 'grid') {
    for (let i = -10; i < 125; i += 10) {
      line(c, 'M' + i + ' -5v115 M-5 ' + i + 'h115', color, .85);
    }
  }
  c.restore();
  speckles(c, seed);
}

function paper(c, d, base, kind, color, {seed = 3, lift = true} = {}) {
  const p = path(d);
  if (lift) {
    c.save();
    c.translate(1.1, 2.2);
    c.fillStyle = 'rgba(56,42,33,.28)';
    c.fill(p, 'evenodd');
    c.restore();
  }
  c.fillStyle = base;
  c.fill(p, 'evenodd');
  c.save();
  c.clip(p, 'evenodd');
  pattern(c, kind, color, seed);
  c.restore();
  c.save();
  c.strokeStyle = 'rgba(92,75,51,.14)';
  c.lineWidth = .85;
  c.stroke(p);
  c.restore();
}

function makeSprite(key, width, height, paint) {
  let surface = sprites.get(key);
  if (surface) return surface;
  surface = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(width, height) : document.createElement('canvas');
  surface.width = width; surface.height = height;
  const ctx = surface.getContext('2d');
  paint(ctx);
  sprites.set(key, surface);
  return surface;
}
function stamp(c, image, x, y, w, h, angle = 0) {
  c.save();
  c.translate(x, y);
  if (angle) c.rotate(angle);
  c.drawImage(image, -w / 2, -h / 2, w, h);
  c.restore();
}
function square(key, paint, res = 288) {
  return makeSprite(key, res, res, c => {
    c.scale(res / 100, res / 100);
    paint(c);
  });
}

// Fibres follow the grain of the stock. A paler displaced edge along the
// bottom suggests the white core of cut paper without outlining the piece.
function fibres(c, seed, amount = 550) {
  let s = seed;
  const random = () => ((s = (Math.imul(s,1664525)+1013904223) >>> 0) / 4294967296);
  for (let i=0; i<amount; i++) {
    const x=random()*100, y=random()*100;
    c.strokeStyle = i%4 ? 'rgba(255,247,224,.28)' : 'rgba(29,57,51,.18)';
    c.lineWidth=.15+random()*.52;
    c.beginPath(); c.moveTo(x,y);
    c.lineTo(x+.45+random()*2.5, y-.6+1.25*random()); c.stroke();
  }
}

function scrap(c, outline, stock, seed, print) {
  const mask=path(outline);
  c.save();
  c.translate(.55,1.4); c.fillStyle='rgba(31,36,34,.23)'; c.fill(mask); c.restore();
  c.save();
  c.translate(-.28,.66); c.fillStyle='#e2cfa7'; c.fill(mask); c.restore();
  c.fillStyle=stock; c.fill(mask);
  c.save(); c.clip(mask);
  if (print) print(c);
  fibres(c,seed); speckles(c,seed+93, [0,0,100,100],440);
  c.restore();
}

function hangingLoop(c,x=50,top=2,bottom=22) {
  const d='M'+(x-3)+' '+bottom+'C'+(x-14)+' '+(top+3)+' '+(x-6)+' '+(top-1)+' '+x+' '+top+'C'+(x+8)+' '+(top+1)+' '+(x+10)+' '+(top+6)+' '+(x+3)+' '+bottom;
  line(c,d,'#a78348',2.05);
  line(c,d,'#f6de9c',.82);
}

const baubleShape='M44 24L54 23L61 26L70 29L79 36L86 46L88 58L86 70L80 80L72 87L63 91L53 93L42 92L31 88L23 82L17 75L13 65L12 54L15 44L20 37L28 30L37 26Z';
function cap(c) {
  scrap(c,'M40 20L47 19L59 20L61 27L56 29L52 27L48 29L45 27L40 29Z','#d1a65b',944,
    c=>line(c,'M43 21l1 5m4 -6v5m5 -5l1 5m3 -4l1 3','#f9e7ad',1.2));
}

function rainBauble(c) {
  hangingLoop(c);
  scrap(c,baubleShape,'#427f9b',711, c=>{
    shape(c,'M8 29Q39 40 50 58T93 75L94 89L63 99L35 90L14 67Z','#315b8c');
    shape(c,'M19 30Q48 37 63 60Q75 78 97 77L95 68Q82 71 68 52Q48 31 27 26Z','#8cc4bf');
    // Block-printed rain on one half of the ornament.
    for(let row=0;row<5;row++) for(let col=0;col<5;col++) {
      const x=14+col*13+(row%2)*5;
      const y=47+row*11;
      shape(c,'M'+x+' '+y+'l2 -5l.8 4l-1.15 2Z','#c5dbd1');
    }
    line(c,'M25 46q4 -8 10 -11','#c4ded8',1.5);
  });
  cap(c);
}

function iceBauble(c) {
  hangingLoop(c);
  scrap(c,baubleShape,'#f6edce',375,c=>{
    shape(c,'M47 22L53 23L39 60L38 77L31 88L22 83Z','#d4d8c9');
    shape(c,'M52 23L56 24L53 49L62 72L66 94L56 96L49 69L46 56Z','#fffae7');
    shape(c,'M59 25L82 35L96 83L82 87L73 64Z','#d8dbce');
    const cx=52,cy=59;
    for(let n=0;n<6;n++){
      c.save();c.translate(cx,cy);c.rotate(n*Math.PI/3+.04);
      line(c,'M0 1L.5 -20M0 -9L-5 -13M0 -9L5 -13M0 -14l-3 -3m3 3l3 -3','#8ba5a5',1.4);
      c.restore();
    }
    oval(c,52,59,2.2,2.2,'#8e9c8d');
  });
  cap(c);
}

const starShape='M48 14L51 11L57 29L63 41L78 42L94 43L83 54L72 62L75 75L78 91L62 83L50 77L35 86L22 93L25 75L28 62L13 51L5 43L21 41L37 40Z';
function foldedStar(c,silver) {
  hangingLoop(c,50,1,22);
  const stock=silver?'#cbdee5':'#f3cb6d', light=silver?'#edf0df':'#ffe7a4', shadow=silver?'#7d9eaf':'#cf9243', shade=silver?'#9ebdc6':'#dfa849';
  scrap(c,starShape,stock,silver?55:151,c=>{
    shape(c,'M50 11L52 54L36 41Z',light);
    shape(c,'M51 54L94 43L69 62Z',shade);
    shape(c,'M51 54L77 90L49 76Z',light);
    shape(c,'M51 54L23 92L29 62Z',shadow);
    shape(c,'M51 54L5 43L38 40Z',shade);
    if(silver) {
      line(c,'M53 23l1 17M75 47l9 -2M32 75l-3 7','#f7f5e4',1.1);
      for(const [x,y] of [[48,46],[50,40],[55,66],[62,73],[35,48],[74,50]]) oval(c,x,y,.9,1.4,'#648da5',.35);
    } else {
      line(c,'M48 26L42 44L21 45M62 47l15 -1M34 69l-3 12','#fff0a1',1.1);
      for(const [x,y] of [[48,46],[53,59],[41,61],[47,68],[50,31],[32,49]]) oval(c,x,y,.8,.8,'#ae7c48');
    }
    shape(c,'M51 49l4 5l-4 5l-4 -5Z',silver?'#f5eee1':'#fff0b8');
  });
}

function printedRibbon(c,sage) {
  hangingLoop(c,50,5,44);
  const stock=sage?'#9dba8c':'#d35a51', fold=sage?'#688a73':'#ad4745', core=sage?'#d1d9a3':'#ed8c84';
  const print=ctx=>{
    ctx.save();ctx.rotate(-.16);
    if(sage){
      for(let n=-20;n<120;n+=9.2){
        ctx.fillStyle='#e2dfad';ctx.fillRect(n,-10,2.6,135);
        ctx.fillStyle='#739b87';ctx.fillRect(n+3.8,-10,1,135);
      }
    } else {
      ctx.fillStyle='rgba(255,208,178,.48)';
      for(let j=-18;j<130;j+=11){ctx.fillRect(j,-12,4.4,150);ctx.fillRect(-20,j,148,4.4);}
    }
    ctx.restore();
  };
  scrap(c,'M47 49L55 47L45 68L31 88L18 91L22 80L12 79L27 66Z',stock,146,print);
  scrap(c,'M49 50L57 47L69 65L83 76L75 79L75 89L66 84L57 73Z',stock,119,print);
  scrap(c,'M10 26L21 22L32 25L48 38L53 47L47 53L33 60L17 65L11 60L8 47Z',stock,48,print);
  scrap(c,'M49 44L66 29L77 24L87 24L92 30L90 43L94 53L90 60L80 62L65 58L53 53Z',stock,74,print);
  shape(c,'M12 54Q26 45 45 47L45 51L20 60Z',fold);
  shape(c,'M59 47Q76 42 88 48L90 53L74 49L57 51Z',fold);
  line(c,'M15 32l5 -3l8 1M79 28l6 1',sage?'#e0e2b2':'#f9b8a5',1.3);
  scrap(c,'M43 41L50 38L56 40L61 48L58 56L49 58L44 54Z',core,823,
    cc=>line(cc,'M47 42l5 11m2 -12l3 9',fold,1.15));
}
const ornamentArt=[rainBauble,iceBauble,c=>foldedStar(c,false),c=>foldedStar(c,true),c=>printedRibbon(c,false),c=>printedRibbon(c,true)];
export function drawToken(c,x,y,size,id,rotation=0) {
  const index=Number.isInteger(id)&&id>=0&&id<ornamentArt.length ? id : 0;
  stamp(c,square('winter-ornament'+index,ornamentArt[index]),x,y,size,size,rotation);
}

function paintPaperFace(c) {
  // A tiny screen-printed portrait used when no photograph is supplied.
  paper(c,'M30 56Q35 45 52 45Q71 45 75 57L76 66L80 72L75 76L76 82L68 86L65 90L55 94L46 92L40 88L33 86L30 80L24 81L27 73L24 68Z',
    '#fcf4d9',null,null);
  shape(c,'M27 69Q24 55 37 49Q50 42 64 47Q77 51 76 65L80 75L72 72L75 83L68 81L66 86L36 85L29 80L25 80L29 73Z','#393938');
  for (const d of ['M32 61q5 -11 14 -12','M51 49q11 0 17 8','M68 58q4 7 2 13','M34 68q-7 6 -4 11']) {
    line(c,d,'#96918a',.8);
  }
  paper(c,'M33 66Q36 58 47 56Q58 58 65 53L70 62L70 69Q75 65 75 71Q74 77 69 76Q66 88 56 91Q49 94 41 87Q36 83 34 76Q29 76 28 70Q29 66 33 68Z',
    '#e1dbca',null,null,{lift:false});
  shape(c,'M36 62Q40 60 41 54L57 52L65 52Q63 60 53 61L55 57Q45 63 39 64Z','#3c3d3a');
  line(c,'M38 67q4 -2.8 8 -.3M55 66q4 -2.6 8 -.1','#46443f',1.45);
  oval(c,43.7,70,1.35,2.0,ink); oval(c,58.7,69.5,1.35,2.0,ink);
  line(c,'M50.5 70l-1 5q1.1 1.5 3.1 .3','#928e83',.9);
  line(c,'M45 80q6 6 13 -1','#56514b',1.5);
  for (let i=0;i<5;i++) {
    oval(c,39+i*1.4,74+(i%2)*1.2,.5,.55,'#8c847a');
    oval(c,58+i*1.3,74+(i%2),.5,.55,'#8c847a');
  }
}
function paintHat(c) {
  // Hat brim crosses the upper fringe of the portrait, like the paper reference.
  const hat = 'M30 56L39 38L47 22L52 12L56 23L63 35L76 54L62 56L45 58Z';
  paper(c,hat,'#ba5141','checks','#ebcda7',{seed:75});
  line(c,'M32 55l14 -29','#fff0d8',1);
  line(c,'M34 57l38 -3','#98533f',.65);
  line(c,'M52 22L58 10','#473d34',1.8);
  line(c,'M53 22L59 10','#e8ba75',.7);
  paper(c,'M38 11L45 7L55 5L60 3L66 4L75 7L83 13L78 13L73 16L67 13L61 15L55 12L50 14L45 11L38 13Z',
    '#72866d',null,null,{seed:335});
  shape(c,'M56 5L61 4L53 12L49 14L45 11Z','#e7d48d');
  shape(c,'M61 4L67 13L61 15L55 12Z','#d8b85f');
  shape(c,'M61 4L80 11L83 13L78 13L73 16Z','#b65b46');
  line(c,'M61 4l-6 8m6 -8l6 9m-6 -9l12 11','#5e6861',.55);
  oval(c,61.1,3.7,1.4,1.3,'#5a4b3d');
}
export function drawAvatar(c, x, y, size, face = null) {
  if (face && face.width && face.height) {
    c.save();
    c.translate(x - size/2, y - size/2);
    c.scale(size / 100, size / 100);
    const fit = Math.min(51 / face.width, 46 / face.height);
    const w = face.width * fit, h = face.height * fit;
    c.shadowColor = 'rgba(49,36,28,.35)';
    c.shadowBlur = size * .009;
    c.shadowOffsetY = size * .009;
    // Pin the top edge under the cone, even for shorter or wider crops.
    c.drawImage(face, 52 - w / 2, 53, w, h);
    c.restore();
  } else {
    stamp(c, square('paper-face', paintPaperFace, 400), x, y, size, size);
  }
  stamp(c, square('hat', paintHat, 400), x, y, size, size);
}

function flame(c, variant) {
  const lean=variant?2:-2;
  // Three separate strips of torn tissue: their offset, uninked edges and an
  // exposed light core read as hot even against a bright sky.
  c.save();c.translate(lean,0);
  scrap(c,'M28 7L35 13L38 19L40 18L47 34L44 13L48 19L49 12L53 2L54 14L57 19L58 33L63 25L62 40L73 21L72 34L75 32L69 52L81 42L80 55L83 53L78 70L74 80L66 87L58 93L48 92L38 86L32 78L27 67L23 50L28 53L20 29L31 39Z',
    '#f05c41',76,c=>shape(c,'M35 17L52 49L54 70L25 54Z','#dc4737'));
  scrap(c,'M42 36L52 52L57 31L59 48L64 41L60 63L74 47L70 59L72 57L69 74L63 83L56 88L47 85L40 78L37 70L31 48L43 60Z','#ffa050',45,
    c=>shape(c,'M48 45l1 10l-2 5l5 12l-9 -8l-2 -11Z','#f48944'));
  scrap(c,'M47 60L52 66L57 54L58 67L64 63L62 76L56 81L51 82L47 78L44 70Z','#fff0ab',613);
  shape(c,'M76 13l4 -9l-1 9l-3 6Z','#f5a250');shape(c,'M17 22l3 3l4 11l-5 -6Z','#f17a54');
  c.restore();
}
export function drawFire(c,x,y,size,angle=0,time=0) {
  const v=Math.abs(Math.floor(time*7))%2;
  stamp(c,square('paper-ember'+v,ctx=>flame(ctx,v)),x,y,size,size,angle);
}
export function drawEmblem(c,x,y,size) {
  drawToken(c,x,y,size,2,-.11);
}

const lettering = [
  ['G','1000 63px Georgia,serif','#f4cb66','#59435e',-.095],
  ['A','900 66px Helvetica,Arial,sans-serif','#dfadab',null,.067],
  ['M','bold 61px Georgia,serif','#faf0cd','#518775',-.063],
  ['E','900 64px Georgia,serif','#a5caca',null,.072],
  ['O','bold 66px Georgia,serif','#efafa8',null,-.08],
  ['V','bold italic 65px Georgia,serif','#5b4770','#eacf75',.088],
  ['E','900 64px Helvetica,Arial,sans-serif','#f18b55',null,-.063],
  ['R','bold 65px Georgia,serif','#faf2ce','#a66576',.075]
];
function letteringStrip(c) {
  const board = 'M2 13L66 8L117 9L178 4L228 8L284 5L337 9L394 4L419 10L416 38L419 65L416 90L354 88L304 93L252 90L193 94L137 90L69 94L7 89L5 65L8 38Z';
  const area = path(board);
  c.save(); c.translate(1,2); c.fillStyle = '#302f2980'; c.fill(area); c.restore();
  c.fillStyle = '#78604a'; c.fill(area);
  c.save(); c.clip(area); speckles(c,8353,[0,0,420,96],1900);
  for (let y=15;y<90;y+=12) for (let x=14;x<416;x+=10) {
    oval(c,x,y,1,1.2,'#422f29'); oval(c,x,y+.85,.85,.4,'#b29972');
  }
  c.restore();
  let x=12;
  for (let i = 0; i < lettering.length; i++) {
    const [glyph,font,fg,bg,tilt] = lettering[i];
    if (i === 4) x+=12;
    const w=[48,46,54,43,50,46,42,48][i];
    c.save(); c.translate(x+w/2,48+(i%3-1)*2); c.rotate(tilt);
    if (bg) {
      const block = 'M' + (-w/2) + ' -29L' + (w/2-1) + ' -31L' + (w/2+1) + ' 28L' + (-w/2+1) + ' 31Z';
      c.fillStyle=bg; c.fill(path(block));
      c.save(); c.clip(path(block)); speckles(c,980+i,[-w/2,-31,w,63],200); c.restore();
    }
    c.font=font; c.textAlign='center'; c.textBaseline='alphabetic';
    const metrics=c.measureText(glyph);
    const fit=Math.min(1,(w-3)/(metrics.actualBoundingBoxLeft+metrics.actualBoundingBoxRight || w));
    c.scale(fit,1);
    const baseline=(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2;
    c.fillStyle='rgba(43,31,31,.42)'; c.fillText(glyph,1.2,baseline+1.8);
    c.fillStyle=fg; c.fillText(glyph,0,baseline);
    if (i===4) flower(c,2,.5,4.2,'#f4bf64','#805947');
    if (i===1) oval(c,0,-5,2.8,2.6,'#fcdd8a');
    c.restore(); x+=w;
  }
}
export function drawGameOver(c, x, y, width) {
  const image = makeSprite('lettering-strip',1260,294,ctx => { ctx.scale(3,3); letteringStrip(ctx); });
  stamp(c,image,x,y,width,width * 98 / 420);
}
