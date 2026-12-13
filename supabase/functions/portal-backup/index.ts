import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY") || "";
const PROJECT = "edwrvyxrejhgafpylegu";
const db = createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
const allowed = new Set([
  "https://tspdc-student-portal.vercel.app",
  "https://tspdc-student-portal-git-main-tspdc-student-portal.vercel.app"
]);
const headers = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowed.has(origin) ? origin : "https://tspdc-student-portal.vercel.app",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-library-cron-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
});
const json = (v: unknown, status=200, origin: string|null=null) =>
  new Response(JSON.stringify(v), { status, headers: { ...headers(origin), "Content-Type":"application/json" } });
const bearer = (req: Request) => (req.headers.get("authorization") || "").replace(/^Bearer\s+/i,"");

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function isAdmin(token: string) {
  if (!token || !ANON) return false;
  try {
    const r = await fetch(URL + "/rest/v1/rpc/tspdc_level", {
      method:"POST",
      headers:{ apikey:ANON, Authorization:"Bearer "+token, "Content-Type":"application/json" },
      body:"{}"
    });
    return r.ok && Number(await r.json()) >= 2;
  } catch { return false; }
}
async function makeSnapshot(prefix: string) {
  const docs: any[] = [];
  for (let from=0; from<100000; from+=1000) {
    const { data, error } = await db.from("tspdc_docs").select("collection,id,data,updated_at")
      .order("collection").order("id").range(from,from+999);
    if (error) throw error;
    docs.push(...(data || []));
    if (!data || data.length<1000) break;
  }
  if (docs.length >= 100000) throw new Error("Backup row limit reached; snapshot was not created.");
  const { data: admins, error: adminError } = await db.from("tspdc_admins").select("email").order("email");
  if (adminError) throw adminError;
  const adminList=(admins || []).map((x:any)=>String(x.email||"").toLowerCase());
  if (!adminList.length) throw new Error("Refusing to create a backup with no administrator accounts.");
  const base = {
    format: "tspdc-portal-backup-v2",
    project_ref: PROJECT,
    created_at: new Date().toISOString(),
    document_count: docs.length,
    admin_count: adminList.length,
    docs,
    admins: adminList
  };
  const checksum=await sha256(JSON.stringify(base));
  const payload={...base,checksum};
  const raw=JSON.stringify(payload);
  const stamp=new Date().toISOString().replace(/[:.]/g,"-");
  const path=prefix+"/"+stamp+".json";
  const {error:uploadError}=await db.storage.from("portal-backups").upload(path,new Blob([raw],{type:"application/json"}),{
    contentType:"application/json",upsert:false
  });
  if(uploadError)throw uploadError;
  return {path,docs:docs.length,admins:adminList.length,checksum,bytes:new TextEncoder().encode(raw).length,format:base.format};
}
async function validateSnapshot(snapshot:any) {
  if (!snapshot || !["tspdc-portal-backup-v1","tspdc-portal-backup-v2"].includes(snapshot.format)
      || snapshot.project_ref!==PROJECT || !Array.isArray(snapshot.docs) || !Array.isArray(snapshot.admins)
      || snapshot.docs.length<1 || snapshot.docs.length>100000
      || snapshot.admins.length<1 || snapshot.admins.length>1000
      || Number(snapshot.document_count)!==snapshot.docs.length
      || Number(snapshot.admin_count)!==snapshot.admins.length) {
    return {ok:false,error:"Snapshot header, project, counts or payload format is invalid."};
  }
  const seen=new Set<string>();
  for (const d of snapshot.docs) {
    if (!d || typeof d.collection!=="string" || !/^[a-z][a-z0-9_]{1,59}$/.test(d.collection)
        || typeof d.id!=="string" || !d.id || d.id.length>180
        || !d.data || typeof d.data!=="object" || Array.isArray(d.data)
        || new TextEncoder().encode(JSON.stringify(d.data)).length>1048576) {
      return {ok:false,error:"A document failed structural validation."};
    }
    const key=d.collection+"::"+d.id;
    if(seen.has(key))return {ok:false,error:"The snapshot contains duplicate document IDs."};
    seen.add(key);
  }
  const adminSet=new Set<string>();
  for(const email of snapshot.admins) {
    if(typeof email!=="string" || email.length>120 || email.includes(" ") || email.split("@").length!==2 || !email.split("@")[1].includes("."))
      return {ok:false,error:"The administrator list contains an invalid email."};
    const key=email.toLowerCase();
    if(adminSet.has(key))return {ok:false,error:"The administrator list contains duplicate accounts."};
    adminSet.add(key);
  }
  if(snapshot.format==="tspdc-portal-backup-v2") {
    if(typeof snapshot.checksum!=="string" || !/^[a-f0-9]{64}$/.test(snapshot.checksum))
      return {ok:false,error:"The backup checksum is missing or malformed."};
    const base={...snapshot};delete base.checksum;
    const actual=await sha256(JSON.stringify(base));
    if(actual!==snapshot.checksum)return {ok:false,error:"The backup checksum does not match. Restore was blocked."};
    return {ok:true,format:snapshot.format,integrity:"sha256-verified",checksum:actual,documents:snapshot.docs.length,admins:snapshot.admins.length};
  }
  return {ok:true,format:snapshot.format,integrity:"legacy-structure-only",checksum:null,documents:snapshot.docs.length,admins:snapshot.admins.length};
}
async function downloadAndVerify(path:string) {
  const filename=path.startsWith("daily/")?path.slice(6):"";
  if(!filename || !filename.endsWith(".json") || filename.includes("..") || filename.includes("/") || filename.includes("\\"))
    throw new Error("Invalid backup path.");
  const {data:file,error}=await db.storage.from("portal-backups").download(path);
  if(error||!file)throw error||new Error("Backup file not found.");
  let snapshot:any;
  try{snapshot=JSON.parse(await file.text())}catch{throw new Error("Backup file is not valid JSON.");}
  const verification=await validateSnapshot(snapshot);
  if(!verification.ok)throw new Error(verification.error||"Backup validation failed.");
  return {snapshot,verification};
}
async function prune() {
  const {data,error}=await db.storage.from("portal-backups").list("daily",{limit:100,sortBy:{column:"name",order:"desc"}});
  if(error)throw error;
  const files=(data||[]).filter((x:any)=>x.name&&x.name.endsWith(".json"));
  const stale=files.slice(14).map((x:any)=>"daily/"+x.name);
  if(stale.length){const {error:removeError}=await db.storage.from("portal-backups").remove(stale);if(removeError)throw removeError;}
  return {retained:Math.min(files.length,14),removed:stale.length};
}

Deno.serve(async (req: Request) => {
  const origin=req.headers.get("origin");
  if(origin&&!allowed.has(origin))return json({error:"Origin not allowed"},403,origin);
  if(req.method==="OPTIONS")return new Response("ok",{headers:headers(origin)});
  if(req.method!=="POST")return json({error:"POST required"},405,origin);
  let body:any;try{body=await req.json()}catch{return json({error:"Invalid JSON"},400,origin);}
  try{
    const action=String(body.action||"");
    const cronToken=req.headers.get("x-library-cron-token")||"";
    const {data:cronOk,error:cronError}=cronToken
      ?await db.rpc("verify_library_cron_token",{p_token:cronToken})
      :{data:false,error:null};
    const cronAuthorized=!cronError&&cronOk===true;
    const adminAuthorized=await isAdmin(bearer(req));

    if(action==="run"){
      if(!cronAuthorized&&!adminAuthorized)return json({error:"Unauthorized"},401,origin);
      const result=await makeSnapshot("daily");
      const retention=cronAuthorized?await prune():null;
      return json({ok:true,...result,retention},200,origin);
    }
    if(action==="verify"){
      if(!cronAuthorized&&!adminAuthorized)return json({error:"Unauthorized"},401,origin);
      const path=String(body.path||"");
      const {verification}=await downloadAndVerify(path);
      return json({ok:true,restore_preflight:"passed",data_will_change:false,...verification},200,origin);
    }
    if(!adminAuthorized)return json({error:"Administrator access required"},403,origin);

    if(action==="list"){
      const {data,error}=await db.storage.from("portal-backups").list("daily",{limit:100,sortBy:{column:"name",order:"desc"}});
      if(error)throw error;
      const items=(data||[]).filter((x:any)=>x.name?.endsWith(".json")).map((x:any)=>({
        path:"daily/"+x.name,created_at:x.created_at||x.updated_at||null,size:x.metadata?.size||null
      }));
      return json({ok:true,backups:items},200,origin);
    }
    if(action==="restore"){
      const path=String(body.path||"");
      if(body.confirm!=="RESTORE")return json({error:"Type RESTORE to confirm the data replacement."},400,origin);
      const {snapshot,verification}=await downloadAndVerify(path);
      const safety=await makeSnapshot("pre-restore");
      const {data,error}=await db.rpc("tspdc_restore_portal_snapshot",{
        p_docs:snapshot.docs,p_admins:snapshot.admins
      });
      if(error)throw error;
      if(Number(data?.documents_restored)!==snapshot.docs.length || Number(data?.admins_restored)!==snapshot.admins.length)
        throw new Error("Restore row counts did not match the validated snapshot.");
      return json({ok:true,restored:data,safety_backup:safety.path,verification},200,origin);
    }
    return json({error:"Unknown action"},400,origin);
  }catch(e){
    console.error("portal-backup",String((e as Error)?.message||e));
    return json({error:String((e as Error)?.message||"Backup operation failed").slice(0,220)},500,origin);
  }
});