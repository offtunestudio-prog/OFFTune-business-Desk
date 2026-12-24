"use strict";
/* Living background: slow gradient light, drifting particles and a soft light that follows the cursor.
   Drawn on one canvas behind the page. It stops when the tab is hidden, a form is open, or movement is off. */
(()=>{
  const box=document.createElement("div");box.id="fx";box.setAttribute("aria-hidden","true");
  box.innerHTML='<i class="fx-a"></i><i class="fx-b"></i><i class="fx-c"></i><canvas></canvas><b></b>';document.body.prepend(box);
  const cv=$("canvas",box),light=$("b",box),g=cv.getContext("2d"),calm=matchMedia("(prefers-reduced-motion:reduce)"),coarse=matchMedia("(pointer:coarse)").matches;
  let W=0,H=0,dpr=1,P=[],raf=0,last=0,slow=0,skip=1,mx=innerWidth*.7,my=innerHeight*.25,lx=mx,ly=my,seen=false,tone="",spr=null;
  const rnd=(a,b)=>a+Math.random()*(b-a);
  function size(){dpr=Math.min(1.5,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;const n=Math.round(Math.min(coarse?26:74,W*H/19000));P=Array.from({length:n},(_,i)=>P[i]||{x:rnd(0,W),y:rnd(0,H),r:rnd(.8,2.5),vx:rnd(-.13,.13),vy:rnd(-.26,-.05),t:rnd(0,6.3),k:Math.random()});}
  function sprites(){
    const dark=document.documentElement.dataset.theme!=="light",a=prefs.accent,key=a+dark;if(key===tone)return;tone=key;
    spr=[a,dark?"#8fa6ff":"#3b4f9c"].map(c=>{const s=document.createElement("canvas");s.width=s.height=48;const q=s.getContext("2d"),r=q.createRadialGradient(24,24,0,24,24,24);r.addColorStop(0,dark?"#fff":c);r.addColorStop(.16,c);r.addColorStop(.42,c+"40");r.addColorStop(1,c+"00");q.fillStyle=r;q.fillRect(0,0,48,48);return s;});
  }
  function frame(t){
    raf=requestAnimationFrame(frame);
    lx+=(mx-lx)*.13;ly+=(my-ly)*.13;light.style.transform=`translate3d(${lx}px,${ly}px,0)`;
    const gap=t-last;if(gap<30*skip)return;last=t;
    if(gap>75&&gap<1000){if(++slow>40){skip=2;slow=0;if(P.length>24)P.length=Math.round(P.length*.6);}}else slow=Math.max(0,slow-1);
    const k=Math.min(3,gap/16.7);g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
    const dark=document.documentElement.dataset.theme!=="light";
    for(const p of P){
      p.t+=.017*k;p.x+=(p.vx+Math.sin(p.t)*.09)*k;p.y+=p.vy*k;
      const dx=p.x-lx,dy=p.y-ly,d=Math.hypot(dx,dy);p.near=seen?Math.max(0,1-d/190):0;
      if(p.near&&d>1){p.x+=dx/d*p.near*.85*k;p.y+=dy/d*p.near*.85*k;}
      if(p.y<-12){p.y=H+10;p.x=rnd(0,W);}if(p.x<-12)p.x=W+10;if(p.x>W+12)p.x=-10;
      const s=(p.r*9)*(1+p.near*.9);g.globalAlpha=(dark?.6:.4)*(.62+.38*Math.sin(p.t*1.7))+p.near*.5;g.drawImage(spr[p.k<.62?0:1],p.x-s/2,p.y-s/2,s,s);
    }
    if(seen&&!coarse){const N=P.filter(p=>p.near>.02);g.strokeStyle=prefs.accent;g.lineWidth=1;for(let i=0;i<N.length;i++)for(let j=i+1;j<N.length;j++){const d=Math.hypot(N[i].x-N[j].x,N[i].y-N[j].y);if(d<120){g.globalAlpha=(1-d/120)*.34*Math.min(1,N[i].near+N[j].near);g.beginPath();g.moveTo(N[i].x,N[i].y);g.lineTo(N[j].x,N[j].y);g.stroke();}}}
    g.globalAlpha=1;
  }
  const wanted=()=>prefs.motion&&prefs.particles!==false&&!calm.matches&&!document.hidden&&!$("#modal-root")?.children.length;
  function check(){sprites();box.classList.toggle("still",!prefs.motion||calm.matches);box.classList.toggle("plain",prefs.particles===false);const go=wanted();if(go&&!raf){last=performance.now();raf=requestAnimationFrame(frame);}else if(!go&&raf){cancelAnimationFrame(raf);raf=0;}if(prefs.particles===false||!prefs.motion)g.clearRect(0,0,cv.width,cv.height);}
  addEventListener("resize",()=>{size();},{passive:true});
  addEventListener("pointermove",e=>{mx=e.clientX;my=e.clientY;if(!seen){seen=true;lx=mx;ly=my;box.classList.add("lit");}},{passive:true});
  document.documentElement.addEventListener("pointerleave",()=>{seen=false;box.classList.remove("lit");});
  document.addEventListener("visibilitychange",check);calm.addEventListener?.("change",check);
  new MutationObserver(check).observe($("#modal-root"),{childList:true});
  const apply=applyPrefs;applyPrefs=function(){apply();check();};
  /* a field hidden inside a closed "More options" must open when it needs fixing */
  document.addEventListener("invalid",e=>{let d=e.target.closest?.("details");while(d){d.open=true;d=d.parentElement.closest("details");}},true);
  size();check();
})();
