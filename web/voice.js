"use strict";
/* OFFTune Desk AI · live voice.
   The browser talks straight to Google's Live API with a short-lived token from our server, so speech goes both
   ways without delay and you can cut in at any time. Every tool the voice uses runs through our own server
   (/api/ai/tool) or this screen, with the signed-in person's permissions. Changes use the same cards as typed chat. */
const voice={on:false,phase:"off",ws:null,run:0,stream:null,ctx:null,node:null,muted:false,token:null,setup:null,until:0,handle:null,skip:[],tries:0,sources:[],at:0,hold:[],me:null,ai:null,steps:null,heard:"",said:"",mic:0,out:null,ending:false,dropped:new Set(),quiet:null,raf:0,model:""};
const LIVE_URL="wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=";
const VOICE_WORDS={listen:"Listening",think:"Working",speak:"Speaking",mute:"Microphone off",connect:"Connecting",again:"Reconnecting"};

/* ---------- Screen ---------- */
function voiceStage(){
  let n=$("#dex .vs");if(n)return n;
  n=document.createElement("section");n.className="vs";n.innerHTML=`<div class="vs-bars" aria-hidden="true">${"<i></i>".repeat(31)}</div><div class="vs-row"><strong data-vs role="status">Connecting</strong><button type="button" class="ib" data-u="voiceMute" aria-label="Turn microphone off" title="Microphone">${ic("mic")}</button><button type="button" class="b s" data-u="voiceStop">End</button></div>`;
  $("#dex .dex-in").before(n);return n;
}
function voicePill(){let n=$("#voice-pill");if(!n){n=document.createElement("div");n.id="voice-pill";n.innerHTML=`<button type="button" data-u="voiceShow" aria-label="Show Desk AI"><span class="dex-m" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span data-vs>Listening</span></button><button type="button" class="ib" data-u="voiceStop" aria-label="End voice">${ic("x")}</button>`;document.body.append(n);}return n;}
function voiceState(phase){
  if(!voice.on)return;voice.phase=phase;const shown=voice.muted&&phase==="listen"?"mute":phase;
  document.documentElement.dataset.voice=shown;$$("[data-vs]").forEach(n=>n.textContent=VOICE_WORDS[shown]||shown);
  if(!dex.wait)dexState(VOICE_WORDS[shown],shown==="listen"?"listen":shown==="speak"||shown==="think"?"work":"");
}
function drawBars(){
  if(!voice.on)return;voice.raf=requestAnimationFrame(drawBars);
  const bars=$$("#dex .vs-bars i");if(!bars.length||document.hidden)return;let level=voice.muted?0:voice.mic;
  if(voice.phase==="speak"&&voice.out){const d=drawBars.d??=new Uint8Array(64);voice.out.getByteTimeDomainData(d);let s=0;for(const v of d)s+=((v-128)/128)**2;level=Math.sqrt(s/d.length)*2.4;}
  drawBars.v=(drawBars.v||0)*.72+Math.min(1,level*3.2)*.28;const t=performance.now()/1000,calm=!prefs.motion;
  bars.forEach((b,i)=>{const c=1-Math.abs(i-15)/17,w=calm?.5:.55+.45*Math.sin(t*(voice.phase==="think"?5:2.4)+i*.62),idle=voice.phase==="think"?.32:.1;b.style.transform=`scaleY(${Math.max(.07,(idle+drawBars.v)*c*w)})`;});
}

/* ---------- Start ---------- */
async function startVoice(){
  if(voice.on)return;if(talk.on){stopTalk();return;}
  if(!dex.open)await openDex(null,true);
  if(dex.busy){toast("Desk AI is finishing your last request. Try again in a moment.",true);return;}
  if(!navigator.mediaDevices?.getUserMedia||!(window.AudioContext||window.webkitAudioContext)){toast("This browser cannot do live voice. Use a current Chrome, Edge or Safari.",true);return;}
  const s=dex.status||await api("/api/ai/status").catch(()=>null);dex.status=s;
  if(!s){toast("Could not check the voice service. Try again.",true);return;}
  if(!s.live_enabled){voiceNeedsKey();return;}
  if(!prefs.dex.voiceOk){voiceConsent();return;}
  const run=++voice.run;Object.assign(voice,{on:true,muted:false,handle:null,skip:[],tries:0,hold:[],me:null,ai:null,steps:null,heard:"",ending:false,token:null,mic:0});
  $(".dex-hi")?.remove();$$("#dex .vcard").forEach(n=>n.remove());
  document.body.classList.add("dex-voice");voiceStage();voicePill();voiceState("connect");cancelAnimationFrame(voice.raf);drawBars();
  try{
    voice.ctx=new (window.AudioContext||window.webkitAudioContext)();voice.ctx.resume();
    voice.out=voice.ctx.createAnalyser();voice.out.fftSize=128;voice.out.connect(voice.ctx.destination);
    let stream;
    try{stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});}
    catch(e){throw new Error(e.name==="NotAllowedError"?"Allow the microphone for this site, then start again.":e.name==="NotFoundError"?"No microphone was found.":"The microphone could not start. Another app may be using it.");}
    if(run!==voice.run){stream.getTracks().forEach(t=>t.stop());return;}
    voice.stream=stream;stream.getAudioTracks()[0].onended=()=>{if(run===voice.run)stopVoice("The microphone was disconnected.",true);};
    await startMic(run);if(run!==voice.run)return;
    await voiceConnect(run);
  }catch(e){if(run===voice.run)stopVoice(e.message,true);}
}
async function voiceToken(){
  const s=await post("/api/ai/live-token",{external_ai_consent:true,share_workspace:prefs.dex.share,instant:prefs.dex.auto,segment:state.page,skip_models:voice.skip});
  voice.token=s.token;voice.setup=s.setup;voice.model=s.model;voice.until=Date.now()+(num(s.expires_in)-60)*1000;
}
async function voiceConnect(run){
  const again=!!voice.ready;voiceState(again?"again":"connect");
  if(!voice.token||Date.now()>voice.until||!voice.handle)await voiceToken();
  if(run!==voice.run)return;
  const ws=new WebSocket(LIVE_URL+encodeURIComponent(voice.token));ws.binaryType="arraybuffer";
  const old=voice.ws;voice.ws=ws;if(old){old.onclose=old.onmessage=old.onerror=null;try{old.close();}catch{}}
  let ready=false;const mine=()=>run===voice.run&&voice.ws===ws,timer=setTimeout(()=>{if(mine()&&!ready){ws.onclose=null;ws.close();failed("");}},15000);
  const failed=reason=>{
    clearTimeout(timer);if(!mine())return;
    if(/api key|permission|unauth/i.test(reason))return stopVoice("Google did not accept the key. Check it in Settings.",true);
    if(/quota|exhaust|rate.?limit|too many/i.test(reason)){voice.skip.push(voice.model);voice.token=voice.handle=null;hush();voiceState("again");return voiceConnect(run).catch(e=>{if(run===voice.run)stopVoice(e.message,true);});}
    if(!ready&&voice.handle){voice.handle=null;voice.token=null;return retry(run);}
    if(!ready&&!voice.ready){voice.skip.push(voice.model);voice.token=null;return voiceConnect(run).catch(e=>{if(run===voice.run)stopVoice(e.message,true);});}
    retry(run);
  };
  ws.onopen=()=>{if(mine())ws.send(JSON.stringify({setup:{...voice.setup,sessionResumption:voice.handle?{handle:voice.handle}:{}}}));};
  ws.onerror=()=>{};
  ws.onclose=e=>{failed(String(e.reason||""));};
  ws.onmessage=e=>{
    if(!mine())return;let m;try{m=JSON.parse(typeof e.data==="string"?e.data:new TextDecoder().decode(e.data));}catch{return;}
    if(m.error){ws.onclose=null;ws.close();failed(String(m.error.message||m.error.status||""));return;}
    if(m.setupComplete&&!ready){
      ready=true;clearTimeout(timer);voice.tries=0;const first=!voice.ready;voice.ready=true;voiceState("listen");
      if(first)liveText(`The conversation has just started. Greet ${state.user.name.split(" ")[0]} in one very short Bengali sentence, then wait.`,true);
      else if(!voice.handle){const recap=dex.chat.slice(-8).map(c=>`${c.role==="user"?"User":"You"}: ${c.content}`).join("\n").slice(-3000);if(recap)liveSend({clientContent:{turns:[{role:"user",parts:[{text:"The line dropped and is back. The conversation so far, for memory only, do not reply to it:\n"+recap}]}],turnComplete:false}});}
      const q=voice.hold;voice.hold=[];q.forEach(sendAudio);return;
    }
    liveMessage(m,ws);
  };
}
function retry(run){
  if(run!==voice.run)return;hush();
  if(++voice.tries>4)return stopVoice("The connection dropped. Check the internet and start again.",true);
  voiceState("again");setTimeout(()=>{if(run===voice.run)voiceConnect(run).catch(e=>{if(run!==voice.run)return;voice.tries<4&&!/key|limit|Settings/i.test(e.message)?retry(run):stopVoice(e.message,true);});},350*2**(voice.tries-1));
}
function stopVoice(note,bad){
  if(!voice.on)return;voice.run++;voice.on=false;voice.ready=false;cancelAnimationFrame(voice.raf);clearTimeout(voice.quiet);hush();
  const ws=voice.ws;voice.ws=null;if(ws){ws.onclose=ws.onmessage=ws.onerror=null;try{ws.close();}catch{}}
  voice.stream?.getTracks().forEach(t=>{t.onended=null;t.stop();});voice.stream=null;try{voice.node?.disconnect();}catch{}voice.node=null;voice.ctx?.close().catch(()=>{});voice.ctx=voice.out=null;
  endTurn();document.body.classList.remove("dex-voice");delete document.documentElement.dataset.voice;$("#dex .vs")?.remove();$("#voice-pill")?.remove();
  if(dex.wait)dexState("Waiting for your yes","ask");else dexState("Ready","");
  if(note){if($("#dex"))addTo(`<div class="ai ${bad?"err":"dim"}"><p>${esc(note)}</p>${bad?ub("Start again","voiceStart","s p"):""}</div>`);if(!dex.open)toast(note,bad);}
}

/* ---------- Microphone and speaker ---------- */
const MIC_CODE=`registerProcessor("desk-mic",class extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/16000;this.p=0;this.s=0;this.c=0;this.b=new Int16Array(640);this.n=0;this.e=0}
process(i){const x=i[0][0];if(!x)return true;for(let k=0;k<x.length;k++){this.s+=x[k];this.c++;this.p++;if(this.p>=this.r){this.p-=this.r;const v=Math.max(-1,Math.min(1,this.s/this.c));this.s=0;this.c=0;this.e+=v*v;this.b[this.n++]=v<0?v*32768:v*32767;if(this.n===640){this.port.postMessage({a:this.b.buffer.slice(0),l:Math.sqrt(this.e/640)});this.n=0;this.e=0}}}return true}})`;
async function startMic(run){
  const src=voice.ctx.createMediaStreamSource(voice.stream),url=URL.createObjectURL(new Blob([MIC_CODE],{type:"text/javascript"}));
  try{await voice.ctx.audioWorklet.addModule(url);}catch{throw new Error("This browser cannot stream the microphone. Use a current Chrome, Edge or Safari.");}finally{URL.revokeObjectURL(url);}
  if(run!==voice.run)return;
  voice.node=new AudioWorkletNode(voice.ctx,"desk-mic",{numberOfInputs:1,numberOfOutputs:0});src.connect(voice.node);
  voice.node.port.onmessage=e=>{if(!voice.on)return;voice.mic=e.data.l;if(voice.muted)return;if(voice.ready&&voice.ws?.readyState===1&&voice.phase!=="again"&&voice.phase!=="connect")sendAudio(e.data.a);else if(voice.ready){voice.hold.push(e.data.a);if(voice.hold.length>100)voice.hold.shift();}};
  stayAwake();
}
function sendAudio(buf){const b=new Uint8Array(buf);let s="";for(let i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);liveSend({realtimeInput:{audio:{data:btoa(s),mimeType:"audio/pcm;rate=16000"}}});}
function play(b64){
  if(!voice.ctx)return;const raw=atob(b64),n=raw.length>>1;if(!n)return;const buf=voice.ctx.createBuffer(1,n,24000),ch=buf.getChannelData(0);
  for(let i=0;i<n;i++){const v=raw.charCodeAt(i*2)|raw.charCodeAt(i*2+1)<<8;ch[i]=(v>32767?v-65536:v)/32768;}
  const s=voice.ctx.createBufferSource();s.buffer=buf;s.connect(voice.out);voice.at=Math.max(voice.at,voice.ctx.currentTime+.03);s.start(voice.at);voice.at+=buf.duration;voice.sources.push(s);if(voice.phase!=="speak")voiceState("speak");
  s.onended=()=>{voice.sources=voice.sources.filter(x=>x!==s);if(!voice.sources.length&&voice.on){if(voice.phase==="speak")voiceState("listen");if(voice.ending)stopVoice();}};
}
function hush(){const l=voice.sources;voice.sources=[];l.forEach(s=>{s.onended=null;try{s.stop();}catch{}});voice.at=0;if(voice.on&&voice.phase==="speak")voiceState("listen");}
/* Free minutes are limited, so an empty room does not keep the line open. */
function stayAwake(){clearTimeout(voice.quiet);voice.quiet=setTimeout(()=>stopVoice("I stopped listening after 5 quiet minutes. Press the microphone to talk again."),300000);}

/* ---------- Talking with the model ---------- */
const liveSend=o=>{if(voice.ws?.readyState===1)voice.ws.send(JSON.stringify(o));};
const liveText=(text,turn)=>liveSend(turn?{clientContent:{turns:[{role:"user",parts:[{text}]}],turnComplete:true}}:{realtimeInput:{text}});
function voiceType(text){if(!voice.ready)return;voice.heard+=" "+text;voice.said=text;dex.chat.push({role:"user",content:text});stayAwake();hush();liveText(text,true);voiceState("think");}
function voiceTell(text){if(voice.on&&voice.ready)liveText(text,true);}
function endTurn(){
  const m=voice.me?.textContent.trim(),a=voice.ai?.textContent.trim();
  if(m){voice.said=m;dex.chat.push({role:"user",content:m.slice(0,3500)});}if(a)dex.chat.push({role:"assistant",content:a.slice(0,3500)});if(dex.chat.length>60)dex.chat.splice(0,dex.chat.length-60);
  voice.ai?.classList.remove("live");voice.me=voice.ai=voice.steps=null;
}
function down(){const l=$("[data-dex-log]");if(l)l.scrollTop=l.scrollHeight;}
function liveMessage(m,ws){
  if(m.sessionResumptionUpdate?.resumable&&m.sessionResumptionUpdate.newHandle)voice.handle=m.sessionResumptionUpdate.newHandle;
  if(m.toolCallCancellation)(m.toolCallCancellation.ids||[]).forEach(id=>voice.dropped.add(id));
  const c=m.serverContent;
  if(c){
    const said=c.inputTranscription?.text,reply=c.outputTranscription?.text;
    if(c.interrupted){hush();endTurn();}
    if(said){stayAwake();voice.heard+=said;if(!voice.me)voice.said="";if(!voice.me){voice.me=addTo('<div class="me"></div>');const at=[voice.steps,voice.ai].filter(Boolean).sort((a,b)=>a.compareDocumentPosition(b)&4?-1:1)[0];if(at)at.before(voice.me);}voice.me.textContent+=said;down();}
    if(reply){if(!voice.ai)voice.ai=addTo('<div class="ai live"><p></p></div>');voice.ai.firstChild.textContent+=reply;down();}
    for(const p of c.modelTurn?.parts||[])if(p.inlineData?.data)play(p.inlineData.data);
    if(c.turnComplete){endTurn();if(voice.phase==="think")voiceState("listen");if(voice.ending&&!voice.sources.length)stopVoice();}
  }
  if(m.toolCall?.functionCalls?.length)runCalls(m.toolCall.functionCalls,ws);
  if(m.goAway&&voice.ready){const run=voice.run,go=()=>{if(run!==voice.run||voice.ws!==ws)return;if(voice.sources.length)return setTimeout(go,250);voiceState("again");voiceConnect(run).catch(()=>retry(run));};go();}
}

/* ---------- Doing the work ---------- */
async function runCalls(calls,ws){
  voiceState("think");
  for(const call of calls){
    let response;try{response=await liveTool(call.name,call.args||{});}catch(e){response={status:"error",message:e.message};}
    if(!voice.on||voice.ws!==ws)return;
    if(!voice.dropped.has(call.id))liveSend({toolResponse:{functionResponses:[{id:call.id,name:call.name,response}]}});
    stayAwake();
  }
  if(voice.phase==="think"&&!calls.some(c=>c.name!=="control_app"))voiceState("listen");
}
function voiceStep(s){if(!voice.steps)voice.steps=addTo('<div class="run show"><ol></ol></div>');$("ol",voice.steps).insertAdjacentHTML("beforeend",stepHtml(s));down();}
async function liveTool(name,args){
  if(name==="control_app")return screenTool(args);
  if(HAND_TOOLS.has(name))return handsTool(name,args,()=>`${voice.said} ${voice.me?.textContent||""}`,s=>voiceStep({type:"hand",ok:true,...s}));
  if(name==="answer_change")return answerTool(args);
  if(name==="propose_action"&&dex.wait)return {status:"wait",message:"Another change is still waiting for a yes on screen. Settle that one first, then propose this again."};
  const r=await rawApi("/api/ai/tool",{method:"POST",body:JSON.stringify({name,args,share_workspace:prefs.dex.share})});
  if(r.step&&r.step.type!=="proposal"){voiceStep(r.step);followStep(r.step);}
  if(!r.proposal)return {result:r.result};
  voiceStep(r.step);voice.heard="";
  const p=r.proposal,saved=new Promise(done=>{dex.queue=[{...p,done}];});
  await nextProposal();
  if(prefs.dex.auto&&SAFE_OPS.has(p.operation)){const x=await saved;return x.ok?{status:"saved",can_undo:true,...x.info}:{status:"error",message:x.error+" Nothing was saved."};}
  return {status:"needs_yes",message:"Not saved. Say the change in one short sentence and ask for a yes."};
}
async function screenTool(a,draw=voiceStep){
  const say=label=>draw({type:"ui",label,ok:true,ui:{}});
  if(a.action==="stop_voice"){voice.ending=true;setTimeout(()=>{if(voice.ending)stopVoice();},7000);return {status:"done",message:"Say a very short goodbye."};}
  if(a.action==="close"){$("#modal-root").innerHTML="";say("Closed the form");return {status:"done"};}
  if(a.action==="set_theme"){await runUi(a);say(`${a.theme==="light"?"Light":"Dark"} mode on`);return {status:"done"};}
  if(planner.dirty())return {status:"blocked",message:"There are target changes on screen that are not saved. Ask the user to save or discard them first."};
  if(a.action==="go_back"){history.back();say("Went back");return {status:"done"};}
  if(a.action==="open_section"){const id=a.section==="targets"&&isEmployee()?"my-goals":a.section;if(!navItems().some(n=>n.id===id))return {status:"not_allowed",message:"This section is not open for this person's account."};$("#modal-root").innerHTML="";await navigate(id);say(`Opened ${NAV_META[id][0]}`);return {status:"done",now_open:NAV_META[id][0]};}
  if(a.action==="open_form"&&a.form==="sale"&&!(state.products||[]).some(p=>p.active&&p.price_set))return {status:"needs_course",message:isOwner()?"No course is on sale yet, so a sale cannot be recorded. Offer to add one now: ask its name and price, call propose_action add_product, then open the sale form again.":"No course is on sale yet. Only the owner can add one."};
  if(a.action==="open_form"){const f=FORMS[a.form];if(!f||!navItems().some(n=>n.id===f[2]))return {status:"not_allowed",message:"This form is not open for this person's account."};await openForm(a.form);await new Promise(r=>setTimeout(r,60));const ok=!!$("#modal-form");if(ok)say(`Opened the new ${a.form==="team"?"team member":a.form} form`);return ok?{status:"done",message:"The form is open on screen. Write each detail with fill_form as the user says it. Nothing is saved yet.",form:formState()}:{status:"error",message:"The form did not open."};}
  if(a.action==="open_student"){if(!a.customer_id)return {status:"error",message:"Find the student's customer_id first."};await openStudentProfile(Number(a.customer_id));const ok=!!$("#modal-root .modal");if(ok)say(`Opened ${$("#modal-root h2")?.textContent||"the student"}`);return {status:ok?"done":"error"};}
  return {status:"error",message:"Unknown screen action."};
}
/* A change is saved by voice only after the person agrees in their own words. Deletes work the same way, because every one can be undone. */
const V_YES=new Set("ha haa haan han hya hyan hyaa ji jee yes yeah yep ok okay sure confirm approve save koro kore karo kar correct right thik হ্যাঁ হ্যা হা হাঁ হুম জি করো করে করুন কর সেভ ঠিক ওকে ইয়েস ইয়েস কনফার্ম हाँ हां हा जी करो कर करें सेव ठीक ओके यस कन्फर्म".normalize("NFC").split(" "));
const V_NO=new Set("no nope na naa not dont don't cancel stop wait nahi nahin mat thak thaak bad না নয় নয় বাতিল থাক থামো দাঁড়াও দাঁড়াও ক্যানসেল ক্যান্সেল नहीं नही मत रुको रद्द कैंसल".normalize("NFC").split(" "));
const V_DEL=new Set("delete remove cancel erase muche mucho moche ডিলিট মুছে মুছো মোছো মুছুন রিমুভ বাতিল ক্যানসেল ক্যান্সেল डिलीट हटाओ हटा मिटा रद्द कैंसल".normalize("NFC").split(" "));
/* "Do it na", "nothing else, save" and the like contain a no-word without meaning no. */
const softNo=t=>String(t||"").toLowerCase().normalize("NFC").replace(/ৰ/g,"র").replace(/['’]/g,"").replace(/আর কিছু (লাগবে |নেই |বলার )?(না|নেই)?|ar kichu (lagbe |nei )?(na|nei)?|aur kuch (nahi|nahin)|nothing else|no more|no problem|(দাও|দিন|dao|din) (না|na)(?=$|[\s,.!?])/gu,m=>/^(দাও|দিন|dao|din)/.test(m)?m.split(" ")[0]:" ");
/* "Batil koro" alone means drop this change; "hyan, batil koro" agrees to cancel the sale. */
const CLEAR_YES=new Set("ha haa haan han hya hyan hyaa ji jee yes yeah yep হ্যাঁ হ্যা হা হাঁ হুম জি हाँ हां जी".normalize("NFC").split(" "));
const saidNo=t=>{const w=wordsOf(softNo(t)),sure=w.some(x=>CLEAR_YES.has(x));return w.some(x=>V_NO.has(x)&&!(sure&&V_DEL.has(x)));};
function clearYes(text){const w=wordsOf(softNo(text));return w.length>0&&w.length<=24&&!saidNo(text)&&w.some(x=>V_YES.has(x)||V_DEL.has(x));}
async function answerTool(a){
  const w=dex.wait;if(!w)return {status:"nothing_waiting",message:"No change is waiting. If the user wants one, propose it first."};
  if(a.decision!=="approve"){dexCancel(true);return {status:"cancelled",message:"Nothing was changed."};}
  /* Google's transcript can come late, or in another spelling. The model's own hearing counts too, as long as the person really spoke and said nothing like no. */
  const agreed=()=>clearYes(voice.heard)||voice.heard.trim().length>1&&!saidNo(voice.heard)&&clearYes(a.heard);
  for(let i=0;i<15&&!agreed();i++)await new Promise(r=>setTimeout(r,100));
  if(dex.wait!==w)return {status:"already_answered"};
  if(!agreed()){voice.heard="";return {status:"not_clear",message:"Not saved. The app did not hear a yes. Ask once more in a few words, or the user can press Yes on screen."};}
  const r=await dexApprove(true);return r.ok?{status:"saved",...r.info}:{status:"error",message:r.error+" Nothing was saved."};
}

/* ---------- First use ---------- */
function voiceConsent(){$("#dex .vcard")?.remove();addTo(`<div class="vcard"><strong>Talk to Desk AI</strong><p>Your voice, and the records needed to answer you, go to Google. On the free plan Google may use them to improve its products.</p><div class="row">${ub("Start talking","voiceAgree","p","mic")}</div></div>`);}
function voiceNeedsKey(){
  $("#dex .vcard")?.remove();const free=window.SpeechRecognition||window.webkitSpeechRecognition,talkNow=free?ub("Talk now, no key","talkStart","p","mic"):"";
  if(!isOwner()){addTo(`<div class="vcard"><strong>Talk to Desk AI</strong><p>${free?"Speak, and I will answer aloud. The browser turns your voice into text, and the records needed to answer go to our AI provider.":"This browser cannot listen. Use Chrome, or type to me."}</p><div class="row">${talkNow}</div></div>`);return;}
  const n=addTo(`<form class="vcard"><strong>Two ways to talk</strong>${free?`<p>Start now with no key. It listens, works, then answers.</p><div class="row">${talkNow}</div>`:""}<p><b>For the best live voice</b>, add one free Google key:</p><ol><li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google AI Studio</a> and sign in.</li><li>Press Create API key and copy it.</li><li>Paste it here.</li></ol><input name="key" type="password" autocomplete="off" placeholder="Paste the key" aria-label="Google AI key" required><div class="row"><button class="b" type="submit">Save and start</button></div></form>`);
  n.onsubmit=async e=>{e.preventDefault();const b=$("button[type=submit]",n);b.disabled=true;try{await post("/api/settings/voice-key",{key:n.key.value.trim()});n.remove();dex.status=null;await startVoice();}catch(x){toast(x.message,true);b.disabled=false;}};
}

/* ---------- Talking with no key ----------
   The browser itself listens and speaks, and the normal typed agent does the work in between, one turn at a time. */
const talk={on:false,run:0,rec:null};
const talkWord=t=>{$$("#dex .tk strong").forEach(n=>n.textContent=t);};
function hearOnce(run){return new Promise((done,fail)=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition,r=new SR(),box=$("#dex textarea");let said="",bad="";talk.rec=r;r.lang=prefs.dex.lang;r.interimResults=true;
  r.onresult=e=>{said=[...e.results].map(x=>x[0].transcript).join("");if(run===talk.run)box.value=said;};
  r.onerror=e=>{bad=e.error;};r.onend=()=>{talk.rec=null;if(run===talk.run)box.value="";bad&&bad!=="no-speech"&&bad!=="aborted"?fail(new Error(bad==="not-allowed"||bad==="service-not-allowed"?"Allow the microphone for this site, then start again.":"The browser could not listen just now. Try again.")):done(said.trim());};
  try{r.start();}catch{fail(new Error("The microphone is busy. Try again."));}
});}
function sayAloud(text,run){return new Promise(done=>{
  const S=window.speechSynthesis,t=String(text||"").replace(/[*#|`_]+/g," ").replace(/\s+/g," ").trim().slice(0,420);if(!S||!t||run!==talk.run)return done();
  const lang=/[\u0980-\u09ff]/.test(t)?"bn":/[\u0900-\u097f]/.test(t)?"hi":"en",v=S.getVoices().filter(x=>x.lang.toLowerCase().startsWith(lang)),voiceFor=v.find(x=>/-in|_in/i.test(x.lang))||v[0];if(!voiceFor)return done();
  const u=new SpeechSynthesisUtterance(t),end=()=>{clearTimeout(guard);done();},guard=setTimeout(end,45000);u.voice=voiceFor;u.lang=voiceFor.lang;u.onend=u.onerror=end;S.cancel();S.speak(u);
});}
async function startTalk(){
  if(talk.on||voice.on||dex.busy)return;if(dex.rec)dex.rec.stop();window.speechSynthesis?.getVoices();
  const run=++talk.run;talk.on=dex.spoken=true;$$("#dex .vcard").forEach(n=>n.remove());$(".dex-hi")?.remove();
  const bar=document.createElement("section");bar.className="vs tk";bar.innerHTML=`<div class="vs-row"><span class="dex-m" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><strong role="status">Listening</strong><button type="button" class="b s" data-u="talkStop">End</button></div>`;$("#dex .dex-in").before(bar);
  let quiet=0,note="",bad=false;
  try{while(run===talk.run){
    talkWord("Listening");dexState("Listening","listen");const text=await hearOnce(run);if(run!==talk.run)return;
    if(!text){if(++quiet>1){note="I stopped listening because it was quiet. Press the microphone to talk again.";break;}continue;}
    quiet=0;talkWord("Working");let reply="";const w=dex.wait;
    if(w&&clearYes(text)){addTo(`<div class="me">${esc(text)}</div>`);const r=await dexApprove();reply=r?.ok?"হয়ে গেছে।":"সেভ হয়নি। স্ক্রিনে কারণটা দেখুন।";}
    else if(w&&NO.test(text)){addTo(`<div class="me">${esc(text)}</div>`);await dexCancel();reply="বাতিল করলাম।";}
    else if(w&&YES.test(text))reply="আর একবার হ্যাঁ বলুন।";
    else{const before=$$("#dex .ai").length;await dexAsk(text);if(run!==talk.run)return;if($$("#dex .ai").length>before)reply=$$("#dex .ai").at(-1).innerText;}
    if(run!==talk.run)return;if(dex.wait&&dex.wait!==w)reply=(reply?reply+" ":"")+"এটা সেভ করব?";
    if(reply){talkWord("Speaking");await sayAloud(reply,run);}
  }}catch(e){note=e.message;bad=true;}
  if(run===talk.run)stopTalk(note,bad);
}
function stopTalk(note,bad){if(!talk.on)return;talk.run++;talk.on=dex.spoken=false;const r=talk.rec;talk.rec=null;try{r?.abort();}catch{}window.speechSynthesis?.cancel();$("#dex .tk")?.remove();if(!dex.busy)dexState(dex.wait?"Waiting for your yes":"Ready",dex.wait?"ask":"");if(note)addTo(`<div class="ai ${bad?"err":"dim"}"><p>${esc(note)}</p></div>`);}
ACT.talkStart=()=>startTalk();ACT.talkStop=()=>stopTalk();
{const close=ACT.dexClose;ACT.dexClose=()=>{if(talk.on&&innerWidth>900)stopTalk();close();};}
addEventListener("pagehide",()=>stopTalk());$("#signout").addEventListener("click",()=>stopTalk(),true);
Object.assign(ACT,{voiceStart:(_a,b)=>{b?.closest(".err")?.remove();startVoice();},voiceStop:()=>stopVoice(),voiceShow:()=>openDex(null,true),voiceAgree:()=>{setPref({dex:{...prefs.dex,voiceOk:true}});startVoice();},
  voiceMute:()=>{voice.muted=!voice.muted;if(voice.muted)liveSend({realtimeInput:{audioStreamEnd:true}});$("#dex .vs")?.classList.toggle("off",voice.muted);const b=$('[data-u="voiceMute"]');b?.setAttribute("aria-label",voice.muted?"Turn microphone on":"Turn microphone off");b?.setAttribute("aria-pressed",voice.muted);voiceState(voice.phase);}});
document.addEventListener("keydown",e=>{if(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.code==="KeyV"&&state.user){e.preventDefault();voice.on?stopVoice():startVoice();}});
addEventListener("pagehide",()=>stopVoice());
$("#signout").addEventListener("click",()=>stopVoice(),true);

boot();
