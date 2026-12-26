/* OFFTune Business Desk · wakes this device when a reminder call is due and the app is closed.
   The wake-up itself carries no text. What to remember is read from the app with this device's own sign-in. */
addEventListener("install",()=>skipWaiting());
addEventListener("activate",e=>e.waitUntil(clients.claim()));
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
