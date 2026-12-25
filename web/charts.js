"use strict";
/* Charts used on Home, Finance and Products. Five fixed colours, always given to the same thing, checked for
   colour-blind readers in dark and light. Names and numbers sit beside every colour, so colour is never the only clue. */
const CC=n=>`var(--c${(n%5)+1})`,KIND_SLOT={Booking:0,"Admission fee":1,EMI:2,"Full payment":3,Other:4};
const payKind=label=>/^book/i.test(label)?"Booking":/^admission/i.test(label)?"Admission fee":/^emi/i.test(label)?"EMI":/^balance/i.test(label)?"Full payment":"Other";
/* A course keeps its colour on every page. */
const courseSlot=id=>{const l=[...(state.products||[])].filter(p=>p.product_type==="course").map(p=>Number(p.id)).sort((a,b)=>a-b),i=l.indexOf(Number(id));return i<0?4:Math.min(i,4);};
function fold(rows){const r=rows.filter(x=>x.value>0).sort((a,b)=>b.value-a.value);if(r.length<=5)return r;const rest=r.slice(4);return [...r.slice(0,4),{label:`${rest.length} others`,value:rest.reduce((n,x)=>n+x.value,0),color:"var(--c-rest)"}];}
function donut(rows,{mid="",fmt=inr,empty="Nothing to show yet"}={}){
  const list=fold(rows),sum=list.reduce((n,x)=>n+x.value,0);
  if(!sum)return `<div class="dnt is-empty"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="46" class="dn-t"/></svg><div class="dn-l"><p>${esc(empty)}</p></div></div>`;
  const R=46,C=2*Math.PI*R,gap=list.length>1?2.6:0;let at=0;
  const arcs=list.map((x,i)=>{const len=x.value/sum*C,seg=`<circle cx="60" cy="60" r="${R}" class="dn-s" data-dn="${i}" style="stroke:${x.color};--len:${Math.max(.6,len-gap)};--c:${C};--i:${i}" stroke-dashoffset="${-(at+gap/2)}"/>`;at+=len;return seg;}).join("");
  return `<div class="dnt ${fmt(sum).length>7?"long":""}" data-donut><div class="dn-w"><svg viewBox="0 0 120 120" role="img" aria-label="${esc(list.map(x=>`${x.label}: ${fmt(x.value)}`).join(", "))}"><circle cx="60" cy="60" r="${R}" class="dn-t"/>${arcs}</svg><span class="dn-m" data-mid="${esc(fmt(sum))}" data-sub="${esc(mid)}"><b>${esc(fmt(sum))}</b><small>${esc(mid)}</small></span></div>
  <ul class="dn-l">${list.map((x,i)=>`<li data-dn="${i}" data-v="${esc(fmt(x.value))}" data-n="${esc(x.label)}" ${x.act?`data-u="${esc(x.act)}" role="button"`:""} tabindex="0"><i style="background:${x.color}"></i><span>${esc(x.label)}${x.note?`<small>${esc(x.note)}</small>`:""}</span><b>${esc(fmt(x.value))}</b><em>${Math.round(x.value/sum*100)}%</em></li>`).join("")}</ul></div>`;
}
/* Two amounts on one scale, month by month. */
function pairs(rows,names,fmt=inr){
  const max=Math.max(1,...rows.flatMap(r=>[r.a,r.b]));
  return `<div class="pr"><div class="pr-k"><span><i style="background:var(--c1)"></i>${esc(names[0])}</span><span><i style="background:var(--c3)"></i>${esc(names[1])}</span></div><div class="pr-g" style="--n:${rows.length}">${rows.map(r=>`<div class="pr-c" tabindex="0" aria-label="${esc(r.label)}: ${esc(names[0])} ${esc(fmt(r.a))}, ${esc(names[1])} ${esc(fmt(r.b))}"><span><i style="--h:${r.a/max};background:var(--c1)"></i><i style="--h:${r.b/max};background:var(--c3)"></i></span><small>${esc(r.short)}</small><em>${esc(r.label)}<b>${esc(names[0])} ${esc(fmt(r.a))}</b><b>${esc(names[1])} ${esc(fmt(r.b))}</b></em></div>`).join("")}</div></div>`;
}
/* One bar cut into parts: received, still coming, late. */
function split(rows,fmt=inr){
  const sum=rows.reduce((n,x)=>n+x.value,0);
  return `<div class="sp"><div class="sp-b">${sum?rows.filter(x=>x.value>0).map(x=>`<i style="--w:${x.value/sum};background:${x.color}" title="${esc(x.label)}: ${esc(fmt(x.value))}"></i>`).join(""):""}</div><ul>${rows.map(x=>`<li ${x.act?`data-u="${esc(x.act)}" role="button" tabindex="0"`:""}><i style="background:${x.color}"></i><span>${esc(x.label)}</span><b>${esc(fmt(x.value))}</b></li>`).join("")}</ul></div>`;
}
const barList=(rows,fmt=n=>n)=>{const max=Math.max(1,...rows.map(r=>r.value));return `<ul class="cats">${rows.map(r=>`<li ${r.act?`data-u="${esc(r.act)}" role="button" tabindex="0" class="tap"`:""}><span>${esc(r.label)}${r.note?`<small>${esc(r.note)}</small>`:""}</span><span class="mtr plain" style="--p:${r.value/max}"></span><b>${esc(fmt(r.value))}</b></li>`).join("")}</ul>`;};
const spark=v=>{const m=Math.max(1,...v);return `<span class="spk" aria-hidden="true">${v.map(x=>`<i style="--h:${Math.max(x?.12:.04,x/m)}"></i>`).join("")}</span>`;};
const lastMonths=n=>[...Array(n)].map((_,i)=>addMonthsIso(thisMonth()+"-01",i-n+1).slice(0,7));
const shortMonth=m=>new Date(m+"-01T00:00:00").toLocaleDateString("en-IN",{month:"short"});
function donutHover(e,on){const li=e.target.closest?.("[data-dn]"),d=li?.closest("[data-donut]");if(!d)return;const k=li.dataset.dn,row=$(`li[data-dn="${k}"]`,d),m=$(".dn-m",d);$$("[data-dn]",d).forEach(n=>n.classList.toggle("dim",on&&n.dataset.dn!==k));$("b",m).textContent=on?row.dataset.v:m.dataset.mid;$("small",m).textContent=on?row.dataset.n:m.dataset.sub;}
document.addEventListener("mouseover",e=>donutHover(e,true));document.addEventListener("mouseout",e=>donutHover(e,false));document.addEventListener("focusin",e=>donutHover(e,true));document.addEventListener("focusout",e=>donutHover(e,false));
document.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches?.(".dn-l [data-u],.sp [data-u],.cats [data-u]")){e.preventDefault();e.target.click();}});

/* What the charts are made of. */
const moneyByKind=pays=>{const t={};pays.forEach(p=>{const s=p.type==="refund"?-1:1,A=p.allocations||[];if(!A.length)t.Other=(t.Other||0)+s*num(p.amount);A.forEach(a=>{const k=payKind(a.label);t[k]=(t[k]||0)+(num(a.amount)<0?num(a.amount):s*num(a.amount));});});return Object.keys(KIND_SLOT).map(k=>({label:k,value:Math.max(0,t[k]||0),color:CC(KIND_SLOT[k]),act:"finKind:"+k}));};
const salesByCourse=orders=>{const m=new Map();orders.forEach(o=>(o.products||[]).forEach(p=>{const x=m.get(p.id)||{label:p.name,value:0,color:CC(courseSlot(p.id)),act:"finCourseGo:"+p.name};x.value+=num(p.quantity||1);m.set(p.id,x);}));return [...m.values()];};
const studentHealth=(orders,ins)=>{const bad=new Set(ins.filter(late).map(i=>i.order_no)),n={late:0,ok:0,paid:0};orders.forEach(o=>n[bad.has(o.order_no)?"late":o.settled||(o.pending!==undefined&&num(o.pending)<=0)?"paid":"ok"]++);return [{label:"Paid in full",value:n.paid,color:"var(--good)",act:"finGoF:paid"},{label:"Paying on time",value:n.ok,color:"var(--next)",act:"finGoF:owes"},{label:"Late",value:n.late,color:"var(--bad)",act:"finGoF:late"}];};
