import { createFlight } from './flight.js';
import { WIRE_GOAL } from './wire-mission.js';
import { FLIGHT_TIME, MAX_HEARTS, PHASES } from './levels.js';
import { takePortrait } from './portrait.js';
import { drawToken, drawFire } from './paper-art.js';
import { makeTree } from './score-sheet.js';
import { arrangeTree } from './tree-performance.js';
import { drawVictory, makeVictoryCard } from './victory.js';
import { sounds } from './sounds.js';
import { unlock, stopSounds, playTreeNote, playTreeChord, playWireLight, setVolume } from './rain-sound.js';

const get = id => document.getElementById(id);
const air = get('air');
const held = new Set();
const arrows = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
const volumeInputs = [];
const victoryCanvas = get('victory-art');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const CEREMONY_SECONDS = 10;
let ceremony = null;
let scene = 'cover', face = null, record = null, tree = null;
let activePointer = null, ending = 0, boothTicket = 0, booth = null;
let replay = null, glowTimer = 0, volume = .55, lastHearts = -1, lastSecond = -1, lastPhase = 0;
const flight = createFlight(air,{onStats:paintHud,onEnd:endFlight});

const destinationNames = ['왼쪽 집', '오른쪽 집', '가운데 집'];
const wireMessages = {
  waiting: '',
  seeking: '금빛 플러그로 다가가세요',
  ready: '지금 걸 수 있어요',
};
let lastWireState = '', lastLit = -1, lastBonus = -1;
let audioRequest = 0;
let sampleRequest = 0;
get('cover-sound').addEventListener('click', async () => {
  const request = ++sampleRequest;
  if (await unlock() && scene === 'cover' && request === sampleRequest && !document.hidden) {
    stopSounds();
    playWireLight();
  }
});

function animateType(element) {
  const glyphs = Array.from(element.textContent,(char,index) => {
    const span = document.createElement('span');
    span.className = char === ' ' ? 'glyph space' : 'glyph'; span.style.setProperty('--lag',(-index*.37)+'s');
    span.textContent = char; span.setAttribute('aria-hidden','true'); return span;
  });
  element.replaceChildren(...glyphs);
}
document.querySelectorAll('[data-type] > *, #victory-title').forEach(animateType);

function show(next) {
  clearTimeout(ending);
  if (ceremony) { cancelAnimationFrame(ceremony.frame); ceremony = null; }
  if (scene === 'cover' && next !== 'cover') { sampleRequest++; stopSounds(); }
  scene = next; document.body.dataset.scene = next;
  for (const id of ['cover','prep','rest','end','victory','result']) get(id).hidden = id !== next;
  air.hidden = !['flight','rest','landing'].includes(next);
  get('hud').hidden = next !== 'flight' && next !== 'landing';
  get('pause').hidden = next !== 'flight';
  get('wire-tool').hidden = next !== 'flight';
}
function setupVolume() {
  try {
    const stored = localStorage.getItem('winter-flight.volume');
    if (stored !== null && Number.isFinite(Number(stored))) volume = Math.max(0,Math.min(1,Number(stored)));
  } catch { /* No persistent settings in this browser. */ }
  setVolume(volume);
  for (const target of document.querySelectorAll('.volume-wrap')) {
    const label = document.createElement('label'), input = document.createElement('input');
    input.type = 'range'; input.min = '0'; input.max = '100'; input.value = String(Math.round(volume*100));
    label.append('소리 크기',input); target.append(label); volumeInputs.push(input);
    input.addEventListener('input',() => {
      volume = Number(input.value)/100; setVolume(volume);
      for (const other of volumeInputs) other.value = input.value;
      try { localStorage.setItem('winter-flight.volume',String(volume)); } catch {}
    });
  }
}
async function prepare() {
  const ticket = ++boothTicket;
  unlock(); flight.prepareMusic(); show('prep');
  try {
    const photo = await takePortrait({host:get('booth-host'),onReady:controller => {booth=controller;}});
    if (ticket !== boothTicket || scene !== 'prep') return;
    face = photo;
  } catch {
    if (ticket !== boothTicket || scene !== 'prep') return;
    face = null;
  }
  booth = null; start();
}
function resetInput() {
  held.clear();
  flight.release();
  if (activePointer !== null && air.hasPointerCapture(activePointer)) air.releasePointerCapture(activePointer);
  activePointer = null;
}
function stopPlayback() {
  if (replay) cancelAnimationFrame(replay.frame);
  clearTimeout(glowTimer); replay = null; audioRequest++; stopSounds();
  tree?.drawHighlights([]);
  const b = get('listen'); b.setAttribute('aria-pressed','false');
  b.querySelector('span').textContent = '트리 연주';
}
function start() {
  stopPlayback(); resetInput(); record = null; tree = null; unlock();
  get('print').querySelector('canvas')?.remove(); get('notes').replaceChildren();
  get('save').removeAttribute('href'); get('victory-save').removeAttribute('href');
  lastHearts = lastSecond = lastLit = lastBonus = -1; lastWireState = ''; lastPhase=0;
  show('flight'); flight.start(face); air.focus({preventScroll:true});
  if (document.hidden) pause();
}
function paintHud({hearts,elapsed,phase,lit,bonus,targetHouse,wireState}) {
  if (lit !== lastLit || bonus !== lastBonus) {
    lastLit = lit; lastBonus = bonus;
    get('lit-count').textContent = lit < WIRE_GOAL
      ? '점등 ' + lit + '/' + WIRE_GOAL : '세 집 점등 · 전구 줄 +' + bonus;
  }
  const promptKey = [wireState, targetHouse, lit].join('/');
  if (promptKey !== lastWireState) {
    lastWireState = promptKey;
    let prompt = wireMessages[wireState] || '';
    if (lit === WIRE_GOAL && wireState === 'waiting') prompt = '다음 전구 줄을 준비해요';
    if (lit === WIRE_GOAL && wireState === 'seeking') prompt = '빛나는 플러그에서 전구 줄 걸기';
    if (wireState === 'carrying') prompt = destinationNames[targetHouse] + ' 콘센트로 날아가세요';
    get('wire-prompt').textContent = prompt;
    get('wire-hook').setAttribute('aria-disabled', String(wireState !== 'ready'));
    get('wire-hook').hidden = wireState === 'carrying';
  }
  if (phase !== lastPhase) {
    lastPhase = phase; const weather = get('weather');
    weather.textContent = PHASES[phase-1].name;
  }
  const sinceChange = elapsed-PHASES[phase-1].start;
  get('weather').style.opacity=String(Math.max(0,Math.min(1,(2.7-sinceChange)*1.8)));
  if (hearts !== lastHearts) {
    for (const [i,el] of Array.from(get('hearts').children).entries()) el.classList.toggle('used',i>=hearts);
    get('hearts').setAttribute('aria-label','하트 '+hearts+'개'); lastHearts=hearts;
  }
  const remaining = Math.max(0,Math.ceil(FLIGHT_TIME-elapsed));
  get('travel').style.transform='scaleX('+Math.min(1,elapsed/FLIGHT_TIME)+')';
  if (remaining === lastSecond) return;
  lastSecond=remaining; get('seconds').textContent=remaining+'초';
  get('time-bar').setAttribute('aria-valuenow',String(FLIGHT_TIME-remaining));
  get('seconds').parentElement.classList.toggle('final',remaining<=10);
}
function pause() {
  if (scene !== 'flight') return;
  resetInput(); flight.pause(); show('rest'); get('resume').focus({preventScroll:true});
}
function resume() {
  if (scene !== 'rest') return;
  resetInput(); show('flight'); flight.resume(); air.focus({preventScroll:true});
}
function endFlight(data) {
  resetInput(); record=data; show('landing');
  const landingDelay = {time: 150, unlit: 360, fire: 1550};
  ending=setTimeout(banner,landingDelay[data.reason] ?? 360);
}
function paintCeremony(seconds) {
  const box = victoryCanvas.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const ratio = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(2400000/(box.width*box.height)));
  const width = Math.max(1,Math.round(box.width*ratio)), height = Math.max(1,Math.round(box.height*ratio));
  if (victoryCanvas.width !== width || victoryCanvas.height !== height) {
    victoryCanvas.width = width; victoryCanvas.height = height;
  }
  drawVictory(victoryCanvas,face,motionPreference.matches ? 2.2 : seconds);
}
function animateCeremony(now) {
  if (!ceremony || document.hidden) return;
  if (ceremony.clock !== null) ceremony.time += (now-ceremony.clock)/1000;
  ceremony.clock=now;
  if (ceremony.autoAdvance && ceremony.time>=CEREMONY_SECONDS) { showTree(); return; }
  if (!motionPreference.matches && now-ceremony.painted>=1000/30) {
    paintCeremony(ceremony.time); ceremony.painted=now;
  }
  if (ceremony.autoAdvance || !motionPreference.matches) ceremony.frame=requestAnimationFrame(animateCeremony);
}
function wakeCeremony() {
  if (!ceremony) return;
  cancelAnimationFrame(ceremony.frame); ceremony.clock=null;
  if (!document.hidden) {
    paintCeremony(ceremony.time);
    ceremony.frame=requestAnimationFrame(animateCeremony);
  }
}
function showVictory(autoAdvance) {
  if (record?.reason!=='time') return;
  stopPlayback(); show('victory');
  ceremony={time:0,clock:null,frame:0,painted:-Infinity,autoAdvance};
  wakeCeremony();
  if (!get('victory-save').hasAttribute('href')) {
    get('victory-save').href=makeVictoryCard(face).toDataURL('image/png');
  }
  get('victory-title').focus({preventScroll:true});
}
new ResizeObserver(()=>{ if(ceremony && !document.hidden)paintCeremony(ceremony.time); }).observe(victoryCanvas);
motionPreference.addEventListener('change',wakeCeremony);

function banner() {
  if (record.reason==='time') { showVictory(true); return; }
  const title = get('end-title');
  title.textContent=record.reason==='unlit' ? 'TIME UP' : 'GAME OVER'; title.setAttribute('aria-label',title.textContent); animateType(title);
  show('end'); ending=setTimeout(showTree,1350);
}
function showTree() {
  const cleared=record.reason==='time';
  get('result').classList.toggle('cleared',cleared);
  get('victory-again').hidden=!cleared;
  show('result');
  if (tree) { focusTree(); return; }
  tree=makeTree(record,face);
  const sheet=tree.canvas, notes=get('notes');
  get('print').prepend(sheet); get('save').href=tree.exportCanvas().toDataURL('image/png');
  const noteOrder = tree.scoreRows.flatMap(row => row.noteIndices);
  notes.replaceChildren(...noteOrder.map((index, order) => {
    const {x,y,radius} = tree.ornaments[index];
    const note=record.notes[index], b=document.createElement('button');
    b.type='button'; b.className='note'; b.style.left=(100*x/sheet.width)+'%'; b.style.top=(100*y/sheet.height)+'%';
    b.style.width=(radius*200/sheet.width)+'%'; b.style.height=(radius*200/sheet.height)+'%';
    b.setAttribute('aria-label',(order+1)+'번째 장식, '+sounds[note.id].name+' 듣기');
    b.dataset.index=String(index); return b;
  }));
  const wires = record.lights ?? [];
  const lit = wires.filter(wire => !wire.bonus).length;
  const bonus = wires.length - lit;
  const parts = ['점등 ' + lit + '/' + WIRE_GOAL];
  if (bonus) parts.push('전구 줄 +' + bonus);
  parts.push('장식 ' + record.notes.length + '개', Math.round(record.elapsed) + '초 비행');
  const message = record.reason === 'unlit' ? '60초 안에 세 집의 전선을 모두 이어 보세요.'
    : cleared ? '세 집에 불을 켰어요.' : '불티에 부딪혀 비행이 끝났어요.';
  const resultHint = tree.scoreRows.length ? message : '다음 비행에서 장식을 줍거나 전선을 이으면 트리가 연주돼요.';
  get('score-detail').textContent = parts.join(' · ') + '\n' + resultHint;
  paintTree([], 0, 0, 0);
  get('listen').disabled = !tree.scoreRows.length;
  focusTree();
  if (!document.hidden && tree.scoreRows.length) playTree();
}
function focusTree() {
  (get('listen').disabled ? get('again') : get('listen')).focus({preventScroll:true});
}
function paintTree(indices, rows, warmth, wires) {
  tree.drawPerformance(indices, rows, warmth, wires);
  get('result').style.setProperty('--tree-light', String(warmth));
}
async function audition(index) {
  stopPlayback();
  const request = audioRequest;
  await unlock();
  if (scene !== 'result' || request !== audioRequest) return;
  playTreeNote(record.notes[index].id);
  tree.drawHighlights([index]);
  glowTimer = setTimeout(() => tree?.drawHighlights([]), 480);
}
async function playTree() {
  if (replay) { stopPlayback(); return; }
  if (scene !== 'result' || !tree?.scoreRows.length) return;
  stopPlayback();
  const {beats, accompaniment, duration} = arrangeTree(record, tree.scoreRows);
  const session = {frame: 0};
  replay = session;
  const listen = get('listen');
  listen.setAttribute('aria-pressed','true');
  listen.querySelector('span').textContent = '연주 멈춤';
  paintTree([], 0, 0, 0);
  // Allow the audio device to wake before the first attack. A browser that
  // blocks automatic audio can still show the lights and accept a manual replay.
  await Promise.race([unlock(), new Promise(resolve => setTimeout(resolve, 600))]);
  if (replay !== session) return;
  const startAt = performance.now() + 60;
  let soundCursor = 0, chordCursor = 0, visualCursor = 0, litRows = 0, litWires = 0;
  let ringingNote = null, noteEnds = 0;
  function tick(now) {
    if (replay !== session) return;
    const elapsed = (now - startAt) / 1000;
    while (soundCursor < beats.length && beats[soundCursor].t <= elapsed + .08) {
      const beat = beats[soundCursor++], delay = Math.max(0, beat.t - elapsed);
      if (beat.noteIndex !== null) playTreeNote(record.notes[beat.noteIndex].id, delay);
      if (beat.wireIndex !== null) playWireLight(delay, beat.noteIndex === null ? .92 : .68);
    }
    while (chordCursor < accompaniment.length && accompaniment[chordCursor].t <= elapsed + .08) {
      const chord = accompaniment[chordCursor++];
      playTreeChord(chord.midi, Math.max(0, chord.t - elapsed), chord.duration, chord.gain);
    }
    let changed = false;
    while (visualCursor < beats.length && beats[visualCursor].t <= elapsed) {
      const beat = beats[visualCursor++];
      litRows = beat.rowIndex + 1;
      if (beat.wireIndex !== null) litWires++;
      ringingNote = beat.noteIndex;
      noteEnds = beat.t + .32;
      changed = true;
    }
    if (ringingNote !== null && elapsed >= noteEnds) {
      ringingNote = null;
      changed = true;
    }
    if (changed) {
      paintTree(ringingNote === null ? [] : [ringingNote], litRows, litRows / tree.scoreRows.length, litWires);
    }
    if (elapsed >= duration) stopPlayback();
    else session.frame = requestAnimationFrame(tick);
  }
  session.frame = requestAnimationFrame(tick);
}
function moveKeys() {
  flight.move(Number(held.has('ArrowRight'))-Number(held.has('ArrowLeft')), Number(held.has('ArrowDown'))-Number(held.has('ArrowUp')));
}
window.addEventListener('keydown',e=>{
  if (e.altKey||e.ctrlKey||e.metaKey) return;
  if ((scene==='flight'||scene==='rest') && (e.code==='Escape'||e.code==='KeyP')){
    e.preventDefault(); if(!e.repeat)(scene==='flight'?pause:resume)(); return;
  }
  if (scene === 'flight' && (e.code === 'Space' || e.key === ' ') && e.target !== get('pause')) {
    e.preventDefault();
    if (!e.repeat) flight.hookWire();
    return;
  }
  if (scene==='flight' && arrows.includes(e.key)){
    e.preventDefault();
    if(activePointer!==null)resetInput();
    held.add(e.key);moveKeys();
  }
});
window.addEventListener('keyup',e=>{if(held.delete(e.key)&&scene==='flight')moveKeys();});
function pointerPosition(e) {
  const box = air.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  return [(e.clientX-box.left)/box.width, (e.clientY-box.top)/box.height];
}
air.addEventListener('pointerdown', e => {
  if (scene !== 'flight' || e.button !== 0) return;
  const position = pointerPosition(e);
  if (!position) return;
  e.preventDefault();
  if (e.pointerType !== 'mouse' && flight.tapWire(...position)) return;
  if (activePointer !== null) return;
  held.clear();
  activePointer = e.pointerId;
  air.setPointerCapture(e.pointerId);
  flight.steer(...position);
});
air.addEventListener('pointermove', e => {
  if (e.pointerId !== activePointer) return;
  const position = pointerPosition(e);
  if (position) flight.steer(...position);
});
function finishDrag(e) {
  if (e.pointerId!==activePointer) return;
  activePointer=null; flight.release();
}
for (const type of ['pointerup','pointercancel','lostpointercapture']) air.addEventListener(type,finishDrag);
get('hearts').innerHTML='<svg class="heart" aria-hidden="true" viewBox="0 0 26 25"><path d="M13 23 3 14 1 9l1-5 4-2 4 .4L13 6l3.7-3.4L21 2l3.6 3.8.4 5-2.4 4z"/></svg>'.repeat(MAX_HEARTS);
const good=get('safe-art').getContext('2d');
[0,2,4].forEach((id,i)=>drawToken(good,34+i*65,41,66,id,(i-1)*.07));
drawFire(get('danger-art').getContext('2d'),105,41,83,-.5,.4);
const hookButton = get('wire-hook');
hookButton.addEventListener('pointerdown', e => {
  if (e.button !== 0 || scene !== 'flight') return;
  e.preventDefault();
  flight.hookWire();
});
hookButton.addEventListener('click', e => {
  if (scene === 'flight' && e.detail === 0) flight.hookWire();
});
get('play').addEventListener('click',prepare);get('pause').addEventListener('click',pause);
get('resume').addEventListener('click',resume); get('listen').addEventListener('click',playTree);
// Tiny decorations on a phone share nearby touch area. Pick the closest
// ornament rather than whichever transparent button happens to stack on top.
get('print').addEventListener('click',e=>{
  if(scene!=='result'||!tree)return;
  const button=e.target.closest('.note');
  if(button && (e.detail===0 || !matchMedia('(pointer:coarse)').matches)){
    audition(Number(button.dataset.index));return;
  }
  const box=tree.canvas.getBoundingClientRect();
  const px=e.clientX-box.left, py=e.clientY-box.top;
  const sx=box.width/tree.canvas.width, sy=box.height/tree.canvas.height;
  let match=null, best=Infinity;
  for(const ornament of tree.ornaments){
    const d=Math.hypot(px-ornament.x*sx,py-ornament.y*sy);
    if(d<=Math.max(20,ornament.radius*Math.min(sx,sy)) && d<best){match=ornament;best=d;}
  }
  if(match)audition(match.index);
});
get('victory-to-tree').addEventListener('click',showTree);
get('victory-again').addEventListener('click',()=>showVictory(false));
get('again').addEventListener('click',start);get('home').addEventListener('click',()=>{stopPlayback();flight.stop();face=null; record=null;tree=null;get('print').querySelector('canvas')?.remove();get('save').removeAttribute('href');get('notes').replaceChildren();get('victory-save').removeAttribute('href');show('cover');get('play').focus();});
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{
  wakeCeremony();
  if(document.hidden){pause();if(replay)stopPlayback();if(scene==='cover'){sampleRequest++;stopSounds();}}
});
window.addEventListener('pagehide',()=>{boothTicket++;booth?.dismiss();booth=null; pause();stopPlayback();clearTimeout(ending);if(ceremony){cancelAnimationFrame(ceremony.frame);ceremony.clock=null;}});
window.addEventListener('pageshow',e=>{if(!e.persisted)return;if(scene==='prep')prepare();if(scene==='victory')wakeCeremony();if(scene==='landing'||scene==='end')banner();});
setupVolume();show('cover');
