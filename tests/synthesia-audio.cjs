const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
let starts=0,stops=0;const played=[];
function buffer(n){const data=new Float32Array(n);return {numberOfChannels:1,length:n,sampleRate:1000,getChannelData(){return data}};}
class AudioContext{
 state='running';destination={};
 createBuffer(c,n){return buffer(n)}
 decodeAudioData(){const b=buffer(1000);b.getChannelData().fill(.5,100,400);b.getChannelData().fill(.5,650,900);return Promise.resolve(b)}
 createBufferSource(){return {connect(){return {connect(){}}},start(){starts++;played.push(this.buffer.length)},stop(){stops++}}}
 createGain(){return {gain:{},connect(){}}}resume(){return Promise.resolve()}
}
(async()=>{const ctx=vm.createContext({window:{AudioContext},fetch:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)}),console});vm.runInContext(fs.readFileSync(__dirname+'/../web/games/synthesia/audio.js','utf8'),ctx);await new Promise(r=>setImmediate(r));
assert.equal(starts,1);assert.ok(played[0]<1000,'Music removes silence and overlaps loop seam');
vm.runInContext("GameAudio.setMusic(true,'intro')",ctx);assert.equal(starts,1,'No duplicate music source');
vm.runInContext("GameAudio.setMusic(true,'game');GameAudio.effect('slash')",ctx);assert.equal(starts,3);assert.equal(stops,1);
vm.runInContext("GameAudio.setMusic(false,'game');GameAudio.effect('chomp')",ctx);assert.equal(starts,3,'Mute silences effects');assert.equal(stops,2);
vm.runInContext("GameAudio.setMusic(true,'game');GameAudio.effect('fire')",ctx);assert.equal(starts,5,'Fire buffer loads and plays');
vm.runInContext("for(let i=0;i<8;i++)GameAudio.effect('strum'+i)",ctx);assert.equal(starts,13,'All eight single-strum buffers play');
console.log('Passed: audio trimming, gap removal, loop switching, immediate effects and mute.');})();
