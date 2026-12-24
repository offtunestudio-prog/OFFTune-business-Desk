/* OFFTune Business Desk · Outstanding: what is late, what falls due in any days you choose, and how to collect it. */
"use strict";
const DUE_IN=[["7","7 days"],["30","30 days"],["60","60 days"],["90","90 days"],["all","All dates"],["custom","Choose dates"]];
const daysLate=i=>Math.round((new Date(today()+"T00:00:00")-new Date(i.due_date.slice(0,10)+"T00:00:00"))/864e5);
/* The unpaid payments inside the chosen days. "Next 30 days" also brings everything that is late already. */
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
  return out.slice(0,60).map(x=>{const r=rows.filter(i=>i.due_date>=x.a&&i.due_date<=x.b);return {...x,value:owed()?total(r,"balance"):r.length};});
}
SCREENS.followup={
  data:()=>["/api/installments","/api/orders","/api/payments","/api/products"],
  render([ins,orders,pays,products]){
    keep("installments",ins);keep("orders",orders);if(products)keep("products",products);
    const mine=ins.filter(i=>i.can_manage!==false),open=mine.filter(isOpen),P=duePeriod(open),lateR=P.rows.filter(late),now=P.rows.filter(i=>i.due_date===today()),next=P.rows.filter(i=>i.due_date>today()),who=r=>new Set(r.map(i=>i.order_no)).size;
    const amt=r=>owed()?inr(total(r,"balance")):plural(r.length,"payment"),val=r=>owed()?total(r,"balance"):r.length,fmt=owed()?inr:n=>plural(n,"payment");
    const G={all:P.rows,late:lateR,today:now,next,call:P.rows.filter(i=>i.followup_at),broken:P.rows.filter(broken)};if(!G[ui.follow])ui.follow="all";
    const rows=[...G[ui.follow]].sort((a,b)=>ui.follow==="call"?String(a.followup_at).localeCompare(b.followup_at):(a.urgency||9)-(b.urgency||9)||a.due_date.localeCompare(b.due_date)||num(b.balance)-num(a.balance));
    const by=key=>{const m=new Map();P.rows.forEach(i=>{const k=key(i),x=m.get(k)||[];x.push(i);m.set(k,x);});return [...m].map(([label,r])=>({label,value:val(r),note:plural(who(r),"student")})).sort((a,b)=>b.value-a.value).slice(0,7);};
    const ages=[["1 to 7 days",1,7],["8 to 30 days",8,30],["31 to 60 days",31,60],["61 to 90 days",61,90],["Over 90 days",91,1e6]].map(([label,a,b])=>{const r=lateR.filter(i=>daysLate(i)>=a&&daysLate(i)<=b);return {label,value:val(r),note:r.length?plural(r.length,"payment"):"",n:r.length};});
    const since=isoAdd(today(),-6),got=pays.filter(p=>p.type==="receipt"&&p.date>=since),steps=dueSteps([...now,...next],P.from>today()?P.from:today(),P.to),people=by(i=>i.employee||"Direct sale");
    return `<div class="bar due-in">${seg("dueIn",DUE_IN,ui.dueIn)}${ui.dueIn==="custom"?`<div class="row"><label class="dt">From<input type="date" data-due="dueFrom" value="${ui.dueFrom||today()}"></label><label class="dt">To<input type="date" data-due="dueTo" value="${ui.dueTo||isoAdd(today(),30)}"></label></div>`:""}</div>
    <section class="card hero"><header><div><span class="lab">${isOwner()?"Outstanding":isManager()?"My team’s outstanding":"My students’ outstanding"}</span><strong class="big">${amt(P.rows)}</strong><small>${esc(P.text)} · ${plural(who(P.rows),"student")}</small></div></header>
      ${split([{label:"Already late",value:val(lateR),color:"var(--bad)",act:"follow:late"},{label:"Due today",value:val(now),color:"var(--warn)",act:"follow:today"},{label:"Will be due",value:val(next),color:"var(--c1)",act:"follow:next"}],fmt)}
      ${steps.some(x=>x.value)?`<h4 class="sep">When it falls due</h4>${bars(steps,fmt)}`:""}</section>
    <div class="stats">${stat("Call back today",open.filter(i=>i.followup_at&&i.followup_at.slice(0,10)<=today()).length,"You said you would call","","follow:call")}${stat("Broken promises",G.broken.length,"Said they would pay, did not",G.broken.length?"warn":"","follow:broken")}${stat("Everything unpaid",amt(open),plural(who(open),"student"),"","dueIn:all")}${stat("Collected in 7 days",totals()?inr(total(got,"amount")):got.length,totals()?plural(got.length,"payment"):got.length===1?"payment":"payments","ok")}</div>
    ${P.rows.length?`<div class="three">${card2("By course",barList(by(i=>i.course||"Other"),fmt))}${isEmployee()||people.length<2?card2("By payment",barList(by(i=>payKind(i.label)),fmt)):card2("By seller",barList(people,fmt))}${card2("How late",lateR.length?barList(ages,fmt):none("Nothing is late","Keep it this way."))}</div>`:""}
    <div class="bar"><h3 class="t">Collect in this order</h3><div class="row"><label class="wa">WhatsApp in <select data-wa aria-label="WhatsApp message language">${Object.entries(WA).map(([k,v])=>`<option value="${k}" ${(prefs.wa||"bn")===k?"selected":""}>${v[0]}</option>`).join("")}</select></label>${finder("[data-row]","Find a student")}</div></div>
    <div class="bar sub">${seg("follow",[["all","All",G.all.length],["late","Late",G.late.length],["today","Today",G.today.length],["next","Coming",G.next.length],["call","Call back",G.call.length],["broken","Broken promise",G.broken.length]],ui.follow)}</div>
    ${rows.length?`<ul class="list big">${rows.slice(0,300).map(i=>dueRow(i)).join("")}</ul>`:none(P.rows.length?"Nothing here":"Nothing to collect in these days",P.rows.length?"You are up to date in this list.":"Choose more days above.")}<div data-nomatch hidden>${none("No match","Check the spelling and try again.")}</div>`;
  }
};
renderFollowupWorkspace=()=>redraw();
ACT.dueIn=v=>{ui.dueIn=v;ui.follow="all";if(v==="custom"){ui.dueFrom=ui.dueFrom||today();ui.dueTo=ui.dueTo||isoAdd(today(),30);}redraw();};
ACT.follow=v=>{ui.follow=v;redraw();};ACT.followGo=v=>{ui.follow=v;if(ui.dueIn==="custom")ui.dueIn="30";navigate("followup");};
document.addEventListener("change",e=>{const i=e.target.closest?.("[data-due]");if(i&&i.value){ui[i.dataset.due]=i.value;redraw();}});
