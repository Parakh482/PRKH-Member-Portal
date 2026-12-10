import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const URL=Deno.env.get("SUPABASE_URL")!, SERVICE=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, ANON=Deno.env.get("SUPABASE_ANON_KEY")||"";
const db=createClient(URL,SERVICE,{auth:{persistSession:false,autoRefreshToken:false}});
const allowed=new Set(["https://tspdc-student-portal.vercel.app","https://tspdc-student-portal-git-main-tspdc-student-portal.vercel.app"]);
const cors=(o:string|null)=>({"Access-Control-Allow-Origin":o&&allowed.has(o)?o:"https://tspdc-student-portal.vercel.app","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"});
const out=(v:unknown,s=200,o:string|null=null)=>new Response(JSON.stringify(v),{status:s,headers:{...cors(o),"Content-Type":"application/json"}});
const bearer=(r:Request)=>(r.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");
const clean=(s:string,n:number)=>s.replace(/[\r\n\t]+/g," ").replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,"[email]").replace(/\b\d{10}\b/g,"[phone]").slice(0,n);
async function admin(token:string){if(!token||!ANON)return false;try{const r=await fetch(URL+"/rest/v1/rpc/tspdc_level",{method:"POST",headers:{apikey:ANON,Authorization:"Bearer "+token,"Content-Type":"application/json"},body:"{}"});return r.ok&&Number(await r.json())>=2}catch{return false}}
async function hash(s:string){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin");
 if(origin&&!allowed.has(origin))return out({error:"Origin not allowed"},403,origin);
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors(origin)});
 if(req.method!=="POST")return out({error:"POST required"},405,origin);
 let b:any;try{b=await req.json()}catch{return out({error:"Invalid JSON"},400,origin)}
 try{
  if(b.action==="report"){
   const message=clean(String(b.message||""),1000);if(!message)return out({error:"Message required"},400,origin);
   const ip=(req.headers.get("x-forwarded-for")||req.headers.get("cf-connecting-ip")||"unknown").split(",")[0].trim();
   const rate=await db.rpc("tspdc_allow_portal_error",{p_ip_hash:await hash(ip)});
   if(rate.error)throw rate.error;if(rate.data!==true)return out({ok:false,rate_limited:true},429,origin);
   const {error}=await db.from("portal_error_events").insert({
    severity:b.severity==="warning"?"warning":"error",source:clean(String(b.source||"browser"),40),
    route:clean(String(b.route||"/").split("?")[0],200),message,stack:clean(String(b.stack||""),2500)
   });
   if(error)throw error;return out({ok:true},202,origin);
  }
  if(b.action==="list"){
   if(!await admin(bearer(req)))return out({error:"Administrator access required"},403,origin);
   const [events,push]=await Promise.all([
    db.from("portal_error_events").select("id,created_at,severity,source,route,message,stack").order("created_at",{ascending:false}).limit(100),
    db.from("portal_push_deliveries").select("id,created_at,title,course,sent,failed,removed,total").order("created_at",{ascending:false}).limit(50)
   ]);
   if(events.error)throw events.error;if(push.error)throw push.error;
   return out({ok:true,events:events.data||[],push_deliveries:push.data||[]},200,origin);
  }
  return out({error:"Unknown action"},400,origin);
 }catch(e){console.error("portal-monitor",String((e as Error)?.message||e));return out({error:"Monitoring request failed"},500,origin)}
});