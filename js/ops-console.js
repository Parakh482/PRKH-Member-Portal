/* TSPDC operations console: scheduled backups and private client-error telemetry. */
var OPS_BACKUPS=[], OPS_ERRORS=[], OPS_PUSH=[], OPS_MSG="", OPS_LOADED=false;
function adminOps(){
 if(!isAdmin)return gate();
 if(!OPS_LOADED){OPS_LOADED=true;setTimeout(adminOpsLoad,0)}
 return `<h2>Backups & error monitoring</h2>
 <div class="hint">Automatic database snapshot: daily at 02:30 AM India time. Backups are stored in a private Supabase Storage bucket with SHA-256 integrity checks. Verify runs a read-only restore preflight; Restore validates the snapshot and creates a safety backup first. The free-tier backup is an in-project recovery copy, not off-site disaster recovery.</div>
 <div class="sub"><button class="btn" style="margin:0" onclick="adminBackupNow()">Create backup now</button><button class="btn g" style="margin:0" onclick="adminOpsLoad()">Refresh status</button></div>
 ${OPS_MSG?`<div class="hint" role="status">${esc(OPS_MSG)}</div>`: ""}
 <h3>Available backups</h3><div class="card scroll"><table><tr><th>Backup file</th><th>Created</th><th>Action</th></tr>${OPS_BACKUPS.map(x=>`<tr><td>${esc(x.path)}</td><td>${esc(x.created_at?new Date(x.created_at).toLocaleString("en-IN"):"—")}</td><td><button class="btn g" style="margin:0 6px 0 0" onclick="adminVerifyBackup(${jq(x.path)})">Verify</button><button class="btn g" style="margin:0" onclick="adminRestoreBackup(${jq(x.path)})">Restore</button></td></tr>`).join("")||"<tr><td colspan=3>No backups found. Press Refresh.</td></tr>"}</table></div>
 <h3>Recent push delivery results</h3><div class="card scroll"><table><tr><th>Time</th><th>Notice</th><th>Course</th><th>Sent / Failed / Removed</th></tr>${OPS_PUSH.map(x=>`<tr><td>${esc(new Date(x.created_at).toLocaleString("en-IN"))}</td><td>${esc(x.title)}</td><td>${esc(x.course)}</td><td>${esc(x.sent)} / ${esc(x.failed)} / ${esc(x.removed)}</td></tr>`).join("")||"<tr><td colspan=4>No push sends recorded yet.</td></tr>"}</table></div>
 <h3>Recent browser errors</h3><div class="card scroll"><table><tr><th>Time</th><th>Severity</th><th>Source / route</th><th>Message</th></tr>${OPS_ERRORS.map(x=>`<tr><td>${esc(new Date(x.created_at).toLocaleString("en-IN"))}</td><td>${esc(x.severity)}</td><td>${esc(x.source)}<div class="mu">${esc(x.route||"")}</div></td><td>${esc(x.message)}${x.stack?`<details><summary>Stack</summary><pre style="white-space:pre-wrap;max-width:420px">${esc(x.stack)}</pre></details>`:""}</td></tr>`).join("")||"<tr><td colspan=4>No browser errors recorded.</td></tr>"}</table></div>
 <div class="mu">Error reports are rate-limited and scrub common email/phone patterns. Supabase and Vercel server-side logs remain available in their dashboards.</div>`;
}
async function adminOpsLoad(){
 if(!isAdmin||!DBH)return;
 try{
  const backup=await TSPDC.use("portal-backup"), monitor=await TSPDC.use("portal-monitor");
  const [b,e]=await Promise.all([backup.call("list",{},true),monitor.call("list",{},true)]);
  OPS_BACKUPS=b.backups||b.data?.backups||[];
  OPS_ERRORS=e.events||e.data?.events||[];
  OPS_PUSH=e.push_deliveries||e.data?.push_deliveries||[];
  OPS_MSG="Operations data refreshed.";
 }catch(e){OPS_MSG="Could not load operations data: "+String(e&&e.message||e).slice(0,180)}
 render();
}
async function adminVerifyBackup(path){
 if(!isAdmin||!path)return;
 try{OPS_MSG="Verifying backup integrity and restore readiness…";render();const backup=await TSPDC.use("portal-backup");const r=await backup.call("verify",{path},true);const v=r.data||r;OPS_MSG="Restore preflight passed: "+v.documents+" documents, "+v.admins+" admins · "+v.integrity+". No data was changed."}
 catch(e){OPS_MSG="Backup verification failed: "+String(e&&e.message||e).slice(0,180)}
 render();
}
async function adminBackupNow(){
 if(!isAdmin)return;
 try{
  OPS_MSG="Creating a database snapshot…";render();
  const backup=await TSPDC.use("portal-backup");
  const r=await backup.call("run",{},true);
  OPS_MSG="Backup saved: "+(r.path||r.data?.path||"check backup list");
  OPS_LOADED=false;await adminOpsLoad();
 }catch(e){OPS_MSG="Backup failed: "+String(e&&e.message||e).slice(0,180);render()}
}
async function adminRestoreBackup(path){
 if(!isAdmin||!path)return;
 if(!confirm("Restore this backup? Current portal data will be replaced. A safety snapshot will be created first."))return;
 if(prompt("Type RESTORE to confirm the data replacement:")!=="RESTORE")return;
 try{
  OPS_MSG="Creating safety snapshot and restoring selected backup…";render();
  const backup=await TSPDC.use("portal-backup");
  const r=await backup.call("restore",{path,confirm:"RESTORE"},true);
  OPS_MSG="Restore completed. Safety snapshot: "+(r.safety_backup||r.data?.safety_backup||"created");
  OPS_LOADED=false;await adminOpsLoad();
 }catch(e){OPS_MSG="Restore failed: "+String(e&&e.message||e).slice(0,180);render()}
}
(function(){
 const endpoint="https://edwrvyxrejhgafpylegu.supabase.co/functions/v1/portal-monitor";
 let last=0;
 function report(source,message,stack,severity){
  const now=Date.now();if(now-last<8000)return;last=now;
  try{
   fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","apikey":"sb_publishable_hgAymqe5ILW73fjK6v0CIQ_P74FGyJY"},
    body:JSON.stringify({action:"report",source,message:String(message||"Unknown browser error").slice(0,1200),
     stack:String(stack||"").slice(0,3000),route:location.pathname,severity:severity||"error"}),keepalive:true
   }).catch(()=>{});
  }catch(_){}
 }
 window.addEventListener("error",e=>report("window.error",e.message,e.error&&e.error.stack));
 window.addEventListener("unhandledrejection",e=>{
  const x=e.reason;report("unhandledrejection",x&&x.message||String(x),x&&x.stack);
 });
})();
