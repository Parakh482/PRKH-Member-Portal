(function(){
 const init=()=>document.querySelectorAll(".prkh-particle-canvas:not([data-ready])").forEach(canvas=>{
  const host=canvas.parentElement,ctx=canvas.getContext("2d");if(!ctx)return;canvas.dataset.ready="1";
  let w=0,h=0,dpr=1,particles=[],pointer={x:-9999,y:-9999,active:false},raf=0,lastFrame=0,inView=true;
  const reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function build(){
   const r=host.getBoundingClientRect();w=Math.max(1,r.width);h=Math.max(1,r.height);
   dpr=Math.min(window.devicePixelRatio||1,1.75);
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
   const off=document.createElement("canvas");off.width=Math.round(w);off.height=Math.round(h);
   const ox=off.getContext("2d"),font=Math.min(w*.235,h*.49,190);
   ox.fillStyle="#fff";ox.textAlign="center";ox.textBaseline="middle";ox.font="900 "+font+"px system-ui,-apple-system,Segoe UI,sans-serif";ox.fillText("PRKH",w/2,h/2+font*.025,w*.86);
   const data=ox.getImageData(0,0,off.width,off.height).data,step=Math.max(3,Math.round(Math.min(w,h)/100)),next=[];
   for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step)if(data[(Math.floor(y)*off.width+Math.floor(x))*4+3]>110)next.push({x:x+(Math.random()-.5)*1.8,y:y+(Math.random()-.5)*1.8,tx:x,ty:y,vx:0,vy:0,spring:.018+Math.random()*.034,drag:.79+Math.random()*.13,wait:0,r:Math.random()*1.15+.65,a:Math.random()*.38+.58,hue:Math.random()<.16?275:220,speed:0});
   particles=next;lastFrame=0;
  }
  function draw(){
   raf=0;if(!inView||document.hidden)return;
   ctx.clearRect(0,0,w,h);const radius=Math.min(220,Math.max(135,w*.38));
   for(const p of particles){
    const dx=p.x-pointer.x,dy=p.y-pointer.y,dist=Math.hypot(dx,dy);
    if(pointer.active&&dist<radius){const force=(1-dist/radius)*9.2/(dist||1);p.vx+=dx*force;p.vy+=dy*force;p.wait=0}
    if(!pointer.active&&p.wait>0)p.wait--;else{p.vx+=(p.tx-p.x)*p.spring;p.vy+=(p.ty-p.y)*p.spring}
    p.vx*=p.drag;p.vy*=p.drag;p.x+=p.vx;p.y+=p.vy;p.speed=Math.min(1,Math.hypot(p.vx,p.vy)/5);
   }
   // Batch the soft glow into two passes instead of applying shadowBlur to every dot.
   for(const hue of [220,275]){
    ctx.beginPath();for(let i=0;i<particles.length;i+=3){const p=particles[i];if(p.hue===hue)ctx.moveTo(p.x+p.r+2,p.y),ctx.arc(p.x,p.y,p.r+1.2,0,Math.PI*2)}
    ctx.globalAlpha=.2;ctx.fillStyle=hue===275?"#cc82ff":"#6fa4ff";ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=7;ctx.fill();ctx.shadowBlur=0;
   }
   ctx.globalAlpha=1;
   for(const p of particles){ctx.beginPath();ctx.fillStyle="hsla("+p.hue+",100%,"+(72+p.speed*16)+"%,"+p.a+")";ctx.arc(p.x,p.y,p.r+p.speed*.6,0,Math.PI*2);ctx.fill()}
   if(!reduced||pointer.active)raf=requestAnimationFrame(tick);
  }
  function tick(ms){if(ms-lastFrame<32){raf=requestAnimationFrame(tick);return}lastFrame=ms;draw()}
  const start=()=>{if(!raf&&inView&&!document.hidden&&(!reduced||pointer.active))raf=requestAnimationFrame(tick)};
  const move=e=>{const r=canvas.getBoundingClientRect();pointer.x=e.clientX-r.left;pointer.y=e.clientY-r.top;pointer.active=true;for(const p of particles)p.wait=0;start()};
  canvas.addEventListener("pointermove",move,{passive:true});canvas.addEventListener("pointerdown",move,{passive:true});
  const release=()=>{pointer.active=false;for(const p of particles)p.wait=Math.random()*34;start()};
  canvas.addEventListener("pointerleave",release);canvas.addEventListener("pointerup",release);canvas.addEventListener("pointercancel",release);
  if("ResizeObserver"in window)new ResizeObserver(()=>{build();start()}).observe(host);else window.addEventListener("resize",()=>{build();start()});
  if("IntersectionObserver"in window)new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView)start();else{if(raf)cancelAnimationFrame(raf);raf=0}}).observe(canvas);
  document.addEventListener("visibilitychange",()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0}else start()});
  build();start();
 });
 new MutationObserver(init).observe(document.getElementById("app")||document.body,{childList:true,subtree:true});init();
})();
