const state = { user: null, csrf: null, workspacePreview:false, workspaceOwnerName:"", teamMessages:[], messagePollTimer:null, designations:[], accessFeatures:[], dataAccessOptions:[], page: "overview", overviewPreset:"30d", overviewFrom:"", overviewTo:"", targetsMonth:"", targetData:null, collectionView:"all", collectionBatch:"all", collectionCourse:"all", financeSection:"overview", financeDays:30, financePastDueDays:30, financeUpcomingDays:30, followupFilter:"action", followupDetailOpen:null, collectionDueView:"month", collectionDueMonth:"", incentiveView:"overview", incentivePerson:null, incentivePayoutFilter:"unpaid", incentiveFrom:"", incentiveTo:"", incentiveDueFrom:"", incentiveDueTo:"", incentiveRules:{pool_rate:5,rep_rate:2.5,manager_rate:2.5,payout_due_days:30}, reportMonths:12, reportRange:"30d", reportFrom:"", reportTo:"", reportGroup:"day", data: {}, commonDataPromises: {}, settings: {}, products: [], batches: [], orders: [], installments: [], team: [] };
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const moneyFormatters = new Map();
const money = (n) => {
  if (n===undefined||n===null) return "Hidden";
  const currency=state.settings.currency||"INR";
  if (!moneyFormatters.has(currency)) moneyFormatters.set(currency,new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }));
  return moneyFormatters.get(currency).format(Number(n||0));
};
const canViewData = (key) => state.user?.role==="owner" || (state.user?.data_permissions||[]).includes(key);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
/* The same dates and amounts come back hundreds of times on a page; writing each one out once keeps long lists instant. */
const memo = f => { const kept=new Map(); return k => { let v=kept.get(k); if(v===undefined){ if(kept.size>5000)kept.clear(); kept.set(k, v=f(k)); } return v; }; };
const day = memo(s => s ? new Date(`${s}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const today = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
const addMonthsIso = (iso, count) => { const [y,m,d]=String(iso||today()).split("-").map(Number); const first=new Date(y,m-1+count,1); const last=new Date(first.getFullYear(),first.getMonth()+1,0).getDate(); return `${first.getFullYear()}-${String(first.getMonth()+1).padStart(2,"0")}-${String(Math.min(d,last)).padStart(2,"0")}`; };
const titleCase = (s) => String(s || "").replaceAll("_", " ").replace(/\b\w/g, x => x.toUpperCase());

const readCache=new Map();
const pageSnapshots=new Map();
const PAGE_SNAPSHOT_TTL=15*60*1000;
let navigationGeneration=0;
function pageSnapshotKey(){
  const user=state.user;
  if(!user?.id)return "";
  const access=[user.role,user.permissions||[],user.data_permissions||[],user.access_features||[]];
  return "offtune-page-snapshots-v1:"+user.id+":"+btoa(unescape(encodeURIComponent(JSON.stringify(access))));
}
function clearPageSnapshots(){
  pageSnapshots.clear();
  try{const key=pageSnapshotKey();if(key)sessionStorage.removeItem(key);}catch{}
}
async function api(path, options = {}) {
  const method=String(options.method||"GET").toUpperCase();
  const cacheable=method==="GET"&&path.startsWith("/api/")&&!path.startsWith("/api/auth/")&&path!=="/api/backup";
  if(method!=="GET"){readCache.clear();clearPageSnapshots();}
  if(cacheable){
    const cached=readCache.get(path);
    if(cached&&cached.expires>Date.now()) return structuredClone(await cached.promise);
  }
  const request=(async()=>{
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (method!=="GET" && !state.csrf && state.user) {   // the page may be open before the server has answered
      await sessionAsk?.catch(()=>{});
      if(!state.csrf)useSession(await api("/api/auth/session"));
    }
    if (state.csrf && method!=="GET") headers["X-CSRF-Token"] = state.csrf;
    const res = await fetch(path, { ...options, headers, credentials: "same-origin" });
    const payload = res.status === 204 ? {} : await res.json().catch(() => ({}));
    if (payload.error==="Sign in to continue" && state.user) { forgetDevice(); state.user=null; location.reload(); }   // the sign-in has ended
    if (!res.ok) throw new Error(payload.error || "Something went wrong");
    if (method!=="GET") noteUndo(res);
    return payload;
  })();
  if(!cacheable) return request;
  const entry={promise:request,expires:Infinity};
  readCache.set(path,entry);
  request.then(()=>{if(readCache.get(path)===entry)entry.expires=Date.now()+90000;},()=>{if(readCache.get(path)===entry)readCache.delete(path);});
  return structuredClone(await request);
}
const post = (path, body) => api(path, { method: "POST", body: JSON.stringify(body) });

function toast(message, error = false) {
  const node = $("#toast"); node.textContent = message; node.className = error ? "show error" : "show";
  clearTimeout(toast.timer); toast.timer = setTimeout(() => node.className = "", 3200);
}
function btn(label, action, cls = "button primary", icon = "") { return `<button class="${cls}" data-action="${esc(action)}">${icon ? `<span>${icon}</span>` : ""}${esc(label)}</button>`; }
function financeIcon(kind) {
  const shapes={
    coin:'<circle cx="12" cy="12" r="8.5"/><path d="M15.2 8.8c-.7-.7-1.7-1-3-1-1.6 0-2.8.8-2.8 2s1.2 1.8 2.8 2.2 2.8 1 2.8 2.2-1.2 2-2.8 2c-1.2 0-2.3-.4-3-1.1M12 6v12"/>',
    clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
    order:'<rect x="6" y="4.5" width="12" height="15" rx="2"/><path d="M9 9h6M9 12h6M9 15h3"/>',
    expense:'<path d="M4.5 8h13a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h11"/><path d="M15 13h4M9 12l3 3 4-5"/>',
    chart:'<path d="M5 18V11M10 18V6M15 18v-5M20 18V8"/><path d="m4 8 5-3 5 4 6-5"/>',
    target:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    people:'<circle cx="9" cy="9" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 6.5a3 3 0 0 1 0 5.8M17 14a4.5 4.5 0 0 1 3.5 4.4"/>',
    student:'<circle cx="12" cy="8" r="3"/><path d="M5 19a7 7 0 0 1 14 0M4 5l8-3 8 3-8 3z"/>',
    calendar:'<rect x="4" y="5.5" width="16" height="15" rx="2"/><path d="M8 3.5v4M16 3.5v4M4 10h16M8 14h2M13 14h3"/>',
    check:'<circle cx="12" cy="12" r="8.5"/><path d="m8 12 2.5 2.5L16 9"/>',
    product:'<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4.5 7.5 7.5 4 7.5-4M12 12v8.5"/>'
  };
  return `<svg class="finance-svg" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${shapes[kind]||shapes.order}</svg>`;
}
function iconKind(label) {
  const s=String(label).toLowerCase();
  if(s.includes("cash")||s.includes("incentive")||s.includes("paid"))return "coin";
  if(s.includes("outstanding")||s.includes("balance")||s.includes("due"))return "clock";
  if(s.includes("expense"))return "expense";
  if(s.includes("collection")||s.includes("received")||s.includes("revenue"))return "chart";
  if(s.includes("target")||s.includes("week")||s.includes("month"))return "target";
  if(s.includes("student")||s.includes("customer"))return "student";
  if(s.includes("employee")||s.includes("team")||s.includes("person"))return "people";
  if(s.includes("product")||s.includes("course"))return "product";
  if(s.includes("scheduled")||s.includes("date"))return "calendar";
  if(s.includes("status"))return "check";
  return "order";
}
function card(label, value, hint, icon, tone = "blue") {
  return `<article class="metric-card"><div class="metric-top"><span>${esc(label)}</span><span class="metric-icon ${tone}">${financeIcon(iconKind(label))}</span></div><strong>${esc(value)}</strong><small>${esc(hint || "")}</small></article>`;
}
function table(headers, rows, empty = "Nothing to show yet", className = "") {
  if (!rows.length) return `<div class="empty-state"><span class="empty-icon">⌁</span><strong>${esc(empty)}</strong><p>When you add records, they will appear here.</p></div>`;
  return `<div class="table-wrap ${esc(className)}"><table><thead><tr>${headers.map(h => `<th>${className === "schedule-table" ? `<span class="table-heading-icon">${financeIcon(iconKind(h))}</span>` : ""}${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</table></div>`;
}
function statusBadge(s) {
  const k = String(s || "active").toLowerCase();
  return `<span class="badge ${k}"><i></i>${esc(titleCase(k))}</span>`;
}

function applyTheme(theme) {
  const selected = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = selected;
  const toggle = $("#theme-toggle");
  if (toggle) {
    const toDark = selected !== "dark";
    toggle.innerHTML = `<span aria-hidden="true">${toDark ? "☾" : "☼"}</span>`;
    toggle.setAttribute("aria-label", `Switch to ${toDark ? "dark" : "light"} mode`);
    toggle.title = `Switch to ${toDark ? "dark" : "light"} mode`;
  }
  try { localStorage.setItem("offtune-theme", selected); } catch {}
}
try { applyTheme(localStorage.getItem("offtune-theme") || "dark"); } catch { applyTheme("dark"); }
try { state.financeDays=Math.max(1,Math.min(365,Number(localStorage.getItem("offtune-finance-days"))||30)); } catch {}
try { state.financePastDueDays=Math.max(1,Math.min(365,Number(localStorage.getItem("offtune-finance-past-due-days"))||30)); state.financeUpcomingDays=Math.max(1,Math.min(365,Number(localStorage.getItem("offtune-finance-upcoming-days"))||30)); } catch {}
$("#theme-toggle").onclick = () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");

/* ---------- Opening at once ----------
   Who is signed in and what was last on the screen stay on this device until sign-out, at most as long as the sign-in itself (12 hours).
   The app opens from them and asks the server at the same time, so nobody waits for the network. */
const OPEN_KEY="offtune-open-v1";
let sessionAsk=null;
const useSession=s=>{state.user=s.user;state.workspacePreview=!!s.workspace_preview;state.workspaceOwnerName=s.owner_name||"Owner";if(s.csrf)state.csrf=s.csrf;};
const sameAccess=(a,b)=>["id","role","designation_id","permissions","data_permissions"].every(k=>JSON.stringify(a.user[k])===JSON.stringify(b.user[k]));
function keepSession(s){try{if(s?.user&&!s.workspace_preview&&s.expires)localStorage.setItem(OPEN_KEY,JSON.stringify({user:s.user,owner_name:s.owner_name,expires:s.expires}));else forgetDevice();}catch{}}
function savedSession(){try{const s=JSON.parse(localStorage.getItem(OPEN_KEY)||"null");if(s?.user&&s.expires*1000>Date.now())return s;if(s)forgetDevice();}catch{}return null;}
function forgetDevice(){for(const box of [localStorage,sessionStorage])try{Object.keys(box).filter(k=>/^offtune-(open|data|page)/.test(k)).forEach(k=>box.removeItem(k));}catch{}delete document.documentElement.dataset.open;}
async function boot() {
  $("#today-label").textContent = new Date().toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const saved=savedSession(),early=window.firstSession;window.firstSession=null;
  sessionAsk=(early||Promise.reject()).catch(()=>api("/api/auth/session"));
  if(saved){useSession(saved);enterApp().catch(()=>{});}
  try {
    const session = await sessionAsk;
    if (!session.user) { if(!saved)return showAuth(session.setup_required); forgetDevice(); state.user=null; return location.reload(); }
    keepSession(session);
    if(!saved){useSession(session);return await enterApp();}
    if(!sameAccess(session,saved)){forgetDevice();keepSession(session);state.user=null;return location.reload();}   // the owner changed what this person may see
    useSession(session);renderAccountAvatar();
  } catch (e) { if(saved)return toast("No connection. You are seeing the last saved view.",true); showAuth(false); toast(e.message, true); }
}
function showAuth(setup) {
  $("#auth-screen").classList.remove("hidden"); $("#app-shell").classList.add("hidden");
  $("#auth-title").textContent = setup ? "Set up your workspace" : "Welcome back";
  $("#auth-description").textContent = setup ? "Create the founder account. This becomes the workspace owner." : "Sign in to your private workspace.";
  $("#auth-name-wrap").classList.toggle("hidden", !setup);
  $("#auth-name-wrap input").required = setup;
  $("#auth-form input[name=password]").autocomplete = setup ? "new-password" : "current-password";
  $("#auth-submit").textContent = setup ? "Create founder account" : "Sign in";
  $("#auth-form").onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    try {
      const signed = await post(setup ? "/api/auth/setup" : "/api/auth/login", Object.fromEntries(f.entries()));
        const session = signed.session || await api("/api/auth/session");
        useSession(session); keepSession(session);
        if (!state.user) throw new Error("Sign-in completed, but the workspace session could not be loaded. Please try again.");
      await enterApp();
    } catch (err) { toast(err.message, true); }
  };
  if($("#auth-form").dataset.early){delete $("#auth-form").dataset.early;$("#auth-form").requestSubmit();}   // pressed before the app was ready
}
let enterApp;
let warmWorkspaceRoutes;
function updateNotificationUI(){
  const button=$("#notification-bell"),badge=$("#notification-count");
  if(!button||!badge)return;
  const canOpen=state.user?.role==="owner"||(state.user?.permissions||[]).includes("messages");
  button.classList.toggle("hidden",!canOpen);
  const now=Date.now();
  const unread=(state.teamMessages||[]).filter(m=>m.direction==="inbox"&&!m.completed&&(!m.remind_at||new Date(m.remind_at).getTime()<=now)).length;
  badge.textContent=unread>99?"99+":String(unread);
  badge.classList.toggle("hidden",!unread);
  button.setAttribute("aria-label",unread?`${unread} unread message${unread===1?"":"s"}. Open messages and reminders`:"Open messages and reminders");
}
function startMessagePolling(){
  clearInterval(state.messagePollTimer);
  state.messagePollTimer=setInterval(async()=>{
    if(!state.user||document.hidden)return;
    const fresh=await api("/api/team/messages").catch(()=>null);
    if(!fresh)return;
    state.teamMessages=fresh;updateNotificationUI();
    if(["overview","messages"].includes(state.page)){
      const panel=$(".team-reminder-panel");if(panel)panel.outerHTML=teamReminderPanel();
    }
  },30000);
}
function renderAccountAvatar(){const node=$("#avatar");if(!node||!state.user)return;const image=state.user.avatar_data;node.innerHTML=image?`<img src="${esc(image)}" alt="${esc(state.user.name)} profile photo">`:`<span>${esc((state.user.name||"A").trim().slice(0,1).toUpperCase())}</span>`;node.title="Change profile photo";node.setAttribute("aria-label","Change profile photo");}
function openProfilePhoto(userId=null){
  const mine=userId==null||Number(userId)===Number(state.user.id);
  const person=mine?state.user:state.team.find(p=>Number(p.id)===Number(userId));
  if(!person)return;
  const preview=person.avatar_data?`<img src="${esc(person.avatar_data)}" alt="Profile photo">`:`<span>${esc((person.name||"?").trim().slice(0,1).toUpperCase())}</span>`;
  openModal(mine?"Edit your profile":`Profile photo · ${person.name}`,`<div class="profile-photo-editor"><div class="profile-photo-preview" id="profile-photo-preview">${preview}</div><label class="button secondary">Choose photo<input type="file" name="photo" accept="image/png,image/jpeg,image/webp" hidden ${mine?"":"required"}></label>${mine?`<label class="full-row profile-name-field">Display name<input name="display_name" maxlength="120" value="${esc(person.name)}" required></label>`:""}<small>PNG, JPEG or WebP · up to 512 KB. Your profile appears in the workspace and team directory.</small></div>`,async form=>{
    const file=form.photo.files?.[0];let dataUrl="";
    if(file){
      if(file.size>512000)throw new Error("Photo must be under 512 KB");
      if(!["image/png","image/jpeg","image/webp"].includes(file.type))throw new Error("Choose a PNG, JPEG or WebP photo");
      dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||""));reader.onerror=()=>reject(new Error("Could not read that image"));reader.readAsDataURL(file);});
    }else if(!mine)throw new Error("Choose an image first");
    if(mine){
      const name=form.display_name.value.trim();
      if(!name||name.length>120)throw new Error("Enter a name between 1 and 120 characters");
      const result=await post("/api/profile",{name,data_url:dataUrl});state.user=result.user;
      renderAccountAvatar();await navigate(state.page);
    }else{
      if(dataUrl)await post("/api/profile/avatar",{user_id:person.id,data_url:dataUrl});
      person.avatar_data=dataUrl;await navigate("team");
    }
  },"Save profile","Profile updated");
  const input=$("#modal-form [name=photo]");
  input.onchange=()=>{const file=input.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{$("#profile-photo-preview").innerHTML=`<img src="${esc(String(reader.result||""))}" alt="New profile photo">`;};reader.readAsDataURL(file);};
}
function applyBrandLogo(dataUrl="") {
  const source=dataUrl||"/logo.webp";
  $$('[data-q-brand]').forEach(img=>{if(img.getAttribute("src")!==source)img.src=source;});
}
let loadCommon;
let navItems;
let renderNav;
let prefetchPageData;
let navigate;



function teamReminderPanel(){
  const now=Date.now(),nowDate=new Date(now).toDateString(),messages=state.teamMessages||[],inbox=messages.filter(m=>m.direction==="inbox"&&!m.completed),dueInbox=inbox.filter(m=>!m.remind_at||new Date(m.remind_at).getTime()<=now),overdueInbox=inbox.filter(m=>m.remind_at&&new Date(m.remind_at).toDateString()!==nowDate&&new Date(m.remind_at).getTime()<now),dueTodayInbox=dueInbox.length-overdueInbox.length,scheduled=inbox.length-dueInbox.length;
  const priority=m=>{if(m.direction!=="inbox")return m.completed?4:3;if(m.completed)return 4;if(!m.remind_at)return 1;return new Date(m.remind_at).getTime()<=now?0:2;};
  const ordered=[...messages].sort((a,b)=>priority(a)-priority(b)||(a.remind_at?new Date(a.remind_at).getTime():new Date(a.created_at).getTime())-(b.remind_at?new Date(b.remind_at).getTime():new Date(b.created_at).getTime()));
  const rows=ordered.slice(0,20).map(m=>{
    const sent=m.direction==="sent",future=!!m.remind_at&&new Date(m.remind_at).getTime()>now,completed=!!m.completed,overdue=!sent&&!completed&&!!m.remind_at&&new Date(m.remind_at).getTime()<now;
    const date=m.remind_at?new Date(m.remind_at).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"}):new Date(m.created_at).toLocaleDateString("en-IN");
    const label=sent?`To ${m.recipient}`:`From ${m.sender}`;
    const stateLabel=completed?(sent?"Acknowledged":"Done"):overdue?"Overdue":future?"Scheduled":sent?"Sent":m.read?"Due now":"New reminder";
    const doneButton=!sent&&!completed&&!future?`<button type="button" class="button small secondary" data-action="complete-team-message:${m.id}">Mark done</button>`:"";
    return `<article class="team-reminder-item ${sent?"sent":"received"} ${future?"scheduled":""} ${completed?"completed":""} ${overdue?"overdue":""} ${m.sender_role==="owner"&&!sent?"owner-reminder":""}"><span class="team-reminder-mark">${overdue?"!":future?"◷":sent?"↗":completed?"✓":"✉"}</span><div><strong>${esc(m.title)}</strong><p>${esc(m.body)}</p><small>${esc(label)} · ${esc(date)} · ${stateLabel}</small></div>${doneButton}</article>`;
  }).join("");
  const role=state.user?.role,heading=role==="owner"?"Team message box":role==="manager"?"Team messages":"Messages & reminders",subtitle=overdueInbox.length?`${overdueInbox.length} overdue${dueTodayInbox?` · ${dueTodayInbox} due today`:""}${scheduled?` · ${scheduled} upcoming`:""}`:dueInbox.length?`${dueTodayInbox} reminder${dueTodayInbox===1?"":"s"} to review${scheduled?` · ${scheduled} upcoming`:""}`:scheduled?`${scheduled} upcoming reminder${scheduled===1?"":"s"}`:"Messages and reminders for your team.";
  return `<section class="team-reminder-panel ${dueInbox.length?"has-reminders":""} ${role==="owner"?"owner-message-panel":""}"><div class="team-reminder-heading"><span class="team-reminder-icon">✉</span><div><p class="eyebrow">MESSAGES & REMINDERS</p><h3>${heading}</h3><small>${subtitle}</small></div><button type="button" class="button primary" data-action="new-team-message">＋ New message</button></div><div class="team-reminder-list">${rows||`<div class="team-reminder-empty">No messages yet. Send a note or schedule a reminder for someone on your team.</div>`}</div></section>`;
}
function greeting() { const h=new Date().getHours();return h<12?"morning":h<18?"afternoon":"evening"; }



let showFinancePanel;

function openBatchStudents(batchId){
  const batch=state.batches.find(item=>Number(item.id)===Number(batchId));if(!batch)return;
  if(state.user.role==="employee"){
    state.employeeBatchFilter=batch.name;
    state.employeeCourseFilter="";
    state.overviewPreset="all";
    navigate("my-students");
    return;
  }
  state.collectionBatch=batch.name;state.collectionCourse="all";state.collectionView="all";state.financeSection="batch";state.data.collectionSearch="";state.collectionHistoryJump=false;
  navigate("collections").then(()=>{
    let attempts=0;
    const revealLedger=()=>{
      const ledger=$(".finance-student-register");
      if(ledger&&state.page==="collections"){
        showFinancePanel("batch");
        ledger.scrollIntoView({behavior:"smooth",block:"start"});
        return;
      }
      if(state.page==="collections"&&attempts++<60)setTimeout(revealLedger,50);
    };
    revealLedger();
  });
}
function confirmDeleteExpense(id){
  if(state.user.role!=="owner")return;
  api("/api/expenses").then(items=>{
    const current=items.find(item=>Number(item.id)===Number(id));
    if(!current){toast("Expense not found",true);return;}
    openModal("Delete expense",`<div class="notice warning compact"><strong>Are you sure you want to delete this expense?</strong><p>${esc(current.description)} · ${esc(current.category)} · ${money(current.amount)} · ${day(current.date)}</p><p>This removes only this expense entry. Other expenses and student records stay unchanged.</p></div><label class="delete-confirm-check"><input name="confirmed" type="checkbox" required><span>Yes, delete this expense</span></label>`,async form=>post("/api/expenses/delete",{id:Number(id),confirmed:form.confirmed.checked}),"Delete expense","Expense deleted");
  }).catch(error=>toast(error.message,true));
}
let renderIncentives;
async function renderInvoices() {
  const generation=navigationGeneration;
  try {
    const manager=state.user.role==="manager",employee=state.user.role==="employee",owner=state.user.role==="owner",canManageInvoices=owner||manager;
    const [invs,reminderConfig,invoiceTemplate]=await Promise.all([
      api("/api/invoices"),
      canManageInvoices?api("/api/settings/reminders"):Promise.resolve(null),
      canManageInvoices?api("/api/invoice/template"):Promise.resolve(null)
    ]);
    if(generation!==navigationGeneration)return;
    state.invoices=invs;
    const amount=value=>Number(String(value||0).replace(/[^0-9.-]/g,""))||0;
    const activeCurrency=state.settings.currency||invs[0]?.currency||"INR",current=invs.filter(i=>(i.currency||activeCurrency)===activeCurrency),otherCurrencies=invs.length-current.length;
    const accountInvoices=current.filter(i=>i.invoice_kind!=="installment");
    const total=accountInvoices.reduce((n,i)=>n+amount(i.total),0),received=accountInvoices.reduce((n,i)=>n+amount(i.received),0),balance=accountInvoices.reduce((n,i)=>n+amount(i.balance),0);
    if(invoiceTemplate)state.settings={...state.settings,...invoiceTemplate};
    const invoiceReminderEmailsActive=Boolean(reminderConfig?.channels?.email_invoice_enabled);
    const emiPlan=reminderConfig?.emi_plan||{stages:[{offset_days:-5,label:"5 days before",subject:"Upcoming payment · {order_no}",body:"Hello {student}, your installment of {amount_due} is due on {due_date}. Please plan your payment."},{offset_days:-1,label:"1 day before",subject:"Payment due tomorrow · {order_no}",body:"Hello {student}, your installment of {amount_due} is due tomorrow ({due_date}). Please make the payment on time."},{offset_days:0,label:"Due today",subject:"Payment due today · {order_no}",body:"Hello {student}, your installment of {amount_due} is due today ({due_date}). Please pay today or contact our team if you need help."},{offset_days:3,label:"3 days overdue",subject:"Missed installment · {order_no}",body:"Please pay now to avoid any late fee that may apply under your agreement."},{offset_days:5,label:"5 days overdue",subject:"Payment follow-up · {order_no}",body:"Please arrange payment now to avoid possible interruption under your enrollment terms."}],repeat_days:0,repeat_after:10};
    const invoiceReminderTypes=new Set(reminderConfig?.emi_types||["booking","admission","emi","balance"]);
    const invoiceTypeChoices=[["booking","Booking deposits","First booking payment"],["admission","Admission fees","Admission due date"],["emi","EMI installments","Monthly payment dates"],["balance","Other balances","One-time or remaining balance"]];
    const invoiceReminderTypeCards=invoiceTypeChoices.map(([key,title,description])=>`<label class="reminder-type-card type-${key}"><input type="checkbox" name="emi_types" value="${key}" ${invoiceReminderTypes.has(key)?"checked":""}><span class="type-card-check">✓</span><span><strong>${title}</strong><small>${description}</small></span></label>`).join("");
    const renderInvoiceStage=(stage,index)=>`<article class="emi-flow-node" data-emi-stage><span class="emi-flow-marker">${String(index+1).padStart(2,"0")}</span><details class="emi-flow-details"><summary><span class="emi-flow-title" data-stage-title>${esc(stage.label||"Reminder step")}</span><span class="emi-flow-day" data-stage-day>${Number(stage.offset_days)<0?`D−${Math.abs(Number(stage.offset_days))}`:Number(stage.offset_days)===0?"DUE":`D+${Number(stage.offset_days)}`}</span><span class="emi-flow-edit">Edit</span></summary><div class="emi-stage-fields"><label>Days from due date<input data-stage-field="offset_days" type="number" min="-365" max="3650" value="${Number(stage.offset_days)||0}" required><small>Minus = before · 0 = due date · plus = after</small></label><label>Stage name<input data-stage-field="label" value="${esc(stage.label||"")}" maxlength="60" required></label><label class="full-row">Email subject<input data-stage-field="subject" value="${esc(stage.subject||"")}" maxlength="180" required></label><label class="full-row">Message<textarea data-stage-field="body" rows="3" maxlength="2000" required>${esc(stage.body||"")}</textarea></label></div></details><button type="button" class="button small secondary" data-invoice-stage-remove aria-label="Remove ${esc(stage.label||"reminder step")}" title="Remove step">×</button></article>`;
    const invoiceReminderStages=(emiPlan.stages||[]).map(renderInvoiceStage).join("");
    const invoiceMoney=(value,currency)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:currency||activeCurrency,maximumFractionDigits:2}).format(Number(value||0));
    const renderRows=()=>{
      const query=( $("#invoice-search")?.value||"" ).trim().toLowerCase();
      const filter=$("[data-invoice-filter].active")?.dataset.invoiceFilter||"all";
      const visible=invs.filter(i=>{
        const haystack=`${i.invoice_no} ${i.order_no} ${i.customer} ${i.items}`.toLowerCase();
        const matchesQuery=!query||haystack.includes(query);
        const matchesFilter=filter==="all"||(filter==="course"&&(i.kind==="course"||i.kind==="mixed"))||(filter==="product"&&(i.kind==="product"||i.kind==="mixed"))||(filter==="emi"&&i.invoice_kind==="installment")||(filter==="due"&&amount(i.balance)>0)||(filter==="paid"&&amount(i.balance)<=0);
        const start=$("#invoice-date-from")?.value||"",end=$("#invoice-date-to")?.value||"",dateValue=i.due_date||i.issued_on||"";
        const matchesDate=(!start||dateValue>=start)&&(!end||dateValue<=end);
        return matchesQuery&&matchesFilter&&matchesDate;
      });
      const rows=visible.map(i=>{const label=i.invoice_kind==="installment"?`${i.installment_label||"Installment"} · due ${day(i.due_date)}`:i.kind==="mixed"?"Course + product":i.kind==="course"?"Course":"Product";const stateLabel=i.status==="draft"?"Draft · review":i.status==="queued"?"Email queued":i.status==="sent"?"Sent":i.status==="send_failed"?"Send failed":i.status;return `<tr><td><strong>${esc(i.invoice_no)}</strong><small class="subcell">${i.invoice_kind==="installment"?`Due ${day(i.due_date)}`:`Created ${day(i.issued_on)}`}</small></td><td><strong>${esc(i.order_no)}</strong><small class="subcell">${esc(i.items)}</small><span class="invoice-type-tag ${esc(i.kind)}">${esc(label)}</span><span class="invoice-status-tag ${esc(i.status)}">${esc(stateLabel)}</span><span class="invoice-payment-tag ${amount(i.balance)<=0?"paid":amount(i.received)>0?"partial":"due"}">${amount(i.balance)<=0?"Paid":amount(i.received)>0?"Part paid":"Balance due"}</span></td><td><strong class="student-profile-link" role="button" tabindex="0" data-student-profile="${i.customer_id}">${esc(i.customer)}</strong></td><td><strong>${invoiceMoney(i.total,i.currency)}</strong><small class="subcell">Received ${invoiceMoney(i.received,i.currency)}</small></td><td>${amount(i.balance)>0?`<span class="invoice-balance-due">${invoiceMoney(i.balance,i.currency)} due</span>`:`<span class="invoice-paid-state">✓ Paid</span>`}</td><td><div class="invoice-row-actions">${btn("Preview",`print-invoice:${i.id}`,"button small secondary","")}${btn(i.status==="draft"?"Review & send":"Send?",`email-invoice:${i.id}`,"button small primary","")}${canManageInvoices?btn("Delete",`delete-invoice:${i.id}`,"button small danger",""):""}</div></td></tr>`;});
      $("#invoice-table-wrap").innerHTML=table(["Invoice","Order & items","Billed to","Invoice total","Balance",""],rows,query||filter!=="all"?"No invoices match this view":"No invoices yet. Choose a recorded order with Create invoice to issue one.");
    };
    const invoiceReminderPanel=canManageInvoices?`<section class="panel invoice-reminder-automation" id="invoice-reminder-automation"><div class="panel-heading"><div><p class="eyebrow">AUTOMATED PAYMENT FOLLOW-UP</p><h3>Automatic reminders</h3><p>Choose what to remind about and on which days.</p></div><span class="email-sender-status ${reminderConfig?.sender_verified?"is-verified":"is-pending"}">${reminderConfig?.sender_verified?(invoiceReminderEmailsActive?"Invoice attachments on":"Invoice attachments off"):"Connect email sender"}</span></div><form id="invoice-reminder-form"><section class="invoice-auto-draft-settings"><label class="invoice-auto-draft-toggle"><input type="checkbox" name="invoice_auto_enabled" ${reminderConfig?.invoice_auto_enabled!==false?"checked":""}><span><strong>Make EMI invoices by itself</strong><small>A draft appears before the due date. You check it and send it.</small></span></label><label class="invoice-auto-lead-days">Days before<input name="invoice_auto_lead_days" type="number" min="1" max="90" value="${Number(reminderConfig?.invoice_auto_lead_days)||5}"></label></section><details class="more"><summary>See how a reminder looks</summary><section class="invoice-flow-preview-panel"><div class="invoice-flow-preview-heading"><div class="invoice-flow-preview-controls"><label>Payment type<select id="invoice-flow-preview-kind"><option value="order">Course / product</option><option value="booking">Booking deposit</option><option value="admission">Admission fee</option><option value="emi" selected>EMI installment</option><option value="balance">Remaining balance</option></select></label><label>Payment state<select id="invoice-flow-preview-state"><option value="unpaid">Unpaid</option><option value="partial">Part paid</option><option value="paid">Paid</option></select></label></div></div><div id="invoice-flow-preview" aria-live="polite"></div></section></details><section class="reminder-audience"><div class="reminder-flow-section-head"><div><strong>Remind about</strong></div></div><div class="reminder-type-grid">${invoiceReminderTypeCards}</div></section><div class="invoice-reminder-channels"><label class="reminder-channel"><input type="checkbox" name="email_payment_enabled" ${reminderConfig?.channels?.email_payment_enabled?"checked":""}><span class="reminder-channel-icon">₹</span><span><strong>Send the emails</strong><small>On the days set below.</small></span></label><label class="reminder-channel"><input type="checkbox" name="email_invoice_enabled" ${reminderConfig?.channels?.email_invoice_enabled?"checked":""}><span class="reminder-channel-icon">▤</span><span><strong>Add the invoice</strong><small>The student gets it in the same email.</small></span></label></div><div class="settings-email-automation-controls invoice-reminder-controls"><label class="settings-field">Send every day at<input name="send_time" type="time" value="${esc(reminderConfig?.send_time||"09:00")}" required><small>India time</small></label><div class="email-automation-cap"><small>Email account</small><strong>${reminderConfig?.sender_verified?(invoiceReminderEmailsActive?"Invoice attachments on":"Invoice attachments off"):"Not connected"}</strong><span>${Number(reminderConfig?.counts?.queued)||0} emails waiting</span></div></div><div class="emi-stage-editor"><div class="emi-stage-editor-head"><div><strong>Reminder days</strong><p>Open a day to change its message.</p></div><button type="button" class="button secondary" id="invoice-emi-add-stage">Add a day</button></div><div class="emi-flow-token-help">You can write <code>{student}</code>, <code>{amount_due}</code> and <code>{due_date}</code> in a message and the app fills it in. <button type="button" class="text-button" id="invoice-reminder-more-tokens">More fields</button><span class="hidden" id="invoice-reminder-token-list"><code>{order_no}</code> <code>{invoice_no}</code> <code>{installment_no}</code> <code>{business_name}</code> <code>{days_overdue}</code> <code>{days_until_due}</code></span></div><div id="invoice-emi-stage-list" class="emi-flow-list">${invoiceReminderStages}</div><details class="emi-flow-optional"><summary>Keep repeating after the last day</summary><div class="emi-repeat-controls"><label>Repeat every (days)<input name="repeat_days" type="number" min="0" max="365" value="${Number(emiPlan.repeat_days)||0}"><small>0 means do not repeat.</small></label><label>Start after day<input name="repeat_after" type="number" min="1" max="3650" value="${Number(emiPlan.repeat_after)||10}"></label></div></details><div class="notice compact">This only sends messages. It never adds fees or blocks a student.</div><div class="settings-form-actions"><button class="button primary" type="submit">Save</button></div></div></form></section>`:"";
    $("#content").innerHTML=`<section class="invoice-hero"><div class="invoice-hero-copy"><span class="invoice-hero-mark"><img src="/q-logo.png?v=20261031-qbrand-v1" alt=""></span><div><p class="eyebrow">BILLING · COURSE & PRODUCT SALES</p><h2>Invoices, in one place</h2><p>Every saved sale creates a numbered invoice draft here. Preview it, then choose whether to send it.</p></div></div>${btn("Create invoice","new-invoice","button primary invoice-create-button","＋")}</section>
      <div class="metric-grid three invoice-metrics">${card("Invoice records",String(invs.length),"Numbered invoices and review drafts","order","blue")}${employee?card("Invoices with balance",String(invs.filter(i=>amount(i.balance)>0).length),"Open each invoice for its exact payment details","clock","violet"):manager?card("Invoices with balance",String(current.filter(i=>amount(i.balance)>0).length),"Open each invoice for its exact payment details","clock","violet"):card("Total invoiced",invoiceMoney(total,activeCurrency),`In ${activeCurrency}${otherCurrencies?` · ${otherCurrencies} other-currency invoices excluded`:""}`,"chart","violet")}${employee||manager?card("Students invoiced",String(new Set(invs.map(i=>i.customer_id)).size),"Unique students on these invoices","student","green"):card("Still to collect",invoiceMoney(balance,activeCurrency),`${invoiceMoney(received,activeCurrency)} received · ${activeCurrency} only`,"clock","amber")}</div>
      <section class="panel invoice-register"><div class="panel-heading"><div><p class="eyebrow">INVOICE REGISTER</p><h3>Find an invoice</h3><p>Review drafts created from sales, preview the details, and send only when you’re ready.</p></div><div class="invoice-tools">${canManageInvoices?btn("Customize invoice","customize-invoice","button secondary"):""}<span class="invoice-template-status">${esc(titleCase(state.settings?.invoice_template_style||"studio"))} template</span><input class="search" id="invoice-search" type="search" placeholder="Search invoices" aria-label="Search invoices"></div></div>
      <div class="invoice-filter-row" role="group" aria-label="Filter invoices"><button class="active" data-invoice-filter="all">All <span>${invs.length}</span></button><button data-invoice-filter="course">Courses</button><button data-invoice-filter="product">Products</button><button data-invoice-filter="emi">Installments</button><button data-invoice-filter="due">Balance due</button><button data-invoice-filter="paid">Paid</button><label class="invoice-date-preset">Date range<select id="invoice-date-preset" aria-label="Invoice date range"><option value="all">All dates</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="40">Last 40 days</option><option value="custom">Custom range</option></select></label><label class="invoice-date-filter">From<input id="invoice-date-from" type="date" aria-label="Filter from date"></label><label class="invoice-date-filter">To<input id="invoice-date-to" type="date" aria-label="Filter to date"></label></div><div id="invoice-table-wrap"></div>
      <div class="invoice-register-foot"><span class="invoice-brand-foot"><img data-q-brand src="${esc(state.settings.invoice_logo_data||"/q-logo.png?v=20261031-qbrand-v1")}" alt="OFFTune logo">OFFTune Business Desk</span>${state.user.role==="owner"?`<a href="#settings-business" data-page="settings">Business details & invoice logo ↗</a>`:""}</div></section>${invoiceReminderPanel}
      <p class="invoice-legal-note">Tax and registration treatment depends on your jurisdiction. Verify your business details and applicable tax rules before issuing official invoices.</p>`;
    $("#invoice-search").oninput=renderRows;
    $$('[data-invoice-filter]').forEach(button=>button.onclick=()=>{$$('[data-invoice-filter]').forEach(x=>x.classList.toggle("active",x===button));renderRows();});
    const preset=$("#invoice-date-preset");
    const localIso=value=>`${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,"0")}-${String(value.getDate()).padStart(2,"0")}`;
    const applyInvoiceRange=value=>{if(value==="all"){$("#invoice-date-from").value="";$("#invoice-date-to").value="";}else if(value==="custom"){renderRows();$("#invoice-date-from").focus();return;}else{const days=Math.max(1,Math.min(3650,Number(value)||30)),end=new Date(),start=new Date(end);start.setDate(start.getDate()-days+1);$("#invoice-date-from").value=localIso(start);$("#invoice-date-to").value=localIso(end);}renderRows();};
    preset.onchange=()=>applyInvoiceRange(preset.value);
    const manualDateChange=()=>{preset.value="custom";renderRows();};
    $("#invoice-date-from").onchange=manualDateChange;$("#invoice-date-to").onchange=manualDateChange;
    if(canManageInvoices){const refreshInvoiceSample=()=>{$("#invoice-flow-preview").innerHTML=invoiceFlowSamplePreviewMarkup($("#invoice-flow-preview-kind").value,$("#invoice-flow-preview-state").value,activeCurrency);};$("#invoice-flow-preview-kind").onchange=refreshInvoiceSample;$("#invoice-flow-preview-state").onchange=refreshInvoiceSample;refreshInvoiceSample();}
    if(canManageInvoices){
      const automationForm=$("#invoice-reminder-form");
      automationForm.onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;try{const stages=[...form.querySelectorAll("[data-emi-stage]")].map(row=>({offset_days:Number(row.querySelector('[data-stage-field="offset_days"]').value),label:row.querySelector('[data-stage-field="label"]').value,subject:row.querySelector('[data-stage-field="subject"]').value,body:row.querySelector('[data-stage-field="body"]').value}));const emiTypes=[...form.querySelectorAll('input[name="emi_types"]:checked')].map(input=>input.value);if(!emiTypes.length)throw new Error("Choose at least one payment type");await post("/api/settings/reminders",{email_payment_enabled:form.email_payment_enabled.checked,email_invoice_enabled:form.email_invoice_enabled.checked,email_followup_enabled:Boolean(reminderConfig?.channels?.email_followup_enabled),email_team_enabled:Boolean(reminderConfig?.channels?.email_team_enabled),emi_types:emiTypes,invoice_auto_enabled:form.invoice_auto_enabled.checked,invoice_auto_lead_days:Number(form.invoice_auto_lead_days.value),send_time:form.send_time.value,emi_plan:{stages,repeat_days:Number(form.repeat_days.value),repeat_after:Number(form.repeat_after.value)}});toast("Reminder flow saved");await renderInvoices();}catch(err){toast(err.message,true);}};
      const refreshInvoiceFlowLabels=()=>{$$("#invoice-emi-stage-list [data-emi-stage]").forEach((row,index)=>{row.querySelector(".emi-flow-marker").textContent=String(index+1).padStart(2,"0");const title=row.querySelector('[data-stage-field="label"]')?.value.trim()||"Reminder step";row.querySelector("[data-stage-title]").textContent=title;const offset=Number(row.querySelector('[data-stage-field="offset_days"]')?.value)||0;row.querySelector("[data-stage-day]").textContent=offset<0?`D−${Math.abs(offset)}`:offset===0?"DUE":`D+${offset}`;});};
      const bindInvoiceFlowRow=row=>{row.querySelector('[data-stage-field="label"]')?.addEventListener("input",refreshInvoiceFlowLabels);row.querySelector('[data-stage-field="offset_days"]')?.addEventListener("input",refreshInvoiceFlowLabels);row.querySelector('[data-invoice-stage-remove]')?.addEventListener("click",()=>{if($$("#invoice-emi-stage-list [data-emi-stage]").length<=1){toast("Keep at least one reminder step",true);return;}row.remove();refreshInvoiceFlowLabels();});};
      $$("#invoice-emi-stage-list [data-emi-stage]").forEach(bindInvoiceFlowRow);
      $("#invoice-emi-add-stage")?.addEventListener("click",()=>{const list=$("#invoice-emi-stage-list");const index=list.querySelectorAll("[data-emi-stage]").length;list.insertAdjacentHTML("beforeend",renderInvoiceStage({offset_days:7,label:"New reminder",subject:"Payment reminder · {order_no}",body:"Hello {student}, your outstanding payment is {amount_due}, due {due_date}."},index));const row=list.lastElementChild;bindInvoiceFlowRow(row);row.querySelector("details")?.setAttribute("open","");row.scrollIntoView({behavior:"smooth",block:"center"});});
      $("#invoice-reminder-more-tokens")?.addEventListener("click",event=>{const list=$("#invoice-reminder-token-list");list.classList.toggle("hidden");event.currentTarget.textContent=list.classList.contains("hidden")?"More fields":"Hide fields";});
    }
    renderRows();
  } catch(e) { toast(e.message,true); }
}
function invoiceTemplatePreviewMarkup(form) {
  const style=form.template_style.value==="classic"?"classic":"studio";
  const color=/^#[0-9a-fA-F]{6}$/.test(form.accent_color.value)?form.accent_color.value:"#e51b2b";
  const location=form.location.value.trim();
  const footer=form.footer_text.value.trim()||"Thank you for choosing OFFTune Business Desk.";
  const website=String(state.settings?.business_website||"").replace(/^https?:\/\/(www\.)?/i,"").replace(/\/$/,"");
  const details=[form.show_phone.checked?(state.settings?.business_phone||""):"",form.show_email.checked?(state.settings?.business_email||""):"",form.show_website.checked?website:""].filter(Boolean).join(" · ");
  const node=$("#invoice-template-live-preview");
  if(!node)return;
  node.innerHTML=`<div class="invoice-sample-sheet ${style}" style="--invoice-accent:${esc(color)}"><header><span class="invoice-sample-logo">O</span><div><strong>${esc(state.settings?.business_name||"OFFTune Business Desk")}</strong>${location?`<small>${esc(location)}</small>`:""}${details?`<small>${esc(details)}</small>`:""}</div><b>INVOICE<br><small>OFT-01024</small></b></header><div class="invoice-sample-bill"><span>BILL TO</span><strong>Sample student</strong><small>Course enrollment</small></div><div class="invoice-sample-line"><span>Course · 1</span><strong>₹12,000.00</strong></div><div class="invoice-sample-line"><span>Received</span><span>₹4,000.00</span></div><div class="invoice-sample-total"><span>Balance due</span><strong>₹8,000.00</strong></div><footer>${esc(footer)}</footer></div>`;
}
async function openInvoiceTemplateEditor() {
  if(!["owner","manager"].includes(state.user.role)){toast("Only the owner or manager can customize invoice templates",true);return;}
  try{state.settings={...state.settings,...await api("/api/invoice/template")};}catch(error){toast(error.message,true);return;}
  const s=state.settings||{};
  const body=`<div class="invoice-template-layout"><div class="invoice-template-options"><label>Preset<select name="template_style"><option value="studio" ${(s.invoice_template_style||"studio")==="studio"?"selected":""}>Studio · modern</option><option value="classic" ${s.invoice_template_style==="classic"?"selected":""}>Classic · formal</option></select></label><label>Accent colour<input name="accent_color" type="color" value="${/^#[0-9a-fA-F]{6}$/.test(s.invoice_accent_color||"")?s.invoice_accent_color:"#e51b2b"}"></label><label>Short business location<input name="location" maxlength="100" value="${esc(s.invoice_location||"")}" placeholder="e.g. Kolkata, Salt Lake Sector IV"><small>Only this short location appears on the invoice. The full address stays out.</small></label><fieldset><legend>Show on invoice</legend><label><input type="checkbox" name="show_phone" ${s.invoice_show_phone!=="0"?"checked":""}> Business phone</label><label><input type="checkbox" name="show_email" ${s.invoice_show_email!=="0"?"checked":""}> Business email</label><label><input type="checkbox" name="show_website" ${s.invoice_show_website==="1"?"checked":""}> Website</label><label><input type="checkbox" name="show_tax_id" ${s.invoice_show_tax_id==="1"?"checked":""}> Tax / registration ID</label></fieldset><label>Footer note<input name="footer_text" maxlength="240" value="${esc(s.invoice_footer_text||"Thank you for choosing OFFTune Business Desk.")}"></label></div><div class="invoice-template-preview-wrap"><div class="invoice-template-preview-head"><strong>Live preview</strong><small>Sample details · your saved logo and invoice data appear on real previews</small></div><div id="invoice-template-live-preview"></div></div></div>`;
  openModal("Customize invoice template",body,async form=>{
    await post("/api/invoice/template",{invoice_template_style:form.template_style.value,invoice_accent_color:form.accent_color.value,invoice_location:form.location.value,invoice_footer_text:form.footer_text.value,invoice_show_phone:form.show_phone.checked,invoice_show_email:form.show_email.checked,invoice_show_website:form.show_website.checked,invoice_show_tax_id:form.show_tax_id.checked});
    state.settings={...state.settings,...await api("/api/invoice/template")};
  },"Save template","Invoice template saved for the whole workspace");
  const form=$("#modal-form");form.classList.add("invoice-template-form");$(".modal")?.classList.add("invoice-template-modal");
  form.oninput=()=>invoiceTemplatePreviewMarkup(form);form.onchange=()=>invoiceTemplatePreviewMarkup(form);invoiceTemplatePreviewMarkup(form);
}
function invoiceFlowSamplePreviewMarkup(kind, paymentState, currency) {
  const presets={order:{title:"Sales invoice",item:"Course enrollment · Complete Music Production",total:12899,dueDays:7},booking:{title:"Booking invoice",item:"Booking deposit · seat reservation",total:2000,dueDays:0},admission:{title:"Admission invoice",item:"Admission fee · course enrollment",total:5000,dueDays:3},emi:{title:"Installment invoice",item:"EMI 2 of 6 · course enrollment",total:3950,dueDays:5},balance:{title:"Balance due invoice",item:"Remaining course balance",total:8899,dueDays:10}};
  const sample=presets[kind]||presets.emi,total=sample.total,received=paymentState==="paid"?total:paymentState==="partial"?Math.round(total*.4):0,balance=Math.max(0,total-received);
  const format=value=>new Intl.NumberFormat("en-IN",{style:"currency",currency:currency||"INR",maximumFractionDigits:2}).format(value);
  const date=new Date();date.setDate(date.getDate()+sample.dueDays);const due=sample.dueDays===0?"Today":date.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
  const stateLabel=balance===0?"Paid":received>0?"Part paid":"Balance due",accent=/^#[0-9a-fA-F]{6}$/.test(state.settings?.invoice_accent_color||"")?state.settings.invoice_accent_color:"#e51b2b",templateStyle=state.settings?.invoice_template_style==="classic"?"classic":"studio",logo=state.settings?.invoice_logo_data||"/q-logo.png",location=state.settings?.invoice_location||"Kolkata";
  return `<article class="invoice-flow-sample ${templateStyle}" style="--invoice-accent:${esc(accent)}"><header><span class="invoice-flow-sample-brand"><img src="${esc(logo)}" alt=""><span><strong>${esc(state.settings?.business_name||"OFFTune Business Desk")}</strong><small>${esc(location)} · Sample preview · not sent</small></span></span><span class="invoice-flow-sample-number"><b>${esc(sample.title)}</b><small>SAMPLE · PREVIEW ONLY</small></span></header><div class="invoice-flow-sample-meta"><span><small>BILL TO</small><b>Sample student</b></span><span><small>PAYMENT DATE</small><b>${esc(due)}</b></span></div><div class="invoice-flow-sample-line"><span><b>${esc(sample.item)}</b><small>${esc(kind==="emi"?"Installment 2 of 6":kind==="booking"?"Booking payment":kind==="admission"?"Admission payment":"Course or product")}</small></span><strong>${format(total)}</strong></div><div class="invoice-flow-sample-total"><span>Invoice amount</span><b>${format(total)}</b><span>Received</span><b>${format(received)}</b><span class="${balance>0?"due":"paid"}">${balance>0?"Balance due":"Payment status"}</span><b class="${balance>0?"due":"paid"}">${balance>0?format(balance):stateLabel}</b></div><footer><span class="invoice-flow-sample-tag ${balance>0?"due":"paid"}">${stateLabel}</span><small>Actual invoice uses the saved business template and real schedule.</small></footer></article>`;
}
async function openInvoiceSendPreview(id) {
  try {
    const preview=await api(`/api/invoices/${id}/preview`);
    const body=`<div class="invoice-send-context"><span><small>SENDING TO</small><strong>${esc(preview.recipient_hint)}</strong></span><span><small>DOCUMENT</small><strong>${esc(preview.invoice_no)}</strong></span></div>${preview.pay_link_expected?`<div class="notice compact">A secure Razorpay pay button will be added to the email when the gateway is connected and this invoice has a due installment.</div>`:""}<iframe id="invoice-send-preview-frame" class="invoice-send-preview-frame" title="Invoice email preview" sandbox="allow-same-origin"></iframe>${preview.can_send?"":`<p class="invoice-send-blocked">${esc(preview.send_block_reason||"Email is not ready to send yet.")}</p>`}`;
  openModal(`Send this invoice? · ${preview.invoice_no}`,body,async()=>{
      if(!preview.can_send)throw new Error(preview.send_block_reason||"Invoice email is not ready to send");
      const result=await post("/api/invoices/email",{invoice_id:Number(id)});
      if(result?.queued)watchInvoiceEmailDelivery(Number(id));
      return result;
    },"Send invoice",result=>result?.queued===false?(result.reason||"Invoice email already sent today"):"Invoice queued; checking delivery status");
    $("#invoice-send-preview-frame").srcdoc=preview.html;
    $("#modal-form")?.classList.add("invoice-send-preview-form");
    const submit=$("#modal-form button[type=submit]");if(submit&&!preview.can_send)submit.disabled=true;
  } catch(e) { toast(e.message,true); }
}
function watchInvoiceEmailDelivery(id,attempt=0){
  setTimeout(async()=>{
    try{
      const invoice=await api(`/api/invoices/${id}`);
      if(invoice.status==="sent"){
        toast("Invoice email sent successfully");
        if(state.page==="invoices")await renderInvoices();
        return;
      }
      if(invoice.status==="send_failed"){
        toast("Invoice email failed. Open Settings → Reminders to retry.",true);
        if(state.page==="invoices")await renderInvoices();
        return;
      }
      if(invoice.status==="queued"&&attempt<14){watchInvoiceEmailDelivery(id,attempt+1);return;}
      if(invoice.status==="queued")toast("Still queued. Check Settings → Reminders for delivery status.",true);
    }catch(error){if(attempt<14)watchInvoiceEmailDelivery(id,attempt+1);}
  },2000);
}
async function printInvoice(id) {
  const printWindow=window.open("about:blank","_blank");
  if(!printWindow){toast("Allow pop-ups to preview the invoice",true);return;}
  printWindow.opener=null;
  try {
    const preview=await api(`/api/invoices/${id}/preview`);
    printWindow.document.open();printWindow.document.write(preview.html);printWindow.document.close();
    const button=printWindow.document.createElement("button");button.type="button";button.textContent="Print / save PDF";button.style.cssText="position:fixed;top:12px;right:12px;z-index:10;border:0;border-radius:9px;padding:11px 15px;background:#243e67;color:white;font:700 13px Arial;cursor:pointer;box-shadow:0 4px 16px #17253d33";button.addEventListener("click",()=>printWindow.print());printWindow.document.body.prepend(button);
  } catch(e) {printWindow.close();toast(e.message,true);}
}
function deleteInvoice(id) {
  if(!["owner","manager"].includes(state.user.role)){toast("Only the owner or manager can delete an invoice",true);return;}
  const invoice=(state.invoices||[]).find(item=>Number(item.id)===Number(id));if(!invoice)return;
  openModal(`Delete invoice · ${invoice.invoice_no}`,`<div class="invoice-delete-warning"><span>!</span><div><strong>Are you sure you want to delete this invoice?</strong><small>This removes the invoice document only. The recorded sale, student, payment history and invoice number sequence remain unchanged. Managers can delete invoices for their reporting team only.</small></div></div><label class="delete-confirm-check"><input name="confirmed" type="checkbox" required><span>Yes, delete this invoice</span></label>`,async form=>{await post("/api/invoices/delete",{invoice_id:invoice.id,confirmed:form.confirmed.checked});},"Delete invoice","Invoice deleted; sales and payments were kept");
}
function confirmDeleteMonthlyTarget(userId) {
  if (!["owner","manager"].includes(state.user.role)) return;
  const person = (state.targetData?.team || []).find(p => Number(p.id) === Number(userId));
  if (!person || !person.monthly_target) return;
  const body = "<div class=\"notice warning compact\"><strong>Are you sure you want to remove " + esc(person.name) + "’s monthly target?</strong> Its automatic weekly plan will also be removed. Recorded conversions and sales stay unchanged.</div><label class=\"delete-confirm-check\"><input name=\"confirmed\" type=\"checkbox\" required><span>Yes, remove this target</span></label>";
  openModal("Remove monthly target · " + person.name, body, async form => post("/api/targets/delete", {user_id:person.id, month:state.targetsMonth, confirmed:form.confirmed.checked}), "Remove target", "Monthly target removed");
}
function openMonthlyTarget(userId) {
  const person = (state.targetData?.team || []).find(p => Number(p.id) === Number(userId));
  if (!person) return;
  if(state.user.role==="manager"&&(person.role!=="employee"||Number(person.manager_id)!==Number(state.user.id)||(person.monthly_target&&Number(person.assigned_by)!==Number(state.user.id)))){toast("Founder-assigned targets are read-only for managers",true);return;}
  const available=state.products.filter(p=>p.active&&p.product_type==="course");
  const existing=(person.course_targets||[]).map(c=>({product_id:c.product_id,conversion_target:c.target}));
  const rows=existing.map(item=>targetCourseEditorRow(item.product_id,item.conversion_target,available)).join("");
  openModal((person.monthly_target ? "Edit" : "Set") + " monthly target · " + person.name,
    `<div class="target-editor-intro"><span>◎</span><div><strong>Set the goal course by course</strong><small>Each course keeps its own weekly progress, carry-forward, sales estimate and incentive forecast.</small></div></div><label class="target-editor-month">Target month<input name="period" type="month" value="${esc(state.targetsMonth || today().slice(0,7))}" required></label><div class="target-course-editor-head"><span>Course</span><span>Conversions</span><span>Price · incentive rate</span><span></span></div><div id="target-course-editor-list">${rows||`<div class="target-editor-empty">No course added yet. Add courses to build a detailed target.</div>`}</div><button type="button" class="button secondary small" id="target-add-course" ${available.length?"":"disabled"}>＋ Add course</button><div class="target-editor-totals"><span>Total conversions<strong id="target-editor-count">0</strong></span><span>Sales value at goal<strong id="target-editor-income">${money(0)}</strong></span><span>${person.role==="manager"?"Manager own share":"Employee share"}<strong id="target-editor-own">${money(0)}</strong></span><span>Manager chain share<strong id="target-editor-leader">${money(0)}</strong></span><span>Total incentive pool<strong id="target-editor-pool">${money(0)}</strong></span></div><p class="field-hint target-rollover-note">The total goal is the sum of selected course goals. Weekly plans split each course across the month; any shortfall carries forward within that course.</p>`,
    async form => { const course_targets=$$(".target-course-row-edit",form).map(row=>({product_id:Number(row.querySelector("select").value),conversion_target:Number(row.querySelector("input").value)})); if(!course_targets.length)throw new Error("Add at least one course target"); const payload={user_id:person.id,period_type:"monthly",period:form.period.value,conversion_target:course_targets.reduce((n,c)=>n+c.conversion_target,0),course_targets}; if(person.monthly_target&&form.period.value!==state.targetsMonth)await post("/api/targets/reschedule",{...payload,from_month:state.targetsMonth,to_month:form.period.value});else await post("/api/targets",payload); },
    "Save monthly target", "Monthly target saved; weekly plan updated");
  const form=$("#modal-form");
  const refresh=()=>{const rows=$$(".target-course-row-edit",form);let count=0,income=0,own=0,leader=0,pool=0;for(const row of rows){const product=available.find(p=>Number(p.id)===Number(row.querySelector("select").value));const qty=Number(row.querySelector("input").value)||0;const price=Number(product?.price)||0,rate=Number(product?.commission_rate)||0;const led=person.role==="employee"&&person.manager_id,ownRate=led?Number(product?.seller_rate)||0:rate,managerRate=led?Number(product?.manager_rate)||0:0;count+=qty;income+=qty*price;own+=qty*price*ownRate/100;leader+=qty*price*managerRate/100;pool+=qty*price*rate/100;const priceLabel=row.querySelector("[data-course-price]");if(priceLabel)priceLabel.textContent=`${money(price)} · ${rate}% pool`;};$("#target-editor-count").textContent=String(count);$("#target-editor-income").textContent=money(income);$("#target-editor-own").textContent=money(own);$("#target-editor-leader").textContent=money(leader);$("#target-editor-pool").textContent=money(pool);};
  $("#target-add-course").onclick=()=>{const used=new Set($$(".target-course-row-edit select",form).map(s=>Number(s.value)));const next=available.find(p=>p.active&&!used.has(Number(p.id)));if(!next){toast("All active courses are already added",true);return;}$("#target-course-editor-list .target-editor-empty")?.remove();$("#target-course-editor-list").insertAdjacentHTML("beforeend",targetCourseEditorRow(next.id,1,available));bindTargetCourseEditor(form,refresh);refresh();};
  bindTargetCourseEditor(form,refresh);refresh();
}
function targetCourseEditorRow(selectedId,count,products){const options=products.map(p=>`<option value="${p.id}" ${Number(selectedId)===Number(p.id)?"selected":""}>${esc(p.name)}</option>`).join("");const selected=products.find(p=>Number(p.id)===Number(selectedId));return `<div class="target-course-row-edit"><select aria-label="Course" required>${options}</select><input aria-label="Monthly conversions" type="number" min="0" max="100000" step="1" value="${Number(count)||0}" required><small data-course-price>${money(selected?.price||0)} · ${Number(selected?.commission_rate)||0}% incentive</small><button type="button" class="target-course-remove" aria-label="Remove course">×</button></div>`;}
function bindTargetCourseEditor(form,refresh){$$(".target-course-row-edit",form).forEach(row=>{row.querySelector("select").onchange=refresh;row.querySelector("input").oninput=refresh;row.querySelector(".target-course-remove").onclick=()=>{row.remove();refresh();};});}
function openTargetConversion(productId){const course=(state.data.dashboard?.targetCourses?.courses||[]).find(c=>Number(c.product_id)===Number(productId));if(!course)return;openModal(`Log conversion · ${course.name}`,`<div class="notice compact">This check-in updates course-target progress and is visible to the owner. Record the sale in Finance Desk as well so enrollment and incentive records stay in sync.</div><div class="form-grid"><label>Student name<input name="student_name" maxlength="120" required></label><label>Conversion date<input name="converted_on" type="date" value="${today()}" max="${today()}" required></label><label class="full-row">Note (optional)<textarea name="notes" rows="2" maxlength="500"></textarea></label></div>`,async form=>post("/api/targets/report",{product_id:course.product_id,student_name:form.student_name.value,converted_on:form.converted_on.value,notes:form.notes.value}),"Mark converted","Conversion logged for your course target");}
async function exportWorkspaceBackup(){
  const confirmed=confirm("This backup contains student contact details, orders, payment history and team records. Save it only to a secure location. Continue?");
  if(!confirmed)return;
  try{
    const backup=await api("/api/backup");
    const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`offtune-workspace-export-${today()}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast("Workspace export downloaded");
  }catch(error){toast(`Backup failed: ${error.message}`,true);}
}
function renderSettings(){
  const generation=navigationGeneration;
  const s=state.settings||{};
  return Promise.all([api("/api/team").catch(()=>state.team||[]),api("/api/audit").catch(()=>[]),api("/api/settings/email-sender").catch(()=>({})),api("/api/settings/reminders").catch(()=>({channels:{},recent:[],counts:{},sender_verified:false,send_time:"09:00",daily_limit:20,emi_plan:{stages:[],repeat_days:0,repeat_after:10}})),api("/api/settings/razorpay").catch(()=>({})),api("/api/settings/ai-provider").catch(()=>({})),api("/api/settings/ai-routing").catch(()=>({segments:[]}))]).then(([people,auditRows,sender,automation,razorpay,aiProvider,aiRouting])=>{
    if(generation!==navigationGeneration)return;
    state.team=people;const active=people.filter(p=>p.active),inactive=people.length-active.length,managerCount=active.filter(p=>p.role==="manager").length,employeeCount=active.filter(p=>p.role==="employee").length;
    const owner=state.user||{},senderStatus=sender.verified?"SMTP verified":sender.configured?"Setup saved · connection test needed":"Not configured";
    const channels=automation.channels||{},emiPlan=automation.emi_plan||{stages:[],repeat_days:0,repeat_after:10},stageRows=(emiPlan.stages||[]).map(stage=>`<article class="emi-stage-row" data-emi-stage><div class="emi-stage-fields"><label>Days from due date<input data-stage-field="offset_days" type="number" min="-365" max="3650" value="${Number(stage.offset_days)||0}" required><small>−5 = five days before · 0 = due day · +5 = five days late</small></label><label>Stage name<input data-stage-field="label" value="${esc(stage.label||"")}" maxlength="60" required></label><label class="full-row">Email subject<input data-stage-field="subject" value="${esc(stage.subject||"")}" maxlength="180" required></label><label class="full-row">Message<textarea data-stage-field="body" rows="3" maxlength="2000" required>${esc(stage.body||"")}</textarea></label></div><button type="button" class="button small secondary" data-stage-remove>Remove stage</button></article>`).join(""),emailRows=(automation.recent||[]).map(r=>`<tr><td>${esc(titleCase(r.category))}</td><td>${esc(r.recipient)}</td><td>${esc(r.subject)}</td><td>${esc(day(String(r.scheduled_at||"").slice(0,10)))}${r.sent_at?`<small class="subcell">Sent ${esc(new Date(r.sent_at).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit"}))}</small>`:""}</td><td>${statusBadge(r.status)}${r.status==="failed"&&Number(r.attempts)<3?`<button type="button" class="text-button email-retry-button" data-email-retry="${r.id}">Retry</button>`:""}</td></tr>`);
    const emailLog=emailRows.length?table(["Type","Recipient","Subject","Scheduled","Status / action"],emailRows,"No reminder emails queued yet","reminder-email-log-table"):`<div class="empty-state reminder-email-empty"><strong>Nothing queued yet</strong><p>Eligible reminders will be listed here before and after sending.</p></div>`;
    const auditHtml=auditRows.length?auditRows.slice(0,20).map(x=>`<div class="audit-row"><span class="audit-dot"></span><span><strong>${esc(x.actor)}</strong> ${esc(titleCase(x.action))} ${esc(String(x.entity||"").replaceAll("_"," "))}</span><time>${esc(x.date)}</time></div>`).join(""):`<div class="settings-empty">No activity recorded yet.</div>`;
    const currencies=["INR","USD","GBP","EUR","BDT","AED","AUD","CAD","SGD"];
    const liveKeyPlaceholder=aiProvider.live_bridge_configured?"Managed by Cloudflare relay":aiProvider.live_key_set?"Saved securely · leave blank to keep":"Paste your Google AI API key";
    const liveKeyHelp=aiProvider.live_bridge_configured?"The relay keeps the live voice key in Cloudflare; it is never sent to this app.":"Stored securely on this server; never returned to the browser.";
    const aiProviders=[["openrouter","OpenRouter"],["google","Google Gemini"],["openai","OpenAI"],["custom","Custom compatible API"]];
    const aiProviderOptions=selected=>aiProviders.map(([id,label])=>`<option value="${id}" ${selected===id?"selected":""}>${label}</option>`).join("");
    const aiRoutes=aiRouting.segments||[];
    const aiRouteRows=aiRoutes.map(route=>{
      const custom=Boolean(route.customized);
      return `<article class="ai-route-row" data-ai-route="${esc(route.id)}">
        <div class="ai-route-summary"><div><strong>${esc(route.title)}</strong><small>${custom?"Customized model route":"Uses the shared default"}</small></div><label class="ai-route-toggle"><input type="checkbox" data-route-enabled ${custom?"checked":""}><span>Customize</span></label></div>
        <div class="ai-route-fields ${custom?"":"hidden"}" data-route-fields>
          <label>Provider<select data-route-provider>${aiProviderOptions(route.provider||aiProvider.provider||"openrouter")}</select></label>
          <label>Text model ID<input data-route-model list="ai-model-catalog-${esc(route.id)}" value="${esc(route.model||aiProvider.model||"")}" maxlength="200" placeholder="Choose a provider model or enter its ID"></label>
          <label class="ai-route-endpoint ${(route.provider||aiProvider.provider)!=="custom"?"hidden":""}">API address<input type="url" data-route-endpoint value="${esc(route.base_url||"")}" maxlength="500" placeholder="https://api.example.com/v1"></label>
          <label>Key source<select data-route-key-mode><option value="shared" ${route.use_own_key?"":"selected"}>Use saved provider key</option><option value="own" ${route.use_own_key?"selected":""}>Use a separate key for this area</option></select><small data-route-key-status>${aiProvider.connections?.[route.provider||aiProvider.provider||"openrouter"]?"A saved key is available for this provider.":"No shared key is saved for this provider yet."}</small></label>
          <datalist id="ai-model-catalog-${esc(route.id)}"></datalist><label class="ai-route-key ${route.use_own_key?"":"hidden"}" data-route-key-wrap>Area API key<input type="password" data-route-key autocomplete="new-password" maxlength="500" placeholder="${route.key_override_set?"Saved securely · leave blank to keep":"Paste key for this area"}"></label>
        </div>
      </article>`;
    }).join("");
    const currencyOptions=[...new Set([s.currency||"INR",...currencies])].map(code=>`<option value="${esc(code)}" ${code===(s.currency||"INR")?"selected":""}>${esc(code)}</option>`).join("");
    const methods=String(s.payment_methods||"").split(",").map(x=>x.trim()).filter(Boolean).length,categories=String(s.expense_categories||"").split(",").map(x=>x.trim()).filter(Boolean).length;
    $("#content").innerHTML=`<div class="business-settings-page">
      <section class="business-settings-hero"><div><p class="eyebrow">OWNER WORKSPACE · CONTROL CENTRE</p><h2>Business settings</h2><p>One calm place for your business identity, money rules, reminders, people and security.</p></div><div class="business-settings-owner"><span>${esc((owner.name||"O").trim().slice(0,1).toUpperCase())}</span><div><small>WORKSPACE OWNER</small><strong>${esc(owner.name||"Owner")}</strong><em>${esc(owner.email||"")}</em></div></div></section>
      <div class="settings-health-grid"><article><span class="settings-health-icon staff">♧</span><div><small>ACTIVE TEAM</small><strong>${active.length}</strong><em>${inactive?`${inactive} inactive account${inactive===1?"":"s"}`:"All accounts active"}</em></div></article><article><span class="settings-health-icon manager">◇</span><div><small>MANAGERS</small><strong>${managerCount}</strong><em>Active reporting leads</em></div></article><article><span class="settings-health-icon employee">✳</span><div><small>SALES EMPLOYEES</small><strong>${employeeCount}</strong><em>Active team members</em></div></article><article><span class="settings-health-icon finance">◉</span><div><small>WORKSPACE CURRENCY</small><strong>${esc(s.currency||"INR")}</strong><em>${methods} payment methods · ${categories} expense types</em></div></article></div>
      <nav class="settings-anchor-nav" aria-label="Settings sections"><a href="#settings-business">Business</a><a href="#settings-finance">Finance</a><a href="#settings-email-automation">Reminders</a><a href="#settings-email-sender">Email sender</a><a href="#settings-paylinks">PayLink Reminders</a><a href="#settings-ai-provider">Desk AI</a><a href="#settings-team">People</a><a href="#settings-security">Owner & security</a><a href="#settings-data">Backup & reset</a><a href="#settings-activity">Activity</a></nav>
      <div class="settings-section-grid">
        <section class="settings-section-card" id="settings-business"><div class="settings-section-head"><span class="settings-section-icon blue">⌂</span><div><p class="eyebrow">BUSINESS PROFILE</p><h3>Business details</h3><p>Shown on your invoices.</p></div></div><div class="invoice-logo-setting"><div class="invoice-logo-preview" id="invoice-logo-preview"><img src="${esc(s.invoice_logo_data||"/q-logo.png?v=20261031-qbrand-v1")}" alt="OFFTune logo"></div><div class="invoice-logo-copy"><strong>Logo</strong><small>PNG, JPEG or WebP · maximum 512 KB</small><small>Used in the app and on invoices.</small></div><label class="button secondary invoice-logo-upload">Upload logo<input id="settings-logo-input" type="file" accept="image/png,image/jpeg,image/webp" hidden></label><button type="button" class="button small secondary" data-settings-logo-remove ${s.invoice_logo_customized==="1"?"":"hidden"}>Restore default logo</button></div><form id="settings-profile-form" class="settings-form-grid"><label class="settings-field wide">Business name<input name="business_name" value="${esc(s.business_name||"")}" maxlength="120" required></label><label class="settings-field">Business email<input name="business_email" type="email" value="${esc(s.business_email||"")}" placeholder="accounts@yourbusiness.com"></label><label class="settings-field">Phone<input name="business_phone" type="tel" maxlength="40" value="${esc(s.business_phone||"")}" placeholder="+91 …"></label><label class="settings-field">Website<input name="business_website" type="url" maxlength="160" value="${esc(s.business_website||"")}" placeholder="https://…"></label><label class="settings-field">Tax / registration ID<input name="business_tax_id" maxlength="80" value="${esc(s.business_tax_id||"")}" placeholder="Optional"></label><label class="settings-field wide">Business address<textarea name="business_address" rows="2" maxlength="300" placeholder="Address shown on invoices">${esc(s.business_address||"")}</textarea></label><div class="settings-form-actions"><small>Old invoices keep their old details.</small><button class="button primary" type="submit">Save</button></div></form></section>
        <section class="settings-section-card" id="settings-finance"><div class="settings-section-head"><span class="settings-section-icon green">₹</span><div><p class="eyebrow">FINANCE DEFAULTS</p><h3>Money and records</h3><p>Used in forms and invoices.</p></div></div><form id="settings-finance-form" class="settings-form-grid"><label class="settings-field">Currency<select name="currency">${currencyOptions}</select><small>Changes how amounts are shown.</small></label><label class="settings-field">Invoice number starts with<input name="invoice_prefix" value="${esc(s.invoice_prefix||"OFT")}" maxlength="12" required><small>Next invoice number: ${esc(s.next_invoice_number||"1001")} </small></label><label class="settings-field wide">Payment methods<textarea name="payment_methods" rows="2" placeholder="Cash, UPI, Bank Transfer">${esc(s.payment_methods||"")}</textarea><small>Put a comma between each one.</small></label><label class="settings-field wide">Expense categories<textarea name="expense_categories" rows="2" placeholder="Marketing, Software, Salaries">${esc(s.expense_categories||"")}</textarea><small>Put a comma between each one.</small></label><div class="settings-form-actions"><small></small><button class="button primary" type="submit">Save</button></div></form></section>
        <section class="settings-section-card settings-ai-card" id="settings-ai-provider">
          <div class="settings-section-head"><span class="settings-section-icon violet">✦</span><div><p class="eyebrow">AI CONTROL CENTRE</p><h3>Desk AI</h3><p>Add one AI key and it starts working.</p></div><span class="email-sender-status ${aiProvider.enabled?"is-verified":"is-pending"}">${aiProvider.enabled?"Connected · "+esc(aiProvider.provider):aiProvider.model_valid===false?"Model needs attention":"Setup needed"}</span></div>
          <form id="ai-provider-form" class="ai-connection-form">
            
            <div class="ai-connection-grid">
              <label class="settings-field">AI company<select name="provider">${aiProviderOptions(aiProvider.provider||"openrouter")}</select><small>OpenRouter and Google have free models.</small></label>
              <label class="settings-field">Model<input name="model" id="ai-model-id" list="ai-model-catalog" value="${esc(aiProvider.model||"")}" maxlength="200" placeholder="Choose a model from your provider"><small id="ai-model-hint">${aiProvider.model_recovered?"A compatible Gemini model was selected automatically. Save to keep this correction.":aiProvider.model_valid===false?"This model does not match the selected provider. Choose a compatible model.":"Model suggestions load from your saved provider connection."}</small><datalist id="ai-model-catalog"></datalist></label>
              <label class="settings-field wide ${aiProvider.provider==="custom"?"":"hidden"}" id="ai-custom-endpoint-wrap">API address<input name="base_url" type="url" maxlength="500" value="${aiProvider.provider==="custom"?esc(aiProvider.base_url||""):""}" placeholder="https://api.example.com/v1"><small>Use the provider’s HTTPS OpenAI-compatible API address.</small></label>
              <label class="settings-field wide">API key<input name="api_key" type="password" autocomplete="new-password" maxlength="500" placeholder="${aiProvider.key_set?"Saved securely · leave blank to keep":"Paste the selected provider’s key"}"><small>Stored encrypted. Nobody can read it again.</small></label>
            </div>
            <details class="ai-advanced-settings"><summary>Live voice</summary><div class="ai-connection-grid"><label class="settings-field">Voice model<select name="live_model">${[["gemini-4-live","Gemini 4 Live · recommended"],["gemini-live-1","Gemini Live 1 · newest, 20 free requests a day"],["gemini-3.8-live","Gemini 3.8 Live"],["gemini-3.8-live-extended-thinking","Gemini 3.8 Live · slower, thinks more"],["gemini-3.1-flash-live-preview","Gemini 3.1 Live · older"]].map(([id,label])=>`<option value="${id}" ${(aiProvider.live_model||"gemini-4-live")===id?"selected":""}>${label}</option>`).join("")}</select></label><label class="settings-field">Speaking voice<select name="live_voice">${[["Kore","Warm"],["Aoede","Bright"],["Leda","Gentle"],["Zephyr","Light"],["Puck","Upbeat"],["Charon","Clear"],["Fenrir","Expressive"],["Orus","Steady"]].map(([id,label])=>`<option value="${id}" ${(aiProvider.live_voice||"Kore")===id?"selected":""}>${label} · ${id}</option>`).join("")}</select></label><label class="settings-field wide">Google AI key for live voice<input name="gemini_api_key" type="password" autocomplete="new-password" maxlength="500" placeholder="${liveKeyPlaceholder}"><small>${liveKeyHelp}</small></label><p class="ai-privacy-footnote">Live voice uses Google’s separate real-time service. Use only workspace data permitted by your provider plan.</p></div></details>
            <div class="ai-connection-actions"><button class="button secondary" type="button" data-ai-remove ${aiProvider.key_set||aiProvider.live_key_set?"":"disabled"}>Remove key</button><span></span><button class="button primary" type="submit">Save</button></div>
          </form>
          <section class="ai-routing-editor" aria-labelledby="ai-routing-title"><details class="more"><summary id="ai-routing-title">Use a different AI in some sections</summary><div class="ai-routing-heading"><p>Most people never need this.</p><span class="ai-route-count">${aiRoutes.filter(route=>route.customized).length} customized</span></div><form id="ai-routing-form"><div class="ai-route-list">${aiRouteRows||'<div class="settings-empty">Workspace areas could not be loaded. Refresh Settings to try again.</div>'}</div><div class="ai-routing-footer"><small></small><button class="button primary" type="submit" ${aiRouteRows?"":"disabled"}>Save</button></div></form></details></section>
          <div class="settings-ai-privacy"><span>When you ask Desk AI something, your message and the records it needs go to this AI company. Money, delete and access changes always wait for your yes.</span></div>
        </section>
        <section class="settings-section-card settings-email-sender" id="settings-email-sender"><div class="settings-section-head"><span class="settings-section-icon blue">✉</span><div><p class="eyebrow">OUTBOUND EMAIL</p><h3>Email account</h3><p>The account that sends invoices and reminders.</p></div><span class="email-sender-status ${sender.verified?"is-verified":sender.configured?"is-pending":""}">${esc(senderStatus)}</span></div><form id="email-sender-form" class="settings-form-grid"><label class="settings-field">Email service<select name="provider"><option value="gmail" ${sender.provider==="gmail"?"selected":""}>Gmail</option><option value="outlook" ${sender.provider==="outlook"?"selected":""}>Outlook / Microsoft 365</option><option value="custom" ${!sender.provider||sender.provider==="custom"?"selected":""}>Other</option></select></label><label class="settings-field">Server<input name="host" value="${esc(sender.host||"")}" maxlength="253" placeholder="smtp.example.com" required></label><label class="settings-field">Port<input name="port" type="number" min="1" max="65535" value="${Number(sender.port)||587}" required></label><label class="settings-field">Secure connection<select name="security"><option value="starttls" ${sender.security!=="ssl"?"selected":""}>STARTTLS · port 587</option><option value="ssl" ${sender.security==="ssl"?"selected":""}>SSL / TLS · port 465</option></select></label><label class="settings-field">Username<input name="username" type="text" autocomplete="username" value="${esc(sender.username||"")}" maxlength="254" required></label><label class="settings-field">Sender email<input name="from_email" type="email" value="${esc(sender.from_email||"")}" maxlength="254" placeholder="team@yourbusiness.com" required></label><label class="settings-field">Sender name<input name="from_name" value="${esc(sender.from_name||"OFFTune Business Desk")}" maxlength="120" required></label><label class="settings-field">${sender.password_set?"Replace app password (optional)":"App password"}<input name="password" type="password" autocomplete="new-password" placeholder="${sender.password_set?"Saved locally · leave blank to keep it":"Use a provider app password"}" ${sender.password_set?"":"required"} maxlength="500"></label><div class="settings-email-note full-row"><span>Use an app password from your email service, not your normal password.</span></div><div class="settings-form-actions"><button class="button secondary" type="button" data-email-sender-test ${sender.configured?"":"disabled"}>Test connection</button><small></small><button class="button primary" type="submit">Save</button></div></form></section>
        <section class="settings-section-card settings-paylink-card" id="settings-paylinks"><div class="settings-section-head"><span class="settings-section-icon green">₹</span><div><p class="eyebrow">HOSTED ONLINE COLLECTIONS</p><h3>Payment links</h3><p>Students pay an EMI online with Razorpay.</p></div><span class="email-sender-status ${razorpay.verified?"is-verified":"is-pending"}">${razorpay.verified?"Razorpay "+esc(razorpay.mode)+" · connected":razorpay.configured?"Razorpay "+esc(razorpay.mode)+" · verify needed":"Not configured"}</span></div>
          <div class="settings-email-note full-row"><strong>Use test mode first</strong><span>${razorpay.key_id_hint?"Saved key: "+esc(razorpay.key_id_hint)+" · ":""}Keys are write-only and stored in a private server file. Payment links are currently limited to INR installments. Live collections need live keys and a publicly reachable HTTPS webhook.</span><small>In Razorpay Dashboard, set up webhook events payment_link.paid, payment_link.partially_paid, and payment.captured at <code>https://your-domain/webhooks/razorpay</code>, then enter that webhook's signing secret. A local preview cannot receive public webhooks.</small></div>
          <form id="razorpay-form" class="settings-form-grid"><label class="settings-field">Mode<select name="mode"><option value="test" ${razorpay.mode!=="live"?"selected":""}>Test · no real money</option><option value="live" ${razorpay.mode==="live"?"selected":""}>Live · real payments</option></select></label><label class="settings-field">Razorpay key ID<input name="key_id" autocomplete="off" placeholder="${razorpay.key_id_hint?"Saved · leave blank to keep":"rzp_test_…"}" ${razorpay.configured?"":"required"}></label><label class="settings-field">Key secret<input name="key_secret" type="password" autocomplete="new-password" placeholder="${razorpay.secret_set?"Saved · leave blank to keep":"Paste from Razorpay Dashboard"}" ${razorpay.secret_set?"":"required"}></label><label class="settings-field">Webhook signing secret<input name="webhook_secret" type="password" autocomplete="new-password" placeholder="${razorpay.webhook_secret_set?"Saved · leave blank to keep":"Paste the webhook secret"}" ${razorpay.webhook_secret_set?"":"required"}></label><div class="settings-form-actions"><button class="button secondary" type="button" data-razorpay-test ${razorpay.configured?"":"disabled"}>Verify connection</button><small>Checks API access only; it does not create a link or charge anyone.</small><button class="button primary" type="submit">Save Razorpay setup</button></div></form>
          <div class="settings-email-note full-row"><strong>Payment safeguards</strong><span>Partial EMI payments are supported. Webhook signatures and captured status are verified, payment IDs are deduplicated, and Razorpay's own reminder emails are disabled so students receive only the OFFTune email.</span></div>
        </section>
        <section class="settings-section-card reminder-automation-card" id="settings-email-automation"><div class="settings-section-head"><span class="settings-section-icon violet">✧</span><div><p class="eyebrow">REMINDER AUTOMATION</p><h3>Automatic emails</h3><p>Choose what the app sends by itself.</p></div><span class="email-sender-status ${automation.sender_verified?"is-verified":"is-pending"}">${automation.sender_verified?(automation.enabled?"Automation active":"SMTP ready · paused"):"Connect email first"}</span></div>
          <form id="settings-email-automation-form" class="settings-email-automation-form"><div class="reminder-channel-grid">
            <label class="reminder-channel"><input type="checkbox" name="email_payment_enabled" ${channels.email_payment_enabled?"checked":""}><span class="reminder-channel-icon">₹</span><span><strong>EMI reminders</strong><small>Before and after an EMI is due.</small></span></label>
            <label class="reminder-channel"><input type="checkbox" name="email_invoice_enabled" ${channels.email_invoice_enabled?"checked":""}><span class="reminder-channel-icon">▤</span><span><strong>Invoice reminders</strong><small>When an invoice is not fully paid.</small></span></label>
            <label class="reminder-channel"><input type="checkbox" name="email_followup_enabled" ${channels.email_followup_enabled?"checked":""}><span class="reminder-channel-icon">◷</span><span><strong>Call reminders</strong><small>Tells your team when a call is due.</small></span></label>
            <label class="reminder-channel"><input type="checkbox" name="email_team_enabled" ${channels.email_team_enabled?"checked":""}><span class="reminder-channel-icon">✉</span><span><strong>Messages and targets</strong><small>Tells your team about messages and new targets.</small></span></label>
          </div><div class="settings-email-automation-controls"><label class="settings-field">Daily send time · India<input name="send_time" type="time" value="${esc(automation.send_time||"09:00")}" required><small>India time</small></label><div class="email-automation-cap"><small>Daily limit</small><strong>${Number(automation.daily_limit)||20} emails</strong><span>The rest go the next day.</span></div></div>
          <div class="settings-email-note full-row reminder-flow-link-card"><span>Change the reminder days and messages.</span><button type="button" class="button secondary" id="open-invoice-reminder-flow">Edit reminders</button></div><div class="settings-form-actions"><small></small><button class="button primary" type="submit">Save</button></div></form>
          <details class="more"><summary>See how the email looks</summary><div class="reminder-email-preview"><article><div class="reminder-preview-brand">OFFTune <small>BUSINESS DESK</small></div><small class="reminder-preview-kicker">PAYMENT REMINDER</small><h4>A friendly reminder for your scheduled payment</h4><p>Hi Student, a payment for your enrollment is coming due. The email includes the live remaining balance, due date and invoice reference when one exists.</p><span class="reminder-preview-footer">If you have already paid, please ignore this reminder.</span></article></div></details>
          <div class="reminder-automation-log"><div class="reminder-log-heading"><div><strong>Recent email activity</strong><small>${Number(automation.counts?.sent)||0} sent · ${Number(automation.counts?.queued)||0} queued · ${Number(automation.counts?.failed)||0} failed</small></div><span>Only the owner can see this log.</span></div>${emailLog}</div></section>
        <section class="settings-section-card settings-team-section" id="settings-team"><div class="settings-section-head"><span class="settings-section-icon amber">♧</span><div><p class="eyebrow">PEOPLE & ACCESS</p><h3>Your team, at a glance</h3><p>Manage names, roles, reporting lines, targets and login resets.</p></div></div><div class="settings-team-counts"><span><b>${active.length}</b><small>active</small></span><span><b>${managerCount}</b><small>managers</small></span><span><b>${employeeCount}</b><small>employees</small></span><span><b>${inactive}</b><small>inactive</small></span></div><div class="settings-team-footer"><p>Passwords stay private. Reset a team member’s login from Team & Access; incentive rates remain in Incentives.</p><button type="button" class="button primary" data-settings-team>Manage team & access →</button></div></section>
        <section class="settings-section-card" id="settings-security"><div class="settings-section-head"><span class="settings-section-icon rose">⌑</span><div><p class="eyebrow">OWNER ACCOUNT</p><h3>My login</h3><p>Your name, email and password.</p></div></div><form id="settings-owner-form" class="settings-form-grid"><label class="settings-field">Name<input name="name" value="${esc(owner.name||"")}" maxlength="120" required></label><label class="settings-field">Login email<input name="email" type="email" value="${esc(owner.email||"")}" required></label><label class="settings-field wide">Current password<input name="current_password" type="password" autocomplete="current-password" required></label><div class="settings-form-actions"><small></small><button class="button secondary" type="submit">Save</button></div></form><div class="settings-divider"></div><form id="password-reset-form" class="settings-form-grid"><label class="settings-field wide">Current password<input name="current_password" type="password" autocomplete="current-password" required></label><label class="settings-field">New password<input name="password" type="password" autocomplete="new-password" minlength="12" required></label><label class="settings-field">Confirm new password<input name="confirm_password" type="password" autocomplete="new-password" minlength="12" required></label><div class="settings-form-actions"><small>At least 12 characters. Other devices will be signed out.</small><button class="button secondary" type="submit">Change password</button></div></form></section>
        <section class="settings-section-card settings-data-section" id="settings-data"><div class="settings-section-head"><span class="settings-section-icon slate">▤</span><div><p class="eyebrow">WORKSPACE DATA</p><h3>Backup and reset</h3><p>Reset always asks for your password first.</p></div></div><div class="settings-data-action"><span><strong>Download a backup</strong><small>All students, sales, payments, team and settings in one private file. It cannot be restored from inside the app yet.</small></span><button type="button" class="button secondary" data-settings-backup>Download backup</button></div><div class="settings-data-action settings-reset-data-action"><span><strong>Delete all records</strong><small>Removes every student, sale, payment, EMI, follow-up, invoice, incentive and expense. Keeps your team, courses, batches, targets and settings.</small></span><button type="button" class="button danger" data-settings-reset-data>Delete records</button></div><div class="settings-data-action settings-reset-workspace-action"><span><strong>Start from zero</strong><small>Removes everything: team, courses, batches, students, invoices and expenses. Only your own login stays. Download a backup first.</small></span><button type="button" class="button danger" data-settings-reset-workspace>Start from zero</button></div></section>
        <section class="settings-section-card settings-activity-section" id="settings-activity"><div class="settings-section-head"><span class="settings-section-icon blue">⌁</span><div><p class="eyebrow">AUDIT TRAIL</p><h3>Recent activity</h3><p>Owner and team changes recorded in this workspace.</p></div></div><div id="audit-list" class="audit-list">${auditHtml}</div></section>
      </div>
    </div>`;
    $("#settings-profile-form").onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;try{await post("/api/settings",Object.fromEntries(new FormData(form).entries()));state.settings=await api("/api/settings");toast("Business profile saved");}catch(err){toast(err.message,true);}};
    $("#settings-finance-form").onsubmit=async e=>{e.preventDefault();try{await post("/api/settings",Object.fromEntries(new FormData(e.currentTarget).entries()));state.settings=await api("/api/settings");toast("Finance defaults saved");}catch(err){toast(err.message,true);}};
    $("#email-sender-form").onsubmit=async e=>{e.preventDefault();try{await post("/api/settings/email-sender",Object.fromEntries(new FormData(e.currentTarget).entries()));toast("Email sender settings saved. Test the connection before using it.");await renderSettings();}catch(err){toast(err.message,true);}};
    const aiForm=$("#ai-provider-form"),providerChoice=aiForm?.elements.provider,modelField=$("#ai-model-id"),endpointWrap=$("#ai-custom-endpoint-wrap"),modelList=$("#ai-model-catalog"),modelHint=$("#ai-model-hint");
    const loadModelSuggestions=async(provider,targetList=modelList)=>{
      if(!targetList)return;
      targetList.replaceChildren();
      try{
        const catalog=await api("/api/settings/ai-models?provider="+encodeURIComponent(provider));
        (catalog.models||[]).slice(0,160).forEach(model=>{const option=document.createElement("option");option.value=model.id;option.label=model.name+(model.free===true?" · free":"");targetList.append(option);});
        if(targetList===modelList&&modelHint)modelHint.textContent=(catalog.models||[]).length?((catalog.models||[]).length+" text models available from "+provider+". Free models are marked where the provider reports pricing."):"Add this provider’s API key to load model suggestions, or enter a model ID.";
      }catch(_){if(targetList===modelList&&modelHint)modelHint.textContent="Could not load model suggestions. Enter a model ID published by this provider.";}
    };
    providerChoice?.addEventListener("change",()=>{
      endpointWrap?.classList.toggle("hidden",providerChoice.value!=="custom");
      if(modelField)modelField.value="";
      if(modelHint)modelHint.textContent="Choose a model published by "+providerChoice.value+"; the previous provider’s model was cleared.";
      loadModelSuggestions(providerChoice.value);
    });
    if(providerChoice)loadModelSuggestions(providerChoice.value);
    $$("[data-ai-route]",$("#ai-routing-form")||document).forEach(row=>{
      const enabled=row.querySelector("[data-route-enabled]"),fields=row.querySelector("[data-route-fields]"),provider=row.querySelector("[data-route-provider]"),model=row.querySelector("[data-route-model]"),endpoint=row.querySelector("[data-route-endpoint]"),endpointLabel=row.querySelector(".ai-route-endpoint"),keyMode=row.querySelector("[data-route-key-mode]"),keyWrap=row.querySelector("[data-route-key-wrap]"),routeCatalog=row.querySelector("datalist");
      if(enabled?.checked&&provider&&routeCatalog)loadModelSuggestions(provider.value,routeCatalog);
      enabled?.addEventListener("change",()=>{fields?.classList.toggle("hidden",!enabled.checked);if(enabled.checked&&provider&&routeCatalog&&!routeCatalog.options.length)loadModelSuggestions(provider.value,routeCatalog);});
      provider?.addEventListener("change",()=>{endpointLabel?.classList.toggle("hidden",provider.value!=="custom");if(model)model.value="";loadModelSuggestions(provider.value,routeCatalog);});
      const keyStatus=row.querySelector("[data-route-key-status]"),updateRouteKey=()=>{const own=keyMode?.value==="own";keyWrap?.classList.toggle("hidden",!own);if(keyStatus)keyStatus.textContent=own?"This area uses its own encrypted key.":(aiProvider.connections?.[provider?.value]?"A saved key is available for this provider.":"No shared key is saved for this provider yet.");};
      provider?.addEventListener("change",updateRouteKey);
      keyMode?.addEventListener("change",updateRouteKey);
    });
    $("#ai-provider-form").onsubmit=async event=>{
      event.preventDefault();const form=event.currentTarget,model=form.elements.model.value.trim();
      if(!model){toast("Choose or enter a text model for this provider",true);form.elements.model.focus();return;}
      if(form.elements.provider.value==="custom"&&!form.elements.base_url.value.trim()){toast("Enter the provider API address",true);form.elements.base_url.focus();return;}
      const button=form.querySelector('button[type="submit"]');button.disabled=true;
      try{await post("/api/settings/ai-provider",{provider:form.elements.provider.value,base_url:form.elements.base_url?.value||"",model,voice_model:"browser",voice_id:"",api_key:form.elements.api_key.value,live_model:form.elements.live_model.value,live_voice:form.elements.live_voice.value,gemini_api_key:form.elements.gemini_api_key.value});form.elements.api_key.value="";form.elements.gemini_api_key.value="";toast("Shared AI connection saved securely");await renderSettings();}
      catch(error){toast(error.message,true);button.disabled=false;}
    };
    $("#ai-routing-form")?.addEventListener("submit",async event=>{
      event.preventDefault();const form=event.currentTarget,segments=[];
      for(const row of $$("[data-ai-route]",form)){
        const id=row.dataset.aiRoute,enabled=row.querySelector("[data-route-enabled]")?.checked;
        const item={id,mode:enabled?"custom":"inherit"};
        if(enabled){
          item.provider=row.querySelector("[data-route-provider]").value;
          item.model=row.querySelector("[data-route-model]").value.trim();
          item.base_url=row.querySelector("[data-route-endpoint]")?.value.trim()||"";
          item.use_own_key=row.querySelector("[data-route-key-mode]").value==="own";
          item.api_key=row.querySelector("[data-route-key]").value.trim();
          if(!item.use_own_key&&!aiProvider.connections?.[item.provider]){toast("Save a shared API key for "+item.provider+" first, or choose a separate key for this area",true);row.querySelector("[data-route-key-mode]").focus();return;}
          if(!item.model){toast("Enter a model ID for "+row.querySelector(".ai-route-summary strong").textContent,true);row.querySelector("[data-route-model]").focus();return;}
          if(item.use_own_key&&!item.api_key&&!row.dataset.keySaved){toast("Add a separate key or choose the saved provider key",true);row.querySelector("[data-route-key]")?.focus();return;}
          if(item.provider==="custom"&&!item.base_url){toast("Enter the API address for "+row.querySelector(".ai-route-summary strong").textContent,true);row.querySelector("[data-route-endpoint]")?.focus();return;}
        }
        segments.push(item);
      }
      const button=form.querySelector('button[type="submit"]');button.disabled=true;
      try{await post("/api/settings/ai-routing",{segments});toast("Workspace AI routes saved securely");await renderSettings();}
      catch(error){toast(error.message,true);button.disabled=false;}
    });
    $$("[data-ai-route]").forEach(row=>{if(row.querySelector("[data-route-enabled]")?.checked&&row.querySelector("[data-route-key-mode]")?.value==="own"&&row.querySelector("[data-route-key]")?.placeholder.includes("Saved securely"))row.dataset.keySaved="1";});
    $$("[data-ai-remove]").forEach(button=>button.onclick=async()=>{if(!confirm("Remove all saved AI provider keys? The assistant will stop until a key is configured again."))return;button.disabled=true;try{await post("/api/settings/ai-provider/remove",{});toast("Saved AI keys removed");await renderSettings();}catch(error){toast(error.message,true);button.disabled=false;}});
    $("#razorpay-form").onsubmit=async e=>{e.preventDefault();try{await post("/api/settings/razorpay",Object.fromEntries(new FormData(e.currentTarget).entries()));toast("Razorpay setup saved securely. Verify the connection next.");await renderSettings();}catch(err){toast(err.message,true);}};
    $("[data-razorpay-test]")?.addEventListener("click",async event=>{const button=event.currentTarget;button.disabled=true;try{await post("/api/settings/razorpay/test",{});toast("Razorpay connection verified. No link was created.");await renderSettings();}catch(err){toast(err.message,true);button.disabled=false;}});
    $("#open-invoice-reminder-flow")?.addEventListener("click",()=>navigate("invoices"));
    $("#settings-email-automation-form").onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;try{await post("/api/settings/reminders",{email_payment_enabled:form.email_payment_enabled.checked,email_invoice_enabled:form.email_invoice_enabled.checked,email_followup_enabled:form.email_followup_enabled.checked,email_team_enabled:form.email_team_enabled.checked,send_time:form.send_time.value});toast("Reminder email settings saved");await renderSettings();}catch(err){toast(err.message,true);}};
    $("#emi-add-stage")?.addEventListener("click",()=>{$("#emi-stage-list").insertAdjacentHTML("beforeend",`<article class="emi-stage-row" data-emi-stage><div class="emi-stage-fields"><label>Days from due date<input data-stage-field="offset_days" type="number" min="-365" max="3650" value="15" required><small>−5 = five days before · 0 = due day · +5 = five days late</small></label><label>Stage name<input data-stage-field="label" value="New reminder" maxlength="60" required></label><label class="full-row">Email subject<input data-stage-field="subject" value="Payment reminder · {order_no}" maxlength="180" required></label><label class="full-row">Message<textarea data-stage-field="body" rows="3" maxlength="2000" required>Hello {student}, your outstanding payment is {amount_due}, due {due_date}.</textarea></label></div><button type="button" class="button small secondary" data-stage-remove>Remove stage</button></article>`);});
    $$('[data-stage-remove]').forEach(button=>button.onclick=()=>{if($$("[data-emi-stage]").length<=1){toast("Keep at least one reminder stage",true);return;}button.closest("[data-emi-stage]").remove();});
    $$('[data-email-retry]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{await post("/api/settings/reminders/retry",{id:Number(button.dataset.emailRetry)});toast("Reminder email queued for retry");await renderSettings();}catch(err){toast(err.message,true);button.disabled=false;}});
    $$("[data-email-sender-test]").forEach(button=>button.onclick=async()=>{button.disabled=true;try{const result=await post("/api/settings/email-sender/test",{});toast(result.email_sent?"Email sent":"Secure SMTP connection verified. No email was sent.");await renderSettings();}catch(err){toast(err.message,true);button.disabled=false;}});
    $("#email-sender-form [name=provider]")?.addEventListener("change",event=>{const form=event.currentTarget.form,provider=event.currentTarget.value;if(provider==="gmail"){form.host.value="smtp.gmail.com";form.port.value="465";form.security.value="ssl";}else if(provider==="outlook"){form.host.value="smtp.office365.com";form.port.value="587";form.security.value="starttls";}});
    $("#settings-owner-form").onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;try{const result=await post("/api/auth/profile",Object.fromEntries(new FormData(form).entries()));state.user={...state.user,...result.user};renderAccountAvatar();$("#role-label").textContent=`${state.user.designation||titleCase(state.user.role)} workspace`;toast("Owner account updated");await renderSettings();}catch(err){toast(err.message,true);}};
    $("#password-reset-form").onsubmit=async e=>{e.preventDefault();const form=e.currentTarget;if(form.password.value!==form.confirm_password.value){toast("The passwords do not match",true);return;}try{await post("/api/auth/reset-password",Object.fromEntries(new FormData(form).entries()));form.reset();toast("Owner password updated. Other signed-in sessions were ended.");}catch(err){toast(err.message,true);}};
    $("[data-settings-team]").onclick=()=>navigate("team");$("[data-settings-backup]").onclick=exportWorkspaceBackup;
    const logoInput=$("#settings-logo-input"),logoPreview=$("#invoice-logo-preview"),removeLogo=$("[data-settings-logo-remove]");
    if(logoInput)logoInput.onchange=()=>{const file=logoInput.files?.[0];if(!file)return;if(!["image/png","image/jpeg","image/webp"].includes(file.type)){toast("Choose a PNG, JPEG or WebP logo",true);logoInput.value="";return;}if(file.size>512000){toast("Logo must be under 512 KB",true);logoInput.value="";return;}const reader=new FileReader();reader.onerror=()=>toast("Could not read that logo file",true);reader.onload=async()=>{try{const dataUrl=String(reader.result||"");await post("/api/settings/logo",{data_url:dataUrl});state.settings.invoice_logo_data=dataUrl;state.settings.invoice_logo_customized="1";applyBrandLogo(dataUrl);if(logoPreview)logoPreview.innerHTML=`<img src="${esc(dataUrl)}" alt="OFFTune logo">`;if(removeLogo)removeLogo.hidden=false;toast("OFFTune logo updated across the workspace and future invoices");}catch(error){toast(error.message,true);}finally{logoInput.value="";}};reader.readAsDataURL(file);};
    if(removeLogo)removeLogo.onclick=async()=>{try{await post("/api/settings/logo",{data_url:""});state.settings.invoice_logo_data="";state.settings.invoice_logo_customized="0";applyBrandLogo("");if(logoPreview)logoPreview.innerHTML=`<img src="/q-logo.png?v=20261031-qbrand-v1" alt="OFFTune logo">`;removeLogo.hidden=true;toast("Default OFFTune logo restored");}catch(error){toast(error.message,true);}};
    $("[data-settings-reset-data]").onclick=()=>openModal("Delete student, invoice & expense data",`<div class="notice error compact"><strong>Are you sure you want to delete student records, every invoice and expenses?</strong><p>This removes students, sales, payments, EMI schedules, follow-ups, all invoices and their saved details or installment drafts, linked email and online payment records, incentives, tax details and expenses. Team accounts, courses, batches, logo, settings and targets stay.</p></div><label class="delete-confirm-check"><input name="confirmed" type="checkbox" required><span>Yes, delete student, invoice and expense data</span></label><label class="settings-confirm-field">Current owner password<input name="current_password" type="password" autocomplete="current-password" required></label>`,async form=>post("/api/data/reset",{scope:"records",confirmed:form.confirmed.checked,current_password:form.current_password.value}),"Delete student, invoice & expense data","Student, invoice and expense records deleted");
    $("[data-settings-reset-workspace]").onclick=()=>openModal("Factory reset · remove team and workspace data",`<div class="notice error compact"><strong>Are you sure you want to factory reset this workspace?</strong><p>This removes all team accounts, courses/products, batches, student and transaction history, every invoice, expenses, messages, and custom settings. Your owner login and the AI key remain. Download a backup first.</p></div><label class="delete-confirm-check"><input name="confirmed" type="checkbox" required><span>Yes, remove all team accounts and workspace data</span></label><label class="settings-confirm-field">Current owner password<input name="current_password" type="password" autocomplete="current-password" required></label>`,async form=>post("/api/data/reset",{scope:"workspace",confirmed:form.confirmed.checked,current_password:form.current_password.value}),"Factory reset","Workspace reset. Your owner login is ready for a fresh setup.");
  }).catch(error=>{if(generation===navigationGeneration)$("#content").innerHTML=`<div class="notice error">${esc(error.message)}</div>`;});
}

let openAIAssistant; // replaced by dex.js
function openModal(title, body, onSubmit, submitLabel="Save", successMessage="Saved successfully") {
  $("#modal-root").innerHTML=`<div class="modal-backdrop"><section class="modal"><header><div><p class="eyebrow">OFFTUNE BUSINESS DESK</p><h2>${esc(title)}</h2></div><button class="modal-close" data-close aria-label="Close">×</button></header><form id="modal-form">${body}<footer><button type="button" class="button secondary" data-close>${onSubmit?"Cancel":"Close"}</button>${onSubmit?`<button type="submit" class="button primary">${esc(submitLabel)}</button>`:""}</footer></form></section></div>`;
  $$("[data-close]").forEach(x=>x.onclick=()=>$("#modal-root").innerHTML="");
  if(onSubmit)$("#modal-form").onsubmit=async e=>{e.preventDefault();const submit=$("button[type=submit]",e.currentTarget);submit.disabled=true;try{const result=await onSubmit(e.currentTarget);$("#modal-root").innerHTML="";if(result===false)return;await loadCommon();await navigate(state.page);toast(typeof successMessage==="function"?successMessage(result):successMessage);}catch(err){toast(err.message,true);submit.disabled=false;}};
}
async function openStudentProfile(customerId){
  if(!customerId)return;
  try{
    const profile=await api(`/api/customers/${Number(customerId)}`),student=profile.student,orders=profile.orders||[],installments=profile.installments||[],payments=profile.payments||[],batches=profile.batches||[];
    const canEdit=state.page==="collections"&&state.financeSection!=="overview"&&state.collectionView==="all"&&(state.user.role==="owner"||(state.user.role==="manager"&&orders.length>0&&orders.every(order=>order.can_manage)));
    const canDelete=canEdit&&(state.user.role==="owner"||(orders.length>0&&orders.every(order=>order.can_manage)));
    state.data.activeProfileInstallments=installments;
    const courseItems=orders.flatMap(order=>(order.products||[]).filter(item=>item.type==="course").map(item=>({...item,order_no:order.order_no})));
    const batchFields=courseItems.length?courseItems.map(item=>{const options=[`<option value="">Not assigned</option>`,...batches.filter(b=>Number(item.batch_id)===Number(b.id)||(b.status==="active"||b.status==="setup_needed")&&(b.product_id===null||Number(b.product_id)===Number(item.id))).map(b=>`<option value="${b.id}" ${Number(item.batch_id)===Number(b.id)?"selected":""}>${esc(b.name)}</option>`)].join("");return `<label class="student-profile-batch-field"><span>${esc(item.name)}<small>${esc(item.order_no)}</small></span>${canEdit?`<select name="batch_${item.order_item_id}">${options}</select>`:`<strong>${esc(batches.find(b=>Number(b.id)===Number(item.batch_id))?.name||"Not assigned")}</strong>`}</label>`;}).join(""):`<p class="student-profile-muted">No course batch to assign yet.</p>`;
    const orderCards=orders.map(order=>{const steps=installments.filter(x=>x.order_no===order.order_no).map(i=>`<div class="student-profile-step"><span><strong>${esc(i.label)}</strong><small>Due ${day(i.due_date)} · ${statusBadge(i.status)}</small></span><span class="student-profile-step-totals"><small>Paid <b>${money(i.paid)}</b></small><small>Left <b>${money(i.balance)}</b></small></span>${canEdit?`<button type="button" class="button small secondary" data-action="edit-profile-installment:${i.id}">Edit</button>`:""}</div>`).join("")||`<small class="student-profile-muted">No payment schedule.</small>`;return `<article class="student-profile-order"><header><span><strong>${esc(order.order_no)}</strong><small>${day(order.date)} · ${statusBadge(order.enrollment_status||"admitted")}</small></span><span><b>${money(order.pending)}</b><small>left</small></span></header>${order.can_manage!==false&&Number(String(order.pending||0).replace(/[^0-9.-]/g,""))>0?`<button type="button" class="button small secondary" data-u="plan:${esc(order.order_no)}">Change payment plan</button>`:""}${state.user.role!=="employee"&&order.can_manage!==false?`<button type="button" class="button small secondary" data-u="editSale:${esc(order.order_no)}">Edit sale</button><button type="button" class="button small secondary" data-u="delSale:${esc(order.order_no)}">Delete sale</button>`:""}<p>${esc((order.products||[]).map(p=>p.name).join(" · ")||"—")}</p>${state.user.role==="manager"?"":`<div class="student-profile-order-totals"><span>Order ${money(order.total)}</span><span>Received ${money(order.received)}</span></div>`}<div class="student-profile-schedule">${steps}</div></article>`;}).join("");
    const paymentRows=payments.map(payment=>`<div class="student-profile-payment"><span><strong>${payment.type==="refund"?"Refund":"Payment received"}</strong><small>${day(payment.date)} · ${esc(payment.order_no)} · ${esc(payment.method||"Other")}</small><small>${(payment.allocations||[]).map(a=>`${esc(a.label)} ${money(a.amount)}`).join(" · ")||esc(payment.reference||"No allocation detail")}</small></span><b class="${payment.type==="refund"?"refund-amount":""}">${payment.type==="refund"?"−":""}${money(payment.amount)}</b></div>`).join("")||`<p class="student-profile-muted">No payment history recorded.</p>`;
    const details=canEdit?`<div class="form-grid"><label>Name<input name="name" maxlength="120" required value="${esc(student.name)}"></label><label>Phone<input name="phone" type="tel" maxlength="40" value="${esc(student.phone)}"></label><label class="full-row">Email<input name="email" type="email" maxlength="160" value="${esc(student.email)}"></label></div>`:`<div class="student-profile-readonly-details"><span><small>Name</small><strong>${esc(student.name)}</strong></span><span><small>Phone</small><strong>${student.phone?`<a href="tel:${encodeURIComponent(student.phone)}">${esc(student.phone)}</a>`:"Not added"}</strong></span><span><small>Email</small><strong>${student.email?`<a href="mailto:${encodeURIComponent(student.email)}">${esc(student.email)}</a>`:"Not added"}</strong></span></div>`;
    const deleteAction=canDelete?`<section class="student-profile-delete"><div><strong>Delete this student</strong><small>Sales, payments, invoices and incentives of this student go too.</small></div><button type="button" class="button danger" data-delete-student="${student.id}">Delete student data</button></section>`:"";
    const body=`<section class="student-profile-summary"><span class="student-profile-avatar">${esc(student.name.trim().slice(0,1).toUpperCase())}</span><div><strong>${esc(student.name)}</strong><small>${orders.length} order${orders.length===1?"":"s"} · ${orders.map(o=>esc(o.enrollment_status||"admitted")).join(" · ")}</small></div></section><section class="student-profile-section"><h3>Contact</h3>${details}</section><section class="student-profile-section"><h3>Batch</h3><p class="student-profile-muted">${canEdit?"Change details or batch here.":"To edit, open this student from Finance."}</p><div class="student-profile-batch-list">${batchFields}</div></section><section class="student-profile-section"><h3>EMIs</h3><div class="student-profile-orders">${orderCards||`<p class="student-profile-muted">No orders found.</p>`}</div></section><section class="student-profile-section"><h3>Payments <span>${payments.length}</span></h3><div class="student-profile-payments">${paymentRows}</div></section>${deleteAction}`;
    openModal(student.name,body,canEdit?async form=>{
      const assignments=courseItems.map(item=>({order_item_id:item.order_item_id,batch_id:form.elements[`batch_${item.order_item_id}`]?.value||null}));
      await post("/api/customers/update",{customer_id:student.id,name:form.name.value,phone:form.phone.value,email:form.email.value,assignments});
    }:null,canEdit?"Save":"");
    $("#modal-form [data-delete-student]")?.addEventListener("click",()=>openModal("Delete student data",`<div class="notice error compact"><strong>Are you sure you want to delete ${esc(student.name)}?</strong><p>This permanently removes all linked sales, payments, invoices, schedules, follow-ups and incentive entries. Any open online payment link must be closed first. ${state.user.role==="manager"?"Managers can delete only students whose every conversion belongs to their reporting team.":""}</p></div><label class="delete-confirm-check"><input name="confirmed" type="checkbox" required><span>Yes, delete this student and all linked records</span></label>`,async form=>{
      await post("/api/customers/delete",{customer_id:student.id,confirmed:form.confirmed.checked});
    },"Delete student data","Student and linked records deleted"));
  }catch(error){toast(error.message,true);}
}
function openProfileScheduleEditor(installmentId){
  const item=(state.data.activeProfileInstallments||[]).find(x=>Number(x.id)===Number(installmentId));if(!item)return;
  const amount=Number(String(item.amount||0).replace(/,/g,"").replace(/[^0-9.-]/g,""))||0;
  openModal(`Edit ${item.label}`,`<div class="notice compact">The total stays the same. If you change the amount, another unpaid EMI adjusts.</div><div class="form-grid"><label>Due date<input name="due_date" type="date" value="${esc(item.due_date)}" required></label><label>Scheduled amount<input name="amount" type="number" min="0.01" step="0.01" value="${amount.toFixed(2)}" required></label></div>${Number(item.number)===1?`<small class="field-hint">Later EMIs move with it.</small>`:""}`,async form=>post("/api/installments/update",{installment_id:item.id,due_date:form.due_date.value,amount:form.amount.value,outcome:"schedule_change",reason:"Schedule updated from Finance Desk student profile"}),"Save schedule");
}
function openSale() {
  const eligible=state.products.filter(p=>p.active&&p.price_set);
  const employee=state.user.role==="employee";
  const productOptions=eligible.map(p=>`<option value="${p.id}">${esc(p.name)} · ${money(p.price)}</option>`).join("");
  const batchOptions=productId=>{const product=state.products.find(p=>p.id===Number(productId));const batches=state.batches.filter(b=>b.status==="active"&&b.product_id===Number(productId));return `<option value="">No batch</option>${batches.map(b=>`<option value="${b.id}">${esc(b.name)}</option>`).join("")}`;};
  const line=()=>{const p=eligible[0];return `<div class="sale-line"><select class="product-select" required aria-label="Product">${productOptions}</select><select class="batch-select" aria-label="Batch">${batchOptions(p?.id)}</select><span class="sf" data-l="Qty"><input class="qty-input" type="number" min="1" max="100" value="1" aria-label="Quantity"></span><span class="sf" data-l="Discount ₹"><input class="line-discount" type="number" min="0" step="0.01" value="0" aria-label="Discount in rupees"></span><button type="button" class="remove-line" title="Remove product">×</button></div>`;};
  const sellers=state.team.filter(p=>p.active&&["manager","employee"].includes(p.role));
  if(state.user.role==="manager"&&!sellers.some(p=>Number(p.id)===Number(state.user.id)))sellers.push({...state.user,active:true});
  const employeeOptions=sellers.filter(p=>p.role==="employee").map(p=>`<option value="${p.id}" data-role="employee" data-manager="${p.manager_id||""}">${esc(p.name)}${p.manager_name?` · ${esc(p.manager_name)}’s team`:" · Reports to owner"}</option>`).join("");
  const managerOptions=sellers.filter(p=>p.role==="manager").map(p=>`<option value="${p.id}" data-role="manager" data-manager="${p.manager_id||""}">${esc(p.name)} · Manager</option>`).join("");
  const currentOwnerOption=state.user.role==="owner"?`<option value="" data-role="owner" selected>No one, direct sale</option>`:`<option value="${state.user.id}" data-role="${state.user.role}" data-manager="${state.user.manager_id||""}" selected>${esc(state.user.name)} · You</option>`;
  const assign=state.user.role==="employee"?"":`<label>Sold by<select name="employee_id">${currentOwnerOption}${managerOptions?`<optgroup label="Managers">${managerOptions}</optgroup>`:""}${employeeOptions?`<optgroup label="Sales employees">${employeeOptions}</optgroup>`:""}</select></label><div class="sale-incentive-preview full-row" id="sale-incentive-preview" aria-live="polite"></div>`;
  const form=`<div class="form-grid">
    <h4 class="step full-row"><i>1</i>Student</h4>
    <label>Name<input name="customer_name" required maxlength="120" autocomplete="off"></label><label>Phone<input name="phone" type="tel" maxlength="40" autocomplete="off"></label><label>Email<input name="email" type="email" maxlength="160" autocomplete="off"></label>${assign}
    <h4 class="step full-row"><i>2</i>Course<button type="button" class="text-button" id="add-line">Add another</button></h4>
    <div class="full-row item-builder"><div class="sale-cols" aria-hidden="true"><span>Course</span><span>Batch</span><span>Qty</span><span>Discount ₹</span><span></span></div><div id="sale-lines">${line()}</div></div>
    <h4 class="step full-row"><i>3</i>Money</h4>
    <label>Booking amount<input name="booking_amount" type="number" min="0" step="0.01" value="0"></label><label>Is it already received?<select name="booking_collected"><option value="false">Not yet</option><option value="true">Yes, received</option></select></label><label class="booking-method hidden">Paid by<select name="booking_method"><option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Cheque</option><option>Card</option><option>Other</option></select></label><label class="booking-method hidden">Paid on<input name="booking_paid_on" type="date" value="${today()}" max="${today()}"></label><label class="booking-method hidden full-row">Transaction number<input name="booking_reference" maxlength="120" placeholder="Optional"></label>
    <label>Rest of the money<select name="installment_count"><option value="0">All together, no EMI</option><option value="1">In 1 EMI</option><option value="2">In 2 EMIs</option><option value="3">In 3 EMIs</option><option value="4">In 4 EMIs</option><option value="5">In 5 EMIs</option><option value="6">In 6 EMIs</option><option value="12">In 12 EMIs</option><option value="24">In 24 EMIs</option></select></label><label class="due-field hidden">First EMI date<input name="first_due_date" type="date" value="${addMonthsIso(today(),1)}"></label><input type="hidden" name="emi_due_day" value="${addMonthsIso(today(),1).slice(-2)}">
    <details class="full-row more"><summary>More options: discount, admission fee, dates, notes</summary><div class="form-grid">
      <label>Discount<input name="discount_value" type="number" min="0" step="0.01" value="0"></label><label>Discount is in<select name="discount_mode"><option value="amount">Rupees (₹)</option><option value="percent">Percent (%)</option></select></label><label>Reason for discount<select name="discount_label"><option value="">None</option><option>Early bird</option><option>Referral</option><option>Scholarship</option><option>Seasonal offer</option><option>Bundle</option><option>Custom</option></select></label><label class="discount-custom hidden">Write the reason<input name="discount_custom" maxlength="60"></label>
      <label>Admission fee<input name="admission_fee" type="number" min="0" step="0.01" value="0"></label><label>Admission fee received?<select name="admission_paid"><option value="false">Not yet</option><option value="true">Yes, received</option></select></label><label class="admission-method hidden">Paid by<select name="admission_method"><option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Cheque</option><option>Card</option><option>Other</option></select></label><label class="admission-method hidden">Paid on<input name="admission_paid_on" type="date" value="${today()}"></label><label>Admission fee due on<input name="admission_due_date" type="date"></label>
      <label>Status<select name="enrollment_status"><option value="booked">Booked, seat kept</option><option value="admitted">Admitted</option></select></label><label>Sale date<input name="order_date" type="date" value="${today()}" max="${today()}" required></label><label>Course starts on<input name="course_start_date" type="date"></label>
      <label class="full-row">Notes<textarea name="notes" rows="2"></textarea></label></div></details>
    <div class="full-row price-breakdown" id="price-breakdown" aria-live="polite"><div><small>Course price</small><strong id="base-price">—</strong></div><div><small>Discount</small><strong id="discount-total">—</strong></div><div class="after-discount"><small>Student pays</small><strong id="after-discount-price">—</strong></div></div>
    <div class="due-field hidden full-row" id="emi-date-preview" aria-live="polite"></div><div id="payment-plan-summary" class="notice compact full-row" aria-live="polite"></div></div>`;
  openModal("Record a sale",form,async form=>{
    const selected=$$(".sale-line",form).map(row=>({product_id:Number($(".product-select",row).value),batch_id:$(".batch-select",row).value||null,quantity:Number($(".qty-input",row).value),discount:Number($(".line-discount",row).value||0)}));
    const body={customer:{name:$("[name=customer_name]",form).value,phone:$("[name=phone]",form).value,email:$("[name=email]",form).value},items:selected,discount_mode:$(`[name=discount_mode]`,form).value,discount_value:Number($(`[name=discount_value]`,form).value||0),discount_label:$(`[name=discount_label]`,form).value==="Custom"?$(`[name=discount_custom]`,form).value:$(`[name=discount_label]`,form).value,booking_amount:Number($("[name=booking_amount]",form).value||0),booking_collected:$("[name=booking_collected]",form).value==="true",booking_method:$("[name=booking_method]",form).value,booking_paid_on:$("[name=booking_paid_on]",form).value,booking_reference:$("[name=booking_reference]",form).value,admission_fee:Number($("[name=admission_fee]",form).value||0),admission_paid:$("[name=admission_paid]",form).value==="true",admission_method:$("[name=admission_method]",form).value,admission_paid_on:$("[name=admission_paid_on]",form).value,admission_due_date:$("[name=admission_due_date]",form).value,installment_count:Number($("[name=installment_count]",form).value),first_due_date:$("[name=first_due_date]",form).value,emi_due_day:Number($("[name=emi_due_day]",form).value||1),enrollment_status:$("[name=enrollment_status]",form).value,course_start_date:$("[name=course_start_date]",form).value,order_date:$("[name=order_date]",form).value,notes:$("[name=notes]",form).value};
    if($("[name=employee_id]",form))body.employee_id=$("[name=employee_id]",form).value?Number($("[name=employee_id]",form).value):null;
    const own=$("#modal-form")?.saleOwn?.();if(own&&body.installment_count){body.emis=own;body.first_due_date=own.map(x=>x.due_date).sort()[0];}
    const saved=await post("/api/orders",body);
    if(employee){await loadCommon();await navigate("overview");}
    return saved;
  },"Save sale",result=>`Sale ${esc(result?.order_no||"saved")} saved. Draft ${esc(result?.invoice_no||"invoice")} is ready in Invoices to preview and send.`);
  const add=$("#add-line");if(add)add.onclick=()=>{$("#sale-lines").insertAdjacentHTML("beforeend",line());const select=$$(".product-select").at(-1);select.onchange=e=>{const row=e.target.closest(".sale-line");const product=eligible.find(p=>p.id===Number(e.target.value));$(".batch-select",row).innerHTML=batchOptions(product?.id);};bindRemove();};
  $(`[name=installment_count]`).onchange=e=>{ $$(`.due-field`).forEach(el=>el.classList.toggle("hidden",e.target.value==="0")); updatePlan(); };
  const refreshFirstDue=()=>{const firstDue=$(`[name=first_due_date]`);if(!firstDue||firstDue.dataset.userChanged)return;const admissionPaid=$(`[name=admission_paid]`).value==="true";const anchor=admissionPaid?$(`[name=admission_paid_on]`).value:($(`[name=admission_due_date]`).value||$(`[name=course_start_date]`).value||$(`[name=order_date]`).value||today());firstDue.value=addMonthsIso(anchor,1);$(`[name=emi_due_day]`).value=String(Number(firstDue.value.slice(-2))||1);};
  $(`[name=admission_paid]`).onchange=e=>{$$(`.admission-method`).forEach(el=>el.classList.toggle("hidden",e.target.value!=="true"));refreshFirstDue();updatePlan();};
  $(`[name=booking_collected]`).onchange=e=>$$(`.booking-method`).forEach(el=>el.classList.toggle("hidden",e.target.value!=="true"));
  $(`[name=course_start_date]`).onchange=e=>{const d=e.target.value;if(!d)return;const admissionDue=$(`[name=admission_due_date]`);if(!admissionDue.value)admissionDue.value=d;refreshFirstDue();updatePlan();};
  $(`[name=admission_due_date]`).onchange=()=>{refreshFirstDue();updatePlan();};
  $(`[name=order_date]`).onchange=()=>{refreshFirstDue();updatePlan();};
  $(`[name=admission_paid_on]`).onchange=()=>{refreshFirstDue();updatePlan();};
  $(`[name=first_due_date]`).onchange=e=>{e.target.dataset.userChanged="true";$(`[name=emi_due_day]`).value=String(Number(e.target.value.slice(-2))||1);updatePlan();};
  const saleForm=$("#modal-form");
  const refreshSaleIncentive=()=>{
    const preview=$("#sale-incentive-preview",saleForm);if(!preview)return;
    const chosen=$(`[name=employee_id]`,saleForm)?.selectedOptions?.[0];
    const seller=chosen?.textContent?.trim()||"Owner / direct sale";
    const picked=[...new Set($$(".sale-line .product-select",saleForm).map(x=>Number(x.value)))].map(id=>state.products.find(p=>Number(p.id)===id)).filter(p=>p&&p.seller_rate!==undefined);
    const hasManager=Boolean(chosen?.dataset.manager);
    const role=chosen?.dataset.role||"owner";
    const split=role==="owner"?"":picked.map(p=>(picked.length>1?`${esc(p.name)}: `:"Incentive: ")+(hasManager?`${p.seller_rate}% for the employee, ${p.manager_rate}% for the manager`:`${p.commission_rate}% for this person`)).join("<br>");
    preview.hidden=!split;preview.innerHTML=`<small>${split}</small>`;
  };
  $(`[name=employee_id]`,saleForm)?.addEventListener("change",refreshSaleIncentive);saleForm.addEventListener("change",e=>{if(e.target.matches(".product-select"))refreshSaleIncentive();});refreshSaleIncentive();
  const updatePlan=()=>{
    const rows=$$(".sale-line",saleForm);let subtotal=0;
    rows.forEach(row=>{const product=eligible.find(p=>p.id===Number($(".product-select",row).value));const qty=Number($(".qty-input",row).value||0);const discount=Math.round(Number($(".line-discount",row).value||0)*100);if(product)subtotal+=Math.max(0,Math.round(Number(product.price)*100)*qty-discount);});
    const discountValue=Math.max(0,Number($(`[name=discount_value]`,saleForm).value||0));
    const discountMode=$(`[name=discount_mode]`,saleForm).value;
    const discountMinor=discountMode==="percent"?Math.round(subtotal*Math.min(discountValue,100)/100):Math.round(discountValue*100);
    const total=Math.max(0,subtotal-discountMinor);
    const tag=$(`[name=discount_label]`,saleForm).value;
    $(`.discount-custom`,saleForm).classList.toggle("hidden",tag!=="Custom");
    $(`[name=discount_custom]`,saleForm).required=tag==="Custom";
    $(`[name=discount_value]`,saleForm).max=discountMode==="percent"?"100":"";
    $(`#base-price`,saleForm).textContent=money(subtotal/100);
    $(`#discount-total`,saleForm).textContent=discountMinor?`− ${money(discountMinor/100)}${discountMode==="percent"?` (${discountValue}%)`:""}`:money(0);
    $(`#after-discount-price`,saleForm).textContent=money(total/100);
    const booking=Math.round(Number($(`[name=booking_amount]`,saleForm).value||0)*100);const admission=Math.round(Number($(`[name=admission_fee]`,saleForm).value||0)*100);const balance=total-booking-admission;
    const summary=$("#payment-plan-summary",saleForm);const countSelect=$(`[name=installment_count]`,saleForm);
    if(balance<=0){countSelect.value="0";countSelect.disabled=true;$$(`.due-field`,saleForm).forEach(el=>el.classList.add("hidden"));}
    else {countSelect.disabled=false;$$(`.due-field`,saleForm).forEach(el=>el.classList.toggle("hidden",countSelect.value==="0"));}
    const firstDate=$(`[name=first_due_date]`,saleForm).value;const count=Number(countSelect.value||0);$(`[name=emi_due_day]`,saleForm).value=String(Number(firstDate.slice(-2))||1);
    
    if(discountMode==="percent"&&discountValue>100){summary.classList.add("warning");summary.textContent="Discount percentage cannot exceed 100%.";}
    else if(discountMinor>subtotal){summary.classList.add("warning");summary.textContent="Discount cannot exceed the product price.";}
    else if(balance<0){summary.classList.add("warning");summary.textContent=`Booking and admission are ${money(-balance/100)} more than the price. Make one of them smaller.`;}
    else {summary.classList.remove("warning");summary.textContent=balance===0?"Nothing left to pay after this.":count?`${money(balance/100)} left, about ${money(Math.round(balance/count)/100)} in each of ${count} EMI${count===1?"":"s"}.`:`${money(balance/100)} left to pay later.`;}
  };
  saleForm.addEventListener("input",e=>{if(e.target.matches(".qty-input,.line-discount,[name=discount_value],[name=discount_custom],[name=booking_amount],[name=admission_fee]"))updatePlan();});
  saleForm.addEventListener("change",e=>{if(e.target.matches(".product-select,.qty-input,.line-discount,[name=discount_value],[name=discount_mode],[name=discount_label],[name=discount_custom],[name=booking_amount],[name=admission_fee]"))updatePlan();});
  updatePlan();
  $$(".product-select").forEach(select=>select.onchange=e=>{const row=e.target.closest(".sale-line");const product=eligible.find(p=>p.id===Number(e.target.value));$(".batch-select",row).innerHTML=batchOptions(product?.id);});bindRemove();
}
function openOrderBatches(orderId) {
  const order=state.orders.find(o=>Number(o.id)===Number(orderId));if(!order)return;
  const courses=(order.products||[]).filter(p=>p.type==="course"&&p.order_item_id);
  if(!courses.length){toast("This order has no course to assign to a batch",true);return;}
  const fields=courses.map(p=>{
    const batches=state.batches.filter(b=>Number(b.product_id)===Number(p.id)&&b.status==="active");
    const unlinked=state.batches.filter(b=>!b.product_id&&b.status==="setup_needed");
    const current=state.batches.find(b=>Number(b.id)===Number(p.batch_id));
    const options=`<option value="">Not assigned to a batch</option>${batches.map(b=>`<option value="${b.id}" ${Number(b.id)===Number(p.batch_id)?"selected":""}>${esc(b.name)}${b.start_date?` · starts ${day(b.start_date)}`:""}</option>`).join("")}${unlinked.map(b=>`<option value="${b.id}" ${Number(b.id)===Number(p.batch_id)?"selected":""}>${esc(b.name)} · link to this course</option>`).join("")}${current&&!batches.some(b=>Number(b.id)===Number(current.id))&&!unlinked.some(b=>Number(b.id)===Number(current.id))?`<option value="${current.id}" selected disabled>${esc(current.name)} · inactive (current)</option>`:""}`;
    return `<label class="full-row order-batch-field">${esc(p.name)}<select name="batch_${p.order_item_id}">${options}</select><small>${batches.length||unlinked.length?"Choose this student's batch. You can change it later; an unlinked batch will be connected to this course when saved.":"No batch is available yet. Create a batch first, or leave this student unassigned."}</small></label>`;
  }).join("");
  openModal(`Course batches · ${order.customer}`,`<p class="field-hint">Assign each course in this order to its batch. Reassigning updates batch-wise enrollment, collection and outstanding reports.</p><div class="form-grid">${fields}</div>`,async form=>{
    const assignments=courses.map(p=>({order_item_id:p.order_item_id,batch_id:form.elements[`batch_${p.order_item_id}`].value||null}));
    await post("/api/orders/batches",{order_id:order.id,assignments});
  },"Save batch assignment");
}
function bindRemove(){ $$(".remove-line").forEach(b=>b.onclick=()=>{if($$(".sale-line").length>1)b.closest(".sale-line").remove();}); }
function openPayment() {
  const employee=state.user.role==="employee";
  const eligibleOrders=state.orders.filter(o=>(!employee||o.can_manage)&&o.status!=="void"&&Number(String(o.pending||0).replace(/[^0-9.-]/g,""))>.01);
  if(!eligibleOrders.length){toast(employee?"There are no open student balances assigned to you":"There are no open balances to collect",true);return;}
  const options=eligibleOrders.map(o=>`<option value="${o.id}">${esc(o.customer)} · ${money(o.pending)} left · ${esc(o.order_no)}</option>`).join("");
  openModal("Record a payment",`<p class="field-hint payment-purpose">The balance and EMIs update by themselves.</p><div class="form-grid"><label class="full-row">Student<select name="order_id" required>${options}</select></label>${employee?`<input type="hidden" name="payment_type" value="receipt">`:`<label>What happened?<select name="payment_type"><option value="receipt">Money received</option><option value="refund">Money returned (refund)</option></select></label>`}<label>Amount<input name="amount" type="number" min="0.01" step="0.01" required></label><label>Paid on<input name="paid_on" type="date" value="${today()}" required></label><label>Paid by<select name="method"><option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Cheque</option><option>Card</option><option>Other</option></select></label><details class="full-row more"><summary>Add a transaction number or note</summary><div class="form-grid"><label>Transaction number<input name="reference" maxlength="120"></label><label>Note<input name="notes" maxlength="500"></label></div></details></div>`,async form=>{await post("/api/payments",Object.fromEntries(new FormData(form).entries()));if(employee){await loadCommon();await navigate(state.page);}});
}
function openInstallmentDate(installmentId) {
  const item=state.installments.find(x=>x.id===installmentId);if(!item)return;
  const title=`Follow up · ${item.label} · ${item.customer}`;
  const note=item.number===1?"The later EMIs will move to the same day of each month.":"Only this payment changes. Other EMIs stay the same.";
  const outcomes=[["schedule_change","Only change the date"],["contacted","Talked, no promise yet"],["no_answer","Did not pick up"],["call_back","Asked to call back"],["not_ready","Cannot pay now"],["promised","Promised a payment date"],["paid_later","Will pay later"],["rescheduled","Moved the due date"]];
  const outcomeOptions=outcomes.map(([value,label])=>`<option value="${value}" ${item.followup_outcome===value?"selected":""}>${label}</option>`).join("");
  const history=(item.followup_history||[]).map(h=>`<article><b>${esc(h.outcome.replaceAll("_"," "))}</b><small>${day(h.created_at?.slice(0,10))} · ${esc(h.user||"Team")}${h.next_followup_at?` · next call ${day(h.next_followup_at.slice(0,10))} ${new Date(h.next_followup_at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}`:""}</small>${h.note?`<p>${esc(h.note)}</p>`:""}</article>`).join("");
  openModal(title,`<div class="notice compact">${note}</div><div class="form-grid"><label class="full-row">What happened?<select name="outcome">${outcomeOptions}</select></label><label>Due date<input name="due_date" type="date" value="${esc(item.due_date)}" required></label><label>Promised to pay on<input name="promised_date" type="date" value="${esc(item.promised_date||"")}"></label><label class="full-row">Call again on<input name="followup_at" type="datetime-local" value="${esc(item.followup_at||"")}"><small class="field-hint">Needed if they missed the call or asked you to call later.</small></label><label class="full-row">Note<textarea name="reason" rows="3" maxlength="500" placeholder="Example: no answer; asked for time until payday">${esc(item.reason||"")}</textarea></label></div>${history?`<section class="followup-modal-history"><strong>Previous follow-ups</strong>${history}</section>`:""}`,async form=>post("/api/installments/update",{installment_id:item.id,due_date:form.due_date.value,promised_date:form.promised_date.value,followup_at:form.followup_at.value,outcome:form.outcome.value,reason:form.reason.value}),"Save");
  const form=$("#modal-form"),outcome=form?.elements.outcome,followupAt=form?.elements.followup_at,promised=form?.elements.promised_date;
  const syncRequired=()=>{if(!outcome)return;followupAt.required=["no_answer","call_back","not_ready","paid_later","rescheduled"].includes(outcome.value);promised.required=outcome.value==="promised"||outcome.value==="paid_later";};
  outcome?.addEventListener("change",syncRequired);syncRequired();
}
function openProduct(productId=null) {
  const p=productId?state.products.find(x=>Number(x.id)===Number(productId)):null;
  const type=p?.product_type||"course", rule=state.incentiveRules||{},total0=Number(p?.commission_rate??rule.pool_rate??5),seller0=Number(p?.seller_rate??Math.min(Number(rule.rep_rate??2.5),total0)),lead0=Number(p?.manager_rate??Math.max(0,total0-seller0));
  const existingPrice=Number(String(p?.price??"").replace(/,/g,""));
  const priceValue=Number.isFinite(existingPrice)&&existingPrice>0?existingPrice:"";
  const code=p?.sku||("ITEM-"+Date.now().toString(36).toUpperCase());
  const body=`<div class="form-grid"><label class="full-row">Name<input name="name" required maxlength="140" value="${esc(p?.name||"")}" placeholder="e.g. Music Production Course"></label><label>Type<select name="product_type"><option value="course" ${type==="course"?"selected":""}>Course</option><option value="digital_product" ${type==="digital_product"?"selected":""}>Digital product</option><option value="sample_pack" ${type==="sample_pack"?"selected":""}>Sample pack</option></select></label><label>Selling price (${esc(state.settings.currency||"INR")})<input name="price" type="number" min="0.01" step="0.01" required value="${priceValue}" placeholder="0.00"></label>${lengthPicker(p?.duration_months)}${iconPicker(p)}${tagPicker(p?.tags||[])}<label class="check-label full-row"><input name="installment_allowed" type="checkbox" ${p?.installment_allowed?"checked":""}> Allow EMI</label><section class="full-row share"><header><strong>Incentive on this course</strong><button type="button" class="b s" data-half>Half and half</button></header><div class="rate3"><label>Total<span class="pct"><input name="commission_rate" type="number" min="0" max="100" step="0.01" value="${total0}" required>%</span></label><label>Manager gets<span class="pct"><input name="manager_rate" type="number" min="0" max="100" step="0.01" value="${lead0}" required>%</span></label><label>Employee gets<span class="pct"><input name="seller_rate" type="number" min="0" max="100" step="0.01" value="${seller0}" required>%</span></label></div><div data-share></div></section><details class="full-row more"><summary>More options</summary><div class="form-grid"><label>Product code<input name="sku" maxlength="40" value="${esc(code)}"></label>${p?`<label class="check-label full-row"><input name="active" type="checkbox" ${p.active?"checked":""}> On sale</label>`:""}</div></details></div>`;
  openModal(p?"Edit product":"Add product",body,async form=>{
    const price=Number(form.price.value);
    if(!Number.isFinite(price)||price<=0)throw new Error("Enter a selling price greater than zero.");
    const data={name:form.name.value.trim(),sku:form.sku.value.trim()||code,product_type:form.product_type.value,price,commission_rate:Number(form.commission_rate.value),seller_rate:Number(form.seller_rate.value),manager_rate:Number(form.manager_rate.value),installment_allowed:form.installment_allowed.checked,tags:pickedTags(form),duration_months:form.product_type.value==="course"?Number(form.duration_months.value)||null:null,icon:form.icon.value};
    if(p)await post("/api/products/update",{...data,id:p.id,active:form.active.checked});else await post("/api/products",data);
  });
  const f=$("#modal-form"),n=k=>Math.max(0,Number(f[k].value)||0),two=x=>Math.round(x*100)/100;let part=total0?seller0/total0:.5;
  const show=()=>{const price=n("price")||0,t=n("commission_rate"),e=n("seller_rate"),m=n("manager_rate"),r=x=>money(price*x/100);$("[data-share]",f).innerHTML=`<div class="twin"><i style="--p:${t?m/t:0}"></i><i style="--p:${t?e/t:0}"></i></div><div class="share-eg"><span><small>Manager, for each sale</small><b>${price?r(m):m+"%"}</b></span><span><small>Employee who made the sale</small><b>${price?r(e):e+"%"}</b></span><span><small>OFFTune keeps</small><b>${price?r(100-t):two(100-t)+"%"}</b></span></div><small class="field-hint">Paid as the student pays. If a manager makes the sale, or the employee has no manager, that person gets the full ${t}%.</small>`;};
  f.commission_rate.oninput=()=>{const t=n("commission_rate");f.seller_rate.value=two(t*part);f.manager_rate.value=two(t-Number(f.seller_rate.value));show();};
  const follow=(mine,other)=>()=>{const t=n("commission_rate"),x=n(mine);if(x>t)f.commission_rate.value=x;f[other].value=two(Math.max(0,n("commission_rate")-x));const all=n("commission_rate");part=all?n("seller_rate")/all:.5;show();};
  f.seller_rate.oninput=follow("seller_rate","manager_rate");f.manager_rate.oninput=follow("manager_rate","seller_rate");f.price.addEventListener("input",show);
  $("[data-half]",f).onclick=()=>{part=.5;f.commission_rate.oninput();};show();
  const kind=()=>$("[data-length]",f).classList.toggle("hidden",f.product_type.value!=="course");f.product_type.addEventListener("change",kind);kind();
}
function openBatch(batchId=null) {
  const b=batchId?state.batches.find(x=>x.id===batchId):null;
  const courses=state.products.filter(p=>p.product_type==="course").map(p=>`<option value="${p.id}" ${b?.product_id===p.id?"selected":""}>${esc(p.name)}${p.price_set?"":" · price needed"}</option>`).join("");
  const body=`<div class="form-grid"><label>Batch name<input name="name" required maxlength="120" value="${esc(b?.name||"")}"></label><label>Course<select name="product_id" required>${courses}</select></label><label>Start date<input name="start_date" type="date" value="${esc(b?.start_date||"")}"></label><label>End date<input name="end_date" type="date" value="${esc(b?.end_date||"")}"></label><label class="check-label full-row"><input name="active" type="checkbox" ${b?.status==="active"||b?.status==="archived"?"checked":""}> Open for new students${b?.status==="archived"?" (saving opens it again)":""}</label></div><p class="field-hint">The course needs a price before you can sell this batch.</p>`;
  openModal(b?"Edit batch":"Add batch",body,async form=>post("/api/batches",{id:b?.id,name:form.name.value,product_id:Number(form.product_id.value),start_date:form.start_date.value||null,end_date:form.end_date.value||null,active:form.active.checked}));
}
function openExpense() {
  const categories=(state.settings.expense_categories||"Ads & Marketing,Software & Tools,Salary,Equipment,Utilities,Office Expense,Miscellaneous").split(",").map(s=>s.trim()).filter(Boolean);
  openModal("Add expense",`<div class="form-grid"><label>Date<input name="spent_on" type="date" value="${today()}" required></label><label>Category<select name="category">${categories.map(c=>`<option>${esc(c)}</option>`).join("")}</select></label><label class="full-row">What was it for?<input name="description" required maxlength="240"></label><label>Amount<input name="amount" type="number" min="0" step="0.01" required></label><label>Payment method<select name="method"><option>Bank Transfer</option><option>UPI</option><option>Cash</option><option>Card</option><option>Other</option></select></label><label class="check-label"><input type="checkbox" name="recurring"> Repeats every month</label><label class="full-row">Notes<textarea name="notes" rows="2"></textarea></label></div>`,async form=>post("/api/expenses",{spent_on:form.spent_on.value,category:form.category.value,description:form.description.value,amount:Number(form.amount.value),method:form.method.value,recurring:form.recurring.checked,notes:form.notes.value}));
}
async function loadRoles(){const x=await api("/api/team/designations");state.designations=x.designations||[];state.accessFeatures=x.features||[];state.dataAccessOptions=x.data_options||[];state.roleDefaults=x.defaults||{};}
/* What a role may open and see, in words, under the role cards. */
function roleSummary(item){
  if(!item)return "";const open=state.accessFeatures.filter(f=>item.permissions.includes(f.key)).map(f=>NAV_META[f.key]?.[0]||f.label),see=state.dataAccessOptions.filter(o=>item.data_permissions.includes(o.key)).map(o=>o.label),not=state.dataAccessOptions.filter(o=>!item.data_permissions.includes(o.key)).map(o=>o.label);
  return `<dl class="role-sum"><div><dt>Can open</dt><dd>${esc(open.join(", ")||"Nothing yet")}</dd></div><div><dt>Can see</dt><dd>${esc(see.join(", ")||"No amounts at all")}</dd></div><div class="no"><dt>Can not see</dt><dd>${esc(["Company income, profit and totals",...not].join(", "))}</dd></div></dl>`;
}
const roleCards=chosen=>`<div class="full-row role-pick"><strong>Role</strong><div class="role-cards">${state.designations.map(d=>`<label class="role-card"><input type="radio" name="designation_id" value="${d.id}" ${Number(chosen)===Number(d.id)?"checked":""} required><span><b>${esc(d.name)}</b><small>${d.role_class==="manager"?"Leads a team":"Makes sales"}</small></span></label>`).join("")}<button type="button" class="role-card new" data-new-role><span><b>＋ New role</b><small>Decide yourself what it can open</small></span></button></div><div data-role-sum></div></div>`;
function bindRoleCards(back){
  const form=$("#modal-form"),draft=()=>Object.fromEntries(new FormData(form)),show=()=>{const id=form.querySelector("[name=designation_id]:checked")?.value,item=state.designations.find(d=>Number(d.id)===Number(id));$("[data-role-sum]",form).innerHTML=item?roleSummary(item)+`<button type="button" class="b s" data-edit-role>Change what ${esc(item.name)} can open and see</button>`:"";const e=$("[data-edit-role]",form);if(e)e.onclick=()=>openDesignationEditor(item.id,back,draft());const m=form.querySelector("[name=manager_id]");if(m)m.closest("label").querySelector("small").textContent=item?.role_class==="employee"?"The manager who gets a share of this person’s sales.":"Leave it on the owner for a top manager.";};
  form.querySelectorAll("[name=designation_id]").forEach(x=>x.onchange=show);$("[data-new-role]",form).onclick=()=>openDesignationEditor(null,back,draft());show();
}
async function openUser(draft={}) {
  const asManager=state.user.role==="manager",v=k=>esc(draft[k]||"");
  if(!asManager){try{await loadRoles();}catch(error){toast(error.message,true);return;}}
  const managers=state.team.filter(t=>t.role==="manager"&&t.active).map(m=>`<option value="${m.id}" ${Number(draft.manager_id)===Number(m.id)?"selected":""}>${esc(m.name)}</option>`).join("");
  const roleFields=asManager?`<input type="hidden" name="role" value="employee"><label class="full-row">Job title / team label<input name="job_title" maxlength="80" value="${v("job_title")}" placeholder="e.g. Sales Executive, Counsellor"></label><div class="notice compact full-row">This employee will report directly to you.</div>`:`${roleCards(draft.designation_id)}<label class="full-row">Reports to<select name="manager_id"><option value="">Founder / owner</option>${managers}</select><small></small></label>`;
  openModal(asManager?"Add employee":"Add person",`<div class="form-grid"><label>Full name<input name="name" required maxlength="120" value="${v("name")}"></label><label>Work email<input name="email" type="email" required value="${v("email")}"></label>${roleFields}<label class="full-row">First password<input name="password" type="password" autocomplete="new-password" minlength="12" required value="${v("password")}"><small class="field-hint">At least 12 characters.</small></label></div>`,async form=>post("/api/team",{name:form.name.value,email:form.email.value,role:form.role?.value||"employee",designation_id:form.designation_id?.value||null,job_title:form.job_title?.value||"",manager_id:form.manager_id?.value||null,password:form.password.value}),asManager?"Add employee":"Add person","Added. They can sign in now.");
  if(!asManager)bindRoleCards(openUser);
}
function openDesignationEditor(id=null,back=null,draft={}){
  if(state.user.role!=="owner")return;
  const item=id?state.designations.find(row=>Number(row.id)===Number(id)):null;
  const fresh=role=>state.roleDefaults?.[role]||{permissions:[],data_permissions:[]};
  const selected=new Set(item?item.permissions:fresh("employee").permissions);
  const selectedData=new Set(item?item.data_permissions:fresh("employee").data_permissions);
  const compatible=role=>state.accessFeatures.filter(f=>!(role==="employee"&&f.key==="expenses")&&!(role==="employee"&&f.key==="team")&&!(role==="manager"&&f.key==="my-students"));
  const checks=role=>compatible(role).map(feature=>`<label class="permission-choice"><input type="checkbox" name="permissions" value="${esc(feature.key)}" ${selected.has(feature.key)?"checked":""}><span><strong>${esc(NAV_META[feature.key]?.[0]||feature.label)}</strong></span></label>`).join("");
  const dataChecks=()=>{const groups=[...new Set(state.dataAccessOptions.map(option=>option.group||"Other"))];return groups.map(group=>`<section class="data-permission-group"><h4>${esc(group)}</h4><div class="permission-choice-grid">${state.dataAccessOptions.filter(option=>(option.group||"Other")===group).map(option=>`<label class="permission-choice data-permission-choice"><input type="checkbox" name="data_permissions" value="${esc(option.key)}" ${selectedData.has(option.key)?"checked":""}><span><strong>${esc(option.label)}</strong></span></label>`).join("")}</div></section>`).join("")};
  const body=`<div class="form-grid"><label>Role name<input name="name" maxlength="80" value="${esc(item?.name||"")}" placeholder="e.g. Tele-sales Executive" ${item?.system?"readonly":""} required></label><label>Works as<select name="role_class" ${item?.system?"disabled":""}><option value="employee" ${item?.role_class!=="manager"?"selected":""}>Employee</option><option value="manager" ${item?.role_class==="manager"?"selected":""}>Manager, leads a team</option></select></label><div class="permission-editor full-row"><strong>Can open</strong><div class="permission-choice-grid" id="permission-choice-grid">${checks(item?.role_class||"employee")}</div></div><div class="permission-editor full-row"><strong>Can see</strong><div class="permission-choice-grid" id="data-permission-grid">${dataChecks()}</div></div><div class="notice compact full-row">Company income, profit, course totals, settings and payouts always stay with you. No role can open them.</div></div>`;
  openModal(item?`Edit role · ${item.name}`:"Add role",body,async form=>{const permissions=[...form.querySelectorAll('[name="permissions"]:checked')].map(input=>input.value),data_permissions=[...form.querySelectorAll('[name="data_permissions"]:checked')].map(input=>input.value);await post("/api/team/designations",{id:item?.id,name:form.name.value,role_class:form.role_class.value,permissions,data_permissions});const saved=await api("/api/team/designations");state.designations=saved.designations||[];state.dataAccessOptions=saved.data_options||[];if(back){const made=item||state.designations.find(d=>d.name===form.name.value.trim());setTimeout(()=>back({...draft,designation_id:made?.id}),0);return false;}await navigate("team");},item?"Save role":"Add role",item?"Role saved":"Role added");if(back)$$("#modal-form [data-close]").forEach(x=>x.onclick=()=>back(draft));
  const roleSelect=$("#modal-form [name=role_class]");roleSelect.onchange=()=>{const visibleChecks=[...$("#permission-choice-grid").querySelectorAll('[name="permissions"]:checked')].map(input=>input.value);selected.clear();visibleChecks.forEach(key=>selected.add(key));if(!item){const f=fresh(roleSelect.value);selected.clear();f.permissions.forEach(k=>selected.add(k));selectedData.clear();f.data_permissions.forEach(k=>selectedData.add(k));$("#data-permission-grid").innerHTML=dataChecks();}$("#permission-choice-grid").innerHTML=checks(roleSelect.value);};
}
function deleteDesignation(id){const item=state.designations.find(row=>Number(row.id)===Number(id));if(!item)return;openModal(`Delete role · ${item.name}`,`<div class="notice warning compact"><strong>Delete this role?</strong> Move its people to another role first.</div><label class="delete-confirm-check"><input name="confirmed" type="checkbox" required><span>Yes, delete it</span></label>`,async form=>{await post("/api/team/designations/delete",{id:item.id,confirmed:form.confirmed.checked});await navigate("team");},"Delete role","Role deleted");}
let openTeamMessage;
async function previewTeamWorkspace(userId){try{await post("/api/team/preview",{user_id:Number(userId)});location.reload();}catch(error){toast(error.message,true);}}
function openWorkspaceSwitcher(){
  const active=state.team.filter(person=>person.active&&["manager","employee"].includes(person.role));
  if(!active.length){toast("Add an active manager or employee first",true);return;}
  const managerOptions=active.filter(person=>person.role==="manager").map(person=>`<option value="${person.id}">${esc(person.name)} · ${esc(person.job_title||"Manager")}</option>`).join("");
  const employeeOptions=active.filter(person=>person.role==="employee").map(person=>`<option value="${person.id}">${esc(person.name)} · ${esc(person.job_title||"Employee")}${person.manager_name?` · ${esc(person.manager_name)}’s team`:""}</option>`).join("");
  const groups=`${managerOptions?`<optgroup label="Managers">${managerOptions}</optgroup>`:""}${employeeOptions?`<optgroup label="Employees & executives">${employeeOptions}</optgroup>`:""}`;
  openModal("Open a team workspace",`<div class="workspace-switcher-intro"><span class="workspace-switcher-icon">↗</span><div><strong>Go straight to any active team member</strong><small>Managers, sales employees and custom job titles all have their own workspace view.</small></div></div><label class="settings-field">Choose a person<select name="user_id" required>${groups}</select></label><p class="field-hint">This opens a preview using that person’s access. Use the banner at the top to return to your owner workspace.</p>`,async form=>{await post("/api/team/preview",{user_id:Number(form.user_id.value)});location.reload();return false;},"Open workspace");
}

async function openTeamEdit(userId,draft={}){
  const person=state.team.find(p=>Number(p.id)===Number(userId));if(!person)return;
  const asManager=state.user.role==="manager",now={name:person.name,email:person.email,designation_id:person.designation_id,manager_id:person.manager_id,...draft};
  if(!asManager){try{await loadRoles();}catch(error){toast(error.message,true);return;}}
  if(!now.designation_id)now.designation_id=state.designations.find(d=>d.system&&d.role_class===person.role)?.id;
  const managers=state.team.filter(p=>p.role==="manager"&&p.active&&Number(p.id)!==Number(userId)).map(m=>`<option value="${m.id}" ${Number(now.manager_id)===Number(m.id)?"selected":""}>${esc(m.name)}</option>`).join("");
  const fields=asManager?`<div class="notice compact full-row">Role and reporting line are managed by the owner.</div>`:`${roleCards(now.designation_id)}<label class="full-row">Reports to<select name="manager_id"><option value="">Founder / owner</option>${managers}</select><small></small></label>`;
  openModal(`Edit · ${person.name}`,`<div class="form-grid"><label>Full name<input name="name" maxlength="120" value="${esc(now.name)}" required></label><label>Work email<input name="email" type="email" maxlength="254" value="${esc(now.email)}" required></label>${fields}</div><p class="field-hint">A new role changes what they can open from now on. Past sales and incentives stay.</p>`,async form=>post("/api/team/profile",{user_id:person.id,name:form.name.value,email:form.email.value,role:person.role,designation_id:form.designation_id?.value||null,manager_id:form.manager_id?.value||null}),"Save changes");
  if(!asManager)bindRoleCards(d=>openTeamEdit(userId,d));
}
function openTeamPasswordReset(userId){
  const person=state.team.find(p=>Number(p.id)===Number(userId));if(!person)return;
  openModal(`Reset login · ${person.name}`,`<div class="notice compact">The current password is encrypted and cannot be viewed. Set a new temporary password instead.</div><div class="form-grid"><label>New temporary password<input name="password" type="password" autocomplete="new-password" minlength="12" required></label><label>Confirm password<input name="confirm_password" type="password" autocomplete="new-password" minlength="12" required></label></div><p class="field-hint">Use at least 12 characters. This signs the person out everywhere; share the new password securely and ask them to change it after signing in.</p>`,async form=>{if(form.password.value!==form.confirm_password.value)throw new Error("The passwords do not match");await post("/api/team/reset-password",{user_id:person.id,password:form.password.value});},"Set new password");
}
function openReportingLine(userId) {
  const person=state.team.find(p=>p.id===userId);if(!person)return;
  const managers=state.team.filter(p=>p.role==="manager"&&p.active&&p.id!==userId).map(m=>`<option value="${m.id}" ${person.manager_id===m.id?"selected":""}>${esc(m.name)}</option>`).join("");
  openModal(`Reporting line · ${person.name}`,`<div class="form-grid"><label class="full-row">Reports to<select name="manager_id"><option value="">Founder / owner</option>${managers}</select></label></div><p class="field-hint">This changes the manager chain for future sales. Past incentive records are preserved.</p>`,async form=>post("/api/team/update",{user_id:userId,manager_id:form.manager_id.value||null}),"Save reporting line");
}
function openTarget(userId) {
  const person=state.team.find(p=>p.id===userId); const todayDate=today(); const month=todayDate.slice(0,7);
  openModal(`Set target · ${person?.name||"Employee"}`,`<div class="form-grid"><label>Target period<select name="period_type"><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label><label class="target-week">Pick a date in the week<input type="date" name="weekly_period" value="${todayDate}" required></label><label class="target-month hidden">Month<input type="month" name="monthly_period" value="${month}" required disabled></label><label>Conversion goal<input name="conversion_target" type="number" min="0" step="1" value="0" required></label></div><p class="field-hint target-rollover-note">Monthly goals are split across the weeks in that month. Any missed conversions carry into the next week automatically. A weekly goal replaces that week’s automatic amount; its shortfall also carries forward.</p>`,async form=>{const kind=form.period_type.value;await post("/api/targets",{user_id:userId,period_type:kind,period:kind==="weekly"?form.weekly_period.value:form.monthly_period.value,conversion_target:Number(form.conversion_target.value)});});
  $("[name=period_type]").onchange=e=>{const weekly=e.target.value==="weekly";$(".target-week").classList.toggle("hidden",!weekly);$(".target-month").classList.toggle("hidden",weekly);$("[name=weekly_period]").disabled=!weekly;$("[name=monthly_period]").disabled=weekly;};
}
async function openPayout(userId) {
  if(state.user.role!=="owner"){toast("Only the business owner can record an incentive payout",true);return;}
  try{state.incentiveEvents=await api("/api/commissions");}catch(e){toast(e.message,true);return;}
  const person=state.team.find(p=>p.id===userId);
  const balance=(state.incentiveEvents||[]).filter(e=>e.employee_id===userId).reduce((t,e)=>t+Number(e.balance||0),0);
  openModal(`Pay incentive · ${person?.name||"Team member"}`,`<div class="notice compact">Unpaid balance: <strong>${money(balance)}</strong></div><div class="form-grid"><label>Paid on<input name="paid_on" type="date" value="${today()}" max="${today()}" required></label><label>Amount to pay<input name="amount" type="number" min="0.01" max="${Math.max(balance,0)}" step="0.01" value="${Math.max(balance,0).toFixed(2)}" required></label><label>Payment method<select name="method"><option>Bank transfer</option><option>UPI</option><option>Cash</option><option>Cheque</option><option>Other</option></select></label><label>Reference<input name="reference" maxlength="120" placeholder="Transaction ID / voucher"></label><label class="full-row">Notes<textarea name="notes" rows="2" maxlength="500"></textarea></label></div><p class="field-hint">A partial payout is allowed; the remaining amount stays in the follow-up list.</p>`,async form=>post("/api/commissions/payout",{user_id:userId,paid_on:form.paid_on.value,amount:Number(form.amount.value),method:form.method.value,reference:form.reference.value,notes:form.notes.value}));
}
function openCommissionDueDate(eventId){
  if(state.user.role!=="owner"){toast("Only the business owner can change an incentive payout date",true);return;}
  const item=(state.incentiveEvents||[]).find(e=>e.id===eventId);if(!item)return;
  openModal(`Change payout date · ${item.employee}`,`<div class="form-grid"><label class="full-row">New payout due date<input type="date" name="due_date" value="${esc(item.due_date||today())}" required></label></div><p class="field-hint">Only the unpaid balance’s payout deadline changes. Earned amount, original sale and recorded payments stay intact.</p>`,async form=>post("/api/commissions/due-date",{event_id:eventId,due_date:form.due_date.value}),"Save date");
}
function openInvoice() {
  const employee=state.user.role==="employee";
  const issued=new Set((state.invoices||[]).filter(i=>i.invoice_kind!=="installment").map(i=>Number(i.order_id)));
  const orders=state.orders.filter(o=>(!employee||o.can_manage)&&o.status!=="void"&&!issued.has(Number(o.id))&&Array.isArray(o.products)&&o.products.length);
  if(!orders.length){toast("Record a course or product sale first, or check whether every order already has an invoice",true);return;}
  const description=o=>o.products.map(p=>`${p.name}${p.type&&p.type!=="course"?` · ${titleCase(p.type)}`:""}${p.batch?` · ${p.batch}`:""}`).join(" · ");
  const options=orders.map(o=>`<option value="${o.id}">${esc(o.order_no)} · ${esc(o.customer)} · ${esc(description(o))}${employee?"":` · ${money(o.total)}`}</option>`).join("");
  const preview=o=>o?`<div class="invoice-draft-card"><div><span class="label">BILL TO</span><strong>${esc(o.customer)}</strong><small>${esc(o.order_no)} · ${day(o.date)}</small></div><div class="invoice-draft-items">${o.products.map(p=>`<span>${financeIcon("product")}<b>${esc(p.name)}</b><small>${esc(titleCase(p.type||"product"))}${p.batch?` · ${esc(p.batch)}`:""}</small></span>`).join("")}</div>${employee?`<small>Invoice amounts are taken from the issued invoice record.</small>`:`<div class="invoice-draft-totals"><span>Order total <b>${money(o.total)}</b></span><span>Received <b>${money(o.received)}</b></span><span>Balance due <b>${money(o.pending)}</b></span></div>`}</div>`:`<p class="muted">Choose an order to preview its invoice items.</p>`;
  openModal("Create invoice",`<div class="invoice-create-intro"><span class="invoice-create-icon">▤</span><div><strong>Choose an order to prepare its invoice</strong><small>Sales appear here first. Select one course or product order, review the preview, then save it to the invoice register. Saving does not send an email.</small></div></div><label class="settings-field">Choose course or product order<select name="order_id" data-invoice-order required><option value="">Select an order</option>${options}</select></label><div id="invoice-draft-preview">${preview(null)}</div><div class="notice warning compact"><strong>Before saving:</strong> Check the preview and business details. You can open the saved invoice, preview it, and send it from the invoice register.</div>`,async form=>post("/api/invoices",{order_id:Number(form.order_id.value)}),"Save invoice","Invoice saved in the register");
  const selector=$("[data-invoice-order]");
  const updatePreview=()=>{const order=orders.find(o=>Number(o.id)===Number(selector.value));$("#invoice-draft-preview").innerHTML=preview(order);};
  selector.onchange=updatePreview;
}

document.addEventListener("click",e=>{const trigger=e.target.closest("[data-student-profile]");if(!trigger)return;e.preventDefault();e.stopImmediatePropagation();openStudentProfile(Number(trigger.dataset.studentProfile));},true);
document.addEventListener("keydown",e=>{if(e.key!=="Enter"&&e.key!==" ")return;const trigger=e.target.closest?.("[data-student-profile]");if(!trigger)return;e.preventDefault();e.stopImmediatePropagation();openStudentProfile(Number(trigger.dataset.studentProfile));},true);
document.addEventListener("click", e => {
  if(e.target.closest("#avatar")){openProfilePhoto();return;}
  if(e.target.closest("#notification-bell")){navigate("messages");return;}
  if(e.target.closest('[data-action="open-ai-assistant"]')){openAIAssistant();return;}
  const nav=e.target.closest("[data-page]"); if(nav){navigate(nav.dataset.page);return;}
  const action=e.target.closest("[data-action]")?.dataset.action; if(!action)return;
  if(action==="clear-employee-batch"){state.employeeBatchFilter="";state.employeeCourseFilter="";navigate("my-students");return;}
  if(action==="workspace-switcher"){openWorkspaceSwitcher();return;}
  if(action.startsWith("print-invoice:")){printInvoice(Number(action.split(":")[1]));return;}
  if(action.startsWith("email-invoice:")){openInvoiceSendPreview(Number(action.split(":")[1]));return;}
  if(action==="customize-invoice"){openInvoiceTemplateEditor();return;}
  if(action.startsWith("delete-invoice:")){deleteInvoice(Number(action.split(":")[1]));return;}
  if(action.startsWith("delete-expense:")){confirmDeleteExpense(Number(action.split(":")[1]));return;}
  if(action.startsWith("commission-date:")){openCommissionDueDate(Number(action.split(":")[1]));return;}
  if(action.startsWith("mark-course-conversion:")){openTargetConversion(Number(action.split(":")[1]));return;}
  if(action.startsWith("reporting:")){openReportingLine(Number(action.split(":")[1]));return;}
  if(action.startsWith("edit-user:")){openTeamEdit(Number(action.split(":")[1]));return;}
  if(action.startsWith("edit-photo:")){openProfilePhoto(Number(action.split(":")[1]));return;}
  if(action.startsWith("edit-designation:")){openDesignationEditor(Number(action.split(":")[1]));return;}
  if(action.startsWith("delete-designation:")){deleteDesignation(Number(action.split(":")[1]));return;}
  if(action==="new-designation"){openDesignationEditor();return;}
  if(action.startsWith("reset-user-password:")){openTeamPasswordReset(Number(action.split(":")[1]));return;}
  if(action.startsWith("preview-workspace:")){previewTeamWorkspace(Number(action.split(":")[1]));return;}
  if(action.startsWith("send-team-message:")){openTeamMessage(Number(action.split(":")[1]));return;}
  if(action==="new-team-message"){openTeamMessage();return;}
  if(action.startsWith("complete-team-message:")){const id=Number(action.split(":")[1]);post("/api/team/messages/complete",{id}).then(()=>navigate(state.page)).catch(err=>toast(err.message,true));return;}
  if(action.startsWith("user-status:")){const [userId,mode]=action.split(":").slice(1),person=(state.data.team||[]).find(x=>Number(x.id)===Number(userId));if(mode==="on"){post("/api/team/status",{user_id:Number(userId),active:true}).then(async()=>{await loadCommon();await navigate(state.page);toast("Team access restored");}).catch(err=>toast(err.message,true));return;}openModal(`Remove ${person?.name||"team member"} from team`,`<div class="notice warning compact"><strong>Sign-in access will be turned off.</strong> Past sales, incentive records and payment history will stay in the workspace. To remove a manager, first reassign their direct reports.</div><p class="field-hint">You can restore access later from the inactive team list.</p>`,async()=>post("/api/team/status",{user_id:Number(userId),active:false}),"Remove access","Team member removed; access disabled");return;}
  if(action.startsWith("edit-profile-installment:")){openProfileScheduleEditor(Number(action.split(":")[1]));return;}
  if(action.startsWith("edit-installment:")){openInstallmentDate(Number(action.split(":")[1]));return;}
  if(action.startsWith("manage-order-batches:")){openOrderBatches(Number(action.split(":")[1]));return;}
  if(action.startsWith("batch-students:")){openBatchStudents(Number(action.split(":")[1]));return;}
  if(action.startsWith("remove-batch:")){const id=Number(action.split(":")[1]),batch=state.batches.find(item=>Number(item.id)===id);if(!batch)return;openModal(`Remove batch · ${batch.name}`,`<div class="notice warning compact"><strong>Are you sure you want to remove this batch?</strong> If students are enrolled, it will be archived and closed to new sales. If empty, it will be deleted. Student and payment history stays safe.</div><label class="delete-confirm-check"><input name="confirmed" type="checkbox" required><span>Yes, remove this batch</span></label><p class="field-hint">Archived batches can be restored from the Archived filter.</p>`,async form=>post("/api/batches/remove",{id,confirmed:form.confirmed.checked}),"Remove batch","Batch removed; linked student and payment history is preserved");return;}
  if(action==="retry-incentives"){renderIncentives();return;}
  if(action==="new-sale")openSale(); else if(action==="new-payment")openPayment(); else if(action==="new-product")openProduct(); else if(action==="new-batch")openBatch(); else if(action.startsWith("edit-product:"))openProduct(Number(action.split(":")[1])); else if(action.startsWith("edit-batch:"))openBatch(Number(action.split(":")[1])); else if(action==="new-expense")openExpense(); else if(action==="new-user")openUser(); else if(action==="new-invoice")openInvoice(); else if(action.startsWith("monthly-target:"))openMonthlyTarget(Number(action.split(":")[1])); else if(action.startsWith("delete-monthly-target:"))confirmDeleteMonthlyTarget(Number(action.split(":")[1])); else if(action.startsWith("target:"))openTarget(Number(action.split(":")[1])); else if(action.startsWith("payout:"))openPayout(Number(action.split(":")[1]));
});
$("#signout").onclick=async()=>{try{await post("/api/auth/logout",{});}catch{}forgetDevice();state.user=null;state.csrf=null;location.reload();};
/* boot() runs at the end of dex.js, once every script is ready. */
