import { drawAvatar, drawToken } from './paper-art.js';
import { unlock } from './rain-sound.js';

const FRAME = 420;
const HEAD = { left: 69, top: 34, width: 284, height: 350 };
const W = 570, H = 505;
const avatar = { x: 280, y: 244, size: 482 };
const faceScale = avatar.size * .46 / HEAD.height;
const faceLeft = avatar.x + avatar.size * .02 - HEAD.width * faceScale / 2;
const faceTop = avatar.y + avatar.size * .03;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
let activePortrait = null;

function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function headPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(209, 34);
  ctx.bezierCurveTo(144, 33, 104, 61, 91, 119);
  ctx.bezierCurveTo(82, 149, 86, 181, 83, 198);
  ctx.bezierCurveTo(63, 184, 68, 226, 77, 247);
  ctx.lineTo(91, 257);
  ctx.bezierCurveTo(98, 294, 123, 332, 157, 360);
  ctx.lineTo(177, 372);
  ctx.bezierCurveTo(195, 383, 214, 389, 237, 378);
  ctx.bezierCurveTo(275, 359, 309, 322, 327, 275);
  ctx.lineTo(332, 254);
  ctx.bezierCurveTo(347, 247, 359, 204, 349, 196);
  ctx.lineTo(338, 201);
  ctx.bezierCurveTo(341, 165, 338, 122, 324, 94);
  ctx.bezierCurveTo(305, 52, 258, 34, 209, 34);
  ctx.closePath();
}

const drawings = {
  gallery:'<rect x="3" y="4" width="26" height="24" rx="2"/><circle cx="11" cy="12" r="2"/><path d="m5 24 8-8 4 4 5-6 5 6"/>',
  camera:'<path d="M3 10h5l3-5h10l3 5h5v16H3z"/><circle cx="16" cy="17.5" r="5"/>',
  play:'<path d="m11 5 16 11-16 11z" fill="currentColor" stroke-linejoin="round"/>',
  accept:'<path d="m5 17 7 7L27 7"/>',
  shutter:'<circle cx="16" cy="16" r="10" fill="currentColor" stroke="none"/>',
  retry:'<path d="M7 11a10 10 0 1 1-1 10M3 5v8h8"/>',
  zoom:'<circle cx="13" cy="13" r="7"/><path d="m18 18 9 9m-17-14h6m-3-3v6"/>'
};
function icon(name) {
  return '<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'+drawings[name]+'</svg>';
}
function installStyle() {
  if (document.getElementById('sw-booth-style')) return;
  const style=document.createElement('style');
  style.id='sw-booth-style';
  style.textContent = `
    dialog.sw-booth { all:revert; position:fixed; inset:0; box-sizing:border-box; width:100%; height:100%; max-width:none; max-height:none; margin:0; border:0; padding:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left)); background:transparent; color:#263830; color-scheme:light; font:600 15px/1.45 system-ui,-apple-system,"Apple SD Gothic Neo",sans-serif; }
    .sw-booth[open]{display:grid;place-items:center;overflow:auto}
    .sw-booth::backdrop{background:transparent}
    .sw-booth *, .sw-booth *:before, .sw-booth *:after{box-sizing:border-box}
    .sw-booth [hidden]{display:none!important}
    .sw-booth .sb-camera{width:min(615px,92vw,calc((100dvh - 132px)*1.10)); min-width:min(238px,90vw); margin:auto;}
    .sw-booth .sb-body{position:relative;background:#f9eac4 url('./assets/paper-grain.png');border:2px solid #3a4437;border-radius:19px 21px 16px 21px;padding:0 clamp(9px,1.8vw,18px) clamp(9px,1.8vw,16px);box-shadow:3px 5px 0 #617564,6px 9px 0 #29473633;isolation:isolate}
    .sw-booth .sb-chrome{height:clamp(28px,4.5vh,38px);display:grid;place-items:center;position:relative}
    .sw-booth .sb-lens{display:block;width:13px;height:13px;background:#293f3a;border:3px solid #728c7d;border-radius:50%;box-shadow:0 0 0 1px #354f44}
    .sw-booth .sb-lens:after{content:"";position:absolute;width:4px;height:4px;border-radius:50%;background:#9dba96;margin:-2px 0 0 -1px}
    .sw-booth .sb-chrome:before{content:"";position:absolute;left:12px;top:42%;width:8px;height:8px; background:#b48b72;border-radius:50%;box-shadow:0 0 0 1px #5b6553}
    .sw-booth[data-phase="live"] .sb-chrome:before{background:#e6623c;box-shadow:0 0 0 1px #5b6553,0 0 6px #eead73}
    .sw-booth .sb-frame{position:relative;border:2px solid #444c3f;border-radius:9px 10px 8px 10px;overflow:hidden;background:#c6dbcc;box-shadow:0 1px 1px #fff7e1}
    .sw-booth .sb-stage{display:block;width:100%;height:auto;aspect-ratio:570 / 505;touch-action:none;outline:0}
    .sw-booth .sb-status{position:absolute;bottom:.5rem;left:5%;right:5%;text-align:center;pointer-events:none;margin:0;font-size:clamp(.78rem,1vw,.94rem);line-height:1.35;color:#233f35;text-wrap:balance}
    .sw-booth .sb-status:empty{display:none}
    .sw-booth .sb-status span{display:inline-block;background:#fff5daef;padding:.26em .68em;border-radius:4px;box-shadow:0 1px 3px #43654820}
    .sw-booth .sb-actions{display:flex;align-items:center;justify-content:center;gap:clamp(12px,2.3vw,23px);margin-top:clamp(14px,2.6vh,24px)}
    .sw-booth .sb-actions button,.sw-booth .sb-native{display:grid;place-items:center;flex:none;appearance:none;cursor:pointer;touch-action:manipulation;padding:0;line-height:1;width:clamp(46px,6.7vh,58px);height:clamp(46px,6.7vh,58px);border-radius:50%;border:2px solid #354337;background:#fff5d9 url('./assets/paper-grain.png');color:#294138;box-shadow:1px 3px 0 #415343;transition:transform .15s}
    .sw-booth .sb-actions button:hover,.sw-booth .sb-native:hover{transform:translateY(-2px)}
    .sw-booth .sb-actions button:active,.sw-booth .sb-native:active{transform:translateY(2px)}
    .sw-booth button:focus-visible,.sw-booth input:focus-visible,.sw-booth .sb-stage:focus-visible{outline:3px solid #3f58a2;outline-offset:3px}
    .sw-booth button svg,.sw-booth label svg{display:block;width:48%;height:48%}
    .sw-booth button.sb-shutter{width:clamp(60px,8.5vh,75px);height:clamp(60px,8.5vh,75px);background:#d34d36;color:#fff2d4;border:4px solid #fff4d9;box-shadow:0 0 0 2px #354337,1px 4px 0 2px #354337}
    .sw-booth button.sb-shutter:disabled{cursor:wait;background:#baa091;color:#e7dbc6}
    .sw-booth button.sb-guest{background-color:#e5ce71}
    .sw-booth .sb-native{position:absolute;width:44px;height:44px;top:8px;right:8px}
    .sw-booth .sb-zoom{margin:9px auto 0;max-width:200px;display:flex;align-items:center;justify-content:center;gap:8px;color:#294138}
    .sw-booth .sb-zoom svg{height:20px;width:20px}.sw-booth .sb-zoom input{accent-color:#3d7661;width:130px}
    @media(max-height:480px) and (orientation:landscape){.sw-booth .sb-camera{width:min(90vw,calc((100dvh - 94px)*1.1))}.sw-booth .sb-actions{gap:16px;margin-top:9px}.sw-booth button.sb-shutter{width:48px;height:48px}.sw-booth .sb-actions button:not(.sb-shutter){width:42px;height:42px}.sw-booth .sb-chrome{height:18px}.sw-booth .sb-body{padding:0 8px 7px}.sw-booth .sb-status{font-size:.72rem}}
    @media(prefers-reduced-motion:reduce){.sw-booth button{transition:none!important}}
  `;
  document.head.append(style);
}

// A small paper portrait mount, painted once before the live frames begin.
function drawBackdrop() {
  const surface=canvasOf(W,H), c=surface.getContext('2d');
  c.fillStyle='#29483c';c.fillRect(0,0,W,H);
  let seed=126;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  c.save();
  for(const [x,y,angle] of [[-32,196,-.86],[536,475,-.53],[564,102,2.28]]){
    c.save();c.translate(x,y);c.rotate(angle);
    c.shadowColor='#142a2390';c.shadowBlur=2.5;c.shadowOffsetY=2;
    for(let k=0;k<7;k++){
      c.fillStyle=['#516449','#637552','#3e5a45'][k%3];
      c.beginPath();c.moveTo(k*17,0);c.lineTo(k*17-27,10);
      c.lineTo(k*17+13,7);c.lineTo(k*17-7,25);
      c.lineTo(k*17+42,1);c.lineTo(k*17+4,-11);c.closePath();c.fill();
    }
    c.restore();
  }
  for(let i=0;i<16000;i++){
    c.fillStyle=i%3?'rgba(225,219,180,.10)':'rgba(13,31,18,.24)';
    c.fillRect(rand()*W,rand()*H,.6+rand()*2.1,.5+rand()*1.4);
  }
  c.restore();
  drawToken(c,83,140,55,2,-.12); drawToken(c,466,318,54,1,.16);
  return surface;
}

function portraitDialog({host, onReady}) {
  installStyle();
  return new Promise(resolve=>{
    const dialog=document.createElement(host ? 'div' : 'dialog');
    dialog.className=host ? 'sw-booth embedded' : 'sw-booth';
    dialog.setAttribute('aria-label','소리 사이로 얼굴 촬영');
    dialog.innerHTML=`
      <div class="sb-camera"><div class="sb-body"><div class="sb-chrome" aria-hidden="true"><i class="sb-lens"></i></div>
        <div class="sb-frame"><canvas class="sb-stage" aria-label="얼굴 촬영 미리보기" tabindex="0"></canvas>
        <button class="sb-native" type="button" hidden aria-label="휴대폰 카메라로 촬영" title="휴대폰 카메라로 촬영">${icon('camera')}</button>
        <p class="sb-status" role="status"></p></div></div>
        <label class="sb-zoom" hidden>${icon('zoom')}<input aria-label="얼굴 크기" type="range" min=".5" max="5" step=".01" value="1"></label>
        <div class="sb-actions">
          <button class="sb-file" type="button" aria-label="사진 불러오기" title="사진 불러오기">${icon('gallery')}</button>
          <button class="sb-shutter" type="button" disabled aria-label="사진 찍고 비행" title="사진 찍고 비행">${icon('shutter')}</button>
          <button class="sb-guest" type="button" aria-label="종이 얼굴로 비행" title="종이 얼굴로 비행">${icon('play')}</button>
        </div>
        <input class="sb-gallery-input" type="file" accept="image/*" hidden>
        <input class="sb-camera-input" type="file" accept="image/*" capture="user" hidden>
      </div>`;
    const get=s=>dialog.querySelector(s);
    const stage=get('.sb-stage'), status=get('.sb-status'), shutter=get('.sb-shutter'), nativeButton=get('.sb-native');
    const zoomBox=get('.sb-zoom'), slider=get('input[type=range]'), cameraFile=get('.sb-camera-input'), galleryFile=get('.sb-gallery-input');
    const backdrop=drawBackdrop();
    stage.width=W;stage.height=H;
    const ctx=stage.getContext('2d');
    const cut=canvasOf(HEAD.width,HEAD.height);
    const cutCtx=cut.getContext('2d',{willReadFrequently:true});
    const video=document.createElement('video');
    video.muted=true;video.playsInline=true;video.autoplay=true;
    const mobile=navigator.maxTouchPoints>0 && (matchMedia('(pointer:coarse)').matches || /Android|iP(?:hone|ad|od)/i.test(navigator.userAgent));
    let stream=null,image=null,mode='waiting',generation=0,closed=false,frame=0,lastFrame=0,pointer=null;
    let zoom=1,dx=0,dy=0,userEdited=false,reopenOnCancel=false;
    let captureWhenReady=false;
    function message(value='') {
      status.replaceChildren();
      if(value){const span=document.createElement('span');span.textContent=value;status.append(span);}
    }
    function controls(state) {
      mode=state;dialog.dataset.phase=state;
      zoomBox.hidden=state!=='edit';
      nativeButton.hidden=!mobile || state==='edit';
      shutter.disabled=state==='waiting';
      const label=state==='error'?(mobile?'휴대폰 카메라로 촬영':'카메라 다시 열기'):state==='edit'?('이 얼굴로 비행'):('컬러 얼굴 찍고 비행');
      shutter.setAttribute('aria-label',label);shutter.title=label;
      shutter.innerHTML=icon(state==='edit'?'accept':state==='error'?(mobile?'camera':'retry'):'shutter');
      if(mobile && state==='error') {
        nativeButton.setAttribute('aria-label','웹캠 다시 열기');nativeButton.title='웹캠 다시 열기';nativeButton.innerHTML=icon('retry');
      }else{
        nativeButton.setAttribute('aria-label','휴대폰 카메라로 촬영');nativeButton.title='휴대폰 카메라로 촬영';nativeButton.innerHTML=icon('camera');
      }
    }
    function stopCamera(){
      const previous=stream;stream=null;
      if(previous) for(const track of previous.getTracks())track.stop();
      cancelAnimationFrame(frame);video.pause();video.srcObject=null;
    }
    function finish(value){
      if(closed)return;
      closed=true;generation++;stopCamera();window.removeEventListener('pagehide',leave);
      if(dialog.open) dialog.close();
      dialog.remove(); resolve(value);
    }
    function leave(){finish(null);}
    function sourceSize(source){return [source.videoWidth||source.width,source.videoHeight||source.height];}
    function picture(c,source,mirror){
      const [w,h]=sourceSize(source);
      if(!w||!h)return;
      const scale=Math.max(FRAME/w,FRAME/h)*zoom;
      c.save();c.translate(FRAME/2+dx,FRAME/2+dy);if(mirror)c.scale(-1,1);
      c.drawImage(source,-w*scale/2,-h*scale/2,w*scale,h*scale);c.restore();
    }
    function cutFace(source,mirror=false,forFlight=false){
      cutCtx.clearRect(0,0,cut.width,cut.height);
      cutCtx.save();cutCtx.translate(-HEAD.left,-HEAD.top);headPath(cutCtx);cutCtx.clip();
      picture(cutCtx,source,mirror);cutCtx.restore();
      if(!forFlight)return cut;
      const px=cutCtx.getImageData(0,0,cut.width,cut.height);let count=0;
      for(let alpha=3;alpha<px.data.length;alpha+=4) if(px.data[alpha]) count++;
      if(count<cut.width*cut.height*.30)return null;
      const out=canvasOf(cut.width,cut.height);out.getContext('2d').putImageData(px,0,0);return out;
    }
    function render() {
      ctx.drawImage(backdrop,0,0);
      const src=mode==='live'?video:mode==='edit'?image:null;
      if(!src){drawAvatar(ctx,avatar.x,avatar.y,avatar.size,null);return;}
      const mirror=mode==='live';
      ctx.save();ctx.translate(faceLeft,faceTop);ctx.scale(faceScale,faceScale);ctx.translate(-HEAD.left,-HEAD.top);
      ctx.save();ctx.translate(209,208);ctx.scale(1.33,1.20);ctx.translate(-209,-208);headPath(ctx);ctx.restore();
      ctx.clip();ctx.globalAlpha=.28;picture(ctx,src,mirror);ctx.restore();
      drawAvatar(ctx,avatar.x,avatar.y,avatar.size,cutFace(src,mirror));
      ctx.save();ctx.translate(faceLeft,faceTop);ctx.scale(faceScale,faceScale);ctx.translate(-HEAD.left,-HEAD.top);
      headPath(ctx);ctx.strokeStyle='#f8efd6';ctx.lineWidth=3;ctx.setLineDash([6,6]);ctx.stroke();ctx.restore();
    }
    function tick(at){
      if(closed||mode!=='live')return;
      if(captureWhenReady && video.videoWidth && video.videoHeight){
        captureWhenReady=false;launch(video,true);if(closed)return;
      }
      if(at-lastFrame>=1000/24){render();lastFrame=at;}
      frame=requestAnimationFrame(tick);
    }
    function newSource(){
      stopCamera();image=null;pointer=null;userEdited=false;dx=dy=0;zoom=1;slider.value='1';
      controls('waiting');render();return ++generation;
    }
    function fail(text){
      stopCamera();
      if(captureWhenReady){finish(null);return;}
      controls('error');message(text);render();
    }
    async function camera(){
      const ticket=newSource();message('카메라 사용을 허용해 주세요.');
      try {
        const incoming=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:960},height:{ideal:960}}});
        if(ticket!==generation||closed){for(const track of incoming.getTracks())track.stop();return;}
        stream=incoming;const track=stream.getVideoTracks()[0];
        if(!track||track.readyState==='ended')throw new Error('Camera stopped');
        track.addEventListener('ended',()=>{if(!closed&&stream===incoming)fail('카메라가 꺼졌어요. 다시 열 수 있어요.');},{once:true});
        video.srcObject=incoming; await video.play();
        if(ticket!==generation||closed||stream!==incoming)return;
        controls('live');message();render();frame=requestAnimationFrame(tick);
      }catch{
        if(!closed&&ticket===generation)fail(mobile?'카메라를 열 수 없어요. 셔터로 기기 카메라를 열어 보세요.':'카메라를 열 수 없어요. 사진을 고르거나 종이 얼굴로 날아 보세요.');
      }
    }
    async function align(source,ticket) {
      if(typeof window.FaceDetector!=='function')return;
      let timer;
      try{
        const detector=new window.FaceDetector({fastMode:true,maxDetectedFaces:3});
        const boxes=await Promise.race([detector.detect(source),new Promise(done=>{timer=setTimeout(()=>done([]),450);})]);
        if(!boxes.length||closed||ticket!==generation||userEdited)return;
        const box=boxes.map(f=>f.boundingBox).sort((a,b)=>b.width*b.height-a.width*a.height)[0];
        const base=Math.max(FRAME/source.width,FRAME/source.height);
        zoom=clamp(Math.min(240/box.width,290/box.height)/base,.5,5);
        dx=((source.width-box.width)/2-box.x)*base*zoom;
        dy=((source.height-box.height)/2-box.y)*base*zoom+15;
        slider.value=String(zoom);render();
      }catch{ /* Unsupported sources can still be positioned in the crop frame. */ }
      finally{clearTimeout(timer);}
    }
    function launch(src,mirror){
      const out=cutFace(src,mirror,true);
      if(out)finish(out);
      else {if(src===image)controls('edit');message('얼굴을 점선 안에 맞춰 주세요.');stage.focus();}
    }
    async function loadFile(file,native){
      if(!file)return;
      const ticket=newSource();message('사진을 여는 중이에요.');
      const url=URL.createObjectURL(file);
      try{
        const img=new Image();img.src=url;await img.decode();
        if(closed||ticket!==generation)return;
        const scale=Math.min(1,1500/Math.max(img.naturalWidth,img.naturalHeight));
        image=canvasOf(Math.max(1,Math.round(img.naturalWidth*scale)),Math.max(1,Math.round(img.naturalHeight*scale)));
        image.getContext('2d').drawImage(img,0,0,image.width,image.height);
        if(native){
          await align(image,ticket);
          if(!closed&&ticket===generation)launch(image,false);
        }else{
          controls('edit');message('얼굴을 끌어 점선에 맞춰 주세요.');render();
          await align(image,ticket);
          if(captureWhenReady && !closed && ticket===generation){captureWhenReady=false;launch(image,false);}
        }
      }catch{if(!closed&&ticket===generation)fail('이 사진을 읽을 수 없어요. 다른 사진을 골라 주세요.');}
      finally{URL.revokeObjectURL(url);}
    }
    function openDeviceCamera(){
      reopenOnCancel=mode==='live';
      newSource();
      controls('error');
      message('셔터로 기기 카메라를 열 수 있어요.');
      cameraFile.click();
    }
    cameraFile.oncancel=()=>{if(reopenOnCancel&&!closed)camera();};
    shutter.onclick=()=>{
      unlock();
      if(mode==='live'){
        if(video.videoWidth&&video.videoHeight)launch(video,true);
        else message('카메라 화면이 뜨면 셔터를 눌러 주세요.');
      }else if(mode==='edit')launch(image,false);
      else if(mode==='error'){if(mobile)openDeviceCamera();else camera();}
    };
    nativeButton.onclick=()=>{unlock();if(mode==='error')camera();else openDeviceCamera();};
    get('.sb-file').onclick=()=>{unlock();galleryFile.click();};
    get('.sb-guest').onclick=()=>{unlock();finish(null);};
    [galleryFile,cameraFile].forEach(input=>{
      input.onchange=()=>{const file=input.files[0];input.value='';loadFile(file,input===cameraFile);};
    });
    slider.oninput=()=>{
      userEdited=true;const next=Number(slider.value);
      dx*=next/zoom;dy*=next/zoom;zoom=next;render();
    };
    stage.onpointerdown=e=>{
      if(mode!=='edit'||pointer)return;
      pointer={id:e.pointerId,x:e.clientX,y:e.clientY};userEdited=true;stage.setPointerCapture(e.pointerId);
    };
    stage.onpointermove=e=>{
      if(!pointer||pointer.id!==e.pointerId)return;
      const scale=W/stage.getBoundingClientRect().width/faceScale;
      dx+=(e.clientX-pointer.x)*scale;dy+=(e.clientY-pointer.y)*scale;
      pointer.x=e.clientX;pointer.y=e.clientY;render();
    };
    stage.onlostpointercapture=stage.onpointerup=stage.onpointercancel=()=>{pointer=null;};
    stage.onkeydown=e=>{
      const movement={ArrowLeft:[-3,0],ArrowRight:[3,0],ArrowUp:[0,-3],ArrowDown:[0,3]}[e.key];
      if(mode!=='edit'||!movement)return;
      e.preventDefault();e.stopPropagation();userEdited=true;dx+=movement[0];dy+=movement[1];render();
    };
    dialog.addEventListener('cancel',e=>{e.preventDefault();unlock();finish(null);});
    dialog.addEventListener('close',()=>finish(null));
    window.addEventListener('pagehide',leave);
    (host || document.body).append(dialog);
    if(!host) dialog.showModal();
    else {
      get('.sb-guest').title='종이 얼굴로 비행';get('.sb-guest').setAttribute('aria-label','종이 얼굴로 비행');
    }
    onReady?.({
      take() {
        unlock();
        if(mode==='live' && video.videoWidth && video.videoHeight) launch(video,true);
        else if(mode==='edit') launch(image,false);
        else if(mode==='live' || mode==='waiting') captureWhenReady=true;
        else finish(null);
      },
      dismiss() {finish(null);}
    });
    camera();
  });
}

export function takePortrait(options={}){
  if(!activePortrait)activePortrait=portraitDialog(options).finally(()=>{activePortrait=null;});
  return activePortrait;
}
