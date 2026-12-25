/* OFFTune Business Desk · Invoices: made with every sale, sent in one tap, paid or still due, all from one place. */
"use strict";
const INV_TEXT={bn:(i,u)=>num(i.balance)>0?`Hi ${i.customer}, OFFTune theke bolchi. Apnar invoice ${i.invoice_no} ready. Mot ${inr(i.total)}, peyechi ${inr(i.received)}, baki ${inr(i.balance)}.\nEkhane dekhun: ${u}\nDhonnobad!`:`Hi ${i.customer}, apnar payment peye gechi. Invoice ${i.invoice_no} puro paid (${inr(i.total)}).\nEkhane dekhun: ${u}\nDhonnobad!`,
  hi:(i,u)=>num(i.balance)>0?`Hi ${i.customer}, OFFTune se. Aapka invoice ${i.invoice_no} ready hai. Total ${inr(i.total)}, mila ${inr(i.received)}, baaki ${inr(i.balance)}.\nYahan dekhiye: ${u}\nThank you!`:`Hi ${i.customer}, aapka payment mil gaya. Invoice ${i.invoice_no} fully paid hai (${inr(i.total)}).\nYahan dekhiye: ${u}\nThank you!`,
  en:(i,u)=>num(i.balance)>0?`Hi ${i.customer}, your OFFTune invoice ${i.invoice_no} is ready. Total ${inr(i.total)}, received ${inr(i.received)}, balance ${inr(i.balance)}.\nView it here: ${u}\nThank you!`:`Hi ${i.customer}, we have received your payment. Invoice ${i.invoice_no} is fully paid (${inr(i.total)}).\nView it here: ${u}\nThank you!`};
const invPay=i=>i.settled||num(i.balance)<=0&&i.balance!==undefined?["Paid","ok"]:num(i.received)>0?["Part paid","info"]:["Due","warn"];
const invSent=i=>i.sent_at?`Sent ${dShort(i.sent_at)}${i.sent_via==="whatsapp"?" on WhatsApp":i.sent_via==="email"?" by email":""}`:i.status==="void"?"Cancelled":"Not sent yet";
/* The window opens at once, inside the tap, so the browser does not block it. It gets its address when the link is ready. */
async function sendInvoiceNow(id,via){
  const w=via==="whatsapp"?window.open("about:blank","_blank"):null;
  try{
    const r=await post("/api/invoices/send",{invoice_id:Number(id),via}),url=location.origin+r.path,text=(INV_TEXT[prefs.wa]||INV_TEXT.bn)(r,url);
    if(via==="whatsapp"){const to=waLink(r.phone,text)||`https://wa.me/?text=${encodeURIComponent(text)}`;if(w){w.opener=null;w.location.href=to;}else location.href=to;toast(r.phone?`WhatsApp is open for ${r.customer}. Press send there.`:"No phone number saved. Choose the student in WhatsApp.");}
    else if(via==="email"){location.href=`mailto:${encodeURIComponent(r.email||"")}?subject=${encodeURIComponent(`Invoice ${r.invoice_no} from ${state.settings?.business_name||"OFFTune"}`)}&body=${encodeURIComponent(text)}`;toast(r.email?`Your mail app is open for ${r.customer}.`:"No email saved. Type it in your mail app.");}
    else{try{await navigator.clipboard.writeText(url);toast("Invoice link copied");}catch{openModal("Invoice link",`<label>Copy this link<input readonly value="${esc(url)}" onfocus="this.select()"></label>`,null);return;}}
    if(state.page==="invoices"&&!$("#modal-root").children.length)redraw(true);
    $("[data-inv-sent]")&&($("[data-inv-sent]").textContent="Sent just now");
  }catch(e){w?.close();toast(e.message,true);}
}
const sendRow=(i,big="")=>`${ub("Send on WhatsApp",`invSend:${i.id},whatsapp`,"p"+big,"chat")}${ub("Email",`invSend:${i.id},email`,big,"mail")}${ub("Copy link",`invSend:${i.id},link`,big)}${act("Print or PDF",`print-invoice:${i.id}`,big,"print")}`;
ACT.invSend=a=>{const [id,via]=a.split(",");sendInvoiceNow(id,via);};
async function paintInvoice(f){try{const [p]=await need([`/api/invoices/${f.dataset.inv}/preview`],{fresh:true});if(f.isConnected){f.srcdoc=p.html;f.onload=()=>{f.style.height=Math.max(480,f.contentDocument.documentElement.scrollHeight)+"px";};}}catch(e){f.replaceWith(Object.assign(document.createElement("div"),{className:"none",textContent:e.message}));}}
/* Straight after a sale or a payment: see it, then send it. */
async function invoiceReady(orderId,title){
  if(!allowed("invoices")||!canViewData("invoice-values"))return;
  const list=await api("/api/invoices").catch(()=>[]),i=list.find(x=>Number(x.order_id)===Number(orderId)&&x.invoice_kind!=="installment"&&x.status!=="void");if(!i||$("#modal-root").children.length)return;
  const [l,t]=invPay(i);openModal(title,`<div class="inv-ok"><div><strong>${esc(i.customer)}</strong><small>${esc(i.invoice_no)} · <span data-inv-sent>${invSent(i)}</span></small></div>${tag(l,t)}<div class="inv-sum"><span><small>Total</small><b>${inr(i.total)}</b></span><span><small>Received</small><b class="good">${inr(i.received)}</b></span><span><small>Left</small><b>${inr(i.balance)}</b></span></div></div><div class="row inv-do">${sendRow(i)}</div><iframe class="paper" title="Invoice ${esc(i.invoice_no)}" sandbox="allow-same-origin" data-inv="${i.id}"></iframe>`,null);
  $(".modal").classList.add("wide");paintInvoice($(".modal iframe[data-inv]"));
}
ACT.invReady=a=>{$("#snack")?.remove();const k=a.indexOf(",");invoiceReady(a.slice(0,k),a.slice(k+1));};
function snack(text,label,u){$("#snack")?.remove();const n=document.createElement("div");n.id="snack";n.setAttribute("role","status");n.innerHTML=`${ic("check")}<span>${esc(text)}</span>${ub(label,u,"s p")}${iconBtn("x","Close",'data-u="snackOff"')}`;document.body.append(n);clearTimeout(snack.t);snack.t=setTimeout(()=>n.remove(),12000);}
ACT.snackOff=()=>$("#snack")?.remove();
document.addEventListener("desk:saved",e=>{const {path,data,body}=e.detail;if(!allowed("invoices")||!canViewData("invoice-values"))return;
  if(path==="/api/orders"&&data?.id){let tries=0;const go=()=>$("#modal-root").children.length&&tries++<30?setTimeout(go,150):invoiceReady(data.id,"Sale saved. The invoice is ready");setTimeout(go,700);}
  if(path==="/api/payments"){let b={};try{b=JSON.parse(body);}catch{}if(b.order_id&&b.payment_type!=="refund")setTimeout(()=>snack("Payment saved everywhere: finance, outstanding and invoice.","Send receipt",`invReady:${b.order_id},Payment saved. Send the receipt`),900);}});

SCREENS.invoices={
  data:()=>["/api/invoices","/api/orders",isEmployee()?null:"/api/invoice/template","/api/installments"],
  render([inv,orders,tpl,ins]){
    state.invoices=inv;keep("orders",orders);keep("installments",ins);if(tpl)state.settings={...state.settings,...tpl};
    const manage=!isEmployee(),see=canViewData("invoice-values"),main=inv.filter(i=>i.invoice_kind!=="installment"&&i.status!=="void");
    const tabs=`<div class="bar"><div class="row">${manage?seg("invTab",[["list","Invoices"],["auto","Automatic reminders"]],ui.invTab):`<strong>${plural(inv.length,"invoice")}</strong>`}</div><div class="row">${manage?act("Change design","customize-invoice","","edit"):""}${act("New invoice","new-invoice","p","plus")}</div></div>`;
    if(ui.invTab==="auto"&&manage)return `${tabs}<div class="legacy" data-auto><div class="sk"><i></i><i></i><b></b></div></div>`;
    const F={all:()=>true,draft:i=>!i.sent_at&&i.status!=="sent"&&i.status!=="void",due:i=>!i.settled&&i.status!=="void",paid:i=>i.settled&&i.status!=="void",emi:i=>i.invoice_kind==="installment"};if(!F[ui.inv])ui.inv="all";
    const rows=inv.filter(F[ui.inv]).sort((a,b)=>ui.inv==="due"?num(b.balance)-num(a.balance):0);
    if(!inv.some(i=>i.id===ui.invOpen))ui.invOpen=null;if(!ui.invOpen&&innerWidth>1100)ui.invOpen=rows[0]?.id||null;
    const o=inv.find(i=>i.id===ui.invOpen),[pl,pt]=o?invPay(o):[],late1=o&&ins.some(i=>i.order_no===o.order_no&&late(i));
    return `<div class="stats lead">${totals()?stat("Total billed",inr(total(main,"total")),plural(main.length,"invoice"))+stat("Received",inr(total(main,"received")),`${main.filter(F.paid).length} fully paid`,"ok","inv:paid")+stat("Left to collect",inr(total(main,"balance")),plural(main.filter(F.due).length,"invoice"),"","inv:due"):stat("Invoices",main.length,"For your own and your team’s students","","inv:all")+stat("Fully paid",main.filter(F.paid).length,"Nothing left","ok","inv:paid")+stat("Still due",owed()&&see?inr(total(main.filter(F.due),"balance")):main.filter(F.due).length,plural(main.filter(F.due).length,"invoice"),"","inv:due")}${stat("Not sent yet",inv.filter(F.draft).length,"Made from your sales, ready to go","","inv:draft")}</div>${tabs}
    <div class="bar sub">${seg("inv",[["all","All",inv.length],["draft","Not sent",inv.filter(F.draft).length],["due","Due",inv.filter(F.due).length],["paid","Paid",inv.filter(F.paid).length],["emi","EMI",inv.filter(F.emi).length]],ui.inv)}<div class="row"><label class="wa">Message in <select data-wa aria-label="WhatsApp message language">${Object.entries(WA).map(([k,v])=>`<option value="${k}" ${(prefs.wa||"bn")===k?"selected":""}>${v[0]}</option>`).join("")}</select></label>${finder("[data-row]","Find an invoice")}</div></div>
    <div class="split ${o?"open":""}"><div class="split-l">${rows.length?`<ul class="list">${rows.map(i=>{const [l,t]=i.status==="void"?["Cancelled",""]:invPay(i);return `<li class="li tap ${i.id===ui.invOpen?"on":""}" data-row data-u="invOpen:${i.id}" tabindex="0"><span class="li-main"><strong>${esc(i.customer)}</strong><small>${esc(i.invoice_no)}${i.installment_label?` · ${esc(i.installment_label)}`:""} · ${invSent(i)}</small></span><span class="li-side"><b>${!i.settled&&i.balance!==undefined?`${inr(i.balance)}`:money2(i.total)}</b>${tag(l,t)}</span></li>`;}).join("")}</ul>`:none("No invoices here","Each sale makes one for you.")}<div data-nomatch hidden>${none("No match","Check the name or number.")}</div></div>
    <div class="split-r">${!o?none("Choose an invoice","It opens here, exactly as your student sees it."):`<div class="inv-top">${iconBtn("left","Back to list",'data-u="invOpen:"',"back")}<div><strong>${student(o.customer_id,o.customer)}</strong><small>${esc(o.invoice_no)} · ${invSent(o)}</small></div>${o.status==="void"?tag("Cancelled"):tag(late1&&!o.settled?`${pl}, late`:pl,late1&&!o.settled?"warn":pt)}${manage?iconBtn("trash","Delete invoice",`data-action="delete-invoice:${o.id}"`):""}</div>
      ${see?`<div class="inv-ctl"><div class="inv-sum"><span><small>Total</small><b>${inr(o.total)}</b></span><span><small>Received</small><b class="good">${inr(o.received)}</b></span><span><small>Left</small><b class="${num(o.balance)?"":"good"}">${num(o.balance)?inr(o.balance):"Nothing"}</b></span></div>${cashBar({got:num(o.received),left:num(o.balance),late:0})}
      ${o.status==="void"?"":`<div class="row inv-do">${num(o.balance)>0?ub("Mark paid",`invPaid:${o.id}`,"","check"):""}${sendRow(o)}</div>`}</div><iframe class="paper" title="Invoice ${esc(o.invoice_no)}" sandbox="allow-same-origin" data-inv="${o.id}"></iframe>`:none("Amounts are switched off for your role","The owner can switch them on in Team, Roles.")}`}</div></div>`;
  },
  async after(){const f=$("#content iframe[data-inv]");if(f)await paintInvoice(f);if($("[data-auto]"))await mountOld(oldInvoices,"[data-auto]",["#invoice-reminder-automation"]);}
};
renderInvoices=()=>redraw();
/* An EMI invoice marks its own EMI, a sale invoice marks the next one that is due. */
ACT.invPaid=id=>{const i=(state.invoices||[]).find(x=>String(x.id)===String(id));if(!i)return;i.installment_id&&(state.installments||[]).some(x=>x.id===i.installment_id)?ACT.payInst(i.installment_id):ACT.payFor(i.order_no);};
