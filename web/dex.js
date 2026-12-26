/* OFFTune Desk AI · the live agent beside the app.
   1. Clear commands ("Home e jao", "new sale", "dark mode") run here at once, with no AI call.
   2. Everything else goes to /api/ai/agent one step at a time, so each step appears as it happens
      and the app follows along.
   3. Changes wait for one tap. Small, easily undone ones can run by themselves (Instant changes). */
"use strict";
const dex={open:false,busy:false,stop:false,chat:[],status:null,wait:null,queue:[],rec:null};
const SAFE_OPS=new Set(["update_followup","assign_target","plan_target","set_target","set_period_target","set_own_goal","add_batch","update_batch","create_invoice","complete_team_message","undo_change","redo_change","record_expense","update_expense","update_customer","add_product","set_reminder","finish_reminder"]);
const OP_NAME={set_reminder:"Set a reminder call",finish_reminder:"Mark a reminder done",delete_reminder:"Delete a reminder",undo_change:"Undo",redo_change:"Do it again",update_sale:"Change a sale",delete_sale:"Delete a sale",update_payment:"Change a payment",delete_payment:"Delete a payment",update_expense:"Change an expense",delete_product:"Delete a product",delete_team_message:"Delete a message",add_team_member:"Add a person",delete_team_member:"Remove a person",record_sale:"Record a sale",void_sale:"Cancel a sale",record_payment:"Record a payment",create_invoice:"Make an invoice",delete_invoice:"Delete an invoice",assign_target:"Set a target",plan_target:"Change the target plan",set_target:"Set a month target",set_period_target:"Set a target for chosen dates",delete_period_target:"Remove a target",set_own_goal:"Set my own goal",reschedule_target:"Move a target",delete_target:"Remove a target",report_target_conversion:"Log a sale for a goal",update_followup:"Update a follow-up",update_reminder_flow:"Change reminders",edit_invoice_template:"Change invoice design",update_business_settings:"Change business details",update_ai_routing:"Change AI set-up",record_expense:"Add an expense",delete_expense:"Delete an expense",add_product:"Add a product",update_product:"Edit a product",archive_product:"Stop selling a product",add_batch:"Add a batch",update_batch:"Edit a batch",remove_batch:"Remove a batch",assign_order_batches:"Change a student’s batch",update_customer:"Edit a student",delete_customer:"Delete a student",send_team_message:"Send a message",complete_team_message:"Mark a message done",pay_incentive:"Record an incentive payout",update_incentive_due_date:"Change a pay date",manage_team_access:"Change someone’s access",edit_team_member:"Edit a team member",update_team_reporting:"Change who someone reports to",add_team_designation:"Save a role",delete_team_designation:"Delete a role",update_incentive_settings:"Change incentive rates",update_team_incentive_rules:"Change an incentive split"};
const OP_PAGE={set_reminder:"reminders",finish_reminder:"reminders",delete_reminder:"reminders",update_sale:"collections",delete_sale:"collections",update_payment:"collections",delete_payment:"collections",update_expense:"expenses",delete_product:"products",delete_team_message:"messages",add_team_member:"team",delete_team_member:"team",update_customer:"collections",delete_customer:"collections",change_payment_plan:"collections",record_sale:"collections",void_sale:"collections",record_payment:"collections",create_invoice:"invoices",delete_invoice:"invoices",assign_target:"targets",plan_target:"targets",set_target:"targets",set_period_target:"targets",delete_period_target:"targets",set_own_goal:"targets",reschedule_target:"targets",delete_target:"targets",update_followup:"followup",record_expense:"expenses",delete_expense:"expenses",add_product:"products",update_product:"products",archive_product:"products",add_batch:"batches",update_batch:"batches",remove_batch:"batches",send_team_message:"messages",complete_team_message:"messages",pay_incentive:"incentives",update_incentive_due_date:"incentives",update_incentive_settings:"incentives",update_team_incentive_rules:"incentives",manage_team_access:"team",edit_team_member:"team",update_team_reporting:"team",add_team_designation:"team",delete_team_designation:"team"};
/* One request can hold several changes. When the saved ones were only the first part, the assistant carries on by itself. */
const MORE_TO_DO=/\b(then|after that|and then|also|tarpor|tarpore|erpor|sathe|phir|uske baad|aur)\b|তারপর|এরপর|সাথে|তার পরে|फिर|उसके बाद/iu;

/* ---------- Instant commands (English, Banglish, Hinglish, Bangla, Hindi) ---------- */
const PLACES={overview:"home|overview|dashboard|main|হোম|হোমে|ওভারভিউ|ড্যাশবোর্ড|होम",collections:"finance|finance desk|money|collection|collections|students|ফাইন্যান্স|ফিনান্স|टाका|फाइनेंस",followup:"follow up|followup|follow ups|outstanding|আউটস্ট্যান্ডিং|বাকি|due|dues|overdue|ফলো আপ|ফলোআপ|बकाया|फॉलो अप",invoices:"invoice|invoices|bill|bills|ইনভয়েস|ইনভয়েস|বিল|इनवॉइस|बिल",expenses:"expense|expenses|khoroch|kharcha|খরচ|এক্সপেন্স|खर्च|खर्चा",targets:"target|targets|goal|goals|my goals|টার্গেট|লক্ষ্য|टारगेट",incentives:"incentive|incentives|commission|ইনসেনটিভ|কমিশন|इंसेंटिव|कमीशन",team:"team|staff|people|টিম|टीम",products:"product|products|প্রোডাক্ট|प्रोडक्ट",batches:"batch|batches|ব্যাচ|बैच",analytics:"course|courses|analytics|course analytics|কোর্স|कोर्स",reports:"report|reports|রিপোর্ট|रिपोर्ट",messages:"message|messages|inbox|মেসেজ|मैसेज|संदेश",reminders:"reminder|reminders|alarm|রিমাইন্ডার|रिमाइंडर",settings:"setting|settings|সেটিং|সেটিংস|सेटिंग|सेटिंग्स"};
const FORMS={sale:["sale|sales|conversion|সেল|বিক্রি|सेल","new-sale","overview"],payment:["payment|payments|পেমেন্ট|পেমেন্ট|पेमेंट","new-payment","overview"],expense:["expense|khoroch|kharcha|খরচ|खर्चा","new-expense","expenses"],product:["product|course|প্রোডাক্ট|কোর্স|कोर्स","new-product","products"],batch:["batch|ব্যাচ|बैच","new-batch","batches"],invoice:["invoice|ইনভয়েস|ইনভয়েস|इनवॉइस","new-invoice","invoices"],team:["team member|person|employee|manager|staff|মেম্বার","new-user","team"],reminder:["reminder|alarm|রিমাইন্ডার|रिमाइंडर","","reminders"],message:["message|মেসেজ|मैसेज","new-team-message","messages"]};
const W_OPEN=new Set("open go goto navigate show take visit see kholo khulo khule khol jao jaao jabo niye cholo chalo dekhao dekha dekhte dikhao dikha le jaao খোলো খুলো খুলে ওপেন যাও যাবো নিয়ে চলো দেখাও দেখি खोलो जाओ दिखाओ ले चलो ओपन".split(" "));
const W_NEW=new Set("new add create record make start notun banao bana toiri lagao naya নতুন যোগ অ্যাড তৈরি রেকর্ড বানাও नया नई जोड़ो बनाओ".split(" "));
const W_FILL=new Set("the a an to me my please page section tab screen menu in on of for e te ta tar ti ke ko pe par mein me ar er ektu ekta ebar amake amar koro kor kore dao de do karo kar kardo give up now just এ তে টা র এর একটা একটু এবার আমাকে আমার করো করে দাও দিন পেজ সেকশন পেজে को में पर पे का की एक करो कर दो पेज".split(" "));
/* Speech often comes back with Assamese letters, so they count as the Bangla ones. */
function wordsOf(t){return String(t).toLowerCase().normalize("NFC").replace(/ৰ/g,"র").replace(/ৱ/g,"ব").replace(/[^\p{L}\p{M}\p{N}\s]/gu," ").split(/\s+/).filter(Boolean);}
const aliasHit=(rest,list)=>{const r=rest.join(" ");return list.split("|").some(a=>a.normalize("NFC")===r||(rest.length===1&&/[\u0980-\u09ff]/.test(r)&&["ে","তে","এ","য়ে","টা","টায়"].some(x=>(a+x).normalize("NFC")===r)));};
function localCommand(text){
  const w=wordsOf(text);if(!w.length||w.length>9)return null;
  if(/\b(dark|ডার্ক)\b/.test(w.join(" "))&&w.length<6&&!w.includes("invoice"))return {label:"Dark mode on",run:()=>setPref({theme:"dark"})};
  if(/\b(light)\b/.test(w.join(" "))&&w.length<6&&!w.includes("invoice"))return {label:"Light mode on",run:()=>setPref({theme:"light"})};
  if(w.length<6&&!w.some(x=>/^(emi|ইএমআই)/.test(x))){const has=l=>w.some(x=>l.includes(x));if(has(["redo","রিডু","रीडू"]))return {label:"Done again",run:()=>doUndo(0,true)};if(has(["undo","আনডু","আন্ডু","আনডো","अनडू"])||w.join(" ").match(/^(ager moto kore dao|আগের মতো করে দাও)$/))return {label:"Undone",run:()=>doUndo()};}
  if(w.length<4&&(w[0]==="back"||w.includes("pichone")||w.includes("पीछे")||w.includes("পেছনে")))return {label:"Went back",run:()=>history.back()};
  if(w.length<4&&["close","bondho","band","বন্ধ","बंद"].some(x=>w.includes(x)))return {label:"Closed",run:()=>{$("#modal-root").innerHTML="";}};
  if(w.length<4&&(w.includes("refresh")||w.includes("reload")))return {label:"Refreshed",run:()=>{store.forEach(e=>e.stale=true);return navigate(state.page);}};
  const opens=w.some(x=>W_OPEN.has(x)),makes=w.some(x=>W_NEW.has(x)),rest=w.filter(x=>!W_OPEN.has(x)&&!W_NEW.has(x)&&!W_FILL.has(x));
  if(!rest.length||(!opens&&!makes&&/[?？]/.test(text)))return null;
  if(makes)for(const [k,[names,action,page]] of Object.entries(FORMS))if(aliasHit(rest,names)&&navItems().some(i=>i.id===page))return {label:`Opened the new ${k==="team"?"team member":k} form`,page,run:()=>openForm(k)};
  if(!makes)for(const [id,names] of Object.entries(PLACES))if(aliasHit(rest,names)){const page=id==="targets"&&isEmployee()?"my-goals":id;return navItems().some(i=>i.id===page)?{label:`Opened ${NAV_META[page][0]}`,page,run:()=>navigate(page)}:{label:"That section is not switched on for your account",bad:true,run(){}};}
  if(opens&&!makes){const q=rest.filter(x=>!["profile","student","প্রোফাইল","প্রোফাইল","স্টুডেন্ট","प्रोफाइल"].includes(x)).join(" "),hit=[...new Map((state.orders||[]).filter(o=>o.customer.toLowerCase()===q).map(o=>[o.customer_id,o])).values()];if(hit.length===1)return {label:`Opened ${hit[0].customer}’s profile`,run:()=>openStudentProfile(hit[0].customer_id)};}
  return null;
}
async function openForm(k){const f=FORMS[k];if(!f)return;if(state.page!==f[2])await navigate(f[2]);await state.commonPromise;if(k==="reminder")return openReminder();const b=Object.assign(document.createElement("button"),{hidden:true});b.dataset.action=f[1];document.body.append(b);b.click();b.remove();}
async function runUi(u){
  if(u.action==="open_section")await navigate(u.section==="targets"&&isEmployee()?"my-goals":u.section);
  else if(u.action==="open_form")await openForm(u.form);
  else if(u.action==="open_student"&&u.customer_id)await openStudentProfile(Number(u.customer_id));
  else if(u.action==="set_theme"&&["dark","light"].includes(u.theme))setPref({theme:u.theme});
}

/* ---------- Panel ---------- */
const TIPS={overview:["How is this month going?","What needs my attention today?"],collections:["Who owes the most?","How much came in this month?"],followup:["Who should I call first?","How much is due in 30 days?"],invoices:["Which invoices are unpaid?","Make an invoice for the latest sale"],targets:["Who is behind their target?","Set 10 sales for everyone this month"],incentives:["Who do I need to pay?","How much incentive is late?"],expenses:["Where did money go this month?","Add an expense of ₹2,000 for ads"],reports:["Compare this month with last month","Which course sells best?"]};
function dexShell(){
  let n=$("#dex");if(n)return n;
  n=document.createElement("aside");n.id="dex";n.setAttribute("aria-label","OFFTune Desk AI");
  n.innerHTML=`<header><span class="dex-m" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><div><strong>OFFTune Desk AI</strong><small data-dex-state>Ready</small></div><details class="pop"><summary class="ib" aria-label="Desk AI options" title="Options">${ic("sliders")}</summary><div class="dex-o" data-dex-opt></div></details>${iconBtn("x","Close Desk AI",'data-u="dexClose"')}</header><div class="dex-log" data-dex-log aria-live="polite"></div>
  <form class="dex-in" data-dex-form><textarea name="t" rows="1" maxlength="3500" placeholder="Type, or press the microphone" aria-label="Message to Desk AI"></textarea><div class="row"><button type="button" class="b s p talk" data-u="voiceStart" title="Alt + V">${ic("mic")}Talk</button><span></span><button class="ib go" data-dex-send aria-label="Send">${ic("up")}</button></div></form>`;
  $("#app-shell").append(n);
  const f=$("[data-dex-form]",n),t=f.t;
  f.onsubmit=e=>{e.preventDefault();if(dex.busy){dex.stop=true;dexState("Stopping…");return;}const v=t.value.trim();if(v){t.value="";t.style.height="";dexAsk(v);}};
  t.oninput=()=>{t.style.height="auto";t.style.height=Math.min(t.scrollHeight,150)+"px";};
  t.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();f.requestSubmit();}};
  drawOpts();dexHello();return n;
}
function drawOpts(){const n=$("[data-dex-opt]");if(!n)return;const o=(k,l,h)=>`<label class="opt"><span><b>${l}</b><small>${h}</small></span><span class="sw"><input type="checkbox" data-dex-pref="${k}" ${prefs.dex[k]?"checked":""}><i></i></span></label>`;
  n.innerHTML=o("follow","Follow along","Show me each screen while it works")+o("auto","Instant changes","Targets, follow-ups, expenses, batches and small corrections save without asking. Money, deletes, messages and access always ask.")+o("share","Use my records","Off: it cannot read any business data")+`<label class="opt"><span><b>Speak to type in</b></span><select data-dex-lang>${[["bn-IN","Bangla"],["hi-IN","Hindi"],["en-IN","English"]].map(([v,l])=>`<option value="${v}" ${prefs.dex.lang===v?"selected":""}>${l}</option>`).join("")}</select></label><button type="button" data-u="dexClear">Start a new chat</button>${isOwner()?'<button type="button" data-u="dexSetup">AI keys and models</button>':""}`;}
document.addEventListener("change",e=>{if(e.target.matches?.("[data-dex-pref]"))setPref({dex:{...prefs.dex,[e.target.dataset.dexPref]:e.target.checked}});if(e.target.matches?.("[data-dex-lang]"))setPref({dex:{...prefs.dex,lang:e.target.value}});});
const dexState=(t,mode)=>{const n=$("[data-dex-state]");if(n)n.textContent=t;if(mode!==undefined)document.documentElement.dataset.dex=mode;};
function dexHello(){const log=$("[data-dex-log]"),tips=TIPS[state.page]||TIPS.overview;log.innerHTML=`<div class="dex-hi"><button type="button" class="orb" data-u="voiceStart" aria-label="Start talking"><span class="dex-m" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></button><h3>Talk to me</h3><p>Press and speak in Bangla, Hindi or English. Say “Finance e jao” or “Priya 5000 taka diyeche”.</p><div>${tips.map(x=>`<button type="button" data-u="dexTip:${esc(x)}">${esc(x)}</button>`).join("")}</div></div>`;}
async function openDex(text,still){
  dexShell();dex.open=true;document.body.classList.add("dex-on");if(!dex.chat.length&&!dex.busy)dexHello();
  if(!still&&innerWidth>900)$("#dex textarea").focus({preventScroll:true});
  if(!dex.status)api("/api/ai/status?segment="+encodeURIComponent(state.page)).then(s=>{dex.status=s;}).catch(()=>{});
  if(text)dexAsk(text);
}
openAIAssistant=()=>dex.open?ACT.dexClose():openDex();
ACT.dexClose=()=>{dex.open=false;document.body.classList.remove("dex-on");};
ACT.dexTip=t=>dexAsk(t);ACT.dexClear=()=>{if(dex.busy)return;dex.chat=[];dex.wait=null;dex.queue=[];dexHello();$("#dex .pop")?.removeAttribute("open");};
ACT.dexSetup=()=>{ui.set="ai";navigate("settings");};
ACT.dexMic=(_a,btn)=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){toast("This browser cannot listen. Try Chrome.",true);return;}
  if(dex.rec){dex.rec.stop();return;}
  const r=new SR(),t=$("#dex textarea");$("#dex .vcard")?.remove();dex.rec=r;r.lang=prefs.dex.lang;r.interimResults=true;dexState("Listening…","listen");let said="";
  r.onresult=e=>{said=[...e.results].map(x=>x[0].transcript).join("");t.value=said;};
  r.onerror=e=>toast(e.error==="not-allowed"?"Allow the microphone for this site, then try again.":"I could not hear that. Try again.",true);
  r.onend=()=>{dex.rec=null;dexState("Ready","");if(said.trim()&&!dex.busy)$("#dex form").requestSubmit();};
  r.start();
};

/* ---------- Conversation ---------- */
const addTo=html=>{const log=$("[data-dex-log]");$(".dex-hi",log)?.remove();log.insertAdjacentHTML("beforeend",html);log.scrollTop=log.scrollHeight;return log.lastElementChild;};
function md(text){
  const inl=s=>esc(s).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/`([^`]+)`/g,"<code>$1</code>"),out=[];let list=null,tbl=null;
  const end=()=>{if(list){out.push(`<${list.t}>${list.i.map(x=>`<li>${x}</li>`).join("")}</${list.t}>`);list=null;}if(tbl){const [h,...b]=tbl;out.push(`<div class="tw"><table><thead><tr>${h.map(c=>`<th>${inl(c)}</th>`).join("")}</tr></thead><tbody>${b.map(r=>`<tr>${r.map(c=>`<td>${inl(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);tbl=null;}};
  String(text||"").split("\n").forEach(l=>{let m;if(/^\s*\|.*\|\s*$/.test(l)){if(list)end();const c=l.trim().slice(1,-1).split("|").map(x=>x.trim());if(!c.every(x=>/^:?-+:?$/.test(x)))(tbl??=[]).push(c);}else if((m=l.match(/^\s*(?:[-•*]|(\d+)[.)])\s+(.*)$/))){const t=m[1]?"ol":"ul";if(tbl||list&&list.t!==t)end();(list??={t,i:[]}).i.push(inl(m[2]));}else{end();if((m=l.match(/^#{1,4}\s+(.*)$/)))out.push(`<h4>${inl(m[1])}</h4>`);else if(l.trim())out.push(`<p>${inl(l)}</p>`);}});end();return out.join("");
}
const YES=/^(?:(?:ha+n?|hya+n?|hyan|ji|yes|yep|ok|okay|sure|confirm|approve|do it|go ahead|thik ache|koro|kore dao|kar do|haan karo|হ্যাঁ|হ্যা|জি|করো|করে দাও|ঠিক আছে|हाँ|हां|जी|करो|कर दो|ठीक है)[\s,.!]*)+$/iu,NO=/^(?:(?:no|nope|na|naa|cancel|stop|bad dao|thak|nahi|nahin|mat karo|না|বাতিল|থাক|नहीं|मत करो|रद्द)[\s,.!]*)+$/iu;
async function dexAsk(text){
  if(!dex.open)await openDex();
  if(dex.busy)return;
  addTo(`<div class="me">${esc(text)}</div>`);
  if(dex.wait){if(YES.test(text)){dexApprove();return;}if(NO.test(text)){dexCancel();return;}}
  const cmd=localCommand(text);
  if(cmd){dex.chat.push({role:"user",content:text},{role:"assistant",content:cmd.label+"."});const t0=performance.now();try{const x=await cmd.run();if(x?.change)cmd.label+=`: ${x.change}`;}catch(e){cmd.bad=true;cmd.label=e.message;}addTo(`<div class="done ${cmd.bad?"bad":""}">${ic(cmd.bad?"x":"check")}<span>${esc(cmd.label)}</span>${cmd.bad?"":`<small>${Math.max(1,Math.round(performance.now()-t0))} ms</small>`}</div>`);if(innerWidth<=900&&!cmd.bad)ACT.dexClose();return;}
  if(voice.on){voiceType(text);return;}
  dex.chat.push({role:"user",content:text});await dexRun();
}
const stepHtml=s=>`<li class="${s.ok===false?"bad":""}">${ic(s.type==="hand"?(s.ok===false?"x":"edit"):s.type==="ui"?"out":s.type==="proposal"?"edit":s.ok===false?"x":"check")}<span>${esc(s.type==="ui"?({open_section:`Opened ${NAV_META[s.ui.section]?.[0]||s.ui.section}`,open_form:`Opened the ${s.ui.form} form`,open_student:"Opened the student",set_theme:`Switched to ${s.ui.theme} mode`}[s.ui.action]||s.label):s.type==="switch"?"First AI model was busy, using the next one":s.label)}</span><small>${esc(s.type==="ui"||s.type==="switch"?"":s.detail||"")}</small></li>`;
function followStep(s){if(s.section&&prefs.dex.follow&&s.ok!==false&&state.page!==s.section&&navItems().some(x=>x.id===s.section)&&!$("#modal-root").children.length&&!planner.dirty()&&innerWidth>900)navigate(s.section);}
/* Screen steps from typed chat run through the same code as voice, and the real result goes back to the model. */
async function dexHand(u,draw){
  const words=()=>$$("#dex .me").at(-1)?.textContent||"";
  try{return HAND_TOOLS.has(u.action)?await handsTool(u.action,u,words,draw):await screenTool(u,draw);}catch(e){draw({label:e.message,ok:false});return {status:"error",message:e.message};}
}
async function dexRun(){
  dex.busy=true;dex.stop=false;const t0=Date.now(),send=$("[data-dex-send]");send.innerHTML=ic("stop");send.setAttribute("aria-label","Stop");
  const run=addTo(`<div class="run"><ol></ol><div class="now"><i></i><span>Reading your request</span><small></small></div></div>`),ol=$("ol",run),now=$(".now span",run),clock=setInterval(()=>{const s=$(".now small",run);if(s)s.textContent=Math.round((Date.now()-t0)/1000)+"s";},500);
  dexState("Working","work");let turn=[],skip=[],props=[],answer="",model="",n=0;
  const log=$("[data-dex-log]"),down=()=>{log.scrollTop=log.scrollHeight;};
  try{
    for(let i=0;i<12&&!dex.stop;i++){
      const r=await api("/api/ai/agent",{method:"POST",body:JSON.stringify({messages:dex.chat.slice(-24),turn,skip_models:skip,single_step:true,share_workspace:prefs.dex.share,external_ai_consent:true,segment:state.page,spoken:!!dex.spoken})});
      if(dex.stop)break;
      skip=[...new Set([...skip,...(r.failed_models||[])])];model=r.model||model;
      for(const s of r.steps||[]){
        if(s.type!=="ui"){n++;ol.insertAdjacentHTML("beforeend",stepHtml(s));down();}
        if(s.type==="ui"&&s.ui){const res=await dexHand(s.ui,x=>{n++;ol.insertAdjacentHTML("beforeend",stepHtml({type:"hand",ok:true,...x}));down();}),slot=(r.turn||[]).findLast?.(m=>m.role==="tool"&&m.tool_call_id===s.call_id);if(slot&&res)slot.content=JSON.stringify(res).slice(0,9000);}
        else followStep(s);
      }
      props.push(...(r.proposals||[]));
      if(r.done){answer=r.answer;break;}
      turn=r.turn;now.textContent=["Thinking about what I found","Checking the details","Putting it together"][Math.min(i,2)];down();
    }
    if(dex.stop)answer=props.length?"":"Stopped. Nothing was changed.";
    else if(!answer&&!props.length)answer="I could not finish this in one go. Try asking for one thing at a time.";
    if(answer){dex.chat.push({role:"assistant",content:answer});addTo(`<div class="ai">${md(answer)}</div>`);}
  }catch(e){dex.chat.pop();addTo(`<div class="ai err"><p>${esc(e.message)}</p>${isOwner()&&/key|provider/i.test(e.message)?ub("Add an AI key","dexSetup","s p"):ub("Try again",`dexRetry`,"s")}</div>`);dex.last=e;}
  finally{clearInterval(clock);$(".now",run)?.remove();if(n){run.classList.add("fin");run.insertAdjacentHTML("afterbegin",`<button type="button" class="sum" data-u="dexSteps">${ic("check")}${plural(n,"step")} in ${((Date.now()-t0)/1000).toFixed(1)}s${ic("right")}</button>`);}else run.remove();
    dex.busy=false;send.innerHTML=ic("up");send.setAttribute("aria-label","Send");dexState("Ready","");}
  if(props.length&&!dex.stop){const asked=dex.chat.filter(c=>c.role==="user").at(-1)?.content||"";dex.more=MORE_TO_DO.test(asked)?(dex.moreLeft??3):0;dex.queue=props.slice(0,12);await nextProposal();}
}
ACT.dexSteps=(_a,b)=>b.parentElement.classList.toggle("show");
ACT.dexRetry=(_a,b)=>{const u=$$("#dex .me").at(-1)?.textContent;b.closest(".ai").remove();if(u&&!dex.busy){dex.chat.push({role:"user",content:u});dexRun();}};

/* ---------- Changes ---------- */
const nameOf={order_id:v=>{const o=(state.orders||[]).find(x=>Number(x.id)===Number(v));return o?`${o.customer} · ${o.order_no}`:null;},user_id:v=>person(v),employee_id:v=>person(v),recipient_id:v=>person(v),manager_id:v=>person(v),product_id:v=>(state.products||[]).find(x=>Number(x.id)===Number(v))?.name,batch_id:v=>(state.batches||[]).find(x=>Number(x.id)===Number(v))?.name,installment_id:v=>{const i=(state.installments||[]).find(x=>Number(x.id)===Number(v));return i?`${i.customer} · ${i.label}`:null;},invoice_id:v=>(state.invoices||[]).find(x=>Number(x.id)===Number(v))?.invoice_no,customer_id:v=>(state.orders||[]).find(x=>Number(x.customer_id)===Number(v))?.customer};
function person(v){return Number(v)===Number(state.user.id)?state.user.name:(state.team||[]).find(x=>Number(x.id)===Number(v))?.name;}
const MONEY=/amount|price|fee|discount(?!_)|booking_amount/;
function lines(p,op){const out=[],lab=k=>titleCase(k.replace(/_id$/,"")).replace("Emi","EMI");
  for(const [k,v] of Object.entries(p||{})){if(v===null||v===""||v===undefined)continue;
    if(k==="customer"&&typeof v==="object")out.push(["Student",[v.name,v.phone].filter(Boolean).join(" · ")]);
    else if(k==="items"&&Array.isArray(v))v.forEach(i=>out.push(["Course",`${nameOf.product_id(i.product_id)||`Item ${i.product_id}`}${num(i.quantity)>1?` × ${i.quantity}`:""}${num(i.discount)?`, ${inr(i.discount)} off`:""}`]));
    else if(k==="weeks"&&Array.isArray(v))v.forEach(w=>out.push([`Week of ${dShort(w.week_start)}`,w.days?Object.entries(w.days).map(([d,n])=>`${dShort(d)}: ${n}`).join(", "):`${w.target} sales`]));
    else if(k==="courses"&&Array.isArray(v))v.forEach(c=>out.push([nameOf.product_id(c.product_id)||"Course",`${c.target} sales`]));
    else if(k==="days"&&typeof v==="object")out.push(["Days",Object.entries(v).filter(x=>Number(x[1])).map(([d,n])=>`${dShort(d)}: ${n}`).join(", ")||"None"]);
    else if(nameOf[k])out.push([k==="user_id"||k==="recipient_id"?"Person":k==="order_id"?"Sale":lab(k),nameOf[k](v)||`Number ${v}`]);
    else if(k==="id"){const r={update_product:"product_id",archive_product:"product_id",update_batch:"batch_id",remove_batch:"batch_id",delete_product:"product_id"}[op];if(!r)continue;out.push([r?lab(r):"Record",(r&&nameOf[r](v))||`Number ${v}`]);}
    else if(Array.isArray(v))out.push([lab(k),v.map(x=>typeof x==="object"?Object.entries(x).map(([a,b])=>`${lab(a)} ${nameOf[a]?.(b)||b}`).join(", "):x).join("; ")]);
    else if(typeof v==="object")out.push([lab(k),Object.entries(v).map(([a,b])=>`${a}: ${b}`).join(", ")]);
    else out.push([lab(k),MONEY.test(k)&&!/mode|label/.test(k)?inr(v):typeof v==="boolean"?(v?"Yes":"No"):/^\d{4}-\d{2}-\d{2}$/.test(v)?day(v):String(v).replaceAll("_"," ")]);}
  return out;}
async function nextProposal(){
  const p=dex.queue.shift();dex.wait=null;if(!p){if(dex.more>0&&!voice.on&&!dex.busy&&!dex.stop){dex.moreLeft=dex.more-1;dex.more=0;dex.chat.push({role:"user",content:"[The app: those changes are saved. Do the rest of my last request now. If nothing is left, just say so in one short sentence.]"});await dexRun();dex.moreLeft=undefined;}return;}
  await state.commonPromise;
  const auto=prefs.dex.auto&&SAFE_OPS.has(p.operation),rows=lines(p.payload,p.operation);
  const card=addTo(`<div class="ask ${auto?"auto":""}"><header><strong>${esc(OP_NAME[p.operation]||"Make this change")}</strong>${dex.queue.length?`<small>${dex.queue.length} more after this</small>`:""}</header><p>${esc(p.summary)}</p><dl>${rows.map(([a,b])=>`<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl><footer>${ub("Cancel","dexNo","")}${ub("Yes, do it","dexYes","p","check")}</footer></div>`);
  dex.wait={p,card};down();if(auto)await dexApprove(true);else dexState("Waiting for your yes","ask");
}
async function dexApprove(quiet){
  const w=dex.wait;if(!w||w.going)return {ok:false,error:"This is already being saved."};w.going=true;const {p,card}=w,foot=$("footer",card);foot.innerHTML=`<span class="now"><i></i><span>Saving</span></span>`;dexState("Saving","work");
  try{
    state.undoId=null;const r=await post("/api/ai/action",{operation:p.operation,payload:p.payload,summary:p.summary}),back=state.undoId?.id;state.undoId=null;
    if(r?.error||r?.ok===false||(p.operation!=="open_section"&&!(r?.ok||r?.id||r?.payout_id)))throw new Error(r?.error||"The app did not confirm this change. Check the record before trying again.");
    dex.wait=null;const res={ok:true,info:{saved:p.summary,...(r.order_no?{order_no:r.order_no}:{}),...(r.invoice_no?{invoice_no:r.invoice_no}:{}),...(r.id?{id:r.id}:{}),...(r.message?{note:r.message}:{}),...(r.first_password?{note:"A first password was made. It is on the screen, tell the user to copy it."}:{})}};card.classList.add("ok");if(r.first_password)$("dl",card).insertAdjacentHTML("beforeend",`<div><dt>Login email</dt><dd>${esc(r.login_email)}</dd></div><div><dt>First password</dt><dd><code>${esc(r.first_password)}</code></dd></div>`);if(r.message)$("p",card).insertAdjacentHTML("beforeend",` <b>${esc(r.message)}</b>`);foot.innerHTML=`${ic("check")}<b>Saved</b>${r.order_no||r.invoice_no?`<small>${esc([r.order_no,r.invoice_no].filter(Boolean).join(" · "))}</small>`:""}${back?ub("Undo",`undo:${back}`,"s g","undo"):""}`;
    dex.chat.push({role:"assistant",content:`[Saved in the app: ${p.summary}${r.order_no?" · "+r.order_no:""}]`});
    p.done?.(res);if(!quiet)voiceTell(`The user pressed Yes on screen. Saved: ${p.summary}. Confirm in a few words.`);
    const fresh=(async()=>{await loadCommon();const page=OP_PAGE[p.operation];if(!planner.dirty())await navigate(page&&prefs.dex.follow&&innerWidth>900&&navItems().some(i=>i.id===page)?page:state.page);})().catch(()=>{});
    dexState(voice.on?"Listening":"Ready",voice.on?"listen":"");if(!voice.on)await fresh;await nextProposal();return res;
  }catch(e){w.going=false;card.classList.add("err");foot.innerHTML=`<b class="bad">Not saved: ${esc(e.message)}</b>${ub("Close","dexNo","s")}${ub("Try again","dexYes","s p")}`;dexState("Needs you","ask");const res={ok:false,error:e.message};if(p.done){p.done(res);p.done=null;}return res;}
}
function dexCancel(quiet){const w=dex.wait;if(!w||w.going)return;dex.wait=null;dex.more=0;w.card.classList.add("no");$("footer",w.card).innerHTML="<small>Cancelled. Nothing was changed.</small>";dex.chat.push({role:"assistant",content:`[The user cancelled: ${w.p.summary}]`});dexState("Ready","");if(quiet!==true)voiceTell(`The user pressed Cancel. Nothing was changed: ${w.p.summary}.`);nextProposal();}
ACT.dexYes=()=>dexApprove();ACT.dexNo=()=>dexCancel();

/* ---------- Command bar ---------- */
(()=>{const i=$("#command"),f=$("#command-form"),hint=$("#command-hint");if(!i)return;
  const show=()=>{const v=i.value.trim(),c=v&&localCommand(v),q=v.toLowerCase(),st=v.length>1?[...new Map((state.orders||[]).filter(o=>o.customer.toLowerCase().includes(q)).map(o=>[o.customer_id,o.customer])).entries()].slice(0,4):[],pg=v?navItems().filter(n=>n.label.toLowerCase().includes(q)).slice(0,4):navItems().slice(0,6);
    hint.innerHTML=`${c?`<button type="submit">${ic("out")}<span>${esc(c.label.replace(/^Opened/,"Open"))}</span><kbd>Enter</kbd></button>`:""}${pg.filter(p=>p.id!==c?.page).map(p=>`<button type="button" data-u="cmdGo:${p.id}">${ic(p.icon)}<span>${esc(p.label)}</span></button>`).join("")}${st.map(([id,n])=>`<button type="button" data-u="cmdStudent:${id}">${ic("users")}<span>${esc(n)}</span></button>`).join("")}${v&&!c?`<button type="submit">${ic("spark")}<span>Ask Desk AI: ${esc(v)}</span><kbd>Enter</kbd></button>`:""}`;hint.hidden=false;};
  const done=()=>{i.value="";i.blur();hint.hidden=true;};
  i.onfocus=i.oninput=show;i.onblur=()=>setTimeout(()=>hint.hidden=!f.contains(document.activeElement),150);
  f.onkeydown=e=>{const b=[...$$("button",hint)],at=b.indexOf(document.activeElement);if(e.key==="ArrowDown"){e.preventDefault();(b[at+1]||b[0])?.focus();}if(e.key==="ArrowUp"){e.preventDefault();at<=0?i.focus():b[at-1].focus();}if(e.key==="Escape")done();};
  f.onsubmit=async e=>{e.preventDefault();const v=i.value.trim();if(!v)return;const c=localCommand(v);done();if(c&&!c.bad)await c.run();else openDex(v);};
  ACT.cmdGo=p=>{done();navigate(p);};ACT.cmdStudent=id=>{done();openStudentProfile(Number(id));};
})();
/* voice.js starts the app once everything is loaded */
