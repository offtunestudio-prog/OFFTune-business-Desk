/* OFFTune Business Desk · Leads converted: how many leads became students today, yesterday or on any days you choose.
   One conversion is one sale that is not cancelled, counted on the date of the sale. Nothing here changes any record. */
"use strict";
const DAYS=[["today","Today"],["yesterday","Yesterday"],["7d","7 days"],["30d","30 days"],["60d","60 days"],["custom","Choose dates"],["all","All time"]];
Object.assign(ui,{lead:"today",leadOpen:false});
const daysIn=(a,b)=>Math.round((new Date(b+"T00:00:00")-new Date(a+"T00:00:00"))/864e5)+1;
/* The two date boxes that belong to "Choose dates". Home and Finance share the same two dates. */
const dayPick=k=>k!=="custom"?"":`<div class="row daypick"><label class="dt">From<input type="date" data-day="dayFrom" max="${today()}" value="${rangeOf("custom")[0]}"></label><label class="dt">To<input type="date" data-day="dayTo" max="${today()}" value="${rangeOf("custom")[1]}"></label></div>`;
const daysText=(k,a,b)=>k==="today"||k==="yesterday"?`${k==="today"?"Today":"Yesterday"}, ${dShort(a)}`:k==="all"?"All time":a===b?dShort(a):`${dShort(a)} to ${dShort(b)}`;

/* Days for a short period, weeks for a longer one, months beyond that. */
function leadSteps(list,from,to){
  const n=daysIn(from,to),unit=n<=31?1:n<=98?7:0,out=[];
  if(unit)for(let d=from;d<=to;d=isoAdd(d,unit)){const e=isoAdd(d,unit-1)<to?isoAdd(d,unit-1):to;out.push({a:d,b:e,label:d===e?dShort(d):`${dShort(d)} to ${dShort(e)}`,short:dShort(d)});}
  else for(let m=from.slice(0,7);m<=to.slice(0,7);m=addMonthsIso(m+"-01",1).slice(0,7))out.push({a:m+"-01",b:m+"-31",label:monthName(m),short:shortMonth(m)});
  const show=out.slice(-36),every=Math.ceil(show.length/(innerWidth<700?4:12));
  return show.map((x,i)=>({...x,short:(show.length-1-i)%every?"":x.short,value:list.filter(o=>o.date>=x.a&&o.date<=x.b).length}));
}
const topOf=(list,f)=>{const m=new Map();list.forEach(o=>f(o).forEach(k=>m.set(k,(m.get(k)||0)+1)));return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];};

function leadCard(orders,pays,{hero=true,where=""}={}){
  const k=ui.lead,first=orders.reduce((m,o)=>o.date<m?o.date:m,today()),[f,to]=k==="all"?[first,today()]:rangeOf(k),n=daysIn(f,to),list=orders.filter(o=>o.date>=f&&o.date<=to).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
  const was=k==="all"?null:orders.filter(o=>o.date>=isoAdd(f,-n)&&o.date<f).length,d=was===null?0:list.length-was,than=k==="today"?"yesterday":k==="yesterday"||n===1?"the day before":`the ${n} days before`;
  const cmp=was===null?`Since ${dShort(first)}`:d>0?`<span class="up">${d} more</span> than ${than}`:d<0?`<span class="dn">${-d} fewer</span> than ${than}`:list.length?`Same as ${than}`:`None ${than.replace(/^the (\d+)/,"in the $1")} either`;
  const course=topOf(list,o=>[...new Set((o.products||[]).map(p=>p.name))]),who=isEmployee()?null:topOf(list,o=>[o.employee&&o.employee!=="Unassigned"?o.employee:"Direct sale"]);
  const cash=pays?pays.filter(p=>p.date>=f&&p.date<=to):null,got=cash?cash.reduce((s,p)=>s+(p.type==="refund"?-1:1)*num(p.amount),0):0;
  const box=(label,main,sub)=>`<div class="stat"><span>${label}</span><strong>${esc(main)}</strong><small>${esc(sub)}</small></div>`;
  const facts=`${totals()?box("Worth",inr(total(list,"total")),"Total fees of these students")+(cash?box("Money received",inr(got),plural(cash.length,"payment")):""):""}${course?`<div class="stat words"><span>Course sold most</span><strong>${esc(course[0])}</strong><small>${plural(course[1],"student")}</small></div>`:""}${who?`<div class="stat words"><span>Converted most</span><strong>${esc(who[0])}</strong><small>${plural(who[1],"lead")}</small></div>`:""}`;
  const rows=list.length?`<ul class="list leads">${list.map(o=>`<li class="li">${face(o.customer)}<span class="li-main">${student(o.customer_id,o.customer)}<small>${esc([...new Set((o.products||[]).map(p=>p.name))].join(", "))}</small></span><span class="li-side"><b>${totals()&&o.total!==undefined?inr(o.total):dShort(o.date)}</b><small>${esc([totals()&&n>1?dShort(o.date):"",isEmployee()?"":o.employee&&o.employee!=="Unassigned"?o.employee:"Direct sale"].filter(Boolean).join(" · "))}</small></span></li>`).join("")}</ul>`:"";
  const label=isEmployee()?"Leads I converted":isManager()?"Leads my team and I converted":"Leads converted";
  return `<section class="card ${hero?"hero":""} leadcard"><header><div><span class="lab">${label}</span><strong class="big">${list.length}</strong><small>${daysText(k,f,to)}${where?` · ${esc(where)}`:""}</small><small class="cmp">${cmp}</small></div><div class="when">${seg("lead",DAYS,k)}${dayPick(k)}</div></header>
  ${n>1&&list.length?bars(leadSteps(list,f,to),x=>plural(x,"lead")):""}${facts?`<div class="stats">${facts}</div>`:""}
  ${list.length?n===1?rows:`<details class="lead-all" ${ui.leadOpen?"open":""}><summary>See ${list.length===1?"this student":`all ${list.length} students`}${ic("right")}</summary>${rows}</details>`:`<p class="lead-none">${k==="today"?"No lead converted yet today.":k==="yesterday"?"No lead was converted yesterday.":"No lead was converted on these days."} ${act("Record a sale","new-sale","s","plus")}</p>`}</section>`;
}
ACT.lead=v=>{ui.lead=v;redraw();};
document.addEventListener("change",e=>{const k=e.target.dataset?.day;if(!k||!e.target.value)return;const r=rangeOf("custom");ui.dayFrom=r[0];ui.dayTo=r[1];ui[k]=e.target.value>today()?today():e.target.value;if(ui.dayFrom>ui.dayTo)ui[k==="dayFrom"?"dayTo":"dayFrom"]=ui[k];redraw();});
document.addEventListener("toggle",e=>{if(e.target.matches?.(".lead-all"))ui.leadOpen=e.target.open;},true);
