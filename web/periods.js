"use strict";
/* Targets for any dates. Pick a first day and a number of days, or a last day: 3 days, Monday to Monday, 1 to 12, anything. */
const span={edit:null,list:[]};
const SPANS=[[3,"3 days"],[7,"7 days"],[10,"10 days"],[15,"15 days"],[30,"30 days"]];
const spanDays=(a,b)=>Math.round((new Date(b+"T00:00:00")-new Date(a+"T00:00:00"))/864e5)+1;
const spanName=p=>p.start===p.end?dShort(p.start):`${dShort(p.start)} to ${dShort(p.end)}`;
const spanLeft=p=>p.status==="done"?"Target complete":p.status==="ended"?`${p.remaining} short`:p.status==="upcoming"?`Starts ${relDue(p.start).toLowerCase()}`:`${plural(spanDays(today(),p.end),"day")} left`;
const spanNeed=p=>{const left=p.status==="upcoming"?p.length:spanDays(today(),p.end);return p.remaining&&left>0?p.remaining/left:0;};
function periodCard(p,named=true){
  const need=spanNeed(p),mx=Math.max(1,...p.days.map(d=>Math.max(d.target,d.completed))),tone={done:"ok",ended:"warn",upcoming:"",running:"info"}[p.status];
  return `<article class="pc is-${p.status}" data-row><header>${ring(p.completed,p.goal,`${p.completed}<small>of ${p.goal}</small>`,"lg")}<div><strong>${esc(named?p.name:spanName(p))}</strong><small>${named?esc(spanName(p))+" · ":""}${plural(p.length,"day")}</small>${tag(spanLeft(p),tone)}</div></header>
  <div class="gs" aria-hidden="true">${p.days.map(d=>{const g=d.target?d.completed/d.target:d.completed?1:0;return `<i class="k-${dayKind(d)}" style="--g:${grade(g)};--h:${Math.max(.12,Math.max(d.target,d.completed)/mx)}"></i>`;}).join("")}</div>
  ${p.courses.length?`<ul class="pc-c">${p.courses.map(c=>`<li><span>${esc(c.name)}</span><b>${c.completed} of ${c.target}</b></li>`).join("")}</ul>`:""}
  <p class="gc-i">${need?`<span>Needs <b>${need>=1?`${Math.ceil(need)} a day`:`1 every ${Math.max(1,Math.floor(1/need))} days`}</b></span>`:""}${num(p.estimated_incentive)?`<span>Can earn <b>${inr(p.estimated_incentive)}</b></span>`:""}${num(p.estimated_income)?`<span>Tentative income <b>${inr(p.estimated_income)}</b></span>`:""}</p>
  ${p.note?`<blockquote>${esc(p.note)}</blockquote>`:""}${p.can_edit?`<footer>${ub("Remove",`spanDel:${p.id}`,"s g")}${ub("Change",`spanEdit:${p.id}`,"s")}</footer>`:""}</article>`;
}
/* The block that sits on top of the team board, one person's page, My goals and Home. */
function periodBlock(list,{named=true,title="Targets by date",add=true}={}){
  span.list=list||[];const live=span.list.filter(p=>p.status==="running"||p.status==="upcoming"||p.status==="done"&&p.end>=isoAdd(today(),-3)),old=span.list.filter(p=>!live.includes(p));
  if(!live.length&&!old.length&&!add)return "";
  return `<section class="gg pcs"><header><h3>${esc(title)}</h3><small>${live.length?plural(live.length,"target"):"Any start day, any number of days"}</small>${add?ub("New target","spanNew","p s","plus"):""}</header>${live.length?`<div class="gcs">${live.map(p=>periodCard(p,named)).join("")}</div>`:""}${old.length?`<details class="more"><summary>Finished in the last 60 days (${old.length})</summary><div class="gcs">${old.map(p=>periodCard(p,named)).join("")}</div></details>`:""}</section>`;
}
function spanStart(from={}){
  const start=from.start||today(),len=from.length||7;
  span.edit={id:from.id||0,who:from.user_id?[from.user_id]:goal.id&&!from.id?[goal.id]:[],start,end:from.end||isoAdd(start,len-1),courses:Object.fromEntries((from.courses||[]).map(c=>[c.product_id,c.target])),total:from.courses?.length?0:from.goal||0,off:[],days:Object.fromEntries((from.days||[]).map(d=>[d.date,d.target])),own:!!from.id,note:from.note||"",name:from.name||"",changed:false};
}
const spanTotal=e=>Object.values(e.courses).reduce((a,b)=>a+b,0)||e.total;
const spanAll=e=>[...Array(Math.max(0,Math.min(184,spanDays(e.start,e.end))))].map((_,i)=>isoAdd(e.start,i));
function spanShare(front){
  const e=span.edit,D=spanAll(e),W0=D.filter(d=>!e.off.includes(wd(d))),W=W0.length?W0:D,n=spanTotal(e);e.days=Object.fromEntries(D.map(d=>[d,0]));e.own=false;if(!W.length)return;
  for(let i=0;i<n;i++){const at=front||n>=W.length?i%W.length:n===1?Math.floor(W.length/2):Math.round(i*(W.length-1)/(n-1));e.days[W[at]]++;}
}
function spanPage(products,team){
  const e=span.edit,live=products.filter(p=>p.active&&p.product_type==="course"),people=(team||[]).filter(canPlanGoal),len=spanDays(e.start,e.end),D=spanAll(e),has=Object.values(e.courses).some(Boolean),first=D.length?wd(D[0]):0;
  const step=(attr,v,label)=>`<span class="nbx"><button type="button" tabindex="-1" data-ps="-1" aria-label="Less">−</button><input type="number" inputmode="numeric" min="0" max="1000" value="${v}" ${attr} aria-label="${esc(label)}"><button type="button" tabindex="-1" data-ps="1" aria-label="More">+</button></span>`;
  const rows=[];for(let i=0;i<D.length;i+=7)rows.push(D.slice(i,i+7));
  return `<div class="bar"><div class="row">${ub("Back","spanCancel","","left")}<strong>${e.id?`Change ${esc(e.name)}’s target`:"New target"}</strong></div></div>
  <div class="ge"><section class="card gform">
    ${e.id?"":`<h4 class="step"><i>1</i>Who is it for?</h4><div class="picks">${people.length>1?`<button type="button" class="pick ${e.who.length===people.length?"on":""}" data-u="spanWho:all" aria-pressed="${e.who.length===people.length}">Everyone</button>`:""}${people.map(p=>`<button type="button" class="pick ${e.who.includes(Number(p.id))?"on":""}" data-u="spanWho:${p.id}" aria-pressed="${e.who.includes(Number(p.id))}">${esc(p.name)}</button>`).join("")||"<small>Add a team member first.</small>"}</div>`}
    <h4 class="step"><i>${e.id?1:2}</i>Which days?</h4>
    <div class="picks">${SPANS.map(([n,l])=>`<button type="button" class="pick ${len===n?"on":""}" data-u="spanLen:${n}" aria-pressed="${len===n}">${l}</button>`).join("")}<button type="button" class="pick" data-u="spanMonth">To month end</button></div>
    <div class="form-grid three"><label>First day<input type="date" value="${e.start}" data-sp="start"></label><label>Number of days<input type="number" inputmode="numeric" min="1" max="184" value="${len}" data-sp="len"></label><label>Last day<input type="date" value="${e.end}" min="${e.start}" data-sp="end"></label></div>
    <h4 class="step"><i>${e.id?2:3}</i>How many sales?</h4><ul class="gl">${live.map(c=>`<li><span>${esc(c.name)}</span>${step(`data-sc="${c.id}"`,e.courses[c.id]||0,c.name)}</li>`).join("")}<li class="sum"><span>Total${has?"":"<small>Any course</small>"}</span>${has?`<b data-sp-total>${spanTotal(e)}</b>`:step("data-st",e.total,"Total sales")}</li></ul>
    <label>Message<textarea rows="2" maxlength="600" data-sp="note" placeholder="Optional">${esc(e.note)}</textarea></label></section>
  <section class="card gcal"><header><h3>Day by day</h3><div class="row">${ub("Share evenly","spanShare:even","s")}${ub("More at the start","spanShare:front","s")}</div></header>
    <div class="offs"><small>Days off</small>${WD.map((d,i)=>`<button type="button" class="pick ${e.off.includes(i)?"on":""}" data-u="spanOff:${i}" aria-pressed="${e.off.includes(i)}">${d}</button>`).join("")}</div>
    <div class="cal"><div class="cr ch">${[...Array(7)].map((_,i)=>`<small>${WD[(first+i)%7]}</small>`).join("")}<small></small></div>${rows.map((r,ri)=>`<div class="cr">${r.map(d=>`<div class="dc ed ${d===today()?"is-now":""} ${e.off.includes(wd(d))?"off":""} ${e.days[d]?"has":""}"><small>${d.slice(8)==="01"||d===e.start?dShort(d):Number(d.slice(8))}</small><input type="number" inputmode="numeric" min="0" max="1000" value="${e.days[d]||0}" data-sd="${d}" aria-label="${longDay(d)}"><span><button type="button" tabindex="-1" data-ps="-1" aria-label="Less">−</button><button type="button" tabindex="-1" data-ps="1" aria-label="More">+</button></span></div>`).join("")}${'<span class="dc void"></span>'.repeat(7-r.length)}<div class="cs"><b data-sp-row="${ri}"></b><small>${r.length===7?"week":plural(r.length,"day")}</small></div></div>`).join("")}</div><p class="ghint" data-sp-hint></p></section></div>
  <div class="save"><span data-sp-line></span>${ub("Cancel","spanCancel","g")}${ub("Save target","spanSave","p","check")}</div>`;
}
function spanMath(){
  const e=span.edit;if(!e||!$("[data-sp-line]"))return;const D=spanAll(e),n=spanTotal(e),put=D.reduce((a,d)=>a+(e.days[d]||0),0),gap=n-put,P=state.products||[],worth=P.reduce((a,p)=>a+(e.courses[p.id]||0)*num(p.price),0),k=Math.max(1,e.who.length);
  $$("[data-sp-row]").forEach((b,i)=>b.textContent=D.slice(i*7,i*7+7).reduce((a,d)=>a+(e.days[d]||0),0));const t=$("[data-sp-total]");if(t)t.textContent=n;
  const h=$("[data-sp-hint]");h.className="ghint "+(gap?"warn":"ok");h.textContent=!n?"Choose the number of sales.":gap>0?`${plural(gap,"sale")} not placed on a day yet.`:gap<0?`${-gap} more than the target.`:"Every sale has a day.";
  $("[data-sp-line]").innerHTML=`<b>${plural(n,"sale")}</b> in ${plural(D.length,"day")}, ${dShort(e.start)} to ${dShort(e.end)}${k>1?` · for each of <b>${k}</b> people`:""}${worth&&isOwner()?` · <b>${inr(worth*k)}</b> tentative income`:""}`;
}
function spanDraw(){const y=scrollY,f=document.activeElement,key=f?.dataset?Object.entries(f.dataset)[0]:null;$("#content").innerHTML=spanPage(state.products||[],state.targetData?.team||[]);scrollTo(0,y);spanMath();if(key)$(`[data-${key[0].replace(/[A-Z]/g,m=>"-"+m.toLowerCase())}="${key[1]}"]`)?.focus();}
function spanInput(i){
  const e=span.edit;if(!e)return;e.changed=true;const v=Math.max(0,Math.min(1000,Math.round(num(i.value))));
  if(i.dataset.sc!==undefined){const had=Object.values(e.courses).some(Boolean);if(v)e.courses[i.dataset.sc]=v;else delete e.courses[i.dataset.sc];const has=Object.values(e.courses).some(Boolean);if(!has)e.total=0;spanShare();if(had!==has)return spanDraw();}
  else if(i.dataset.st!==undefined){e.total=v;spanShare();}
  else if(i.dataset.sd){const was=e.days[i.dataset.sd]||0;e.days[i.dataset.sd]=v;e.own=true;i.closest(".dc").classList.toggle("has",v>0);if(!Object.values(e.courses).some(Boolean)){e.total=Math.max(0,e.total+v-was);const t=$("[data-st]");if(t)t.value=e.total;}}
  else if(i.dataset.sp==="note"){e.note=i.value;return;}
  $$("[data-sd]").forEach(n=>{if(n!==document.activeElement)n.value=e.days[n.dataset.sd]||0;n.closest(".dc").classList.toggle("has",(e.days[n.dataset.sd]||0)>0);});spanMath();
}
function spanDates(k,v){
  const e=span.edit,len=spanDays(e.start,e.end);if(!v)return;
  if(k==="start"){e.start=v;e.end=isoAdd(v,len-1);}else if(k==="end"){if(v<e.start)return toast("The last day must be on or after the first day",true);e.end=v;}else e.end=isoAdd(e.start,Math.max(1,Math.min(184,Math.round(num(v))||1))-1);
  if(spanDays(e.start,e.end)>184){e.end=isoAdd(e.start,183);toast("Up to 6 months at a time");}
  e.changed=true;spanShare();spanDraw();
}
document.addEventListener("input",x=>{if(x.target.matches?.("[data-sc],[data-st],[data-sd],[data-sp=note]"))spanInput(x.target);});
document.addEventListener("change",x=>{if(x.target.matches?.("[data-sp=start],[data-sp=end],[data-sp=len]"))spanDates(x.target.dataset.sp,x.target.value);});
document.addEventListener("focusin",x=>{if(x.target.matches?.("[data-sc],[data-st],[data-sd],[data-sp=len]"))x.target.select();});
document.addEventListener("click",x=>{const b=x.target.closest("[data-ps]");if(!b)return;const i=$("input",b.closest(".nbx,.dc"));i.value=Math.max(0,num(i.value)+Number(b.dataset.ps));spanInput(i);});
const spanOpen=async from=>{if(state.page!=="targets")await navigate("targets");if(!state.targetData?.team)state.targetData=await api("/api/targets?month="+(planner.month||thisMonth()));if(!state.products?.length)state.products=await api("/api/products");spanStart(from);if(!span.edit.own)spanShare();goal.edit=null;spanDraw();scrollTo(0,0);};
Object.assign(ACT,{
  spanNew:()=>spanOpen(goal.id?{user_id:goal.id}:{}),spanEdit:id=>{const p=span.list.find(x=>Number(x.id)===Number(id));if(p)spanOpen(p);},
  spanCancel:()=>{if(span.edit?.changed&&!confirm("Leave without saving this target?"))return;span.edit=null;redraw();},
  spanWho:id=>{const e=span.edit,all=(state.targetData?.team||[]).filter(canPlanGoal).map(p=>Number(p.id)),n=Number(id);e.who=id==="all"?(e.who.length===all.length?[]:all):e.who.includes(n)?e.who.filter(x=>x!==n):[...e.who,n];e.changed=true;spanDraw();},
  spanLen:n=>spanDates("len",n),spanMonth:()=>{const [y,m]=span.edit.start.split("-").map(Number);spanDates("end",`${y}-${String(m).padStart(2,"0")}-${String(new Date(y,m,0).getDate()).padStart(2,"0")}`);},
  spanOff:i=>{const e=span.edit,n=Number(i);e.off=e.off.includes(n)?e.off.filter(x=>x!==n):e.off.length<6?[...e.off,n]:e.off;e.changed=true;spanShare();spanDraw();},
  spanShare:k=>{spanShare(k==="front");span.edit.changed=true;spanDraw();},
  spanSave:async(_a,b)=>{const e=span.edit,has=Object.values(e.courses).some(Boolean);if(!e.id&&!e.who.length)return toast("Choose who this target is for",true);if(!spanTotal(e))return toast("Choose the number of sales",true);b.disabled=true;
    try{await post("/api/targets/period",{...(e.id?{id:e.id}:{user_ids:e.who}),start:e.start,end:e.end,note:e.note,days_off:e.off,...(has?{courses:Object.entries(e.courses).map(([id,n])=>({product_id:Number(id),target:n}))}:{total:e.total}),days:Object.fromEntries(Object.entries(e.days).filter(x=>x[1]))});span.edit=null;toast(e.id||e.who.length===1?"Target saved. They have been told.":`Saved for ${e.who.length} people. They have been told.`);await redraw(true);}catch(x){toast(x.message,true);b.disabled=false;}},
  spanDel:async id=>{const p=span.list.find(x=>Number(x.id)===Number(id));if(!p||!confirm(`Remove ${p.name}’s target for ${spanName(p)}?`))return;try{await post("/api/targets/period/delete",{id:Number(id)});toast("Target removed");await redraw(true);}catch(e){toast(e.message,true);}}
});
/* Fit into the pages that already exist. */
{const T=SCREENS.targets,t={data:T.data,render:T.render,after:T.after},dirty=planner.dirty,reset=planner.reset;
  planner.dirty=function(){return dirty.call(planner)||!!span.edit?.changed;};planner.reset=function(){reset.call(planner);span.edit=null;};
  SCREENS.targets={data(){return [...t.data.call(SCREENS.targets),goal.id?`/api/targets/periods?user_id=${goal.id}`:"/api/targets/periods"];},
    render(d){const list=d.at(-1)||[];if(span.edit)return spanPage(state.products||[],state.targetData?.team||[]);const html=t.render.call(SCREENS.targets,d.slice(0,-1));if(goal.edit||!goal.id&&planner.view!=="team")return html;const at=html.indexOf(goal.id?'<section class="card hero gh">':'<div class="bar">'),block=periodBlock(list,{named:!goal.id,add:!goal.id||!!state.goal?.can_plan||isOwner()});return html.slice(0,at)+block+html.slice(at);},
    after(){if(span.edit){spanMath();return;}t.after.call(SCREENS.targets);spanWins(span.list);}};
  const M=SCREENS["my-goals"],m={data:M.data,render:M.render,after:M.after};
  SCREENS["my-goals"]={data(){return [...m.data.call(M),"/api/targets/periods?user_id="+state.user.id];},render(d){const html=m.render.call(M,d.slice(0,-1)),at=html.indexOf('<section class="card hero gh">');return html.slice(0,at)+periodBlock(d.at(-1),{named:false,title:"My targets by date",add:false})+html.slice(at);},after(){m.after.call(M);spanWins(span.list);}};
}
/* The same big celebration as a month target, once for each finished period. */
function spanWins(list){
  const seenBefore=wonBefore(),uid=state.user?.id,fresh=(list||[]).filter(p=>p.status==="done"&&!seenBefore[`${uid}:p${p.id}:${p.goal}`]);if(!fresh.length)return;fresh.forEach(p=>seenBefore[`${uid}:p${p.id}:${p.goal}`]=1);try{localStorage.setItem("offtune-won",JSON.stringify(seenBefore));}catch{}
  const p=fresh[0];if(!$("#party"))party(Number(p.user_id)===Number(uid)?"Target complete!":`${p.name.split(" ")[0]} completed the target!`,`${p.completed} of ${p.goal} sales, ${spanName(p)}`,3);
}
