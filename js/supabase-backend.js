/* SUPABASE BACKEND. The app talks to data only through TSPDC.use("db"|"user"|"downloads").
   Data lives in one table (tspdc_docs: collection, id, data jsonb) protected by row-level security.
   Students read through the public key; staff sign in with Supabase Auth (email + password). */
(function(){
const API="https://edwrvyxrejhgafpylegu.supabase.co",KEY="sb_publishable_hgAymqe5ILW73fjK6v0CIQ_P74FGyJY",T="tspdc_docs",SK="tspdc_sb_session",POLL=15000;
const enc=encodeURIComponent,copy=v=>JSON.parse(JSON.stringify(v));
const perm=m=>Object.assign(new Error(m),{code:"permission-denied"});
let S=null;try{S=JSON.parse(localStorage.getItem(SK)||"null")}catch(e){S=null}
let LV=null;
const saveS=()=>{try{S?localStorage.setItem(SK,JSON.stringify(S)):localStorage.removeItem(SK)}catch(e){}drawPill()};
async function gotrue(method,path,body,bearer){
 const h={apikey:KEY,"Content-Type":"application/json"};if(bearer)h.Authorization="Bearer "+bearer;
 const r=await fetch(API+"/auth/v1/"+path,{method,headers:h,body:method=="GET"||method=="DELETE"?undefined:JSON.stringify(body||{})});
 const tx=await r.text();let j={};try{j=tx?JSON.parse(tx):{}}catch(e){}
 if(!r.ok)throw new Error(j.error_description||j.msg||j.message||("Login failed ("+r.status+")"));return j}
const authCall=(path,body,bearer)=>gotrue("POST",path,body,bearer);
function aalOf(t){try{return JSON.parse(atob(String(t).split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).aal||"aal1"}catch(e){return"aal1"}}
let ADMIN_OTP_REQUIRED=false,ADMIN_OTP_VERIFIED=false;
const needs2fa=()=>!!S&&(ADMIN_OTP_REQUIRED||LV===null||(LV>=2&&!ADMIN_OTP_VERIFIED));
function adopt(j){S={access_token:j.access_token,refresh_token:j.refresh_token,expires_at:Date.now()+(j.expires_in||3600)*1000,email:String((j.user&&j.user.email)||(S&&S.email)||"").toLowerCase(),aal:aalOf(j.access_token)};LV=null;ADMIN_OTP_REQUIRED=false;ADMIN_OTP_VERIFIED=false;verifiedCheckAt=0;EMAIL_UNVERIFIED=false;saveS()}
let refreshing=null,LEVEL_ERR=false,EMAIL_UNVERIFIED=false,verifiedCheckAt=0;
async function token(){
 if(!S)return null;
 if(S.expires_at-Date.now()<=60000){
  if(!refreshing)refreshing=authCall("token?grant_type=refresh_token",{refresh_token:S.refresh_token}).then(adopt)
   .catch(e=>{if(!(e instanceof TypeError)){S=null;LV=null;saveS()}}).finally(()=>{refreshing=null});
  await refreshing;
 }
 if(!S||S.expires_at-Date.now()<=0)return null;
 if(Date.now()-verifiedCheckAt>30000){
  try{const u=await gotrue("GET","user",null,S.access_token);verifiedCheckAt=Date.now();
   if(!u.email_confirmed_at){EMAIL_UNVERIFIED=true;S=null;LV=null;saveS();return null}
   EMAIL_UNVERIFIED=false;
  }catch(e){if(/email_not_confirmed|email not confirmed/i.test(String(e.message))){EMAIL_UNVERIFIED=true;S=null;LV=null;saveS();return null}}
 }
 return S?S.access_token:null
}
async function adminEmailOtp(action,code){
 const t=await token();if(!t)throw new Error("Your session expired. Sign in again.");
 let r;try{r=await fetch(API+"/functions/v1/admin-email-otp",{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+t,"Content-Type":"application/json"},body:JSON.stringify({action,code})})}
 catch(e){throw new Error("Unable to connect to the email verification service.")}
 const j=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(j.error||"Email not found or unable to receive verification code.");
 return j
}
async function rest(method,qs,body,prefer,fn){
 const t=await token(),h={apikey:KEY,"Content-Type":"application/json"};if(t)h.Authorization="Bearer "+t;if(prefer)h.Prefer=prefer;
 const url=API+"/rest/v1/"+(fn?"rpc/"+fn:T+(qs?"?"+qs:""));
 const r=await fetch(url,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)});
 const tx=await r.text();let j=null;try{j=tx?JSON.parse(tx):null}catch(e){}
 if(!r.ok){const m=(j&&(j.message||j.hint))||("Database error "+r.status);
  if(r.status==401||r.status==403||(j&&j.code=="42501"))throw perm("permission-denied: "+m);throw new Error(m)}
 return j==null?[]:j}
/* ---- documents and queries ---- */
const snap=(id,d)=>({id,exists:d!==undefined,data:()=>d===undefined?undefined:copy(d)});
const nid=(c,id)=>c=="staff"?String(id).toLowerCase():String(id);
async function fetchAll(c,f){
 let qs="select=id,data&collection=eq."+enc(c);
 f.forEach(([k,op,v])=>{if(op=="==")qs+="&data->>"+enc(k)+"=eq."+enc(String(v))});
 let out=[],off=0;
 for(;;){const rows=await rest("GET",qs+"&order=id.asc&limit=1000&offset="+off);out=out.concat(rows);if(rows.length<1000)break;off+=1000}
 return out}
const LST=new Set();
const fire=()=>LST.forEach(l=>l.tick());
function listen(compute,ok,err){
 let alive=true,busy=false,again=false,last=null;
 const tick=async()=>{
  if(!alive)return;if(busy){again=true;return}busy=true;
  try{const r=await compute();if(alive&&r.sig!==last){last=r.sig;ok(r.snap)}}
  catch(e){if(alive&&last===null&&err)err(e)}
  finally{busy=false;if(again){again=false;tick()}}};
 const entry={tick};LST.add(entry);tick();
 return()=>{alive=false;LST.delete(entry)}}
setInterval(()=>{if(!document.hidden)fire()},POLL);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)fire()});
function doc(p){
 const i=p.indexOf("/"),c=p.slice(0,i),id=p.slice(i+1),k=nid(c,id),q="collection=eq."+enc(c)+"&id=eq."+enc(k);
 const read=async()=>{const r=await rest("GET","select=data&"+q);return r[0]?r[0].data:undefined};
 const put=async v=>{
  /* Journal staff updates use PATCH, not POST-upsert: this lets RLS distinguish
     an existing journal edit from creating a new journal (admin only). */
  if((c=="journals"||(c=="vault"&&/__j(h|p)?_/.test(k)))&&await read()!==undefined)
   return rest("PATCH",q,{data:copy(v)},"return=minimal");
  return rest("POST","on_conflict=collection,id",[{collection:c,id:k,data:copy(v)}],"resolution=merge-duplicates,return=minimal")
 };
 return{
  async get(){return snap(id,await read())},
  async set(v){await put(v);fire()},
  async update(v){const o=await read();if(o===undefined)throw new Error("not-found: "+p);await put({...o,...copy(v)});fire()},
  async delete(){const o=await read();if(o===undefined)return;
   const r=await rest("DELETE",q,undefined,"return=representation");if(!r.length)throw perm("permission-denied: "+p);fire()},
  onSnapshot(ok,err){return listen(async()=>{const d=await read();return{sig:d===undefined?"-":JSON.stringify(d),snap:snap(id,d)}},ok,err)}}}
function col(c,f=[],ob=null,lim=0){
 const rows=async()=>{let a=await fetchAll(c,f);
  if(ob)a.sort((x,y)=>{const m=x.data[ob[0]],n=y.data[ob[0]];return(m>n?1:m<n?-1:0)*(ob[1]=="desc"?-1:1)});
  if(lim)a=a.slice(0,lim);return a};
 return{
  where:(k,op,v)=>col(c,[...f,[k,op,v]],ob,lim),
  orderBy:(k,d)=>col(c,f,[k,d||"asc"],lim),
  limit:n=>col(c,f,ob,n),
  async get(){const a=(await rows()).map(r=>snap(r.id,r.data));return{docs:a,size:a.length,docChanges:()=>[]}},
  onSnapshot(ok,err){let prev=new Map();
   return listen(async()=>{const a=await rows();
    const cur=new Map(a.map(r=>[r.id,JSON.stringify(r.data)])),ch=[];
    a.forEach(r=>{const o=prev.get(r.id),n=cur.get(r.id);if(o===undefined)ch.push({type:"added",doc:snap(r.id,r.data)});else if(o!==n)ch.push({type:"modified",doc:snap(r.id,r.data)})});
    prev.forEach((v,id)=>{if(!cur.has(id))ch.push({type:"removed",doc:snap(id,undefined)})});
    prev=cur;
    return{sig:a.map(r=>r.id+JSON.stringify(r.data)).join("|"),snap:{docs:a.map(r=>snap(r.id,r.data)),size:a.length,docChanges:()=>ch}}},ok,err)}}}
/* ---- staff identity ---- */
async function myLevel(){
 if(LV!==null)return LV;
 if(!S){LV=0;ADMIN_OTP_REQUIRED=false;ADMIN_OTP_VERIFIED=false;drawPill();return 0}
 for(let i=0;i<5;i++){
  const t=await token();
  if(!S){LV=0;drawPill();return 0}
  if(t){try{
   LV=Number(await rest("POST","",{},null,"tspdc_level"))||0;
   if(LV>=2){ADMIN_OTP_VERIFIED=true;ADMIN_OTP_REQUIRED=false}
   else if(LV===0){
    try{const gate=await adminEmailOtp("status");if(gate.isAdmin){ADMIN_OTP_VERIFIED=!!gate.verified;ADMIN_OTP_REQUIRED=!gate.verified}else{ADMIN_OTP_VERIFIED=false;ADMIN_OTP_REQUIRED=false}}
    catch(e){ADMIN_OTP_VERIFIED=false;ADMIN_OTP_REQUIRED=false}
   }else{ADMIN_OTP_VERIFIED=false;ADMIN_OTP_REQUIRED=false}
   LEVEL_ERR=false;drawPill();return LV
  }catch(e){}}
  await new Promise(r=>setTimeout(r,600*(i+1)))}
 LEVEL_ERR=true;drawPill();return 0}
const user={async canEdit(){return(await myLevel())>=2},async can(){return(await myLevel())>=1},async me(){return{id:S?S.email:""}}};
const downloads={async save({filename,data}){const a=document.createElement("a");a.href=URL.createObjectURL(data);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}};
async function pushCall(action,body={},withAuth=false){
 const h={apikey:KEY,"Content-Type":"application/json"};
 if(withAuth){const t=await token();if(t)h.Authorization="Bearer "+t}
 const r=await fetch(API+"/functions/v1/push",{method:"POST",headers:h,body:JSON.stringify({action,...body})});
 const j=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(j.error||("Push request failed ("+r.status+")"));
 return j
}
const media={
 async upload(blob,path){
  const t=await token();if(!t||needs2fa())throw new Error("Sign in as the administrator and finish 2-step verification first.");
  if((await myLevel())<2)throw new Error("Only the verified administrator can upload college photos.");
  const p=String(path).split("/").map(enc).join("/");
  const r=await fetch(API+"/storage/v1/object/portal-media/"+p,{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+t,"Content-Type":blob.type||"image/webp"},body:blob});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||j.error||("Photo upload failed ("+r.status+")"));return path
 },
 async remove(path){
  if(!path)return true;const t=await token();if(!t||needs2fa()||(await myLevel())<2)throw new Error("Only the verified administrator can remove college photos.");
  const r=await fetch(API+"/storage/v1/object/portal-media",{method:"DELETE",headers:{apikey:KEY,Authorization:"Bearer "+t,"Content-Type":"application/json"},body:JSON.stringify({prefixes:[String(path)]})});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||j.error||("Photo removal failed ("+r.status+")"));return true
 },
 publicUrl(path){return path?API+"/storage/v1/object/public/portal-media/"+String(path).split("/").map(enc).join("/"):""}
};
const svc={db:{doc,collection:c=>col(c),rpc:(fn,a)=>rest("POST","",a||{},null,fn)},user,downloads,push:{call:pushCall},media};
/* ---- staff login (button at bottom right) ---- */
async function signIn(email,pw){if(S&&S.access_token)throw new Error("A staff account is already logged in on this browser. Sign out of that account first, then sign in with another staff account.");if(window.__tspdcHasStudentSession&&await window.__tspdcHasStudentSession())throw new Error("A student account is already logged in on this browser. Log out of the student account first, then sign in as staff.");adopt(await authCall("token?grant_type=password",{email:String(email).trim(),password:pw}))}
async function signOut(){const t=S&&S.access_token;try{if(t)await authCall("logout",{},t)}catch(e){}S=null;LV=null;saveS();location.reload()}
const INP="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:8px;box-sizing:border-box;font:inherit",LB="display:block;font-size:13px;margin-top:10px",BTN="padding:8px 14px;border:1px solid #cbd5e1;background:#fff;border-radius:8px;font:inherit;cursor:pointer",PRI="padding:8px 14px;border:0;background:#1c4e9f;color:#fff;border-radius:8px;font:inherit;cursor:pointer";
const ERR='<div id="tspdc-er" role="alert" style="color:#b91c1c;font-size:13px;min-height:18px;margin-top:8px"></div>';
const BTNS=(ok)=>'<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px"><button type="button" id="tspdc-cx" style="'+BTN+'">Cancel</button><button type="submit" id="tspdc-go" style="'+PRI+'">'+ok+'</button></div>';
const card=h=>'<form id="tspdc-f" class="tspdc-login-card" style="background:#fff;color:#0f172a;border-radius:18px;padding:24px;width:100%;max-width:380px;box-shadow:0 24px 70px rgba(2,12,35,.32);box-sizing:border-box">'+h+'</form>';
const friendly=m=>/email_not_confirmed|email not confirmed/i.test(m)?"Email verification is pending. Open the confirmation link sent to your email, then sign in again.":/invalid login|invalid_credentials/i.test(m)?"Wrong email or password.":/totp|code/i.test(m)&&/invalid|expired|incorrect/i.test(m)?"That code is wrong or has expired. Enter the newest code from your email.":m;
function modal(){
 const styleId="tspdc-login-motion";
 if(!document.getElementById(styleId)){
  const st=document.createElement("style");st.id=styleId;
  st.textContent=`
   #tspdc-lg{background:radial-gradient(ellipse at 18% 18%,rgba(59,130,246,.34),transparent 42%),radial-gradient(ellipse at 82% 78%,rgba(14,165,233,.25),transparent 40%),rgba(7,18,39,.78)!important;backdrop-filter:blur(9px);-webkit-backdrop-filter:blur(9px);animation:tspdcLoginFade .24s ease-out both}
   #tspdc-lg .tspdc-login-card{animation:tspdcLoginPop .42s cubic-bezier(.2,.8,.2,1) both;border:1px solid rgba(255,255,255,.72)}
   #tspdc-lg .tspdc-login-card{position:relative;isolation:isolate;overflow:hidden;background:rgba(10,28,52,.66)!important;color:#f8fafc!important;border:1px solid rgba(255,255,255,.32)!important;-webkit-backdrop-filter:blur(22px) saturate(145%);backdrop-filter:blur(22px) saturate(145%);box-shadow:0 24px 70px rgba(2,12,35,.42),inset 0 1px 0 rgba(255,255,255,.16)!important}
   #tspdc-lg .tspdc-login-card:before{content:"PRKH";position:absolute;inset:0;display:grid;place-items:center;z-index:0;pointer-events:none;font:900 clamp(64px,16vw,112px)/1 system-ui,sans-serif;letter-spacing:.08em;color:rgba(255,255,255,.075);text-shadow:0 2px 18px rgba(147,197,253,.10)}
   #tspdc-lg .tspdc-login-card>*{position:relative;z-index:1}
   #tspdc-lg h3{font-size:21px;letter-spacing:-.45px;color:#fff}
   #tspdc-lg .tspdc-login-card p{color:#dbeafe!important}
   #tspdc-lg .tspdc-login-card label{color:#f1f5f9!important}
   #tspdc-lg .tspdc-login-card input{background:rgba(255,255,255,.96);color:#0f172a}
   #tspdc-lg input{transition:border-color .18s ease,box-shadow .18s ease,background .18s ease}
   #tspdc-lg input:focus{outline:none;border-color:#2563eb!important;box-shadow:0 0 0 4px rgba(37,99,235,.13);background:#fbfdff}
   #tspdc-lg button{transition:transform .16s ease,box-shadow .16s ease,background .16s ease,opacity .16s ease}
   #tspdc-lg button[type=submit]{background:linear-gradient(115deg,#174b91,#2563c7)!important;box-shadow:0 5px 14px rgba(29,78,216,.22)}
   #tspdc-lg button[type=submit]:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 8px 19px rgba(29,78,216,.3)}
   #tspdc-lg button:active:not(:disabled){transform:scale(.98)}
   #tspdc-lg button:disabled{opacity:.72;cursor:wait}
   @keyframes tspdcLoginFade{from{opacity:0}to{opacity:1}}
   @keyframes tspdcLoginPop{0%{opacity:0;filter:blur(5px)}100%{opacity:1;filter:blur(0)}}
   @media(prefers-reduced-motion:reduce){#tspdc-lg,#tspdc-lg .tspdc-login-card{animation:none!important;transition:none!important}#tspdc-lg input,#tspdc-lg button{transition:none!important}}
   @media(max-width:420px){#tspdc-lg .tspdc-login-card{padding:20px!important;border-radius:16px!important}}
  `;
  document.head.appendChild(st)
 }
 let w=document.getElementById("tspdc-lg");
 if(!w){w=document.createElement("div");w.id="tspdc-lg";w.setAttribute("role","dialog");w.setAttribute("aria-modal","true");w.setAttribute("aria-label","Staff login");
  w.style.cssText="position:fixed;inset:0;z-index:200;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px;font:15px system-ui,sans-serif;overflow:auto";
  document.body.appendChild(w);w.addEventListener("click",e=>{if(e.target===w)w.remove()});w.addEventListener("keydown",e=>{if(e.key=="Escape")w.remove()})}
 return w
}
function wire(w,label,onSubmit){
 const f=w.querySelector("#tspdc-f"),er=w.querySelector("#tspdc-er"),go=w.querySelector("#tspdc-go"),cx=w.querySelector("#tspdc-cx");
 if(cx)cx.onclick=()=>w.remove();
 f.onsubmit=async e=>{e.preventDefault();er.textContent="";go.disabled=true;go.textContent="Please wait…";
  try{await onSubmit()}catch(x){er.textContent=friendly(String(x.message||x));go.disabled=false;go.textContent=label}};
 const first=f.querySelector("input");if(first)first.focus()}
function stepLogin(mode){
 const w=modal();
 if(!mode){
  w.innerHTML=card('<h3 style="margin:0 0 4px">Staff login</h3><p style="margin:0;color:#475569;font-size:13px">Choose your staff account type. Students should use Student login.</p><div style="display:grid;gap:10px;margin-top:18px"><button type="button" id="tspdc-admin-mode" style="'+PRI+'">Admin login</button><button type="button" id="tspdc-faculty-mode" style="'+BTN+'">Faculty login</button></div><div style="display:flex;justify-content:flex-end;margin-top:12px"><button type="button" id="tspdc-cx" style="'+BTN+'">Cancel</button></div>');
  w.querySelector("#tspdc-admin-mode").onclick=()=>stepLogin("admin");
  w.querySelector("#tspdc-faculty-mode").onclick=()=>stepLogin("faculty");
  w.querySelector("#tspdc-cx").onclick=()=>w.remove();
  return;
 }
 if(mode==="admin"){
  w.innerHTML=card('<h3 style="margin:0 0 4px">Admin login</h3><p style="margin:0;color:#475569;font-size:13px">Enter your registered admin email and password. An 8-digit OTP will be sent to this email.</p><label for="tspdc-em" style="'+LB+'">Email address</label><input id="tspdc-em" type="email" autocomplete="username" required placeholder="name@example.com" style="'+INP+'"><label for="tspdc-pw" style="'+LB+'">Password</label><div style="display:flex;align-items:stretch;gap:8px"><input id="tspdc-pw" type="password" autocomplete="current-password" required style="flex:1;min-width:0;'+INP+'"><button type="button" id="tspdc-pw-toggle" aria-controls="tspdc-pw" aria-pressed="false" style="border:1px solid #cbd5e1;border-radius:10px;padding:0 12px;background:#fff;color:#334155;font:inherit;cursor:pointer">Show</button></div>'+ERR+BTNS("Continue"));
  const pw=w.querySelector("#tspdc-pw"),toggle=w.querySelector("#tspdc-pw-toggle");
  if(toggle&&pw)toggle.onclick=()=>{const show=pw.type==="password";pw.type=show?"text":"password";toggle.textContent=show?"Hide":"Show";toggle.setAttribute("aria-pressed",String(show))};
  wire(w,"Continue",async()=>{
   const email=String(w.querySelector("#tspdc-em").value||"").trim().toLowerCase();
   const password=String(w.querySelector("#tspdc-pw").value||"");
   if(!email)throw new Error("Email address is required.");
   if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))throw new Error("Please enter a valid email address.");
   if(!password)throw new Error("Password is required.");
   await signIn(email,password);
   try{
    await adminEmailOtp("send");
    LV=0;ADMIN_OTP_REQUIRED=true;ADMIN_OTP_VERIFIED=false;drawPill();
    stepAdminEmailCode(email);
   }catch(e){
    const t=S&&S.access_token;try{if(t)await authCall("logout",{},t)}catch(x){}
    S=null;LV=null;ADMIN_OTP_REQUIRED=false;ADMIN_OTP_VERIFIED=false;saveS();
    throw e;
   }
  });
  return;
 }
 w.innerHTML=card('<h3 style="margin:0 0 4px">Faculty login</h3><p style="margin:0;color:#475569;font-size:13px">Enter your registered faculty email. We will send a one-time code to that email. No password is required.</p><label for="tspdc-em" style="'+LB+'">Registered email address</label><input id="tspdc-em" type="email" autocomplete="email" required placeholder="name@example.com" style="'+INP+'"><p style="margin:5px 0 8px;color:#64748b;font-size:12px">Use an active email address already registered by the administrator.</p>'+ERR+BTNS("Send email code"));
 wire(w,"Send email code",async()=>{
  const email=String(w.querySelector("#tspdc-em").value||"").trim().toLowerCase();
  if(!email)throw new Error("Email address is required.");
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))throw new Error("Please enter a valid email address.");
  if(S&&S.access_token)throw new Error("A staff account is already logged in. Sign out first.");
  if(window.__tspdcHasStudentSession&&await window.__tspdcHasStudentSession())throw new Error("Log out of the student account first, then sign in as faculty.");
  try{await authCall("otp",{email,create_user:false})}
  catch(e){if(/signups? not allowed|user not found/i.test(String(e.message)))throw new Error("This email is not registered as faculty. Please contact the administrator.");throw e}
  stepFacultyCode(email);
 });
}
function stepAdminEmailCode(email){
 const w=modal();
 w.innerHTML=card('<h3 style="margin:0 0 4px">Verify Admin email</h3><p style="margin:0;color:#475569;font-size:13px">Enter the 8-digit OTP sent to <b></b>. The code expires in 10 minutes.</p><label for="tspdc-em" style="'+LB+'">Email address</label><input id="tspdc-em" type="email" readonly style="'+INP+';opacity:.8"><label for="tspdc-cd" style="'+LB+'">Email verification code</label><input id="tspdc-cd" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" autocomplete="one-time-code" required style="'+INP+';letter-spacing:4px;font-size:20px;text-align:center"><button type="button" id="tspdc-resend" style="'+BTN+';margin-top:8px">Resend code</button>'+ERR+BTNS("Verify OTP"));
 w.querySelector("p b").textContent=email;w.querySelector("#tspdc-em").value=email;
 w.querySelector("#tspdc-resend").onclick=async()=>{const b=w.querySelector("#tspdc-resend");b.disabled=true;try{const result=await adminEmailOtp("send");const e=w.querySelector("#tspdc-er");if(e)e.textContent=result.message||"Check your inbox for the verification code."; }catch(e){const er=w.querySelector("#tspdc-er");if(er)er.textContent=e.message||"Could not resend OTP."}finally{setTimeout(()=>{if(b.isConnected)b.disabled=false},60000)}};
 wire(w,"Verify OTP",async()=>{
  const code=String(w.querySelector("#tspdc-cd").value||"").replace(/\D/g,"");
  if(!code)throw new Error("OTP is required.");
  if(code.length!==8)throw new Error("Please enter an 8-digit OTP.");
  await adminEmailOtp("verify",code);
  ADMIN_OTP_REQUIRED=false;ADMIN_OTP_VERIFIED=true;LV=null;
  const level=await myLevel();
  if(level<2)throw new Error("Email verification could not be confirmed for this administrator account. Please sign in again.");
  location.reload();
 });
}
function stepFacultyCode(email){
 const w=modal();
 w.innerHTML=card('<h3 style="margin:0 0 4px">Verify faculty email</h3><p style="margin:0;color:#475569;font-size:13px">Enter the 8-digit one-time code sent to <b></b>.</p><label for="tspdc-em" style="'+LB+'">Email address</label><input id="tspdc-em" type="email" readonly style="'+INP+';opacity:.8"><label for="tspdc-cd" style="'+LB+'">Email verification code</label><input id="tspdc-cd" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" autocomplete="one-time-code" required style="'+INP+';letter-spacing:4px;font-size:20px;text-align:center">'+ERR+BTNS("Verify and sign in"));
 w.querySelector("p b").textContent=email;w.querySelector("#tspdc-em").value=email;
 wire(w,"Verify and sign in",async()=>{
  const code=String(w.querySelector("#tspdc-cd").value||"").replace(/\D/g,"");
  if(code.length!==8)throw new Error("Enter the 8-digit code from your email.");
  const session=await authCall("verify",{email,token:code,type:"email"});
  adopt(session);
  const level=await myLevel();
  if(level<1||level>=2){
   const t=S&&S.access_token;try{if(t)await authCall("logout",{},t)}catch(e){}
   S=null;LV=null;saveS();
   throw new Error(level>=2?"This is an administrator account. Please use Admin login.":"This email is not registered as an active faculty account.");
  }
  location.reload();
 });
}
async function openLogin(){if(S){try{const level=await myLevel();if(ADMIN_OTP_REQUIRED){await adminEmailOtp("send");stepAdminEmailCode(S.email);return}if(level>=1)return}catch(e){}}stepLogin()}
function drawPill(){
 if(!document.body)return;let b=document.getElementById("tspdc-pill");
 if(!b){b=document.createElement("div");b.id="tspdc-pill";b.setAttribute("role","region");b.setAttribute("aria-label","Staff account");
  b.style.cssText="position:fixed;right:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:90;background:#1e293b;color:#fff;font:12px system-ui,sans-serif;padding:6px 12px;border-radius:999px;display:flex;gap:8px;align-items:center;opacity:.92;max-width:calc(100vw - 20px)";
  document.body.appendChild(b)}
 const bs="background:none;border:0;color:#fff;font:inherit;text-decoration:underline;cursor:pointer;padding:0";
 b.innerHTML=S&&S.email?'<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+S.email.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</span>'+(needs2fa()?'<button id="tspdc-vf" style="'+bs+'">Enter code</button>':LEVEL_ERR?'<span>Access check failed</span><button id="tspdc-rt" style="'+bs+'">Retry</button>':'')+'<button id="tspdc-so" style="'+bs+'">Sign out</button>':'<button id="tspdc-si" style="'+bs+'">Staff login</button>';
 const so=b.querySelector("#tspdc-so"),si=b.querySelector("#tspdc-si"),vf=b.querySelector("#tspdc-vf");const rt=b.querySelector("#tspdc-rt");if(so)so.onclick=signOut;if(si)si.onclick=openLogin;if(vf)vf.onclick=openLogin;if(rt)rt.onclick=()=>location.reload()}
if(document.readyState=="loading")addEventListener("DOMContentLoaded",drawPill);else drawPill();
async function staffAdmin(body){
 const t=await token();if(!t)throw new Error("Sign in again.");
 let r;try{r=await fetch(API+"/functions/v1/staff-admin",{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+t,"Content-Type":"application/json"},body:JSON.stringify(body)})}
 catch(e){throw new Error("No internet connection.")}
 const j=await r.json().catch(()=>({}));
 if(r.status==404)throw new Error("The login service is not set up yet. Deploy the staff-admin function in Supabase.");
 if(!r.ok)throw new Error(j.error||j.message||("Error "+r.status));return j}
async function changeMyPassword(oldPw,newPw){
 if(!S||!S.email)throw new Error("Sign in again.");
 if(needs2fa())throw new Error("Finish 2-step verification first.");
 if((await myLevel())>=2)throw new Error("The administrator password can only be changed directly in the database.");
 newPw=String(newPw);if(newPw.length<8||newPw.length>72)throw new Error("New password must be 8 to 72 characters.");
 const j=await authCall("token?grant_type=password",{email:S.email,password:String(oldPw)});
 try{await authCall("logout?scope=local",{},j.access_token)}catch(e){}
 const t=await token();if(!t)throw new Error("Session expired. Sign in again.");
 try{await gotrue("PUT","user",{password:newPw},t)}
 catch(e){if(/reauthenticat|nonce/i.test(String(e.message)))throw new Error("For safety, sign out, sign in again, then change the password.");throw e}}
async function portalRequests(action,body={},withAuth=false){
 const h={apikey:KEY,"Content-Type":"application/json"};
 if(withAuth){const t=await token();if(!t)throw new Error("Sign in again.");h.Authorization="Bearer "+t}
 let r;try{r=await fetch(API+"/functions/v1/portal-requests",{method:"POST",headers:h,body:JSON.stringify({action,...body})})}
 catch(e){throw new Error("No internet connection.")}
 const j=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(j.error||j.message||("Request service failed ("+r.status+")"));
 return j
}
async function studentPw(body){
 let r;try{r=await fetch(API+"/functions/v1/student-pw",{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:JSON.stringify(body)})}
 catch(e){throw new Error("No internet connection.")}
 const j=await r.json().catch(()=>({}));
 if(r.status==404)throw new Error("Password change is not set up yet. Deploy the student-pw function in Supabase.");
 if(!r.ok)throw new Error(j.error||j.message||("Error "+r.status));return j}
window.TSPDC={use:async n=>svc[n]||null,email:()=>S?S.email:"",staffAdmin,changeMyPassword,studentPw,portalRequests,needs2fa,levelError:()=>LEVEL_ERR,signOut,media,ui:{open:openLogin}};
})();
