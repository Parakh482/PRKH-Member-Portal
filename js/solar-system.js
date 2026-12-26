(function(){
 if(window.matchMedia&&window.matchMedia("(max-width:520px)").matches===false){}
 const canvas=document.createElement("canvas");canvas.id="prkh-solar-bg";canvas.setAttribute("aria-hidden","true");document.body.prepend(canvas);
 const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)return;
 let w=0,h=0,dpr=1,stars=[],raf=0,last=0,visible=true,elapsed=0,galaxies=[];
 const reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 const rand=(a,b)=>a+Math.random()*(b-a);
 function buildGalaxies(){
  // Procedural galaxy field: every visible star/cloud is drawn and animated
  // in canvas. No photographic image assets are used.
  const specs=[
   {x:.16,y:.22,size:.34,tilt:-.34,type:"spiral",arms:2,spin:.010,colors:[[112,157,255],[194,142,255],[255,215,180]],phase:.4},
   {x:.80,y:.20,size:.30,tilt:.48,type:"barred",arms:2,spin:-.008,colors:[[92,190,220],[154,150,255],[255,220,178]],phase:2.1},
   {x:.73,y:.77,size:.31,tilt:-.58,type:"elliptical",arms:0,spin:.003,colors:[[255,190,132],[224,151,206],[255,231,188]],phase:3.4},
   {x:.22,y:.78,size:.32,tilt:.20,type:"edge",arms:2,spin:.006,colors:[[126,165,255],[104,205,194],[255,220,180]],phase:4.7},
   {x:.49,y:.48,size:.23,tilt:-.18,type:"irregular",arms:0,spin:-.009,colors:[[194,145,255],[255,174,132],[115,196,255]],phase:5.8}
  ];
  galaxies=specs.map((g,gi)=>{
   const radius=Math.max(42,Math.min(w,h)*g.size*.48);
   const flat=g.type==="edge"?.19:g.type==="elliptical"?.72:.48;
   const count=Math.round(Math.max(300,Math.min(650,radius*2.1)));
   const stars=[];
   for(let i=0;i<count;i++){
    let rr,a,arm=-1;
    if(g.type==="spiral"||g.type==="barred"){
     arm=i%g.arms;rr=Math.pow(Math.random(),.72)*.96;
     a=arm*Math.PI*2/g.arms+rr*5.1+rand(-.30,.30);
     if(g.type==="barred"&&rr<.24)a+=rand(-.85,.85);
    }else if(g.type==="elliptical"){
     rr=Math.sqrt(Math.random())*.98;a=rand(0,Math.PI*2);
    }else if(g.type==="edge"){
     rr=rand(.08,1);a=rand(-.22,.22)+(Math.random()<.5?Math.PI:0);
    }else{
     rr=Math.sqrt(Math.random())*.95;a=rand(0,Math.PI*2);
    }
    const spread=g.type==="spiral"||g.type==="barred"?.035:.18;
    const jitter=rand(-spread,spread);
    let x=Math.cos(a)*rr+jitter,y=Math.sin(a)*rr*flat+jitter*.55;
    if(g.type==="irregular"){x*=rand(.72,1.22);y*=rand(.72,1.25)}
    stars.push({x,y,phase:rand(0,Math.PI*2),tw:rand(.35,1),r:rand(.35,1.35),a:rand(.25,.88),color:Math.floor(Math.random()*g.colors.length),hot:Math.random()<.055});
   }
   // Dense luminous knots trace young star-forming regions along spiral arms.
   const knots=[];
   for(let k=0;k<(g.type==="spiral"||g.type==="barred"?24:g.type==="irregular"?30:8);k++){
    const rr=rand(.22,.92),arm=k%Math.max(1,g.arms),ang=g.arms?arm*Math.PI*2/g.arms+rr*5.1:rand(0,Math.PI*2);
    knots.push({x:Math.cos(ang)*rr,y:Math.sin(ang)*rr*flat,r:rand(2.5,7),phase:rand(0,6.28)});
   }
   return {...g,radius,flat,stars,knots,drift:rand(2,5),phase:rand(0,6.28)};
  });
 }
 function drawGalaxies(t){
  for(const g of galaxies){
   const driftX=Math.sin(t*.022+g.phase)*g.drift;
   const driftY=Math.cos(t*.017+g.phase)*g.drift*.65;
   const cx=w*g.x+driftX,cy=h*g.y+driftY,r=g.radius;
   ctx.save();ctx.translate(cx,cy);ctx.rotate(g.tilt+(!reduce?t*g.spin:0));
   // Faint gas halo fades smoothly into the shared deep-space background.
   const halo=ctx.createRadialGradient(0,0,r*.03,0,0,r*1.12);
   halo.addColorStop(0,"rgba("+g.colors[0].join(",")+",.105)");
   halo.addColorStop(.34,"rgba("+g.colors[1].join(",")+",.052)");
   halo.addColorStop(1,"rgba(30,48,85,0)");
   ctx.fillStyle=halo;ctx.beginPath();ctx.ellipse(0,0,r,r*g.flat*2.0,0,0,Math.PI*2);ctx.fill();
   // Spiral arms and irregular nebulae: softly glowing gas knots, not a flat image.
   for(const k of g.knots){
    const pulse=reduce?1:.82+.18*Math.sin(t*.65+k.phase);
    const x=k.x*r,y=k.y*r;
    const cloud=ctx.createRadialGradient(x,y,0,x,y,k.r*2.8);
    cloud.addColorStop(0,"rgba("+g.colors[2].join(",")+","+(.16*pulse)+")");
    cloud.addColorStop(.32,"rgba("+g.colors[1].join(",")+","+( .075*pulse)+")");
    cloud.addColorStop(1,"rgba("+g.colors[1].join(",")+",0)");
    ctx.fillStyle=cloud;ctx.beginPath();ctx.arc(x,y,k.r*2.8,0,Math.PI*2);ctx.fill();
   }
   // Dark dust lanes cut through the central plane of disk galaxies.
   if(g.type==="spiral"||g.type==="barred"||g.type==="edge"){
    ctx.save();ctx.globalCompositeOperation="multiply";ctx.strokeStyle="rgba(1,4,12,.42)";
    ctx.lineWidth=Math.max(1,r*.025);ctx.beginPath();
    if(g.type==="edge"){ctx.moveTo(-r,-r*.018);ctx.quadraticCurveTo(0,r*.035,r,r*.005)}
    else{for(let arm=0;arm<g.arms;arm++){for(let j=0;j<=65;j++){const q=.18+j/65*.76,ang=arm*Math.PI+q*5.1+.12,x=Math.cos(ang)*q*r,y=Math.sin(ang)*q*r*g.flat;if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}}}
    ctx.stroke();ctx.restore();
   }
   // Star particles shimmer independently while the whole galaxy slowly turns.
   for(const p of g.stars){
    const tw=reduce?1:.72+.28*Math.sin(t*(.45+p.tw*.75)+p.phase);
    const alpha=p.a*tw*(p.hot?1.35:1);
    const x=p.x*r,y=p.y*r;
    ctx.beginPath();ctx.fillStyle="rgba("+g.colors[p.color].join(",")+","+Math.min(.95,alpha)+")";
    ctx.arc(x,y,p.r*(p.hot?1.35:1),0,Math.PI*2);ctx.fill();
    if(p.hot&&tw>.82){ctx.strokeStyle="rgba(220,232,255,"+(alpha*.32)+")";ctx.lineWidth=.45;ctx.beginPath();ctx.moveTo(x-2.2,y);ctx.lineTo(x+2.2,y);ctx.moveTo(x,y-2.2);ctx.lineTo(x,y+2.2);ctx.stroke()}
   }
   // Bright, softly layered stellar nucleus.
   const core=ctx.createRadialGradient(-r*.025,-r*.025,0,0,0,r*.36);
   core.addColorStop(0,"rgba(255,249,225,.78)");core.addColorStop(.12,"rgba("+g.colors[2].join(",")+",.46)");
   core.addColorStop(.42,"rgba("+g.colors[0].join(",")+",.18)");core.addColorStop(1,"rgba("+g.colors[0].join(",")+",0)");
   ctx.fillStyle=core;ctx.beginPath();ctx.ellipse(0,0,r*.36,r*.36*g.flat,0,0,Math.PI*2);ctx.fill();
   ctx.restore();
  }
 }
 function resize(){
  w=Math.max(1,innerWidth);h=Math.max(1,innerHeight);dpr=Math.min(devicePixelRatio||1,1.5);
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  const count=Math.max(90,Math.min(260,Math.round(w*h/5200)));
  stars=Array.from({length:count},()=>({x:Math.random()*w,y:Math.random()*h,z:rand(.25,1),r:rand(.35,1.25),phase:rand(0,Math.PI*2),rate:rand(.18,.75),base:rand(.20,.48),amp:rand(.08,.30),twinkle:rand(.25,1),bright:Math.random()<.07,hue:rand(195,225)}));
  buildGalaxies();draw(0);
 }
 function starfield(t){
  ctx.fillStyle="#02040a";ctx.fillRect(0,0,w,h);
  const neb=ctx.createRadialGradient(w*.72,h*.42,0,w*.72,h*.42,Math.max(w,h)*.72);
  neb.addColorStop(0,"rgba(18,31,58,.20)");neb.addColorStop(.55,"rgba(7,15,31,.11)");neb.addColorStop(1,"rgba(1,3,8,0)");
  ctx.fillStyle=neb;ctx.fillRect(0,0,w,h);
  drawGalaxies(t);
  for(const s of stars){
   const slow=.5+.5*Math.sin(t*s.rate+s.phase);
   const shimmer=.5+.5*Math.sin(t*(s.rate*3.7+.55)+s.phase*1.73);
   const glint=Math.pow(Math.max(0,Math.sin(t*(s.rate*2.1+.9)+s.phase*2.31)),12);
   const tw=reduce?s.base:Math.max(.08,Math.min(.88,s.base+s.amp*s.twinkle*((slow-.5)*.72+(shimmer-.5)*.42+glint*.48)));
   const a=Math.min(.94,tw*(.20+s.z*.72)*(s.bright?1.22:1));
   ctx.beginPath();ctx.fillStyle="hsla("+s.hue+",72%,"+(s.bright?"88%":"80%")+","+a+")";ctx.arc(s.x,s.y,s.r*s.z*(s.bright?1.12:1),0,Math.PI*2);ctx.fill();
   if(s.bright&&s.z>.72&&tw>.72){ctx.strokeStyle="rgba(190,214,255,"+(a*.38)+")";ctx.lineWidth=.45;ctx.beginPath();ctx.moveTo(s.x-2.5,s.y);ctx.lineTo(s.x+2.5,s.y);ctx.moveTo(s.x,s.y-2.5);ctx.lineTo(s.x,s.y+2.5);ctx.stroke()}
  }
 }
 const planets=[
  {name:"Mercury",r:.95,orbit:30,speed:1.22,color:"#b7aaa0"},
  {name:"Venus",r:1.45,orbit:46,speed:.88,color:"#d8b98a"},
  {name:"Earth",r:1.55,orbit:64,speed:.70,color:"#78a9d8"},
  {name:"Mars",r:1.18,orbit:82,speed:.56,color:"#c77b62"},
  {name:"Jupiter",r:3.9,orbit:112,speed:.31,color:"#d8b99a"},
  {name:"Saturn",r:3.25,orbit:145,speed:.23,color:"#d8c49a",ring:true},
  {name:"Uranus",r:2.15,orbit:174,speed:.17,color:"#8ccbd0"},
  {name:"Neptune",r:2.05,orbit:199,speed:.135,color:"#668bdc"}
 ];
 function sphere(x,y,r,base,glow){
  const g=ctx.createRadialGradient(x-r*.35,y-r*.4,r*.08,x,y,r*1.18);
  g.addColorStop(0,"#fff");g.addColorStop(.16,base);g.addColorStop(.72,base);g.addColorStop(1,"#070a12");
  ctx.save();ctx.shadowColor=glow;ctx.shadowBlur=Math.max(2,r*2.5);ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 function solar(t){
  const scale=Math.min(1,w/760,h/560);
  const orbitScale=Math.max(.55,Math.min(1.0,scale));
  // The Sun carries the whole system forward; planets orbit while that shared
  // forward motion turns their paths into projected helices (a moving reference frame).
  const travelSpeed=12,span=w+520;
  const cx=((w*.53+t*travelSpeed+260)%span)-260;
  const cy=h*.51+Math.sin(t*.055)*Math.min(34,h*.05);
  ctx.save();ctx.translate(cx,cy);
  for(let i=planets.length-1;i>=0;i--){
   const p=planets[i],rx=p.orbit*orbitScale,ry=rx*.58;
   ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);
   ctx.strokeStyle="rgba(145,169,207,"+(i<4?".10":".075")+")";ctx.lineWidth=.65;ctx.stroke();
  }
  // Short, fading trails reveal each planet's helical track as the Sun moves onward.
  const trailSeconds=5.2,trailSteps=30;
  for(let i=planets.length-1;i>=0;i--){
   const p=planets[i],rx=p.orbit*orbitScale,ry=rx*.58;
   ctx.beginPath();
   for(let j=0;j<=trailSteps;j++){
    const age=trailSeconds*(j/trailSteps),a=(t-age)*p.speed+(i*.92);
    const x=-travelSpeed*age+Math.cos(a)*rx;
    const y=Math.sin(a)*ry;
    if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
   }
   ctx.strokeStyle="rgba(154,190,235,"+(i<4?".13":".19")+")";
   ctx.lineWidth=Math.max(.55,p.r*.22);ctx.lineCap="round";ctx.stroke();
  }
  // Distant planets first, then inner planets for natural overlap.
  for(let i=planets.length-1;i>=0;i--){
   const p=planets[i],rx=p.orbit*orbitScale,ry=rx*.58;
   const a=t*p.speed+(i*.92);
   const x=Math.cos(a)*rx,y=Math.sin(a)*ry;
   if(p.ring){
    ctx.save();ctx.translate(x,y);ctx.rotate(-.32);ctx.strokeStyle="rgba(213,197,159,.65)";ctx.lineWidth=1.35;ctx.beginPath();ctx.ellipse(0,0,p.r*1.9,p.r*.68,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle="rgba(160,146,125,.38)";ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(0,0,p.r*2.2,p.r*.8,0,0,Math.PI*2);ctx.stroke();ctx.restore();
   }
   sphere(x,y,p.r,p.color,"rgba(150,180,255,.22)");
   if(p.name==="Earth"){ctx.fillStyle="rgba(111,186,137,.8)";ctx.beginPath();ctx.arc(x-p.r*.22,y-p.r*.1,p.r*.34,0,Math.PI*2);ctx.fill()}
  }
  // Sun: bright photospheric disc, soft corona and restrained surface granulation.
  const sr=Math.max(9,Math.min(15,12*orbitScale));
  const corona=ctx.createRadialGradient(0,0,sr*.7,0,0,sr*5.2);
  corona.addColorStop(0,"rgba(255,220,151,.42)");corona.addColorStop(.22,"rgba(255,156,65,.16)");corona.addColorStop(1,"rgba(255,112,36,0)");
  ctx.fillStyle=corona;ctx.beginPath();ctx.arc(0,0,sr*5.2,0,Math.PI*2);ctx.fill();
  const sun=ctx.createRadialGradient(-sr*.28,-sr*.34,sr*.08,0,0,sr);
  sun.addColorStop(0,"#fff9d9");sun.addColorStop(.28,"#ffe9a3");sun.addColorStop(.68,"#ffb84e");sun.addColorStop(1,"#d85a1c");
  ctx.save();ctx.shadowColor="rgba(255,171,73,.95)";ctx.shadowBlur=sr*2.8;ctx.fillStyle=sun;ctx.beginPath();ctx.arc(0,0,sr,0,Math.PI*2);ctx.fill();ctx.restore();
  for(let i=0;i<34;i++){const a=i*2.399,tone=.5+.5*Math.sin(i*12.7);const rr=sr*Math.sqrt((i+.5)/34)*.92;ctx.fillStyle="rgba(160,67,20,"+(.035+tone*.035)+")";ctx.beginPath();ctx.arc(Math.cos(a)*rr,Math.sin(a)*rr,Math.max(.22,sr*.025),0,Math.PI*2);ctx.fill()}
  ctx.restore();
 }
 function draw(t){starfield(t);solar(t)}
 function frame(ms){raf=0;if(document.hidden||!visible)return;if(ms-last<32){raf=requestAnimationFrame(frame);return}const dt=Math.min(.06,(ms-last||32)/1000);last=ms;if(!reduce)elapsed+=dt;draw(elapsed);if(!reduce)raf=requestAnimationFrame(frame)}
 function run(){if(raf)cancelAnimationFrame(raf);raf=0;if(!document.hidden&&visible&&!reduce)raf=requestAnimationFrame(frame);else draw(elapsed)}
 document.addEventListener("visibilitychange",run,{passive:true});
 if("IntersectionObserver"in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;run()}).observe(canvas);
 window.addEventListener("resize",resize,{passive:true});resize();run();
})();
