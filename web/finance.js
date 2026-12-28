/* OFFTune Business Desk · Finance: every student, by batch, by course and EMI by EMI.
   One "seat" is one student in one course. All the views below are made from the same seats, so their totals always agree. */
"use strict";
const NO_BATCH="No batch yet",PAY_STATES={paid:["Paid","var(--good)"],next:["Coming","var(--next)"],late:["Late","var(--bad)"]};
Object.assign(ui,{finView:"all",finOpen:{},pick:"",finBatch:"",finCourse:""});
const feeSeen=()=>isOwner(),instState=i=>!isOpen(i)?"paid":late(i)?"late":"next";
const instOrder=l=>/^book/i.test(l)?0:/^admission/i.test(l)?1:/^emi/i.test(l)?1+num(l):99,instName=l=>/^book/i.test(l)?"Booking":/^balance/i.test(l)?"Full payment":l;

function finSeats(orders,ins){
  const by=new Map();ins.forEach(i=>{const l=by.get(i.order_no);l?l.push(i):by.set(i.order_no,[i]);});
  return orders.flatMap(o=>{
    const P=(o.products||[]).length?o.products:[{name:"Other"}],I=(by.get(o.order_no)||[]).sort((a,b)=>a.number-b.number),L=I.filter(late),pend=P.reduce((n,p)=>n+num(p.pending),0);
    return P.map(p=>{const share=num(o.total)?num(p.order_value)/num(o.total):pend?num(p.pending)/pend:1/P.length;
      return {o,I,share,courses:[p.name],batches:[p.batch||NO_BATCH],fee:num(p.order_value),got:num(p.received),left:num(p.pending),late:total(L,"balance")*share,isLate:L.length>0,paid:!!o.settled};});
  });
}
/* A student who bought two courses together is one line in the full list. */
function finMerge(list){const m=new Map();list.forEach(s=>{const x=m.get(s.o.id);if(!x)return m.set(s.o.id,{...s,courses:[...s.courses],batches:[...s.batches]});x.courses.push(...s.courses);x.batches.push(...s.batches);x.share+=s.share;for(const k of ["fee","got","left","late"])x[k]+=s[k];});return [...m.values()];}
const finSum=list=>{const who=f=>new Set(list.filter(f).map(s=>s.o.customer_id)).size,t=k=>Math.round(list.reduce((n,s)=>n+s[k],0)*100)/100;return {n:who(()=>true),fee:t("fee"),got:t("got"),left:t("left"),late:t("late"),lateN:who(s=>s.isLate),owesN:who(s=>!s.paid),paidN:who(s=>s.paid)};};
const byDue=(a,b)=>b.left-a.left||b.late-a.late||a.o.customer.localeCompare(b.o.customer);   // who owes the most comes first
const inScope=s=>(!ui.finCourse||s.courses.includes(ui.finCourse))&&(!ui.finBatch||s.batches.includes(ui.finBatch));
const FIN_F={all:()=>true,owes:s=>!s.paid,late:s=>s.isLate,paid:s=>s.paid};

/* Received, still to come and late, in one bar. */
const cashBar=t=>{const next=Math.max(0,t.left-t.late),sum=t.got+next+t.late;return `<span class="cash" role="img" aria-label="${feeSeen()?`Received ${esc(inr(t.got))}, `:""}${owed()?`coming ${esc(inr(next))}, late ${esc(inr(t.late))}`:""}">${sum?[[t.got,"good"],[next,"next"],[t.late,"bad"]].map(([v,c])=>v>0?`<i style="flex:${v/sum};background:var(--${c})"></i>`:"").join(""):""}</span>`;};
const pips=s=>s.I.length?`<span class="pips">${s.I.map(i=>`<i class="${instState(i)}" title="${esc(`${instName(i.label)}: ${PAY_STATES[instState(i)][0]}, ${dShort(i.due_date)}${i.amount===undefined?"":`, ${inr(i.amount)}`}`)}"></i>`).join("")}</span><small>${s.I.filter(i=>!isOpen(i)).length} of ${s.I.length} paid</small>`:"<small>No plan</small>";

function finTable(list,{where=true,batchOnly=false}={}){
  const fee=list.some(s=>s.o.total!==undefined);
  return `<div class="tw fin-t"><table><thead><tr><th>Student</th>${where?`<th>${batchOnly?"Batch":"Course and batch"}</th>`:""}${fee?'<th class="r">Fees</th><th class="r">Received</th>':""}<th class="r">Left</th><th>Payments</th><th>Next payment</th><th></th></tr></thead><tbody>${list.map(s=>{const o=s.o,n=s.I.filter(isOpen).sort((a,b)=>a.due_date.localeCompare(b.due_date))[0],can=o.can_manage!==false;
    return `<tr data-row><td>${student(o.customer_id,o.customer)}<small>${dShort(o.date)}${o.employee&&o.employee!=="Unassigned"?` · ${esc(o.employee)}`:""}</small></td>${where?batchOnly?`<td data-l="Batch">${esc([...new Set(s.batches)].join(", "))}${s.courses.length>1?`<small>also ${esc(s.courses.slice(1).join(", "))}</small>`:""}</td>`:`<td>${esc([...new Set(s.courses)].join(", "))}<small>${esc([...new Set(s.batches)].join(", "))}</small></td>`:""}${fee?`<td class="r" data-l="Fees">${inr(s.fee)}</td><td class="r" data-l="Received"><span class="good">${inr(s.got)}</span></td>`:""}<td class="r" data-l="Left"><b class="${s.paid?"good":""}">${s.paid?"Paid in full":o.pending===undefined?"Owes":inr(s.left)}</b></td><td data-l="Payments">${pips(s)}</td><td data-l="Next payment">${n?`${money2(n.balance)}<small class="${late(n)?"bad":""}">${esc(instName(n.label))} · ${relDue(n.due_date)}</small>`:"—"}</td><td class="r nw">${!s.paid&&can?ub("Mark paid",`payFor:${o.order_no}`,"s")+iconBtn("sliders","Change EMI plan",`data-u="plan:${esc(o.order_no)}"`):""}${can&&!isEmployee()?iconBtn("cal","Change batch",`data-action="manage-order-batches:${o.id}"`):""}</td></tr>`;}).join("")}</tbody></table></div>`;
}
/* One batch or one course, with its own totals. Opens to show the students inside. */
function finGroup(kind,name,sub,list,body,color=""){
  const t=finSum(list),id=kind+":"+name,f=(label,value,cls="")=>`<span class="fg-n"><small>${label}</small><b class="${cls}">${value}</b></span>`;
  return `<details class="fg" data-fg="${esc(id)}" ${ui.finOpen[id]?"open":""}><summary><span class="fg-h">${color?`<i style="background:${color}"></i>`:""}<span><strong>${esc(name)}</strong><small>${esc(sub)}</small></span></span>${f("Students",t.n)}${feeSeen()?f("Fees",inr(t.fee))+f("Received",inr(t.got),t.got?"good":""):f("Paid in full",t.paidN)}${f("Left",owed()?inr(t.left):plural(t.owesN,"student"))}${f("Late",owed()?inr(t.late):plural(t.lateN,"student"),t.lateN?"bad":"")}${ic("right")}${cashBar(t)}<span class="fg-c">${[[t.owesN-t.lateN,"paying on time"],[t.lateN,"late"],[t.paidN,"paid in full"]].filter(x=>x[0]>0).map(([n,l])=>`<em>${n} ${l}</em>`).join("")||"<em>No students yet</em>"}</span></summary><div class="fg-b">${body}</div></details>`;
}
const finEmpty=(preset="")=>none("No students here yet","Record a sale and choose this course and batch. The student will show here.",act("Record sale","new-sale","p s","plus"));
function finGroups(kind,seats,batches,products){
  const names=new Map(),put=(k,s)=>{const l=names.get(k)||[];if(s)l.push(s);names.set(k,l);},f=FIN_F[ui.finFilter]||FIN_F.all;
  if(kind==="batch"){
    (batches||[]).filter(b=>(b.status!=="archived"||seats.some(s=>s.batches[0]===b.name))&&(!ui.finBatch||b.name===ui.finBatch)&&(!ui.finCourse||b.product===ui.finCourse||seats.some(s=>s.batches[0]===b.name))).forEach(b=>put(b.name));
    seats.forEach(s=>put(s.batches[0],s));
  }else{(products||[]).filter(p=>p.product_type==="course"&&p.active&&(!ui.finCourse||p.name===ui.finCourse)).forEach(p=>put(p.name));seats.forEach(s=>put(s.courses[0],s));}
  const all=[...names].filter(([,l])=>ui.finFilter==="all"||l.some(f)).sort((a,b)=>(a[0]===NO_BATCH)-(b[0]===NO_BATCH)||finSum(b[1]).late-finSum(a[1]).late||b[1].length-a[1].length||a[0].localeCompare(b[0]));
  if(!all.length)return none(kind==="batch"?"No batch in this view":"No course in this view","Choose another filter, or add one first.",allowed("batches")&&kind==="batch"?ub("Open Batches","go:batches","s"):"");
  if(!Object.keys(ui.finOpen).length&&all.length<3)all.forEach(([n])=>ui.finOpen[kind+":"+n]=true);
  return `<div class="fgs">${all.map(([name,l])=>{const shown=l.filter(f).sort(byDue);
    if(kind==="batch"){const b=(batches||[]).find(x=>x.name===name);return finGroup("batch",name,b?[b.product,b.start_date?`starts ${dShort(b.start_date)}`:""].filter(Boolean).join(" · ").replace("starts",b.start_date<today()?"started":"starts"):"Give these students a batch",shown,shown.length?finTable(shown,{where:false}):finEmpty());}
    const p=(products||[]).find(x=>x.name===name),inner=new Map();shown.forEach(s=>{const k=s.batches[0];inner.set(k,[...(inner.get(k)||[]),s]);});
    return finGroup("course",name,p&&num(p.price)?inr(p.price)+" each":"",shown,shown.length?[...inner].sort((a,b)=>(a[0]===NO_BATCH)-(b[0]===NO_BATCH)).map(([b,r])=>`<h4 class="fg-s">${esc(b)}<small>${plural(finSum(r).n,"student")}${owed()?` · ${inr(finSum(r).left)} left`:""}</small></h4>${finTable(r,{where:false})}`).join(""):finEmpty(),p?CC(courseSlot(p.id)):"");
  }).join("")}</div>`;
}

/* ---------- EMI by EMI ---------- */
function finInst(seats){const m=new Map();seats.forEach(s=>s.I.forEach(i=>{const x=m.get(i.id);x?x.share+=s.share:m.set(i.id,{i,s,share:s.share,name:instName(i.label),st:instState(i)});}));return [...m.values()];}
const finAmt=(rows,f)=>Math.round(rows.reduce((n,x)=>n+num(x.i[f])*x.share,0)*100)/100;
function finMatrix(X,small=false){
  const names=[...new Set(X.map(x=>x.name))].sort((a,b)=>instOrder(a)-instOrder(b)),F=feeSeen(),O=owed();
  const cell=(rows,st,name)=>{if(!rows.length)return '<td class="r dim">–</td>';const n=plural(rows.length,"student"),v=st==="paid"?(F?inr(finAmt(rows,"paid")):""):O?inr(finAmt(rows,"balance")):"";return `<td class="r"><button type="button" class="mx ${st} ${ui.pick===name+"|"+st?"on":""}" data-u="finPick:${esc(name)}|${st}">${v?`<b>${v}</b><small>${n}</small>`:`<b>${n}</b>`}</button></td>`;};
  const row=(name,R,cls="")=>`<tr class="${cls}"><th>${esc(name)}<small>${plural(R.length,"student")}</small></th>${["paid","next","late"].map(st=>cell(R.filter(x=>x.st===st),st,name)).join("")}</tr>`;
  if(!X.length)return none("No payment plan yet","Booking, admission fee and EMIs will show here after the first sale.");
  return `<div class="tw flat mxt"><table><thead><tr><th>Payment</th>${Object.values(PAY_STATES).map(([l,c])=>`<th class="r"><i class="k" style="background:${c}"></i>${l}</th>`).join("")}</tr></thead><tbody>${names.map(n=>row(n,X.filter(x=>x.name===n))).join("")}</tbody></table></div>`;
}
function finMonths(X){
  const keys=[...new Set(X.map(x=>x.i.due_date.slice(0,7)))].sort(),m=thisMonth(),at=Math.max(0,keys.findIndex(k=>k>=m)),from=Math.max(0,Math.min(at-2,keys.length-7)),show=keys.slice(from,from+7),F=feeSeen();
  if(!show.length)return none("Nothing planned yet","Every month with an EMI will show here.");
  return `<div class="mon">${show.map(k=>{const R=X.filter(x=>x.i.due_date.startsWith(k)),P=R.filter(x=>x.st==="paid"),L=R.filter(x=>x.st==="late"),t={got:F?finAmt(R,"paid"):P.length,left:F||owed()?finAmt(R,"balance"):R.length-P.length,late:owed()?finAmt(L,"balance"):L.length};
    return `<button type="button" class="${k===m?"now":""} ${ui.pick==="m|"+k?"on":""}" data-u="finPick:m|${k}"><span><strong>${esc(monthName(k))}</strong><small>${R.length-P.length?`${plural(R.length-P.length,"payment")} left of ${R.length}`:`All ${R.length} paid`}</small></span>${cashBar(t)}<b class="${L.length?"bad":R.length===P.length?"good":""}">${R.length===P.length?"Done":owed()?inr(t.left):R.length-P.length}</b></button>`;}).join("")}</div>`;
}
/* The register: one line for each student, one box for each payment. */
function finSheet(seats,X){
  const cols=[...new Set(X.map(x=>x.name))].sort((a,b)=>instOrder(a)-instOrder(b)),F=FIN_F[ui.finFilter]||FIN_F.all,rows=finMerge(seats).filter(F).sort((a,b)=>b.left-a.left||b.isLate-a.isLate||a.o.customer.localeCompare(b.o.customer));
  if(!rows.length)return seats.length?none("No students in this view","Choose another filter."):none("The register is empty","After the first sale, each student gets one line here with booking, admission fee and every EMI.",act("Record sale","new-sale","p","plus"));
  const box=(i,can)=>{if(!i)return '<td class="c dim">·</td>';const st=instState(i),v=st==="paid"?i.amount:i.balance,part=st!=="paid"&&num(i.paid)>0,inside=`<b>${v===undefined?PAY_STATES[st][0]:inr(v)}</b><small>${st==="paid"?`${ic("check")}Paid`:`${dShort(i.due_date)}${part?", part paid":""}`}</small>`;return `<td class="c">${st==="paid"||!can?`<span class="ebx ${st}">${inside}</span>`:`<button type="button" class="ebx ${st}" data-u="payInst:${i.id}" title="Mark ${esc(instName(i.label))} paid">${inside}</button>`}</td>`;};
  return `<div class="tw sheet"><table><thead><tr><th>Student</th>${cols.map(c=>`<th class="c">${esc(c)}</th>`).join("")}<th class="r">Left</th></tr></thead><tbody>${rows.map(s=>`<tr data-row><th>${student(s.o.customer_id,s.o.customer)}<small>${esc([...new Set(s.batches)].join(", "))}</small></th>${cols.map(c=>box(s.I.find(i=>instName(i.label)===c),s.o.can_manage!==false)).join("")}<td class="r"><b class="${s.paid?"good":""}">${s.paid?"Paid":s.o.pending===undefined?"Owes":inr(s.o.pending)}</b></td></tr>`).join("")}</tbody></table></div>`;
}
function finPicked(X){
  if(!ui.pick)return "";const [a,b]=ui.pick.split("|"),R=X.filter(x=>a==="m"?x.i.due_date.startsWith(b):x.name===a&&x.st===b).sort((p,q)=>(p.st==="paid")-(q.st==="paid")||p.i.due_date.localeCompare(q.i.due_date));
  const title=a==="m"?monthName(b):`${a}: ${PAY_STATES[b]?.[0].toLowerCase()}`;
  return card2(title,R.length?`<ul class="list">${R.map(({i,st})=>st==="paid"?`<li class="li"><span class="li-main">${student(i.customer_id,i.customer)}<small>${esc(instName(i.label))} · ${esc(i.batch==="Not assigned"?NO_BATCH:i.batch)}</small></span><span class="li-side"><b class="good">${i.paid===undefined?"Paid":inr(i.paid)}</b><small>Due ${dShort(i.due_date)}</small></span></li>`:dueRow(i,true)).join("")}</ul>`:none("Nobody here now"),`${tag(plural(new Set(R.map(x=>x.i.customer_id)).size,"student"))}${iconBtn("x","Close this list",'data-u="finPick:"')}`,"picked");
}

/* ---------- Overview ---------- */
function finBrief(kind,seats,batches,products){
  const m=new Map();if(kind==="batch")(batches||[]).filter(b=>b.status!=="archived"&&(!ui.finCourse||b.product===ui.finCourse)&&(!ui.finBatch||b.name===ui.finBatch)).forEach(b=>m.set(b.name,[]));else (products||[]).filter(p=>p.product_type==="course"&&p.active&&(!ui.finCourse||p.name===ui.finCourse)).forEach(p=>m.set(p.name,[]));
  seats.forEach(s=>{const k=kind==="batch"?s.batches[0]:s.courses[0];m.has(k)?m.get(k).push(s):m.set(k,[s]);});
  const rows=[...m].map(([n,l])=>[n,finSum(l)]).sort((a,b)=>(a[0]===NO_BATCH)-(b[0]===NO_BATCH)||b[1].n-a[1].n).slice(0,8);
  if(!rows.length)return none(kind==="batch"?"No batch yet":"No course yet",kind==="batch"?"Add one in Batches.":"Add one in Products.");
  return `<ul class="brief">${rows.map(([n,t])=>`<li><button type="button" data-u="finOpenGroup:${kind}|${esc(n)}"><span><strong>${esc(n)}</strong><small>${plural(t.n,"student")}${t.lateN?` · <em class="bad">${t.lateN} late</em>`:""}</small></span><span class="brief-n">${feeSeen()?`<b class="${t.got?"good":""}">${inr(t.got)}</b><small>received</small>`:`<b>${t.paidN}</b><small>paid in full</small>`}</span><span class="brief-n"><b>${owed()?inr(t.left):t.owesN}</b><small>${owed()?"left":"owe"}</small></span>${cashBar(t)}</button></li>`).join("")}</ul>`;
}
function finOverview(seats,X,orders,pays,batches,products){
  const money=feeSeen(),F=money?inr:n=>String(n),months=lastMonths(6),recv=months.map(k=>pays.filter(p=>p.date.startsWith(k)).reduce((n,p)=>n+(p.type==="refund"?-1:1)*(money?num(p.amount):1),0)),sold=months.map(k=>orders.filter(o=>o.date.startsWith(k)).reduce((n,o)=>n+(money?num(o.total):1),0));
  const how={};pays.filter(p=>p.type!=="refund").forEach(p=>{const k=p.method||"Other";how[k]=(how[k]||0)+(money?num(p.amount):1);});const HW=["UPI","Cash","Bank Transfer","Card","Cheque"],K=["Booking","Admission fee","EMI","Full payment"];
  return `<div class="two">${card2("Batch wise",finBrief("batch",seats,batches,products),ub("See students","finSee:batch","g s"))}${card2("Course wise",finBrief("course",seats,batches,products),ub("See students","finSee:course","g s"))}
  ${card2("EMI by EMI",finMatrix(X),ub("Open EMI register","fin:sheet","g s"))}${card2("Month by month",finMonths(X))}${ui.pick?`<div class="wide">${finPicked(X)}</div>`:""}
  ${orders.length?`${card2(money?"Sales and money received":"Sales and payments",pairs(months.map((k,i)=>({label:monthName(k),short:shortMonth(k),a:sold[i],b:recv[i]})),money?["Sales value","Received"]:["Sales","Payments"],F),"","wide")}
  ${card2(money?"What the money was for":"Payments by type",donut(money?moneyByKind(pays):K.map(k=>({label:k,value:pays.filter(p=>(p.allocations||[]).some(a=>payKind(a.label)===k)).length,color:CC(KIND_SLOT[k]),act:"finKind:"+k})),{mid:money?"received":"payments",fmt:F,empty:"No payment received yet"}))}
  ${card2("How it was paid",donut(Object.entries(how).map(([k,v])=>({label:k,value:v,color:HW.includes(k)?CC(HW.indexOf(k)):"var(--c-rest)"})),{mid:money?"received":"payments",fmt:F,empty:"No payment received yet"}))}`:""}</div>`;
}
function finPayments(pays){
  const kindOf=p=>(p.allocations||[]).map(a=>payKind(a.label)),shown=ui.payKind?pays.filter(p=>kindOf(p).includes(ui.payKind)):pays;
  return `<div class="bar sub">${seg("payKind",[["","All",pays.length],...["Booking","Admission fee","EMI","Full payment"].map(k=>[k,k,pays.filter(p=>kindOf(p).includes(k)).length])],ui.payKind||"")}${finder("[data-row]","Find a payment")}</div>${shown.length?`<div class="tw pay-t"><table><thead><tr><th>Date</th><th>Student</th><th>For</th><th>Method</th><th class="r">Amount</th>${isEmployee()?"":"<th></th>"}</tr></thead><tbody>${shown.map(p=>`<tr data-row><td>${dShort(p.date)}</td><td>${student(p.customer_id,p.customer)}<small>${esc(p.order_no)}</small></td><td>${esc((p.allocations||[]).map(a=>instName(a.label)).join(", ")||"—")}</td><td>${esc(p.method||"—")}${p.reference?`<small>${esc(p.reference)}</small>`:""}</td><td class="r"><b class="${p.type==="refund"?"bad":""}">${p.amount===undefined?"Received":`${p.type==="refund"?"− ":""}${inr(p.amount)}`}</b>${p.type==="refund"?"<small>Refund</small>":""}</td>${isEmployee()?"":`<td class="r nw">${iconBtn("edit","Edit payment",`data-u="editPayment:${p.id}"`)}${iconBtn("trash","Delete payment",`data-u="delPayment:${p.id}"`)}</td>`}</tr>`).join("")}</tbody></table></div>`:none("No payments yet","Money you receive will be listed here.",act("Record payment","new-payment","s","money"))}`;
}

SCREENS.collections={
  data:()=>["/api/orders","/api/payments","/api/installments","/api/products","/api/batches"],
  render([orders,pays,ins,products,batches]){
    keep("products",products);keep("batches",batches);keep("orders",orders);keep("installments",ins);state.data.collectionPayments=pays;
    if(state.collectionBatch&&state.collectionBatch!=="all"){ui.finBatch=state.collectionBatch;ui.finCourse="";ui.finance="students";state.collectionBatch="all";}
    if(state.collectionCourse&&state.collectionCourse!=="all"){ui.finCourse=state.collectionCourse;ui.finBatch="";ui.finance="students";state.collectionCourse="all";}
    if(ui.finBatch==="unassigned"||ui.finBatch==="Not assigned")ui.finBatch=NO_BATCH;
    if(ui.finance==="coming")ui.finance="sheet";if(ui.finance==="courses"||ui.finance==="batches"){ui.finView=ui.finance==="courses"?"course":"batch";ui.finance="students";}
    const every=finSeats(orders,ins),courseNames=[...new Set([...(products||[]).filter(p=>p.product_type==="course"&&p.active).map(p=>p.name),...every.flatMap(s=>s.courses)])].sort();
    if(ui.finCourse&&!courseNames.includes(ui.finCourse))ui.finCourse="";
    const batchNames=[...new Set([...(batches||[]).filter(b=>b.status!=="archived"&&(!ui.finCourse||b.product===ui.finCourse)).map(b=>b.name),...every.filter(s=>!ui.finCourse||s.courses.includes(ui.finCourse)).flatMap(s=>s.batches)])].sort((a,b)=>(a===NO_BATCH)-(b===NO_BATCH)||a.localeCompare(b));
    if(ui.finBatch&&!batchNames.includes(ui.finBatch))ui.finBatch="";
    const seats=every.filter(inScope),scoped=!!(ui.finCourse||ui.finBatch),nos=new Set(seats.map(s=>s.o.order_no)),O=scoped?orders.filter(o=>nos.has(o.order_no)):orders,Y=scoped?pays.filter(p=>nos.has(p.order_no)):pays,X=finInst(seats),t=finSum(seats),m=thisMonth();
    const month=Y.filter(p=>p.date.startsWith(m)).reduce((n,p)=>n+(p.type==="refund"?-1:1)*num(p.amount),0),opt=(v,l,on)=>`<option value="${esc(v)}" ${on?"selected":""}>${esc(l)}</option>`;
    const fig=(label,value,sub,cls="",u="")=>`<${u?`button type="button" data-u="${u}"`:"div"} class="fig ${cls}"><small>${label}</small><strong>${value}</strong><em>${sub}</em></${u?"button":"div"}>`;
    const head=`<section class="card ledger" data-tab="${ui.finance}"><header><div class="row pick2"><label>Course<select data-fs="finCourse">${opt("","All courses",!ui.finCourse)}${courseNames.map(n=>opt(n,n,n===ui.finCourse)).join("")}</select></label><label>Batch<select data-fs="finBatch">${opt("","All batches",!ui.finBatch)}${batchNames.map(n=>opt(n,n,n===ui.finBatch)).join("")}</select></label>${scoped?ub("Show all","finClear","g s"):""}</div><div class="row">${act("Record payment","new-payment","","money")}${act("Record sale","new-sale","p","plus")}</div></header>
      <div class="figs">${fig("Students",t.n,`${t.paidN} paid in full`,"","fin:students,all")}${feeSeen()?fig("Total fees",inr(t.fee),`${plural(seats.length,"admission")}`)+fig("Received",inr(t.got),`${inr(month)} this month`,t.got?"ok":"","fin:payments"):""}${fig("Left to collect",owed()?inr(t.left):t.owesN,`from ${plural(t.owesN,"student")}`,"","fin:students,owes")}${fig("Late",owed()?inr(t.late):t.lateN,t.lateN?plural(t.lateN,"student"):"Nobody is late",t.lateN?"warn":"","fin:students,late")}</div>${cashBar(t)}</section>`;
    const bar=`<div class="bar tabs">${seg("fin",[["overview","Overview"],["students","Students"],["sheet","EMI"],["payments","Payments"],["emi","EMI planner"]],ui.finance)}</div>`;
    const base=ui.finView==="all"||ui.finance==="sheet"?finMerge(seats):seats,count=f=>new Set(base.filter(FIN_F[f]).map(s=>s.o.customer_id)).size,filters=`${seg("finFilter",[["all","Everyone",count("all")],["owes","Still to pay",count("owes")],["late","Late",count("late")],["paid","Paid in full",count("paid")]],ui.finFilter)}`;
    let body="";
    if(ui.finance==="emi")body=emiPlanner();
    else if(ui.finance==="payments")body=finPayments(Y);
    else if(ui.finance==="sheet")body=`<div class="two">${card2("EMI by EMI",finMatrix(X))}${card2("Month by month",finMonths(X))}</div>${finPicked(X)}<div class="bar">${`<h3 class="t">EMI register</h3>`}${filters}${finder("[data-row]","Find a student")}</div>${finSheet(seats,X)}<div data-nomatch hidden>${none("No match","Check the spelling and try again.")}</div>`;
    else if(ui.finance==="students"){
      const list=finMerge(seats).filter(FIN_F[ui.finFilter]||FIN_F.all).sort((a,b)=>a.courses[0].localeCompare(b.courses[0])||(a.batches[0]===NO_BATCH)-(b.batches[0]===NO_BATCH)||a.batches[0].localeCompare(b.batches[0])||a.o.customer.localeCompare(b.o.customer)),byCourse=[...new Set(list.map(s=>s.courses[0]))];
      body=`<div class="bar sub">${seg("finView",[["all","All students"],["course","Course wise"],["batch","Batch wise"]],ui.finView)}${finder("[data-row]","Find a student")}</div><div class="bar sub">${filters}${ui.finView==="all"?"":`<div class="row">${ub("Open all","finAll:1","g s")}${ub("Close all","finAll:0","g s")}</div>`}</div><div class="finance-student-register">${ui.finView==="all"?(list.length?byCourse.map(c=>{const r=list.filter(s=>s.courses[0]===c),t=finSum(r);return `<section class="fin-c"><h4 class="fg-s"><i style="background:${CC(courseSlot((products||[]).find(p=>p.name===c)?.id))}"></i>${esc(c)}<small>${plural(t.n,"student")}${owed()?` · ${inr(t.left)} left`:""}</small></h4>${finTable(r,{batchOnly:true})}</section>`;}).join(""):none("No students in this view",every.length?"Try another filter.":"Record your first sale to begin.",every.length?"":act("Record sale","new-sale","p","plus"))):finGroups(ui.finView,seats,batches,products)}<div data-nomatch hidden>${none("No match","Check the spelling and try again.")}</div></div>`;
    }else body=finOverview(seats,X,O,Y,batches,products);
    return (ui.finance==="overview"?leadCard(O,feeSeen()?Y:null,{where:ui.finBatch||ui.finCourse}):"")+head+bar+body;
  }
};
const finGoTo=()=>state.page==="collections"?redraw():navigate("collections");
Object.assign(ACT,{
  fin:a=>{const [t,f]=a.split(",");ui.finance=t;ui.pick="";if(f){ui.finFilter=f;if(f!=="all")ui.finView="all";}redraw();},
  finFilter:f=>{ui.finFilter=f;redraw();},finView:v=>{ui.finView=v;redraw();},finSee:v=>{ui.finView=v;ui.finFilter="all";ui.finance="students";redraw();},
  finClear:()=>{ui.finCourse=ui.finBatch="";redraw();},finPick:k=>{ui.pick=k===ui.pick?"":k;redraw();if(ui.pick)setTimeout(()=>$(".picked")?.scrollIntoView({block:"nearest"}),60);},
  finOpenGroup:a=>{const [k,n]=[a.slice(0,a.indexOf("|")),a.slice(a.indexOf("|")+1)];ui.finView=k;ui.finFilter="all";ui.finance="students";ui.finOpen={[k+":"+n]:true};finGoTo().then?.(()=>$$(".fg").find(x=>x.dataset.fg===k+":"+n)?.scrollIntoView({block:"nearest"}));},
  finAll:v=>{$$(".fg").forEach(d=>{d.open=v==="1";ui.finOpen[d.dataset.fg]=d.open;});},
  finCourseOpen:n=>ACT.finOpenGroup("course|"+n),finBatchOpen:n=>ACT.finOpenGroup("batch|"+n),
  finCourseGo:n=>ACT.finOpenGroup("course|"+n),finGo:n=>ACT.finOpenGroup("batch|"+(n==="unassigned"||n==="Not assigned"?NO_BATCH:n)),
  finGoF:f=>{ui.finance="students";ui.finView="all";ui.finFilter=f;ui.finCourse=ui.finBatch="";finGoTo();},
  payInst:id=>{const i=(state.installments||[]).find(x=>String(x.id)===String(id));if(!i)return;ACT.payFor(i.order_no);const s=$("#modal-form [name=installment_id]");if(s&&[...s.options].some(o=>o.value===String(id))){s.value=id;s.dispatchEvent(new Event("change",{bubbles:true}));}}
});
document.addEventListener("change",e=>{const k=e.target.dataset?.fs;if(!k)return;ui[k]=e.target.value;ui.pick="";if(k==="finCourse")ui.finBatch="";redraw();});
document.addEventListener("toggle",e=>{const d=e.target;if(d.matches?.(".fg")&&!d.dataset.auto)ui.finOpen[d.dataset.fg]=d.open;},true);
/* Searching looks inside closed batches too, and hides the ones without a match. */
document.addEventListener("input",e=>{if(!e.target.matches?.("[data-filter]")||!$(".fg"))return;const q=e.target.value.trim();$$(".fg").forEach(d=>{const hit=$$("[data-row]",d).some(r=>!r.hidden);d.dataset.auto=q?"1":"";if(q)d.open=hit;else setTimeout(()=>{d.open=!!ui.finOpen[d.dataset.fg];delete d.dataset.auto;});d.hidden=!!q&&!hit;$$(".tw",d).forEach(t=>{const none=!!q&&!$$("[data-row]",t).some(r=>!r.hidden);t.hidden=none;if(t.previousElementSibling?.matches(".fg-s"))t.previousElementSibling.hidden=none;});});});
