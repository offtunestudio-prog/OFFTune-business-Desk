"use strict";
/* Sand dust, the same look as in OFFTune Orbit's AI Studio: fine golden and red grains that lie in slow waves behind the page.
   Every grain is worked out by the graphics chip from its own number and the time, so no script runs per grain.
   It draws 30 pictures a second, fewer grains on phones, and stops while a form is open, while the tab is hidden,
   and when "Sand dust" or movement is switched off. Without WebGL the page simply stays as it was. */
(()=>{
  const box=$("#fx"),root=document.documentElement,calm=matchMedia("(prefers-reduced-motion:reduce)"),small=matchMedia("(pointer:coarse)").matches||innerWidth<761;
  let gl=null,cv=null,U={},n=0,all=0,q=1,raf=0,last=0,slow=33,dead=false,W=0,H=0;
  const VS=`precision highp float;attribute vec4 a;uniform float uT,uA,uS,uL,uP;uniform vec3 uR,uG;varying vec4 c;
void main(){
  float d=mix(1.25,6.6,pow(a.y,.62)),x=(fract(a.x+uT*.0022*(.6+a.w))*2.-1.)*d*uA*.47,z=-d,t=uT*.62;
  float y=.105*sin(x*1.7+t*.7)*sin(z*1.3-t*.5)+.060*sin(x*3.1-z*2.2+t*.9)+.032*sin(x*6.3+z*3.7-t*1.3)*sin(z*2.1+t*.4)+(a.z-.5)*.030;
  y*=1.+.55*uP;float air=step(.965,a.w),up=fract(a.z*7.+t*.035);y+=air*up*.62;
  float crest=pow(smoothstep(-.12,.17,y/(1.+.55*uP)),1.5),far=smoothstep(6.6,4.2,d)*smoothstep(1.22,1.7,d);
  float gold=clamp(.30+.9*crest+.30*sin(x*.8+z*.6+t*.25)+(a.z-.5)*.5,0.,1.);
  vec3 k=mix(uR,uG,gold);k=mix(k,mix(uG,vec3(1.,.95,.86),.55),step(.94,fract(a.z*37.7)));
  float l=(.20+1.25*crest)*(.45+.75*a.w)*far*(.72+.28*sin(uT*(.8+2.*a.z)+a.x*90.));l*=1.+.75*uP;l*=mix(1.,.8*(1.-up)*smoothstep(0.,.1,up),air);
  float s=uS*(.55+1.05*a.w*a.w+.9*step(.985,fract(a.z*91.3)))/d;gl_PointSize=max(1.6,s);
  gl_Position=vec4(x/(d*uA*.417),mix(.56,.93,uP)+(y-mix(.80,1.30,uP))*2.35/d,0.,1.);c=vec4(k,l*min(1.,s*s/2.56));
}`,FS=`precision mediump float;varying vec4 c;uniform float uL;void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p),m=exp(-d*3.2)*smoothstep(1.,.7,d)*c.a;gl_FragColor=uL>.5?vec4(c.rgb*.62,1.)*min(1.,m*.8):vec4(c.rgb*m*1.35,m*.35);}`;
  const on=()=>prefs.motion&&prefs.sand!=="off"&&!calm.matches&&!dead;
  function start(){
    cv=document.createElement("canvas");cv.id="sand";cv.setAttribute("aria-hidden","true");gl=cv.getContext("webgl",{alpha:true,antialias:false,depth:false,powerPreference:"low-power"});
    if(!gl){dead=true;return;}
    const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h);}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){dead=true;gl=null;return;}
    gl.useProgram(p);for(const k of ["uT","uA","uS","uL","uP","uR","uG"])U[k]=gl.getUniformLocation(p,k);
    n=all=small?17000:36000;const D=new Float32Array(n*4);for(let i=0;i<D.length;i++)D[i]=Math.random();
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,D,gl.STATIC_DRAW);const at=gl.getAttribLocation(p,"a");gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,4,gl.FLOAT,false,0,0);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);box.insertBefore(cv,box.firstChild);
    cv.addEventListener("webglcontextlost",()=>{dead=true;check();});
  }
  function size(){
    if(!gl)return;const w=cv.clientWidth,h=cv.clientHeight,r=Math.min(small?1.6:1.5,devicePixelRatio||1)*q;if(!w||!h)return;
    const a=Math.round(w*r),b=Math.round(h*r);if(a!==W||b!==H){W=cv.width=a;H=cv.height=b;}gl.viewport(0,0,W,H);gl.uniform1f(U.uA,w/h);gl.uniform1f(U.uS,(small?7.6:7.4)*r);gl.uniform1f(U.uP,Math.max(0,Math.min(1,(1.25-w/innerHeight)/.6)));
  }
  /* The colours follow the person's own colours: the first one for the red grains, the last one, a little warmer, for the gold. */
  function paint(){
    if(!gl)return;const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),a=rgb(prefs.grad[0]),g=rgb(prefs.grad.at(-1)),m=Math.max(...a,.01);
    gl.uniform3f(U.uR,...a.map(v=>Math.min(1,v/m*.92+.06)));gl.uniform3f(U.uG,Math.min(1,g[0]*1.2),g[1]*.92,g[2]*.62);gl.uniform1f(U.uL,root.dataset.theme==="dark"||!$("#auth-screen").classList.contains("hidden")?0:1);
  }
  function frame(t){
    raf=requestAnimationFrame(frame);const gap=t-last;if(gap<30)return;last=t;
    /* a slower phone gets fewer grains and a coarser picture, so the page itself always stays quick */
    if(gap<400){slow+=(gap-slow)*.05;if(slow>46&&n>all*.3){n=Math.round(n*.7);q=Math.max(.6,q*.85);slow=33;size();}}
    gl.uniform1f(U.uT,(t/1000)%3600);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.POINTS,0,n);
  }
  function check(){
    const o=on();if(o&&!gl)start();const live=o&&!!gl&&!dead;root.classList.toggle("sandy",live);
    const go=live&&!document.hidden&&!$("#modal-root")?.children.length;
    if(go&&!raf){size();paint();last=performance.now();raf=requestAnimationFrame(frame);}else if(!go&&raf){cancelAnimationFrame(raf);raf=0;}else if(live)paint();
  }
  addEventListener("resize",()=>{size();},{passive:true});document.addEventListener("visibilitychange",check);calm.addEventListener?.("change",check);
  new MutationObserver(check).observe($("#modal-root"),{childList:true});new MutationObserver(check).observe($("#auth-screen"),{attributes:true,attributeFilter:["class"]});
  /* after the page is on the screen and quiet, never before */
  const ready=()=>(window.requestIdleCallback||setTimeout)(()=>{const apply=applyPrefs;applyPrefs=function(){apply();check();};check();},{timeout:1500});
  document.readyState==="complete"?ready():addEventListener("load",ready,{once:true});
})();
