// Paper flames stay attached to the cutout through the brief recovery window.
// All movement here is in drawing coordinates; steering and collision geometry stay fixed.
export const IMPACT_TIME=1.55;
export const FINAL_IMPACT_TIME=1.42;

function patch(c,ink,points) {
  c.fillStyle=ink;c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();c.fill();
}
function flame(c,x,y,scale,flicker) {
  c.save();c.translate(x,y);c.scale(scale,scale);
  const tip=flicker*2.9;
  patch(c,'#743d32',[[-8,2],[-7,-7],[-5,-4],[-5+tip,-15],[-1,-9],[1,-14],[3,-8],[5,-11],[7,-4],[7,1],[3,5],[-3,6]]);
  patch(c,'#ec5937',[[-7,1],[-7,-8],[-5,-6],[-5+tip,-17],[-.4,-11],[1.4+tip,-16],[2,-10],[5,-13],[5,-7],[8,-9],[7,0],[3,4],[-2,5]]);
  patch(c,'#f8a14b',[[-4,1],[-5,-7],[-2,-4],[-1+tip,-10],[2,-6],[4,-9],[5,-2],[3,2],[0,4]]);
  patch(c,'#ffedb3',[[-2,1],[-2,-3],[0,-1],[2,-5],[3,0],[1,2]]);
  c.restore();
}
export function applyRecoil(c,age,side,size,reduced) {
  if(age<0||age>=IMPACT_TIME)return;
  const recoil=reduced ? .13 : Math.exp(-age*7.2)*Math.cos(age*15);
  c.translate(-side*size*.053*recoil,-size*.035*recoil);
  c.rotate(-side*.19*recoil);
  c.scale(1+.04*recoil,1-.055*recoil);
}
export function drawImpact(c,age,side,size,reduced) {
  if(age<0||age>=IMPACT_TIME)return;
  c.save();c.scale(size/100,size/100);
  c.scale(side,1);
  const phase=reduced?0:age;
  // The dark singed scrap marks the hem even as the last flames fade.
  c.globalAlpha=Math.min(1,(IMPACT_TIME-age)/.22);
  patch(c,'#704c39',[[14,26],[18,23],[21,29],[24,27],[26,33],[23,36],[16,36],[13,32]]);
  const flutter=Math.sin(phase*13);
  flame(c,22,31,.94,flutter);
  flame(c,14,32,.66,Math.sin(phase*15+.4));
  flame(c,26,25,.58,Math.sin(phase*12+2));
  // Floating chips are emitted from the same edge, not scattered over the face.
  for(let i=0;i<5;i++) {
    const u=(phase*1.65+i*.21)%1;
    const x=23+u*(5+i*1.25)+Math.sin(i+phase*4)*1.1;
    const y=23-u*(15+i*2.3);
    const r=1.9*(1-u*.63);
    patch(c,i%2?'#f3b563':'#ed7b49',[[x-r,y],[x,y-r*1.5],[x+r*.7,y-.4],[x+r*.3,y+r]]);
  }
  const fall=reduced?0:Math.min(1,age*2.6);
  c.save();c.translate(-23-fall*4,6+fall*5);c.rotate(-.45);
  patch(c,'#365e63',[[0,-8],[3,-3],[4,1],[3,4],[0,5],[-3,3],[-3,-1]]);
  patch(c,'#b5d8d8',[[0,-6],[2.8,-1],[2.8,2],[1,3.5],[-1,3],[-2,1]]);
  c.restore();
  if(age<.48) {
    c.strokeStyle='#f3ddb1';c.lineWidth=1.6;c.lineCap='round';
    c.beginPath();c.moveTo(-22,-6);c.lineTo(-27,-11);c.moveTo(-23,-3);c.lineTo(-30,-5);c.stroke();
  }
  c.restore();
}
