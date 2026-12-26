"use strict";
/* Gold dust. Tiny grains, each with a soft gradient of light around it. They drift slowly towards wherever the cursor goes,
   and a very faint glow follows behind them. The light is pale gold, so over red it never turns orange.
   It stops while a form is open, when the tab is hidden, and when particles or movement are switched off. */
(()=>{
  const box=document.createElement("div");box.id="fx";box.setAttribute("aria-hidden","true");box.innerHTML="<canvas></canvas><b></b>";document.body.prepend(box);
  const top=document.createElement("canvas");top.id="gold";top.setAttribute("aria-hidden","true");document.body.append(top);
  const back=$("canvas",box),light=$("b",box),G=top.getContext("2d"),B=back.getContext("2d"),calm=matchMedia("(prefers-reduced-motion:reduce)"),coarse=matchMedia("(pointer:coarse)").matches;
  const rnd=(a,b)=>a+Math.random()*(b-a),TAU=Math.PI*2;
  let W=0,H=0,dpr=1,raf=0,last=0,odd=false,slow=0,cut=1,tone="",grain=null,aura=null,air=[],cloud=[],dust=[];
  let mx=innerWidth/2,my=innerHeight/3,sx=mx,sy=my,seen=false,moved=-1e4,trail=0,glow=0;
  function forge(){
    const key=prefs.grad.at(-1);if(key===tone)return;tone=key;const c=[1,3,5].map(i=>parseInt(key.slice(i,i+2),16)),m=(t,a)=>`rgba(${c.map(v=>Math.round(v+(255-v)*t))},${a})`;
    const orb=(size,stops)=>{const n=document.createElement("canvas");n.width=n.height=size;const q=n.getContext("2d"),g=q.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);stops.forEach(([o,t,a])=>g.addColorStop(o,m(t,a)));q.fillStyle=g;q.fillRect(0,0,size,size);return n;};
    grain=orb(64,[[0,.8,1],[.09,.48,.95],[.15,.22,.52],[.3,.24,.18],[.6,.28,.055],[1,.3,0]]);aura=orb(256,[[0,.5,.075],[.35,.5,.035],[.7,.5,.009],[1,.5,0]]);
  }
  /* r is the bright grain in pixels, its light reaches about eleven times further out */
  const speck=(o={})=>({x:0,y:0,vx:0,vy:0,r:rnd(.45,1.05),t:rnd(0,TAU),tw:rnd(.012,.035),...o});
  function draw(c,p,a){if(a<.02)return;const d=p.r*22;c.globalAlpha=Math.min(1,a*(.62+.38*Math.sin(p.t)));c.drawImage(grain,p.x-d/2,p.y-d/2,d,d);}
  function size(){
    dpr=Math.min(1.75,devicePixelRatio||1);W=innerWidth;H=innerHeight;for(const c of [top,back]){c.width=W*dpr;c.height=H*dpr;}
    const n=Math.round(Math.min(coarse?26:90,W*H/15000)*cut);air=Array.from({length:n},(_,i)=>air[i]||speck({x:rnd(0,W),y:rnd(0,H),r:rnd(.4,.95),up:rnd(.04,.16)}));
    cloud=coarse?[]:Array.from({length:Math.round(52*cut)},(_,i)=>cloud[i]||speck({x:mx,y:my,o:rnd(0,TAU),R:16+Math.pow(Math.random(),.6)*170,k:rnd(.0035,.013),w:rnd(.0015,.006)*(Math.random()<.5?-1:1),a:rnd(.35,.85)}));
  }
  function spill(x,y,n,force){for(let i=0;i<n&&dust.length<70*cut;i++){const a=rnd(0,TAU),v=rnd(.25,1)*force;dust.push(speck({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:rnd(.4,.85),life:0,end:rnd(80,170)}));}}
  function frame(t){
    raf=requestAnimationFrame(frame);const gap=t-last;if(gap<7)return;last=t;const k=Math.min(3,gap/16.7),idle=t-moved;
    if(gap>34&&gap<400){if(++slow>45&&cut>.3){cut*=.6;slow=0;size();}}else slow=Math.max(0,slow-.5);
    sx+=(mx-sx)*(1-Math.pow(.955,k));sy+=(my-sy)*(1-Math.pow(.955,k));light.style.transform=`translate3d(${sx}px,${sy}px,0)`;
    /* When the hand rests, everything calms down to a whisper, so reading stays easy. */
    const awake=seen?.34+.66*Math.max(0,1-Math.max(0,idle-900)/1600):0;glow+=(awake-glow)*.03*k;
    G.setTransform(1,0,0,1,0,0);G.clearRect(0,0,top.width,top.height);G.setTransform(dpr,0,0,dpr,0,0);
    if(!coarse&&glow>.02){G.globalAlpha=glow;G.drawImage(aura,sx-210,sy-210,420,420);}
    for(const p of cloud){
      p.t+=p.tw*k;p.o+=p.w*k;const R=p.R+Math.sin(p.t*.7)*14,tx=sx+Math.cos(p.o)*R,ty=sy+Math.sin(p.o)*R*.82;
      p.vx=(p.vx+(tx-p.x)*p.k*k)*Math.pow(.86,k);p.vy=(p.vy+(ty-p.y)*p.k*k)*Math.pow(.86,k);p.x+=p.vx*k;p.y+=p.vy*k;draw(G,p,p.a*glow);
    }
    for(let i=dust.length;i--;){
      const p=dust[i];p.life+=k;if(p.life>=p.end){dust.splice(i,1);continue;}
      p.t+=p.tw*k;p.vx=(p.vx+Math.sin(p.t*2)*.008*k)*Math.pow(.97,k);p.vy=(p.vy-.0035*k)*Math.pow(.97,k);p.x+=p.vx*k;p.y+=p.vy*k;const u=p.life/p.end;draw(G,p,.7*Math.min(1,u*7)*(1-u));
    }
    G.globalAlpha=1;
    if((odd=!odd)||gap>24){
      const j=odd&&gap<24?k*2:k;B.setTransform(1,0,0,1,0,0);B.clearRect(0,0,back.width,back.height);B.setTransform(dpr,0,0,dpr,0,0);
      for(const p of air){
        p.t+=p.tw*j;const dx=sx-p.x,dy=sy-p.y,d=Math.hypot(dx,dy)||1,near=seen&&d<420?1-d/420:0;
        p.vx=(p.vx+dx/d*.022*near*j)*Math.pow(.96,j);p.vy=(p.vy+dy/d*.022*near*j)*Math.pow(.96,j);p.x+=(p.vx+Math.sin(p.t*.8)*.07)*j;p.y+=(p.vy-p.up)*j;
        if(p.y<-12){p.y=H+10;p.x=rnd(0,W);}if(p.y>H+14)p.y=-8;if(p.x<-12)p.x=W+10;if(p.x>W+12)p.x=-10;draw(B,p,.5+near*.4);
      }
      B.globalAlpha=1;
    }
  }
  const on=()=>prefs.motion&&prefs.particles!==false&&!calm.matches,wanted=()=>on()&&!document.hidden&&!$("#modal-root")?.children.length;
  function wipe(){for(const c of [G,B]){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,top.width,top.height);}dust=[];}
  function check(){forge();const o=on();box.classList.toggle("plain",!o);const go=wanted();if(go&&!raf){last=performance.now();raf=requestAnimationFrame(frame);}else if(!go&&raf){cancelAnimationFrame(raf);raf=0;G.setTransform(1,0,0,1,0,0);G.clearRect(0,0,top.width,top.height);dust=[];}if(!o)wipe();}
  addEventListener("resize",size,{passive:true});
  addEventListener("pointermove",e=>{
    const d=Math.hypot(e.clientX-mx,e.clientY-my);mx=e.clientX;my=e.clientY;moved=performance.now();
    if(!seen){seen=true;sx=mx;sy=my;glow=0;cloud.forEach(p=>{p.x=mx+rnd(-150,150);p.y=my+rnd(-130,130);p.vx=p.vy=0;});box.classList.add("lit");}
    if(!raf)return;trail+=Math.min(d,90);while(trail>46){trail-=46;spill(mx+rnd(-9,9),my+rnd(-9,9),1,.22);}
  },{passive:true});
  document.documentElement.addEventListener("pointerleave",()=>{seen=false;box.classList.remove("lit");});
  addEventListener("pointerdown",e=>{if(raf)spill(e.clientX,e.clientY,coarse?8:11,1.15);},{passive:true});
  document.addEventListener("visibilitychange",check);calm.addEventListener?.("change",check);new MutationObserver(check).observe($("#modal-root"),{childList:true});
  const apply=applyPrefs;applyPrefs=function(){apply();check();};

  /* ---------- Hover: tiles lean towards the cursor, light runs along the edge ----------
     They grow from the middle, so the edge never slips away from the cursor and nothing flickers. */
  const LIT=".card,.stat,.gc,.tc,.prod,.fg,.aim,.pc,.ms",TILE="button.stat,.gc,.tc,.prod,.today>button,.theme,.pc";let tile=null;
  const rest=()=>{if(tile){tile.style.removeProperty("--rx");tile.style.removeProperty("--ry");tile=null;}};
  document.addEventListener("pointermove",e=>{
    if(coarse||!e.target.closest)return;let c=e.target.closest(LIT);for(let i=0;c&&i<3;i++){const b=c.getBoundingClientRect();c.style.setProperty("--mx",(e.clientX-b.left).toFixed(0)+"px");c.style.setProperty("--my",(e.clientY-b.top).toFixed(0)+"px");c=c.parentElement?.closest(LIT);}
    const n=prefs.motion&&!calm.matches?e.target.closest(TILE):null;if(n!==tile)rest();if(!n||n.querySelector(".pop[open]"))return rest();tile=n;const b=n.getBoundingClientRect(),q=Math.min(5,1100/b.width);
    n.style.setProperty("--rx",(-((e.clientY-b.top)/b.height-.5)*q).toFixed(2)+"deg");n.style.setProperty("--ry",(((e.clientX-b.left)/b.width-.5)*q).toFixed(2)+"deg");
  },{passive:true});
  document.documentElement.addEventListener("pointerleave",rest);
  /* a field hidden inside a closed "More options" must open when it needs fixing */
  document.addEventListener("invalid",e=>{let d=e.target.closest?.("details");while(d){d.open=true;d=d.parentElement.closest("details");}},true);
  /* ---------- Engraved gold patterns ----------
     Each certificate card and the sign-in page carry their rosettes on a layer of its own, so only that layer turns.
     The angle follows the clock, so a page that is drawn again carries on from where it was. */
  const turns=[[180,"a"],[130,"b"],[95,"c"]],rosettes=()=>$$(".card.hero:not(:has(>.rz)),.auth-wrap:not(:has(>.rz))").forEach(n=>{const t=performance.now()/1000;n.insertAdjacentHTML("beforeend",`<i class="rz" aria-hidden="true">${turns.map(([s,k])=>`<i class="${k}" style="animation-delay:-${(t%s).toFixed(2)}s"></i>`).join("")}</i>`);});
  new MutationObserver(rosettes).observe($("#content").parentElement,{childList:true,subtree:true});rosettes();
  size();check();
})();
