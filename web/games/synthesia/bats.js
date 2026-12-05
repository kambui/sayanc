let firstEyeAt=null,batIntroduced=false;
const BAT_FRAMES={hang:8,release:13,fly:8,death:9};
const BAT_HANG=2.5,BAT_DROP=.55;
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
 o.variant=Math.floor(Math.random()*3);o.batAge=0;o.batState='hang';o.x=W-120;o.y=12;
 const face=document.createElement('div');face.className='sprite';o.el.remove();o.el=face;stage.appendChild(face);
 face.style.backgroundRepeat='no-repeat';batIntroduced=true;
}
function drawBat(o){
 const sequence=o.defeated?'death':o.batState;
 const count=BAT_FRAMES[sequence];
 const time=o.defeated?o.deathAge:sequence==='release'?(o.batAge-BAT_HANG)*1.3/BAT_DROP:sequence==='fly'?o.batAge-BAT_HANG-BAT_DROP:o.batAge;
 const index=sequence==='release'||sequence==='death'?Math.min(count-1,Math.floor(Math.max(0,time)/.1)):Math.floor(time/.1)%count;
 o.el.style.backgroundImage=`url(assets/bat-${o.variant}-${sequence}-sheet.png)`;
 o.el.style.backgroundSize=`${count*100}% 100%`;o.el.style.backgroundPosition=`${index/(count-1)*100}% 0`;
 // Shared canvas/anchor for all sequences prevents animation-size jumps.
 position(o.el,o.x+o.w/2-82*.34,o.y+o.h/2-86*.34,164*.34,240*.34);
}
function moveBat(o,dt){
 o.batAge+=dt;
 if(o.batAge<BAT_HANG){o.batState='hang';return;}
 if(!o.squeaked){o.squeaked=true;batSqueak();}
 if(o.batAge<BAT_HANG+BAT_DROP){
  o.batState='release';const t=(o.batAge-BAT_HANG)/BAT_DROP;
  o.y=12+(FLOOR-o.h-4-12)*(t*t*(3-2*t));return;
 }
 o.batState='fly';o.x-=330*dt;
 // Follow the player's vertical position while distant, then commit to a
 // low pass with a full second of warning. Never pursue a last-moment jump.
 const approach=(o.x-(PX+46))/330;
 const t=Math.max(0,Math.min(1,(approach-1)/.6));
 const low=FLOOR-o.h-4;
 o.y=low+Math.min(0,y+42-low)*(t*t*(3-2*t));
}
