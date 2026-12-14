const form = document.querySelector('form');
const statusLine = document.querySelector('[role=status]');
let deckKey;
navigator.serviceWorker?.addEventListener('message', event => {
  if(event.source?.scriptURL === new URL('./worker.js', location.href).href && event.data === 'deck-key') event.ports[0]?.postMessage(deckKey);
});
form.onsubmit = async event => {
  event.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    statusLine.textContent = 'Opening…';
    const {salt} = await (await fetch('settings.json?v=abyaudit-2', {cache:'no-store'})).json();
    const material = await crypto.subtle.importKey('raw',new TextEncoder().encode(form.pw.value.trim()),'PBKDF2',false,['deriveKey']);
    deckKey = await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:310000,salt:Uint8Array.from(salt.match(/../g),x=>parseInt(x,16))},material,{name:'AES-GCM',length:256},false,['decrypt']);
    let useWorker = false;
    if (navigator.serviceWorker?.register) {
      try {
        await Promise.race([
          (async () => {
            await navigator.serviceWorker.register('./worker.js');
            await navigator.serviceWorker.ready;
            if (!navigator.serviceWorker.controller) await new Promise(resolve =>
              navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
          })(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Worker unavailable')), 5000))
        ]);
        useWorker = !!navigator.serviceWorker.controller;
      } catch { /* Use the in-page player when registration is restricted. */ }
    }
    if (useWorker) {
      const test = await fetch('./deck/index.html');
      if(test.status === 403) throw new Error('Check the password and try again.');
      if(!test.ok) throw new Error('The presentation could not load. Please try again.');
    } else {
      await prepareMobilePlayer(deckKey, message => { statusLine.textContent = message; });
    }
    form.reset();
    const frame=document.createElement('iframe');
    frame.title='Aby UX presentation';
    frame.allow='autoplay; fullscreen';
    frame.allowFullscreen=true;
    frame.src=useWorker ? './deck/index.html' : './mobile.html';
    frame.onload=()=>frame.contentWindow.focus();
    document.querySelector('main').hidden=true;
    document.body.append(frame);
  } catch(error) {
    deckKey=undefined;
    statusLine.textContent=error.message;
  } finally {button.disabled=false;}
};
