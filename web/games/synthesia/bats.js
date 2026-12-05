let firstEyeAt=null,batIntroduced=false;
const BAT_FRAMES={hang:8,release:13,fly:8,death:9};
const BAT_TRIGGER_DISTANCE=430,BAT_DROP=.4,BAT_VISIBLE_HANG=1.5;
let lastBatSqueak=-1;
function batSqueak(){
 const next=(lastBatSqueak+1+Math.floor(Math.random()*4))%5;
 lastBatSqueak=next;if(music)GameAudio.effect('bat'+next);
}
for(let variant=0;variant<3;variant++)for(const sequence of Object.keys(BAT_FRAMES)){
 const img=document.createElement('img');img.src=`assets/bat-${variant}-${sequence}-sheet.png`;
}
function resetBats(){firstEyeAt=null;batIntroduced=false;}
function batsUnlocked(){return firstEyeAt!==null&&elapsed-firstEyeAt>=30;}
function setupBat(o){
 o.variant=Math.floor(Math.random()*3);o.batAge=0;o.batState='hang';o.phaseAge=0;o.visibleHang=0;o.x=W+64;o.y=4;
 const face=document.createElement('div');face.className='sprite';o.el.remove();o.el=face;stage.appendChild(face);
 face.style.backgroundRepeat='no-repeat';batIntroduced=true;
}
function drawBat(o){
 const sequence=o.defeated?'death':o.batState;
 const count=BAT_FRAMES[sequence];
 const time=o.defeated?o.deathAge:sequence==='release'?o.phaseAge*1.3/BAT_DROP:o.phaseAge;
 const index=sequence==='release'||sequence==='death'?Math.min(count-1,Math.floor(Math.max(0,time)/.1)):Math.floor(time/.1)%count;
 o.el.style.backgroundImage=`url(assets/bat-${o.variant}-${sequence}-sheet.png)`;
 o.el.style.backgroundSize=`${count*100}% 100%`;o.el.style.backgroundPosition=`${index/(count-1)*100}% 0`;
 // Shared canvas/anchor for all sequences prevents animation-size jumps.
 position(o.el,o.x+o.w/2-82*.34,o.y+o.h/2-86*.34,164*.34,240*.34);
}
function moveBat(o,dt,speed=235){
 o.batAge+=dt;
 o.phaseAge+=dt;
 if(o.batState==='hang'){
  // The hanging bat is attached to the scrolling world, not the viewport.
  // Keep the ceiling pose readable even when the world has accelerated.
  // Ease its approach while the warning is visible, never freeze it in place.
  const remaining=Math.max(.016,BAT_VISIBLE_HANG-o.visibleHang);
  const safeSpeed=Math.max(20,(o.x-(PX+46)-320)/remaining);
  o.x-=Math.min(speed,safeSpeed)*dt;
  if(o.x+o.w<W)o.visibleHang+=dt;
  if(o.x-(PX+46)>BAT_TRIGGER_DISTANCE||o.visibleHang<BAT_VISIBLE_HANG)return;
  o.batState='release';o.phaseAge=0;
  if(!o.squeaked){o.squeaked=true;batSqueak();}
  return;
 }
 if(o.batState==='release'){
  // Slow horizontal drift during the dive preserves time to react at high speed.
  o.x-=Math.min(speed,180)*dt;
  const t=Math.min(1,o.phaseAge/BAT_DROP);
  o.y=4+(FLOOR-o.h-4-4)*(t*t*(3-2*t));
  if(t<1)return;
  o.batState='fly';o.phaseAge=0;return;
 }
 o.batState='fly';o.x-=330*dt;
 // Follow the player's vertical position while distant, then commit to a
 // low pass with a full second of warning. Never pursue a last-moment jump.
 const approach=(o.x-(PX+46))/330;
 const t=Math.max(0,Math.min(1,(approach-1)/.6));
 const low=FLOOR-o.h-4;
 o.y=low+Math.min(0,y+42-low)*(t*t*(3-2*t));
}
