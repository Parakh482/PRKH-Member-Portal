(function(){
 const reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 if(reduced)return;
 function attach(el){
  if(el.dataset.loginMotion==="1")return;el.dataset.loginMotion="1";
  let frame=0,last=null;
  function draw(){frame=0;if(!last)return;const r=el.getBoundingClientRect();if(!r.width||!r.height)return;
   const x=Math.max(0,Math.min(1,(last.x-r.left)/r.width)),y=Math.max(0,Math.min(1,(last.y-r.top)/r.height));
   const coarse=window.matchMedia("(pointer:coarse)").matches;
   const maxX=coarse?5:8,maxY=coarse?6:10,scale=coarse?"1.008":"1.012";
   el.style.setProperty("--login-tilt-x",((.5-y)*maxX).toFixed(2)+"deg");
   el.style.setProperty("--login-tilt-y",((x-.5)*maxY).toFixed(2)+"deg");
   el.style.setProperty("--login-glare-x",(x*100).toFixed(1)+"%");el.style.setProperty("--login-glare-y",(y*100).toFixed(1)+"%");el.style.setProperty("--login-glare-opacity",coarse?".55":"1");el.style.setProperty("--login-motion-scale",scale);
  }
  function move(e){last={x:e.clientX,y:e.clientY};if(!frame)frame=requestAnimationFrame(draw)}
  function reset(){if(frame)cancelAnimationFrame(frame);frame=0;last=null;el.style.removeProperty("--login-tilt-x");el.style.removeProperty("--login-tilt-y");el.style.removeProperty("--login-glare-x");el.style.removeProperty("--login-glare-y");el.style.removeProperty("--login-glare-opacity");el.style.removeProperty("--login-motion-scale")}
  el.addEventListener("pointerdown",move,{passive:true});el.addEventListener("pointermove",move,{passive:true});el.addEventListener("pointerup",reset);el.addEventListener("pointerleave",reset);el.addEventListener("pointercancel",reset);
 }
 function scan(){document.querySelectorAll(".si-form,#tspdc-lg .tspdc-login-card").forEach(attach)}
 scan();const app=document.getElementById("app");if(app)new MutationObserver(scan).observe(app,{childList:true,subtree:true});
 new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});
})();
