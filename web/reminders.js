/* OFFTune Business Desk · Reminders that ring like a phone call, twice on the day.
   At its time the app rings, the person answers, and a voice says what to do. All times are Indian time. */
"use strict";
const TONES=[["bling","Bling"],["bell","Bell"],["phone","Phone"],["soft","Soft"]],RING_LANG=[["bn","Bangla"],["hi","Hindi"],["en","English"]];
const ringPref=()=>({tone:"bling",lang:"bn",voice:"natural",vol:.8,...(prefs.ring||{})});
const setRing=change=>setPref({ring:{...ringPref(),...change}});
const nowIST=()=>new Date(Date.now()+198e5).toISOString().slice(0,16);
const clock=t=>{const [h,m]=t.split(":").map(Number);return `${h%12||12}:${String(m).padStart(2,"0")} ${h<12?"am":"pm"}`;};
const addMin=(t,n)=>{const m=Math.min(1439,Math.max(0,Number(t.slice(0,2))*60+Number(t.slice(3,5))+n));return `${String(m/60|0).padStart(2,"0")}:${String(m%60).padStart(2,"0")}`;};
/* The same rule as on the server: two hours later, not past nine in the evening, at least fifteen minutes apart. */
const secondTime=t=>{const n=addMin(t,120),x=n>"21:00"?"21:00":n;return x<addMin(t,15)?addMin(t,15):x;};
const settled=r=>r.done||r.payment?.settled;
/* The call that should ring now, as [time, first/second/later]. */
function callNow(r,now=nowIST()){if(settled(r))return null;const C=[];if(!r.heard2){C.push([`${r.day}T${r.time2}`,2]);if(!r.heard1)C.push([`${r.day}T${r.time1}`,1]);}if(r.later_at)C.push([r.later_at,3]);return C.filter(([at])=>at<=now&&at.slice(0,10)===now.slice(0,10)).sort((a,b)=>b[0].localeCompare(a[0]))[0]||null;}
function nextCall(r,now=nowIST()){if(settled(r))return "";return [r.later_at,!r.heard1&&!r.heard2&&`${r.day}T${r.time1}`,!r.heard2&&`${r.day}T${r.time2}`].filter(x=>x&&x>now).sort()[0]||"";}

/* ---------- Sound: made here, note by note ---------- */
const bellBox={ctx:null,out:null,stop:null,call:null,rung:new Set(),src:null,run:0,id:Math.random().toString(36).slice(2)};
try{bellBox.rung=new Set(JSON.parse(sessionStorage.getItem("offtune-rung")||"[]"));}catch{}
function audio(){try{bellBox.ctx=bellBox.ctx||new (window.AudioContext||window.webkitAudioContext)();if(bellBox.ctx.state==="suspended")bellBox.ctx.resume().catch(()=>{});}catch{}return bellBox.ctx;}
/* Browsers allow sound only after the first touch of the page, so the very first one opens the way. */
for(const k of ["pointerdown","keydown"])addEventListener(k,()=>audio(),{capture:true,passive:true});
function strike(c,out,at,f,len,vol,parts=[[1,1]]){for(const [m,v] of parts){const o=c.createOscillator(),g=c.createGain();o.frequency.value=f*m;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(vol*v,at+.006);g.gain.exponentialRampToValueAtTime(.0001,at+len/Math.sqrt(m));o.connect(g).connect(out);o.start(at);o.stop(at+len+.05);}}
const RINGS={
  bling:[2.6,(c,o,t)=>{for(const s of [0,.78])[1318.5,1661.2,1975.5,2637].forEach((f,i)=>strike(c,o,t+s+i*.085,f,1.1,.2,[[1,1],[2.76,.22],[2,.12]]));strike(c,o,t+1.16,3951,.8,.06);strike(c,o,t+1.26,5274,.7,.04);}],
  bell:[2.8,(c,o,t)=>{for(const s of [0,.52])strike(c,o,t+s,880,1.9,.24,[[1,1],[2,.5],[2.4,.32],[3,.24],[4.2,.12]]);}],
  phone:[3,(c,o,t)=>{for(const s of [0,.62]){const g=c.createGain(),trem=c.createOscillator(),d=c.createGain();g.gain.setValueAtTime(0,t+s);g.gain.linearRampToValueAtTime(.16,t+s+.02);g.gain.setValueAtTime(.16,t+s+.4);g.gain.linearRampToValueAtTime(0,t+s+.43);trem.frequency.value=22;d.gain.value=.07;trem.connect(d).connect(g.gain);for(const f of [640,812]){const x=c.createOscillator();x.type="triangle";x.frequency.value=f;x.connect(g);x.start(t+s);x.stop(t+s+.45);}trem.start(t+s);trem.stop(t+s+.45);g.connect(o);}}],
  soft:[3.2,(c,o,t)=>[523.3,659.3,784,1046.5,784].forEach((f,i)=>strike(c,o,t+i*.19,f,.9,.26,[[1,1],[4,.1]]))]
};
function playRing(name,cycles){hushRing();const c=audio();if(!c)return;const o=c.createGain(),[len,play]=RINGS[name]||RINGS.bling;o.gain.value=ringPref().vol;o.connect(c.destination);const from=c.currentTime+.06;for(let i=0;i<cycles;i++)play(c,o,from+i*len);bellBox.stop=()=>{try{o.gain.cancelScheduledValues(0);o.gain.setTargetAtTime(0,c.currentTime,.03);setTimeout(()=>o.disconnect(),200);}catch{}};}
function hushRing(){bellBox.stop?.();bellBox.stop=null;}

/* ---------- Voice ---------- */
const firstName=()=>String(state.user?.name||"").trim().split(/\s+/)[0];
function sayText(list,n,lang){
  const f=firstName(),money=r=>r.payment?.balance!==undefined&&num(r.payment.balance)>0?Math.round(num(r.payment.balance)):0,mine=r=>!r.by||r.by_id===r.for_id,end=s=>s.trim().replace(/[.।!?]*$/,"");
  const BN={2:"দুটো",3:"তিনটে",4:"চারটে",5:"পাঁচটা"},HI={2:"दो",3:"तीन",4:"चार",5:"पाँच"},T={
    bn:{item:r=>`${end(r.title)}। ${mine(r)?"":`${r.by} তোমাকে এটা দিয়েছে। `}${money(r)?`বাকি আছে ${money(r)} টাকা। `:""}${r.note?end(r.note)+"। ":""}`,join:["প্রথমে, ","তারপর, "],
      open:k=>n===2?`${f}, আবার মনে করিয়ে দিচ্ছি। আজকে তোমার ${k>1?`এই ${BN[k]||k+"টা"} কাজ`:"এটা"} করার কথা। `:n===3?`${f}, তুমি একটু পরে মনে করাতে বলেছিলে। `:`হ্যালো ${f}! চলো, আজকে তোমার ${k>1?BN[k]||k+"টা":"একটা"} কাজ আছে। `,close:n===1?"তুমি মনে করে করে নিও।":"এখনও না হয়ে থাকলে, এখনই করে নিও।"},
    hi:{item:r=>`${end(r.title)}। ${mine(r)?"":`${r.by} ने तुम्हें यह दिया है। `}${money(r)?`${money(r)} रुपये बाकी हैं। `:""}${r.note?end(r.note)+"। ":""}`,join:["पहले, ","फिर, "],
      open:k=>n===2?`${f}, फिर से याद दिला रहा हूँ। आज तुम्हें ${k>1?`ये ${HI[k]||k} काम`:"यह काम"} करना है। `:n===3?`${f}, तुमने थोड़ी देर बाद याद दिलाने को कहा था। `:`हैलो ${f}! चलो, आज तुम्हें ${k>1?`${HI[k]||k} काम करने हैं`:"एक काम करना है"}। `,close:n===1?"याद से कर लेना।":"अभी तक नहीं हुआ, तो अभी कर लो।"},
    en:{item:r=>`${end(r.title)}. ${mine(r)?"":`${r.by} gave you this. `}${money(r)?`${money(r)} rupees are still to come. `:""}${r.note?end(r.note)+". ":""}`,join:["First, ","Then, "],
      open:k=>n===2?`${f}, a second reminder. Today you wanted to do ${k>1?`these ${k} things`:"this"}. `:n===3?`${f}, you asked me to call again. `:`Hello ${f}! You have ${k>1?`${k} things`:"one thing"} to do today. `,close:n===1?"Please remember to do it.":"If it is not done yet, please do it now."}}[lang];
  const L=list.slice(0,5);return (T.open(list.length)+L.map((r,i)=>(L.length>1?T.join[i?1:0]:"")+T.item(r)).join("")+T.close).replace(/\s+/g," ");
}
const natural=text=>ringPref().voice==="natural"?rawApi("/api/reminders/voice",{method:"POST",body:JSON.stringify({text})}).then(r=>r.audio?Uint8Array.from(atob(r.audio),c=>c.charCodeAt(0)).buffer:null).catch(()=>null):Promise.resolve(null);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
/* The natural voice if it arrives in time, otherwise the voice of this device. */
async function speakCall(list,n,ready,onState){
  const run=++bellBox.run,ok=()=>run===bellBox.run;onState("wait");
  const wav=await Promise.race([ready,wait(7000).then(()=>null)]);if(!ok())return;
  if(wav){try{const c=audio(),buf=await c.decodeAudioData(wav.slice(0));if(!ok())return;await new Promise(done=>{const s=c.createBufferSource(),g=c.createGain();g.gain.value=Math.max(.35,ringPref().vol);s.buffer=buf;s.connect(g).connect(c.destination);s.onended=done;bellBox.src=s;onState("talk");s.start();});bellBox.src=null;if(ok())onState("end");return;}catch{bellBox.src=null;}}
  const S=window.speechSynthesis;if(!S)return onState("mute");
  let V=S.getVoices();if(!V.length){await wait(350);V=S.getVoices();}if(!ok())return;
  const find=l=>{const v=V.filter(x=>x.lang.toLowerCase().startsWith(l));return v.find(x=>/[-_]in/i.test(x.lang))||v[0];},want=ringPref().lang,lang=find(want)?want:"en",v=find(lang);if(!v)return onState("mute");
  const u=new SpeechSynthesisUtterance(sayText(list,n,lang));u.voice=v;u.lang=v.lang;u.rate=.96;u.volume=Math.max(.35,ringPref().vol);
  await new Promise(done=>{const t=setTimeout(done,60000);u.onend=u.onerror=()=>{clearTimeout(t);done();};S.cancel();S.speak(u);onState("talk");});if(ok())onState("end");
}
function hushVoice(){bellBox.run++;try{bellBox.src?.stop();}catch{}bellBox.src=null;try{window.speechSynthesis?.cancel();}catch{}}

/* ---------- The call ---------- */
const callBox=()=>$("#ring")||(()=>{const n=document.createElement("div");n.id="ring";document.body.append(n);return n;})();
const payLine=r=>r.payment?`${esc(r.payment.student)} · ${esc(r.payment.label)}${r.payment.balance!==undefined?` · ${inr(r.payment.balance)} left`:""}`:"";
let titleTimer=0,realTitle="";
function flashTitle(on){clearInterval(titleTimer);if(on){realTitle=realTitle||document.title;let k=0;titleTimer=setInterval(()=>{document.title=k++%2?realTitle:"Reminder is calling";},900);}else if(realTitle){document.title=realTitle;realTitle="";}}
function startCall(list,n,test=false){
  endCall();$("#ring-miss")?.remove();const c=bellBox.call={list,n,test,phase:"ring",done:new Set(),ready:natural(sayText(list,n,ringPref().lang))},b=callBox();
  b.innerHTML=`<section class="rc" role="alertdialog" aria-modal="true" aria-labelledby="rc-t"><i class="rz" aria-hidden="true"><i class="a"></i></i><span class="rc-b">${ic("bell")}</span><p>${test?"Test call":n===2?"Second reminder call":n===3?"You asked me to call again":"Reminder call"}</p><h2 id="rc-t">${esc(list.length>1?`${list.length} things to do today`:list[0].title)}</h2><small>${list.length===1?payLine(list[0]):esc(list.map(r=>r.title).slice(0,3).join(", "))}</small><div class="rc-a">${ub("Later","ringLater:10","")}<button type="button" class="b p rc-go" data-u="ringAnswer">${ic("phone")}<span>Answer</span></button></div><em data-mute hidden>Sound is off until you press the page once.</em></section>`;
  b.className="on";$(".rc-go",b).focus({preventScroll:true});playRing(ringPref().tone,18);try{navigator.vibrate?.([500,200,500,200,900,600,500,200,500]);}catch{}
  setTimeout(()=>{if(bellBox.call===c&&c.phase==="ring"&&bellBox.ctx?.state!=="running")$("[data-mute]",b).hidden=false;},700);
  flashTitle(true);c.timer=setTimeout(()=>{if(bellBox.call===c&&c.phase==="ring"){endCall();missed();}},45000);
  if(document.hidden&&!test)navigator.serviceWorker?.getRegistration?.().then(r=>{if(r&&Notification.permission==="granted")r.showNotification("Reminder call",{body:list.map(x=>x.title).slice(0,4).join("\n"),tag:"offtune-ring",requireInteraction:true,icon:"/icon.png",data:{url:"/#reminders"}});}).catch(()=>{});
}
function endCall(){const c=bellBox.call;bellBox.call=null;clearTimeout(c?.timer);hushRing();hushVoice();flashTitle(false);try{navigator.vibrate?.(0);}catch{}const b=$("#ring");if(b){b.className="";b.innerHTML="";}}
function talkBox(){
  const c=bellBox.call,b=callBox();if(!c)return;const left=c.list.filter(r=>!c.done.has(r.id)),again=c.n===1&&left.some(r=>!r.heard2);
  b.innerHTML=`<section class="rc talk" role="dialog" aria-modal="true" aria-labelledby="rc-t"><header><span class="dex-m" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><h2 id="rc-t">${left.length?`To do today, ${esc(firstName())}`:"All done. Well done!"}</h2>${iconBtn("x","Close",'data-u="ringClose"')}</header>
    <ul>${c.list.map(r=>`<li class="${c.done.has(r.id)?"ok":""}"><span><strong>${esc(r.title)}</strong>${r.payment?`<small>${payLine(r)}</small>`:""}${r.note?`<small>${esc(r.note)}</small>`:""}${r.by&&r.by_id!==r.for_id?`<small>From ${esc(r.by)}</small>`:""}</span><span class="row">${r.payment?.phone?`<a class="ib" href="tel:${esc(r.payment.phone)}" aria-label="Call ${esc(r.payment.student)}" title="Call ${esc(r.payment.student)}">${ic("phone")}</a>`:""}${c.done.has(r.id)?tag("Done","ok"):ub("Done",`ringDone:${r.id}`,"s","check")}</span></li>`).join("")}</ul>
    ${left.length?`<p class="hint">${again?`I will call once more at ${clock(left.map(r=>r.time2).sort()[0])}, unless you mark it done.`:"This was the last call for today."}</p>`:""}
    <footer>${left.length?`<span class="row"><small>Call me again in</small>${[["10","10 min"],["30","30 min"],["60","1 hour"]].map(([m,l])=>ub(l,`ringLater:${m}`,"s")).join("")}</span>`:""}<span class="row">${ub("Hear it again","ringAgain","s","undo")}${ub("OK","ringClose","s p")}</span></footer></section>`;b.className="on";
}
const ringSpeak=()=>{const c=bellBox.call;if(!c)return;speakCall(c.list,c.n,c.ready,s=>{const m=$("#ring .dex-m");m?.classList.toggle("go",s==="talk");});};
const sendRing=(path,body)=>rawApi(path,{method:"POST",body:JSON.stringify(body)}).then(()=>ringSync()).catch(e=>toast(e.message,true));
Object.assign(ACT,{
  ringAnswer:()=>{const c=bellBox.call;if(!c||c.phase!=="ring")return;c.phase="talk";clearTimeout(c.timer);hushRing();audio();flashTitle(false);try{navigator.vibrate?.(0);}catch{}talkBox();ringSpeak();if(!c.test){const ids=c.list.map(r=>r.id);tellTabs(ids);sendRing("/api/reminders/answer",{ids});}},
  ringLater:m=>{const c=bellBox.call;if(!c)return;const ids=c.list.filter(r=>!c.done.has(r.id)).map(r=>r.id);endCall();if(!c.test&&ids.length){tellTabs(ids);sendRing("/api/reminders/answer",{ids,later:Number(m)});}toast(Number(m)===60?"I will call again in 1 hour":`I will call again in ${m} minutes`);},
  ringDone:id=>{const c=bellBox.call;id=Number(id);if(!c)return;c.done.add(id);talkBox();if(!c.test)post("/api/reminders/done",{id}).then(()=>ringSync()).catch(e=>{c.done.delete(id);toast(e.message,true);});if(c.done.size===c.list.length)setTimeout(()=>{if(bellBox.call===c)endCall();},1800);},
  ringAgain:()=>{hushVoice();ringSpeak();},ringClose:()=>endCall(),
  ringMissed:()=>{const due=dueCalls();$("#ring-miss")?.remove();if(due.length){startCall(due.map(d=>d.r),due[0].n);ACT.ringAnswer();}else navigate("reminders");},
  ringHide:()=>{$("#ring-miss")?.remove();bellBox.hidMiss=true;}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&bellBox.call){e.stopImmediatePropagation();e.preventDefault();bellBox.call.phase==="ring"?ACT.ringLater("10"):endCall();}},true);
/* Not answered: a quiet line stays on top until it is heard. */
function missed(){const due=dueCalls().filter(d=>bellBox.rung.has(d.key));if(!due.length||bellBox.call||bellBox.hidMiss)return $("#ring-miss")?.remove();let n=$("#ring-miss");if(!n){n=document.createElement("div");n.id="ring-miss";n.setAttribute("role","status");document.body.append(n);}
  const h=`${ic("bell")}<span><b>Missed reminder call</b>${esc(due.length>1?`${due.length} things to do`:due[0].r.title)}</span>${ub("Hear it","ringMissed","s p")}${iconBtn("x","Hide",'data-u="ringHide"')}`;if(n.lastHtml!==h){n.innerHTML=h;n.lastHtml=h;}}

/* ---------- The clock ---------- */
const dueCalls=()=>{const now=nowIST();return (state.reminders||[]).filter(r=>r.mine).map(r=>{const c=callNow(r,now);return c&&{r,n:c[1],key:`${r.id}:${c[0]}`};}).filter(Boolean);};
/* Several open tabs: the one in front rings, the others stay quiet. */
function claim(keys){try{const all=JSON.parse(localStorage.getItem("offtune-ring")||"{}"),t=Date.now();for(const k in all)if(t-all[k][1]>12e4)delete all[k];if(keys.every(k=>all[k]&&all[k][0]!==bellBox.id))return false;keys.forEach(k=>all[k]=[bellBox.id,t]);localStorage.setItem("offtune-ring",JSON.stringify(all));}catch{}return true;}
const tellTabs=ids=>{try{localStorage.setItem("offtune-ring-heard",JSON.stringify([ids,Date.now()]));}catch{}};
addEventListener("storage",e=>{if(e.key==="offtune-ring-heard"&&e.newValue){const [ids]=JSON.parse(e.newValue);if(bellBox.call?.phase==="ring"&&bellBox.call.list.some(r=>ids.includes(r.id)))endCall();setTimeout(ringSync,1500);}});
function ringTick(){
  if(!state.user||state.workspacePreview||!state.reminders)return;bellCount();const due=dueCalls(),fresh=due.filter(d=>!bellBox.rung.has(d.key));
  if(bellBox.call){if(!bellBox.call.test&&bellBox.call.phase==="ring"&&!bellBox.call.list.some(r=>due.some(d=>d.r.id===r.id)))endCall();return;}
  if(!fresh.length)return missed();
  if(document.hidden&&!bellBox.waited){bellBox.waited=true;return;}bellBox.waited=false;
  fresh.forEach(d=>bellBox.rung.add(d.key));bellBox.hidMiss=false;try{sessionStorage.setItem("offtune-rung",JSON.stringify([...bellBox.rung].slice(-200)));}catch{}
  if(claim(fresh.map(d=>d.key)))startCall(due.map(d=>d.r),fresh.sort((a,b)=>b.n-a.n)[0].n);
}
let ringBusy=false;
async function ringSync(){if(!state.user||ringBusy)return;ringBusy=true;const u=state.user.id;try{const was=store.get("/api/reminders")?.json,L=await refetch("/api/reminders");if(state.user?.id===u){state.reminders=L;bellCount();ringTick();if(state.page==="reminders"&&store.get("/api/reminders")?.json!==was)quietRedraw();}}catch{}finally{ringBusy=false;}}
function bellCount(){const n=(state.reminders||[]).filter(r=>r.mine&&!settled(r)&&r.day<=today()).length,b=$("#nav-rings");if(b){b.textContent=n;b.classList.toggle("hidden",!n);}}
{const base=renderNav;renderNav=function(){base();bellCount();};}
/* A small worker keeps time, because browsers slow the clocks of tabs in the background. */
try{const w=new Worker(URL.createObjectURL(new Blob(["setInterval(()=>postMessage(0),5000)"],{type:"text/javascript"})));let k=0;w.onmessage=()=>{ringTick();if(++k%12===0)ringSync();};}catch{let k=0;setInterval(()=>{ringTick();if(++k%12===0)ringSync();},5000);}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)ringSync();});
document.addEventListener("desk:saved",e=>{if(!/reminders\/(answer|voice)|preferences|push/.test(e.detail.path))setTimeout(ringSync,300);});
{const base=enterApp;enterApp=async function(){state.reminders=null;await base();state.reminders=store.get("/api/reminders")?.data||null;await ringSync();pushRenew();if(new URLSearchParams(location.search).has("ring"))history.replaceState(null,"",location.pathname+location.hash);};}

/* ---------- Ringing while the app is closed ---------- */
const canPush=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window,isApple=/iphone|ipad/i.test(navigator.userAgent),installed=matchMedia("(display-mode:standalone)").matches||navigator.standalone;
const deviceName=()=>{const u=navigator.userAgent;return `${/edg/i.test(u)?"Edge":/firefox/i.test(u)?"Firefox":/chrome|crios/i.test(u)?"Chrome":"Safari"} on ${/iphone/i.test(u)?"iPhone":/ipad/i.test(u)?"iPad":/android/i.test(u)?"Android":/mac/i.test(u)?"Mac":/windows/i.test(u)?"Windows":"this device"}`;};
const mySub=async()=>canPush()?(await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()??null:null;
async function pushOn(){
  if(!canPush())throw new Error(isApple&&!installed?"On iPhone, first add OFFTune to the Home Screen: Share, then Add to Home Screen. Open it from there and press this again.":"This browser cannot ring while the app is closed. Use Chrome, Edge or Safari.");
  const p=await Notification.requestPermission();if(p!=="granted")throw new Error("Notifications are blocked for this site. Allow them in the browser’s site settings, then try again.");
  const {key}=await rawApi("/api/push");if(!key)throw new Error("Calls to closed devices are not ready on the server yet");
  await navigator.serviceWorker.register("/sw.js");const reg=await navigator.serviceWorker.ready,raw=Uint8Array.from(atob(key.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
  let s=await reg.pushManager.getSubscription();if(s&&String.fromCharCode(...new Uint8Array(s.options.applicationServerKey||[]))!==String.fromCharCode(...raw)){await s.unsubscribe();s=null;}
  s=s||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:raw});await rawApi("/api/push/on",{method:"POST",body:JSON.stringify({endpoint:s.endpoint,name:deviceName()})});
}
async function pushOff(){const s=await mySub();if(s){await rawApi("/api/push/off",{method:"POST",body:JSON.stringify({endpoint:s.endpoint})}).catch(()=>{});await s.unsubscribe();}}
/* Keep the app on the device. After an update the new version comes in at the next section change, never in the middle of a form. */
if("serviceWorker" in navigator){
  const born=performance.now(),had=!!navigator.serviceWorker.controller;let fresh=false;
  addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(!had)return;fresh=true;if(performance.now()-born<5000&&!$("#modal-root").children.length&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName))location.reload();});
  const base=navigate;navigate=async function(page,...rest){const from=state.page;await base(page,...rest);if(fresh&&state.page!==from&&!bellBox.call&&!$("#modal-root").children.length&&!voice.on){fresh=false;location.reload();}};
}
/* The same device keeps ringing for whoever is signed in on it. */
async function pushRenew(){try{if(canPush()&&Notification.permission==="granted"&&await mySub())await pushOn();}catch{}}
{const out=$("#signout").onclick;$("#signout").onclick=async()=>{endCall();$("#ring-miss")?.remove();await Promise.race([pushOff().catch(()=>{}),wait(1500)]);state.reminders=null;await out();};}
navigator.serviceWorker?.addEventListener("message",e=>{if(e.data?.ring)ringSync().then(()=>{if(!e.data.answer)return;if(bellBox.call)ACT.ringAnswer();else if(dueCalls().length)ACT.ringMissed();});});
Object.assign(ACT,{
  pushOn:async(_a,b)=>{b.disabled=true;try{await pushOn();toast("This device will ring even when the app is closed");}catch(e){toast(e.message,true);}await drawPush();},
  pushOff:async()=>{await pushOff();toast("This device will not ring when the app is closed");await drawPush();},
  pushDrop:async id=>{await rawApi("/api/push/off",{method:"POST",body:JSON.stringify({id:Number(id)})}).catch(e=>toast(e.message,true));await drawPush();},
  pushTest:async(_a,b)=>{b.disabled=true;try{const r=await rawApi("/api/push/test",{method:"POST",body:"{}"});toast(r.reached?`Sent to ${plural(r.reached,"device")}. Close or hide the app to see it.`:"No device could be reached. Turn it off and on again.",!r.reached);}catch(e){toast(e.message,true);}b.disabled=false;},
  ringTone:t=>{setRing({tone:t});playRing(t,1);redraw();},ringLang:l=>{setRing({lang:l});redraw();},ringVoice:v=>{setRing({voice:v});redraw();},
  ringTest:()=>startCall([{id:0,title:"Call the students whose EMI is due today",note:"",day:today(),time1:nowIST().slice(11),time2:secondTime(nowIST().slice(11)),by:"",mine:true}],1,true),
  remTab:t=>{ui.remTab=t;redraw();},remWho:t=>{ui.remWho=t;redraw();},
  remNew:()=>openReminder(),remind:id=>openReminder({installment_id:Number(id)}),remEdit:id=>openReminder((state.reminders||[]).find(r=>r.id===Number(id))),
  remDone:async(id,b)=>{b.disabled=true;const r=(state.reminders||[]).find(x=>x.id===Number(id));try{await post("/api/reminders/done",{id:Number(id),done:!r?.done});await ringSync();await redraw(true);toast(r?.done?"Back on the list":"Done. No more calls for this one.");}catch(e){toast(e.message,true);b.disabled=false;}},
  remDelete:async(id,b)=>{b.disabled=true;try{await post("/api/reminders/delete",{id:Number(id)});await ringSync();await redraw(true);toast("Reminder deleted");}catch(e){toast(e.message,true);b.disabled=false;}}
});
document.addEventListener("input",e=>{if(e.target.matches?.("[data-ringvol]")){setRing({vol:Number(e.target.value)/100});}});
document.addEventListener("change",e=>{if(e.target.matches?.("[data-ringvol]"))playRing(ringPref().tone,1);});
async function drawPush(){
  const n=$("[data-push]");if(!n)return;let me=null,P={devices:[]};try{[me,P]=await Promise.all([mySub().catch(()=>null),rawApi("/api/push")]);}catch{}
  if(!n.isConnected)return;const on=!!me&&Notification.permission==="granted"&&P.devices.length>0,others=P.devices.filter(d=>!on||d.name!==deviceName());
  n.innerHTML=`<div class="rp ${on?"on":""}"><span><strong>${on?"This device rings when the app is closed":"Ring when the app is closed"}</strong><small>${on?"A notification comes with this device’s own sound. Press it to hear the reminder.":isApple&&!installed?"On iPhone: press Share, then Add to Home Screen, and open OFFTune from there.":"Do this once on every phone and computer that should ring."}</small></span>${on?`<span class="row">${ub("Send a test","pushTest","s")}${ub("Turn off","pushOff","s")}</span>`:ub("Turn on","pushOn","s p","bell")}</div>${others.length?`<small class="hint">Also rings on: ${others.map(d=>`${esc(d.name||"A device")} <button type="button" class="lk" data-u="pushDrop:${d.id}">Remove</button>`).join(", ")}</small>`:""}`;
}

/* ---------- Page ---------- */
NAV_GROUPS[0][1].push("reminders");NAV_META.reminders=["Reminders","bell"];
Object.assign(ui,{remTab:"today",remWho:"mine"});
function remLine(r){
  const now=nowIST(),call=callNow(r,now),over=`${r.day}T${r.time2}`<now&&!settled(r)&&!r.heard2,chip=(t,h,at)=>`<i class="rt ${h?"ok":at<=now&&!settled(r)?"miss":""}" title="${h?`Answered at ${clock(h.slice(11,16))}`:at<=now?"Not answered":"Will ring"}">${ic(h?"check":"bell")}${clock(t)}</i>`;
  const word=r.done?tag("Done","ok"):r.payment?.settled?tag("Paid, no call needed","ok"):r.later_at&&r.later_at>now?tag(`Calls again at ${clock(r.later_at.slice(11,16))}`):call?tag(bellBox.call||!bellBox.rung.has(`${r.id}:${call[0]}`)&&r.mine?"Calling now":"Not answered yet","warn"):over?tag(r.heard1?"Not done yet":"Missed","bad"):"";
  return `<li class="li rem ${r.done?"off":""}" data-row><span class="rem-t"><b>${r.day===today()?"Today":relDue(r.day)}</b>${chip(r.time1,r.heard1,`${r.day}T${r.time1}`)}${chip(r.time2,r.heard2,`${r.day}T${r.time2}`)}</span><span class="li-main"><strong>${esc(r.title)}</strong>${r.payment?`<small>${payLine(r)}</small>`:""}${r.note?`<small>${esc(r.note)}</small>`:""}<small>${[r.mine?"":`For ${esc(r.for)}`,r.by_id!==r.for_id&&r.by?`From ${r.by_id===state.user.id?"you":esc(r.by)}`:"",r.on_due?"Moves with the due date":""].filter(Boolean).join(" · ")}</small></span>${word}<span class="li-act">${r.payment?.settled&&!r.done?"":ub(r.done?"Not done":"Done",`remDone:${r.id}`,"s",r.done?"undo":"check")}${r.can_edit?`${r.done?"":iconBtn("edit","Change",`data-u="remEdit:${r.id}"`)}${iconBtn("trash","Delete",`data-u="remDelete:${r.id}"`)}`:""}</span></li>`;
}
SCREENS.reminders={
  data:()=>["/api/reminders"],
  render([all]){
    state.reminders=all;const now=nowIST(),t=today(),lead=!isEmployee(),me=all.filter(r=>r.mine),W={mine:me,gave:all.filter(r=>!r.mine&&r.by_id===state.user.id),all};if(!lead||!W[ui.remWho])ui.remWho="mine";
    const L=W[ui.remWho],open=L.filter(r=>!settled(r)),G={today:open.filter(r=>r.day<=t),next:open.filter(r=>r.day>t),done:L.filter(settled)};if(!G[ui.remTab])ui.remTab="today";
    const next=me.map(r=>[nextCall(r,now),r]).filter(x=>x[0]).sort((a,b)=>a[0].localeCompare(b[0]))[0],mins=next?Math.round((Date.parse(next[0]+"Z")-Date.parse(now+"Z"))/6e4):0,away=mins<60?`in ${plural(mins,"minute")}`:mins<1440?`in ${plural(Math.round(mins/60),"hour")}`:`${relDue(next?.[0].slice(0,10)||t)}`.toLowerCase(),P=ringPref(),late=me.filter(r=>!settled(r)&&!r.heard2&&`${r.day}T${r.time2}`<now).length;
    const list=G[ui.remTab],words={today:["Nothing to do today","Add a reminder and I will call you, twice on that day."],next:["Nothing coming up","Set a reminder for any day and time."],done:["Nothing done yet","Reminders you finish stay here for 14 days."]}[ui.remTab];
    return `<section class="card hero rh"><header><div><span class="lab">Next call</span><strong class="big">${next?clock(next[0].slice(11)):"No call waiting"}</strong><small>${next?`${esc(next[1].title)} · ${away}`:"Set a reminder. I will ring, and tell you what to do."}</small></div><div class="row">${ub("Hear a test call","ringTest","","bell")}${ub("New reminder","remNew","p","plus")}</div></header></section>
    <div class="stats">${stat("To do today",me.filter(r=>!settled(r)&&r.day===t).length,"Each one rings twice")}${stat("Missed",late,late?"Not answered on the day":"Nothing missed",late?"warn":"")}${stat("Coming up",me.filter(r=>!settled(r)&&r.day>t).length,"On later days")}${lead?stat("Given to my team",all.filter(r=>!r.mine&&!settled(r)&&(isOwner()||r.by_id===state.user.id)).length,"Still open"):stat("Done",me.filter(r=>r.done).length,"In 14 days","ok")}</div>
    <div class="bar">${seg("remTab",[["today","Today",G.today.length],["next","Coming",G.next.length],["done","Done",G.done.length]],ui.remTab)}<div class="row">${lead?seg("remWho",[["mine","Mine"],["gave","I gave"],...(isOwner()?[["all","Everyone"]]:[])],ui.remWho):""}${finder("[data-row]","Find a reminder")}</div></div>
    ${list.length?`<ul class="list big">${list.map(remLine).join("")}</ul>`:none(words[0],words[1],ub("New reminder","remNew","p","plus"))}<div data-nomatch hidden>${none("No match","Check the spelling and try again.")}</div>
    ${card2("How I am called",`<div class="rset"><div><h4>Ring sound</h4><div class="picks">${TONES.map(([k,l])=>`<button type="button" class="pick ${P.tone===k?"on":""}" data-u="ringTone:${k}">${ic("bell")}${l}</button>`).join("")}</div><label class="rvol">Volume<input type="range" min="10" max="100" value="${Math.round(P.vol*100)}" data-ringvol></label></div>
      <div><h4>Voice speaks</h4><div class="picks">${RING_LANG.map(([k,l])=>`<button type="button" class="pick ${P.lang===k?"on":""}" data-u="ringLang:${k}">${l}</button>`).join("")}</div><div class="picks">${[["natural","Natural voice"],["device","This device’s voice"]].map(([k,l])=>`<button type="button" class="pick ${P.voice===k?"on":""}" data-u="ringVoice:${k}">${l}</button>`).join("")}</div><small class="hint">${P.voice==="natural"?"The words of the reminder go to Google, which reads them aloud. If it is busy, this device’s voice speaks.":"Nothing leaves this device."}</small></div></div><div data-push></div>`)}`;
  },
  after(){drawPush();}
};

/* ---------- Set a reminder ---------- */
async function openReminder(r={}){
  r=r||{};const edit=!!r.id&&r.time1!==undefined,pays=allowed("followup")||allowed("collections");
  const [ins,people]=await Promise.all([pays?need(["/api/installments"]).then(x=>x[0]).catch(()=>[]):[],isEmployee()?[]:need(["/api/team/message-recipients"]).then(x=>x[0].filter(p=>p.role!=="owner")).catch(()=>[])]);
  const open=ins.filter(i=>isOpen(i)&&i.can_manage!==false).sort((a,b)=>a.due_date.localeCompare(b.due_date)),payId=r.payment?.id||r.installment_id||0,now=nowIST(),soon=addMin(now.slice(11),45).slice(0,3)+(Number(addMin(now.slice(11),45).slice(3))<30?"00":"30"),lateDay=now.slice(11)>"20:30",start={day:r.day||(lateDay?isoAdd(today(),1):today()),time1:r.time1||(lateDay?"11:00":soon<="10:00"?"11:00":soon),time2:r.time2||""};
  if(!start.time2)start.time2=secondTime(start.time1);const me=Number(state.user.id),who=edit?[r.for_id]:r.user_ids||[me];
  openModal(edit?"Change reminder":"New reminder",`<div class="form-grid"><label class="full-row">What should I remind about?<input name="title" maxlength="160" value="${esc(r.title||"")}" placeholder="e.g. Call Rahul about his EMI" autocomplete="off"></label>
    ${open.length||payId?`<label class="full-row">Is it about a payment?<select name="installment_id"><option value="">No, something else</option>${open.map(i=>`<option value="${i.id}" ${i.id===payId?"selected":""}>${esc(i.customer)} · ${esc(i.label)} · due ${dShort(i.due_date)}${i.balance!==undefined?` · ${inr(i.balance)}`:""}</option>`).join("")}</select></label><div class="full-row rdue" data-duebox hidden><label class="check"><input type="checkbox" name="on_due" ${r.on_due||!edit&&payId?"checked":""}> Ring on the due date, also when that date changes</label>${edit?"":`<label class="check"><input type="checkbox" name="every_emi"> Also for every later EMI of this student</label>`}</div>`:""}
    ${people.length?`<section class="full-row tagger"><strong>Who gets the call?</strong><div><span>${[{id:me,name:"Me"},...people].map(p=>`<button type="button" class="tgp ${who.includes(Number(p.id))?"on":""}" data-remfor="${p.id}" aria-pressed="${who.includes(Number(p.id))}">${esc(p.name)}</button>`).join("")}</span></div></section>`:""}
    <section class="full-row tagger rday"><strong>Which day?</strong><div><span>${[["Today",0],["Tomorrow",1],["In 3 days",3],["In 7 days",7]].map(([l,n])=>`<button type="button" class="tgp" data-remday="${isoAdd(today(),n)}">${l}</button>`).join("")}<input name="day" type="date" min="${today()}" value="${start.day}" required aria-label="Day"></span></div></section>
    <label>First call<input name="time1" type="time" value="${start.time1}" required></label><label>Second call<input name="time2" type="time" value="${start.time2}" required></label>
    <label class="full-row">Details to read out (if any)<textarea name="note" rows="2" maxlength="500">${esc(r.note||"")}</textarea></label></div><p class="field-hint" data-when></p>`,async f=>{
      const ids=$$("[data-remfor].on",f).map(b=>Number(b.dataset.remfor)),pay=Number(f.installment_id?.value)||null;if(people.length&&!ids.length)throw new Error("Choose who gets the call");
      const out=await post("/api/reminders",{...(edit?{id:r.id}:{}),title:f.title.value.trim(),note:f.note.value.trim(),day:f.day.value,time1:f.time1.value,time2:f.time2.value,installment_id:pay||0,on_due:!!pay&&f.on_due.checked,every_emi:!!pay&&!!f.every_emi?.checked,...(ids.length?{user_ids:ids}:{})});await ringSync();return out;
    },edit?"Save":"Set reminder",o=>o?.count>1?`${o.count} reminders set`:edit?"Reminder changed":"Reminder set. I will call you.");
  const f=$("#modal-form");if(!f?.time1)return;let ownTime=!!r.time2,auto=!r.title;
  const pay=()=>open.find(i=>i.id===Number(f.installment_id?.value)),show=()=>{const p=pay(),box=$("[data-duebox]",f);if(box)box.hidden=!p;const lock=p&&f.on_due.checked;if(lock)f.day.value=p.due_date;$(".rday",f).classList.toggle("lock",!!lock);f.day.disabled=!!lock;
    $$("[data-remday]",f).forEach(b=>{b.disabled=!!lock;b.classList.toggle("on",b.dataset.remday===f.day.value);});const d=f.day.value;$("[data-when]",f).textContent=d&&f.time1.value&&f.time2.value?`Rings ${d===today()?"today":d===isoAdd(today(),1)?"tomorrow":"on "+dShort(d)} at ${clock(f.time1.value)}, and again at ${clock(f.time2.value)}.`:"";};
  f.time1.addEventListener("change",()=>{if(!ownTime||f.time2.value<=f.time1.value){f.time2.value=secondTime(f.time1.value);ownTime=false;}show();});f.time2.addEventListener("change",()=>{ownTime=true;show();});f.day.addEventListener("change",show);f.on_due?.addEventListener("change",show);
  f.title.addEventListener("input",()=>{auto=!f.title.value;});const fill=()=>{const p=pay();if(auto){f.title.value=p?`Collect ${/^emi/i.test(p.label)?p.label:p.label.toLowerCase()} from ${p.customer}`:"";}if(p&&!edit){f.on_due.checked=p.due_date>=today();if(p.due_date>today()&&!ownTime){f.time1.value="11:00";f.time2.value="17:00";}}show();};
  f.installment_id?.addEventListener("change",fill);f.onclick=e=>{const d=e.target.closest("[data-remday]"),p=e.target.closest("[data-remfor]");if(d){f.day.value=d.dataset.remday;show();}if(p){if(edit)$$("[data-remfor]",f).forEach(b=>{b.classList.remove("on");b.setAttribute("aria-pressed","false");});p.classList.toggle("on");p.setAttribute("aria-pressed",p.classList.contains("on"));}};
  if(payId&&!edit)fill();else show();if(!payId)f.title.focus();
}
