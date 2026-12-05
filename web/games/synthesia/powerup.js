// Guitar combat uses simulation time, so pausing also pauses its duration,
// cooldown, projectiles and defeat animations.
let guitarTime=0,guitarCooldown=0,guitarAttackTime=0,guitarSpawnIn=21,strumBag=[];
const GUITAR_ASSETS=['guitar-run-sheet.png','guitar-attack-sheet.png','guitar-pickup.png','frost-spiral-sheet.png','frost-impact-sheet.png','skeleton-collapse-sheet.png','monster-collapse-sheet.png'];
for(const name of GUITAR_ASSETS){const img=document.createElement('img');img.src='assets/'+name;}
function resetGuitar(){guitarTime=0;guitarCooldown=0;guitarAttackTime=0;guitarSpawnIn=21;stage.classList.remove('guitar-flash');$('powerStatus').hidden=true;}
function flashGuitar(){stage.classList.remove('guitar-flash');void stage.offsetWidth;stage.classList.add('guitar-flash');}
function collectGuitar(){
 guitarTime=15;guitarCooldown=0;guitarAttackTime=0;
 flashGuitar();
 if(music)GameAudio.effect('guitarPickup');
}
function spawnGuitar(){
 if(elapsed<21||guitarTime>0||objects.some(o=>o.kind==='guitar'))return false;
 // Choose an offscreen, reachable surface; do not pop a pickup into view.
 const platforms=objects.filter(o=>o.kind==='platform'&&o.x+o.w>W+90&&o.x<W+300);
 const spots=platforms.map(p=>({x:Math.max(W+30,p.x+24),y:p.y-46,w:36,h:38,platform:p}));
 if(!objects.some(o=>o.kind==='platform'&&o.x+o.w>W-100))spots.push({x:W+30,y:FLOOR-48,w:36,h:38});
 const safe=spots.filter(box=>(!box.platform||box.x+box.w+24<=box.platform.x+box.platform.w)&&!objects.some(o=>o!==box.platform&&(o.enemy||['spike','note','platform'].includes(o.kind))&&overlap({x:box.x-60,y:box.y-10,w:box.w+120,h:box.h+20},o)));
 if(!safe.length)return false;
 // Keep 60% of eligible opportunities; a failed roll consumes the full interval.
 if(Math.random()>=.6)return 'skipped';
 const box=safe[Math.floor(Math.random()*safe.length)];
 const o=add('guitar',box.x,box.y,box.w,box.h,'guitar-pickup.png');o.platform=box.platform;
 const el=document.createElement('div');el.className='sprite guitar-pickup';o.el.remove();o.el=el;stage.appendChild(el);position(el,o.x,o.y,o.w,o.h);return true;
}
function sheetObject(kind,x,top,w,h,asset,frames){
 const o=add(kind,x,top,w,h,asset);o.age=0;o.frames=frames;
 const el=document.createElement('div');el.className='sprite';o.el.remove();o.el=el;stage.appendChild(el);
 el.style.backgroundImage=`url(assets/${asset})`;el.style.backgroundSize=`${frames*100}% 100%`;el.style.backgroundRepeat='no-repeat';
 position(el,x,top,w,h);return o;
}
function nextStrum(){
 if(!strumBag.length){strumBag=Array.from({length:8},(_,i)=>i);for(let i=7;i>0;i--){const j=Math.floor(Math.random()*(i+1));[strumBag[i],strumBag[j]]=[strumBag[j],strumBag[i]];}}
 return 'strum'+strumBag.pop();
}
function tickGuitar(dt){
 const hadGuitar=guitarTime>0;
 guitarTime=Math.max(0,guitarTime-dt);guitarCooldown=Math.max(0,guitarCooldown-dt);guitarAttackTime=Math.max(0,guitarAttackTime-dt);
 if(hadGuitar&&guitarTime===0)flashGuitar();
 guitarSpawnIn-=dt;if(guitarSpawnIn<=0){guitarSpawnIn=spawnGuitar()?24+Math.random()*8:1;}
 $('powerStatus').hidden=guitarTime<=0;$('powerStatus').textContent='GUITAR '+Math.ceil(guitarTime)+'s';
 const target=objects.find(o=>o.enemy&&!o.defeated&&o.x>PX+40&&o.x<W&&o.y+o.h>0&&o.y<497);
 if(guitarTime>0&&guitarCooldown<=0&&target){
  sheetObject('frost',PX+38,y+12,64,64,'frost-spiral-sheet.png',24);
  guitarCooldown=2;guitarAttackTime=.72;
  const sound=nextStrum();if(music)GameAudio.effect(sound);
 }
}
function drawGuitarPlayer(){
 const src=guitarTime>0?(guitarAttackTime>0?'assets/guitar-attack-sheet.png':'assets/guitar-run-sheet.png'):runSheet;
 player.style.backgroundImage=`url('${src}')`;player.style.backgroundSize='800% 100%';
}
function defeatEnemy(o){
 if(o.defeated)return;
 o.defeated=true;o.enemy=false;o.deathAge=0;o.fallSpeed=70;o.attackRemaining=0;o.el.style.filter='';
 sheetObject('frostBurst',o.x+o.w/2-32,o.y+o.h/2-32,64,64,'frost-impact-sheet.png',10);
 for(let i=0;i<7;i++){
  const n=add('blueNote',o.x+o.w/2-12,o.y+o.h/2-16,24,32,'sprite point.png');
  n.age=0;n.vx=Math.cos(i/7*Math.PI*2)*125;n.vy=Math.sin(i/7*Math.PI*2)*125-35;
  n.el.style.filter='brightness(0) saturate(100%) invert(79%) sepia(60%) saturate(1100%) hue-rotate(155deg)';
 }
 if(o.kind==='eye'||o.kind==='bat')return;
 const face=document.createElement('div');face.className='sprite';o.el.remove();o.el=face;stage.appendChild(face);face.style.transform='scaleX(-1)';
 o.deathFrames=o.kind==='skeleton'?16:15;
 face.style.backgroundImage=`url(assets/${o.kind==='skeleton'?'skeleton':'monster'}-collapse-sheet.png)`;
 face.style.backgroundSize=`${o.deathFrames*100}% 100%`;face.style.backgroundRepeat='no-repeat';
}
function tickDefeated(o,dt,speed){
 o.deathAge+=dt;o.x-=speed*dt;
 if(o.kind==='bat'){
  drawBat(o);
  if(o.deathAge>=1.1){o.el.remove();o.x=-100;}return;
 }
 if(o.kind==='eye'){
  o.fallSpeed+=900*dt;o.y+=o.fallSpeed*dt;o.el.style.transform=`rotate(${o.deathAge*240}deg)`;drawEnemy(o);
  if(o.y>520){o.el.remove();o.x=-100;}return;
 }
 const index=Math.min(o.deathFrames-1,Math.floor(o.deathAge/.1));
 o.el.style.backgroundPosition=`${index/(o.deathFrames-1)*100}% 0`;
 const scale=o.kind==='skeleton'?40/166:28/78,foot=o.kind==='skeleton'?266:256;
 position(o.el,o.x+o.w/2-160*scale,o.y+o.h+2-foot*scale,320*scale,320*scale);
 // The final skeleton frame contains the skull; hold it until it scrolls out.
 if(o.kind==='monster'&&o.deathAge>=o.deathFrames*.1){o.el.remove();o.x=-100;}
}
function tickGuitarEffects(dt,speed){
 for(const o of [...objects]){
  if(o.defeated){tickDefeated(o,dt,speed);continue;}
  if(o.kind==='frost'){
   const old=o.x;o.x+=480*dt;o.age+=dt;
   o.el.style.backgroundPosition=`${Math.floor(o.age/.05)%24/23*100}% 0`;position(o.el,o.x,o.y,o.w,o.h);
   const hit=objects.find(e=>e.enemy&&!e.defeated&&overlap({x:old+20,y:o.y+26,w:o.x-old+30,h:12},{x:e.x,y:e.y,w:e.w,h:e.h}));
   if(hit){defeatEnemy(hit);o.el.remove();o.x=-200;}else if(o.x>W+64){o.el.remove();o.x=-200;}
  }else if(o.kind==='frostBurst'){
   o.age+=dt;o.x-=speed*dt;o.el.style.backgroundPosition=`${Math.min(9,Math.floor(o.age/.06))/9*100}% 0`;position(o.el,o.x,o.y,o.w,o.h);if(o.age>=.6){o.el.remove();o.x=-200;}
  }else if(o.kind==='blueNote'){
   o.age+=dt;o.x+=(o.vx-speed)*dt;o.y+=o.vy*dt;o.vy+=100*dt;o.el.style.opacity=String(Math.max(0,1-o.age/1.1));position(o.el,o.x,o.y,o.w,o.h);if(o.age>=1.1){o.el.remove();o.x=-200;}
  }
 }
 // Always remove the DOM sprite before forgetting an offscreen object.
 // Defeated enemies have a larger visual canvas than their collision box.
 objects=objects.filter(o=>{if(o.x+o.w<0){o.el.remove();return false;}return true;});
}
