const $=q=>document.querySelector(q),form=$('form'),statusLine=$('[role=status]'),nav=$('nav');
const comparisonIndex=10, lastIndex=comparisonIndex+1, total=lastIndex+1;
let index=0,frame,demo,timer,touch,busy=false;
function controls(){
 nav.classList.remove('quiet');clearTimeout(timer);
 if(index!==comparisonIndex)timer=setTimeout(()=>nav.classList.add('quiet'),1900)
}
function move(n){
 if(n<0||n>lastIndex||!frame?.contentWindow.deck?.script)return;
 const show=n===comparisonIndex;
 const player=frame.contentWindow.deck;
 if(!show){frame.hidden=false; const slide=n<comparisonIndex?n+1:n; player.jumpToSlide(slide,window.autoPlaySlides[slide-1])}
 else frame.contentDocument.querySelectorAll('video').forEach(v=>v.pause());
 index=n;
 document.body.classList.toggle('demo',show);
 frame.hidden=show;
 if(show){
  demo=document.createElement('iframe');demo.id='comparison';demo.title='Interactive color comparison';
  demo.srcdoc=window.comparisonMarkup;
  demo.onload=()=>{demo.contentWindow.focus();demo.contentWindow.addEventListener('keydown',key)};
  document.body.append(demo)
 }else{demo?.remove();demo=null;frame.contentWindow.focus()}
 $('#count').textContent=(show?'Interactive · ':'')+(n+1)+' / '+total;
 $('#prev').disabled=n===0;$('#next').disabled=n===lastIndex;
 controls()
}
function key(e){
 if(!frame||e.altKey||e.metaKey||e.ctrlKey)return;
 if(index===comparisonIndex&&['ArrowLeft','ArrowRight',' ','Escape'].includes(e.key))return;
 if(e.target.closest?.('input,select,button')&&e.key===' ')return;
 const action={ArrowLeft:index-1,ArrowRight:index+1,PageUp:index-1,PageDown:index+1,' ':index+1,Home:0,End:lastIndex};
 if(Object.hasOwn(action,e.key)){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)move(action[e.key])}
}
window.handleDeck=e=>{
 if(index===comparisonIndex)return;
 if(e.type==='keydown')return key(e);
 if(e.type==='mousemove'||e.type==='pointerdown'){controls();return}
 e.stopImmediatePropagation();
 if(e.type==='touchstart'){touch=e.touches[0].clientX;return}
 if(e.type==='touchend'){e.preventDefault();let x=e.changedTouches[0].clientX;move(index+(Math.abs(x-touch)>35?Math.sign(touch-x):x<innerWidth*.25?-1:1));return}
 if(e.type==='click'){e.preventDefault();move(index+(e.clientX<innerWidth*.25?-1:1))}
};
window.addEventListener('keydown',key);
$('#prev').onclick=()=>move(index-1);$('#next').onclick=()=>move(index+1);
if(!document.fullscreenEnabled)$('#full').hidden=true;
$('#full').onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();(index===comparisonIndex?demo:frame).contentWindow.focus()};
form.onsubmit=async e=>{
 e.preventDefault();if(busy)return;busy=true;form.querySelector('button').disabled=true;
 try{
  statusLine.textContent='Opening…';
  const {salt}=await (await fetch('settings.json',{cache:'no-store'})).json();
  const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(form.pw.value.trim()),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:310000,salt:Uint8Array.from(salt.match(/../g),x=>parseInt(x,16))},material,{name:'AES-GCM',length:256},false,['decrypt']);
  await prepareMobilePlayer(key,msg=>statusLine.textContent=msg);
  form.reset();
  frame=document.createElement('iframe');frame.title='Show Creation Prompts';frame.allow='autoplay; fullscreen';frame.src='mobile.html';
  document.body.append(frame);
  for(let i=0;i<300;i++){
   if(frame.contentWindow.deck?.currentSlideIndex===0)break;
   await new Promise(r=>setTimeout(r,50))
  }
  if(frame.contentWindow.deck?.currentSlideIndex!==0)throw Error('Unable to open the slides. Please reload and try again.');
  $('main').hidden=true;nav.hidden=false;$('#prev').disabled=true;$('#count').textContent='1 / '+total;frame.contentWindow.focus();controls()
 }catch(err){frame?.remove();frame=null;statusLine.textContent=err.message}
 finally{busy=false;form.querySelector('button').disabled=false}
}
