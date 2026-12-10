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
  const { data: admins, error: adminError } = await db.from("tspdc_admins").select("email").order("email");
  if (adminError) throw adminError;
  const payload = {
    format: "tspdc-portal-backup-v1",
    project_ref: PROJECT,
    created_at: new Date().toISOString(),
    document_count: docs.length,
    admin_count: (admins || []).length,
    docs,
    admins: (admins || []).map((x:any)=>x.email)
  };
  const raw = JSON.stringify(payload);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const checksum = [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
  const stamp = new Date().toISOString().replace(/[:.]/g,"-");
  const path = prefix + "/" + stamp + ".json";
  const { error: uploadError } = await db.storage.from("portal-backups").upload(path, new Blob([raw],{type:"application/json"}), {
    contentType:"application/json", upsert:false
  });
  if (uploadError) throw uploadError;
  return { path, docs:docs.length, admins:(admins||[]).length, checksum, bytes:new TextEncoder().encode(raw).length };
}
async function prune() {
  const { data, error } = await db.storage.from("portal-backups").list("daily", {
    limit:100, sortBy:{column:"name",order:"desc"}
  });
  if (error) throw error;
  const files = (data || []).filter((x:any)=>x.name && x.name.endsWith(".json"));
  const stale = files.slice(14).map((x:any)=>"daily/"+x.name);
  if (stale.length) {
    const { error: removeError } = await db.storage.from("portal-backups").remove(stale);
    if (removeError) throw removeError;
  }
  return { retained:Math.min(files.length,14), removed:stale.length };
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (origin && !allowed.has(origin)) return json({error:"Origin not allowed"},403,origin);
  if (req.method==="OPTIONS") return new Response("ok",{headers:headers(origin)});
  if (req.method!=="POST") return json({error:"POST required"},405,origin);
  let body:any; try { body=await req.json(); } catch { return json({error:"Invalid JSON"},400,origin); }
  try {
    const action=String(body.action||"");
    const cronToken=req.headers.get("x-library-cron-token")||"";
    const { data: cronOk, error: cronError } = cronToken
      ? await db.rpc("verify_library_cron_token",{p_token:cronToken})
      : {data:false,error:null};
    const cronAuthorized=!cronError && cronOk===true;
    const adminAuthorized=await isAdmin(bearer(req));
    if (action==="run") {
      if (!cronAuthorized && !adminAuthorized) return json({error:"Unauthorized"},401,origin);
      const result=await makeSnapshot("daily");
      const retention=cronAuthorized?await prune():null;
      return json({ok:true,...result,retention},200,origin);
    }
    if (!adminAuthorized) return json({error:"Administrator access required"},403,origin);
    if (action==="list") {
      const {data,error}=await db.storage.from("portal-backups").list("daily",{limit:100,sortBy:{column:"name",order:"desc"}});
      if(error) throw error;
      const items=(data||[]).filter((x:any)=>x.name?.endsWith(".json")).map((x:any)=>({
        path:"daily/"+x.name, created_at:x.created_at||x.updated_at||null, size:x.metadata?.size||null
      }));
      return json({ok:true,backups:items},200,origin);
    }
    if (action==="restore") {
      const path=String(body.path||"");
      if (body.confirm!=="RESTORE" || !/^daily\/[A-Za-z0-9T Z._-]+\.json$/.test(path))
        return json({error:"Restore requires confirm=RESTORE and a valid daily backup path"},400,origin);
      const safety=await makeSnapshot("pre-restore");
      const {data:file,error:downloadError}=await db.storage.from("portal-backups").download(path);
      if(downloadError||!file) throw downloadError||new Error("Backup file not found");
      const snapshot=JSON.parse(await file.text());
      if(snapshot.format!=="tspdc-portal-backup-v1" || snapshot.project_ref!==PROJECT ||
         !Array.isArray(snapshot.docs) || !Array.isArray(snapshot.admins))
        return json({error:"Backup validation failed; no data was changed"},400,origin);
      const {data,error}=await db.rpc("tspdc_restore_portal_snapshot",{
        p_docs:snapshot.docs,p_admins:snapshot.admins
      });
      if(error) throw error;
      return json({ok:true,restored:data,safety_backup:safety.path},200,origin);
    }
    return json({error:"Unknown action"},400,origin);
  } catch (e) {
    console.error("portal-backup",String((e as Error)?.message||e));
    return json({error:"Backup operation failed; inspect Edge Function logs"},500,origin);
  }
});