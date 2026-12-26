/* page-open fade-up (one time) and touch/click ripple on buttons */
/* page-open fade-up now starts once, from the gate script in <head> */
(function(){if(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches)return;
document.addEventListener("pointerdown",function(e){var b=e.target.closest&&e.target.closest("button");if(!b||b.disabled)return;
 var r=b.getBoundingClientRect(),d=Math.max(r.width,r.height)*2,s=document.createElement("span");
 s.className="rpl";s.style.cssText="width:"+d+"px;height:"+d+"px;left:"+(e.clientX-r.left-d/2)+"px;top:"+(e.clientY-r.top-d/2)+"px";
 b.appendChild(s);setTimeout(function(){s.remove()},700)},{passive:true})})();
