/* Decode ahead of contact; trim silent edges and loop sample buffers without media-element gaps. */
const GameAudio=(()=>{
 let ctx, source, current='', desired='intro', enabled=true, ready;
 const buffers={};
 const files={intro:'intro-music.mp3',game:'game-music.mp3',over:'over-music.mp3',collect:'collect.mp3',slash:'slash.mp3',chomp:'chomp.mp3',fire:'fireball-whoosh.mp3',guitarPickup:'guitar-pickup.mp3'};
 for(let i=0;i<8;i++)files['strum'+i]='guitar-strum-'+i+'.mp3';
 for(let i=0;i<5;i++)files['bat'+i]='bat-squeak-'+i+'.mp3';
 function trim(buffer,loop){
  const channels=Array.from({length:buffer.numberOfChannels},(_,c)=>buffer.getChannelData(c));
  let first=0,last=buffer.length-1;const threshold=.002;
  const audible=i=>channels.some(a=>Math.abs(a[i])>threshold);
  while(first<last&&!audible(first))first++;while(last>first&&!audible(last))last--;
  if(loop){
   // Remove sustained silent gaps in the music, not individual quiet samples.
   const gaps=[];let silence=-1;
   for(let i=first;i<=last;i++){
    if(!audible(i)){if(silence<0)silence=i;}
    else if(silence>=0){if(i-silence>buffer.sampleRate*.15)gaps.push([silence+64,i-64]);silence=-1;}
   }
   if(gaps.length){
    const total=last-first+1-gaps.reduce((n,[a,b])=>n+b-a,0),packed=ctx.createBuffer(buffer.numberOfChannels,total,buffer.sampleRate);
    channels.forEach((a,c)=>{const out=packed.getChannelData(c);let at=0,start=first;for(const [from,to] of [...gaps,[last+1,last+1]]){out.set(a.subarray(start,from),at);at+=from-start;start=to;}});
    return trim(packed,true);
   }
  }
  first=Math.max(0,first-64);last=Math.min(buffer.length-1,last+64);
  const length=last-first+1, fade=loop?Math.min(Math.floor(buffer.sampleRate*.06),Math.floor(length/4)):0;
  const out=ctx.createBuffer(buffer.numberOfChannels,length-fade,buffer.sampleRate);
  channels.forEach((a,c)=>{const b=out.getChannelData(c);b.set(a.subarray(first,first+b.length));
   for(let i=0;i<fade;i++){const t=i/fade;b[i]=a[first+length-fade+i]*(1-t)+a[first+i]*t;}
  });return out;
 }
 function init(){
  if(ready)return ready;
  if(!(window.AudioContext||window.webkitAudioContext))return Promise.resolve();
  ctx=new (window.AudioContext||window.webkitAudioContext)();
  ready=Promise.all(Object.entries(files).map(async([name,file])=>{
   try {const response=await fetch('assets/'+file);if(!response.ok)throw Error(file);buffers[name]=trim(await ctx.decodeAudioData(await response.arrayBuffer()),['intro','game','over'].includes(name));}
   catch(e){console.warn('Audio unavailable:',name);}
  })).then(play);return ready;
 }
 function stop(){if(source){source.stop();source=null;}current='';}
 function play(){
  if(!ctx||ctx.state!=='running'||!enabled||!buffers[desired])return;
  if(current===desired&&source)return;stop();
  source=ctx.createBufferSource();source.buffer=buffers[desired];source.loop=true;
  const gain=ctx.createGain();gain.gain.value=.28;source.connect(gain).connect(ctx.destination);source.start();current=desired;
 }
 function unlock(){init();if(ctx)ctx.resume().then(play).catch(()=>{});}
 function effect(name){if(!enabled||!ctx||ctx.state!=='running'||!buffers[name])return;
  const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=buffers[name];g.gain.value=.7;s.connect(g).connect(ctx.destination);s.start();
 }
 init();
 return {unlock,effect,stop,setMusic(on,name){enabled=on;desired=name;if(!on)stop();else play();}};
})();
