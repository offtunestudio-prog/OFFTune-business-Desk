"use strict";
/* How each student pays: booking, admission and EMIs. Any of them can be moved, skipped, split again or typed by hand.
   Money already received stays where it is, and the plan always has to add up to the course price. */
const plan={order:null,rows:[],changed:false};
const rowKind=i=>Number(i.number)===-1?"booking":Number(i.number)===0?"admission":"emi";
const openOf=r=>Math.max(0,Math.round((num(r.amount)-num(r.paid))*100)/100);
const planRows=no=>(state.installments||[]).filter(i=>i.order_no===no).sort((a,b)=>a.number-b.number).map(i=>({id:i.id,kind:rowKind(i),due:i.due_date,amount:num(i.amount),paid:num(i.paid)}));
const paise=n=>Math.round(num(n)*100);
/* Whole rupees, so nobody pays ₹1,833.17. The server splits the same way. */
function shareMoney(total,count){const t=paise(total),u=t<count*100?1:100,r=Math.floor(t/u),b=Math.floor(r/count),x=r-b*count;return [...Array(count)].map((_,i)=>((b+(i<x?1:0))*u+(i===count-1?t-r*u:0))/100);}
const planPrice=()=>num(plan.order?.price);
async function openPlan(no){
  if(!state.installments?.length||!state.orders?.length){const [o,i]=await Promise.all([api("/api/orders"),api("/api/installments")]);keep("orders",o);keep("installments",i);}
  const o=(state.orders||[]).find(x=>x.order_no===no),rows=planRows(no);if(!o||!rows.length){toast("This student has no payment plan yet",true);return;}
  if(rows.some(r=>!Number.isFinite(r.amount))||(state.installments||[]).find(i=>i.order_no===no)?.amount===undefined){toast("Payment amounts are not switched on for your account",true);return;}
  Object.assign(plan,{order:{...o,price:rows.reduce((n,r)=>n+r.amount,0)},rows,changed:false});
  openModal(`${o.customer} · payment plan`,'<div data-plan></div>',async()=>{
    await post("/api/orders/plan",{order_id:o.id,action:"rows",rows:plan.rows.map(r=>({...(r.id?{id:r.id}:{}),kind:r.kind,due_date:r.due,amount:r.amount}))});
  },"Save plan","Payment plan saved");
  $(".modal")?.classList.add("wide");planDraw();
}
function planDraw(){
  const box=$("[data-plan]");if(!box)return;const R=plan.rows,price=planPrice(),got=R.reduce((n,r)=>n+r.paid,0),sum=R.reduce((n,r)=>n+paise(r.amount),0)/100,gap=Math.round((price-sum)*100)/100,fixed=isEmployee();
  R.sort((a,b)=>({booking:0,admission:1,emi:2}[a.kind]-{booking:0,admission:1,emi:2}[b.kind]||a.due.localeCompare(b.due)));let n=0;const emis=R.filter(r=>r.kind==="emi"),openE=emis.filter(r=>openOf(r)>0);
  box.innerHTML=`<div class="stats">${stat("Course price",inr(price))}${stat("Received",inr(got),"","ok")}${stat("Left",inr(price-got))}</div>
  ${fixed?"":`<div class="pl-q"><span>Split what is left into</span><div class="seg">${[1,2,3,4,5,6].map(k=>`<button type="button" data-u="planCount:${k}" class="${openE.length===k?"on":""}">${k}</button>`).join("")}</div><span>monthly EMIs</span></div>`}
  <ul class="pl">${R.map((r,i)=>{const left=openOf(r),isE=r.kind==="emi",name=r.kind==="booking"?"Booking":r.kind==="admission"?"Admission fee":emis.length>1||plan.order.emi?`EMI ${++n}`:(++n,"Balance"),lateRow=left>0&&r.due<today();
    return `<li class="${left?"":"paid"} ${lateRow?"late":""}"><span class="pl-n"><i style="background:${CC(KIND_SLOT[r.kind==="booking"?"Booking":r.kind==="admission"?"Admission fee":"EMI"])}"></i><b>${name}</b><small>${!left?"Received":r.paid?`${inr(r.paid)} received`:lateRow?relDue(r.due):""}</small></span>
    <input type="date" value="${r.due}" data-pl="due:${i}" aria-label="${name} date" ${left?"":"disabled"}><span class="pl-a"><em>₹</em><input type="number" inputmode="decimal" min="${r.paid||0}" step="any" value="${r.amount}" data-pl="amount:${i}" aria-label="${name} amount" ${left&&!fixed?"":"disabled"}></span>
    <span class="pl-b">${left?`${ub("+1 month",`planPush:${i}`,"s")}${isE?`<select data-pl="skip:${i}" aria-label="${name}: not paid this time"><option value="">Not paid this time…</option><option value="end">Move it to the end</option>${fixed?"":`<option value="next">Add it to the next EMI</option><option value="spread">Share it over the rest</option>`}<option value="all">Push all EMIs 1 month</option></select>`:""}${r.paid||fixed||R.length===1?"":iconBtn("x",`Remove ${name}`,`data-u="planCut:${i}"`)}`:ic("check")}</span></li>`;}).join("")}</ul>
  ${fixed?`<p class="hint">You can change dates. Ask your manager to change amounts.</p>`:`<div class="row pl-add">${ub("Add an EMI","planAdd:emi","s","plus")}${R.some(r=>r.kind==="booking")?"":ub("Add booking","planAdd:booking","s g")}${R.some(r=>r.kind==="admission")?"":ub("Add admission fee","planAdd:admission","s g")}</div>`}
  <p class="pl-sum ${gap?"warn":"ok"}">${gap>0?`${inr(gap)} is not in the plan yet. ${ub("Put it in the last EMI","planFix","s")}`:gap<0?`The plan is ${inr(-gap)} more than the price. ${ub("Take it from the last EMI","planFix","s")}`:`${ic("check")} Adds up to ${inr(price)}`}</p>`;
  const save=$("#modal-form button[type=submit]");if(save)save.disabled=!!gap||!plan.changed;
}
const planTouch=()=>{plan.changed=true;planDraw();};
const lastEmi=()=>[...plan.rows].filter(r=>r.kind==="emi").sort((a,b)=>b.due.localeCompare(a.due))[0];
const monthOn=(iso,n)=>addMonthsIso(iso,n);
Object.assign(ACT,{
  plan:no=>openPlan(no),
  planPush:i=>{const r=plan.rows[i];r.due=monthOn(r.due,1);planTouch();},
  planCut:i=>{plan.rows.splice(Number(i),1);planTouch();},
  planAdd:k=>{const l=lastEmi();plan.rows.push({kind:k,due:k==="emi"?monthOn(l&&l.due>today()?l.due:today(),1):today(),amount:0,paid:0});planTouch();},
  planFix:()=>{const gap=(paise(planPrice())-plan.rows.reduce((n,r)=>n+paise(r.amount),0))/100;let g=gap;if(g>0){const l=[...plan.rows].filter(r=>openOf(r)>0||!r.id).sort((a,b)=>b.due.localeCompare(a.due))[0];if(l)l.amount=(paise(l.amount)+paise(g))/100;else plan.rows.push({kind:"emi",due:monthOn(today(),1),amount:g,paid:0});}
    else for(const r of [...plan.rows].sort((a,b)=>b.due.localeCompare(a.due))){const cut=Math.min(-g,openOf(r));r.amount=(paise(r.amount)-paise(cut))/100;g+=cut;if(g>=0)break;}plan.rows=plan.rows.filter(r=>r.amount>0);planTouch();},
  planCount:k=>{const n=Number(k),E=plan.rows.filter(r=>r.kind==="emi"&&openOf(r)>0),owed=E.reduce((a,r)=>a+paise(openOf(r)),0)/100+(paise(planPrice())-plan.rows.reduce((a,r)=>a+paise(r.amount),0))/100;if(owed<=0)return toast("There is nothing left to split",true);const begin=[...E.map(r=>r.due)].sort()[0],from=begin&&begin>today()?begin:begin||monthOn(today(),1),A=shareMoney(owed,n),spare=E.filter(r=>!r.paid);
    E.forEach(r=>r.amount=r.paid);plan.rows=plan.rows.filter(r=>r.amount>0||spare.includes(r));A.forEach((a,i)=>{const due=monthOn(from,i);if(spare[i])Object.assign(spare[i],{amount:a,due});else plan.rows.push({kind:"emi",due,amount:a,paid:0});});plan.rows=plan.rows.filter(r=>r.amount>0);planTouch();}
});
function planSkip(i,how){
  const r=plan.rows[i],after=plan.rows.filter(x=>x!==r&&x.kind==="emi"&&openOf(x)>0&&x.due>=r.due),owed=openOf(r);
  if(how==="all"){plan.rows.filter(x=>x.kind==="emi"&&openOf(x)>0&&x.due>=r.due).forEach(x=>x.due=monthOn(x.due,1));return planTouch();}
  if(how==="end"||!after.length){const last=[...plan.rows.filter(x=>x.kind==="emi").map(x=>x.due),today()].sort().at(-1),end=monthOn(last.slice(0,8)+"01",1).slice(0,8)+r.due.slice(8),safe=/-(29|30|31)$/.test(end)?monthOn(last,1):end;if(r.paid){r.amount=r.paid;plan.rows.push({kind:"emi",due:safe,amount:owed,paid:0});}else r.due=safe;}
  else{const to=how==="next"?[after.sort((a,b)=>a.due.localeCompare(b.due))[0]]:after,A=shareMoney(owed,to.length);to.forEach((x,k)=>x.amount=(paise(x.amount)+paise(A[k]))/100);r.amount=r.paid;plan.rows=plan.rows.filter(x=>x.amount>0);}
  planTouch();
}
document.addEventListener("change",e=>{const i=e.target;if(!i.matches?.("[data-pl]"))return;const [k,n]=i.dataset.pl.split(":"),r=plan.rows[Number(n)];if(!r)return;if(k==="skip"){if(i.value)planSkip(Number(n),i.value);return;}if(k==="due"){if(!i.value)return planDraw();r.due=i.value;}else r.amount=Math.max(r.paid,Math.round(num(i.value)*100)/100);planTouch();});

/* ---------- Taking a payment: say what it is for ---------- */
{const base=openPayment;openPayment=function(){
  base();const f=$("#modal-form"),s=f?.elements.order_id;if(!s)return;const amount=f.elements.amount;
  amount.closest("label").insertAdjacentHTML("beforebegin",'<label class="full-row">This money is for<select name="installment_id"></select></label>');const pick=f.elements.installment_id;let own=false;
  const rows=()=>{const o=(state.orders||[]).find(x=>String(x.id)===s.value);return (state.installments||[]).filter(i=>i.order_no===o?.order_no&&isOpen(i)).sort((a,b)=>a.number-b.number);};
  const fill=()=>{const R=rows();pick.innerHTML=`<option value="">Oldest due first</option>${R.map(i=>`<option value="${i.id}">${esc(i.label)}${i.balance===undefined?"":` · ${inr(i.balance)}`} · ${relDue(i.due_date)}</option>`).join("")}`;const first=[...R].sort((a,b)=>a.due_date.localeCompare(b.due_date))[0];if(first)pick.value=first.id;own=false;sum();};
  const sum=()=>{if(own)return;const i=rows().find(x=>String(x.id)===pick.value);if(i&&i.balance!==undefined)amount.value=num(i.balance);};
  s.addEventListener("change",fill);pick.addEventListener("change",()=>{own=false;sum();});amount.addEventListener("input",()=>{own=true;});fill();
  f.elements.payment_type?.addEventListener?.("change",e=>{pick.closest("label").classList.toggle("hidden",e.target.value==="refund");if(e.target.value==="refund")pick.value="";});
};}

/* ---------- Recording a sale: the whole payment plan in view ---------- */
const saleEmis=()=>$$("#modal-form [data-emi]").map(r=>({due_date:$("input[type=date]",r).value,amount:num($("input[type=number]",r).value)}));
{const base=openSale;openSale=function(preset={}){
  if(!(state.products||[]).some(x=>x.active&&x.price_set)){openModal("Add a course first",`<p>A sale needs a course with a price. ${isOwner()?"Add one, then record the sale.":"Ask the owner to add one."}</p>${isOwner()?`<div class="row">${act("Add a course","new-product","p","plus")}</div>`:""}`);return;}
  base();const f=$("#modal-form");if(!f?.elements.installment_count)return;const E=f.elements,moreGrid=$("details.more .form-grid",f),emi=E.installment_count.closest("label"),box=$("#emi-date-preview",f);
  /* Admission fee is part of nearly every sale, so it sits with the booking. */
  const adm=["admission_fee","admission_paid","admission_method","admission_paid_on","admission_due_date"].map(n=>E[n].closest("label"));adm.forEach(l=>emi.before(l));$("details.more>summary",f).textContent="More options: discount, dates, notes";
  E.first_due_date.closest("label").after(box);emi.classList.add("full-row","emi-pick");emi.insertAdjacentHTML("beforeend",`<span class="seg" data-emi-n>${[[0,"No EMI"],...[1,2,3,4,5,6].map(n=>[n,String(n)])].map(([v,l])=>`<button type="button" data-n="${v}">${l}</button>`).join("")}</span>`);
  let own=null,drawn="";const left=()=>{let sub=0;$$(".sale-line",f).forEach(r=>{const p=(state.products||[]).find(x=>x.id===Number($(".product-select",r).value));sub+=paise(p?.price)*num($(".qty-input",r).value)-paise($(".line-discount",r).value);});const d=num(E.discount_value.value),off=E.discount_mode.value==="percent"?Math.round(sub*Math.min(d,100)/100):paise(d);return (sub-off-paise(E.booking_amount.value)-paise(E.admission_fee.value))/100;};
  const table=()=>{
    const n=Number(E.installment_count.value||0),first=E.first_due_date.value,rest=left();$$("[data-emi-n] button",f).forEach(b=>{b.classList.toggle("on",Number(b.dataset.n)===n);b.disabled=rest<=0&&b.dataset.n!=="0";});
    if(!n||!first||rest<=0){box.innerHTML="";own=null;drawn="";return;}
    if(!own||own.length!==n)own=null;const key=JSON.stringify([n,first,rest,own]);if(key===drawn&&box.firstChild)return;drawn=key;   // redrawing would take the cursor out of the box being typed in
    const A=shareMoney(rest,n),R=own||A.map((a,i)=>({due_date:addMonthsIso(first,i),amount:a})),sum=R.reduce((x,r)=>x+paise(r.amount),0)/100,gap=Math.round((rest-sum)*100)/100;
    box.innerHTML=`<div class="emi-t">${R.map((r,i)=>`<div data-emi="${i}"><b>EMI ${i+1}</b><input type="date" value="${r.due_date}" aria-label="EMI ${i+1} date"><span class="pl-a"><em>₹</em><input type="number" min="1" step="any" value="${r.amount}" aria-label="EMI ${i+1} amount"></span></div>`).join("")}</div><small class="${gap?"bad":""}">${gap?`The EMIs are ${inr(Math.abs(gap))} ${gap>0?"short":"too much"}. They must add up to ${inr(rest)}.`:own?"Your own amounts and dates.":"Change any date or amount here."}${own?` ${ub("Make them equal","saleEqual","s g")}`:""}</small>`;
  };
  ACT.saleEqual=()=>{own=null;table();};
  f.addEventListener("click",e=>{const b=e.target.closest("[data-emi-n] button");if(!b)return;e.preventDefault();own=null;E.installment_count.value=b.dataset.n;E.installment_count.dispatchEvent(new Event("change",{bubbles:true}));});
  f.addEventListener("change",e=>{if(e.target.closest("[data-emi]")){own=saleEmis();table();return;}if(e.target.matches("[name=first_due_date],[name=installment_count]"))own=null;setTimeout(table);});
  f.addEventListener("input",e=>{if(e.target.closest("[data-emi]")||e.target.matches("[name=customer_name],[name=phone],[name=email],[name=notes]"))return;if(own&&!e.target.matches("[name=booking_reference]"))own=null;setTimeout(table);});
  f.saleOwn=()=>own;
  for(const [k,v] of Object.entries(preset)){const c=k==="product"?$(".product-select",f):k==="course"?null:E[k];if(!c)continue;c.value=v;c.dispatchEvent(new Event("change",{bubbles:true}));c.dispatchEvent(new Event("input",{bubbles:true}));}
  setTimeout(table);
};}
/* ---------- EMI planner: what will each choice cost a month? ---------- */
const emiCalc={product:"",discount:"",booking:"",admission:"",first:"",n:6};
function emiPlanner(){
  const P=(state.products||[]).filter(p=>p.active&&num(p.price)),p=P.find(x=>String(x.id)===String(emiCalc.product))||P[0];if(!p)return none("Add a course first","The planner uses your course prices.");emiCalc.product=p.id;emiCalc.first=emiCalc.first||addMonthsIso(today(),1);
  const rest=Math.max(0,num(p.price)-num(emiCalc.discount)-num(emiCalc.booking)-num(emiCalc.admission)),A=rest?shareMoney(rest,emiCalc.n):[],F=(k,l,t="number")=>`<label>${l}<input type="${t}" ${t==="number"?'inputmode="decimal" min="0" placeholder="0"':""} value="${emiCalc[k]}" data-ec="${k}"></label>`;
  return `<div class="ge emi-pl"><section class="card gform"><header><h3>EMI planner</h3></header><label>Course<select data-ec="product">${P.map(x=>`<option value="${x.id}" ${x.id===p.id?"selected":""}>${esc(x.name)} · ${inr(x.price)}</option>`).join("")}</select></label><div class="form-grid">${F("discount","Discount (₹)")}${F("booking","Booking (₹)")}${F("admission","Admission fee (₹)")}${F("first","First EMI on","date")}</div><p class="pl-sum ok">Left for EMIs: <b>${inr(rest)}</b></p></section>
  <section class="card"><header><h3>How many months?</h3><div class="row">${ub("Use this for a sale","emiSale","p s","plus")}</div></header><div class="emi-o">${[1,2,3,4,5,6].map(n=>`<button type="button" class="${n===emiCalc.n?"on":""}" data-u="emiN:${n}" aria-pressed="${n===emiCalc.n}"><small>${plural(n,"EMI")}</small><strong>${inr(rest?shareMoney(rest,n)[0]:0)}</strong><small>a month</small></button>`).join("")}</div>
  <ul class="pl flat">${num(emiCalc.booking)?`<li><span class="pl-n"><i style="background:var(--c1)"></i><b>Booking</b></span><span>Today</span><b>${inr(emiCalc.booking)}</b></li>`:""}${num(emiCalc.admission)?`<li><span class="pl-n"><i style="background:var(--c2)"></i><b>Admission fee</b></span><span>At admission</span><b>${inr(emiCalc.admission)}</b></li>`:""}${A.map((a,i)=>`<li><span class="pl-n"><i style="background:var(--c3)"></i><b>EMI ${i+1}</b></span><span>${day(addMonthsIso(emiCalc.first,i))}</span><b>${inr(a)}</b></li>`).join("")}</ul></section></div>`;
}
document.addEventListener("change",e=>{const k=e.target.dataset?.ec;if(!k)return;emiCalc[k]=k==="product"||k==="first"?e.target.value:Math.max(0,num(e.target.value))||"";redraw();});
ACT.emiN=n=>{emiCalc.n=Number(n);redraw();};
ACT.emiSale=()=>openSale({product:emiCalc.product,discount_value:num(emiCalc.discount),booking_amount:num(emiCalc.booking),admission_fee:num(emiCalc.admission),installment_count:emiCalc.n,first_due_date:emiCalc.first});

/* ---------- Finance: the whole picture ---------- */
function financeOverview(orders,pays,ins){
  const m=thisMonth(),K=["Booking","Admission fee","EMI","Full payment"],by=k=>ins.filter(i=>payKind(i.label==="Booking deposit"?"Booking":i.label)===k),money=totals(),val=(r,f)=>money?r.reduce((n,i)=>n+num(i[f]),0):r.length;
  const rows=K.map(k=>{const r=by(k),open=r.filter(isOpen),bad=open.filter(late),next=open.filter(i=>!late(i));return {k,n:r.length,got:money?r.reduce((n,i)=>n+num(i.paid),0):r.filter(i=>!isOpen(i)).length,left:val(next,"balance"),late:val(bad,"balance"),all:money?r.reduce((n,i)=>n+num(i.amount),0):r.length,badN:bad.length};}).filter(x=>x.n),F=money?inr:n=>String(n);
  const T=rows.reduce((t,r)=>({got:t.got+r.got,left:t.left+r.left,late:t.late+r.late}),{got:0,left:0,late:0});
  const months=lastMonths(6),recv=months.map(k=>pays.filter(p=>p.date.startsWith(k)).reduce((n,p)=>n+(p.type==="refund"?-1:1)*(money?num(p.amount):1),0)),sold=months.map(k=>orders.filter(o=>o.date.startsWith(k)).reduce((n,o)=>n+(money?num(o.total):1),0));
  const cnt=new Map();orders.forEach(o=>{const n=ins.filter(i=>i.order_no===o.order_no&&/^EMI/.test(i.label)).length;cnt.set(n,(cnt.get(n)||0)+1);});
  const how={};pays.filter(p=>p.type!=="refund").forEach(p=>{const k=p.method||"Other";how[k]=(how[k]||0)+(money?num(p.amount):1);});const HW=["UPI","Cash","Bank Transfer","Card","Cheque"];
  const dueE=ins.filter(i=>/^EMI/.test(i.label)&&i.due_date<today()),okE=dueE.filter(i=>!isOpen(i)).length;
  return `<div class="two">${card2(money?"Where the money comes from":"Payments by type",donut(money?moneyByKind(pays):K.map(k=>({label:k,value:pays.filter(p=>(p.allocations||[]).some(a=>payKind(a.label)===k)).length,color:CC(KIND_SLOT[k]),act:"finKind:"+k})),{mid:money?"received in all":"payments",fmt:F,empty:"No payment received yet"}))}
  ${card2("Received, coming and late",split([{label:"Received",value:T.got,color:"var(--good)",act:"fin:payments"},{label:"Still to come",value:T.left,color:"var(--c1)",act:money?"fin:coming":"fin:students,owes"},{label:"Late",value:T.late,color:"var(--bad)",act:"fin:students,late"}],F)+`<div class="tw flat"><table><thead><tr><th></th><th class="r">Received</th><th class="r">Coming</th><th class="r">Late</th></tr></thead><tbody>${rows.map(r=>`<tr data-u="finKind:${r.k}" class="tap"><td><span class="pl-n"><i style="background:${CC(KIND_SLOT[r.k])}"></i><b>${r.k}</b></span></td><td class="r">${F(r.got)}</td><td class="r">${F(r.left)}</td><td class="r ${r.late?"bad":""}">${F(r.late)}</td></tr>`).join("")||`<tr><td colspan="4">Record a sale to begin.</td></tr>`}</tbody></table></div>`)}
  ${card2(money?"Sales and money received":"Sales and payments",pairs(months.map((k,i)=>({label:monthName(k),short:shortMonth(k),a:sold[i],b:recv[i]})),money?["Sales value","Received"]:["Sales","Payments"],F),"","wide")}
  ${card2("How students pay",cnt.size?barList([...cnt].sort((a,b)=>a[0]-b[0]).map(([n,c])=>({label:n?plural(n,"EMI"):"No EMI",value:c})),c=>plural(c,"student")):none("No students yet"),dueE.length?tag(`${Math.round(okE/dueE.length*100)}% of due EMIs paid`,okE===dueE.length?"ok":"info"):"")}
  ${card2("Payment method",donut(Object.entries(how).map(([k,v])=>({label:k,value:v,color:HW.includes(k)?CC(HW.indexOf(k)):"var(--c-rest)"})),{mid:money?"received":"payments",fmt:F,empty:"No payment received yet"}))}</div>`;
}
Object.assign(ACT,{finKind:k=>{ui.payKind=k;ui.finance="payments";state.page==="collections"?redraw():navigate("collections");},finKindClear:()=>{ui.payKind="";redraw();},finCourseGo:n=>{ui.finCourse=n;ui.finBatch="";ui.finFilter="all";ui.finance="students";navigate("collections");},finGoF:f=>{ui.finance="students";ui.finFilter=f;ui.finCourse=ui.finBatch="";navigate("collections");}});
