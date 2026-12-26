/* OFFTune Business Desk · keeps the app itself on the device, so it opens without waiting for the network, and wakes the
   device when a reminder call is due and the app is closed. Business data never goes in here: every /api/ call goes to the server.
   The wake-up itself carries no text. What to remember is read from the app with this device's own sign-in. */
const SHELL=null;   // filled in by tools/build.mjs: {v:"version",files:["/","/a/desk....js",...]}
const STORE=SHELL&&"desk-"+SHELL.v;
async function keepShell(){
  const c=await caches.open(STORE);
  await Promise.all(SHELL.files.map(async f=>{
    const r=await fetch(f,{cache:"reload"}),page=/text\/html/.test(r.headers.get("content-type")||"");
    if(!r.ok||r.redirected||page!==(f==="/")||page&&!(await r.clone().text()).includes(SHELL.v))throw new Error("Not ready: "+f);
    await c.put(f,r);
  }));
}
addEventListener("install",e=>e.waitUntil((SHELL?keepShell():Promise.resolve()).then(()=>skipWaiting())));
addEventListener("activate",e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith("desk-")&&k!==STORE)await caches.delete(k);await clients.claim();})()));
addEventListener("fetch",e=>{
  if(!SHELL||e.request.method!=="GET")return;const u=new URL(e.request.url);if(u.origin!==location.origin)return;
  const f=e.request.mode==="navigate"?u.pathname==="/"?"/":"":u.pathname;if(!f||!SHELL.files.includes(f))return;
  e.respondWith(caches.match(f,{cacheName:STORE}).then(r=>r||fetch(e.request)));
});
const windows=()=>clients.matchAll({type:"window",includeUncontrolled:true});
addEventListener("push",e=>e.waitUntil((async()=>{
  let list=[];try{const r=await fetch("/api/reminders?ringing=1",{credentials:"include",cache:"no-store"});if(r.ok)list=await r.json();}catch{}
  const open=await windows();open.forEach(w=>w.postMessage({ring:true}));
  if(open.some(w=>w.visibilityState==="visible"))return;             // the open screen rings by itself
  const first=list[0];
  await registration.showNotification(list.length>1?`${list.length} reminders are calling`:"Reminder call",{
    body:first?list.slice(0,4).map(r=>r.title).join("\n"):"Open OFFTune Desk to hear it.",
    tag:"offtune-ring",renotify:true,requireInteraction:true,vibrate:[500,200,500,200,900],icon:"/icon.png",badge:"/icon.png",data:{url:"/?ring=1#reminders"},
    actions:[{action:"open",title:"Answer"}]});
})()));
addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil((async()=>{
  const w=(await windows())[0];if(w){await w.focus();w.postMessage({ring:true,answer:true});}else await clients.openWindow(e.notification.data?.url||"/");
})());});
