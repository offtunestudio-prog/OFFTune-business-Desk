"use strict";
/* Undo for every save, and small forms to correct or delete what is already recorded.
   The server keeps the old copy; this file only offers the button. */
state.undoId=null;
function noteUndo(res){const id=Number(res.headers.get("X-Undo-Id"));if(id)state.undoId={id,at:Date.now()};}
{const base=toast;toast=function(message,error=false){
  base(message,error);const u=state.undoId;if(error||!u||Date.now()-u.at>9000)return;state.undoId=null;
  const n=$("#toast");n.insertAdjacentHTML("beforeend",` ${ub("Undo",`undo:${u.id}`,"s","undo")}`);clearTimeout(toast.timer);toast.timer=base.timer=setTimeout(()=>n.className="",9000);
};}
async function doUndo(id,redo){
  const r=await post("/api/undo",{...(id?{id:Number(id)}:{}),...(redo?{redo:true}:{})});state.undoId=null;
  await loadCommon();if(!planner.dirty())await navigate(state.page);toast(`${redo?"Done again":"Undone"}: ${r.change}`);return r;
}
ACT.undo=async(id,b)=>{if(b)b.disabled=true;try{await doUndo(id);}catch(e){toast(e.message,true);if(b)b.disabled=false;}};
ACT.redo=async(id,b)=>{if(b)b.disabled=true;try{await doUndo(id,true);}catch(e){toast(e.message,true);if(b)b.disabled=false;}};
document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==="z"&&state.user&&!$("#modal-root").children.length&&!e.target.closest?.("input,textarea,select,[contenteditable]")){e.preventDefault();ACT.undo("");}});
async function undoList(){
  const box=$("[data-undo]");if(!box)return;
  try{const L=await rawApi("/api/undo",{headers:{"Cache-Control":"no-cache"}});
    box.innerHTML=L.length?`<ul class="list big">${L.map(x=>`<li class="li ${x.undone?"dim":""}"><span class="li-main"><strong>${esc(x.change)}</strong><small>${esc(x.by)} · ${new Date(x.at.replace(" ","T")+"Z").toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"})}</small></span>${x.undone?`${tag("Undone")}${ub("Do it again",`redo:${x.id}`,"s")}`:ub("Undo",`undo:${x.id}`,"s","undo")}</li>`).join("")}</ul>`:none("Nothing to undo yet","Each save will be listed here for 30 days.");
  }catch(e){box.innerHTML=none("Could not load the changes",e.message);}
}

/* ---------- Correct what is already saved ---------- */
const pick=(list,now)=>list.map(([v,l])=>`<option value="${esc(v)}" ${String(v)===String(now??"")?"selected":""}>${esc(l)}</option>`).join("");
const METHODS=()=>(state.settings.payment_methods||"Cash,UPI,Bank Transfer,Cheque,Card,Other").split(",").map(x=>x.trim()).filter(Boolean);
const withNow=(list,now)=>[...new Set([...(now?[now]:[]),...list])].map(x=>[x,x]);
const rowOf=(list,id)=>(list||[]).find(x=>Number(x.id)===Number(id));
ACT.editExpense=async id=>{const e=rowOf(await api("/api/expenses"),id);if(!e)return toast("Expense not found",true);
  const cats=(state.settings.expense_categories||"").split(",").map(x=>x.trim()).filter(Boolean);
  openModal("Edit expense",`<div class="form-grid"><label>Date<input name="spent_on" type="date" value="${e.date}" max="${today()}" required></label><label>Category<select name="category">${pick(withNow(cats,e.category),e.category)}</select></label><label class="full-row">What was it for?<input name="description" value="${esc(e.description)}" maxlength="240" required></label><label>Amount<input name="amount" type="number" min="0" step="0.01" value="${num(e.amount)}" required></label><label>Payment method<select name="method">${pick(withNow(METHODS(),e.method),e.method)}</select></label></div>`,f=>post("/api/expenses/update",{id:e.id,spent_on:f.spent_on.value,category:f.category.value,description:f.description.value,amount:f.amount.value,method:f.method.value}),"Save changes","Expense updated");};
ACT.editPayment=async id=>{const p=rowOf(await api("/api/payments"),id);if(!p)return toast("Payment not found",true);
  openModal("Edit payment",`<p class="hint">${esc(p.customer)} · ${esc(p.order_no)}</p><div class="form-grid">${p.type==="refund"||p.amount===undefined?"":`<label>Amount<input name="amount" type="number" min="0.01" step="0.01" value="${num(p.amount)}" required></label>`}<label>Date<input name="paid_on" type="date" value="${p.date}" max="${today()}" required></label><label>Paid by<select name="method">${pick(withNow(METHODS(),p.method),p.method)}</select></label><label>Reference<input name="reference" value="${esc(p.reference||"")}" maxlength="120"></label></div>`,f=>post("/api/payments/update",{id:p.id,...(f.amount&&num(f.amount.value)!==num(p.amount)?{amount:f.amount.value}:{}),paid_on:f.paid_on.value,method:f.method.value,reference:f.reference.value}),"Save changes","Payment updated");};
ACT.editSale=async no=>{const o=(await api("/api/orders")).find(x=>x.order_no===no);if(!o)return toast("Sale not found",true);
  const one=o.products.length===1,P=(state.products||[]).filter(p=>p.active&&num(p.price)||p.id===o.products[0]?.id),T=(state.team||[]).filter(p=>p.active&&p.role!=="owner");
  openModal("Edit sale",`<p class="hint">${esc(o.customer)} · ${esc(o.order_no)}</p><div class="form-grid">${one?`<label class="full-row">Course<select name="product_id">${pick(P.map(p=>[p.id,p.name]),o.products[0].id)}</select></label>`:""}${o.total===undefined?"":`<label>Final price<input name="total" type="number" min="0" step="0.01" value="${num(o.total)}" required></label>`}<label>Sale date<input name="order_date" type="date" value="${o.date}" max="${today()}" required></label><label>Sold by<select name="employee_id">${isOwner()?'<option value="">Direct sale</option>':""}${pick([...(isManager()?[[state.user.id,state.user.name]]:[]),...T.filter(p=>p.id!==state.user.id).map(p=>[p.id,p.name])],o.employee_id)}</select></label><label>Status<select name="enrollment_status">${pick([["booked","Booked"],["admitted","Admitted"]],o.enrollment_status)}</select></label></div><p class="hint">A new price is shared over the EMIs that are not paid yet.</p>`,f=>{
    const b={order_id:o.id},put=(k,v,was)=>{if(String(v??"")!==String(was??""))b[k]=v;};put("order_date",f.order_date.value,o.date);put("employee_id",f.employee_id.value||null,o.employee_id);put("enrollment_status",f.enrollment_status.value,o.enrollment_status);if(f.product_id)put("product_id",Number(f.product_id.value),o.products[0].id);if(f.total&&num(f.total.value)!==num(o.total))b.total=f.total.value;
    if(Object.keys(b).length<2)throw new Error("Nothing was changed");return post("/api/orders/update",b);},"Save changes","Sale updated");
  const f=$("#modal-form"),c=f.product_id;if(c&&f.total)c.onchange=()=>{f.total.value=num(rowOf(P,c.value)?.price);};};
const askDelete=(title,what,path,body,done)=>openModal(title,`<p>${what}</p><p class="hint">You can undo this for 30 days.</p>`,()=>post(path,{...body,confirmed:true}),"Delete",r=>r?.message||done);
ACT.delSale=async no=>{const o=(await api("/api/orders")).find(x=>x.order_no===no);if(o)askDelete("Delete sale",`This removes ${esc(o.customer)}’s sale ${esc(o.order_no)} with its payments, EMIs, invoice and incentives.`,"/api/orders/delete",{order_id:o.id},"Sale deleted");};
ACT.delPayment=async id=>{const p=rowOf(await api("/api/payments"),id);if(p)askDelete("Delete payment",`This removes ${p.amount===undefined?"the payment":inr(p.amount)} from ${esc(p.customer)}. What it paid for becomes unpaid again.`,"/api/payments/delete",{id:p.id},"Payment deleted");};
ACT.delExpense=async id=>{const e=rowOf(await api("/api/expenses"),id);if(e)askDelete("Delete expense",`This removes ${esc(e.description)}, ${inr(e.amount)}.`,"/api/expenses/delete",{id:e.id},"Expense deleted");};
ACT.delProduct=id=>{const p=rowOf(state.products,id);if(p)askDelete("Delete product",`This removes ${esc(p.name)}. If it already has sales, it is taken off sale instead.`,"/api/products/delete",{id:p.id},"Product deleted");};
ACT.delMessage=id=>askDelete("Delete message","This removes the message for both of you.","/api/team/messages/delete",{id:Number(id)},"Message deleted");
ACT.delPerson=id=>{const p=rowOf(state.team,id);if(p)askDelete("Remove person",`This removes ${esc(p.name)}. If they have sales or activity, their access is switched off and the history stays.`,"/api/team/delete",{user_id:p.id},"Person removed");};
