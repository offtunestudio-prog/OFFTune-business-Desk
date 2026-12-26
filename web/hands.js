"use strict";
/* The assistant's hands: it writes into the open form while you talk, presses the same buttons you would,
   and shows every step. Both live voice and typed chat use this file. */
const HANDS={
  alias:{name:"customer_name",student:"customer_name",student_name:"customer_name",customer:"customer_name",mobile:"phone",number:"phone",phone_number:"phone",mail:"email",email_address:"email",product:"course",course_name:"course",qty:"quantity",discount:"discount_value",booking:"booking_amount",booking_fee:"booking_amount",booking_received:"booking_collected",admission:"admission_fee",admission_received:"admission_paid",emi:"installment_count",emis:"installment_count",emi_count:"installment_count",number_of_emis:"installment_count",months:"installment_count",emi_start:"first_due_date",first_emi_date:"first_due_date",seller:"employee_id",sold_by:"employee_id",status:"enrollment_status",start_date:"course_start_date",date:"order_date",note:"notes",order:"order_id",payment_method:"method",paid_by:"method",transaction:"reference",price:"price"},
  /* Words that tell us money really arrived. A booking amount alone does not. */
  paid:"পেয়ে পেলাম পেল দিয়ে দিয়া দিল জমা ক্যাশ নগদ ইউপিআই ব্যাংক কার্ড পেইড পেড রিসিভ হয়েছে হ্যাঁ peye pelam diye dilo joma jama cash upi gpay phonepe bank card cheque paid receiv got yes haan hya hoye দিয়েছে मिल दिया दिए जमा कैश नकद यूपीआई हाँ हां".normalize("NFC").split(" "),
  yes:/^(1|yes|true|ha+n?|received|done|paid|হ্যাঁ|हाँ|हां)$/i,no:/^(0|no|false|na+|not yet|unpaid|না|नहीं)$/i
};
const plainText=v=>String(v??"").toLowerCase().normalize("NFC").replace(/[^\p{L}\p{M}\p{N}]+/gu," ").trim();
const formNow=()=>$("#modal-form");
const labelOf=c=>{const l=c.closest("label");if(l){const t=[...l.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(t)return t.textContent.trim();}return c.getAttribute("aria-label")||c.placeholder||c.name||"";};
const LINE={".product-select":"course",".batch-select":"batch",".qty-input":"quantity",".line-discount":"line_discount"};
/* Every field a person could fill, in order. Hidden ones are left out, except those folded under "More options". */
function formFields(){
  const f=formNow();if(!f)return [];const seen=new Map();
  return [...f.elements].filter(c=>!["hidden","submit","button","file","fieldset"].includes(c.type)&&!c.disabled&&!c.closest(".hidden")&&(c.offsetParent||c.closest("details:not([open])"))).map(c=>{
    const line=Object.entries(LINE).find(([s])=>c.matches(s));let name=line?line[1]:c.name||"";if(!name)return null;
    const n=(seen.get(name)||0)+1;seen.set(name,n);if(n>1&&c.type!=="radio"&&c.type!=="checkbox")name+="_"+n;return {c,name,label:labelOf(c)};
  }).filter(Boolean);
}
const shownValue=c=>c.type==="checkbox"?(c.checked?"yes":"no"):c.tagName==="SELECT"?c.selectedOptions[0]?.textContent.trim()||"":c.value;
function formState(mine=[]){
  const f=formNow();if(!f)return {open:false};
  const fields=formFields().map(({c,name,label})=>{const o={name,label},v=shownValue(c);
    if(v)o.value=(name==="phone"||name==="email"||c.type==="email"||c.type==="tel")&&!mine.includes(name)?"(filled)":v.slice(0,160);
    if(c.required&&!c.value)o.needed=true;if(c.tagName==="SELECT"&&c.options.length>1)o.choices=[...c.options].slice(0,25).map(x=>x.textContent.trim().slice(0,80));return o;});
  return {open:true,form:$("#modal-root h2")?.textContent||"",fields,still_needed:fields.filter(x=>x.needed).map(x=>x.label)};
}
function cleanValue(c,v,name){
  let t=String(v??"").trim();
  if(name==="email"||c.type==="email")return t.toLowerCase().replace(/\s+(at|অ্যাট|এট|एट)\s+/g,"@").replace(/\s+(dot|ডট|डॉट)\s+/g,".").replace(/\s+/g,"");
  if(name==="phone"||c.type==="tel")return t.replace(/[^\d+]/g,"");
  if(c.type==="number"){const n=t.replace(/[₹,\s]/g,"").match(/-?\d+(\.\d+)?/);return n?n[0]:"";}
  if(c.type==="date"){if(/^\d{4}-\d{2}-\d{2}/.test(t))return t.slice(0,10);const k=plainText(t);if(["today","aaj","আজ","आज"].includes(k))return today();if(["tomorrow","kal","কাল"].includes(k))return isoAdd(today(),1);return "";}
  return t;
}
function pickOption(c,v){
  const w=plainText(v),O=[...c.options].filter(o=>!o.disabled);if(!w)return O.find(o=>!o.value)||null;
  const said=HANDS.yes.test(String(v).trim())?"true":HANDS.no.test(String(v).trim())?"false":null;if(said&&O.some(o=>o.value==="true"))return O.find(o=>o.value===said);
  const exact=O.find(o=>plainText(o.value)===w||plainText(o.textContent)===w);if(exact)return exact;
  const words=w.split(" ").filter(x=>x.length>1||/\d/.test(x)),score=O.map(o=>{const t=" "+plainText(o.textContent)+" ";return {o,n:words.filter(x=>t.includes(" "+x)||x.length>3&&t.includes(x)).length/Math.max(1,words.length)};}).sort((a,b)=>b.n-a.n);
  return score[0]?.n>=.5&&score[0].n>(score[1]?.n||0)?score[0].o:score[0]?.n===1?score[0].o:null;
}
const glow=(n,c="ai-fill")=>{n.classList.remove(c);void n.offsetWidth;n.classList.add(c);setTimeout(()=>n.classList.remove(c),1500);};
async function writeInto(c,v){
  const box=c.closest("details");if(box)box.open=true;c.scrollIntoView({block:"center",behavior:prefs.motion?"smooth":"auto"});glow(c);
  if(prefs.motion&&!document.hidden&&["text","email","tel","textarea"].includes(c.type)&&v.length>1){const wait=Math.min(34,520/v.length);for(let i=1;i<=v.length;i++){c.value=v.slice(0,i);await new Promise(r=>setTimeout(r,wait));}}
  c.value=v;c.dispatchEvent(new Event("input",{bubbles:true}));c.dispatchEvent(new Event("change",{bubbles:true}));
}
/* "Got it by UPI" must not be saved as cash. */
const PAY_WORDS={UPI:"upi ইউপিআই gpay phonepe paytm জিপে গুগল পে ফোনপে পেটিএম यूपीआई",Cash:"cash ক্যাশ নগদ nogod कैश नकद","Bank Transfer":"bank neft imps rtgs ব্যাংক ব্যাঙ্ক बैंक",Card:"card কার্ড कार्ड",Cheque:"cheque check চেক चेक"};
const saidMethod=text=>{const w=" "+plainText(text)+" ",hit=Object.keys(PAY_WORDS).filter(k=>PAY_WORDS[k].normalize("NFC").split(" ").some(x=>x!=="পে"&&x!=="গুগল"&&w.includes(" "+x)));return hit.length===1?hit[0]:"";};
const lately=heard=>[...dex.chat.filter(c=>c.role==="user").slice(-3).map(c=>c.content),heard?.()||""].join(" ").toLowerCase().normalize("NFC");
async function fillForm(args,say,heard){
  if(!formNow())return {status:"no_form",message:"No form is open. Open one first with control_app open_form."};
  const list=(Array.isArray(args.fields)?args.fields:Object.entries(args.fields||{}).map(([name,value])=>({name,value}))).slice(0,30),done=[],problems=[];
  for(const it of list){
    const asked=String(it.name||"").toLowerCase().trim().replace(/\s+/g,"_"),F=formFields(),by=n=>F.find(x=>x.name.toLowerCase()===n);
    let hit=by(asked)||by(HANDS.alias[asked]||"")||F.find(x=>plainText(x.label)===plainText(it.name))||F.find(x=>plainText(x.label).includes(plainText(it.name)));
    if(!hit&&/^(course|batch|quantity|line_discount)_\d$/.test(asked)&&$("#add-line")){$("#add-line").click();hit=formFields().find(x=>x.name===asked);}
    if(!hit){problems.push({name:it.name,problem:"This form has no such field right now"});continue;}
    const c=hit.c;
    if((hit.name==="booking_collected"||hit.name==="admission_paid")&&HANDS.yes.test(String(it.value).trim().split(/[\s,]/)[0])&&c.value!=="true"&&!HANDS.paid.some(w=>lately(heard).includes(w))){problems.push({name:hit.name,problem:"Left as Not yet, because the user has not said this money came in. Ask if it was received, and by cash, UPI or bank."});continue;}
    if(c.type==="checkbox"){c.checked=HANDS.yes.test(String(it.value).trim());c.dispatchEvent(new Event("change",{bubbles:true}));glow(c.closest("label")||c);}
    else if(c.tagName==="SELECT"){const o=pickOption(c,it.value);if(!o){problems.push({name:hit.name,problem:`No choice matches "${it.value}"`,choices:[...c.options].slice(0,25).map(x=>x.textContent.trim())});continue;}await writeInto(c,o.value);}
    else{const v=cleanValue(c,it.value,hit.name);if(!v&&String(it.value||"").trim()){problems.push({name:hit.name,problem:`"${it.value}" is not a valid ${c.type}`});continue;}await writeInto(c,v);if(hit.name==="phone"&&v&&!v.startsWith("+")){const n=v.replace(/^(91(?=\d{10}$)|0(?=\d{10}$))/,"").length;if(n!==10)problems.push({name:"phone",problem:`This has ${n} digits, and a mobile number has 10. Read it back digit by digit and ask the user to say it again.`});}if(v&&!c.checkValidity())problems.push({name:hit.name,problem:c.validationMessage});}
    done.push(hit.name);say({label:`${hit.label}: ${shownValue(c)||"cleared"}`});
  }
  for(const [flag,way] of [["booking_collected","booking_method"],["admission_paid","admission_method"]]){
    const F=formFields(),m=F.find(x=>x.name===way);if(!m||!done.includes(flag)||done.includes(way)||F.find(x=>x.name===flag)?.c.value!=="true")continue;
    const o=pickOption(m.c,saidMethod(heard?.()||"")||"-");
    if(o){await writeInto(m.c,o.value);done.push(way);say({label:`${m.label}: ${shownValue(m.c)}`});}else problems.push({name:way,problem:`"${m.label}" still shows ${shownValue(m.c)}. If the user said another way, write it now. If they did not say, ask.`});
  }
  return {status:done.length?"written":"nothing_written",written:done,...(problems.length?{problems}:{}),form:formState(done),saved:false};
}
/* Saving needs the person's own words: a clear "save" or "record", or a short yes. */
const SAVE_STEMS="save sev seve seiv rekord record recod submit sabmit confirm konfarm done entry joma jama likhe rakho rekhe add সেভ সেইভ সেব সেফ রেকর্ড রেকড সাবমিট কনফার্ম ডান এন্ট্রি জমা রাখো রেখে অ্যাড এড যোগ ফাইনাল सेव रिकॉर्ड रेकॉर्ड रिकार्ड सबमिट कन्फर्म जमा डन".normalize("NFC").split(" ");
function saidSave(text){
  const w=wordsOf(softNo(text)).slice(-24),at=w.findLastIndex(x=>SAVE_STEMS.some(k=>x.startsWith(k)));
  if(at<0)return w.length>0&&w.length<9&&clearYes(text);
  return !w.slice(at+1,at+4).some(x=>V_NO.has(x))&&!w.slice(Math.max(0,at-2),at).some(x=>["dont","don","not","mat","no","na","না","मत"].includes(x));
}
async function submitForm(heard,say,told=""){
  const f=formNow(),b=f&&$("button[type=submit]",f);if(!b)return {status:"no_form",message:"No form is open to save."};
  const agreed=()=>saidSave(heard())||heard().trim().length>1&&!saidNo(heard())&&saidSave(told);
  for(let i=0;i<15&&!agreed();i++)await new Promise(r=>setTimeout(r,100));                                  // the transcript can arrive just after the tool call
  if(!agreed())return {status:"not_clear",message:"Not saved yet. The app did not hear 'save' or 'record it'. Ask once more in a few words, or the user can press the button."};
  if(!f.checkValidity()){const bad=formFields().filter(x=>!x.c.checkValidity());bad[0]?.c.closest("details")?.setAttribute("open","");bad.forEach(x=>glow(x.c,"ai-miss"));return {status:"not_saved",still_needed:bad.map(x=>`${x.label}: ${x.c.validationMessage}`)};}
  const title=$("#modal-root h2")?.textContent||"form",note=$("#toast");if(note){note.textContent="";note.classList.remove("error");}glow(b,"ai-hit");b.click();
  for(let i=0;i<120;i++){await new Promise(r=>setTimeout(r,100));const t=$("#toast"),msg=t?.firstChild?.textContent||"";if(formNow()!==f){await new Promise(r=>setTimeout(r,350));say({label:`Saved: ${title}`});return {status:"saved",message:$("#toast")?.firstChild?.textContent.trim()||"Saved",can_undo:true};}if(msg&&t.classList.contains("error")){say({label:msg,ok:false});return {status:"not_saved",message:msg};}}
  return {status:"unknown",message:"The app is still saving. Check the screen."};
}
const seen=n=>n.offsetParent!==null&&!n.closest("[hidden],.hidden,[aria-hidden=true],#dex,#voice-pill,#party");
const wordsOn=n=>(n.getAttribute("aria-label")||n.innerText||n.title||"").replace(/\s+/g," ").trim();
function pressables(){allRows();const root=$("#modal-root").children.length?[$("#modal-root")]:[$("#content"),$("header"),$("#nav")];return root.filter(Boolean).flatMap(r=>[...r.querySelectorAll("button,[data-u],summary,a[href^='#']")]).filter(n=>seen(n)&&!n.disabled&&wordsOn(n));}
const hidePrivate=t=>t.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g,"[email]").replace(/\+?\d[\d\s-]{8,}\d/g,"[phone]");
function readScreen(){
  const labels=[...new Set(pressables().filter(n=>!n.closest("#nav")).map(n=>wordsOn(n).slice(0,70)))].slice(0,60);
  return {status:"done",page:NAV_META[state.page]?.[0]||state.page,text:hidePrivate(($("#modal-root .modal")||$("#content")).innerText.replace(/\n{2,}/g,"\n")).slice(0,3500),can_press:labels,...(formNow()?{form:formState()}:{})};
}
const RISKY=/\b(delete|remove|void|erase|sign ?out|log ?out|reset|refund|disconnect|restore)\b/i;
async function pressButton(label,heard,say){
  const want=plainText(label);if(!want)return {status:"error",message:"Say which button."};
  const L=pressables().map(n=>({n,t:plainText(wordsOn(n))})),hit=L.find(x=>x.t===want)||L.filter(x=>x.t.startsWith(want)).sort((a,b)=>a.t.length-b.t.length)[0]||L.filter(x=>x.t.includes(want)).sort((a,b)=>a.t.length-b.t.length)[0]||(want.length>3?L.filter(x=>want.includes(x.t)&&x.t.length>3).sort((a,b)=>b.t.length-a.t.length)[0]:null);
  if(!hit)return {status:"not_found",message:"No button with those words is on screen.",can_press:[...new Set(L.map(x=>wordsOn(x.n).slice(0,60)))].slice(0,45)};
  const name=wordsOn(hit.n).slice(0,60);
  if(hit.n.type==="submit"&&hit.n.closest("#modal-form")&&!RISKY.test(name))return submitForm(heard,say);
  if(RISKY.test(name)||hit.n.type==="submit"){for(let i=0;i<10&&!clearYes(heard());i++)await new Promise(r=>setTimeout(r,100));if(!clearYes(heard()))return {status:"needs_yes",message:`"${name}" can remove something. Say what it will do and ask for a yes.`};}
  hit.n.scrollIntoView({block:"center"});glow(hit.n,"ai-hit");await new Promise(r=>setTimeout(r,prefs.motion?230:0));
  const before=state.page;hit.n.click();await new Promise(r=>setTimeout(r,450));say({label:`Pressed ${name}`});
  return {status:"done",pressed:name,page:NAV_META[state.page]?.[0]||state.page,...(state.page!==before?{moved:true}:{}),...(formNow()?{form:formState()}:{}),note:"Use read_screen to see the result."};
}
/* One door for both kinds of chat. `heard` gives the person's latest words; `say` draws a step. */
async function handsTool(name,args,heard,say){
  if(name==="fill_form")return fillForm(args,say,heard);
  if(name==="submit_form")return submitForm(heard,say,args.heard);
  if(name==="read_screen"){say({label:"Read the screen"});return readScreen();}
  if(name==="press")return pressButton(args.label,heard,say);
  return {status:"error",message:"Unknown action"};
}
const HAND_TOOLS=new Set(["fill_form","submit_form","read_screen","press"]);
