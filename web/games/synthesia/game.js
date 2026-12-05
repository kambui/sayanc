'use strict';
const $ = id => document.getElementById(id);
const stage = $('stage'), player = $('player'), overlay = $('overlay');
const W = 818, FLOOR = 432, PX = 105, SIZE = 64;
let groundDistance = 0, grounded = true, introTime = 0, platformIn = 6;
// Keep 30% of the previous note frequency (70% fewer notes per minute).
const NOTE_RATE = .3;
function nextNoteDelay() { return (.65 + Math.random() * .7) / NOTE_RATE; }
function runningSpeed(seconds) { return 235 * Math.pow(1.1, Math.floor(seconds / 30)); }
let state = 'menu', elapsed = 0, score = 0, y = FLOOR - SIZE, vy = 0, deathTime = 0;
let objects = [], spawnIn = 1.4, noteSpawnIn = .6 / NOTE_RATE, last = 0, music = true, analyser, micStream, audioContext, micSource, samples, voiceArmed = true, micPending = false, spriteFrame = 0, voiceCooldown = 0;
let highScore = 0;
try {
  const saved = Number(localStorage.getItem('synthesia-high-score'));
  if (Number.isSafeInteger(saved) && saved >= 0) highScore = saved;
} catch (_) {}
$('highscore').textContent = 'High Score : ' + highScore;
function updateHighScore() {
  if (score <= highScore) return;
  highScore = score;
  $('highscore').textContent = 'High Score : ' + highScore;
  try { localStorage.setItem('synthesia-high-score', String(highScore)); } catch (_) {}
}
const runSheet = 'assets/run_cycle_row_2-sheet.png', deathSheet = 'assets/sequence_7-sheet.png';
// Preload both sheets so the first death never flashes an unloaded image.
for (const src of [runSheet, deathSheet, ...['fire-orb-sheet.png','fire-impact-sheet.png','eyeball-idle-sheet.png','skeleton-idle.gif','skeleton-attack-fixed.gif','blood-monster-walk.gif','blood-monster-attack.gif'].map(name => 'assets/'+name)]) { const image = document.createElement('img'); image.src = src; }
function animateSprite(index, count) { spriteFrame = index; player.style.backgroundPosition = `${index / (count - 1) * 100}% 0`; }
function position(el, x, top, width, height) {
  el.style.left = `${x / W * 100}%`; el.style.top = `${top / 497 * 100}%`;
  el.style.width = `${width / W * 100}%`; el.style.height = `${height / 497 * 100}%`;
}
function jump() { if (state === 'playing' && grounded && vy === 0) { vy = -660; grounded = false; return true; } return false; }
function resumeMic() {
  if (audioContext && audioContext.state !== 'running' && audioContext.state !== 'closed')
    audioContext.resume().catch(() => { $('micStatus').textContent = 'Tap the microphone to reconnect.'; });
}
function syncAudio() {
  $('music').setAttribute('aria-pressed', String(music));
  $('music').setAttribute('aria-label', music ? 'Mute music' : 'Play music');
  $('music').title = music ? 'Mute music' : 'Play music';
  GameAudio.setMusic(music, ['playing','paused'].includes(state) ? 'game' : ['dying','over'].includes(state) ? 'over' : 'intro');
}
function start() {
  resetBats();
  resetGuitar();
  $('crawl').hidden=true;
  $('deathAudio').pause(); $('deathAudio').currentTime = 0;
  objects.forEach(o => o.el.remove()); objects = []; elapsed = 0; groundDistance = 0; score = 0;
  y = FLOOR - SIZE; vy = 0; grounded = true; platformIn = 6; spawnIn = 3; noteSpawnIn = .6 / NOTE_RATE; state = 'playing'; voiceArmed = true; voiceCooldown = 0; resumeMic();
  overlay.hidden = true; stage.classList.remove('game-reveal'); void stage.offsetWidth; stage.classList.add('game-reveal'); $('hud').hidden = false; deathTime = 0;
  player.style.backgroundImage = `url('${runSheet}')`; player.style.backgroundSize = '800% 100%'; animateSprite(0,8);
  $('score').textContent = 'Score : 0';
  syncAudio(); stage.focus();
}
function showScreen(next, asset, button, title = '') {
  state = next; overlay.style.background = asset ? `#000 url('assets/${asset}') center / 100% 100%` : '#0008';
  overlay.setAttribute('data-screen', next); $('quit').hidden = next !== 'menu';
  $('title').textContent = title; $('start').textContent = button; overlay.hidden = false;
}
function finish() {
  if (state !== 'playing') return;
  guitarTime=0;guitarAttackTime=0;$('powerStatus').hidden=true;
  $('deathAudio').currentTime = 0;
  if(music) $('deathAudio').play().catch(() => {});
  state = 'dying'; deathTime = 0;
  player.style.backgroundImage = `url('${deathSheet}')`;
  player.style.backgroundSize = '1000% 100%'; animateSprite(0,10);
  syncAudio();
}
function pause() {
  if (state === 'playing') showScreen('paused', null, 'CONTINUE', 'PAUSED');
  else if (state === 'paused') { state = 'playing'; overlay.hidden = true; resumeMic(); }
  syncAudio();
}
function add(kind, x, top, width, height, asset) {
  const el = document.createElement('img'); el.src = `assets/${asset}`; el.alt = ''; el.className = 'sprite'; stage.appendChild(el);
  // Anchor visible pixels, including the transparent bottom row of the tall spike.
  const bottomPadding = asset === 'obstacle--1.png' ? height / 46 : 0;
  const o = {kind, x, y: top + (kind === 'spike' ? bottomPadding + 2 : 0), w: width, h: height, el, asset}; objects.push(o); position(el,x,o.y,width,height); return o;
}
const ENEMIES = {
  bat: {idle:'bat-0-hang-sheet.png',height:30,width:34,walk:0,frames:[]},
  eye: {idle:'eyeball-idle-sheet.png',height:32,width:32,walk:0,frames:[]},
  skeleton: {idle:'skeleton-idle.gif',attack:'skeleton-attack-fixed.gif',height:40,width:26,scale:40/204,canvas:320,foot:268,center:160,walk:0,duration:.42,impact:4,frames:[.08,.12,.12,.10]},
  monster: {idle:'blood-monster-walk.gif',attack:'blood-monster-attack.gif',height:40*.7,width:26,scale:(40*.7)/68,canvas:400,foot:232,center:192,walk:42,duration:.3,impact:4,frames:[.10,.10,.10]}
};
// Preload exact impact/recovery frames so contact never waits for GIF wind-up.
for(const [kind,def] of Object.entries(ENEMIES)) {
  def.frames.forEach((_,i)=>{const img=document.createElement('img');img.src='assets/'+kind+'-attack-'+(def.impact+i)+'.png';});
}
function drawEnemy(o) {
  if(o.kind==='bat'){drawBat(o);return;}
  if(o.kind==='eye'){
    o.el.style.backgroundPosition=`${Math.floor(((o.age||0)+(o.deathAge||0))/.12)%6/5*100}% 0`;
    position(o.el,o.x-16,o.y-16,64,64);return;
  }
  const def=ENEMIES[o.kind], scale=def.scale;
  // Preserve the source GIF canvas and anchor visible feet to the ground.
  position(o.el,o.x+o.w/2-def.center*scale,o.y+o.h+2-def.foot*scale,def.canvas*scale,def.canvas*scale);
}
function addEnemy(kind,x=W+30,surface=FLOOR) {
  if(kind==='bat'&&objects.some(o=>o.kind==='bat'))return null;
  const def=ENEMIES[kind], o=add(kind,x,surface-def.height,def.width,def.height,def.idle);
  o.enemy=true; o.attacked=false; o.attackRemaining=0;
  if(kind==='bat')setupBat(o);
  if(kind==='eye'){
    if(firstEyeAt===null)firstEyeAt=elapsed;
    o.x=W-130;o.baseY=surface-def.height-3;o.age=0;o.y=-48;o.fired=false;o.advanceAt=Infinity;
    const face=document.createElement('div');face.className='sprite';o.el.remove();o.el=face;stage.appendChild(face);
    face.style.backgroundImage='url(assets/eyeball-idle-sheet.png)';face.style.backgroundSize='600% 100%';face.style.backgroundRepeat='no-repeat';
  }
  o.el.style.transform=kind==='eye'?'scaleX(1)':'scaleX(-1)'; o.el.style.imageRendering='pixelated';
  drawEnemy(o); return o;
}
function attackEnemy(o) {
  if(o.kind==='eye'||o.kind==='bat')return;
  if(o.attacked)return;
  o.attacked=true; o.attackRemaining=ENEMIES[o.kind].duration;
  o.el.src='assets/'+o.kind+'-attack-'+ENEMIES[o.kind].impact+'.png';
  if(music) GameAudio.effect(o.kind==='skeleton'?'slash':'chomp');
}
function advanceEnemyAttack(o,dt) {
  if(o.attackRemaining<=0)return;
  const def=ENEMIES[o.kind];
  o.attackRemaining=Math.max(0,o.attackRemaining-dt);
  if(!o.attackRemaining){o.el.src='assets/'+def.idle;return;}
  let time=def.duration-o.attackRemaining,index=0;
  while(index<def.frames.length-1 && time>=def.frames[index]){time-=def.frames[index];index++;}
  const src='assets/'+o.kind+'-attack-'+(def.impact+index)+'.png';
  if(!o.el.src.endsWith(src))o.el.src=src;
}
function updateEnemiesAfterDeath(dt) {
  for(const o of objects) {
    if(!o.enemy)continue;
    if(o.kind==='bat'){moveBat(o,dt);drawEnemy(o);continue;}
    advanceEnemyAttack(o,dt);
    if(!o.attackRemaining)o.x-=ENEMIES[o.kind].walk*dt;
    drawEnemy(o);
  }
  objects=objects.filter(o=>{if(o.enemy && o.x+o.w<0){o.el.remove();return false;}return true;});
}
function spawn() {
  if(objects.some(o=>o.kind==='eye'||o.kind==='fire'||o.kind==='bat'))return;
  if(platformIn<=0 || objects.some(o=>o.kind==='platform'))return;
  if(objects.some(o=>(o.kind==='note'||o.kind==='guitar') && Math.abs(o.x-(W+30))<100))return;
  const choice=Math.random();
  if(batsUnlocked()&&(!batIntroduced||(choice>=.20&&choice<.45))){
    if(objects.some(o=>o.enemy||o.kind==='spike'))return;
    addEnemy('bat');return;
  }
  // After 51s skeletons fall to 5%. Once bats unlock: bat 25%, eye 20%,
  // red monster 15%, skeleton 5%, spikes 35%.
  const enemyShare=batsUnlocked()?.20:elapsed>=50?.25:elapsed>=30?.6:.3;
  const skeletonShare=elapsed>=51?.05:elapsed>=50?.125:.3;
  if(elapsed >= 45 && choice >= enemyShare && choice < (elapsed>=50?.65:.8)) {
    if(objects.some(o=>o.enemy||o.kind==='spike'))return;
    addEnemy('eye');
  }
  else if(elapsed >= 21 && choice < enemyShare) addEnemy(elapsed >= 30 && choice >= skeletonShare ? 'monster' : 'skeleton');
  else {
  const tall = Math.random() > .5, h = tall ? 60 : 43, w = tall ? 30 : 42;
  add('spike', W + 30, FLOOR-h, w,h,tall ? 'obstacle--1.png' : 'obstacle--2.png');
  }
}
function spawnNote() {
  const x = W + 30;
  // The jump rises about 132px; the player can collect every height here.
  const ground = Math.random() < .45;
  let top = ground ? FLOOR - 35 : FLOOR - (85 + Math.random() * 80);
  if (objects.some(o => o.kind !== 'note' && Math.abs(o.x - x) < 100))
    top = Math.min(top, FLOOR - 155);
  const box={x,y:top,w:32,h:35};
  if(objects.some(o=>o.kind==='platform' && overlap(box,{x:o.x-48,y:o.y-40,w:o.w+96,h:o.h+80})))return;
  add('note', x, top, 32, 35, 'sprite point.png');
}
function spawnPlatformStep(x,surface,hasEnemy=false) {
  const long=Math.random()<.5, width=long?260:180, height=long?46:47;
  const o=add('platform',x,surface,width,height,'platform-'+(long?'long':'short')+'.png');
  // Crop transparent canvas in CSS, keeping the supplied PNG unchanged.
  o.el.style.objectFit='fill'; o.el.style.opacity='0';
  const face=document.createElement('div');face.className='sprite platform';stage.appendChild(face);o.el.remove();o.el=face;
  face.style.backgroundImage='url(assets/'+o.asset+')';
  face.style.backgroundSize=long?'113% 218%':'167% 214%';
  face.style.backgroundPosition=long?'49.6% 52.8%':'49.9% 54%';
  position(face,o.x,o.y,o.w,o.h);
  if(hasEnemy) {
    const x=o.x+width*.25;
    const hazard=addEnemy('skeleton',x,o.y);
    hazard.platform=o;
  }
}
function spawnPlatform() {
  // Wait for existing hazards to leave instead of deleting them on screen.
  if(objects.some(o=>o.kind==='platform' || o.enemy || o.kind==='spike'))return false;
  if(objects.some(o=>(o.kind==='note'||o.kind==='guitar') && o.x+o.w>W-60))return false;
  const count=1+Math.floor(Math.random()*3);
  // Choose at most one occupied step for the entire group.
  const enemyStep=elapsed>=21 && Math.random()<.4 ? Math.floor(Math.random()*count) : -1;
  let x=W+30, surface=FLOOR-(82+Math.random()*15);
  for(let step=0;step<count;step++) {
    const before=objects.length;spawnPlatformStep(x,surface,step===enemyStep);
    const platform=objects[before];
    x+=platform.w*.72;surface-=62+Math.random()*12;
  }
  return true;
}
function drawCrawl() {
  const height=stage.clientHeight||497, textHeight=$('crawlText').offsetHeight||500;
  const distance=height+4-(introTime/25.6)*(height+textHeight+8);
  $('crawlText').style.transform='translateY('+distance+'px)';
}
function beginIntro() {
  introTime=0; showScreen('crawl',null,'SKIP');overlay.style.background='#000';
  $('crawl').hidden=false; drawCrawl(); syncAudio();
}
function overlap(a,b) { return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y; }
function moveEye(o,dt,speed) {
  o.age+=dt;
  const t=Math.min(1,o.age/.9);
  o.y=-48+(o.baseY+48)*(1-Math.pow(1-t,3));
  // A visible charge after landing precedes one shot. The eye waits for the
  // orb to pass, plus recovery time, before approaching for a second jump.
  o.el.style.filter=o.age>=.9&&!o.fired?'drop-shadow(0 0 5px #ffb52e)':'';
  if(o.age>=1.6&&!o.fired){
    o.fired=true;
    if(music)GameAudio.effect('fire');
    const orbSpeed=360;
    const fire=add('fire',o.x-24,o.baseY-16,64,64,'fire-orb-sheet.png');
    fire.age=0;fire.velocity=orbSpeed;
    const face=document.createElement('div');face.className='sprite';fire.el.remove();fire.el=face;stage.appendChild(face);
    face.style.backgroundImage='url(assets/fire-orb-sheet.png)';face.style.backgroundSize='2400% 100%';face.style.transform='scaleX(-1)';face.style.imageRendering='pixelated';
    o.advanceAt=o.age+(fire.x-(PX+19))/orbSpeed+.7;
  }
  if(o.age>o.advanceAt)o.x-=Math.min(speed,320)*dt;
}
function impactFire(o) {
  o.kind='impact';o.age=0;o.x=PX+8;o.y=y+15;o.w=64;o.h=64;
  o.el.style.backgroundImage='url(assets/fire-impact-sheet.png)';o.el.style.backgroundSize='1000% 100%';o.el.style.backgroundPosition='0% 0';
  position(o.el,o.x,o.y,o.w,o.h);
}
function updateImpacts(dt){
  for(const o of objects){if(o.kind!=='impact')continue;o.age+=dt;o.el.style.backgroundPosition=`${Math.min(9,Math.floor(o.age/.06))/9*100}% 0`;if(o.age>=.6){o.el.remove();o.x=-100;}}
  objects=objects.filter(o=>o.kind!=='impact'||o.age<.6);
}
function update(dt) {
  elapsed += dt; const speed = runningSpeed(elapsed);
  const previousFeet=y+SIZE;
  vy += 1650*dt; y = Math.min(FLOOR-SIZE,y+vy*dt); grounded=y===FLOOR-SIZE;
  if(grounded)vy=0;
  // One-way surfaces: land only while descending across the upper edge.
  for(const p of objects.filter(o=>o.kind==='platform')) {
    const nextX=p.x-speed*dt;
    if(vy>=0 && PX+46>nextX && PX+19<nextX+p.w && previousFeet<=p.y+1 && y+SIZE>=p.y){y=p.y-SIZE;vy=0;grounded=true;}
  }
  if(objects.some(o=>o.kind==='platform'))platformIn=Math.max(platformIn,5);
  platformIn-=dt;if(platformIn<=0 && spawnPlatform()){platformIn=5+Math.random()*3;}
  spawnIn -= dt; if (spawnIn <= 0) { spawn(); spawnIn = 1.45 + Math.random()*.65; }
  noteSpawnIn -= dt; if (noteSpawnIn <= 0) { spawnNote(); noteSpawnIn = nextNoteDelay(); }
  const body = {x:PX+19,y:y+26,w:27,h:38};
  tickGuitar(dt);
  tickGuitarEffects(dt,speed);
  for (const o of objects) {
    if(o.defeated||['frost','frostBurst','blueNote'].includes(o.kind))continue;
    if(o.kind==='impact')continue;
    if(o.kind==='fire'){
      o.age+=dt;o.x-=o.velocity*dt;
      o.el.style.backgroundPosition=`${Math.floor(o.age/.05)%24/23*100}% 0`;
      position(o.el,o.x,o.y,o.w,o.h);
      if(overlap(body,{x:o.x+19,y:o.y+25,w:18,h:14})){impactFire(o);finish();break;}
      continue;
    }
    if(o.kind!=='eye'&&o.kind!=='bat')o.x -= (speed + (o.enemy && !o.attackRemaining ? ENEMIES[o.kind].walk : 0))*dt;
    if(o.enemy) {
      if(o.kind==='bat')moveBat(o,dt,speed);
      if(o.kind==='eye')moveEye(o,dt,speed);
      advanceEnemyAttack(o,dt);
      // Attack once as the player reaches the enemy, including a safe overhead jump.
      if(body.x+body.w >= o.x && body.x <= o.x+o.w) attackEnemy(o);
      drawEnemy(o);
      const hit={x:o.x+4,y:o.y+4,w:o.w-8,h:o.h-4};
      if(overlap(body,hit)){attackEnemy(o);finish();break;}
      continue;
    }
    position(o.el,o.x,o.y,o.w,o.h);
    if(o.kind==='platform')continue;
    const inset = o.asset === 'obstacle--1.png' ? o.h * 24/46 : o.h * 3/33;
    const hit = o.kind === 'spike' ? {x:o.x+6,y:o.y+inset,w:o.w-12,h:o.h-inset} : o;
    if (overlap(body,hit)) {
      if (o.kind === 'spike') { finish(); break; }
      if(o.kind==='guitar'){collectGuitar();o.x=-100;o.el.remove();continue;}
      if(music)GameAudio.effect('collect'); score++; updateHighScore(); $('score').textContent = `Score : ${score}`; o.x = -100; o.el.remove();
    }
  }
  objects = objects.filter(o => { if(o.x+o.w<0){o.el.remove();return false;} return true; });
  groundDistance = (groundDistance + speed * dt) % W;
  $('ground').style.transform = `translateX(-${groundDistance/W*50}%)`;
}
function frame(now) {
  const dt = Math.min((now-last)/1000 || 0, .033); last = now;
  voiceCooldown = Math.max(0, voiceCooldown - dt);
  if (analyser) {
    analyser.getFloatTimeDomainData(samples); let sum = 0; for (const s of samples) sum += s*s;
    const level = Math.sqrt(sum/samples.length), threshold = Number($('sensitivity').value)/100;
    $('meter').value = level;
    if(level < threshold*.65) voiceArmed = true;
    // Never consume a voice trigger in midair. Sustained sound can jump again on landing.
    if(level > threshold && voiceCooldown === 0 && (voiceArmed || grounded) && jump()) { voiceArmed = false; voiceCooldown = .3; }
  }
  if(state==='crawl') {
    introTime+=document.hidden?0:dt;
    drawCrawl();
    if(introTime>=25.6){$('crawl').hidden=true;start();}
  }
  if(state === 'playing') { update(dt); if(state === 'playing') {drawGuitarPlayer();animateSprite(Math.floor(elapsed/.09)%8,8);} }
  else if(state === 'dying') {
    deathTime += dt; animateSprite(Math.min(9,Math.floor(deathTime/.1)),10);
    if(deathTime >= 1.2) showScreen('over', null, 'NEW GAME', 'GAME OVER');
  }
  if(state === 'dying' || state === 'over') {updateEnemiesAfterDeath(dt);tickGuitarEffects(dt,0);}
  if(state==='playing'||state==='dying'||state==='over')updateImpacts(dt);
  // The 32px running frames have 5–6 transparent rows below the feet.
  const footPadding = state === 'dying' || state === 'over' ? 10 : ([2,6].includes(spriteFrame) ? 12 : 10);
  position(player,PX,y + footPadding + 2,SIZE,SIZE); requestAnimationFrame(frame);
}
function stopMic() {
  micStream?.getTracks().forEach(t => { t.onended = null; t.onmute = null; t.onunmute = null; t.stop(); }); micStream = null; analyser = null;
  micSource?.disconnect(); micSource = null;
  audioContext?.close().catch(() => {}); audioContext = null; $('meter').value = 0;
  $('mic').textContent = 'Enable mic'; $('mic').title = 'Enable microphone'; $('mic').setAttribute('aria-label','Enable microphone'); $('mic').setAttribute('aria-pressed','false'); $('micStatus').textContent = '';
}
$('mic').onclick = async () => {
  if(micStream) { stopMic(); return; } if(micPending) return;
  micPending = true; $('mic').disabled = true; $('mic').textContent = 'Allow mic…';
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('unavailable');
    // Start the audio context inside the click gesture, before waiting for permission.
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    audioContext.resume().catch(() => {});
    micStream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:false,autoGainControl:true},video:false});
    analyser = audioContext.createAnalyser(); analyser.fftSize = 1024; samples = new Float32Array(analyser.fftSize);
    micSource = audioContext.createMediaStreamSource(micStream); micSource.connect(analyser);
    for(const track of micStream.getAudioTracks()) {
      track.onended = () => { stopMic(); $('micStatus').textContent = 'Microphone disconnected. Tap the microphone to reconnect.'; };
      track.onmute = () => { $('micStatus').textContent = 'Microphone input interrupted.'; };
      track.onunmute = () => { resumeMic(); $('micStatus').textContent = ''; };
    }
    voiceArmed = true; voiceCooldown = 0;
    $('mic').textContent = 'Disable mic'; $('mic').title = 'Disable microphone'; $('mic').setAttribute('aria-label','Disable microphone'); $('mic').setAttribute('aria-pressed','true'); $('micStatus').textContent = '';
  } catch { stopMic(); $('micStatus').textContent = 'The microphone could not be started.'; }
  finally { micPending = false; $('mic').disabled = false; }
};
function playButtonSound() {
  if(!music)return Promise.resolve();
  const sound=$('buttonAudio');sound.currentTime=0;
  return sound.play().catch(()=>{});
}
$('start').onclick = () => {
  playButtonSound();
  GameAudio.unlock();
  if(state === 'menu') beginIntro();
  else if(state === 'crawl') { $('crawl').hidden=true; start(); }
  else if(state === 'paused') pause();
  else start();
};
$('quit').onclick = () => {
  stopMic(); GameAudio.stop();
  const leave=()=>{window.location.href='/';};
  if(!music){leave();return;}
  $('quit').disabled=true;
  $('buttonAudio').addEventListener('ended',leave,{once:true});
  $('buttonAudio').addEventListener('error',leave,{once:true});
  playButtonSound();setTimeout(leave,2200);
};
stage.addEventListener('pointerdown', e => { GameAudio.unlock(); resumeMic(); if(!e.target.closest('button') && state === 'playing') { e.preventDefault(); jump(); } });
$('music').onclick = () => { music = !music; $('music').setAttribute('aria-pressed',String(music)); syncAudio(); };
document.addEventListener('keydown',e => {
  GameAudio.unlock(); syncAudio();
  if(e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.isContentEditable || e.target.matches('textarea,input:not([type="range"])')) return;
  resumeMic();
  if(state==='crawl')return;
  if(e.code === 'KeyR' || e.key?.toLowerCase() === 'r') { e.preventDefault(); start(); return; }
  if(e.target.matches('input,button')) return;
  if(e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); jump(); }
  if(e.code === 'KeyP' || e.code === 'Escape') pause();
});
// Remove button focus after mouse/touch actions so Space remains a jump control.
document.querySelectorAll('button').forEach(b => b.addEventListener('click',e => { if(e.detail) b.blur(); }));
document.addEventListener('pointerdown', () => { GameAudio.unlock(); resumeMic(); syncAudio(); });

document.addEventListener('visibilitychange', () => { if(document.hidden && state === 'playing') pause(); else if(!document.hidden) resumeMic(); });
window.addEventListener('pagehide',stopMic);
stage.tabIndex = -1; requestAnimationFrame(frame);

// Request the preferred defaults; browser permission and autoplay rules still apply.
syncAudio();
$('mic').onclick();
