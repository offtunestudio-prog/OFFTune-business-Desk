/* OFFTune Business Desk · interface core
   Loaded after app.js. Keeps its data calls and forms; replaces navigation, caching,
   the menu, display settings and every main screen (see ui-screens.js, dex.js). */
"use strict";

/* ---------- Icons ---------- */
const ICONS={menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  home:'<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10v9h12v-9"/>',
  money:'<rect x="3.5" y="6.5" width="17" height="11" rx="2.5"/><circle cx="12" cy="12" r="2.4"/>',
  phone:'<path d="M6 4h3l1.6 4-2 1.4a11 11 0 0 0 6 6l1.4-2 4 1.6v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4 6.200A2 2 0 0 1 6 4z"/>',
  bill:'<path d="M6 3.500h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9.5 8.500h5M9.5 12h5"/>',
  out:'<path d="M7 17 17 7M9 7h8v8"/>',
  target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>',
  spark:'<path d="M12 4v16M7 8v8M17 8v8M2.5 11v2M21.5 11v2"/>',
  team:'<circle cx="9" cy="9" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 6.500a3 3 0 0 1 0 5.800M17 14.200a5 5 0 0 1 3.5 4.8"/>',
  box:'<path d="m12 3.5 7.5 4.200v8.600L12 20.500l-7.5-4.200V7.700z"/><path d="m4.8 7.9 7.2 4 7.2-4M12 12v8.3"/>',
  cal:'<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M8 3.500v4M16 3.500v4M4 10.500h16"/>',
  chart:'<path d="M5 19v-6M10 19V6M15 19v-9M20 19V9"/>',
  report:'<path d="M4 17.5 9.5 12l3.5 3.500L20 8"/><path d="M15 8h5v5"/>',
  mail:'<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7.5 7.5 5.5 7.5-5.5"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 3.500v2.200M12 18.300v2.200M3.5 12h2.200M18.3 12h2.200M6 6l1.5 1.500M16.5 16.5 18 18M18 6l-1.5 1.500M7.5 16.5 6 18"/>',
  users:'<circle cx="12" cy="8" r="3.3"/><path d="M5 19.500a7 7 0 0 1 14 0"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',search:'<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
  undo:'<path d="M9 7H15a5 5 0 0 1 0 10H8"/><path d="M12 3 8 7l4 4"/>',
  music:'<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>',
  check:'<path d="m5 12.5 4.5 4.500L19 7.5"/>',left:'<path d="m14.5 6-6 6 6 6"/>',right:'<path d="m9.5 6 6 6-6 6"/>',
  mic:'<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.500a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  up:'<path d="M12 19V5M6 11l6-6 6 6"/>',stop:'<rect x="7" y="7" width="10" height="10" rx="2"/>',more:'<path d="M5.5 12h.01M12 12h.01M18.5 12h.01"/>',
  edit:'<path d="M4.5 19.500h4L19 9l-4-4L4.5 15.500z"/>',trash:'<path d="M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7"/>',eye:'<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.400M18.4 5.6 17 7M7 17l-1.4 1.4"/>',moon:'<path d="M20 14.500A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.500z"/>',
  sliders:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',bell:'<path d="M6.5 16.500V11a5.5 5.5 0 0 1 11 0v5.500l1.5 1.500H5zM10 20.500h4"/>',
  chat:'<path d="M4.5 5.500h15v10.500H11l-4.5 3.500V16h-2z"/>',drag:'<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>',print:'<path d="M7 9V4.500h10V9M7 17H4.500V9.500h15V17H17"/><rect x="7" y="14" width="10" height="6"/>',side:'<rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="M9.5 5v14"/>'
};
const ic=name=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]||ICONS.box}</svg>`;

/* ---------- Small helpers ---------- */
const num=v=>Number(String(v??0).replace(/,/g,"").replace(/[^0-9.-]/g,""))||0;
const inr=v=>{ if(v===undefined||v===null)return "Hidden"; return inrText((state.settings?.currency||"INR")+num(v)); };
const inrFormat=memo(k=>new Intl.NumberFormat("en-IN",{style:"currency",currency:k.slice(0,3),minimumFractionDigits:+k[3],maximumFractionDigits:+k[3]})),inrText=memo(k=>{const n=Number(k.slice(3));return inrFormat(k.slice(0,3)+(Number.isInteger(n)?0:2)).format(n);});
const total=(rows,key)=>Math.round(rows.reduce((n,r)=>n+num(r[key]),0)*100)/100;
const plural=(n,one,many)=>`${n} ${n===1?one:many||one+"s"}`;
const dShort=memo(s=>s?new Date(`${String(s).slice(0,10)}T00:00:00`).toLocaleDateString("en-IN",{day:"numeric",month:"short"}):"—");
const isoAdd=(iso,n)=>{const d=new Date(`${iso}T00:00:00`);d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;};
const monthName=memo(m=>new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN",{month:"long",year:"numeric"}));
const relDue=iso=>{const n=Math.round((new Date(`${iso}T00:00:00`)-new Date(`${today()}T00:00:00`))/864e5);return n===0?"Today":n===1?"Tomorrow":n===-1?"Yesterday":n<0?`${-n} days late`:n<=7?`In ${n} days`:dShort(iso);};
const initials=n=>String(n||"?").trim().split(/\s+/).slice(0,2).map(w=>w[0]||"").join("").toUpperCase();
const face=(p,size="")=>p?.avatar_data?`<span class="face ${size}"><img src="${esc(p.avatar_data)}" alt=""></span>`:`<span class="face ${size}" aria-hidden="true">${esc(initials(p?.name||p))}</span>`;
/* Progress is the accent colour and turns green at the finish. */
const grade=p=>{const S=[[0,prefs.grad.at(-1)],[.7,prefs.grad.at(-1)],[1,"#2fb984"]],x=Math.max(0,Math.min(1,p||0)),i=Math.max(1,S.findIndex(s=>x<=s[0])),[a,ca]=S[i-1],[b,cb]=S[i],t=(x-a)/(b-a),h=c=>[1,3,5].map(k=>parseInt(c.slice(k,k+2),16)),A=h(ca),Z=h(cb);return "#"+A.map((v,k)=>Math.round(v+(Z[k]-v)*t).toString(16).padStart(2,"0")).join("");};
const meter=(done,goal,label="")=>{const p=goal>0?Math.min(1,done/goal):0;return `<span class="mtr ${goal>0&&done>=goal?"full":""}" style="--p:${p};--g:${grade(p)}" role="img" aria-label="${esc(label||`${done} of ${goal}`)}"></span>`;};
const tag=(text,tone="")=>`<span class="tag ${tone}">${esc(text)}</span>`;
const stat=(label,value,hint="",tone="",act="")=>act?`<button type="button" class="stat ${tone}" data-u="${esc(act)}"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(hint)}</small></button>`:`<div class="stat ${tone}"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(hint)}</small></div>`;
const seg=(name,items,active)=>`<div class="seg" role="group">${items.map(([id,label,count])=>`<button type="button" data-u="${name}:${esc(id)}" class="${String(active)===String(id)?"on":""}" aria-pressed="${String(active)===String(id)}">${esc(label)}${count===undefined?"":`<b>${count}</b>`}</button>`).join("")}</div>`;
const none=(title,text="",action="")=>`<div class="none">${ic("spark")}<strong>${esc(title)}</strong><p>${esc(text)}</p>${action}</div>`;
const act=(label,action,cls="",icon="")=>`<button type="button" class="b ${cls}" data-action="${esc(action)}">${icon?ic(icon):""}${esc(label)}</button>`;
const ub=(label,u,cls="",icon="")=>`<button type="button" class="b ${cls}" data-u="${esc(u)}">${icon?ic(icon):""}${esc(label)}</button>`;
const iconBtn=(icon,label,attr,cls="")=>`<button type="button" class="ib ${cls}" ${attr} aria-label="${esc(label)}" title="${esc(label)}">${ic(icon)}</button>`;
const card2=(title,body,right="",cls="")=>`<section class="card ${cls}"><header><h3>${esc(title)}</h3><div class="row">${right}</div></header>${body}</section>`;
const student=(id,name)=>`<strong class="student-profile-link" role="button" tabindex="0" data-student-profile="${id}">${esc(name)}</strong>`;
const isOwner=()=>state.user?.role==="owner",isManager=()=>state.user?.role==="manager",isEmployee=()=>state.user?.role==="employee";
const allowed=page=>isOwner()||page==="overview"||page==="reminders"||(state.user?.permissions||[]).includes(page==="my-goals"?"targets":page);

/* ---------- Display settings (saved per person) ---------- */
/* The first colour (and the middle one, if there are three) make the gradient. The last is the fine gold touch: hairlines, tips and the main figure.
   The two are never blended into each other, because red blended with gold turns orange. */
const THEMES=[["Red and certificate gold",["#a30f26","#d2b872"]],["Black and gold",["#2b2427","#d2b872"]],["Maroon and antique gold",["#6e0f1f","#bfa662"]],["Royal red and ivory",["#b3122d","#efe6cf"]],["Wine, ruby and gold",["#5a0a18","#a8102a","#d2b872"]],["Emerald and gold",["#0b5f47","#d2b872"]],["Plum and gold",["#4f1f63","#d2b872"]],["Graphite and silver",["#3a3d42","#c9ccd1"]]];
const PREF_DEFAULT={look:4,grad:THEMES[0][1],glow:"rich",theme:"dark",accent:"#a30f26",density:"comfortable",motion:true,particles:true,sand:"on",side:"open",start:"overview",navHidden:[],navOrder:[],homeOrder:[],homeHidden:[],dex:{follow:true,auto:true,share:true,lang:"bn-IN"}};
let prefs=structuredClone(PREF_DEFAULT),prefTimer=null;
try{prefs=mergePrefs(JSON.parse(localStorage.getItem("offtune-prefs")||"{}"));}catch{}
function mergePrefs(p){if(p&&typeof p==="object"&&Object.keys(p).length&&p.look!==4)p={...p,...(p.look===3?{}:{grad:PREF_DEFAULT.grad,glow:"rich"}),look:4,particles:true};   // everyone meets the gold once, and keeps the colours they chose
  const m={...structuredClone(PREF_DEFAULT),...(p&&typeof p==="object"?p:{})};m.dex={...PREF_DEFAULT.dex,...(m.dex||{})};if(!Array.isArray(m.grad)||m.grad.length<2||m.grad.length>3||m.grad.some(c=>!/^#[0-9a-f]{6}$/i.test(c)))m.grad=[...PREF_DEFAULT.grad];m.accent=m.grad[0];for(const k of ["navHidden","navOrder","homeOrder","homeHidden"])if(!Array.isArray(m[k]))m[k]=[];return m;}
function applyPrefs(){
  const root=document.documentElement,dark=prefs.theme==="auto"?matchMedia("(prefers-color-scheme: dark)").matches:prefs.theme==="dark";
  root.dataset.theme=dark?"dark":"light";root.dataset.density=prefs.density;root.dataset.motion=prefs.motion?"on":"off";root.dataset.side=prefs.side;
  const [g1,g2,g3]=prefs.grad;root.dataset.glow=prefs.glow;root.style.setProperty("--accent",g1);root.style.setProperty("--g1",g1);root.style.setProperty("--g2",g3?g2:`color-mix(in srgb,${g1} 52%,#12070a)`);root.style.setProperty("--g3",g3||g2);
  const [r,g,b]=[1,3,5].map(i=>parseInt(prefs.accent.slice(i,i+2),16)/255).map(c=>c<=.03928?c/12.92:((c+.055)/1.055)**2.4),L=.2126*r+.7152*g+.0722*b;
  root.style.setProperty("--on-accent",L>.4?"#111318":"#ffffff");
  const t=$("#theme-toggle");if(t){t.innerHTML=ic(dark?"sun":"moon");t.setAttribute("aria-label",dark?"Use light mode":"Use dark mode");}
}
function setPref(change,rerender=false){
  prefs=mergePrefs({...prefs,...change});applyPrefs();
  try{localStorage.setItem("offtune-prefs",JSON.stringify(prefs));}catch{}
  clearTimeout(prefTimer);prefTimer=setTimeout(()=>{if(state.user)rawApi("/api/preferences",{method:"POST",body:JSON.stringify(prefs)}).catch(()=>{});},600);
  if(rerender){renderNav();navigate(state.page,null,{quiet:true});}
}
applyTheme=theme=>setPref({theme});
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change",()=>prefs.theme==="auto"&&applyPrefs());

/* ---------- Data: show what we have at once, refresh behind it ---------- */
const store=new Map();           // path -> {data,json,at,stale}
const rawApi=api;
const SAVED_PATHS=/^\/api\/(orders|products|batches|team|payments|installments|invoices|expenses|commissions|dashboard|targets|analytics|settings$|incentive|team\/messages|reminders)/;
api=async function(path,options={}){
  const get=String(options.method||"GET").toUpperCase()==="GET";
  const data=await rawApi(path,options);
  if(get){const json=JSON.stringify(data);store.set(path,{data,json,at:Date.now(),stale:false});keepSoon();}
  else if(!path.startsWith("/api/ai/agent")&&path!=="/api/preferences"){store.forEach(e=>e.stale=true);document.dispatchEvent(new CustomEvent("desk:saved",{detail:{path,data,body:options.body}}));}
  return data;
};
/* need(["/api/orders",...]) returns data at once when it is known. */
async function need(paths,{fresh=false}={}){
  return Promise.all(paths.map(path=>{
    if(!path)return null;
    const e=store.get(path);
    if(!e||(fresh&&e.stale))return refetch(path);
    if(e.stale||Date.now()-e.at>25000)revalidate(path);
    return structuredClone(e.data);
  }));
}
const flying=new Map();
function refetch(path){ if(flying.has(path))return flying.get(path); readCache.delete(path); const p=api(path).finally(()=>flying.delete(path)); flying.set(path,p); return p; }
let redrawTimer=null;
function revalidate(path){
  const before=store.get(path)?.json;
  refetch(path).then(()=>{ if(store.get(path)?.json!==before){clearTimeout(redrawTimer);redrawTimer=setTimeout(quietRedraw,60);} }).catch(()=>{});
}
function quietRedraw(){
  if(!state.user||$("#modal-root")?.children.length||planner.dirty()||goal.mine||$("#content .legacy,#content [data-rates]"))return;
  const a=document.activeElement;if(a&&$("#content")?.contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))return;
  navigate(state.page,null,{quiet:true,behind:true});
}
const storeKey=()=>"offtune-data-v1:"+state.user?.id+":"+state.user?.role+":"+[...(state.user?.permissions||[]),...(state.user?.data_permissions||[])].sort().join(",");
/* The last data stays on this device, so the next opening starts from it. Sign-out, another person or the end of the sign-in wipes it. */
let keepTimer=0,keptJson="";
function keepStore(){clearTimeout(keepTimer);keepTimer=0;if(!state.user||state.workspacePreview||!savedSession())return;try{const out={};let size=0;for(const [k,e] of store){if(!SAVED_PATHS.test(k)||e.json.length>600000)continue;size+=e.json.length;if(size>2000000)break;out[k]=e.json;}const json=JSON.stringify(out);if(json===keptJson)return;const key=storeKey();Object.keys(localStorage).filter(k=>k.startsWith("offtune-data")&&k!==key).forEach(k=>localStorage.removeItem(k));localStorage.setItem(key,json);keptJson=json;}catch{}}
const keepSoon=()=>{if(!keepTimer)keepTimer=setTimeout(()=>(window.requestIdleCallback||setTimeout)(keepStore),2500);};
addEventListener("pagehide",keepStore);document.addEventListener("visibilitychange",()=>{if(document.hidden)keepStore();});
function restoreStore(){if(state.workspacePreview)return;try{const saved=JSON.parse(localStorage.getItem(storeKey())||"null");for(const [k,json] of Object.entries(saved||{}))if(!store.has(k))store.set(k,{data:JSON.parse(json),json,at:0,stale:false});}catch{}}
function forgetStore(){clearTimeout(keepTimer);store.clear();forgetDevice();}

loadCommon=async function(){
  const [products,batches,orders,team]=await Promise.all(["/api/products","/api/batches","/api/orders",isEmployee()?null:"/api/team"].map(p=>p?need([p],{fresh:true}).then(r=>r[0]).catch(()=>[]):[]));
  Object.assign(state,{products,batches,orders,team});
  state.commonDataPromises={};
};

/* ---------- Menu ---------- */
const NAV_GROUPS=[["",["overview"]],["Money",["collections","followup","invoices","expenses"]],["Team",["targets","my-goals","incentives","team"]],["Courses",["my-students","products","batches","analytics"]],["",["reports","messages","settings"]]];
const NAV_META={overview:["Home","home"],collections:["Finance","money"],followup:["Outstanding","phone"],invoices:["Invoices","bill"],expenses:["Expenses","out"],targets:["Targets","target"],"my-goals":["My targets","target"],incentives:["Incentives","spark"],team:["Team","team"],"my-students":["My students","users"],products:["Products","box"],batches:["Batches","cal"],analytics:["Course results","chart"],reports:["Reports","report"],messages:["Messages","mail"],settings:["Settings","gear"]};
navItems=function(){
  const role=state.user?.role,skip=role==="employee"?["targets","team","settings","expenses"]:role==="manager"?["my-goals","my-students","settings"]:["my-goals","my-students"];
  return NAV_GROUPS.flatMap(g=>g[1]).filter(id=>!skip.includes(id)&&allowed(id)).map(id=>({id,label:NAV_META[id][0],icon:NAV_META[id][1]}));
};
renderNav=function(){
  const items=navItems(),byId=new Map(items.map(i=>[i.id,i])),custom=prefs.navOrder.filter(id=>byId.has(id));
  const link=i=>`<button type="button" class="nl ${state.page===i.id?"on":""}" data-page="${i.id}" title="${esc(i.label)}" ${state.page===i.id?'aria-current="page"':""}>${ic(i.icon)}<span>${esc(i.label)}</span>${i.id==="messages"?'<b class="nb hidden" id="nav-unread"></b>':i.id==="reminders"?'<b class="nb hidden" id="nav-rings"></b>':""}</button>`;
  const show=id=>byId.has(id)&&(!prefs.navHidden.includes(id)||id===state.page);
  $("#nav").innerHTML=custom.length?[...custom,...items.map(i=>i.id).filter(id=>!custom.includes(id))].filter(show).map(id=>link(byId.get(id))).join("")
    :NAV_GROUPS.map(([label,ids])=>{const list=ids.filter(show);return list.length?`<div class="ng">${label?`<p>${label}</p>`:""}${list.map(id=>link(byId.get(id))).join("")}</div>`:"";}).join("");
  $$("#nav [data-page]").forEach(n=>{n.onpointerenter=()=>prefetchPageData(n.dataset.page);});
  drawTabs(byId);updateNotificationUI();
};
/* Phones: the four sections used most stay under the thumb. They follow the person's own menu order, if there is one. */
function drawTabs(byId){
  const mine=[...prefs.navOrder,"overview","collections","followup","my-students","reminders","messages","invoices"].filter((id,i,a)=>a.indexOf(id)===i&&byId.has(id)&&!prefs.navHidden.includes(id)).slice(0,4);
  $("#tabs").innerHTML=mine.map(id=>`<button type="button" data-tab="${id}" class="${state.page===id?"on":""}">${ic(byId.get(id).icon)}<span>${({followup:"Dues","my-students":"Students"})[id]||esc(byId.get(id).label)}</span></button>`).join("")+`<button type="button" data-u="menu">${ic("menu")}<span>Menu</span></button>`;
  $$("#tabs [data-tab]").forEach(n=>{n.onpointerdown=()=>prefetchPageData(n.dataset.tab);n.onclick=()=>n.dataset.tab===state.page?scrollTo({top:0,behavior:"smooth"}):navigate(n.dataset.tab);});
}
const baseNotify=updateNotificationUI;
updateNotificationUI=function(){baseNotify();const now=Date.now(),n=(state.teamMessages||[]).filter(m=>m.direction==="inbox"&&!m.completed&&(!m.remind_at||new Date(m.remind_at).getTime()<=now)).length,b=$("#nav-unread");if(b){b.textContent=n>99?"99+":n;b.classList.toggle("hidden",!n);}};
prefetchPageData=page=>{(SCREENS[page]?.data?.()||[]).filter(Boolean).forEach(p=>{if(!store.has(p))refetch(p).catch(()=>{});});};
warmWorkspaceRoutes=async function(){
  const pages=navItems().map(i=>i.id).filter(id=>id!=="settings");
  const paths=[...new Set(pages.flatMap(p=>SCREENS[p]?.data?.()||[]).filter(Boolean))].filter(p=>!store.has(p)||Date.now()-store.get(p).at>25000);
  for(let i=0;i<paths.length;i+=4)await Promise.allSettled(paths.slice(i,i+4).map(refetch));
};

/* ---------- Navigation ---------- */
const SCREENS={};                // filled in ui-screens.js: {title,data(),render(data)->html,after()}
let navSeq=0;
navigate=async function(page,_initial=null,{quiet=false,history:push=true,behind=false}={}){
  if(!state.user)return;
  if(page==="targets"&&isEmployee())page="my-goals";
  if(!SCREENS[page]||!navItems().some(i=>i.id===page)){if(page&&page!=="overview")toast("This section is not switched on for your account",true);page="overview";}
  const screen=SCREENS[page],same=state.page===page,seq=++navSeq;
  if(!same&&planner.dirty()&&!confirm("You have unsaved target changes. Leave without saving?"))return;
  if(!same)planner.reset();
  navigationGeneration++;
  state.page=page;
  $$("#nav .nl").forEach(n=>{const on=n.dataset.page===page;n.classList.toggle("on",on);on?n.setAttribute("aria-current","page"):n.removeAttribute("aria-current");});
  $$("#tabs [data-tab]").forEach(n=>n.classList.toggle("on",n.dataset.tab===page));
  if(!$(`#nav [data-page="${page}"]`))renderNav();
  $("#page-title").textContent=NAV_META[page][0];document.title=`${NAV_META[page][0]} · OFFTune`;
  if(push&&!quiet&&location.hash!=="#"+page)window.history[location.hash?"pushState":"replaceState"](null,"","#"+page);
  const box=$("#content-live")||$("#content"),paths=screen.data?.()||[];
  if(!same){scrollTo(0,0);if(paths.some(p=>p&&!store.has(p)))box.innerHTML='<div class="sk"><i></i><i></i><i></i><i></i><b></b></div>';}
  try{
    const data=await need(paths,{fresh:same&&!quiet});
    if(seq!==navSeq)return;
    const y=scrollY,html=await screen.render(data);
    if(seq!==navSeq)return;
    if(behind&&box.lastHtml===html)return;                      // the same page came back: leave the screen alone
    if(html!==undefined){
      const hold=same?{x:$$(".tw,.seg",box).map(n=>n.scrollLeft),y:$$(".tw,.split-l",box).map(n=>n.scrollTop),find:$("[data-filter]",box)?.value}:null;
      const t=document.createElement("template");t.innerHTML=html;if(innerWidth<=760)foldTables(t.content);
      const late=LONG.has(page)&&!(same&&y>500)&&!hold?.find?holdRows(t.content):[];
      box.replaceChildren(t.content);box.lastHtml=html;lateRows=late;if(late.length)addRows(seq);
      if(hold){$$(".tw,.seg",box).forEach((n,i)=>{if(hold.x[i])n.scrollLeft=hold.x[i];});$$(".tw,.split-l",box).forEach((n,i)=>{if(hold.y[i])n.scrollTop=hold.y[i];});const f=$("[data-filter]",box);if(hold.find&&f){f.value=hold.find;f.dispatchEvent(new Event("input",{bubbles:true}));}}
    }
    if(innerWidth<=760)$$(".seg,.set>nav",box).forEach(n=>{const o=n.querySelector(".on");if(o&&n.scrollWidth>n.clientWidth){const a=o.getBoundingClientRect(),b=n.getBoundingClientRect();if(a.right>b.right-30||a.left<b.left)n.scrollLeft+=a.left-b.left-(b.width-a.width)/2;}});   // the chosen tab is always in view
    box.dataset.screen=page;box.classList.remove("in");if(!same&&prefs.motion){void box.offsetWidth;box.classList.add("in");enterFx(box);}
    if(same)scrollTo(0,y);
    screen.after?.(data);
  }catch(e){if(seq===navSeq)box.innerHTML=`<div class="none">${ic("x")}<strong>This section could not load</strong><p>${esc(e.message)}</p>${ub("Try again","reload","p")}</div>`;}
};
/* Phones: a table with many columns becomes one card for each row, with its headings beside the figures. */
function foldTables(box){$$(".tw:not(.fin-t,.grid12,.sheet,.mxt) table",box).forEach(t=>{const H=$$("thead th",t).map(h=>[...h.childNodes].map(c=>c.textContent.trim()).filter(Boolean).join(" ").replace(/^(Week \d) (?=\d)/,"$1, "));if(H.length<5||H.length>9||t.querySelector("tbody .student-profile-link,tbody .mt"))return;t.parentElement.classList.add("fold");$$("tbody tr,tfoot tr",t).forEach(r=>[...r.children].forEach((c,i)=>{if(i&&H[i])c.dataset.l=H[i];}));});}
/* Hundreds of students: the first rows are on the screen at once, the others follow in small groups while the page can already be used. */
const LONG=new Set(["collections","followup","invoices","batches","my-students","expenses","reports","reminders"]),idle=f=>window.requestIdleCallback?requestIdleCallback(f,{timeout:120}):setTimeout(f,16);
let lateRows=[];
function holdRows(root){
  const lists=$$("tbody,ul.list",root),out=[];if(lists.reduce((n,l)=>n+l.children.length,0)<70)return out;
  let room=26;for(const l of lists){const rows=[...l.children],rest=rows.slice(room);room=Math.max(0,room-rows.length);if(rest.length){rest.forEach(r=>r.remove());out.push([l,rest]);}}return out;
}
function putRows(n){while(lateRows.length&&n>0){const [l,rows]=lateRows[0],part=rows.splice(0,n);l.append(...part);n-=part.length;if(!rows.length)lateRows.shift();}}
function addRows(seq){idle(()=>{if(seq!==navSeq)return;putRows(60);if(lateRows.length)addRows(seq);});}
const allRows=()=>putRows(Infinity);     // before anything looks through the whole page
const redraw=(fresh=false)=>navigate(state.page,null,{quiet:fresh!==true});
addEventListener("popstate",()=>{const p=location.hash.slice(1);if(p&&p!==state.page)navigate(p,null,{history:false});});

/* One click handler for every new screen: data-u="name:argument" */
const ACT={
  reload:()=>navigate(state.page),go:p=>navigate(p),
  theme:()=>setPref({theme:document.documentElement.dataset.theme==="dark"?"light":"dark"}),
  side:()=>setPref({side:prefs.side==="open"?"mini":"open"}),
  customize:()=>openCustomize(),
  pay:id=>{openPayment();const s=$("#modal-form [name=order_id]"),o=(state.orders||[]).find(x=>String(x.id)===String(id));if(s&&o){s.value=id;const a=$("#modal-form [name=amount]");if(a){a.value=num(o.next_amount)||"";a.focus();}}},
  menu:()=>document.body.classList.toggle("nav-open")
};
document.addEventListener("click",e=>{
  if(!e.target.closest(".pop"))$$(".pop[open]").forEach(p=>p.removeAttribute("open"));
  if(document.body.classList.contains("nav-open")&&!e.target.closest(".sidebar,#menu-toggle")){document.body.classList.remove("nav-open");e.preventDefault();return;}
  if(e.target.closest("#nav [data-page]"))document.body.classList.remove("nav-open");
  const n=e.target.closest("[data-u]");if(!n||n.disabled)return;
  const i=n.dataset.u.indexOf(":"),name=i<0?n.dataset.u:n.dataset.u.slice(0,i),arg=i<0?"":n.dataset.u.slice(i+1);
  if(ACT[name]){e.preventDefault();ACT[name](arg,n,e);}
});
document.addEventListener("input",e=>{const f=e.target.closest?.("[data-filter]");if(!f)return;allRows();const q=f.value.trim().toLowerCase();let shown=0;$$(f.dataset.filter).forEach(r=>{r.hidden=!!q&&!r.textContent.toLowerCase().includes(q);if(!r.hidden)shown++;});const m=$("[data-nomatch]");if(m)m.hidden=shown>0||!q;});
const finder=(selector,label="Search")=>`<label class="find">${ic("search")}<input type="search" data-filter="${esc(selector)}" placeholder="${esc(label)}" aria-label="${esc(label)}"></label>`;

/* ---------- Customize ---------- */
function customizeBody(){
  const nav=navItems(),order=[...prefs.navOrder.filter(id=>nav.some(i=>i.id===id)),...nav.map(i=>i.id).filter(id=>!prefs.navOrder.includes(id))];
  const home=homeOrder();
  const pick=(key,val,label,extra="")=>`<button type="button" class="pick ${String(prefs[key])===String(val)?"on":""}" data-u="pref:${key}=${val}">${extra}${label}</button>`;
  const rowItem=(kind,id,label,hidden,first,last,lock)=>`<li class="${hidden?"off":""}"><span>${esc(label)}</span>${iconBtn("up","Move up",`data-u="move:${kind},${id},-1" ${first?"disabled":""}`)}${iconBtn("up","Move down",`data-u="move:${kind},${id},1" ${last?"disabled":""}`,"flip")}<label class="sw"><input type="checkbox" data-show="${kind}:${id}" ${hidden?"":"checked"} ${lock?"disabled":""} aria-label="Show ${esc(label)}"><i></i></label></li>`;
  return `<div class="cz">
    <div class="cz-b"><h4>Look</h4><div class="picks">${pick("theme","dark","Dark",ic("moon"))}${pick("theme","light","Light",ic("sun"))}${pick("theme","auto","Follow device",ic("side"))}</div></div>
    <div class="cz-b"><h4>Colours</h4><p class="hint">The first colour fills buttons and headers. The last one is the fine touch on edges and figures.</p><div class="themes">${THEMES.map(([n,c],i)=>`<button type="button" class="theme ${JSON.stringify(prefs.grad)===JSON.stringify(c)?"on":""}" data-u="themePick:${i}"><i style="background:linear-gradient(105deg,${c[0]},${c.length>2?c[1]:`color-mix(in srgb,${c[0]} 45%,#12070a)`});box-shadow:inset 0 -4px 0 ${c.at(-1)}"></i><span>${n}</span></button>`).join("")}</div>
      <div class="mix"><b>My own mix</b>${prefs.grad.map((c,i)=>`<label class="mixc"><input type="color" value="${c}" data-grad="${i}" aria-label="Colour ${i+1}"><i style="background:${c}"></i></label>`).join("")}${prefs.grad.length<3?ub("Add a third colour","gradMore","s"):ub("Use two colours","gradLess","s")}<span class="mix-p"></span></div></div>
    <div class="cz-b"><h4>Gradient light</h4><div class="picks">${pick("glow","rich","Rich")}${pick("glow","soft","Soft")}${pick("glow","off","Off")}</div></div>
    <div class="cz-b"><h4>Spacing</h4><div class="picks">${pick("density","comfortable","Roomy")}${pick("density","compact","Compact")}</div></div>
    <div class="cz-b"><h4>Movement</h4><div class="picks">${pick("motion","true","On")}${pick("motion","false","Off")}</div></div>
    <div class="cz-b"><h4>Sand dust</h4><div class="picks">${pick("sand","on","On")}${pick("sand","off","Off")}</div></div>
    <div class="cz-b"><h4>Gold particles</h4><div class="picks">${pick("particles","true","On")}${pick("particles","false","Off")}</div></div>
    <div class="cz-b"><h4>Open first</h4><select data-start aria-label="Section that opens first">${nav.map(i=>`<option value="${i.id}" ${prefs.start===i.id?"selected":""}>${esc(i.label)}</option>`).join("")}</select></div>
    <div class="cz-two"><div class="cz-b"><h4>Menu</h4><ul class="ord">${order.map((id,ix)=>rowItem("nav",id,NAV_META[id][0],prefs.navHidden.includes(id),!ix,ix===order.length-1,id==="overview"||id==="settings")).join("")}</ul></div>
    <div class="cz-b"><h4>Home screen</h4><ul class="ord">${home.map((id,ix)=>rowItem("home",id,HOME_BLOCKS[id],prefs.homeHidden.includes(id),!ix,ix===home.length-1)).join("")}</ul></div></div>
    <div class="cz-foot">${ub("Reset to default","prefReset","g")}</div></div>`;
}
function drawCustomize(){$$("[data-customize]").forEach(n=>n.innerHTML=customizeBody());}
function openCustomize(){openModal("Customize",`<div data-customize>${customizeBody()}</div>`,null);$(".modal")?.classList.add("wide");}
ACT.pref=arg=>{const i=arg.indexOf("="),k=arg.slice(0,i),v=arg.slice(i+1);setPref({[k]:v==="true"?true:v==="false"?false:v});drawCustomize();};
ACT.prefReset=()=>{prefs=structuredClone(PREF_DEFAULT);setPref({},true);drawCustomize();};
ACT.move=arg=>{const [kind,id,dir]=arg.split(","),nav=navItems().map(i=>i.id),list=kind==="nav"?[...prefs.navOrder.filter(x=>nav.includes(x)),...nav.filter(x=>!prefs.navOrder.includes(x))]:homeOrder(),i=list.indexOf(id),j=i+Number(dir);if(j<0||j>=list.length)return;[list[i],list[j]]=[list[j],list[i]];setPref(kind==="nav"?{navOrder:list}:{homeOrder:list},true);drawCustomize();};
document.addEventListener("change",e=>{
  const s=e.target;
  if(s.matches?.("[data-show]")){const [kind,id]=s.dataset.show.split(":"),key=kind==="nav"?"navHidden":"homeHidden";setPref({[key]:s.checked?prefs[key].filter(x=>x!==id):[...new Set([...prefs[key],id])]},true);drawCustomize();}
  if(s.matches?.("[data-start]"))setPref({start:s.value});
});
document.addEventListener("input",e=>{const k=e.target.dataset?.grad;if(k===undefined)return;const g=[...prefs.grad];g[k]=e.target.value;setPref({grad:g});e.target.nextElementSibling.style.background=e.target.value;$$("[data-customize] .theme.on").forEach(n=>n.classList.remove("on"));});
Object.assign(ACT,{themePick:i=>{setPref({grad:[...THEMES[i][1]]});drawCustomize();},gradMore:()=>{const [a,b]=prefs.grad;setPref({grad:[a,"#5a0a18",b]});drawCustomize();},gradLess:()=>{setPref({grad:[prefs.grad[0],prefs.grad.at(-1)]});drawCustomize();}});

/* ---------- Start-up ---------- */
enterApp=async function(){
  readCache.clear();restoreStore();
  $("#auth-screen").classList.add("hidden");$("#app-shell").classList.remove("hidden");
  $("#app-shell").classList.toggle("role-manager",isManager());$("#app-shell").classList.toggle("role-employee",isEmployee());
  renderAccountAvatar();$("#role-label").textContent=state.user.designation||state.user.job_title||titleCase(state.user.role);
  const banner=$("#workspace-preview-banner");banner.classList.toggle("hidden",!state.workspacePreview);
  if(state.workspacePreview){banner.innerHTML=`<span>You are viewing <strong>${esc(state.user.name)}</strong>’s workspace</span><button type="button" class="b s" id="return-owner-workspace">Back to my workspace</button>`;$("#return-owner-workspace").onclick=async()=>{try{await post("/api/team/preview/end",{});location.reload();}catch(e){toast(e.message,true);}};}
  applyPrefs();renderNav();
  state.settingsPromise=isOwner()?need(["/api/settings"]).then(([v])=>{state.settings=v||{};applyBrandLogo(state.settings.invoice_logo_data||"");return state.settings;}).catch(()=>state.settings):Promise.resolve(state.settings);
  state.incentiveRulesPromise=isEmployee()?Promise.resolve():need(["/api/incentive/settings"]).then(([v])=>{state.incentiveRules=v;}).catch(()=>{});
  state.commonPromise=loadCommon();
  rawApi("/api/preferences").then(p=>{if(p&&Object.keys(p).length&&JSON.stringify(mergePrefs(p))!==JSON.stringify(prefs)){prefs=mergePrefs(p);applyPrefs();renderNav();try{localStorage.setItem("offtune-prefs",JSON.stringify(prefs));}catch{}quietRedraw();}}).catch(()=>{});
  const wanted=location.hash.slice(1),first=SCREENS[wanted]&&navItems().some(i=>i.id===wanted)?wanted:prefs.start;
  await navigate(first);
  need(["/api/team/messages"]).then(([m])=>{state.teamMessages=m;updateNotificationUI();}).catch(()=>{});
  startMessagePolling();
  (window.requestIdleCallback||setTimeout)(()=>warmWorkspaceRoutes());
};
const signOut=$("#signout").onclick;$("#signout").onclick=async()=>{const u=state.user;state.user=null;forgetStore();state.user=u;await signOut();};
document.addEventListener("keydown",e=>{
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();$("#command")?.focus();$("#command")?.select();}
  if(e.key==="Escape"){if($("#modal-root")?.children.length)$("#modal-root").innerHTML="";else document.body.classList.remove("nav-open");}
});
applyPrefs();

function enterFx(){}
