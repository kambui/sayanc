const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const elements = new Map();
const handlers = {};
function el() { return {classList:{remove(){},add(){}},style:{},value:10,textContent:'',hidden:false,disabled:false,addEventListener(){},setAttribute(){},focus(){},blur(){},remove(){},appendChild(){},pause(){},play(){return Promise.resolve();}}; }
const context = vm.createContext({GameAudio:{setMusic(){},unlock(){},effect(){},stop(){}},document:{getElementById(id){if(!elements.has(id))elements.set(id,el());return elements.get(id);},createElement:el,addEventListener(name,fn){handlers[name]=fn;},querySelectorAll(){return [];}},window:{addEventListener(){}},localStorage:{getItem(){return null;},setItem(){}},navigator:{},requestAnimationFrame(){},Float32Array,Math});
vm.runInContext(fs.readFileSync(__dirname+'/../web/games/synthesia/bats.js','utf8'),context);
vm.runInContext(fs.readFileSync(__dirname+'/../web/games/synthesia/powerup.js','utf8'),context);
vm.runInContext(fs.readFileSync(__dirname+'/../web/games/synthesia/game.js','utf8'),context);
const run = code => vm.runInContext(code,context);
elements.get('start').onclick(); assert.equal(run('state'),'crawl'); assert.equal(elements.get('overlay').style.background,'#000');
elements.get('start').onclick(); assert.equal(run('state'),'playing');
run('jump(); update(.016)'); assert.ok(run('y < FLOOR-SIZE'));
run('pause()'); assert.equal(run('state'),'paused'); run('pause()'); assert.equal(run('state'),'playing');
run("start(); add('note',PX+20,FLOOR-50,32,35,'sprite point.png'); update(0)"); assert.equal(run('score'),1);
run("add('spike',PX+20,FLOOR-46,30,46,'obstacle--1.png'); update(0)"); assert.equal(run('state'),'dying'); assert.match(elements.get('player').style.backgroundImage,/sequence_7-sheet/);
run('for(let i=1;i<=45;i++) frame(i*33)'); assert.equal(run('state'),'over'); assert.equal(elements.get('player').style.backgroundPosition,'100% 0');
run('start()'); assert.equal(run('score'),0); assert.equal(run('objects.length'),0);
run('elapsed=60; spawnIn=10; update(0)'); assert.equal(run('state'),'playing');
const html = fs.readFileSync(__dirname+'/../web/games/synthesia/index.html','utf8');
assert.ok(!html.includes('id="time"'));
for(const focused of ['button','input']) {
  run('score=9');
  handlers.keydown({code:'KeyR',key:'r',preventDefault(){},target:{matches(selector){return selector === 'input,button';}}});
  assert.equal(run('score'),0,`R restarts while ${focused} has focus`);
}
run('start(); frame(2000)');
assert.equal(run('y'),run('FLOOR-SIZE'));
assert.ok(Math.abs(parseFloat(elements.get('player').style.top)*497/100 + 54 - 434)<.001,'visible feet meet the ground');
run('samples=new Float32Array(1024); analyser={getFloatTimeDomainData(buffer){buffer.fill(.2)}}; start(); frame(2033)');
assert.ok(run('vy<0'),'voice triggers jump');
run('y=FLOOR-SIZE; grounded=true; vy=0; voiceCooldown=0; voiceArmed=false; frame(2066)');
assert.ok(run('vy<0'),'sustained voice works after landing');
run('analyser=null; samples=null');
for(const match of html.matchAll(/(?:src|url)\(?[="']+(assets\/[^"')]+)/g)) assert.ok(fs.existsSync(__dirname+'/../web/games/synthesia/'+match[1]),match[1]);
for(const asset of ['run_cycle_row_2-sheet.png','sequence_7-sheet.png']) assert.ok(fs.existsSync(__dirname+'/../web/games/synthesia/assets/'+asset));
console.log('Passed: intro, gameplay, death, restart with focused controls, grounded feet, voice jump/retrigger, hidden countdown, and assets.');

run('start(); elapsed=36000; spawnIn=10; update(.016)');
assert.equal(run('state'),'playing','No time limit after ten hours');
run('score=42; updateHighScore(); start()');
assert.equal(run('highScore'),42,'High score survives restart');
assert.equal(elements.get('highscore').textContent,'High Score : 42');
run('score=3; updateHighScore()'); assert.equal(run('highScore'),42);
console.log('Passed: endless duration and high-score display/restart.');



assert.equal(run('runningSpeed(29.999)'),235);
assert.ok(Math.abs(run('runningSpeed(30)')-258.5)<1e-8);
assert.ok(Math.abs(run('runningSpeed(60)')-284.35)<1e-8);
run('start(); elapsed=29.99; spawnIn=10; update(.02)');
assert.ok(Math.abs(run('groundDistance')-258.5*.02)<1e-8,'Ground moves continuously at a speed boundary');
run('pause(); frame(5000)'); assert.equal(run('elapsed'),30.009999999999998);
run('start()'); assert.equal(run('runningSpeed(elapsed)'),235); assert.equal(run('groundDistance'),0);
console.log('Passed: 30-second speed tiers, continuous ground scrolling, pause and restart.');

let deathPlays=0; elements.get('deathAudio').play=()=>{deathPlays++;return Promise.resolve();};
run('start(); finish(); finish()');assert.equal(deathPlays,1,'Death audio plays once per collision');
run('start(); finish()');assert.equal(deathPlays,2,'Death audio plays on subsequent runs');
console.log('Passed: death sound once per death and replay on next run.');

// Collectibles use their own timer and span ground and reachable jump heights.
run('start(); spawn()');
assert.equal(run("objects.filter(o=>o.kind==='note').length"),0,'Obstacles no longer create notes');
run('start(); spawnIn=10; update(2.01)');
assert.equal(run("objects.filter(o=>o.kind==='note').length"),1,'Notes spawn on their independent timer');
assert.equal(run("objects.filter(o=>o.kind==='spike').length"),0);
const originalRandom = Math.random;
try {
 Math.random=()=>0;run('start(); spawnNote()');
 assert.equal(run('objects[0].y'),run('FLOOR-35'),'Ground-level note');
 Math.random=()=>.999;run('start(); spawnNote()');
 assert.ok(run('objects[0].y >= FLOOR-165 && objects[0].y < FLOOR-85'),'Reachable jump-height note');
 Math.random=()=>0;run('start(); spawnNote(); spawn()');
 assert.equal(run("objects.length"),1,'Conflicting obstacle is not spawned'); assert.equal(run("objects[0].y"),run("FLOOR-35"),'Existing notes never move');
 run('start(); spawn(); spawnNote()');
 assert.ok(run("objects.find(o=>o.kind==='note').y<=FLOOR-155"),'New notes clear existing obstacles');
} finally { Math.random=originalRandom; }
run('start()');assert.equal(run('noteSpawnIn'),2,'Restart resets note timer');
console.log('Passed: independent note spawning, ground and jump heights, obstacle clearance, restart.');

assert.equal(run('NOTE_RATE'),.3);
assert.ok(run('nextNoteDelay() >= .65/.3 && nextNoteDelay() <= 1.35/.3'));
console.log('Passed: note frequency reduced by 70%, with reset timing preserved.');

for (const kind of ['skeleton','monster']) {
 run(`start(); spawnIn=100; noteSpawnIn=100; addEnemy('${kind}',PX+20); update(0)`);
 assert.equal(run('state'),'dying',`${kind} contact kills player`);
 assert.ok(run('objects[0].attacked'),`${kind} attacks on contact`);
 assert.match(run('objects[0].el.src'),/attack/);
 run(`start(); spawnIn=100; noteSpawnIn=100; y=FLOOR-SIZE-100; addEnemy('${kind}',PX+20); update(0)`);
 assert.equal(run('state'),'playing',`Jump over ${kind} is safe`);
 assert.ok(run('objects[0].attacked'),`${kind} attacks during jump-over`);
 run('objects[0].x=600; y=FLOOR-SIZE; vy=0; update(1)');
 assert.equal(run('objects[0].attackRemaining'),0);
 assert.match(run('objects[0].el.src'),/idle|walk/);
}
run("start(); spawnIn=100; noteSpawnIn=100; addEnemy('skeleton',600); addEnemy('monster',700); update(.1)");
assert.ok(Math.abs(run('objects[0].x')-(600-23.5))<1e-8,'Skeleton stays stationary in the scrolling world');
assert.ok(Math.abs(run('objects[1].x')-(700-27.7))<1e-8,'Monster walks forward in addition to scrolling');
assert.equal(run('ENEMIES.monster.height / ENEMIES.skeleton.height'),.7,'Monster is 30% smaller');
run('pause()');assert.equal(elements.get('title').textContent,'PAUSED');
const before=run('objects[1].x');run('frame(9999)');assert.equal(run('objects[1].x'),before,'Paused enemies do not move');
run('start()');assert.equal(run('objects.length'),0,'Restart clears enemies');
for(const name of ['skeleton-idle.gif','skeleton-attack-fixed.gif','blood-monster-walk.gif','blood-monster-attack.gif']) assert.ok(fs.existsSync(__dirname+'/../web/games/synthesia/assets/'+name));
console.log('Passed: enemy contact, safe jump-over attacks, animation reset, movement, scale, pause heading, restart and assets.');

for(const kind of ['skeleton','monster']) {
 run(`start();addEnemy('${kind}',PX+20);update(0)`);
 assert.match(run('objects[0].el.src'),new RegExp(kind+'-attack-4.png$'),'Immediate impact frame on contact');
 run('updateEnemiesAfterDeath(.15)');
 assert.ok(run('objects[0].attackRemaining>0'),'Recovery plays after impact');
 run('updateEnemiesAfterDeath(1)');
 assert.equal(run('objects[0].attackRemaining'),0,'Attack ends even after death');
 assert.match(run('objects[0].el.src'),/idle|walk/,'Default animation resumes');
 run('attackEnemy(objects[0])');
 assert.equal(run('objects[0].attackRemaining'),0,'Attack cannot repeat');
 if(kind==='monster') {run('updateEnemiesAfterDeath(10)');assert.equal(run('objects.length'),0,'Monster walks offscreen after death');}
 else assert.equal(run('objects[0].x'),125,'Skeleton stays idle');
}
console.log('Passed: immediate impact frames, one-shot recovery after death, idle reset, and monster exit.');
// Platform landing, jump-through, spawn phases, and sound-trigger regressions.
run('start();spawnIn=100;noteSpawnIn=100;platformIn=100');
run("add('platform',PX,330,180,45,'platform-short.png');y=260;vy=100;update(.05)");
assert.equal(run('y+SIZE'),330,'Descending feet land on elevated surface');
assert.ok(run('grounded'));assert.ok(run('jump()'),'Can jump again from a platform');
run("start();spawnIn=100;noteSpawnIn=100;platformIn=100;add('platform',PX,330,180,45,'platform-short.png');jump();update(.05)");
assert.ok(run('vy<0'),'Can rise through a platform');
run('start();update(2.9)');assert.equal(run("objects.filter(o=>o.kind!=='note').length"),0,'First three seconds are safe');
try {
 Math.random=()=>.4;
 run('start();elapsed=20;spawn()');assert.equal(run('objects[0].kind'),'spike');
 Math.random=()=>.1;
 run('start();elapsed=21;spawn()');assert.equal(run('objects[0].kind'),'skeleton');
 Math.random=()=>.4;
 run('start();elapsed=29.9;spawn()');assert.equal(run('objects[0].kind'),'spike');
 run('start();elapsed=30;spawn()');assert.equal(run('objects[0].kind'),'monster');
 run('start();elapsed=35;spawnPlatform()');assert.ok(run('objects[0].y<FLOOR-80'));
 assert.ok(run("objects.every(o=>['platform','spike','skeleton'].includes(o.kind))"));
 run('spawnNote()');assert.ok(run("!objects.some(n=>n.kind==='note' && objects.some(p=>p.kind==='platform' && overlap(n,p)))"));
} finally {Math.random=originalRandom;}
console.log('Passed: platform landing/jump-through, platform hazards, note clearance, and 3/21/30-second spawn stages.');
const events=[];context.GameAudio.effect=name=>events.push(name);
run("start();add('note',PX+20,FLOOR-50,32,35,'sprite point.png');update(0)");assert.equal(events.pop(),'collect');
for(const [kind,sound] of [['skeleton','slash'],['monster','chomp']]){events.length=0;run(`start();addEnemy('${kind}',PX+20);update(0);attackEnemy(objects[0])`);assert.deepEqual(events,[sound]);}
run('beginIntro();introTime=25.59;frame(20000)');assert.equal(run('state'),'playing','Crawl finishes into gameplay automatically');assert.ok(run('elapsed<.1'),'Intro does not consume the safe opening time');
console.log('Passed: collection and one-shot impact audio triggers, automatic crawl transition.');
try {
 for(const [random,count] of [[0,1],[.4,2],[.9,3]]) {
  Math.random=()=>random;run('start();spawnPlatform()');
  assert.equal(run("objects.filter(o=>o.kind==='platform').length"),count);
  assert.ok(run("objects.filter(o=>o.kind==='platform').every((p,i,a)=>!i||(a[i-1].y-p.y>=62&&a[i-1].y-p.y<=74&&p.x>a[i-1].x))"),'Steps ascend within jump height');
 }
} finally {Math.random=originalRandom;}
console.log('Passed: randomized one-, two-, and three-platform ascending groups.');

run('start();elapsed=40;for(let i=0;i<30;i++)spawnPlatform()');assert.ok(run("objects.every(o=>o.kind==='platform'||o.kind==='skeleton')"),'Floating levels never have spikes or monsters');
try {
 for(const countRoll of [0,.4,.9]) {
  for(const chosen of [0,.5,.99]) {
   run('start();elapsed=40');
   const rolls=[countRoll,.1,chosen];Math.random=()=>rolls.length?rolls.shift():.1;
   run('spawnPlatform()');
   assert.equal(run("objects.filter(o=>o.kind==='skeleton').length"),1,'Only one enemy in a platform group');
   assert.equal(run("objects.filter(o=>o.kind==='platform').length"),1+Math.floor(countRoll*3));
   assert.ok(run("objects.find(o=>o.kind==='skeleton').platform.kind==='platform'"));
  }
 }
 run('start();elapsed=40');const rolls=[.9,.8];Math.random=()=>rolls.length?rolls.shift():.1;
 run('spawnPlatform()');assert.equal(run("objects.filter(o=>o.kind!=='platform').length"),0,'Groups can remain clear');
} finally {Math.random=originalRandom;}
console.log('Passed: at most one occupied platform per group, with clear groups still possible.');

let buttonPlays=0;
elements.get('buttonAudio').play=()=>{buttonPlays++;return Promise.resolve();};
run("music=true;state='menu'");elements.get('start').onclick();elements.get('start').onclick();
assert.equal(buttonPlays,2,'New Game and Skip play the click sound');
elements.get('music').onclick();assert.equal(buttonPlays,2,'Outside sound control does not play button sound');
console.log('Passed: game button sound is isolated from outside controls.');
run("start();addEnemy('skeleton',500);spawnPlatform()");
assert.equal(run('objects.length'),1,'Wait for existing enemy without deleting it');
run("start();add('note',W,300,32,35,'sprite point.png');spawnPlatform()");
assert.equal(run('objects.length'),1,'Wait for note without deleting it');
run('start();elapsed=40;spawnPlatform();spawn()');
assert.ok(run("objects.every(o=>o.kind==='platform'||o.platform)"),'No base hazards during platform section');
run('start();platformIn=-1;spawn()');assert.equal(run('objects.length'),0,'Pending platform section stops new ground hazards');
assert.equal(run('spawnPlatform()'),true,'Clear section can spawn platforms');
console.log('Passed: spawn scheduling preserves existing enemies and notes and separates ground/platform sections.');
try {
 Math.random=()=>.7;
 run('start();elapsed=44.99;spawn()');assert.ok(run("objects.every(o=>o.kind!=='eye')"));
 run('start();elapsed=45;spawn()');assert.equal(run('objects[0].kind'),'eye');
} finally {Math.random=originalRandom;}
run("start();elapsed=45;spawnIn=100;noteSpawnIn=100;platformIn=100;addEnemy('eye')");
assert.ok(run('objects[0].y+objects[0].h<0'),'Eye begins completely above screen');
run('update(.45)');assert.ok(run('objects[0].y>0 && objects[0].y<objects[0].baseY'),'Eye descends');
run('update(.45)');assert.equal(run('objects[0].y'),run('objects[0].baseY'));
assert.equal(run("objects.filter(o=>o.kind==='fire').length"),0,'No shot during descent');
run('update(.69)');assert.equal(run("objects.filter(o=>o.kind==='fire').length"),0,'Charge warning lasts .7 seconds');
run('update(.02)');assert.equal(run("objects.filter(o=>o.kind==='fire').length"),1,'One orb fired');
assert.ok(run('(objects[1].x-PX-46)/objects[1].velocity>1'),'More than one second to react');
const eyeX=run('objects[0].x');run('update(.1)');assert.equal(run('objects[0].x'),eyeX,'Eye waits while orb travels');
run('spawn()');assert.equal(run('objects.length'),2,'Encounter blocks extra hazards');
run("objects[1].x=PX;update(0)");assert.equal(run('state'),'dying');assert.equal(run('objects[1].kind'),'impact');
run('updateImpacts(.3)');assert.match(run('objects[1].el.style.backgroundImage'),/fire-impact/);
run('updateImpacts(.31)');assert.equal(run("objects.filter(o=>o.kind==='impact').length"),0,'Impact plays once then disappears');
run("start();elapsed=45;spawnIn=100;noteSpawnIn=100;platformIn=100;addEnemy('eye');moveEye(objects[0],1.61,258.5);objects[1].x=PX;y=FLOOR-SIZE-90;grounded=false;update(0)");
assert.equal(run('state'),'playing','Jump clears orb');
run('objects[1].x=-200;objects[0].x=PX+24;objects[0].age=10;update(0)');assert.equal(run('state'),'playing','Jump clears landed eye');
run('y=FLOOR-SIZE;update(0)');assert.equal(run('state'),'dying','Landed eye still requires jump');
for(const asset of ['eye-monster.png','fire-orb-sheet.png','fire-impact-sheet.png'])assert.ok(fs.existsSync(__dirname+'/../web/games/synthesia/assets/'+asset));
console.log('Passed: offscreen descent, charge warning, single orb, reaction/recovery spacing, safe jumps, impact playback and encounter isolation.');
try {
 for(const seconds of [49.99,50,90]) {
  let eyes=0;
  for(let i=0;i<100;i++){
   Math.random=()=> (i+.5)/100;
   run(`start();elapsed=${seconds};spawn()`);
   if(run("objects[0]?.kind==='eye'"))eyes++;
  }
  assert.equal(eyes,seconds<50?20:40,'Eye share doubles at 50 seconds');
 }
} finally {Math.random=originalRandom;}
let fireSounds=0;context.GameAudio.effect=name=>{if(name==='fire')fireSounds++;};
run("start();music=true;addEnemy('eye');moveEye(objects[0],1.59,235)");assert.equal(fireSounds,0);
run('moveEye(objects[0],.02,235);moveEye(objects[0],.3,235)');assert.equal(fireSounds,1,'One sound exactly when the orb fires');
run("start();music=false;addEnemy('eye');moveEye(objects[0],1.61,235)");assert.equal(fireSounds,1,'Mute suppresses fire sound');
assert.ok(fs.existsSync(__dirname+'/../web/games/synthesia/assets/fireball-whoosh.mp3'));
console.log('Passed: eye chance 20% to 40% at 50 seconds; fire sound timing, once per shot and mute.');
// Guitar pickup, duration, automatic attacks and enemy defeat regression checks.
run("start();music=true;spawnIn=100;noteSpawnIn=100;platformIn=100;add('guitar',PX+20,FLOOR-48,36,38,'guitar-pickup.png');update(0)");
assert.equal(run('guitarTime'),15);assert.equal(run('score'),0,'Powerup is not a score note');
run('drawGuitarPlayer()');assert.match(elements.get('player').style.backgroundImage,/guitar-run/);
run('tickGuitar(14.99)');assert.ok(run('guitarTime>0'));run('tickGuitar(.02);drawGuitarPlayer()');assert.equal(run('guitarTime'),0);assert.match(elements.get('player').style.backgroundImage,/run_cycle/);
run("start();collectGuitar();add('spike',500,FLOOR-43,42,43,'obstacle--2.png');tickGuitar(0)");assert.equal(run("objects.filter(o=>o.kind==='frost').length"),0,'Do not target spikes');
run("addEnemy('skeleton',500);tickGuitar(0);drawGuitarPlayer()");assert.equal(run("objects.filter(o=>o.kind==='frost').length"),1);assert.match(elements.get('player').style.backgroundImage,/guitar-attack/);
run('tickGuitar(1.99)');assert.equal(run("objects.filter(o=>o.kind==='frost').length"),1);run('tickGuitar(.011)');assert.equal(run("objects.filter(o=>o.kind==='frost').length"),2,'Retry after two seconds while enemy remains');
run("start();collectGuitar();y-=100;addEnemy('skeleton',500);tickGuitar(0)");assert.equal(run("objects.find(o=>o.kind==='frost').y+32"),run('y+44'),'Midair projectile stays at player height');
run('for(let i=0;i<100;i++)tickGuitarEffects(.02,0)');assert.equal(run('objects[0].defeated'),undefined,'High shot misses grounded enemy');
run('y=FLOOR-SIZE;tickGuitar(2);for(let i=0;i<40;i++)tickGuitarEffects(.02,0)');assert.equal(run('objects[0].defeated'),true,'Next shot can hit after landing');
assert.equal(run("objects.filter(o=>o.kind==='blueNote').length"),7,'Impact spreads seven blue music notes');
assert.equal(run('objects[0].enemy'),false,'Defeated enemies cannot hurt player');
run('tickGuitarEffects(2,0)');assert.equal(run('objects[0].kind'),'skeleton');assert.equal(run('objects[0].el.style.backgroundPosition'),'100% 0','Hold final skull frame');
run('tickGuitarEffects(10,235)');assert.equal(run('objects.length'),0,'Skull leaves naturally');
run("start();addEnemy('monster',500);defeatEnemy(objects[0]);tickGuitarEffects(1.6,0)");assert.equal(run("objects.some(o=>o.kind==='monster')"),false,'Red monster disappears after one collapse');
run("start();addEnemy('eye');objects[0].y=100;defeatEnemy(objects[0]);tickGuitarEffects(.2,0)");assert.ok(run('objects[0].y>100'),'Eye falls immediately');assert.equal(run("objects.some(o=>o.kind==='fire')"),false,'Defeated eye cannot fire');
run('tickGuitarEffects(2,0)');assert.equal(run("objects.some(o=>o.kind==='eye')"),false);
run('start();collectGuitar();pause();frame(12345)');assert.equal(run('guitarTime'),15,'Pause freezes power duration');run('start()');assert.equal(run('guitarTime'),0,'Restart clears power');
run("collectGuitar();add('spike',PX+20,FLOOR-46,30,46,'obstacle--1.png');update(0)");assert.equal(run('state'),'dying','Guitar does not protect against spikes');
assert.equal(run('(strumBag=[],new Set(Array.from({length:8},nextStrum)).size)'),8,'Shuffle bag cycles all eight single strums');
for(const name of ['guitar-run-sheet.png','guitar-attack-sheet.png','frost-spiral-sheet.png','frost-impact-sheet.png','skeleton-collapse-sheet.png','monster-collapse-sheet.png','guitar-pickup.png',...Array.from({length:8},(_,i)=>`guitar-strum-${i}.mp3`)])assert.ok(fs.existsSync(__dirname+'/../web/games/synthesia/assets/'+name),name);
console.log('Passed: guitar pickup/expiry/pause, enemy-only targeting, 2-second retries, midair misses and grounded hits, skull persistence, monster removal, eye fall, blue-note burst and shuffled strums.');
let flashes=0,pickupSounds=0;
elements.get('stage').classList.add=name=>{if(name==='guitar-flash')flashes++;};
context.GameAudio.effect=name=>{if(name==='guitarPickup')pickupSounds++;};
run('start();music=true;collectGuitar()');assert.equal(flashes,1);assert.equal(pickupSounds,1);
run('tickGuitar(14.9)');assert.equal(flashes,1);
run('tickGuitar(.2);drawGuitarPlayer()');assert.equal(flashes,2);assert.match(elements.get('player').style.backgroundImage,/run_cycle/);
run('tickGuitar(.1);tickGuitar(.1)');assert.equal(flashes,2,'Expiry flashes once only');
run('start();music=false;collectGuitar()');assert.equal(pickupSounds,1,'Pickup respects mute');
assert.ok(fs.existsSync(__dirname+'/../web/games/synthesia/assets/guitar-pickup.mp3'));
console.log('Passed: dedicated guitar pickup sound, mute and one-time expiry flash.');
try {
 Math.random=()=>.1;
 run('start();elapsed=20.99');assert.equal(run('spawnGuitar()'),false,'No guitar before enemies unlock');
 run('elapsed=21');assert.equal(run('spawnGuitar()'),true,'Guitar available with skeleton stage');
 run('start();elapsed=21;spawnPlatformStep(W+30,330,false)');assert.equal(run('spawnGuitar()'),true);
 assert.ok(run("objects.find(o=>o.kind==='guitar').platform===objects[0]"),'Guitar supported by floating platform');
 assert.ok(run("objects.find(o=>o.kind==='guitar').y+38<objects[0].y"),'Pickup sits above platform');
 assert.ok(run("objects.find(o=>o.kind==='guitar').x>=W"),'Pickup enters from offscreen');
 let spawned=0;
 for(let i=0;i<100;i++){Math.random=()=> (i+.5)/100;run('start();elapsed=21');if(run('spawnGuitar()')===true)spawned++;}
 assert.equal(spawned,60,'40% fewer eligible pickup opportunities');
 Math.random=()=>.9;run('start();elapsed=21;guitarSpawnIn=0;tickGuitar(0)');assert.ok(run('guitarSpawnIn>=24'),'Failed chance waits full interval, not a one-second retry');
 Math.random=()=>.1;run('start();elapsed=21;spawnPlatformStep(W+30,330,false);addEnemy("skeleton",W+60,330)');assert.equal(run('spawnGuitar()'),false,'Do not overlap a platform enemy');
}finally{Math.random=originalRandom;}
run('start();addEnemy("skeleton",500);defeatEnemy(objects[0])');assert.ok(run("objects.filter(o=>o.kind==='blueNote').every(o=>o.w===24&&o.h===32)"),'Note burst is twice as large');
run('tickGuitarEffects(.8,0)');assert.equal(run("objects.filter(o=>o.kind==='blueNote').length"),7,'Burst remains visible longer');
console.log('Passed: enemy-stage unlock, 40% reduced opportunities, platform pickup placement/clearance and larger lasting note burst.');
for(const surface of [432,330]) {
 run(`start();addEnemy('skeleton',2,${surface});defeatEnemy(objects[0]);objects[0].deathAge=2`);
 let removed=0;const corpse=run('objects[0]');corpse.el.remove=()=>removed++;
 run('tickGuitarEffects(.2,235)');
 assert.ok(removed>0,'Offscreen skull DOM sprite is removed at ground and platform height');
 assert.equal(run("objects.some(o=>o.kind==='skeleton')"),false);
}
run("start();addEnemy('monster',-40)");let orphanRemoved=0;run('objects[0]').el.remove=()=>orphanRemoved++;
run('tickGuitarEffects(0,235)');assert.equal(orphanRemoved,1,'Generic offscreen cleanup cannot orphan an enemy sprite');
console.log('Passed: offscreen defeated sprites and missed enemies leave no orphan DOM artifacts.');
try {
 for(const seconds of [0,21,30,45,50,90,300]) {
  const counts={spike:0,skeleton:0,monster:0,eye:0};
  for(let i=0;i<200;i++){Math.random=()=> (i+.5)/200;run(`start();elapsed=${seconds};spawn()`);counts[run('objects[0].kind')]++;}
  assert.ok(counts.spike>=20,'Spikes remain possible at every stage, including late game');
  if(seconds>=50)assert.deepEqual(counts,{spike:70,skeleton:seconds>=51?10:25,monster:seconds>=51?40:25,eye:80});
 }
 Math.random=()=>.9;
 run('start();elapsed=90;spawnPlatform();spawn()');assert.ok(run("objects.every(o=>o.kind!=='spike')"),'No spikes below floating platforms');
 run("start();elapsed=90;addEnemy('eye');spawn()");assert.ok(run("objects.every(o=>o.kind!=='spike')"),'Eye encounter retains its safe spacing');
}finally{Math.random=originalRandom;}
console.log('Passed: spike chance remains nonzero at all stages, late spike chance is 35%, platform and eye encounter safety preserved.');
run("start();addEnemy('eye');drawEnemy(objects[0])");
assert.match(run('objects[0].el.style.backgroundImage'),/eyeball-idle-sheet/);
assert.equal(run('objects[0].el.style.backgroundSize'),'600% 100%');
run('objects[0].age=.24;drawEnemy(objects[0])');assert.equal(run('objects[0].el.style.backgroundPosition'),'40% 0','Idle cycles through the six first-row frames');
run('moveEye(objects[0],1.4,235);drawEnemy(objects[0])');assert.match(run('objects[0].el.style.backgroundImage'),/eyeball-idle-sheet/,'Firing retains idle animation');
const eyeSize=run('objects[0].el.style.width');run('defeatEnemy(objects[0]);tickGuitarEffects(.1,0)');
assert.match(run('objects[0].el.style.backgroundImage'),/eyeball-idle-sheet/,'Fall uses same character, not second sequence');
assert.equal(run('objects[0].el.style.width'),eyeSize,'Death preserves sprite scale');
console.log('Passed: six-frame eye idle animation remains active during firing and falling death, with unchanged scale.');
run('start();elapsed=1000');assert.equal(run('batsUnlocked()'),false);
run("elapsed=60;addEnemy('eye');elapsed=89.99");assert.equal(run('batsUnlocked()'),false);
run("addEnemy('eye');elapsed=90");assert.equal(run('batsUnlocked()'),true);
assert.equal(run('firstEyeAt'),60,'Later eyes do not reset the bat unlock');
run('start()');assert.equal(run('firstEyeAt'),null);
try {
 for(let variant=0;variant<3;variant++){
  Math.random=()=> (variant+.5)/3;
  run("start();elapsed=90;firstEyeAt=60;spawn()");
  assert.equal(run('objects[0].kind'),'bat');assert.equal(run('objects[0].variant'),variant);
  run("addEnemy('bat');spawn()");assert.equal(run("objects.filter(o=>o.kind==='bat').length"),1);
  assert.equal(run('spawnPlatform()'),false,'No platforms during bat encounter');
  run('moveBat(objects[0],1);drawEnemy(objects[0])');assert.equal(run('objects[0].batState'),'hang');
  for(let k=0;k<200&&run('objects[0].batState')==='hang';k++)run('moveBat(objects[0],.016)');run('drawEnemy(objects[0])');assert.match(run('objects[0].el.style.backgroundImage'),/release/);
  run('moveBat(objects[0],.56);drawEnemy(objects[0])');assert.equal(run('objects[0].batState'),'fly');
  run('objects[0].x=PX+20;y=FLOOR-SIZE-90;moveBat(objects[0],0);update(0)');
  assert.equal(run('state'),'playing','Jump clears low bat pass');
  run('y=FLOOR-SIZE;update(0)');assert.equal(run('state'),'dying','Grounded contact is dangerous');
  run("start();addEnemy('bat');objects[0].batState='fly';objects[0].x=PX+200;moveBat(objects[0],0);collectGuitar();tickGuitar(0)");
  assert.ok(run("objects.some(o=>o.kind==='frost')"),'Guitar targets bat');
  for(let step=0;step<30&&!run('objects[0].defeated');step++)run('tickGuitarEffects(.02,0)');
  assert.equal(run('objects[0].defeated'),true,'Frost kills bat');
  run('tickGuitarEffects(.1,0)');assert.match(run('objects[0].el.style.backgroundImage'),new RegExp(`bat-${variant}-death`));
  run("addEnemy('bat')");assert.equal(run("objects.filter(o=>o.kind==='bat').length"),1,'Death must finish before another bat');
  run('tickGuitarEffects(1.1,0)');assert.equal(run("objects.some(o=>o.kind==='bat')"),false);
 }
}finally{Math.random=originalRandom;}
for(let variant=0;variant<3;variant++)for(const state of ['hang','release','fly','death'])assert.ok(fs.existsSync(__dirname+`/../web/games/synthesia/assets/bat-${variant}-${state}-sheet.png`));
console.log('Passed: actual first-eye +30s unlock, three bat variants, single bat, hang/release/fly states, safe jump, grounded collision, guitar hit and one-shot death.');
run("start();addEnemy('eye')");assert.equal(run('objects[0].el.style.transform'),'scaleX(1)');
const batCalls=[];context.GameAudio.effect=name=>batCalls.push(name);
run("start();music=true;addEnemy('bat');moveBat(objects[0],1)");
assert.equal(run('objects[0].y'),4);assert.equal(batCalls.length,0);
for(let k=0;k<200&&run('objects[0].batState')==='hang';k++)run('moveBat(objects[0],.016)');run('moveBat(objects[0],.41)');
assert.equal(batCalls.length,1);assert.equal(run('objects[0].batState'),'fly');
assert.ok(run('objects[0].y>390'),'Quick drop reaches a jumpable low flight path');
for(let i=0;i<30;i++)run('batSqueak()');
assert.ok(batCalls.every((name,i)=>/^bat[0-4]$/.test(name)&&(!i||name!==batCalls[i-1])));
run('music=false;batSqueak()');assert.equal(batCalls.length,31,'Mute suppresses squeak');
try{
 const counts={bat:0,eye:0,spike:0,skeleton:0,monster:0};
 for(let i=0;i<200;i++){
  Math.random=()=> (i+.5)/200;
  run('start();elapsed=90;firstEyeAt=60;batIntroduced=true;spawn()');counts[run('objects[0].kind')]++;
 }
 assert.deepEqual(counts,{bat:50,eye:40,spike:70,skeleton:10,monster:30});
}finally{Math.random=originalRandom;}
for(let i=0;i<5;i++)assert.ok(fs.existsSync(__dirname+`/../web/games/synthesia/assets/bat-squeak-${i}.mp3`));
console.log('Passed: eye facing, longer ceiling hang, rapid descent, one randomized squeak per drop, mute and equal bat/eye odds.');
run("start();addEnemy('bat');moveBat(objects[0],10,0)");
assert.equal(run('objects[0].batState'),'hang','Elapsed time alone cannot trigger the dive');
assert.equal(run('objects[0].x'),882);
for(const speed of [235,400,800]){
 run(`start();addEnemy('bat');moveBat(objects[0],.1,${speed})`);
 assert.equal(run('objects[0].x'),882-Math.min(speed,(882-(105+46)-320)/1.5)*.1,'Hanging bat approaches without freezing');
 for(let i=0;i<200&&run('objects[0].batState')==='hang';i++)run(`moveBat(objects[0],.016,${speed})`);
 assert.equal(run('objects[0].batState'),'release');
 assert.ok(run('objects[0].visibleHang>=1.5'),'Full hanging pose is visible for at least 1.5 seconds');
 assert.ok(run('objects[0].x-(PX+46)<=BAT_TRIGGER_DISTANCE'));
 for(let i=0;i<25;i++)run(`moveBat(objects[0],.016,${speed})`);
 assert.equal(run('objects[0].batState'),'fly');
 assert.ok(run('(objects[0].x-(PX+46))/330>.7'),'At least .9s clearance after the dive, including fast game speeds');
}
console.log('Passed: world-speed ceiling scrolling, proximity instead of timer, and high-speed dive reaction space.');
