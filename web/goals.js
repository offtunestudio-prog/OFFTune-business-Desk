"use strict";
/* Targets in detail: the team board, one person's month as a calendar, and the page that sets a target.
   ui-screens.js keeps the quick number grid (Month, Weeks, Days); this file adds everything around it. */
const goal={id:null,day:null,month:"",edit:null};
planner.view="team";
{const dirty=planner.dirty,reset=planner.reset;
  planner.dirty=function(){return dirty.call(planner)||!!goal.edit?.changed;};
  planner.reset=function(){reset.call(planner);goal.edit=null;goal.id=null;goal.day=null;};}
const wd=iso=>(new Date(iso+"T00:00:00").getDay()+6)%7,WD=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const longDay=iso=>new Date(iso+"T00:00:00").toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"long"});
const allDays=t=>(t.weeks||[]).flatMap(w=>w.days);
const ring=(done,of,mid,size="")=>{const p=of>0?Math.min(1,done/of):0;return `<span class="ring ${size} ${of>0&&done>=of?"full":""}" style="--p:${p};--g:${grade(p)}" role="img" aria-label="${done} of ${of}"><b>${mid}</b></span>`;};
/* Where a person stands today: sales still needed compared with what is planned from today on. */
function pace(t){
  const D=allDays(t),now=today(),left=Math.max(0,num(t.monthly_target)-num(t.monthly_completed)),ahead=D.filter(d=>d.date>=now),me=D.find(d=>d.date===now),planned=ahead.reduce((n,d)=>n+d.target,0);
  const behind=left+(me?.completed||0)-planned,days=ahead.filter(d=>d.target>0||wd(d.date)!==6).length,extra=behind>0&&days?Math.ceil(behind/days):0,need=me?me.target+extra:0;
  return {goal:num(t.monthly_target),done:num(t.monthly_completed),left,behind,days,extra,need,now:me?.completed||0,me,week:(t.weeks||[]).find(w=>w.days.some(d=>d.date===now))};
}
function paceTag(p){return !p.goal?tag("No target yet"):p.done>=p.goal?tag("Target complete","ok"):p.behind>0?tag(`${p.behind} behind`,"warn"):p.behind<0?tag(`${-p.behind} ahead`,"ok"):tag("On track","info");}
const dayKind=d=>d.date>today()?(d.target?"next":"free"):d.target||d.completed?(d.completed>=d.target?"done":d.completed?"part":d.date===today()?"now":"miss"):"free";
const KIND={done:"Done",part:"Partly done",miss:"Missed",now:"Today",next:"Coming up",free:"No target"};

/* ---------- Team board ---------- */
function goalCard(t){
  const p=pace(t),D=allDays(t),max=Math.max(1,...D.map(d=>Math.max(d.target,d.completed))),loose=D.filter(d=>d.checked&&d.completed<d.target).length;
  return `<article class="gc tap" data-row data-u="goalOpen:${t.id}" tabindex="0" aria-label="Open ${esc(t.name)}’s target"><header>${ring(p.done,p.goal,p.goal?Math.round(p.done/p.goal*100)+"%":"–")}<span><strong>${esc(t.name)}</strong><small>${t.role==="manager"?"Manager":"Employee"}${Number(t.id)===Number(state.user.id)?" · you":""}</small></span>${paceTag(p)}</header>
  <dl><div><dt>Today</dt><dd>${p.now}<em>/${p.need}</em></dd></div><div><dt>This week</dt><dd>${p.week?p.week.completed:0}<em>/${p.week?p.week.target:0}</em></dd></div><div><dt>Month</dt><dd>${p.done}<em>/${p.goal||"–"}</em></dd></div></dl>
  <div class="gs" aria-hidden="true">${D.map(d=>`<i class="k-${dayKind(d)}" style="--g:${grade(d.target?d.completed/d.target:d.completed?1:0)};--h:${Math.max(.12,Math.max(d.target,d.completed)/max)}"></i>`).join("")}</div>
  ${num(t.own_goal)||t.estimated_own_incentive||t.estimated_total_incentive?`<p class="gc-i">${num(t.own_goal)?`<span>${ic("spark")}Own goal <b>${t.own_goal}</b></span>`:""}${t.role==="manager"&&t.estimated_total_incentive?`<span>Can earn <b>${inr(t.estimated_total_incentive)}</b></span>`:t.estimated_own_incentive?`<span>Can earn <b>${inr(t.estimated_own_incentive)}</b></span>`:""}</p>`:""}<footer><small>${loose?`${plural(loose,"ticked day")} without a recorded sale`:p.goal?(p.left?`${p.left} to go in ${plural(p.days,"day")}`:"Nothing left this month"):"Give a target to begin"}</small>${canPlanGoal(t)?ub(t.monthly_target?"Edit":"Set target",`goalEdit:${t.id}`,`s ${t.monthly_target?"":"p"}`):""}</footer></article>`;
}
const canPlanGoal=t=>isOwner()||(isManager()&&t.role==="employee"&&Number(t.id)!==Number(state.user.id));
function teamBoard(t){
  state.targetData=t;state.targetsMonth=planner.month;const people=t.team||[],P=people.map(pace),sum=k=>P.reduce((n,p)=>n+p[k],0),s=t.summary||{},showInc=isOwner()||canViewData("own-incentives");
  const top=`<div class="stats lead">${stat("Today",`${sum("now")} of ${sum("need")}`,"Sales by the whole team",sum("need")&&sum("now")>=sum("need")?"ok":"")}${stat("This month",`${s.monthly_completed||0} of ${s.monthly_goal||0}`,s.monthly_goal?`${Math.round((s.monthly_completed||0)/s.monthly_goal*100)}% complete`:"No targets yet","ok")}${stat("Need help",P.filter(p=>p.behind>0&&p.goal).length,"People behind their plan",P.some(p=>p.behind>0&&p.goal)?"warn":"")}${showInc&&!isOwner()?stat("I can earn",inr(s.estimated_incentive||0),"If I and my team meet every target","ok"):""}</div>`;
  const income=isOwner()&&num(s.estimated_income)?`<section class="card hero est"><div><span class="lab">If every target is met</span><strong class="big">${inr(s.estimated_income)}</strong><small>Tentative sales value, by today’s course prices</small></div><div class="stats">${stat("Made so far",inr(s.actual_income_estimate||0),"Value of the sales done","ok")}${stat("Still possible",inr(Math.max(0,num(s.estimated_income)-num(s.actual_income_estimate))),"From the sales left")}${stat("Incentive to pay",inr(s.estimated_incentive||0),"If everyone gets there")}</div>${meter(num(s.actual_income_estimate),num(s.estimated_income),"Tentative income")}</section>`:"";
  const bosses=people.filter(p=>p.role==="manager"),group=(title,note,list)=>list.length?`<section class="gg"><header><h3>${esc(title)}</h3><small>${esc(note)}</small></header><div class="gcs">${list.map(goalCard).join("")}</div></section>`:"";
  const line=l=>{const g=l.reduce((n,p)=>n+num(p.monthly_target),0),d=l.reduce((n,p)=>n+num(p.monthly_completed),0);return `${d} of ${g} sales`;};
  const under=b=>people.filter(p=>Number(p.manager_id)===Number(b.id));
  const body=isOwner()?bosses.map(b=>group(`${b.name}’s team`,line([b,...under(b)]),[b,...under(b)])).join("")+group("Works directly with you",line(people.filter(p=>p.role!=="manager"&&!bosses.some(b=>Number(b.id)===Number(p.manager_id)))),people.filter(p=>p.role!=="manager"&&!bosses.some(b=>Number(b.id)===Number(p.manager_id))))
    :group("My target",line(people.filter(p=>Number(p.id)===Number(state.user.id))),people.filter(p=>Number(p.id)===Number(state.user.id)))+group("My team",line(people.filter(p=>Number(p.id)!==Number(state.user.id))),people.filter(p=>Number(p.id)!==Number(state.user.id)));
  return `${top}${income}<div class="bar"><div class="row"><div class="mover">${iconBtn("left","Previous month",'data-u="planMonth:-1"')}<strong>${monthName(planner.month)}</strong>${iconBtn("right","Next month",'data-u="planMonth:1"')}</div>${seg("planView",PLAN_VIEWS,"team")}</div>${finder("[data-row]","Find a person")}</div>${people.length?body:none("No team members yet","Add a manager or employee first, then set their target here.",isOwner()?act("Add a person","new-user","p","plus"):"")}`;
}
{const quick=SCREENS.targets;
  SCREENS.targets={
    data(){planner.month=planner.month||thisMonth();return goal.id?[`/api/targets/person?user_id=${goal.id}&month=${planner.month}`,"/api/products"]:quick.data();},
    render(d){return goal.id?personPage(d[0],d[1]||[]):planner.view==="team"?teamBoard(d[0]):quick.render(d);},
    after(){if(goal.id||planner.view==="team"){editMath();incomeMath();wins(goal.id?[state.goal]:state.targetData?.team||[]);}else quick.after();}
  };}
SCREENS["my-goals"]={data(){goal.month=goal.month||thisMonth();return ["/api/targets/person?month="+goal.month,"/api/products"];},render([t,p]){return personPage(t,p||[]);},after(){incomeMath();wins([state.goal]);}};

/* ---------- One person's month ---------- */
function personPage(t,products){
  state.goal=t;keep("products",products);state.data.dashboard={...(state.data.dashboard||{}),targetCourses:{courses:t.course_targets||[]}};
  const e=goal.edit,D=allDays(t),inMonth=D.some(d=>d.date===today());if(!goal.day||!D.some(d=>d.date===goal.day))goal.day=inMonth?today():D[0]?.date;
  const p=pace(t),alone=state.page==="my-goals",name=t.self?"My target":t.person.name;
  const bar=`<div class="bar"><div class="row">${alone?"":ub("Team","goalBack","","left")}<div class="mover">${iconBtn("left","Previous month",`data-u="goalMonth:-1"`)}<strong>${monthName(t.month)}</strong>${iconBtn("right","Next month",`data-u="goalMonth:1"`)}</div></div><div class="row">${e?"":`${t.can_plan?ub(t.monthly_target?"Edit target":"Set target","goalStart","p","edit"):""}${t.self?act("Record a sale","new-sale","p","plus"):""}`}</div></div>`;
  if(e)return bar+editPage(t,products);
  const inc=t.earned,hope=t.person.role==="manager"?t.estimated_total_incentive||t.estimated_own_incentive:t.estimated_own_incentive;
  const hero=`<section class="card hero gh">${ring(p.done,p.goal,`${p.done}<small>of ${p.goal||"–"}</small>`,"xl")}<div class="gh-t"><span class="lab">${esc(name)}${t.assigned_by_name?` · set by ${esc(t.assigned_by_name)}`:""}</span><h2>${!p.goal?"No target for this month yet":p.done>=p.goal?"Target complete":inMonth?(p.need-p.now>0?`${plural(p.need-p.now,"sale")} to make today`:"Today is done"):`${p.left} to go`}</h2><p>${paceTag(p)} ${p.goal&&inMonth&&p.extra?`<small>Includes ${p.extra} a day to catch up</small>`:""}</p>${t.note?`<blockquote>${esc(t.note)}</blockquote>`:""}</div>
    <div class="stats">${stat("This week",p.week?p.week.target?`${p.week.completed} of ${p.week.target}`:p.week.completed:"–",p.week?.carry_in?`${p.week.carry_in} carried from last week`:"")}${stat("Left this month",p.left,inMonth?`${plural(p.days,"day")} remaining`:"")}${inc?stat("Incentive this month",inr(num(inc.own)+num(inc.team)),t.person.role==="manager"?`${inr(inc.own)} own, ${inr(inc.team)} team`:"From paid sales","ok"):""}${isOwner()&&num(t.estimated_income)?stat("Tentative income",inr(t.estimated_income),"Sales value at target"):hope&&!t.income?stat("If the target is met",inr(hope),"Estimated incentive"):""}</div></section>`;
  const courses=(t.course_targets||[]).length?card2("By course",`<ul class="list">${t.course_targets.map(c=>`<li class="li"><span class="li-main"><strong>${esc(c.name)}</strong>${meter(c.completed,c.target,c.name)}</span><span class="li-side"><b>${c.completed} of ${c.target}</b><small>${c.remaining?`${c.remaining} left`:"Complete"}</small></span>${c.estimated_incentive?`<span class="li-side wide"><b>${inr(c.estimated_incentive)}</b><small>incentive at target</small></span>`:""}</li>`).join("")}</ul>`):"";
  const more=[];if(t.calls_target)more.push(`<li class="li"><span class="li-main"><strong>Follow-up calls</strong>${meter(t.calls_done,t.calls_target)}</span><span class="li-side"><b>${t.calls_done} of ${t.calls_target}</b><small>logged this month</small></span></li>`);
  if(num(t.collect_target))more.push(`<li class="li"><span class="li-main"><strong>Money collected</strong>${meter(num(t.collected),num(t.collect_target))}</span><span class="li-side"><b>${inr(t.collected)}</b><small>of ${inr(t.collect_target)}</small></span></li>`);
  else if(t.collect_percent)more.push(`<li class="li"><span class="li-main"><strong>Money collected</strong>${meter(t.collect_percent,100)}</span><span class="li-side"><b>${Math.round(t.collect_percent)}%</b><small>of the goal</small></span></li>`);
  const hist=[...(t.history||[]),{month:t.month,goal:p.goal,done:p.done}],hm=Math.max(1,...hist.map(h=>Math.max(h.goal,h.done)));
  const past=hist.some(h=>h.goal||h.done)?card2("Month after month",`<div class="gm">${hist.map(h=>`<div><span><i style="--h:${h.goal/hm}"></i><b style="--h:${h.done/hm};--g:${grade(h.goal?h.done/h.goal:.5)}" class="${h.goal&&h.done>=h.goal?"full":""}"></b></span><strong>${h.done}${h.goal?`<em>/${h.goal}</em>`:""}</strong><small>${new Date(h.month+"-01T00:00:00").toLocaleDateString("en-IN",{month:"short"})}</small></div>`).join("")}</div>`):"";
  const people=inc?.people?.length?card2("Incentive from the team",`<ul class="cats">${inc.people.map(x=>`<li><span>${esc(x.name)}</span><span class="mtr plain" style="--p:${num(x.amount)/Math.max(1,num(inc.people[0].amount))}"></span><b>${inr(x.amount)}</b></li>`).join("")}</ul>`):"";
  return `${bar}${hero}${t.income?incomeCard(t):""}<div class="gx"><section class="card gcal"><header><h3>Day by day</h3><div class="key">${["done","part","miss","next"].map(k=>`<span class="k-${k}">${KIND[k]}</span>`).join("")}</div></header>${calendar(t)}</section><section class="card gday" data-goal-day>${dayPanel(t)}</section></div><div class="two">${courses}${more.length?card2("Calls and money",`<ul class="list">${more.join("")}</ul>`):""}${people}${past}</div>`;
}
function calendar(t,e){
  const D=allDays(t),lead=D.length?wd(D[0].date):0,now=today();let cells=`<span class="cw"></span>`.repeat(0);const out=[];
  t.weeks.forEach((w,wi)=>{
    const row=[];if(!wi)for(let i=0;i<lead;i++)row.push('<span class="dc void"></span>');
    for(const d of w.days){const n=new Date(d.date+"T00:00:00").getDate();
      if(e&&d.date>=now)row.push(`<div class="dc ed ${d.date===now?"is-now":""} ${e.off.includes(wd(d.date))?"off":""}"><small>${n}</small><input type="number" inputmode="numeric" min="0" max="1000" value="${e.days[d.date]||0}" data-gd="${d.date}" aria-label="${longDay(d.date)}"><span><button type="button" tabindex="-1" data-gs="-1" aria-label="Less">−</button><button type="button" tabindex="-1" data-gs="1" aria-label="More">+</button></span></div>`);
      else row.push(`<button type="button" style="--g:${grade(d.target?d.completed/d.target:d.completed?1:0)}" class="dc k-${dayKind(d)} ${d.date===now?"is-now":""} ${!e&&d.date===goal.day?"on":""}" data-u="goalDay:${d.date}" aria-label="${longDay(d.date)}: ${d.completed} of ${d.target}. ${KIND[dayKind(d)]}" ${e?"disabled":""}><small>${n}</small><b>${d.date>now?d.target||"":d.target?`${d.completed}<em>/${d.target}</em>`:d.completed||""}</b>${d.checked?ic("check"):""}</button>`);}
    while(row.length<7)row.push('<span class="dc void"></span>');
    const open=e&&w.days.some(d=>d.date>=now);
    out.push(`<div class="cr">${row.join("")}<div class="cs">${e&&open?`<input type="number" min="0" max="7000" value="${w.days.reduce((x,d)=>x+(e.days[d.date]||0),0)}" data-gw="${wi}" aria-label="Week ${wi+1} total"><small>week</small>`:w.base_target||w.completed?`<b>${w.completed}${w.base_target?`<em>/${w.base_target}</em>`:""}</b><small>week</small>`:""}</div></div>`);
  });
  return `${cells}<div class="cal"><div class="cr ch">${WD.map(d=>`<small>${d}</small>`).join("")}<small></small></div>${out.join("")}</div>`;
}
function dayPanel(t){
  const d=allDays(t).find(x=>x.date===goal.day);if(!d)return "";const k=dayKind(d),sales=t.sales?.[d.date]||[],told=t.reported?.[d.date]||[],check=t.checks?.[d.date],past=d.date<=today(),short=Math.max(0,d.target-d.completed),cash=num(t.cash_by_day?.[d.date]);
  return `<header><div><h3>${longDay(d.date)}</h3></div>${tag(KIND[k],k==="done"?"ok":k==="miss"||k==="part"?"warn":k==="now"?"info":"")}</header>
  <div class="gd-n">${ring(d.completed,d.target,`${d.completed}<small>of ${d.target}</small>`,"lg")}<div><strong>${!d.target?(d.completed?"Extra sales today":"No target on this day"):!past?`${plural(d.target,"sale")} planned`:short?`${plural(short,"sale")} short`:"Target reached"}</strong>${d.calls?`<small>${plural(d.calls,"follow-up call")} logged</small>`:""}${cash?`<small>${inr(cash)} collected</small>`:""}</div></div>
  ${sales.length||told.length?`<ul class="list">${sales.map(s=>`<li class="li">${face(s.student)}<span class="li-main">${student(s.customer_id,s.student)}<small>${esc(s.courses)}</small></span>${tag(s.stage==="admitted"?"Admitted":"Booked","ok")}</li>`).join("")}${told.map(s=>`<li class="li">${face(s.student)}<span class="li-main"><strong>${esc(s.student)}</strong><small>${esc(s.courses)}</small></span>${tag("Not recorded yet","warn")}</li>`).join("")}</ul>`:past?`<p class="hint">No sale on this day.</p>`:""}
  ${t.self&&past?`<div class="gd-a">${check?`<div class="ticked">${ic("check")}<span><strong>You marked this day done</strong>${check.note?`<small>${esc(check.note)}</small>`:""}</span>${ub("Undo","goalUntick","s")}</div>${short?`<p class="bad">${plural(short,"sale")} still not recorded. Only recorded sales count for the target and incentive.</p>`:""}`:`<label>Note for yourself<input type="text" maxlength="300" data-goal-note placeholder="Optional"></label>${ub("Mark this day done","goalTick","p","check")}`}
    <div class="row">${act("Record a sale","new-sale","s","plus")}${(t.course_targets||[]).length?`<select data-goal-told aria-label="Report a converted student"><option value="">Report a converted student</option>${t.course_targets.map(c=>`<option value="${c.product_id}">${esc(c.name)}</option>`).join("")}</select>`:""}</div></div>`
  :check?`<div class="ticked">${ic("check")}<span><strong>${esc(t.person.name.split(" ")[0])} marked this day done</strong>${check.note?`<small>${esc(check.note)}</small>`:""}</span></div>${short?`<p class="bad">${plural(short,"sale")} not recorded for this day.</p>`:""}`:""}`;
}

/* ---------- Tentative income and a goal of your own ---------- */
function incomeCard(t){
  const I=t.income,lead=t.person.role==="manager",C=I.courses.filter(c=>num(c.per_sale)>0),open=t.month>=thisMonth(),now=num(I.now)+num(I.team_now),given=num(I.target)+num(I.team_target),mine=C.some(c=>c.own_goal);
  if(!C.length)return "";const who=t.self?"I":t.person.name.split(" ")[0];
  return `<section class="card inc"><header><div><h3>${t.self?"What I can earn":`What ${esc(who)} can earn`} this month</h3><small>Tentative incentive at full course price. It is paid as students pay their fees.</small></div>${mine&&!t.self?tag(`Own goal: ${t.own_goal} sales`,"info"):""}</header>
  <div class="ladder" data-ladder style="--g:${grade(given?now/given:0)}"><i></i>${given?`<u class="t-given"></u>`:""}<u class="t-own" ${mine?"":"hidden"}></u><span class="now"><b data-inc-now>${inr(now)}</b><small>From sales already made</small></span>${given?`<span class="given"><b>${inr(given)}</b><small>If the given target is met</small></span>`:""}<span class="own" ${mine?"":"hidden"}><b data-inc-own></b><small>${t.self?"If I reach my own goal":"At the goal they chose"}</small></span></div>
  ${lead?`<p class="hint">${inr(I.team_now||0)} of this comes from the team so far${num(I.team_target)?`, ${inr(I.team_target)} if every employee meets the target`:""}.</p>`:""}
  ${t.self&&open?`<div class="mygoal"><div><h4>My own goal</h4><small>Choose how many sales you want. Your ${lead?"owner":"manager"} can see it.</small></div><ul>${C.map(c=>`<li><span><strong>${esc(c.name)}</strong><small>${inr(c.per_sale)} each sale${c.sold?` · ${c.sold} done`:""}</small></span><span class="nbx"><button type="button" tabindex="-1" data-ms="-1" aria-label="Less">−</button><input type="number" inputmode="numeric" min="0" max="1000" value="${c.own_goal||0}" data-mg="${c.product_id}" data-per="${num(c.per_sale)}" data-sold="${c.sold}" aria-label="My goal for ${esc(c.name)}"><button type="button" tabindex="-1" data-ms="1" aria-label="More">+</button></span></li>`).join("")}</ul><footer><p data-mg-line></p>${ub("Save my goal","goalMine","p","check")}</footer></div>`:C.some(c=>c.own_goal)?`<div hidden>${C.map(c=>`<input data-mg="${c.product_id}" data-per="${num(c.per_sale)}" data-sold="${c.sold}" value="${c.own_goal||0}">`).join("")}</div>`:""}</section>`;
}
let incomeShown=0,incomeTick=0;
function incomeMath(move){
  if(!move)goal.mine=false;
  const L=$("[data-ladder]"),t=state.goal;if(!L||!t?.income)return;const f=$$("[data-mg]"),I=t.income,now=num(I.now)+num(I.team_now),given=num(I.target)+num(I.team_target),sales=f.reduce((n,i)=>n+num(i.value),0);
  const own=sales?Math.round(f.reduce((n,i)=>n+Math.max(num(i.value),num(i.dataset.sold))*num(i.dataset.per),0)+Math.max(num(I.team_now),num(I.team_target))):0,top=Math.max(now,given,own,1);
  L.style.setProperty("--now",now/top);L.style.setProperty("--given",given/top);L.style.setProperty("--own",own/top);L.style.setProperty("--g",grade(now/Math.max(1,own||given)));const o=$(".own",L);o.hidden=!sales;$(".t-own",L).hidden=!sales;
  const out=$("[data-inc-own]");cancelAnimationFrame(incomeTick);if(!move||!prefs.motion){out.textContent=inr(own);incomeShown=own;}else{const from=incomeShown,t0=performance.now(),step=n=>{const p=Math.min(1,(n-t0)/420),v=Math.round(from+(own-from)*(1-(1-p)**3));incomeShown=v;out.textContent=inr(v);if(p<1)incomeTick=requestAnimationFrame(step);};incomeTick=requestAnimationFrame(step);}
  const line=$("[data-mg-line]");if(line){const more=own-Math.max(given,now),left=f.reduce((n,i)=>n+Math.max(0,num(i.value)-num(i.dataset.sold)),0),D=Math.max(1,allDays(t).filter(d=>d.date>=today()&&wd(d.date)!==6).length);line.innerHTML=!sales?"Set a number and see what it can bring you.":`<b>${plural(sales,"sale")}</b>${left?`, ${left} to go, about ${D/left>=1.5?`1 every ${Math.max(1,Math.round(D/left))} days`:`${Math.ceil(left/D)} a day`}`:""}${more>0&&given?` · <b class="good">${inr(more)} more</b> than the given target`:""}`;}
}
document.addEventListener("input",e=>{if(e.target.matches?.("[data-mg]")){goal.mine=true;incomeMath(true);}});
document.addEventListener("focusin",e=>{if(e.target.matches?.("[data-mg]"))e.target.select();});
document.addEventListener("click",e=>{const b=e.target.closest("[data-ms]");if(!b)return;const i=$("input",b.parentElement);i.value=Math.max(0,num(i.value)+Number(b.dataset.ms));goal.mine=true;incomeMath(true);});
ACT.goalMine=async(_a,b)=>{b.disabled=true;try{const r=await post("/api/targets/self-goal",{month:state.goal.month,courses:$$("[data-mg]").map(i=>({product_id:Number(i.dataset.mg),target:Math.round(num(i.value))}))});goal.mine=false;toast(r.total?`Your goal is set: ${plural(r.total,"sale")}. Go for it!`:"Your own goal is cleared");await redraw(true);}catch(e){toast(e.message,true);b.disabled=false;}};

/* ---------- Winning ----------
   When a day, a month or your own goal is met, the whole screen celebrates once: bars rise like an equaliser,
   sparks fly, and every graph on the page runs a wave from red to green. */
const wonBefore=()=>{try{return JSON.parse(localStorage.getItem("offtune-won")||"{}");}catch{return {};}};
function wins(list){
  const seen=wonBefore(),uid=state.user?.id;let level=0,text="",small="";
  for(const t of list){if(!t)continue;const p=pace(t),id=t.person?.id||t.id,me=Number(id)===Number(uid),name=(t.person?.name||t.name||"").split(" ")[0],m=t.month||planner.month,K=k=>`${uid}:${id}:${k}`,mark=(k,l,a,b)=>{if(seen[K(k)])return;seen[K(k)]=1;if(l>level){level=l;text=a;small=b;}};
    if(p.goal&&p.done>=p.goal)mark(m,3,me?"Target complete!":`${name} completed the target!`,`${p.done} of ${p.goal} sales in ${monthName(m)}`);
    const mine=(t.income?.courses||[]).filter(c=>num(c.own_goal)),own=mine.reduce((n,c)=>n+num(c.own_goal),0),sold=mine.reduce((n,c)=>n+num(c.sold),0);if(me&&own&&sold>=own)mark(`${m}:own${own}`,4,"You reached your own goal!",`${plural(sold,"sale")} in ${monthName(m)}`);
    if(p.me&&p.me.target&&p.now>=p.me.target)mark(p.me.date,me?2:1,me?"Today’s target is done!":"",me?`${p.now} of ${p.me.target} sales today`:"");}
  if(!level)return;try{const k=Object.keys(seen);if(k.length>400)k.slice(0,200).forEach(x=>delete seen[x]);localStorage.setItem("offtune-won",JSON.stringify(seen));}catch{}
  if(level>1)party(text,small,level);
}
function party(text,small,level=3){
  const calm=!prefs.motion||matchMedia("(prefers-reduced-motion:reduce)").matches;$("#party")?.remove();const n=document.createElement("div");n.id="party";n.setAttribute("role","status");n.innerHTML=`<canvas></canvas><div><span class="dex-m" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><strong>${esc(text)}</strong><small>${esc(small)}</small></div>`;document.body.append(n);
  const end=()=>{n.classList.add("bye");setTimeout(()=>n.remove(),420);};n.onclick=end;const root=$("#content");
  if(calm){setTimeout(end,3200);return;}
  root.classList.remove("win");void root.offsetWidth;root.classList.add("win");setTimeout(()=>root.classList.remove("win"),3600);
  const c=$("canvas",n),g=c.getContext("2d"),d=Math.min(1.5,devicePixelRatio||1),W=innerWidth,H=innerHeight;c.width=W*d;c.height=H*d;g.scale(d,d);const N=Math.round(W/22),big=level>2,hue=[prefs.accent,"#ff6b35","#ffb020","#a3d94a","#2fce8b","#6f8bff"],S=[];
  const burst=(x,y,k)=>{for(let i=0;i<k;i++){const a=Math.random()*6.283,v=3+Math.random()*9;S.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-3,r:2+Math.random()*4,c:hue[i%6],l:1,s:Math.random()*6});}};
  burst(W/2,H*.42,big?120:60);const later=big?[[380,W*.22,H*.36],[640,W*.78,H*.34],[980,W*.5,H*.24],[1380,W*.32,H*.5],[1600,W*.7,H*.5]]:[[420,W*.35,H*.4],[640,W*.65,H*.4]];const t0=performance.now(),life=big?3500:2300;
  const frame=t=>{const e=t-t0;if(e>life||!n.isConnected){g.clearRect(0,0,W,H);end();return;}requestAnimationFrame(frame);g.clearRect(0,0,W,H);
    while(later.length&&e>later[0][0]){const [,x,y]=later.shift();burst(x,y,big?70:40);}
    const amp=Math.min(1,e/500)*Math.min(1,Math.max(0,(life-e)/900));for(let i=0;i<N;i++){const h=(.16+.84*Math.abs(Math.sin(e/330+i*.55)*Math.cos(e/510+i*.21)))*H*(big?.36:.2)*amp,x=i*22+3;g.fillStyle=grade(Math.min(1,e/1500)*(.35+.65*i/N));g.globalAlpha=.55;for(let y=0;y<h;y+=10)g.fillRect(x,H-y-7,16,7);}
    g.globalAlpha=1;for(const p of S){p.x+=p.vx;p.y+=p.vy;p.vy+=.17;p.vx*=.985;p.s+=.2;p.l-=.0095;if(p.l<=0)continue;g.globalAlpha=Math.min(1,p.l*1.6);g.fillStyle=p.c;g.save();g.translate(p.x,p.y);g.rotate(p.s);g.fillRect(-p.r,-p.r*.6,p.r*2,p.r*1.2);g.restore();}g.globalAlpha=1;};
  requestAnimationFrame(frame);
}

/* ---------- Setting a target ---------- */
function startEdit(t){
  const days={};allDays(t).forEach(d=>days[d.date]=d.target);
  goal.edit={id:t.person.id,changed:false,touched:!!t.monthly_target,courses:Object.fromEntries((t.course_targets||[]).map(c=>[c.product_id,c.target])),total:num(t.monthly_target),days,off:[6],calls:t.calls_target||0,collect:num(t.collect_target)||"",note:t.note||"",others:[],locked:t.month_locked};
}
const editTotal=()=>{const e=goal.edit,c=Object.values(e.courses).reduce((a,b)=>a+b,0);return c||e.total;};
const editDone=t=>t.month===thisMonth()?num(t.monthly_completed):0;
function spread(front){
  const e=goal.edit,t=state.goal,now=today(),all=allDays(t).filter(d=>d.date>=now),made=all.find(d=>d.date===now)?.completed||0,D=made?all.filter(d=>d.date>now):all,work=D.filter(d=>!e.off.includes(wd(d.date))),W=work.length?work:D,n=Math.max(0,editTotal()-editDone(t));
  D.forEach(d=>e.days[d.date]=0);if(made)e.days[now]=made;                                          // today already has sales: plan the rest
  if(!W.length)return;
  for(let i=0;i<n;i++){const at=front||n>=W.length?i%W.length:n===1?Math.floor(W.length/2):Math.round(i*(W.length-1)/(n-1));e.days[W[at].date]++;}
}
function editPage(t,products){
  const e=goal.edit,live=products.filter(p=>p.active&&p.product_type==="course"),mate=(state.targetData?.team||[]).filter(p=>Number(p.id)!==Number(e.id)&&canPlanGoal(p));
  const step=(attr,v,label,off)=>off?`<b class="pv">${v}</b>`:`<span class="nbx"><button type="button" tabindex="-1" data-gs="-1" aria-label="Less">−</button><input type="number" inputmode="numeric" min="0" max="1000" value="${v}" ${attr} aria-label="${esc(label)}"><button type="button" tabindex="-1" data-gs="1" aria-label="More">+</button></span>`;
  return `<div class="ge"><section class="card gform"><header><h3>${esc(t.person.name)}</h3>${e.locked?"":ub("Copy last month","goalCopy","s")}</header>
    ${e.locked?`<p class="hint">The owner set the month goal. You can plan the days, calls and note.</p>`:""}
    <h4 class="step"><i>1</i>How many sales?</h4><ul class="gl">${live.map(c=>`<li><span>${esc(c.name)}</span>${step(`data-gc="${c.id}"`,e.courses[c.id]||0,c.name,e.locked)}</li>`).join("")}<li class="sum"><span>Total for the month${Object.values(e.courses).some(Boolean)?"":"<small>Any course</small>"}</span><b data-g-total></b>${Object.values(e.courses).some(Boolean)||e.locked?"":step("data-gt",e.total,"Month total")}</li></ul>
    <h4 class="step"><i>2</i>Also this month</h4><div class="form-grid"><label>Follow-up calls<input type="number" min="0" max="5000" data-gf="calls" value="${e.calls||""}" placeholder="0"></label>${isOwner()?`<label>Money to collect (₹)<input type="number" min="0" data-gf="collect" value="${e.collect}" placeholder="0"></label>`:""}<label class="full-row">Message to ${esc(t.person.name.split(" ")[0])}<textarea rows="2" maxlength="600" data-gf="note" placeholder="Optional">${esc(e.note)}</textarea></label></div>
    ${mate.length&&!e.locked?`<h4 class="step"><i>3</i>Give the same target to</h4><div class="picks">${mate.map(p=>`<button type="button" class="pick ${e.others.includes(p.id)?"on":""}" data-u="goalAlso:${p.id}" aria-pressed="${e.others.includes(p.id)}">${esc(p.name)}</button>`).join("")}</div>${e.others.length?`<p class="hint">Their days are shared out automatically.</p>`:""}`:""}</section>
  <section class="card gcal"><header><h3>Plan the days</h3><div class="row">${ub("Share evenly","goalSpread:even","s")}${ub("More at the start","goalSpread:front","s")}${ub("Clear","goalSpread:clear","s g")}</div></header>
    <div class="offs"><small>Days off</small>${WD.map((d,i)=>`<button type="button" class="pick ${e.off.includes(i)?"on":""}" data-u="goalOff:${i}" aria-pressed="${e.off.includes(i)}">${d}</button>`).join("")}</div>${calendar(t,e)}<p class="ghint" data-g-hint></p></section></div>
  <div class="save"><span data-g-line></span>${ub("Cancel","goalCancel","g")}${ub("Save target","goalSave","p","check")}</div>`;
}
/* Keeps every total on the page right while numbers change, without redrawing the inputs. */
function editMath(){
  const e=goal.edit,t=state.goal;if(!e||!t||!$("[data-g-line]"))return;const now=today(),total=editTotal(),done=editDone(t),left=Math.max(0,total-done),planned=allDays(t).filter(d=>d.date>=now).reduce((n,d)=>n+Math.max(0,(e.days[d.date]||0)-(d.date===now?d.completed:0)),0);
  $("[data-g-total]").textContent=total;t.weeks.forEach((w,i)=>{const n=$(`[data-gw="${i}"]`);if(n&&n!==document.activeElement)n.value=w.days.reduce((x,d)=>x+(e.days[d.date]||0),0);});
  const gap=left-planned,inc=(state.products||[]).reduce((n,p)=>n+(e.courses[p.id]||0)*num(p.price)*(t.person.role==="manager"?num(p.commission_rate):Math.min(num(state.incentiveRules?.rep_rate??2),num(p.commission_rate)))/100,0);
  $("[data-g-line]").innerHTML=`<b>${total}</b> this month${done?`, ${done} done`:""} · <b class="${gap?"chg":""}">${planned}</b> still to come${inc&&(isOwner()||canViewData("team-incentives"))?` · ${inr(Math.round(inc))} incentive`:""}`;
  const worth=(state.products||[]).reduce((n,p)=>n+(e.courses[p.id]||0)*num(p.price),0);if(worth&&isOwner())$("[data-g-line]").insertAdjacentHTML("beforeend",` · <b>${inr(worth)}</b> tentative income`);const h=$("[data-g-hint]");h.className="ghint "+(gap?"warn":"ok");h.textContent=!total?"Choose the number of sales, or type into the days.":gap>0?`${plural(gap,"sale")} not placed on a day yet.`:gap<0?`${-gap} more than the month goal.`:"Every sale has a day.";
  $$("[data-gd]").forEach(i=>i.closest(".dc").classList.toggle("has",num(i.value)>0));
}
function redrawEdit(){const y=scrollY;$("#content").innerHTML=personPage(state.goal,state.products||[]);scrollTo(0,y);editMath();}
function goalInput(i){
  const e=goal.edit;if(!e)return;const v=Math.max(0,Math.min(7000,Math.round(num(i.value))));e.changed=true;
  if(i.dataset.gc!==undefined){const had=Object.values(e.courses).some(Boolean);if(v)e.courses[i.dataset.gc]=v;else delete e.courses[i.dataset.gc];const has=Object.values(e.courses).some(Boolean);if(!has&&had)e.total=0;fresh();if(had!==has){redrawEdit();const n=$(`[data-gc="${i.dataset.gc}"]`);n?.focus();}}
  else if(i.dataset.gt!==undefined){e.total=v;fresh();}
  else if(i.dataset.gd){const was=e.days[i.dataset.gd]||0;e.days[i.dataset.gd]=v;e.touched=true;if(!Object.values(e.courses).some(Boolean)&&!e.locked){e.total=Math.max(0,e.total+v-was);const n=$("[data-gt]");if(n)n.value=e.total;}}
  else if(i.dataset.gw!==undefined){const w=state.goal.weeks[Number(i.dataset.gw)],D=w.days.filter(d=>d.date>=today()),W=D.filter(d=>!e.off.includes(wd(d.date))),use=W.length?W:D,was=w.days.reduce((x,d)=>x+(e.days[d.date]||0),0),fixed=w.days.filter(d=>d.date<today()).reduce((x,d)=>x+(e.days[d.date]||0),0),n=Math.max(0,v-fixed);D.forEach(d=>e.days[d.date]=0);use.forEach((d,k)=>e.days[d.date]=Math.floor(n/use.length)+(k<n%use.length?1:0));e.touched=true;if(!Object.values(e.courses).some(Boolean)&&!e.locked){e.total=Math.max(0,e.total+n+fixed-was);const g=$("[data-gt]");if(g)g.value=e.total;}paintDays();}
  else if(i.dataset.gf)e[i.dataset.gf]=i.dataset.gf==="note"?i.value:i.dataset.gf==="collect"?Math.max(0,num(i.value)):Math.min(5000,v);
  editMath();
  function fresh(){if(!e.touched||e.auto){spread();e.auto=true;paintDays();}}
}
const paintDays=()=>$$("[data-gd]").forEach(n=>{if(n!==document.activeElement)n.value=goal.edit.days[n.dataset.gd]||0;});
document.addEventListener("input",x=>{if(x.target.matches?.("[data-gc],[data-gt],[data-gd],[data-gw],[data-gf]"))goalInput(x.target);});
document.addEventListener("focusin",x=>{if(x.target.matches?.("[data-gc],[data-gt],[data-gd],[data-gw]"))x.target.select();});
document.addEventListener("click",x=>{const b=x.target.closest("[data-gs]");if(!b)return;const i=$("input",b.closest(".nbx,.dc"));i.value=Math.max(0,num(i.value)+Number(b.dataset.gs));goalInput(i);});
document.addEventListener("keydown",x=>{if((x.key==="Enter"||x.key===" ")&&x.target.matches?.(".gc")){x.preventDefault();ACT.goalOpen(x.target.dataset.u.split(":")[1]);}});
document.addEventListener("change",x=>{const s=x.target;if(s.matches?.("[data-goal-told]")&&s.value){openTargetConversion(Number(s.value));const f=$("#modal-form [name=converted_on]");if(f)f.value=goal.day;s.value="";}});
Object.assign(ACT,{
  goalOpen:id=>{const go=()=>{goal.id=Number(id);goal.day=null;goal.edit=null;scrollTo(0,0);redraw();};state.page==="targets"?go():navigate("targets").then(go);},
  goalEdit:async id=>{if(state.page!=="targets")await navigate("targets");goal.id=Number(id);goal.day=null;goal.edit=null;await redraw();if(state.goal?.can_plan){startEdit(state.goal);if(!goal.edit.touched)goal.edit.auto=true;redrawEdit();scrollTo(0,0);}},
  goalStart:()=>{startEdit(state.goal);if(!goal.edit.touched)goal.edit.auto=true;redrawEdit();scrollTo(0,0);},
  goalBack:()=>{if(goal.edit?.changed&&!confirm("Leave without saving this target?"))return;goal.id=null;goal.edit=null;redraw();},
  goalCancel:()=>{goal.edit=null;redraw();},
  goalMonth:d=>{if(goal.edit?.changed&&!confirm("Leave without saving this target?"))return;goal.edit=null;goal.day=null;const k=state.page==="my-goals"?goal:planner;k.month=addMonthsIso(k.month+"-01",Number(d)).slice(0,7);planner.week="";redraw();},
  goalDay:d=>{goal.day=d;$$(".gcal .dc").forEach(n=>n.classList.toggle("on",n.dataset.u==="goalDay:"+d));const n=$("[data-goal-day]");if(n){n.innerHTML=dayPanel(state.goal);n.classList.remove("in");void n.offsetWidth;n.classList.add("in");if(innerWidth<=900)n.scrollIntoView({behavior:prefs.motion?"smooth":"auto",block:"nearest"});}},
  goalTick:async()=>{try{await post("/api/targets/day-check",{day:goal.day,done:true,note:$("[data-goal-note]")?.value||""});toast("Marked done");const d=allDays(state.goal).find(x=>x.date===goal.day),met=d&&d.completed>=d.target&&d.target;await redraw(true);if(met)cheer();}catch(e){toast(e.message,true);}},
  goalUntick:async()=>{try{await post("/api/targets/day-check",{day:goal.day,done:false});await redraw(true);}catch(e){toast(e.message,true);}},
  goalSpread:k=>{const e=goal.edit;e.changed=e.touched=true;e.auto=false;if(k==="clear")Object.keys(e.days).forEach(d=>{if(d>=today())e.days[d]=0;});else spread(k==="front");redrawEdit();},
  goalOff:i=>{const e=goal.edit,n=Number(i);e.off=e.off.includes(n)?e.off.filter(x=>x!==n):[...e.off,n];if(e.off.length>6)e.off=e.off.filter(x=>x!==n);e.changed=true;spread();redrawEdit();},
  goalAlso:id=>{const e=goal.edit,n=Number(id);e.others=e.others.includes(n)?e.others.filter(x=>x!==n):[...e.others,n];e.changed=true;redrawEdit();},
  goalCopy:async()=>{const m=addMonthsIso(state.goal.month+"-01",-1).slice(0,7);try{const o=await api(`/api/targets/person?user_id=${goal.edit.id}&month=${m}`);if(!num(o.monthly_target)){toast(`No target in ${monthName(m)}`,true);return;}const e=goal.edit,live=new Set((state.products||[]).filter(p=>p.active).map(p=>Number(p.id)));e.courses=Object.fromEntries((o.course_targets||[]).filter(c=>live.has(Number(c.product_id))).map(c=>[c.product_id,c.target]));e.total=num(o.monthly_target);e.calls=o.calls_target||0;if(isOwner())e.collect=num(o.collect_target)||"";e.note=o.note||"";e.changed=true;spread();redrawEdit();toast(`Copied from ${monthName(m)}`);}catch(x){toast(x.message,true);}},
  goalSave:async(_a,b)=>{const e=goal.edit,t=state.goal,has=Object.values(e.courses).some(Boolean),base={month:t.month,days_off:e.off,calls:num(e.calls),note:e.note,...(isOwner()?{collect:num(e.collect)}:{}),...(has?{courses:Object.entries(e.courses).map(([id,n])=>({product_id:Number(id),target:n}))}:{total:e.total})};
    b.disabled=true;const failed=[];try{await post("/api/targets/full",{...base,user_id:e.id,days:e.days});}catch(x){toast(x.message,true);b.disabled=false;return;}
    for(const id of e.others)try{await post("/api/targets/full",{...base,user_id:id});}catch(x){failed.push(`${(state.targetData?.team||[]).find(p=>Number(p.id)===id)?.name||"Someone"}: ${x.message}`);}
    goal.edit=null;toast(failed.length?failed[0]:e.others.length?`Saved for ${plural(e.others.length+1,"person","people")}. They have been told.`:`Saved. ${t.person.name.split(" ")[0]} has been told.`,failed.length>0);await navigate("targets");}
});
/* A short burst when a day's target is really met. */
function cheer(){
  if(!prefs.motion||matchMedia("(prefers-reduced-motion:reduce)").matches)return;const c=$(".gd-n .ring")?.getBoundingClientRect();if(!c)return;const n=document.createElement("div");n.className="cheer";n.style.left=c.left+c.width/2+"px";n.style.top=c.top+c.height/2+"px";
  n.innerHTML=Array.from({length:26},(_,i)=>{const a=i/26*6.283,r=70+Math.random()*90;return `<i style="--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r}px;--d:${Math.random()*.12}s"></i>`;}).join("");document.body.append(n);setTimeout(()=>n.remove(),1300);
}
