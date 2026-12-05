// Fit the stage around the real header, description and controls, including wrapping.
(()=>{
 const stage=document.getElementById('stage');let pending=false;
 function fit(){pending=false;const body=document.body,style=getComputedStyle(body),gap=parseFloat(style.rowGap)||0;
  const other=[...body.children].filter(el=>el!==stage&&!['SCRIPT','AUDIO'].includes(el.tagName)&&getComputedStyle(el).display!=='none');
  const used=other.reduce((sum,el)=>sum+el.getBoundingClientRect().height,0)+gap*other.length+parseFloat(style.paddingBottom||0);
  const available=Math.max(80,window.innerHeight-used-4);
  stage.style.width=Math.floor(Math.min(920,window.innerWidth-24,available*.94*818/497))+'px';
 }
 function queue(){if(!pending){pending=true;requestAnimationFrame(fit)}}
 const observer=new ResizeObserver(queue);
 for(const el of document.querySelectorAll('header,.game-note,.music-credit,.settings,#micStatus'))observer.observe(el);
 window.addEventListener('resize',queue);document.fonts.ready.then(queue);queue();
})();
