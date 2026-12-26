/* OFFTune Business Desk · Outstanding: what is late, what falls due in any days you choose, from whom, and how to collect it.
   One line is one student. Whoever owes the most is always on top, in every group. */
"use strict";
const DUE_IN=[["7","7 days"],["30","30 days"],["60","60 days"],["90","90 days"],["all","All"],["custom","Choose dates"]];
Object.assign(ui,{outBy:"all",outSort:"most"});
const daysLate=i=>Math.round((new Date(today()+"T00:00:00")-new Date(i.due_date.slice(0,10)+"T00:00:00"))/864e5);
/* The unpaid payments inside the chosen days. "30 days" also brings everything that is late already. */
function duePeriod(open){
  if(ui.dueIn==="custom"){const f=ui.dueFrom||today(),t=ui.dueTo||isoAdd(today(),30),[a,b]=f<=t?[f,t]:[t,f];return {rows:open.filter(i=>i.due_date>=a&&i.due_date<=b),from:a,to:b,text:`${dShort(a)} to ${dShort(b)}`};}
  if(ui.dueIn==="all")return {rows:open,from:today(),to:open.reduce((m,i)=>i.due_date>m?i.due_date:m,today()),text:"Everything not paid yet"};
  const to=isoAdd(today(),Number(ui.dueIn));return {rows:open.filter(i=>i.due_date<=to),from:today(),to,text:`Late now, and due by ${dShort(to)}`};
}
/* Days for a short period, weeks for a longer one, months beyond that. */
function dueSteps(rows,from,to){
  const span=Math.round((new Date(to)-new Date(from))/864e5)+1,unit=span<=14?1:span<=98?7:0,out=[];
  if(unit)for(let d=from;d<=to;d=isoAdd(d,unit)){const e=isoAdd(d,unit-1)<to?isoAdd(d,unit-1):to;out.push({a:d,b:e,label:unit===1?dShort(d):`${dShort(d)} to ${dShort(e)}`,short:dShort(d)});}
  else for(let m=from.slice(0,7);m<=to.slice(0,7);m=addMonthsIso(m+"-01",1).slice(0,7))out.push({a:m+"-01",b:m+"-31",label:monthName(m),short:shortMonth(m)});
  const every=innerWidth<700?Math.ceil(out.length/5):1;
  return out.slice(0,60).map((x,k)=>{const r=rows.filter(i=>i.due_date>=x.a&&i.due_date<=x.b);return {...x,short:k%every?"":x.short,value:owed()?total(r,"balance"):r.length};});
}
/* All open payments of one sale in one line. */
function dueStudents(rows,seats){
  const by=new Map();rows.forEach(i=>{const x=by.get(i.order_no)||{no:i.order_no,I:[]};x.I.push(i);by.set(i.order_no,x);});
  return [...by.values()].map(x=>{const I=x.I.sort((a,b)=>a.due_date.localeCompare(b.due_date)),L=I.filter(late),urgent=[...I].sort((a,b)=>(a.urgency||9)-(b.urgency||9))[0],s=seats.get(x.no)||{courses:[I[0].course||"Other"],batches:[I[0].batch==="Not assigned"?NO_BATCH:I[0].batch],I};
    return {...x,first:I[0],urgent,s,name:I[0].customer,due:owed()?total(I,"balance"):I.length,late:owed()?total(L,"balance"):L.length,lateN:L.length,days:L.length?daysLate(I[0]):0,seller:I[0].employee||"Direct sale"};});
}
const OUT_SORT={most:(a,b)=>b.due-a.due||b.days-a.days,late:(a,b)=>b.days-a.days||b.due-a.due,next:(a,b)=>a.first.due_date.localeCompare(b.first.due_date)||b.due-a.due};
function dueLine(x,rank){
  const i=x.urgent,can=x.first.can_manage!==false,msg=waText({...x.first,label:x.I.length>1?`${plural(x.I.length,"payment")}`:x.first.label,balance:owed()?x.due:x.first.balance}),wa=waLink(x.first.phone,msg);
  return `<li class="li due ow" data-row><span class="rank">${rank}</span><span class="li-main">${student(x.first.customer_id,x.name)}<small>${esc([...new Set(x.s.courses)].join(", "))} · ${esc([...new Set(x.s.batches)].join(", "))}${x.seller!=="Direct sale"&&!isEmployee()?` · ${esc(x.seller)}`:""}</small>${i.step?`<em class="do ${i.urgency<=2?"hot":""}">${esc(i.step)}</em>`:""}</span>
  <span class="ow-p">${pips(x.s)}</span>
  <span class="li-side ow-a"><b>${owed()?inr(x.due):plural(x.I.length,"payment")}</b><small class="${x.days>0?"bad":""}">${x.days>0?`${plural(x.days,"day")} late`:broken(i)?`Promised ${dShort(i.promised_date)}`:relDue(x.first.due_date)}</small></span>
  ${can?`<span class="li-act">${wa?`<a class="ib" href="${esc(wa)}" target="_blank" rel="noopener" aria-label="WhatsApp ${esc(x.name)}" title="WhatsApp">${ic("chat")}</a>`:""}${x.first.phone?`<a class="ib" href="tel:${esc(x.first.phone)}" aria-label="Call ${esc(x.name)}" title="Call">${ic("phone")}</a>`:""}${iconBtn("bell","Remind me",`data-u="remind:${i.id}"`)}${act("Log call",`edit-installment:${i.id}`,"s")}${iconBtn("sliders","Change plan",`data-u="plan:${esc(x.no)}"`)}${ub("Mark paid",`payFor:${x.no}`,"s")}</span>`:""}</li>`;
}
function outGroup(kind,name,list,color=""){
  const id="out:"+kind+":"+name,due=Math.round(list.reduce((n,x)=>n+x.due,0)*100)/100,lateSum=Math.round(list.reduce((n,x)=>n+x.late,0)*100)/100,L=list.filter(x=>x.lateN).length,money=owed(),v=n=>money?inr(n):plural(n,"payment"),f=(label,value,cls="")=>`<span class="fg-n"><small>${label}</small><b class="${cls}">${value}</b></span>`;
  return {due,html:`<details class="fg og" data-fg="${esc(id)}" ${ui.finOpen[id]?"open":""}><summary><span class="fg-h">${color?`<i style="background:${color}"></i>`:""}<span><strong>${esc(name)}</strong><small>Most: ${esc(list[0].name)}, ${v(list[0].due)}</small></span></span>${f("Students",list.length)}${f("Late",lateSum?v(lateSum):"–",lateSum?"bad":"")}${f("Will be due",due-lateSum?v(Math.round((due-lateSum)*100)/100):"–")}${f("Outstanding",v(due))}${ic("right")}${cashBar({got:0,left:due,late:lateSum})}<span class="fg-c"><em>${L?`${plural(L,"student")} late`:"Nobody is late"}</em></span></summary><div class="fg-b"><ul class="list big">${list.map((x,k)=>dueLine(x,k+1)).join("")}</ul></div></details>`};
}
SCREENS.followup={
  data:()=>["/api/installments","/api/orders","/api/payments","/api/products","/api/batches"],
  render([ins,orders,pays,products,batches]){
    keep("installments",ins);keep("orders",orders);if(products)keep("products",products);keep("batches",batches);
    const seats=new Map(finMerge(finSeats(orders,ins)).map(s=>[s.o.order_no,s])),mine=ins.filter(i=>i.can_manage!==false),open=mine.filter(isOpen),P=duePeriod(open),lateR=P.rows.filter(late),now=P.rows.filter(i=>i.due_date===today()),next=P.rows.filter(i=>i.due_date>today()),who=r=>new Set(r.map(i=>i.order_no)).size;
    const amt=r=>owed()?inr(total(r,"balance")):plural(r.length,"payment"),val=r=>owed()?total(r,"balance"):r.length,fmt=owed()?inr:n=>plural(n,"payment");
    const G={all:P.rows,late:lateR,today:now,next,call:P.rows.filter(i=>i.followup_at),broken:P.rows.filter(broken)};if(!G[ui.follow])ui.follow="all";
    const list=dueStudents(G[ui.follow],seats).sort(OUT_SORT[ui.outSort]||OUT_SORT.most),steps=dueSteps([...now,...next],P.from>today()?P.from:today(),P.to);
    const ages=[["1 to 7 days",1,7],["8 to 30 days",8,30],["31 to 60 days",31,60],["61 to 90 days",61,90],["Over 90 days",91,1e6]].map(([label,a,b])=>{const r=lateR.filter(i=>daysLate(i)>=a&&daysLate(i)<=b);return {label,value:val(r),note:r.length?plural(r.length,"payment"):""};});
    const since=isoAdd(today(),-6),got=pays.filter(p=>p.type==="receipt"&&p.date>=since),BY=[["all","Overall"],["course","Course wise"],["batch","Batch wise"],...(isEmployee()?[]:[["seller","Seller wise"]])],key={course:x=>x.s.courses[0],batch:x=>x.s.batches[0],seller:x=>x.seller}[ui.outBy];
    const groups=key?[...new Set(list.map(key))].map(n=>outGroup(ui.outBy,n,list.filter(x=>key(x)===n),ui.outBy==="course"?CC(courseSlot((products||[]).find(p=>p.name===n)?.id)):"")).sort((a,b)=>b.due-a.due):[];
    return `<div class="bar due-in">${seg("dueIn",DUE_IN,ui.dueIn)}${ui.dueIn==="custom"?`<div class="row"><label class="dt">From<input type="date" data-due="dueFrom" value="${ui.dueFrom||today()}"></label><label class="dt">To<input type="date" data-due="dueTo" value="${ui.dueTo||isoAdd(today(),30)}"></label></div>`:""}</div>
    <section class="card hero"><header><div><span class="lab">${isOwner()?"Outstanding":isManager()?"My team’s outstanding":"My students’ outstanding"}</span><strong class="big">${amt(P.rows)}</strong><small>${esc(P.text)} · ${plural(who(P.rows),"student")}</small></div></header>
      <div class="og3">${[["Already late",lateR,"bad","late"],["Due today",now,"next","today"],["Will be due",next,"next","next"]].map(([l,r,c,f])=>`<button type="button" data-u="follow:${f}" class="${ui.follow===f?"on":""}"><small>${l}</small><b class="${c==="bad"&&r.length?"bad":""}">${amt(r)}</b><em>${plural(who(r),"student")}</em></button>`).join("")}</div>
      ${steps.some(x=>x.value)?`<h4 class="sep">When it falls due</h4>${bars(steps,fmt)}`:""}</section>
    <div class="stats">${stat("Call back today",open.filter(i=>i.followup_at&&i.followup_at.slice(0,10)<=today()).length,"You said you would call","","follow:call")}${stat("Broken promises",G.broken.length,"Said they would pay, did not",G.broken.length?"warn":"","follow:broken")}${stat("Everything unpaid",amt(open),plural(who(open),"student"),"","dueIn:all")}${stat("Collected in 7 days",totals()?inr(total(got,"amount")):got.length,totals()?plural(got.length,"payment"):got.length===1?"payment":"payments","ok")}</div>
    <div class="bar tabs">${seg("outBy",BY,ui.outBy)}</div>
    <div class="bar sub">${seg("follow",[["all","All",who(G.all)],["late","Late",who(G.late)],["today","Today",who(G.today)],["next","Coming",who(G.next)],["call","Call back",who(G.call)],["broken","Broken promise",who(G.broken)]],ui.follow)}<div class="row"><label class="wa">Order <select data-outsort aria-label="Order">${[["most","Who owes most"],["late","Latest first"],["next","Next date first"]].map(([v,l])=>`<option value="${v}" ${ui.outSort===v?"selected":""}>${l}</option>`).join("")}</select></label><label class="wa">WhatsApp in <select data-wa aria-label="WhatsApp message language">${Object.entries(WA).map(([k,v])=>`<option value="${k}" ${(prefs.wa||"bn")===k?"selected":""}>${v[0]}</option>`).join("")}</select></label>${finder("[data-row]","Find a student")}</div></div>
    ${!list.length?none(P.rows.length?"Nothing here":"Nothing to collect in these days",P.rows.length?"You are up to date in this list.":"Choose more days above."):key?`<div class="fgs">${groups.map(g=>g.html).join("")}</div>`:`<ul class="list big">${list.slice(0,300).map((x,k)=>dueLine(x,k+1)).join("")}</ul>`}<div data-nomatch hidden>${none("No match","Check the spelling and try again.")}</div>
    ${lateR.length?card2("How late the money is",barList(ages,fmt)):""}`;
  }
};
renderFollowupWorkspace=()=>redraw();
ACT.dueIn=v=>{ui.dueIn=v;ui.follow="all";if(v==="custom"){ui.dueFrom=ui.dueFrom||today();ui.dueTo=ui.dueTo||isoAdd(today(),30);}redraw();};
ACT.follow=v=>{ui.follow=v===ui.follow&&v!=="all"?"all":v;redraw();};ACT.outBy=v=>{ui.outBy=v;redraw();};
ACT.followGo=v=>{ui.follow=v;ui.outBy="all";if(ui.dueIn==="custom")ui.dueIn="30";navigate("followup");};
document.addEventListener("change",e=>{const i=e.target.closest?.("[data-due]");if(i&&i.value){ui[i.dataset.due]=i.value;redraw();}if(e.target.matches?.("[data-outsort]")){ui.outSort=e.target.value;redraw();}});
