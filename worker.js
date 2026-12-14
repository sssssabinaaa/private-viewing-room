const root = self.registration.scope;
const base = new URL('deck/',root).href;
const keys = new Map();
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(clients.claim()));
async function getKey(event) {
  let client = event.clientId && await clients.get(event.clientId);
  if (client?.url?.startsWith(base) && keys.has(client.id)) return keys.get(client.id);
  const all = await clients.matchAll({type:'window',includeUncontrolled:true});
  const owners = all.filter(c => c.url === root || c.url === root+'index.html');
  if(client) owners.sort((a,b)=>Number(b.id===client.id)-Number(a.id===client.id));
  for(const owner of owners){
    const channel=new MessageChannel();
    const key=await new Promise(resolve=>{
      const timer=setTimeout(()=>resolve(null),1200);
      channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data)};
      owner.postMessage('deck-key',[channel.port2]);
    });
    channel.port1.close();
    if(key){if(event.resultingClientId)keys.set(event.resultingClientId,key);return key}
  }
}
const types={html:'text/html;charset=utf-8',js:'text/javascript',jsonp:'text/javascript',mjs:'text/javascript',json:'application/json',css:'text/css',svg:'image/svg+xml',png:'image/png',jpeg:'image/jpeg',jpg:'image/jpeg',pdf:'application/pdf',mp4:'video/mp4',mov:'video/mp4',wasm:'application/wasm',woff2:'font/woff2'};
async function serve(event){
  const rel=decodeURIComponent(new URL(event.request.url).pathname.slice(new URL(base).pathname.length)).normalize('NFC')||'index.html';
  const key=await getKey(event);
  if(!key)return new Response('Locked',{status:403});
  const name=new TextEncoder().encode(rel);
  const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',name)),v=>v.toString(16).padStart(2,'0')).join('');
  const response=await fetch(new URL('data/'+id+(rel === 'assets/player/main.js' ? '?v=navigation-1' : '?v=abyaudit-2'),root));
  if(!response.ok)return new Response('Missing asset',{status:404});
  const data=new Uint8Array(await response.arrayBuffer());
  let plain;
  try{plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12),additionalData:name},key,data.subarray(12)))}catch{return new Response('Locked',{status:403})}
  const h={'Content-Type':types[rel.split('.').pop()]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
  const range=event.request.headers.get('range')?.match(/^bytes=(\d*)-(\d*)$/);
  if(range){
    const start=range[1]?Number(range[1]):Math.max(0,plain.length-Number(range[2]));
    const end=range[1]&&range[2]?Math.min(Number(range[2]),plain.length-1):plain.length-1;
    if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+plain.length}});
    h['Content-Range']='bytes '+start+'-'+end+'/'+plain.length;
    h['Content-Length']=String(end-start+1);
    return new Response(plain.subarray(start,end+1),{status:206,headers:h});
  }
  h['Content-Length']=String(plain.length);
  return new Response(plain,{headers:h});
}
self.addEventListener('fetch',event=>{if(event.request.url.startsWith(base))event.respondWith(serve(event))});
