"use strict";
/* Gold in the air. Real-looking flakes: irregular leaf shapes with two facets that tumble, darken and flash as they catch the light.
   A cloud of them follows the cursor, a fine trail falls from it, a click throws a small burst, and slow dust drifts behind the page.
   Flakes are drawn solid and leave by getting smaller, never by fading, so gold over red never turns orange.
   It stops while a form is open, when the tab is hidden, and when particles or movement are switched off. */
(()=>{
  const box=document.createElement("div");box.id="fx";box.setAttribute("aria-hidden","true");box.innerHTML="<canvas></canvas><b></b>";document.body.prepend(box);
  const top=document.createElement("canvas");top.id="gold";top.setAttribute("aria-hidden","true");document.body.append(top);
  const back=$("canvas",box),light=$("b",box),G=top.getContext("2d"),B=back.getContext("2d"),calm=matchMedia("(prefers-reduced-motion:reduce)"),coarse=matchMedia("(pointer:coarse)").matches;
  const rnd=(a,b)=>a+Math.random()*(b-a),TAU=Math.PI*2,SHAPES=6,PHASES=20,CELL=48;
  let W=0,H=0,dpr=1,raf=0,last=0,odd=false,slow=0,cut=1,tone="",atlas=null,glint=null,air=[],cloud=[],dust=[];
  let mx=innerWidth/2,my=innerHeight/3,px=mx,py=my,vx=0,vy=0,seen=false,moved=-1e4,trail=0,lx=mx,ly=my;

  /* ---------- The metal ---------- */
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mix=(a,b,t)=>`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t))})`;
  function metal(){
    const c=rgb(prefs.grad.at(-1)),hi=Math.max(...c),lo=Math.min(...c),hue=hi===lo?0:hi===c[0]?60*((c[1]-c[2])/(hi-lo)):999;
    if(hue>34&&hue<62&&(hi-lo)/hi>.2)return {deep:"#6b5518",low:"#a88b36",base:"#d1b04c",light:"#efdb95",spark:"#fffdf3"};
    return {deep:mix(c,[0,0,0],.55),low:mix(c,[0,0,0],.25),base:mix(c,[0,0,0],0),light:mix(c,[255,255,255],.55),spark:"#ffffff"};
  }
  function forge(){
    const key=prefs.grad.at(-1);if(key===tone)return;tone=key;const m=metal();
    atlas=document.createElement("canvas");atlas.width=CELL*PHASES;atlas.height=CELL*SHAPES;const q=atlas.getContext("2d");
    let seed=11;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
    for(let s=0;s<SHAPES;s++){
      const n=5+s%3,pts=Array.from({length:n},(_,i)=>{const a=(i+r()*.55)/n*TAU,d=16+r()*7;return [Math.cos(a)*d,Math.sin(a)*d*(.72+r()*.28)];}),fold=r()*Math.PI;
      for(let k=0;k<PHASES;k++){
        const f=k/PHASES*Math.PI,thin=Math.max(.14,Math.abs(Math.cos(f))),shine=Math.max(0,Math.cos(2*(f-.42)))**5,shade=Math.max(0,Math.cos(2*(f-1.9)));
        q.save();q.translate(CELL*(k+.5),CELL*(s+.5));q.scale(thin,1);q.beginPath();pts.forEach((p,i)=>i?q.lineTo(...p):q.moveTo(...p));q.closePath();q.save();q.clip();
        const g=q.createLinearGradient(-19,-19,19,19),t=shine>.45?[m.light,m.spark,m.light,m.base]:shade>.5?[m.low,m.base,m.low,m.deep]:[m.base,m.light,m.base,m.low];
        t.forEach((c,i)=>g.addColorStop(i/3,c));q.fillStyle=g;q.fillRect(-26,-26,52,52);
        q.rotate(fold);q.globalAlpha=.42;q.fillStyle=shine>.45?m.base:m.deep;q.fillRect(-26,1,52,26);q.globalAlpha=.7;q.fillStyle=m.light;q.fillRect(-26,-.6,52,1.7);q.restore();q.restore();
      }
    }
    glint=document.createElement("canvas");glint.width=glint.height=48;const z=glint.getContext("2d");z.translate(24,24);z.fillStyle=m.spark;
    for(const [a,b] of [[22,1.5],[1.5,22]]){z.beginPath();z.moveTo(-a,0);z.quadraticCurveTo(0,0,0,-b);z.quadraticCurveTo(0,0,a,0);z.quadraticCurveTo(0,0,0,b);z.quadraticCurveTo(0,0,-a,0);z.fill();}z.beginPath();z.arc(0,0,3,0,TAU);z.fill();
  }
  const flake=(o={})=>({x:0,y:0,vx:0,vy:0,s:Math.floor(rnd(0,SHAPES)),r:rnd(1.6,3.4),f:rnd(0,Math.PI),df:rnd(.03,.11),a:rnd(0,TAU),da:rnd(-.05,.05),t:rnd(0,TAU),...o});
  function draw(c,p,size,star=true){
    if(size<.35)return;const f=((p.f%Math.PI)+Math.PI)%Math.PI,k=Math.min(PHASES-1,Math.floor(f/Math.PI*PHASES)),d=size*2.35;
    c.setTransform(dpr*Math.cos(p.a),dpr*Math.sin(p.a),-dpr*Math.sin(p.a),dpr*Math.cos(p.a),p.x*dpr,p.y*dpr);c.drawImage(atlas,k*CELL,p.s*CELL,CELL,CELL,-d/2,-d/2,d,d);
    if(star&&size>1.7&&Math.abs(f-.42)<.13){const e=Math.min(26,size*5.4)*(1-Math.abs(f-.42)/.13);c.setTransform(dpr,0,0,dpr,p.x*dpr,p.y*dpr);c.drawImage(glint,-e/2,-e/2,e,e);}
  }

  /* ---------- Movement ---------- */
  function size(){
    dpr=Math.min(1.75,devicePixelRatio||1);W=innerWidth;H=innerHeight;for(const c of [top,back]){c.width=W*dpr;c.height=H*dpr;}
    const n=Math.round(Math.min(coarse?22:80,W*H/17000)*cut);air=Array.from({length:n},(_,i)=>air[i]||flake({x:rnd(0,W),y:rnd(0,H),r:rnd(.9,3.1),df:rnd(.012,.05),vy:rnd(-.22,-.05)}));
    cloud=coarse?[]:Array.from({length:Math.round(58*cut)},(_,i)=>cloud[i]||flake({x:mx,y:my,r:1.7+Math.pow(Math.random(),2.2)*5.2,o:rnd(0,TAU),R:14+Math.pow(Math.random(),.7)*104,k:rnd(.012,.075),w:rnd(.006,.02)*(Math.random()<.5?-1:1)}));
  }
  function spill(x,y,n,force,o={}){for(let i=0;i<n&&dust.length<190*cut;i++){const a=rnd(0,TAU),v=rnd(.2,1)*force;dust.push(flake({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-force*.25,r:rnd(1.4,4.4),df:rnd(.09,.3),da:rnd(-.16,.16),life:0,end:rnd(42,96),...o}));}}
  function frame(t){
    raf=requestAnimationFrame(frame);const gap=t-last;if(gap<7)return;last=t;const k=Math.min(3,gap/16.7),idle=t-moved;
    if(gap>34&&gap<400){if(++slow>45&&cut>.3){cut*=.6;slow=0;size();}}else slow=Math.max(0,slow-.5);
    vx+=((mx-px)/k-vx)*.35;vy+=((my-py)/k-vy)*.35;px=mx;py=my;lx+=(mx-lx)*.14*k;ly+=(my-ly)*.14*k;light.style.transform=`translate3d(${lx}px,${ly}px,0)`;
    G.setTransform(1,0,0,1,0,0);G.clearRect(0,0,top.width,top.height);
    /* The cloud streams behind a moving cursor. When the hand rests, it opens up and thins out, so nothing sits on the text. */
    const awake=seen?Math.max(0,1-Math.max(0,idle-500)/900):0;
    for(const p of cloud){
      p.g=(p.g??0)+(awake-(p.g??0))*.07*k;p.o+=p.w*k*(1+Math.min(3,Math.hypot(vx,vy)*.06));p.t+=.03*k;
      const R=p.R*(1.5-.5*p.g)+Math.sin(p.t)*9,tx=mx+Math.cos(p.o)*R,ty=my+Math.sin(p.o)*R*.8;
      p.vx=(p.vx+(tx-p.x)*p.k*k)*Math.pow(.84,k);p.vy=(p.vy+(ty-p.y)*p.k*k)*Math.pow(.84,k);p.x+=p.vx*k*.62;p.y+=p.vy*k*.62;
      p.f+=(p.df+Math.min(.22,Math.hypot(p.vx,p.vy)*.008))*k;p.a+=p.da*k;draw(G,p,p.r*p.g);
    }
    for(let i=dust.length;i--;){
      const p=dust[i];p.life+=k;if(p.life>=p.end){dust.splice(i,1);continue;}
      p.vx=(p.vx+Math.sin(p.t+p.life*.09)*.045*k)*Math.pow(.965,k);p.vy=(p.vy+.052*k)*Math.pow(.975,k);p.x+=p.vx*k;p.y+=p.vy*k;p.f+=p.df*k;p.a+=p.da*k;
      const u=p.life/p.end;draw(G,p,p.r*Math.min(1,p.life/5)*(u<.55?1:1-(u-.55)/.45));
    }
    if((odd=!odd)||gap>24){
      const j=odd&&gap<24?k*2:k;B.setTransform(1,0,0,1,0,0);B.clearRect(0,0,back.width,back.height);
      for(const p of air){
        p.t+=.016*j;const dx=mx-p.x,dy=my-p.y,d=Math.hypot(dx,dy)||1,near=seen&&d<330?(1-d/330)*Math.max(.25,awake):0;
        p.vx=(p.vx+(dx/d*.16-dy/d*.1)*near*j)*Math.pow(.95,j);p.vy=(p.vy+(dy/d*.16+dx/d*.1)*near*j)*Math.pow(.95,j)-.007*j;
        p.x+=(p.vx+Math.sin(p.t)*.12)*j;p.y+=p.vy*j;p.f+=(p.df+near*.05)*j;p.a+=p.da*.4*j;
        if(p.y<-12){p.y=H+10;p.x=rnd(0,W);}if(p.y>H+14)p.y=-8;if(p.x<-12)p.x=W+10;if(p.x>W+12)p.x=-10;
        draw(B,p,p.r*(.8+.2*Math.sin(p.t*1.7)+near*.7));
      }
    }
  }
  const on=()=>prefs.motion&&prefs.particles!==false&&!calm.matches,wanted=()=>on()&&!document.hidden&&!$("#modal-root")?.children.length;
  function wipe(){for(const c of [G,B]){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,top.width,top.height);}dust=[];}
  function check(){forge();const o=on();box.classList.toggle("plain",!o);const go=wanted();if(go&&!raf){last=performance.now();raf=requestAnimationFrame(frame);}else if(!go&&raf){cancelAnimationFrame(raf);raf=0;G.setTransform(1,0,0,1,0,0);G.clearRect(0,0,top.width,top.height);dust=[];}if(!o)wipe();}
  addEventListener("resize",size,{passive:true});
  addEventListener("pointermove",e=>{
    const d=Math.hypot(e.clientX-mx,e.clientY-my);mx=e.clientX;my=e.clientY;moved=performance.now();
    if(!seen){seen=true;px=lx=mx;py=ly=my;cloud.forEach(p=>{p.x=mx+rnd(-60,60);p.y=my+rnd(-60,60);p.vx=p.vy=0;p.g=0;});box.classList.add("lit");}
    if(!raf)return;trail+=Math.min(d,120);while(trail>13){trail-=13;spill(mx+rnd(-5,5),my+rnd(-5,5),1,.5,{vx:vx*.09+rnd(-.5,.5),vy:vy*.09+rnd(-.5,.35),r:rnd(1.1,3.6)});}
  },{passive:true});
  document.documentElement.addEventListener("pointerleave",()=>{seen=false;box.classList.remove("lit");});
  addEventListener("pointerdown",e=>{if(raf)spill(e.clientX,e.clientY,coarse?14:26,3.4);},{passive:true});
  /* A little gold leaves the edge of whatever is touched first. */
  let edge=null;document.addEventListener("pointerover",e=>{const n=e.target.closest?.(".b.p,.button.primary,.nl,button.stat,.gc,.tc,.prod,.aim,.today>button");if(n===edge)return;edge=n;if(!n||!raf||coarse)return;
    const r=n.getBoundingClientRect(),c=Math.min(16,6+Math.round((r.width+r.height)/70));for(let i=0;i<c;i++){const side=Math.random()*(r.width+r.height)*2,h=side<r.width*2,x=h?r.left+side%r.width:side%2<1?r.left:r.right,y=h?(side<r.width?r.top:r.bottom):r.top+side%r.height;spill(x,y,1,.45,{r:rnd(1.1,3),vy:rnd(-1.1,-.2),end:rnd(30,62)});}},{passive:true});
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
  size();check();
})();
