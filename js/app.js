const $=s=>document.querySelector(s);
let COURSES={"BSc CS":["Data Structures","DBMS","Python","Discrete Maths"],"BSc IT":["Networking","Web Tech","Java","Statistics"],"BSc DS":["Machine Learning","Python","Statistics","Big Data"],"BAF":["Financial Accounting","Taxation","Economics","Cost Accounting"],"BSc":["Physics","Chemistry","Maths","Electronics"]};
const DAYS=["Mon","Tue","Wed","Thu","Fri","Sat"];
let SLOTS=["8:00–9:00","9:00–10:00","10:15–11:15","11:15–12:15"];
let PRAC=["1:00–3:00","2:00–4:00","1:00–3:00","3:00–5:00"];
const SPORTS=[["Cricket","Mon, Wed","3:30–5:00 pm","College ground"],["Football","Tue, Thu","3:30–5:00 pm","College ground"],["Badminton","Mon–Fri","2:00–4:00 pm","Indoor hall"],["Table Tennis","Tue, Fri","2:00–4:00 pm","Indoor hall"],["Yoga & Fitness","Sat","8:00–9:00 am","Open lawn"]];
const fd=d=>d.toLocaleDateString("en-IN",{day:"2-digit",month:"short"});
const ft=m=>`${String(Math.floor(m/60)).padStart(2,"0")}:${String(m%60).padStart(2,"0")}`;
const pct=(a,b)=>b?Math.round(a/b*100):0;
const col=p=>p>=75?"var(--ok)":p>=60?"var(--wn)":"var(--rd)";
const sum=a=>({c:a.length,a:a.filter(x=>x.att).length});
const monthOf=d=>d.toLocaleDateString("en-IN",{month:"short",year:"2-digit"});
let cur=null,data=null,tab="home",sub="lec";
const TABS=[["home","Home"],["about","About"],["courses","Courses"],["admissions","Admissions"],["faculty","Faculty"],["tt","Timetables"],["calendar","Calendar"],["sports","Sports"],["me","Student login"]];
function go(t){tab=t;render();scrollTo(0,0)}
var LOGIN_NOTE="",STUDENT_SESSION_WARNING="",STUDENT_DATA_WARNING="";function me(){return cur?dash():login(esc(LOGIN_NOTE))}
function bars(arr){return `<div class="wk">${arr.map(x=>`<div><i style="height:${Math.max(4,x.p)}px;background:${col(x.p)}"></i>${esc(x.l)}<br>${x.p}%</div>`).join("")}</div>`}
function monthly(a){const m={};a.forEach(x=>{const k=monthOf(x.d);(m[k]=m[k]||[]).push(x)});return Object.entries(m).map(([k,v])=>{const s=sum(v);return{l:k,c:s.c,a:s.a,p:pct(s.a,s.c)}})}
function subjTable(a){return `<div class="scroll"><table><tr><th>Subject</th><th>Conducted</th><th>Attended</th><th>Rate</th></tr>${data.subs.map(s=>{const x=sum(a.filter(y=>y.sub==s));const p=pct(x.a,x.c);return `<tr><td>${esc(s)}</td><td>${x.c}</td><td>${x.a}</td><td><b style="color:${col(p)}">${p}%</b><div class="bar"><i style="width:${p}%;background:${col(p)}"></i></div></td></tr>`}).join("")}</table></div>`}
function periodBlock(a){const m=monthly(a);return `<h3>Per week</h3><div class="card">${bars(weekly(a))}</div><h3>Per month</h3><div class="card scroll"><table><tr><th>Month</th><th>Conducted</th><th>Attended</th><th>Rate</th></tr>${m.map(x=>`<tr><td>${esc(x.l)}</td><td>${x.c}</td><td>${x.a}</td><td><b style="color:${col(x.p)}">${x.p}%</b></td></tr>`).join("")}</table></div>`}
function lecBase(){const log=[...data.lec].sort((a,b)=>b.d-a.d).slice(0,10);
 return `<h3>By subject</h3><div class="card">${subjTable(data.lec)}</div>${periodBlock(data.lec)}<h3>Recent lectures</h3><div class="card scroll"><table><tr><th>Date</th><th>Time</th><th>Subject</th><th>Status</th></tr>${log.map(x=>`<tr><td>${fd(x.d)}</td><td>${esc(x.time)}</td><td>${esc(x.sub)}</td><td class="${x.att?"ok":"bad"}">${x.att?"Present":"Absent"}</td></tr>`).join("")}</table></div>`}
function pracBase(){return `<h3>Practicals by subject</h3><div class="card">${subjTable(data.prac)}</div>${periodBlock(data.prac)}`}

let SEAT={total:null,closingTime:"",closingPeriod:"PM",occ:0,day:"",ts:0,ent:null,ld:false,msg:null,busy:false,sub:false},ADMS=null,CFG=null,DBH=null,isAdmin=false,draft=null,ac=null,msg="",backendStatus="Checking portal connection…",dbInitPromise=null;
const esc=s=>String(s==null?"":s).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/'/g,"&#39;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),jq=s=>esc(JSON.stringify(String(s==null?"":s)));
function applyCfg(c){CFG=c;SLOTS=c.slots;PRAC=c.prac;COURSES={};Object.keys(c.courses).forEach(k=>COURSES[k]=c.courses[k].subs)}
applyCfg(defCfg());
function adminTT(){
 if(!isAdmin)return `<h2>Admin</h2><div class="card">Only the administrator can change timetables. Use the Staff login button at the bottom right.</div>`;
 draft=draft||JSON.parse(JSON.stringify(CFG));const ks=Object.keys(draft.courses);if(!draft.courses[ac])ac=ks[0];const C=draft.courses[ac];draft.slots.forEach((t,i)=>{C.grid[i]=C.grid[i]||[];DAYS.forEach((d,j)=>{if(C.grid[i][j]==null)C.grid[i][j]=""})});
 const inp=(v,h)=>`<input value="${esc(v)}" oninput="${h}=this.value">`;
 const rm=(arr,i)=>`<td><button class="btn g" style="margin:0" onclick="${arr}.splice(${i},1);render()">Remove</button></td>`;
 return `<h2>Admin: edit timetables</h2><div class="hint"><button class="btn g" style="margin:0 0 8px" onclick="loadDefault()">Load official FYBSc CS timetable</button><br>Edit any cell, then press Save. The new timetable is live for every student straight away.</div>
 <h3>Course management</h3><div class="card"><label>Select course</label><select onchange="ac=this.value;render()">${ks.map(x=>`<option ${x==ac?"selected":""}>${esc(x)}</option>`).join("")}</select>
 <label>Subjects for this course (comma separated)</label><input id="course-subjects" value="${esc(C.subs.join(", "))}" placeholder="Enter subjects separated by commas">
 <button class="btn g" onclick="updateCourseSubjects()">Update subjects</button>
 <div class="mu">Update the subject list here, then press Save timetable at the bottom to publish the changes.</div>
 <label>Semester this timetable is for (for example 1 or I; leave blank for all)</label><input value="${esc(C.sem||"")}" oninput="draft.courses[ac].sem=this.value.trim()"><button class="btn g" onclick="delCourse()">Delete this course</button>
 <label>New course name</label><input id="nc"><label>Its subjects (comma separated)</label><input id="ns"><button class="btn g" onclick="addCourse()">Add course</button><div class="mu">New courses start with a blank timetable. Enter actual periods and faculty details, then Save timetable.</div></div>
 <h3>Lecture time slots (all courses)</h3><div class="card"><div class="mu">Edit an existing time below, or add/remove slots. Changes apply to every course timetable.</div><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;align-items:start">${draft.slots.map((s,i)=>`<div style="min-width:0;border:1px solid var(--line);border-radius:10px;padding:10px"><label>Time slot ${i+1}</label><input type="text" value="${esc(s)}" placeholder="e.g. 09:00 AM - 10:00 AM" aria-label="Time slot ${i+1}" oninput="draft.slots[${i}]=this.value"><button class="btn g" style="margin:6px 0 0;padding:7px 10px;width:100%" onclick="removeTimeSlot(${i})" aria-label="Remove time slot ${i+1}">Remove</button></div>`).join("")}</div><button class="btn g" onclick="addTimeSlot()">Add time slot</button></div>
 <h3>Lectures: ${esc(ac)}</h3><div class="card scroll"><table><tr><th>Time</th>${DAYS.map(d=>`<th>${d}</th>`).join("")}</tr>${draft.slots.map((t,i)=>`<tr><th>${esc(t)}</th>${DAYS.map((d,j)=>`<td>${inp(C.grid[i][j],`draft.courses[ac].grid[${i}][${j}]`)}</td>`).join("")}</tr>`).join("")}</table></div>
 <h3>Practicals: ${esc(ac)}</h3><div class="card scroll"><table><tr><th>Subject</th><th>Day</th><th>Time</th><th>Lab</th><th></th></tr>${C.prac.map((r,i)=>`<tr>${r.map((x,j)=>`<td>${inp(x,`draft.courses[ac].prac[${i}][${j}]`)}</td>`).join("")}${rm("draft.courses[ac].prac",i)}</tr>`).join("")}</table><button class="btn g" onclick="draft.courses[ac].prac.push(['','Mon','','']);render()">Add practical</button></div>
 <h3>Notes shown above the timetable: ${esc(ac)}</h3><div class="card"><textarea rows="5" oninput="draft.courses[ac].info=this.value">${esc(C.info||"")}</textarea></div>
 <h3>Subjects and faculty: ${esc(ac)}</h3><div class="card scroll"><table><tr><th>Short</th><th>Subject</th><th>Type</th><th>Faculty</th><th></th></tr>${(C.legend=C.legend||[]).map((r,i)=>`<tr>${r.map((x,j)=>`<td>${inp(x,`draft.courses[ac].legend[${i}][${j}]`)}</td>`).join("")}${rm("draft.courses[ac].legend",i)}</tr>`).join("")}</table><button class="btn g" onclick="draft.courses[ac].legend.push(['','','','']);render()">Add subject</button></div>
 <h3>Sports</h3><div class="card scroll"><table><tr><th>Sport</th><th>Days</th><th>Time</th><th>Venue</th><th></th></tr>${draft.sports.map((r,i)=>`<tr>${r.map((x,j)=>`<td>${inp(x,`draft.sports[${i}][${j}]`)}</td>`).join("")}${rm("draft.sports",i)}</tr>`).join("")}</table><button class="btn g" onclick="draft.sports.push(['','','','']);render()">Add sport</button></div>
 <div class="${msg.startsWith("Saved")?"ok":"bad"}">${esc(msg)}</div><button class="btn" onclick="save()">Save timetable</button>`}
function addTimeSlot(){if(!isAdmin||!draft)return;if(draft.slots.length>=12){msg="A maximum of 12 lecture time slots is allowed.";return render()}draft.slots.push("");Object.keys(draft.courses).forEach(k=>{const C=draft.courses[k];C.grid=C.grid||[];C.grid.push(DAYS.map(()=> ""))});msg="New time slot added. Enter its time and timetable entries, then Save timetable.";render()}
function removeTimeSlot(i){if(!isAdmin||!draft)return;if(draft.slots.length<=1){msg="At least one lecture time slot must remain.";return render()}const hasEntries=Object.keys(draft.courses).some(k=>(draft.courses[k].grid[i]||[]).some(v=>String(v||"").trim()));if(hasEntries&&!confirm("This time slot contains timetable entries. Removing it will delete that row from every course. Continue?"))return;draft.slots.splice(i,1);Object.keys(draft.courses).forEach(k=>{const C=draft.courses[k];if(C.grid)C.grid.splice(i,1)});msg="Time slot removed from every course draft. Press Save timetable to publish.";render()}
function updateCourseSubjects(){if(!isAdmin||!draft||!draft.courses[ac])return;const raw=$("#course-subjects").value,subs=raw.split(",").map(x=>x.trim()).filter(Boolean),seen=new Set();if(!subs.length){msg="Enter at least one subject for this course.";return render()}for(const sub of subs){const key=sub.toLocaleLowerCase();if(seen.has(key)){msg="Duplicate subject found: "+sub+". Remove duplicates before updating.";return render()}seen.add(key)}const C=draft.courses[ac],old=C.legend||[],byCode=new Map(old.filter(r=>Array.isArray(r)&&String(r[0]||"").trim()).map(r=>[String(r[0]).trim().toLocaleLowerCase(),r]));C.subs=subs;C.legend=subs.map(x=>byCode.get(x.toLocaleLowerCase())||[x,"","",""]);msg="Subjects and their faculty/legend rows are synchronized in the draft for "+ac+". Fill in any new subject details, then Save timetable.";render()}
function addCourse(){const n=$("#nc").value.trim(),s=$("#ns").value.split(",").map(x=>x.trim()).filter(Boolean);
 if(!n||!s.length||draft.courses[n]){msg="Enter a new course name and at least one subject.";return render()}
 draft.courses[n]={subs:s,grid:draft.slots.map(()=>DAYS.map(()=> "")),prac:[],legend:s.map(x=>[x,"","",""])};ac=n;msg="";render()}
function delCourse(){if(Object.keys(draft.courses).length<2||!confirm("Delete "+ac+"?"))return;delete draft.courses[ac];ac=null;render()}
dbInitPromise=(async()=>{
 try{
  if(!window.TSPDC){backendStatus="Database connection script did not load. Refresh the page.";window.gateOk&&gateOk();return}
  backendStatus="Connecting to the college database…";
  const u=await TSPDC.use("user");isAdmin=!!(u&&await u.canEdit());
  try{staff=isAdmin||!!(u&&(await u.can("data.write"))===true)}catch(e){staff=isAdmin}
  try{WHO=(await u.me()).id||"staff"}catch(e){}
  nav();const db=await TSPDC.use("db");
  if(!db){backendStatus="Database service unavailable. Records cannot be read or saved.";render();window.gateOk&&gateOk();return}
  DBH=db;backendStatus="Connected to the college database.";subUpdates();try{const rs=await db.doc("staff/"+WHO).get();ROLE=rs.exists?rs.data():null}catch(e){ROLE=null}
  db.doc("config/main").onSnapshot(s=>{if(s.exists){try{const c=JSON.parse(s.data().json);if(c.v>=2){applyCfg(c);if(tab!="admin")draft=null}}catch(e){}}
   if(tab!="me")renderSoon();window.gateOk&&gateOk("cfg")},e=>{backendStatus="Database listener failed. Refresh or contact the portal administrator.";console.error("TSPDC config listener:",e);render();window.gateOk&&gateOk("cfg")});
  renderSoon()
 }catch(e){backendStatus="Portal connection failed. Check the hosted environment and database permissions.";console.error("TSPDC portal initialization:",e);render();window.gateOk&&gateOk()}
})();
dbInitPromise.then(()=>{if(staff||isAdmin){setTimeout(notificationLoginSetup,0);return}return restoreStudentSession()}).catch(e=>console.warn("Student session restore skipped.",e));

let staff=false,asub="tt",AT=null,LB=null,libMsg="",amsg="",amsgOk=false;
const $v=id=>(document.getElementById(id)||{}).value||"";
const ymd=x=>x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0");
const today=()=>ymd(new Date());
const slug=x=>String(x).replace(/[^A-Za-z0-9]+/g,"_");
const addDays=(d,n)=>{const x=new Date(d+"T00:00:00");x.setDate(x.getDate()+n);return ymd(x)};
const copts=sel=>Object.keys(COURSES).map(k=>`<option ${k==sel?"selected":""}>${esc(k)}</option>`).join("");
const gate=()=>`<h2>Staff only</h2><div class="card">This section is for college staff. Ask the administrator to invite you.</div>`;
function weekly(a){if(!a.length)return[];const m=new Date(Math.min(...a.map(x=>+x.d)));m.setDate(m.getDate()-((m.getDay()+6)%7));m.setHours(0,0,0,0);const g={};
 a.forEach(x=>{const k=Math.floor((x.d-m)/6048e5);(g[k]=g[k]||[]).push(x)});
 return Object.keys(g).map(Number).sort((p,q)=>p-q).slice(-10).map(k=>{const t=sum(g[k]);return{l:fd(new Date(+m+k*6048e5)),p:pct(t.a,t.c)}})}
/* student verification, backed by shared records */
/* faculty attendance */
const sessId=A=>[A.date,A.type,slug(A.course),slug(A.subject),slug(A.time)].concat(A.grp?[slug(A.grp)]:[]).concat(A.type=="prac"&&A.batch&&A.batch!="-"?["b"+slug(A.batch)]:[]).join("__");
const rollNumber=r=>/^\d{3}$/.test(String(r||""))?Number(r):null;
const padRoll=n=>String(Number(n)||0).padStart(3,"0");
function makeBatchRanges(list,count){const nums=list.map(x=>rollNumber(x.roll)).filter(x=>x!==null).sort((a,b)=>a-b);if(!nums.length)return[];count=Math.max(1,Math.min(10,Number(count)||2,nums.length));const out=[];for(let i=0;i<count;i++){const a=Math.floor(i*nums.length/count),b=Math.floor((i+1)*nums.length/count)-1;out.push({from:nums[a],to:nums[Math.max(a,b)]})}return out}
function batchSetup(A){if(A.type!="prac"||!A.classRoster)return"";const R=A.batchRanges||[];return `<div class="card"><b>Practical batch split</b><div class="mu">Choose the number of batches and set each batch roll-number range. Every student must fall into exactly one range.</div><div class="row"><div><label>Number of batches</label><select onchange="attBatchCount(this.value)">${Array.from({length:10},(_,i)=>i+1).map(n=>`<option value="${n}" ${Number(A.batchCount||2)==n?"selected":""}>${n} ${n==1?"batch":"batches"}</option>`).join("")}</select></div><div><label>Attendance batch</label><select onchange="attBatchSelect(this.value)"><option value="-" ${A.batch=="-"?"selected":""}>Choose batch</option><option value="ALL" ${A.batch=="ALL"?"selected":""}>All students</option>${R.map((r,i)=>`<option value="B${i+1}" ${A.batch=="B"+(i+1)?"selected":""}>Batch ${i+1} (${padRoll(r.from)}–${padRoll(r.to)})</option>`).join("")}</select></div></div><div class="row">${R.map((r,i)=>`<div class="card"><b>Batch ${i+1}</b><div class="row"><div><label>From roll no.</label><input type="number" min="0" max="999" value="${r.from}" data-key="from" onchange="attSetRange(${i},this.dataset.key,this.value)"></div><div><label>To roll no.</label><input type="number" min="0" max="999" value="${r.to}" data-key="to" onchange="attSetRange(${i},this.dataset.key,this.value)"></div></div><div class="mu">${padRoll(r.from)} to ${padRoll(r.to)}</div></div>`).join("")}</div></div>`}
function attBatchCount(n){const A=AT;A.batchCount=Number(n)||2;A.batchRanges=makeBatchRanges(A.classRoster||[],A.batchCount);A.batchCount=A.batchRanges.length||1;A.batch="-";A.roster=[];A.present=[];A.existing=false;A.msg="";render()}
function attSetRange(i,k,v){const A=AT;if(!A.batchRanges||!A.batchRanges[i])return;A.batchRanges[i][k]=v===""?"":Number(v);A.batch="-";A.roster=[];A.present=[];A.existing=false;A.msg="";render()}
function attBatchSelect(b){AT.batch=b;attLoad()}
function att(){if(!can("att"))return gate();if(!attCourses().length)return `<h2>Mark attendance</h2><div class="card">No course or subject has been assigned to you yet. Ask the administrator (Roles tab).</div>`;
 AT=AT||{date:today(),course:attCourses()[0]||"",type:"lec",batch:"",subject:"",time:"",roster:null,present:[],msg:""};
 const A=AT,subs=attSubs(A.course),times=A.type=="lec"?CFG.slots:CFG.prac;if(!subs.includes(A.subject))A.subject=subs[0]||"";if(!times.includes(A.time))A.time=times[0];
 const so=(arr,v)=>arr.map(x=>`<option ${x==v?"selected":""}>${esc(x)}</option>`).join("");
 let list="";
 if(!A.roster)list=`<button class="btn" onclick="attLoad()">Load class list</button>`;
 else if(A.batch=="-")list=`<div class="card mu">Choose the batch above (or All students) to load the list.</div>`;else if(!A.roster.length)list=`<div class="card">No students in this course yet. Ask the administrator to add them.</div>`;
 else list=`<h3>${A.roster.length} students${A.type=="prac"&&A.batch&&A.batch!="-"?" · Batch "+esc(A.batch):""}${A.existing?" (editing a saved session)":""}</h3><div class="card">${A.roster.map(x=>`<label class="chk"><input type="checkbox" ${A.present.includes(x.roll)?"checked":""} onchange="attTog(${jq(x.roll)},this.checked)">${esc(x.roll)} · ${esc(x.name)}</label>`).join("")}</div>
  <div class="mu">${A.present.length} present, ${A.roster.length-A.present.length} absent</div><button class="btn g" onclick="AT.present=AT.roster.map(x=>x.roll);render()">All present</button> <button class="btn g" onclick="AT.present=[];render()">All absent</button><br><button class="btn" onclick="attSave()">Save attendance</button>`;
 return `<h2>Mark attendance</h2><div class="card"><div class="row"><div><label>Date</label><input type="date" value="${esc(A.date)}" onchange="AT.date=this.value;attLoad()"></div>
 <div><label>Course</label><select onchange="AT.course=this.value;AT.batch='-';attLoad()">${attCourses().map(c=>`<option ${c==A.course?"selected":""}>${esc(c)}</option>`).join("")}</select></div>
 <div><label>Type</label><select onchange="AT.type=this.value;AT.batch='-';attLoad()"><option value="lec" ${A.type=="lec"?"selected":""}>Lecture</option><option value="prac" ${A.type=="prac"?"selected":""}>Practical</option></select></div>
 ${batchSetup(A)}<div><label>Subject</label><select onchange="AT.subject=this.value;attLoad()">${so(subs,A.subject)}</select></div>
 <div><label>Time</label><select onchange="AT.time=this.value;attLoad()">${so(times,A.time)}</select></div></div></div>${list}<div class="${A.msg.startsWith("Saved")?"ok":"bad"}">${esc(A.msg)}</div>${isAdmin?adminSessionManager():""}`}
function attTog(r,on){const A=AT;A.present=A.present.filter(x=>x!=r);if(on)A.present.push(r);render()}
let ADMIN_SESSIONS=[];
function adminSessionManager(){return `<h3>Delete an accidentally added lecture or practical</h3><div class="mu">This removes the selected attendance session and its linked student attendance entries. This action cannot be undone.</div><button class="btn g" onclick="adminSessionsLoad()">Load recent lectures and practicals</button><div class="card scroll"><table><tr><th>Date</th><th>Type</th><th>Course / Subject</th><th>Time</th><th>Batch</th><th></th></tr>${ADMIN_SESSIONS.map(x=>`<tr><td>${esc(x.date)}</td><td>${x.type=="prac"?"Practical":"Lecture"}</td><td>${esc(x.course)}<div class="mu">${esc(x.subject)}</div></td><td>${esc(x.time)}</td><td>${x.batch?esc("Batch "+x.batch+(x.batchFrom!=null&&x.batchTo!=null?" ("+padRoll(x.batchFrom)+"–"+padRoll(x.batchTo)+")":"")):"All"}</td><td><button class="btn danger" style="margin:0" onclick="adminSessionDelete(${jq(x.id)})">Delete</button></td></tr>`).join("")||"<tr><td colspan=6>Load recent sessions to manage them.</td></tr>"}</table></div>`}
async function adminSessionsLoad(){if(!isAdmin)return;try{const docs=(await DBH.collection("sessions").get()).docs;ADMIN_SESSIONS=docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.time||"").localeCompare(a.time||"")).slice(0,60);amsg="Loaded "+ADMIN_SESSIONS.length+" recent sessions.";amsgOk=true}catch(e){amsg="Could not load attendance sessions.";amsgOk=false}render()}
async function adminSessionDelete(id){if(!isAdmin||!id)return;const x=ADMIN_SESSIONS.find(s=>s.id===id);if(!x)return;const label=(x.type=="prac"?"Practical":"Lecture")+" · "+x.subject+" · "+x.date+" · "+x.course;const confirmText=prompt("This permanently deletes the selected attendance session and its linked student attendance records. Type DELETE to confirm:\n"+label);if(confirmText!=="DELETE")return;try{const rolls=Array.isArray(x.roster)?x.roster:[];for(const roll of rolls){await DBH.doc("vault/"+roll+"__s_"+id).delete()}await DBH.doc("sessions/"+id).delete();await audit("attendance session deleted",label,"saved session","deleted","attendance");ADMIN_SESSIONS=ADMIN_SESSIONS.filter(s=>s.id!==id);amsg="Deleted "+label+" and removed "+rolls.length+" linked student attendance record(s).";amsgOk=true}catch(e){amsg="Delete was incomplete. Check the session and linked attendance records before retrying.";amsgOk=false}render()}

async function attLoad(){const A=AT;if(!DBH){A.msg="Records are not reachable right now.";return render()}
 try{A.grp=attGrp(A);const all=(await DBH.collection("students").where("course","==",A.course).get()).docs.map(d=>d.data()).sort((a,b)=>a.roll>b.roll?1:-1).filter(u=>scopeOk(u,A.subject));A.classRoster=all;
  if(A.type=="prac"){const key=[A.date,A.course,A.subject,A.time,A.grp||""].join("|");if(A.batchConfigKey!==key){A.batchConfigKey=key;A.batchRanges=null;A.batchCount=2;const recent=(await DBH.collection("sessions").where("date","==",A.date).where("course","==",A.course).get()).docs.map(d=>d.data());const saved=recent.find(x=>x.type=="prac"&&x.subject==A.subject&&x.time==A.time&&(x.grp||"")===(A.grp||"")&&Array.isArray(x.batchRanges)&&x.batchRanges.length);if(saved){A.batchRanges=saved.batchRanges;A.batchCount=saved.batchCount||saved.batchRanges.length}}
   if(!A.batchRanges){A.batchRanges=makeBatchRanges(all,A.batchCount||2);A.batchCount=A.batchRanges.length||1}
   if(A.batch=="-"||(!/^B(?:[1-9]|10)$/.test(A.batch)&&A.batch!=="ALL")){A.batch="-";A.roster=[];A.existing=false;A.present=[];A.msg="";return render()}
   if(A.batch==="ALL"){A.roster=all}else{const ix=Number(A.batch.slice(1))-1,range=A.batchRanges[ix];if(!range){A.batch="-";A.roster=[];A.existing=false;A.present=[];A.msg="";return render()}
   const from=Number(range.from),to=Number(range.to);A.roster=all.filter(u=>{const n=rollNumber(u.roll);return n!==null&&n>=from&&n<=to})}
  }else{A.batch="";A.batchRanges=null;A.batchConfigKey="";A.roster=all}
  const ex=await DBH.doc("sessions/"+sessId(A)).get();A.existing=ex.exists;A.present=ex.exists?(ex.data().present||[]):A.roster.map(x=>x.roll);A.msg=""}catch(e){A.msg="Could not load the class list or batch settings."}render()}

const hm=t=>{const[a,b]=t.split(":").map(Number);return a*60+b};
/* admin */
function admin(){if(!isAdmin)return gate();const LO=`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px"><span class="mu" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Signed in as ${esc(TSPDC.email())}</span><button class="btn g" style="margin:0;width:auto;flex:none" onclick="TSPDC.signOut()">Log out</button></div>`;const S=[["tt","Timetables"],["st","Students"],["sl","All students"],["at","Attendance"],["jr","Journals"],["lr","Library report"],["rs","Results"],["fe","Fees"],["fl","Fee ledger"],["ex","Hall tickets"],["up","Updates"],["rp","Reports"],["au","Audit"],["si","Website"],["rl","Roles"],["ap","Approvals"],["ins","Insights"],["trn","Training & Bridge"],["srq","Student requests"],["ops","Backups & errors"]];
 return `${LO}${AUDIT_WARN?`<div class="hint bad" role="alert">Audit logging has failed at least once in this session. Do not treat the audit trail as complete; check database rules and the audit collection.</div>`:""}<div class="sub" style="overflow-x:auto">${S.map(([k,l])=>`<button class="btn ${asub==k?"":"g"}" style="margin:0;padding:9px 12px;flex:none" onclick="asub='${k}';amsg='';if(asub=='sl'){STL=null;STAUTO=0}render()">${l}</button>`).join("")}</div>${({tt:adminTT,st:adminSt,sl:adminSl,jr:adminJr,up:adminUp,rp:adminRp,au:adminAu,si:adminSi,rs:adminRs,fe:adminFe,ex:adminEx,rl:adminRl,ap:adminAp,ins:adminIns,fl:adminFl,lr:adminLr,at:att,trn:trainingDesk,srq:adminStudentRequests,ops:adminOps})[asub]()}`}
const amsgH=()=>`<div role="${amsgOk?"status":"alert"}" class="notification-enter ${amsgOk?"ok":"bad"}">${esc(amsg)}</div>`;
/* student ID + password login */
let creds="",fails=0,lockUntil=0;
const hex=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(b=>b.toString(16).padStart(2,"0")).join("");
async function pbk(pw,saltHex){const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(pw),"PBKDF2",false,["deriveBits"]);
 const bits=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:Uint8Array.from(saltHex.match(/../g).map(h=>parseInt(h,16))),iterations:100000},k,256);
 return [...new Uint8Array(bits)].map(b=>b.toString(16).padStart(2,"0")).join("")}
var FPV=0,FPR="";
function forgotPw(){const c=(typeof SITE!=="undefined"&&SITE&&SITE.contact)||{},tel=String(c.phone||"").replace(/[^\d+]/g,""),id=(FPR||"").trim(),body="Hello, I forgot my PRKH Members portal password. My Student ID is "+(id||"(please add)")+". Please create a new password for me.";return `<h2>Forgot password</h2><div class="card"><div>Your records are locked with your password, so it cannot be looked up or emailed to you. The college office has to create a new password for you.</div><ol style="margin:10px 0 10px 18px;padding:0"><li>Go to the college office with your ID card.</li><li>Tell them your Student ID${id?": <b>"+esc(id)+"</b>":""}.</li><li>Log in with the new password they give you, then change it from the Password tab.</li></ol>${tel?`<a class="btn" style="display:block;text-align:center;text-decoration:none" href="tel:${esc(tel)}">Call the office</a>`:""}${c.email?`<a class="btn g" style="display:block;text-align:center;text-decoration:none" href="mailto:${esc(c.email)}?subject=${encodeURIComponent("Password reset request")}&body=${encodeURIComponent(body)}">Email the office</a>`:""}<button class="btn g" onclick="FPV=0;go('contact')">Office contact details</button><button class="btn g" onclick="FPV=0;render()">Back to login</button></div>`}
function login(msg=""){if(FPV)return forgotPw();return `<div class="si"><div class="si-form"><h2>Welcome</h2><p class="mu">Log in with your Student ID to see attendance, timetable and fees.</p><div><label>Student ID</label><input id="r" autocomplete="username" autocapitalize="characters"><label>Password</label><div class="si-pw"><input id="pw" type="password" autocomplete="current-password" onkeydown="if(event.key=='Enter'){event.preventDefault();doLogin()}"><button type="button" aria-pressed="false" onclick="const p=this.previousElementSibling,o=p.type=='password';p.type=o?'text':'password';this.textContent=o?'Hide':'Show';this.setAttribute('aria-pressed',o)">Show</button></div><div class="bad" id="m">${msg}</div><button class="btn" onclick="doLogin()">Log in</button><div style="margin-top:12px;text-align:center"><a href="#" onclick="FPR=$v('r');FPV=1;render();return false">Forgot password?</a></div></div><div class="hint">Your Student ID and password are given by the college office.</div><div class="mu" role="status">${esc(backendStatus)}</div><div class="mu" style="margin-top:6px;opacity:.7">Build: idle-fix-2</div></div><div class="si-art" aria-label="Interactive PRKH particle animation"><canvas class="prkh-particle-canvas" aria-hidden="true"></canvas></div></div>`}
/* admin: students with generated passwords */
function adminStBase(){return `<h2>Students</h2><div class="card"><label>Student ID (3-digit roll number)</label><input id="sr" inputmode="numeric" maxlength="3" placeholder="056"><label>Full name</label><input id="sn" autocomplete="name"><label>First name (used in default password)</label><input id="sfn" autocomplete="given-name" placeholder="Parakh"><label>Phone number (10 digits)</label><input id="sphone" inputmode="numeric" maxlength="10" placeholder="8169339057"><label>Course</label><select id="sc">${copts()}</select><button class="btn" onclick="stAdd()">Add and create password</button></div>
 <h3>Training & Bridge Courses</h3><div class="card"><div class="mu">Assign verified college students to training or bridge courses and maintain session-wise attendance.</div><button class="btn g" onclick="asub='trn';render()">Open Training & Bridge panel</button></div><h3>Add many at once</h3><div class="card"><div class="mu">One student per line: student ID, full name, phone number, course, first name (required for correct password)</div><textarea id="sbulk" rows="5" placeholder="042, Yadav Parakh, 9876543210, FYBSc CS, Parakh"></textarea><button class="btn g" onclick="stBulk()">Add all</button></div>
 <h3>Reset a password</h3><div class="card"><label>Student ID</label><input id="sp" placeholder="Student ID"><label>Student first name</label><input id="spfn" placeholder="Enter the actual first name"><button class="btn g" onclick="stReset()">Create new password</button></div>
 <h3>Remove a student</h3><div class="card"><input id="sx" placeholder="Student ID"><button class="btn g" onclick="stDel()">Remove student</button></div>${stListUi()}${amsgH()}
 ${creds?`<h3>Passwords to hand out</h3><div class="card"><div class="bad">Copy these now. Passwords are not stored and cannot be shown again.</div><textarea id="generatedCreds" rows="6" readonly onclick="this.select()">${esc(creds)}</textarea><button class="btn g" onclick="copyCreds('pw')">Copy passwords only</button> <button class="btn g" onclick="copyCreds('all')">Copy ID, name and password</button></div>`:""}`}
async function copyCreds(mode){
 try{requireSecureCrypto();await navigator.clipboard.writeText(mode=="all"?creds:creds.split("\n").map(l=>l.split(", ").pop()).join("\n"));amsg=mode=="all"?"Student IDs, names and passwords copied. Store them securely and share privately.":"Passwords copied (one per line, in the same order as the list). Share them privately.";amsgOk=true}
 catch(e){const el=$("#generatedCreds");if(el){el.focus();el.select()}amsg="Clipboard access is unavailable. The passwords are selected; copy them manually.";amsgOk=false}
 render()
}
async function stAdd(){try{creds=await stSave($v("sr"),$v("sn"),$v("sc"),$v("sphone"),true,$v("sfn"));amsg="Student added. Share the default password privately.";amsgOk=true}catch(e){amsg=e.message||"Could not save.";amsgOk=false}render()}
async function stBulk(){const L=$v("sbulk").split("\n").map(x=>x.trim()).filter(Boolean),out=[];try{for(const l of L){const q=l.split(",").map(x=>x.trim());if(q.length<5||!q[4])throw new Error("Each bulk row must include the actual first name as the fifth value.");out.push(await stSave(q[0]||"",q[1]||"",q[3]||"",q[2]||"",true,q[4]))}amsg="Added "+out.length+" students.";amsgOk=true}catch(e){amsg="Stopped after "+out.length+" students. "+(e.message||"");amsgOk=false}creds=out.join("\n");render()}
async function stReset(){const r=$v("sp").trim(),first=$v("spfn").trim();try{const ex=await DBH.doc("students/"+r).get();if(!ex.exists)throw new Error("No student with that ID.");const d=ex.data();if(!d.phone)throw new Error("This student has no saved phone number. Update the student record first.");if(!first)throw new Error("Enter the student’s actual first name; do not use the first word of the full name automatically.");creds=await stSave(r,d.name,d.course,d.phone,false,first);amsg="Default password recreated for "+r+".";amsgOk=true}catch(e){amsg=e.message||"Could not reset.";amsgOk=false}render()}

/* CSV reports */
const cv=v=>{v=String(v==null?"":v);if(/^[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
const toCsv=rows=>rows.map(r=>r.map(cv).join(",")).join("\r\n");
const docsOf=async c=>(await DBH.collection(c).get()).docs.map(d=>d.data());
function adminRp(){return `<h2>Reports</h2><div class="card"><div class="mu">Each report downloads as a CSV file that opens in Excel.</div>
 <button class="btn" onclick="exportCsv('att')">Attendance by student</button><br><button class="btn g" onclick="exportCsv('log')">Every lecture and practical conducted</button><br><button class="btn g" onclick="exportCsv('jr')">Journal sign-offs</button><br><button class="btn g" onclick="exportCsv('lib')">Library summary</button><br><button class="btn g" onclick="exportFees()">Fee ledger</button></div>${amsgH()}`}
async function exportCsv(kind){try{
 if(!DBH)throw new Error("Records are not reachable right now.");
 const st=(await docsOf("students")).sort((a,b)=>a.roll>b.roll?1:-1);let rows,name;
 if(kind=="att"||kind=="log"){const ss=(await docsOf("sessions")).sort((a,b)=>(a.date+a.time)>(b.date+b.time)?1:-1);
  if(kind=="log"){name="sessions";rows=[["Date","Time","Type","Course","Subject","Batch","Present","Class size"],...ss.map(x=>[x.date,x.time,x.type=="prac"?"Practical":"Lecture",x.course,x.subject,x.batch||"",(x.present||[]).length,x.total||""])]}
  else{name="attendance-by-student";rows=[["Student ID","Name","Course","Lectures conducted","Lectures attended","Lecture %","Practicals conducted","Practicals attended","Practical %"]];
   st.forEach(u=>{const m=ss.filter(x=>x.course==u.course&&(!x.batch||(x.roster||[]).includes(u.roll))),f=t=>{const l=m.filter(x=>(x.type=="prac")==(t=="prac"));return[l.length,l.filter(x=>(x.present||[]).includes(u.roll)).length]},[lc,la]=f("lec"),[pc,pa]=f("prac");rows.push([u.roll,u.name,u.course,lc,la,pct(la,lc),pc,pa,pct(pa,pc)])})}}
 else if(kind=="jr"){name="journals";const J={};(await DBH.collection("journals").get()).docs.forEach(d=>{J[d.id]=d.data()});
  rows=[["Student ID","Name","Course","Subject","Experiments","Completed","Faculty signed","HOD signed","Principal signed"]];
  st.forEach(u=>{const it=(J[u.roll]&&J[u.roll].items)||{};Object.keys(it).forEach(sb=>{const v=it[sb];rows.push([u.roll,u.name,u.course,sb,v.total,v.done,v.f,v.h,v.p])})})}
 else{name="library";const L={};(await DBH.collection("library").get()).docs.forEach(d=>{L[d.id]=d.data()});
  rows=[["Student ID","Name","Course","Visits","Total minutes","Books issued","Books not returned"]];
  st.forEach(u=>{const l=L[u.roll]||{},v=l.visits||[],b=l.books||[];rows.push([u.roll,u.name,u.course,v.length,v.reduce((a,x)=>a+x.mins,0),b.length,b.filter(x=>!x.ret).length])})}
 const dl=await TSPDC.use("downloads");if(!dl)throw new Error("Downloads are not supported in this browser.");
 await dl.save({filename:`tspdc-${name}-${today()}.csv`,data:new Blob(["\ufeff"+toCsv(rows)],{type:"text/csv"})});amsg="Report ready: "+(rows.length-1)+" rows.";amsgOk=true
 }catch(e){amsg=e.code=="declined"?"Download cancelled.":(e.message||"Could not create the report.");amsgOk=false}render()}

/* updates feed, change log and alerts */
let UPD=[],firstSnap=true;
const TYPES={extra:["Extra lecture","var(--ok)"],cancel:["Cancelled","var(--rd)"],time:["Time change","var(--wn)"],timetable:["Timetable","var(--pr)"],practical:["Practical","var(--pr)"],sports:["Sports","var(--pr)"],notice:["Notice","var(--mu)"]};
const seenTs=()=>{try{return +localStorage.getItem("tspdc_seen")||0}catch(e){return 0}};
const mine=u=>!cur||u.course=="All"||u.course==cur.course;
function subUpdatesBase(){DBH.collection("updates").orderBy("ts","desc").limit(60).onSnapshot(q=>{
 UPD=q.docs.map(d=>d.data());
 if(!firstSnap)q.docChanges().forEach(c=>{if(c.type=="added"){const u=c.doc.data();if(mine(u)){try{if(window.Notification&&Notification.permission=="granted")new Notification("PRKH Members: "+u.title,{body:u.detail||""})}catch(e){}}}});
 firstSnap=false;if(tab!="me"||!cur)renderSoon();else nav();window.gateOk&&gateOk("upd")},()=>{window.gateOk&&gateOk("upd")})}
function updatesBase(){const seen=seenTs(),f=window.uf||"all",L=UPD.filter(u=>f=="all"||mine(u));
 try{localStorage.setItem("tspdc_seen",String(Date.now()))}catch(e){}setTimeout(nav,0);
 const permission=window.Notification?Notification.permission:"unsupported";
 const permissionCard=permission==="granted"?"":permission==="denied"?`<div class="hint notification-enter"><b>Notifications are blocked by your browser.</b><div class="mu">Allow notifications for this website in your browser or device settings, then return here and tap Check permission.</div><button class="btn g" style="margin:8px 0 0" onclick="refreshNotificationPermission()">Check permission</button></div>`:permission==="default"?`<div class="hint notification-enter"><b>Stay updated with college notices.</b><div class="mu">Allow notifications to receive important updates on this device.</div><button class="btn g" style="margin:8px 0 0" onclick="enableAlerts()">Enable notifications</button></div>`:`<div class="hint">This browser does not support notifications.</div>`;
 return `<h2>Updates</h2><div class="mu">Every change to timetables, extra lectures and notices, newest first.</div>
 <div class="sub"><button class="btn ${f=="all"?"":"g"}" style="margin:8px 0" onclick="uf=this.dataset.f;render()" data-f="all">All</button>${cur?`<button class="btn ${f=="mine"?"":"g"}" style="margin:8px 0" onclick="uf=this.dataset.f;render()" data-f="mine">My course</button>`:""}</div>
 ${permissionCard}
 ${L.map(u=>{const t=TYPES[u.type]||TYPES.notice;return `<div class="card upd" style="border-left-color:${t[1]};margin-top:10px"><span class="chip" style="color:${t[1]}">${t[0]}</span> <span class="tag">${esc(u.course)}</span>${u.ts>seen?` <span class="badge" style="margin:0">New</span>`:""}<div style="margin-top:6px"><b>${esc(u.title)}</b></div>${u.detail?`<div class="mu">${esc(u.detail)}</div>`:""}<div class="mu">${new Date(u.ts).toLocaleString("en-IN",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})}</div></div>`}).join("")||`<div class="card">No updates yet.</div>`}`}
let PUSH_MSG="";
function pushKeyBytes(s){const p="=".repeat((4-s.length%4)%4),b=atob((s+"").replace(/-/g,"+").replace(/_/g,"/")+p);return Uint8Array.from(b,x=>x.charCodeAt(0))}
async function enableBackgroundPush(){
 try{
  if(!("serviceWorker" in navigator)||!("PushManager" in window)||!("Notification" in window))throw new Error("This browser does not support background push notifications.");
  if(!cur&&!staff&&!isAdmin)throw new Error("Sign in before enabling notifications.");
  const permission=await Notification.requestPermission();
  if(permission!=="granted")throw new Error("Allow notifications in your browser settings, then try again.");
  const push=await TSPDC.use("push"),cfg=await push.call("config");
  if(!cfg.key)throw new Error("Push notification server is not configured.");
  const reg=await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushKeyBytes(cfg.key)});
  const kind=cur?"student":"staff",body={kind,sub:sub.toJSON()};
  if(cur){
   if(!studentPriv)throw new Error("Student session could not be verified. Sign in again.");
   const challenge=await push.call("challenge",{roll:cur.roll});
   if(!challenge.ch||!challenge.proof)throw new Error("Student identity check failed. Try again.");
   const nonceBytes=new Uint8Array(await crypto.subtle.decrypt({name:"RSA-OAEP"},studentPriv,pushKeyBytes(challenge.ch)));
   body.roll=cur.roll;body.proof=challenge.proof;body.nonce=btoa(String.fromCharCode(...nonceBytes)).split("+").join("-").split("/").join("_").replace(/=+$/,"");
  }
  await push.call("subscribe",body,kind==="staff");
  PUSH_MSG="Background notifications are enabled on this device.";
 }catch(e){PUSH_MSG=e&&e.message?e.message:"Could not enable background notifications."}
 render()
}
if("serviceWorker" in navigator)navigator.serviceWorker.addEventListener("message",e=>{if(e.data&&e.data.type==="pushchange"&&window.Notification&&Notification.permission==="granted"&&(cur||staff||isAdmin))enableBackgroundPush()});
async function enableAlerts(){
 try{
  if(!('Notification' in window)){PUSH_MSG='This browser does not support notifications.';render();return}
  if(Notification.permission==='default'){
   const permission=await Notification.requestPermission();
   if(permission==='granted')await enableBackgroundPush();
   else if(permission==='denied')PUSH_MSG='Notifications were blocked. Allow them in browser or device settings, then tap Check permission.';
  }else if(Notification.permission==='granted')await enableBackgroundPush();
 }catch(e){PUSH_MSG=e&&e.message?e.message:'Could not enable notifications.'}
 render()
}
function refreshNotificationPermission(){
 if(!('Notification' in window))return render();
 if(Notification.permission==='granted'){PUSH_MSG='Notification permission is enabled.';enableBackgroundPush();return}
 render()
}
async function notificationLoginSetup(){
 if(!('Notification' in window))return;
 if(Notification.permission==='default'){
  try{const p=await Notification.requestPermission();if(p==='granted')await enableBackgroundPush();else if(p==='denied')PUSH_MSG='Notifications are blocked. You can allow them in browser or device settings.'}catch(e){}
 }else if(Notification.permission==='granted'){enableBackgroundPush()}
}
/* admin: post and review updates, auto change log on timetable save */
const uid=()=>"u"+Date.now()+hex(3);
async function addUpdate(e){
 if(!isAdmin)return;
 const id=uid(),item={id,ts:Date.now(),type:e.type,course:e.course||"All",title:e.title,detail:e.detail||""};
 await DBH.doc("updates/"+id).set(item);
 try{const push=await TSPDC.use("push");await push.call("send",{title:item.title,body:item.detail,course:item.course},true)}
 catch(err){console.warn("TSPDC background push was not delivered:",err&&err.message||err)}
}
function diffCfg(o,n){const out=[];
 n.slots.forEach((t,i)=>{if(o.slots[i]!=null&&o.slots[i]!=t)out.push({course:"All",type:"time",title:"Lecture time changed: "+o.slots[i]+" to "+t})});if(n.slots.length>o.slots.length)out.push({course:"All",type:"time",title:n.slots.length-o.slots.length+" lecture time slot(s) added"});if(n.slots.length<o.slots.length)out.push({course:"All",type:"time",title:o.slots.length-n.slots.length+" lecture time slot(s) removed"});
 Object.keys(n.courses).forEach(c=>{const N=n.courses[c],O=o.courses[c];if(!O){out.push({course:c,type:"timetable",title:"New course added: "+c});return}
  const ch=[];N.grid.forEach((r,i)=>r.forEach((v,j)=>{if(O.grid[i]&&O.grid[i][j]!=v)ch.push(DAYS[j]+" "+n.slots[i]+": "+O.grid[i][j]+" to "+v)}));
  if(ch.length)out.push({course:c,type:"timetable",title:"Timetable changed for "+c,detail:ch.slice(0,6).join("; ")+(ch.length>6?" and "+(ch.length-6)+" more":"")});
  if(JSON.stringify(N.prac)!=JSON.stringify(O.prac))out.push({course:c,type:"practical",title:"Practical timetable updated for "+c});
  if(JSON.stringify(N.subs)!=JSON.stringify(O.subs))out.push({course:c,type:"timetable",title:"Subjects updated for "+c,detail:N.subs.join(", ")})});
 Object.keys(o.courses).forEach(c=>{if(!n.courses[c])out.push({course:c,type:"timetable",title:"Course removed: "+c})});
 if(JSON.stringify(o.sports)!=JSON.stringify(n.sports))out.push({course:"All",type:"sports",title:"Sports timetable updated"});return out}
function adminUp(){return `<h2>Post an update</h2><div class="card"><div class="row"><div><label>Type</label><select id="ut">${["extra","cancel","time","notice"].map(k=>`<option value="${k}">${TYPES[k][0]}</option>`).join("")}</select></div><div><label>Course</label><select id="uc"><option>All</option>${copts()}</select></div></div>
 <label>Title</label><input id="uh" placeholder="Extra Python lecture, Friday 2:00-3:00 pm"><label>Details (optional)</label><textarea id="ud" rows="3"></textarea><button class="btn" onclick="upPost()">Post update</button></div>${amsgH()}
 <h3>Recent updates</h3>${UPD.slice(0,15).map(u=>`<div class="card"><span class="tag">${TYPES[u.type]?TYPES[u.type][0]:"Notice"}</span> <span class="tag">${esc(u.course)}</span> ${esc(u.title)} <button class="btn g" style="margin:0 0 0 8px;padding:3px 10px" onclick="upDel(${jq(u.id)})">Delete</button></div>`).join("")}`}
async function upDel(id){if(!isAdmin)return;if(!confirm("Delete this update?"))return;try{await DBH.doc("updates/"+id).delete();await audit("update deleted",id)}catch(e){amsg="Could not delete the update.";amsgOk=false;render()}}
/* student overview: graphics */
const status=p=>p>=75?["Safe","var(--ok)"]:p>=60?["Warning","var(--wn)"]:["Low","var(--rd)"];
function donut(p,label){const c=status(p)[1];return `<div style="text-align:center"><svg viewBox="0 0 100 100" width="118" height="118" role="img" aria-label="${esc(label)} ${p}%"><circle cx="50" cy="50" r="40" fill="none" stroke="var(--bd)" stroke-width="12"/><circle cx="50" cy="50" r="40" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${p*2.513} 251.3" transform="rotate(-90 50 50)"/><text x="50" y="56" text-anchor="middle" font-size="22" font-weight="700" fill="var(--tx)">${p}%</text></svg><div class="mu">${esc(label)}</div></div>`}
function advice(a,c){if(!c)return "No classes held yet.";if(a/c>=.75)return "You can miss "+Math.max(0,Math.floor(4*a/3-c))+" more and stay above 75%.";return "Attend the next "+(3*c-4*a)+" in a row to reach 75%."}
function ovBase(){const l=sum(data.lec),pr=sum(data.prac),lp=pct(l.a,l.c),pp=pct(pr.a,pr.c);
 const rows=data.subs.map(sb=>{const x=sum(data.lec.filter(y=>y.sub==sb)),p=pct(x.a,x.c);return{sb,x,p}}),low=rows.filter(r=>r.x.c&&r.p<75);
 const last=[...data.lec].sort((a,b)=>b.d-a.d).slice(0,20).reverse();
 return `<div class="card"><div class="row" style="align-items:center">${l.c?donut(lp,"Lectures"):noCls("lectures")}${pr.c?donut(pp,"Practicals"):noCls("practicals")}</div></div>
 ${low.length?`<div class="card" style="border-color:var(--rd)"><b class="bad">Attention: below 75%</b>${low.map(r=>`<div style="margin-top:6px">${esc(r.sb)}: <b style="color:${status(r.p)[1]}">${r.p}%</b><div class="mu">${advice(r.x.a,r.x.c)}</div></div>`).join("")}</div>`:`<div class="card">${l.c?`<b class="ok">All subjects are at 75% or above.</b>`:`<b>No lectures held yet.</b>`}</div>`}
 <h3>Subjects</h3>${rows.map(r=>!r.x.c?`<div class="card"><b>${esc(r.sb)}</b><div class="mu">No lecture held yet for this subject.</div></div>`:`<div class="card"><b>${esc(r.sb)}</b> <span class="chip" style="color:${status(r.p)[1]}">${status(r.p)[0]}</span><div class="bar" style="margin:8px 0"><i style="width:${r.p}%;background:${status(r.p)[1]}"></i></div><div class="mu">${r.x.a} of ${r.x.c} attended. ${advice(r.x.a,r.x.c)}</div></div>`).join("")}
 <h3>Last ${last.length} lectures</h3><div class="card"><div class="dots">${last.map(x=>`<i title="${fd(x.d)} ${esc(x.sub)}" style="background:${x.att?"var(--ok)":"var(--rd)"}"></i>`).join("")||"No lectures yet."}</div><div class="mu" style="margin-top:8px">Green present, red absent. Oldest to newest.</div></div>
 <h3>Weekly trend</h3><div class="card">${bars(weekly(data.lec))}</div>`}

/* ===== Student complaints and certificate requests ===== */
let MY_PORTAL_REQUESTS=[], MY_PORTAL_MSG="", MY_PORTAL_BUSY=false;
let ADMIN_PORTAL_REQUESTS=[], ADMIN_PORTAL_MSG="", ADMIN_PORTAL_FILTER="all";
function portalBytesHex(bytes){return [...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function portalStudentAction(action,payload={}){
 if(!cur||!studentPriv||!studentSessionRoll)throw new Error("Please sign in with your Student ID first.");
 const challenge=await TSPDC.portalRequests("challenge",{roll:studentSessionRoll});
 const plain=await crypto.subtle.decrypt({name:"RSA-OAEP"},studentPriv,ub(challenge.encrypted_nonce));
 const proof=portalBytesHex(plain);
 return TSPDC.portalRequests(action,{roll:studentSessionRoll,challenge_id:challenge.challenge_id,proof,...payload});
}
async function portalLoadMine(){
 if(!cur)return;
 MY_PORTAL_BUSY=true;MY_PORTAL_MSG="Loading your requests…";render();
 try{const r=await portalStudentAction("student-list");MY_PORTAL_REQUESTS=r.requests||[];MY_PORTAL_MSG="Your requests are up to date."}
 catch(e){MY_PORTAL_MSG=String(e.message||"Could not load requests.").slice(0,180)}
 finally{MY_PORTAL_BUSY=false;render()}
}
async function portalSubmitComplaint(){
 if(!cur||MY_PORTAL_BUSY)return;
 const subject=$v("portal-complaint-subject").trim(),message=$v("portal-complaint-message").trim();
 if(subject.length<3||message.length<10){MY_PORTAL_MSG="Enter a subject and at least 10 characters describing the complaint.";return render()}
 MY_PORTAL_BUSY=true;MY_PORTAL_MSG="Submitting complaint…";render();
 try{await portalStudentAction("student-submit",{request_type:"complaint",subject,message});MY_PORTAL_MSG="Complaint submitted. You can track its status below.";const r=await portalStudentAction("student-list");MY_PORTAL_REQUESTS=r.requests||[]}
 catch(e){MY_PORTAL_MSG=String(e.message||"Could not submit complaint.").slice(0,180)}
 finally{MY_PORTAL_BUSY=false;render()}
}
async function portalSubmitCertificate(){
 if(!cur||MY_PORTAL_BUSY)return;
 const certificate_type=$v("portal-certificate-type"),purpose=$v("portal-certificate-purpose").trim();
 if(!["bonafide","character"].includes(certificate_type)||purpose.length<3){MY_PORTAL_MSG="Choose a certificate and enter its purpose.";return render()}
 MY_PORTAL_BUSY=true;MY_PORTAL_MSG="Submitting certificate request…";render();
 try{await portalStudentAction("student-submit",{request_type:"certificate",certificate_type,purpose});MY_PORTAL_MSG="Certificate request submitted for administrator approval.";const r=await portalStudentAction("student-list");MY_PORTAL_REQUESTS=r.requests||[]}
 catch(e){MY_PORTAL_MSG=String(e.message||"Could not submit certificate request.").slice(0,180)}
 finally{MY_PORTAL_BUSY=false;render()}
}
const portalStatusTag=st=>'<span class="tag">'+esc(({pending:"Pending",solved:"Solved",approved:"Approved",rejected:"Rejected"}[st]||st))+'</span>';
function portalComplaintTab(){if(!MY_PORTAL_REQUESTS.length&&!MY_PORTAL_BUSY&&!MY_PORTAL_MSG)setTimeout(portalLoadMine,0);return studentComplaints()}
function portalCertificateTab(){if(!MY_PORTAL_REQUESTS.length&&!MY_PORTAL_BUSY&&!MY_PORTAL_MSG)setTimeout(portalLoadMine,0);return studentCertificates()}
function studentComplaints(){
 const rows=MY_PORTAL_REQUESTS.filter(x=>x.request_type==="complaint");
 return `<h3>Submit a complaint</h3><div class="card"><label for="portal-complaint-subject">Subject</label><input id="portal-complaint-subject" maxlength="120" placeholder="Brief complaint title"><label for="portal-complaint-message">Complaint details</label><textarea id="portal-complaint-message" rows="4" maxlength="3000" placeholder="Describe your concern clearly (max 3000 characters)"></textarea><button class="btn" onclick="portalSubmitComplaint()" ${MY_PORTAL_BUSY?"disabled":""}>Submit complaint</button></div><h3>My complaints</h3><div class="sub"><button class="btn g" onclick="portalLoadMine()" ${MY_PORTAL_BUSY?"disabled":""}>Refresh status</button></div>${MY_PORTAL_MSG?`<div class="hint" role="status">${esc(MY_PORTAL_MSG)}</div>`:""}${rows.map(x=>`<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>${esc(x.subject)}</b>${portalStatusTag(x.status)}</div><div class="mu">${esc(new Date(x.created_at).toLocaleString("en-IN"))}</div><p>${esc(x.message)}</p>${x.admin_reply?`<div class="hint"><b>College response:</b> ${esc(x.admin_reply)}</div>`:""}</div>`).join("")||'<div class="card mu">No complaints submitted yet.</div>'}`;
}
function studentCertificates(){
 const rows=MY_PORTAL_REQUESTS.filter(x=>x.request_type==="certificate");
 return `<h3>Request a certificate</h3><div class="card"><label for="portal-certificate-type">Certificate type</label><select id="portal-certificate-type"><option value="bonafide">Bonafide Certificate</option><option value="character">Character Certificate</option></select><label for="portal-certificate-purpose">Purpose</label><textarea id="portal-certificate-purpose" rows="3" maxlength="300" placeholder="For example: scholarship, bank account, admission…"></textarea><button class="btn" onclick="portalSubmitCertificate()" ${MY_PORTAL_BUSY?"disabled":""}>Send for approval</button></div><h3>My certificate requests</h3><button class="btn g" onclick="portalLoadMine()" ${MY_PORTAL_BUSY?"disabled":""}>Refresh status</button>${MY_PORTAL_MSG?`<div class="hint" role="status">${esc(MY_PORTAL_MSG)}</div>`:""}${rows.map(x=>`<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b>${x.certificate_type==="bonafide"?"Bonafide":"Character"} Certificate</b>${portalStatusTag(x.status)}</div><div class="mu">${esc(new Date(x.created_at).toLocaleString("en-IN"))}</div><p>Purpose: ${esc(x.purpose)}</p>${x.admin_note?`<div class="hint">${esc(x.admin_note)}</div>`:""}${x.status==="approved"?`<div class="hint">Certificate no.: <b>${esc(x.certificate_no)}</b></div><button class="btn" onclick="printPortalCertificate(${jq(x.id)})">Print certificate</button>`:""}${x.status==="rejected"&&x.admin_reply?`<div class="hint">Reason: ${esc(x.admin_reply)}</div>`:""}</div>`).join("")||'<div class="card mu">No certificate requests submitted yet.</div>'}`;
}
function printPortalCertificate(id){
 const x=(isAdmin?ADMIN_PORTAL_REQUESTS:MY_PORTAL_REQUESTS).find(r=>r.id===id);
 if(!x||x.request_type!=="certificate"||x.status!=="approved"||(!isAdmin&&(!cur||x.student_id!==cur.roll)))return;
 const area=$("#printarea"),type=x.certificate_type==="bonafide"?"BONAFIDE CERTIFICATE":"CHARACTER CERTIFICATE";
 area.innerHTML=`<div style="max-width:820px;margin:35px auto;padding:48px 42px;border:8px double #1c4e9f;text-align:center;color:#172033;min-height:850px;box-sizing:border-box"><div style="font-size:13px;letter-spacing:3px;color:#1c4e9f;font-weight:bold">PRKH</div><h1 style="font:700 28px Georgia,serif;margin:16px 0 5px">College Certificate</h1><div style="font-size:13px;color:#475569">Official student document</div><hr style="margin:25px 0;border:0;border-top:1px solid #9aa9c1"><h2 style="font:700 24px Georgia,serif;letter-spacing:1px">${type}</h2><p style="text-align:right;font-size:13px">Certificate No.: <b>${esc(x.certificate_no)}</b></p><p style="font:18px/1.9 Georgia,serif;text-align:justify;margin-top:50px">This is to certify that <b>${esc(x.student_name)}</b>, Student ID <b>${esc(x.student_id)}</b>, is enrolled in <b>${esc(x.course||"the college")}</b> at PRKH.</p><p style="font:17px/1.8 Georgia,serif;text-align:justify">${x.certificate_type==="bonafide"?"This certificate is issued on the student's request for the purpose stated below.":"This character certificate is issued on the student's request, subject to the college records and verification."}</p><p style="font:16px/1.7 Georgia,serif;text-align:left"><b>Purpose:</b> ${esc(x.purpose)}</p><p style="text-align:left;margin-top:35px;font-size:14px">Date: ${esc(new Date(x.approved_at||x.updated_at).toLocaleDateString("en-IN"))}</p><div style="display:flex;justify-content:space-between;margin-top:100px;text-align:center;font-size:13px"><div>____________________<br>College Seal</div><div>____________________<br>Authorized Signatory</div></div></div>`;
 let st=document.getElementById("portal-certificate-print-style");if(!st){st=document.createElement("style");st.id="portal-certificate-print-style";st.textContent="@media print{#printarea{display:block!important}#printarea>div{break-inside:avoid}@page{size:A4;margin:12mm}}";document.head.appendChild(st)}
 window.print();
}
function adminStudentRequests(){
 if(!isAdmin)return gate();
 if(!ADMIN_PORTAL_REQUESTS.length&&!ADMIN_PORTAL_MSG)ADMIN_PORTAL_MSG="Press Load requests to view student submissions.";
 const rows=ADMIN_PORTAL_REQUESTS.filter(x=>ADMIN_PORTAL_FILTER==="all"||x.request_type===ADMIN_PORTAL_FILTER);
 return `<h2>Student complaints & certificate requests</h2><div class="sub"><select onchange="ADMIN_PORTAL_FILTER=this.value;render()"><option value="all" ${ADMIN_PORTAL_FILTER==="all"?"selected":""}>All requests</option><option value="complaint" ${ADMIN_PORTAL_FILTER==="complaint"?"selected":""}>Complaints</option><option value="certificate" ${ADMIN_PORTAL_FILTER==="certificate"?"selected":""}>Certificates</option></select><button class="btn g" onclick="adminPortalLoad()">Load / refresh</button></div>${ADMIN_PORTAL_MSG?`<div class="hint" role="status">${esc(ADMIN_PORTAL_MSG)}</div>`:""}${rows.map(x=>`<div class="card"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><b>${x.request_type==="complaint"?"Complaint":"Certificate · "+(x.certificate_type==="bonafide"?"Bonafide":"Character")}</b>${portalStatusTag(x.status)}</div><div class="mu">${esc(x.student_name)} · ${esc(x.student_id)} · ${esc(x.course)} · ${esc(new Date(x.created_at).toLocaleString("en-IN"))}</div>${x.request_type==="complaint"?`<h3>${esc(x.subject)}</h3><p>${esc(x.message)}</p>`:`<p>Purpose: ${esc(x.purpose)}</p>`}${x.certificate_no?`<div class="hint">Certificate no.: ${esc(x.certificate_no)}</div>`:""}<label for="portal-admin-reply-${x.id}">${x.request_type==="complaint"?"Reply to student":"Admin note / rejection reason"}</label><textarea id="portal-admin-reply-${x.id}" rows="2" maxlength="1000">${esc(x.request_type==="complaint"?x.admin_reply:x.admin_note)}</textarea><div class="sub">${x.request_type==="complaint"?`<button class="btn" onclick="adminPortalUpdate(${jq(x.id)},'solved')">Mark solved</button><button class="btn g" onclick="adminPortalUpdate(${jq(x.id)},'pending')">Keep pending</button>`:`<button class="btn" onclick="adminPortalUpdate(${jq(x.id)},'approved')">Approve certificate</button><button class="btn g" onclick="adminPortalUpdate(${jq(x.id)},'rejected')">Reject</button>${x.status==="approved"?`<button class="btn g" onclick="printPortalCertificate(${jq(x.id)})">Print</button>`:"" }`}</div></div>`).join("")||'<div class="card mu">No requests in this filter.</div>'}`;
}
async function adminPortalLoad(){
 if(!isAdmin)return;
 ADMIN_PORTAL_MSG="Loading student requests…";render();
 try{const r=await TSPDC.portalRequests("admin-list",{request_type:"all"},true);ADMIN_PORTAL_REQUESTS=r.requests||[];ADMIN_PORTAL_MSG="Loaded "+ADMIN_PORTAL_REQUESTS.length+" request(s)."}
 catch(e){ADMIN_PORTAL_MSG=String(e.message||"Could not load requests.").slice(0,180)}
 render();
}
async function adminPortalUpdate(id,status){
 if(!isAdmin)return;
 const field=document.getElementById("portal-admin-reply-"+id),note=field?field.value.trim():"";
 const item=ADMIN_PORTAL_REQUESTS.find(x=>x.id===id);if(!item)return;
 const body={id,status};
 if(item.request_type==="complaint")body.admin_reply=note;else body.admin_note=note;
 ADMIN_PORTAL_MSG="Saving request update…";render();
 try{await TSPDC.portalRequests("admin-update",body,true);ADMIN_PORTAL_MSG="Request updated.";const r=await TSPDC.portalRequests("admin-list",{request_type:"all"},true);ADMIN_PORTAL_REQUESTS=r.requests||[]}
 catch(e){ADMIN_PORTAL_MSG=String(e.message||"Could not update request.").slice(0,180)}
 render();
}

function dash(){const tabs=[["ov","Overview"],["gr","Graphs"],["acal","Calendar"],["lec","Lectures"],["prac","Practicals"],["jr","Journals"],["lib","Library"],["sp","Sports"],["fe","Fees"],["ht","Hall ticket"],["rs","Results"],["pw","Password"],["trn","Training & Bridge"],["complaints","Complaint box"],["certs","Certificates"]];
 return `${STUDENT_SESSION_WARNING?`<div class="hint bad" role="status">${esc(STUDENT_SESSION_WARNING)}</div>`:""}${STUDENT_DATA_WARNING?`<div class="hint bad" role="status">${esc(STUDENT_DATA_WARNING)}</div>`:""}<div class="card"><b>${esc(cur.name)}</b> <span class="tag">${esc(cur.roll)}</span> <span class="tag">${esc(cur.course)}</span><div class="mu"><a href="#" onclick="logout('user');return false">Log out</a></div></div>
 <div class="sub" style="overflow-x:auto">${tabs.map(([k,l])=>`<button class="btn ${sub==k?"":"g"}" style="margin:0;padding:9px 12px;flex:none" onclick="sub='${k}';render()">${l}</button>`).join("")}</div>${({ov,gr:grTab,acal:acalTab,lec,prac,jr,lib,sp,rs:resTab,fe:feeTab,ht:hallTab,pw:pwTab,trn:trainingStudent,complaints:portalComplaintTab,certs:portalCertificateTab})[sub]()}`}

/* ===== privacy upgrade: each student's record is encrypted to that student ===== */
const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))),ub=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0)),te=new TextEncoder(),td=new TextDecoder();
const RSA={name:"RSA-OAEP",hash:"SHA-256"};
function requireSecureCrypto(){
 if(!window.isSecureContext||!window.crypto||!crypto.subtle||!crypto.getRandomValues)
  throw new Error("Secure login requires HTTPS and a modern browser. Open the official HTTPS portal.");
}
async function pwKey(pw,salt){const k=await crypto.subtle.importKey("raw",te.encode(pw),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:200000},k,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function newIdentity(pw){requireSecureCrypto();const kp=await crypto.subtle.generateKey({...RSA,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,["encrypt","decrypt"]);
 const pub=b64(await crypto.subtle.exportKey("spki",kp.publicKey)),priv=await crypto.subtle.exportKey("pkcs8",kp.privateKey),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const w=await crypto.subtle.encrypt({name:"AES-GCM",iv},await pwKey(pw,salt),priv);return{pub,auth:{salt:b64(salt),iv:b64(iv),wrapped:b64(w),pub}}}
async function sealTo(pub,obj){const pk=await crypto.subtle.importKey("spki",ub(pub),RSA,false,["encrypt"]),ak=await crypto.subtle.generateKey({name:"AES-GCM",length:256},true,["encrypt"]),iv=crypto.getRandomValues(new Uint8Array(12));
 const c=await crypto.subtle.encrypt({name:"AES-GCM",iv},ak,te.encode(JSON.stringify(obj))),k=await crypto.subtle.encrypt({name:"RSA-OAEP"},pk,await crypto.subtle.exportKey("raw",ak));return{k:b64(k),iv:b64(iv),c:b64(c)}}
async function openWith(priv,e){const ak=await crypto.subtle.importKey("raw",await crypto.subtle.decrypt({name:"RSA-OAEP"},priv,ub(e.k)),"AES-GCM",false,["decrypt"]);return JSON.parse(td.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:ub(e.iv)},ak,ub(e.c))))}
async function unlock(pw,a){requireSecureCrypto();const raw=await crypto.subtle.decrypt({name:"AES-GCM",iv:ub(a.iv)},await pwKey(pw,ub(a.salt)),ub(a.wrapped));return crypto.subtle.importKey("pkcs8",raw,RSA,false,["decrypt"])}
async function putVault(roll,id,pub,obj){if(!staff)return;const e=await sealTo(pub,{...obj,key:id});const journalKind=id.startsWith("jh_")?"hod-index":id.startsWith("jp_")?"principal-index":id.startsWith("j_")?"practical":null;const meta=journalKind?{module:"journals",journalKind,subject:String(obj.sub||"").slice(0,100)}:{};await DBH.doc("vault/"+roll+"__"+id).set({roll,ts:Date.now(),...meta,...e})}
let idleT=null,studentPriv=null,studentSessionRoll="",lastSessionTouch=0;
const STUDENT_IDLE_MS=30*24*60*60*1000,STUDENT_MAX_SESSION_MS=30*24*60*60*1000;
function studentSessionDb(){return new Promise((resolve,reject)=>{const q=indexedDB.open("tspdc-student-session-v1",1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains("session"))q.result.createObjectStore("session",{keyPath:"id"})};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)})}
async function studentSessionGet(){const db=await studentSessionDb();return new Promise((resolve,reject)=>{const q=db.transaction("session","readonly").objectStore("session").get("active");q.onsuccess=()=>resolve(q.result||null);q.onerror=()=>reject(q.error)})}
async function studentSessionPut(value){const db=await studentSessionDb();return new Promise((resolve,reject)=>{const tx=db.transaction("session","readwrite");tx.objectStore("session").put(value);tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
async function studentSessionClear(){try{const db=await studentSessionDb();await new Promise((resolve,reject)=>{const tx=db.transaction("session","readwrite");tx.objectStore("session").delete("active");tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}catch(e){}studentPriv=null;studentSessionRoll=""}window.__tspdcHasStudentSession=async function(){const saved=await studentSessionGet();if(!saved)return false;const now=Date.now();if(!saved.priv||!saved.roll||!saved.savedAt||now-saved.savedAt>STUDENT_MAX_SESSION_MS||now-(saved.lastActive||saved.savedAt)>STUDENT_IDLE_MS){await studentSessionClear();return false}return true}
/* FIX: browsers cap setTimeout at 2147483647 ms (~24.8 days). A 30-day delay overflows and fires at once, which logged students out right after login. We now wait in chunks and re-check the real idle time. */
let idleStamp=Date.now();
function startIdle(){clearTimeout(idleT);idleStamp=Date.now();const MAX_WAIT=2147483000;const tick=()=>{if(!cur)return;const left=STUDENT_IDLE_MS-(Date.now()-idleStamp);if(left<=0){logout("30-day idle timeout");return}idleT=setTimeout(tick,Math.min(left,MAX_WAIT))};idleT=setTimeout(tick,Math.min(STUDENT_IDLE_MS,MAX_WAIT))}
function touchStudentSession(){if(!cur||!studentPriv||!studentSessionRoll)return;startIdle();const now=Date.now();if(now-lastSessionTouch<15000)return;lastSessionTouch=now;studentSessionPut({id:"active",roll:studentSessionRoll,priv:studentPriv,savedAt:(window.__studentSessionSavedAt||now),lastActive:now}).catch(()=>{STUDENT_SESSION_WARNING="Your browser could not update the 30-day session. Keep this browser data; clearing site storage may require you to log in again."})}
["click","keydown","touchstart"].forEach(ev=>document.addEventListener(ev,()=>{if(cur)touchStudentSession()}));
function logout(why){if(why!=="user"){try{LOGIN_NOTE="Signed out automatically ("+(why||"unexpected caller")+"). "+String((new Error()).stack||"").split("\n").slice(2,4).join(" | ").slice(0,200);console.warn("logout()",why,new Error().stack)}catch(e){}}else LOGIN_NOTE="";cur=data=null;clearTimeout(idleT);window.__studentSessionSavedAt=0;studentSessionClear();render()}
async function hydrateStudent(roll,priv){const ents=(await DBH.collection("vault").where("roll","==",roll).get()).docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.ts-b.ts),K={};let decryptFailures=0,firstDecryptError="";
 for(const e of ents){try{const o=await openWith(priv,e);if(o.t=="j"&&!((e.module=="journals"&&e.journalKind=="practical")||(!e.module&&e.id&&e.id.includes("__j_"))))continue;if(o.t=="jh"&&!(e.module=="journals"&&e.journalKind=="hod-index"))continue;if(o.t=="jp"&&!(e.module=="journals"&&e.journalKind=="principal-index"))continue;K[o.key]=o}catch(x){decryptFailures++;if(!firstDecryptError)firstDecryptError=x&&x.name?String(x.name):"DecryptionError"}}
 const all=Object.values(K),D=x=>new Date(x+"T00:00:00"),p=all.find(o=>o.t=="p");if(!p){const e=new Error(ents.length?"Student profile could not be decrypted.":"No encrypted student records were returned.");e.code=ents.length?"PROFILE_DECRYPT_FAILED":"VAULT_EMPTY";e.decryptFailures=decryptFailures;e.vaultRows=ents.length;e.decryptError=firstDecryptError;throw e}STUDENT_DATA_WARNING=decryptFailures?decryptFailures+" encrypted record(s) could not be opened. Your profile loaded, but some sections may be incomplete. Contact the college office; do not reset your password.":"";
 const lec=[],prac=[];all.filter(o=>o.t=="s").forEach(o=>(o.ty=="prac"?prac:lec).push({sub:o.sub,d:D(o.date),time:o.time,att:o.att}));
 cur={name:p.name,roll:roll,course:p.course};data={subs:COURSES[p.course]||[],lec,prac,
  j:all.filter(o=>o.t=="j").map(o=>{const h=all.find(x=>x.t=="jh"&&x.sub==o.sub),p=all.find(x=>x.t=="jp"&&x.sub==o.sub),old=o.index||{};return {sub:o.sub,total:o.total,done:o.done,f:o.f,h:o.h,p:o.p,st:o.st,rm:o.rm,by:o.by,at:o.at,practicals:Array.isArray(o.practicals)?o.practicals:[],index:{hod:(h&&h.index&&h.index.hod)||old.hod||{signed:false},principal:(p&&p.index&&p.index.principal)||old.principal||{signed:false}}}}),sp:all.filter(o=>o.t=="sp").map(o=>({ty:o.ty,ev:o.ev,d:o.d,n:o.n})),
  vis:all.filter(o=>o.t=="v").map(o=>({d:D(o.date),inn:o.inn,out:o.out,mins:o.mins})),
  books:all.filter(o=>o.t=="b").map(o=>({t:o.title,d:D(o.d),due:D(o.due),ret:!!o.ret,rd:o.rd,rn:o.rn,fine:o.fine,fp:!!o.fp})),cls:(all.find(o=>o.t=="c")||{}),res:all.filter(o=>o.t=="m").map(o=>({exam:o.exam,sub:o.sub,marks:o.marks,max:o.max})),fees:all.filter(o=>o.t=="f"),trainingEnrollments:all.filter(o=>o.t=="te"),trainingSessions:all.filter(o=>o.t=="ts"),hall:all.filter(o=>o.t=="h")};
 studentPriv=priv;studentSessionRoll=roll;tab="me";sub="ov";startIdle();render()
}
async function restoreStudentSession(){if(!DBH||cur)return;if(window.TSPDC&&window.TSPDC.email&&window.TSPDC.email())return;try{const saved=await studentSessionGet();if(!saved)return;const now=Date.now();if(!saved.priv||!saved.roll||!saved.savedAt||now-saved.savedAt>STUDENT_MAX_SESSION_MS||now-(saved.lastActive||saved.savedAt)>STUDENT_IDLE_MS){await studentSessionClear();return}
 window.__studentSessionSavedAt=saved.savedAt;await hydrateStudent(saved.roll,saved.priv);touchStudentSession()
 }catch(e){console.warn("Student session restore temporarily failed; saved session has been preserved for retry.",e);if(!cur){const code=String(e&&(e.code||e.message)||"");LOGIN_NOTE=/PROFILE_DECRYPT_FAILED|OperationError|decrypt/i.test(code)?"Your saved session could not decrypt the student profile. Contact the college office; do not reset your password yet.":"College records are temporarily unavailable. Your saved 30-day session was kept; reconnect and refresh to retry.";try{render()}catch(_){}}}}
async function doLogin(){const r=$v("r").trim().toUpperCase(),pw=$v("pw"),m=$("#m"),bad="Student ID or password is incorrect.";if(TSPDC&&TSPDC.email&&TSPDC.email()){m.textContent="A staff account is already logged in on this browser. Log out of the staff account first, then sign in as a student.";return}if(window.__tspdcHasStudentSession){try{if(await window.__tspdcHasStudentSession()){m.textContent="A student account is already logged in on this browser. Log out of that student account first, then sign in with another account.";return}}catch(sessionCheckError){m.textContent="Could not verify the existing login session. Refresh the portal and try again.";return}}if(/[\/\\]/.test(r)||r.length>60){m.textContent=bad;return}
 if(Date.now()<lockUntil){m.textContent="Too many attempts. Wait "+Math.ceil((lockUntil-Date.now())/1000)+" seconds and try again.";return}
 if(!DBH){m.textContent="Connecting to college records…";try{if(dbInitPromise)await dbInitPromise}catch(e){}if(!DBH){m.textContent=(backendStatus&&backendStatus!=="Checking portal connection…")?backendStatus:"College records are still connecting. Please wait a moment and tap Log in again.";return}}
 let stage="account-check";STUDENT_SESSION_WARNING="";STUDENT_DATA_WARNING="";try{const ad=await DBH.doc("auth/"+r).get();if(!ad.exists||!ad.data().pub||!ad.data().salt||!ad.data().iv||!ad.data().wrapped){m.textContent=bad;return}let priv=null;if(pw){try{priv=await unlock(pw,ad.data())}catch(e){}}
  if(!priv){if(++fails>=5){lockUntil=Date.now()+30000;fails=0}m.textContent=bad;return}
  fails=0;m.textContent="Unlocking your record...";stage="student-record-load";await hydrateStudent(r,priv);stage="session-save";window.__studentSessionSavedAt=Date.now();studentPriv=priv;studentSessionRoll=r;lastSessionTouch=Date.now();
  try{await studentSessionPut({id:"active",roll:r,priv:priv,savedAt:window.__studentSessionSavedAt,lastActive:Date.now()})}catch(e){console.warn("This browser cannot persist the secure student session.",e);STUDENT_SESSION_WARNING="Your browser could not save the 30-day session. Keep this browser data; clearing site storage may require you to log in again."}
  LOGIN_NOTE="";startIdle();stage="dashboard-render";render();setTimeout(notificationLoginSetup,0)
 }catch(e){console.error("Student login failed at "+stage,e);cur=null;data=null;studentPriv=null;studentSessionRoll="";tab="me";const code=e&&e.code?String(e.code):"LOAD_FAILED",detail=String(e&&e.message||"");const friendly=code==="PROFILE_DECRYPT_FAILED"||/decrypt|OperationError/i.test(detail)?"Your encrypted student profile could not be decrypted. Contact the college office; do not reset your password yet.":code==="VAULT_EMPTY"?"No encrypted student profile was found for this ID. Contact the college office.":/fetch|network|timeout|503|502|temporarily unavailable/i.test(detail)?"The college database is temporarily unavailable. Check your internet connection and retry; your saved session has not been deleted.":/42501|permission denied/i.test(detail)?"The database denied access to this student record. Contact the college administrator.":"Student records could not be loaded completely. Retry once; if it continues, share reference "+code+" with the college office.";LOGIN_NOTE=friendly;try{render()}catch(renderError){console.error("Student login recovery render failed.",renderError)}const msg=$("#m");if(msg)msg.textContent=friendly}}
async function rebuildVaultBase(r,n,c,pub){const P=(id,o)=>putVault(r,id,pub,o);await P("p",{t:"p",name:n,course:c});
 for(const d of (await DBH.collection("sessions").where("course","==",c).get()).docs){const x=d.data();if(x.batch&&!(x.roster||[]).includes(r))continue;await P("s_"+sessId({date:x.date,type:x.type,course:x.course,subject:x.subject,time:x.time,grp:x.grp,batch:x.batch}),{t:"s",ty:x.type,sub:x.subject,date:x.date,time:x.time,att:(x.present||[]).includes(r)})}
 const jd=await DBH.doc("journals/"+r).get();if(jd.exists){const it=jd.data().items||{};for(const sb of Object.keys(it)){const x=it[sb],ix=x.index||{};await P("j_"+slug(sb),{t:"j",sub:sb,total:x.total,done:x.done,f:x.f,st:x.st,rm:x.rm,by:x.by,at:x.at,practicals:Array.isArray(x.practicals)?x.practicals:[]});await P("jh_"+slug(sb),{t:"jh",sub:sb,index:{hod:ix.hod||{signed:false}}});await P("jp_"+slug(sb),{t:"jp",sub:sb,index:{principal:ix.principal||{signed:false}}})}}
 const ld=await DBH.doc("library/"+r).get();if(ld.exists){const L=ld.data();
  for(const [i,v] of (L.visits||[]).entries())await P("v_"+(v.id||"L"+i),{t:"v",date:v.date,inn:v.inn,out:v.out,mins:v.mins});
  for(const [i,b] of (L.books||[]).entries())await P("b_"+(b.id||"L"+i),{t:"b",id:b.id||"L"+i,title:b.t,d:b.d,due:b.due,ret:!!b.ret,rd:b.rd||"",rn:b.rn||0,fine:b.fine||0,fp:!!b.fp})}}
async function stSaveBase(r,n,c,phone,isNew,firstName){if(!isAdmin)return;r=String(r).trim();n=String(n).trim();c=String(c).trim();phone=String(phone).replace(/\D/g,"");if(!/^\d{3}$/.test(r))throw new Error("Student ID must be exactly 3 digits (for example 056).");if(n.length<2||n.length>80)throw new Error("Enter the full name (2 to 80 characters).");if(!/^\d{10}$/.test(phone))throw new Error("Phone number must contain exactly 10 digits.");if(!COURSES[c])throw new Error("Select a valid course.");
 const ex=await DBH.doc("students/"+r).get();if(isNew&&ex.exists)throw new Error(r+" already exists. Use Reset password instead.");
 const first=String(firstName||"").trim().toLowerCase().replace(/[^a-z0-9]/g,"");if(first.length<2)throw new Error("Enter the actual first name (at least 2 English letters or digits).");const pw=first+phone,idn=await newIdentity(pw);await DBH.doc("auth/"+r).set(idn.auth);await DBH.doc("students/"+r).set({roll:r,name:n,firstName:String(firstName).trim(),phone,course:c,pub:idn.pub,...(ex.exists&&ex.data().cls?{cls:ex.data().cls}:{})});await rebuildVault(r,n,c,idn.pub);return r+", "+n+", "+phone+", "+pw}
async function libWriteBase(ok,extra){if(!staff)return;try{await DBH.doc("library/"+LB.roll).set(LB.doc);if(extra)await extra();libMsg=ok}catch(e){libMsg="Could not save. You may not have permission."}render()}



async function jrSaveBase(){if(!isAdmin)return;const r=$v("jr").trim().toUpperCase(),sb=$v("js").trim(),t=Math.max(1,+$v("jt")||0),d=Math.min(t,+$v("jd")||0),f=Math.min(d,+$v("jf")||0),h=Math.min(f,+$v("jh")||0),p=Math.min(h,+$v("jp")||0);
 try{if(!r||!sb)throw new Error("Enter a roll number and subject.");const sd=await DBH.doc("students/"+r).get();if(!sd.exists)throw new Error("No student with that roll number.");
  const ref=DBH.doc("journals/"+r),ex=await ref.get(),items=(ex.exists&&ex.data().items)||{};items[sb]={...(items[sb]||{}),total:t,done:d,f,h,p};await ref.set({items});const x=items[sb],ix=x.index||{};await putVault(r,"j_"+slug(sb),sd.data().pub,{t:"j",sub:sb,total:x.total,done:x.done,f:x.f,st:x.st,rm:x.rm,by:x.by,at:x.at,practicals:Array.isArray(x.practicals)?x.practicals:[]});await putVault(r,"jh_"+slug(sb),sd.data().pub,{t:"jh",sub:sb,index:{hod:ix.hod||{signed:false}}});await putVault(r,"jp_"+slug(sb),sd.data().pub,{t:"jp",sub:sb,index:{principal:ix.principal||{signed:false}}});
  amsg=`Saved. ${sb}: ${d}/${t} done, signed by faculty ${f}, HOD ${h}, principal ${p}.`;amsgOk=true}catch(e){amsg=e.message||"Could not save.";amsgOk=false}render()}

/* ===== audit, validation, safe deletion ===== */
let WHO="staff",AUL=[],AUDIT_WARN=false;

function validateCfg(c){if(!c.slots.length||c.slots.some(x=>!String(x).trim()))return "Every lecture time slot needs a value.";
 for(const k of Object.keys(c.courses)){const C=c.courses[k];if(!k.trim()||k.length>40)return "Course names must be 1 to 40 characters.";if(!C.subs.length)return k+" needs at least one subject.";
  const seen={};for(const r of C.prac){if(!String(r[0]).trim()||!String(r[2]).trim())return k+": every practical needs a subject and a time.";if(!DAYS.includes(r[1]))return k+": practical day must be one of "+DAYS.join(", ")+".";const key=r.join("|");if(seen[key])return k+": duplicate practical "+r[0]+".";seen[key]=1}}
 for(const r of c.sports)if(!String(r[0]).trim())return "Every sport needs a name.";
 const seen2={};for(const k of Object.keys(c.courses)){c.courses[k].grid.forEach((row,i)=>row.forEach((cell,j)=>{new Set((String(cell).match(/\(([A-Z]{2,4})\)/g)||[]).map(x=>x.slice(1,-1))).forEach(id=>{const key=id+"|"+i+"|"+j;(seen2[key]=seen2[key]||[]).push(k)})}))}
 for(const key in seen2){const cs=[...new Set(seen2[key])];if(cs.length>1){const q=key.split("|");return "Clash: "+q[0]+" is in "+cs.join(" and ")+" at the same time ("+DAYS[q[2]]+" "+c.slots[q[1]]+")."}}
 return ""}
async function save(){if(!isAdmin)return;if(!DBH){msg="Saving is not available here. Open the published page signed in as an editor.";return render()}
 const bad=validateCfg(draft);if(bad){msg=bad;return render()}
 try{const ch=diffCfg(CFG,draft);await DBH.doc("config/main").set({json:JSON.stringify(draft)});applyCfg(JSON.parse(JSON.stringify(draft)));for(const e of ch)await addUpdate(e);audit("timetable saved",ch.length+" change(s)");
  msg=ch.length?"Saved. "+ch.length+" change"+(ch.length>1?"s":"")+" posted to the Updates feed.":"Saved. No visible changes."}catch(e){msg="Could not save: "+(e.message||e.code||"unknown error")}render()}
async function attSave(){if(!can("att"))return;const A=AT;let bad=0;if(!attSubs(A.course).includes(A.subject)){A.msg="You are not assigned to this subject.";return render()}A.grp=attGrp(A);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(A.date)||isNaN(new Date(A.date+"T00:00:00").getTime())){A.msg="Enter a valid attendance date.";return render()}if(A.date>today()){A.msg="That date is in the future.";return render()}if(!A.subject||!A.classRoster||!A.classRoster.length){A.msg="Load a class list with a subject first.";return render()}
 if(A.type=="prac"){const R=A.batchRanges||[];if(A.batch=="-"||(!/^B(?:[1-9]|10)$/.test(A.batch)&&A.batch!=="ALL")){A.msg="Choose a practical batch or All students.";return render()}if(!R.length||R.some(x=>!Number.isInteger(Number(x.from))||!Number.isInteger(Number(x.to))||Number(x.from)<0||Number(x.to)>999||Number(x.from)>Number(x.to))){A.msg="Enter valid roll-number ranges for every batch.";return render()}for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++)if(!(Number(R[i].to)<Number(R[j].from)||Number(R[j].to)<Number(R[i].from))){A.msg="Batch roll-number ranges overlap. Correct them before saving.";return render()}const missing=A.classRoster.filter(u=>{const n=rollNumber(u.roll);return n===null||R.filter(x=>n>=Number(x.from)&&n<=Number(x.to)).length!==1});if(missing.length){A.msg="Ranges must include every student exactly once. Check roll numbers: "+missing.slice(0,8).map(x=>x.roll).join(", ")+(missing.length>8?"…":"");return render()}}
 if(!A.roster||!A.roster.length){A.msg="The selected batch has no students. Check its roll-number range.";return render()}
 try{const ix=A.type=="prac"?Number(A.batch.slice(1))-1:-1,range=ix>=0?A.batchRanges[ix]:null;await DBH.doc("sessions/"+sessId(A)).set({date:A.date,course:A.course,subject:A.subject,time:A.time,type:A.type,present:A.present,total:A.roster.length,grp:A.grp||"",batch:A.batch||"",batchCount:A.type=="prac"?A.batchRanges.length:0,batchFrom:range?Number(range.from):null,batchTo:range?Number(range.to):null,batchRanges:A.type=="prac"?A.batchRanges:[],roster:A.roster.map(x=>x.roll)});
  for(const u of A.roster){try{if(!u.pub)throw 0;await putVault(u.roll,"s_"+sessId(A),u.pub,{t:"s",ty:A.type,sub:A.subject,date:A.date,time:A.time,att:A.present.includes(u.roll)})}catch(e){bad++}}
  A.existing=true;A.msg=bad?`Warning: the sheet was saved but ${bad} student record(s) failed (a new password reset may be needed). Press Save again; repeating is safe.`:`Saved: ${A.present.length} of ${A.roster.length} present.`;
  audit("attendance saved",A.course+" · "+A.subject+(A.type=="prac"&&A.batch?(A.batch==="ALL"?" · All students":" · Batch "+A.batch+" ("+padRoll(range.from)+"–"+padRoll(range.to)+")"):"")+" · "+A.date+" "+A.time+" · "+A.present.length+"/"+A.roster.length)}catch(e){const m=String(e&&e.message||"");A.msg=/ATTENDANCE_SCOPE_PERMISSION_DENIED|42501/i.test(m)?"The database denied this subject or class assignment. Ask the administrator to verify your faculty assignment.":/PRACTICAL_BATCH|ATTENDANCE_VALIDATION/i.test(m)?"The database rejected the attendance sheet. Recheck the roster, present list, date and batch ranges.":/fetch|network|timeout|503|502/i.test(m)?"College records are temporarily unavailable. No successful save was confirmed; reconnect and retry.":"Attendance could not be saved. Check the selected subject, roster and database connection."}render()}const origStSave=stSaveBase;
async function stSave(r,n,c,phone,isNew,firstName){r=String(r).trim();n=String(n).trim();if(!/^\d{3}$/.test(r))throw new Error("Student ID must be exactly 3 digits.");if(!/^\d{10}$/.test(String(phone).replace(/\D/g,"")))throw new Error("Phone number must be exactly 10 digits.");if(n.length<2||n.length>80)throw new Error("Name must be 2 to 80 characters.");
 const out=await origStSave(r,n,c,phone,isNew,firstName);audit(isNew?"student added":"password reset",r);return out}
async function stDel(){if(!isAdmin)return;const r=$v("sx").trim().toUpperCase();if(!r)return;
 const t=prompt("This permanently deletes "+r+" and all their records. Type the Student ID again to confirm:");if((t||"").trim().toUpperCase()!==r)return;
 try{const sd=await DBH.doc("students/"+r).get();if(!sd.exists)throw new Error("No student with that ID.");const c=sd.data().course;const ldoc=await DBH.doc("library/"+r).get(),activeCatalogueLoans=ldoc.exists?(ldoc.data().books||[]).filter(b=>b.catalogId&&!b.ret):[];if(activeCatalogueLoans.length)throw new Error("This student still has "+activeCatalogueLoans.length+" catalogue book(s) issued. Record every return before deleting the student.");
  const tdocs=(await DBH.collection("training").get()).docs;
  for(const d of tdocs){const x=d.data();if(x.kind=="enrollment"&&x.roll==r){await DBH.doc("training/"+d.id).delete()}else if(x.kind=="session"&&Array.isArray(x.roster)&&x.roster.includes(r)){const rr=x.roster.filter(v=>v!==r),pp=(x.present||[]).filter(v=>v!==r);await DBH.doc("training/"+d.id).set({...x,roster:rr,present:pp,total:rr.length,updatedAt:Date.now()})}}
  for(const d of (await DBH.collection("vault").where("roll","==",r).get()).docs)await DBH.doc("vault/"+d.id).delete();
  for(const d of (await DBH.collection("sessions").where("course","==",c).get()).docs){const x=d.data();if((x.present||[]).includes(r))await DBH.doc("sessions/"+d.id).set({...x,present:x.present.filter(y=>y!=r)})}
  await DBH.doc("journals/"+r).delete();await DBH.doc("results/"+r).delete();await DBH.doc("fees/"+r).delete();await DBH.doc("exams/"+r).delete();await DBH.doc("library/"+r).delete();await DBH.doc("auth/"+r).delete();await DBH.doc("students/"+r).delete();
  audit("student deleted",r);amsg="Deleted "+r+" and all linked records.";amsgOk=true}catch(e){amsg=(e.message||"Delete stopped part-way.")+" Nothing is hidden: press Remove again to finish.";amsgOk=false}render()}
const origJr=jrSaveBase,origLw=libWriteBase;
async function libWrite(ok,extra){await origLw(ok,extra);audit("library updated",LB?LB.roll+" · "+ok:"")}
async function upPost(){const t=$v("uh").trim();if(!t||t.length>120){amsg="Enter a title of up to 120 characters.";amsgOk=false;return render()}
 try{await addUpdate({type:$v("ut"),course:$v("uc"),title:t,detail:$v("ud").trim().slice(0,500)});audit("update posted",t);amsg="Posted. Students see it in Updates.";amsgOk=true}catch(e){amsg="Could not post.";amsgOk=false}render()}
/* stop double clicks on saving actions */
let busy=false;["save","attSave","stAdd","stBulk","stReset","stDel","jrSave","upPost","libWrite"].forEach(n=>{const f=window[n];window[n]=async function(...a){if(busy)return;busy=true;try{return await f.apply(this,a)}finally{busy=false}}});

/* ===== official FYBSc CS (Sem I) timetable, A.Y. 2026-27, w.e.f. 20/07/2026 ===== */
function defCfg(){const CC="CC / Activity / Bridge Course / Extra Lectures / Doubt solving";
 const D=[["FDBS (CB)","FDBS (CB)","ICS (AB)",""],["","EVS (JS)","DSA (KM)","IPP (CB) / DSA (KM) practical"],["IKS (SR)","IKS (SR)","ICI (JD)","DSA (KM) / FDBS (CB) practical"],["ICI (JD)","DSA (KM)","SM-I (RP)","Linux (PC) / IPP (CB) practical"],["ICS (AB)","SM-I (RP)","EVS (JS)","Linux (PC) / FDBS (CB) practical"],[CC,CC,CC,CC]];
 const slots=["10:15–11:15","11:15–12:15","12:15–1:15","1:45–3:45"],T="1:45–3:45";
 return{v:2,slots,prac:[T],sports:SPORTS.map(r=>[...r]),courses:{"FYBSc CS":{
  subs:["DSA","FDBS","IPP","Linux","ICS","EVS","IKS","SM-I","ICI","CC"],
  grid:slots.map((t,i)=>D.map(d=>d[i])),
  prac:[["IPP (CB) – Batch 1 (1–30)","Tue",T,"L-2"],["DSA (KM) – Batch 2 (31–60)","Tue",T,"L-1"],["DSA (KM) – Batch 1 (1–30)","Wed",T,"L-1"],["FDBS (CB) – Batch 2 (31–60)","Wed",T,"L-2"],["Linux (PC) – Batch 1 (1–30)","Thu",T,"L-2"],["IPP (CB) – Batch 2 (31–60)","Thu",T,"L-1"],["FDBS (CB) – Batch 1 (1–30)","Fri",T,"L-4"],["Linux (PC) – Batch 2 (31–60)","Fri",T,"L-3"]],
  legend:[["DSA","Digital System & Architecture","Major-1","Dr. Krishnakant Mishra (KM)"],["FDBS","Fundamental of Database System","Major-2","Ms. Chetna Bhati (CB)"],["IPP","Introduction to Programming with Python","Minor","Ms. Chetna Bhati (CB)"],["Linux","Linux Operating System","Major-3","Ms. Pritti Correa (PC)"],["ICS","Introduction to Communication Skills","AEC","Ms. Amrita Bhateja (AB)"],["EVS","Environmental Management & Sustainable Development-I","VEC","Mr. Jay Shukla (JS)"],["IKS","Indian Knowledge System","IKS","Dr. Saumya Rai (SR)"],["SM-I","Stress Management I","OE-I","Mrs. Riddhi Patel (RP)"],["ICI","Introduction to Constitution of India","OE-II","Ms. Jyoti Dubey (JD)"],["CC","Co-curriculum","CC","Dr. Saumya Rai, Sonali Meher, Subbi Jha, Riddhi Patel"]],
  info:"F.Y.B.Sc. (CS) Semester I · A.Y. 2026–27 · Class Room 211 (Second floor)\nWith effect from 20/07/2026 · Ref. No. TSPDC/DS/026 of 2026-27\nLunch break 1:15–1:45 pm. The 1:45–3:45 pm slot is for practicals, in two batches (see Practicals).\nNote: 1. Venues in the timetable must be strictly followed. 2. Students must be present 15 minutes before the first lecture."}}}}
function loadDefault(){if(!confirm("Replace the timetable you are editing with the official FYBSc CS timetable? Other courses in the draft are removed."))return;draft=defCfg();ac=null;msg="Official timetable loaded. Press Save to publish it.";render()}
function ttBase(){const ks=Object.keys(CFG.courses);let c=window.tc;if(!CFG.courses[c])c=window.tc=ks[0];const k=CFG.courses[c];
 if(!k)return `<h2>Timetables</h2><div class="card">No timetable has been uploaded yet. It will appear here soon.</div>`;
 return `<h2>Timetables</h2>${ks.length>1?`<label>Course</label><select onchange="tc=this.value;render()">${ks.map(x=>`<option ${x==c?"selected":""}>${esc(x)}</option>`).join("")}</select>`:`<div class="mu">More courses will be added soon.</div>`}
 ${k.info?`<div class="card" style="white-space:pre-line;font-size:13.5px"><b>${esc(c)}</b>\n${esc(k.info)}</div>`:""}
 <h3>Lectures</h3><div class="card scroll"><table><tr><th>Time</th>${DAYS.map(d=>`<th>${d}</th>`).join("")}</tr>${CFG.slots.map((t,i)=>`<tr><th>${esc(t)}</th>${DAYS.map((d,j)=>`<td>${esc((k.grid[i]||[])[j]||"")}</td>`).join("")}</tr>`).join("")}</table></div>
 <h3>Practicals</h3><div class="card scroll"><table><tr><th>Subject and batch</th><th>Day</th><th>Time</th><th>Lab</th></tr>${k.prac.map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join("")}</tr>`).join("")||"<tr><td colspan=4>No practicals added yet.</td></tr>"}</table></div>
 ${(k.legend||[]).length?`<h3>Subjects and faculty</h3><div class="card scroll"><table><tr><th>Short</th><th>Subject</th><th>Type</th><th>Faculty</th></tr>${k.legend.map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</table></div>`:""}`}

/* ===== public college pages, editable by admin ===== */
let SITE=null,SD=null;
function defSite(){return{
 about:"Welcome to the student portal.",
 admissions:"",
 courses:[["B.Sc. Computer Science","",""],["B.Sc. Information Technology","",""],["B.Sc. Data Science","",""],["B.A.F. (Accounting and Finance)","",""],["B.Sc.","",""]],
 gallery:[],
 achievements:"",placements:"",alumni:"",socials:{instagram:"",facebook:"",youtube:"",linkedin:"",whatsapp:"",x:""},
 faculty:[["Prof. (Dr.) Brijesh Kumar N. Singh","Principal"],["Dr. Krishnakant Mishra","Vice Principal · Digital System & Architecture"],["Mrs. Meghna Singh","Administrative Officer"],["Mr. Vivek Maurya","In-charge, CS Department"],["Ms. Chetna Bhati","Class in-charge F.Y.B.Sc. (CS) · Database Systems, Python"],["Ms. Pritti Correa","Linux Operating System"],["Ms. Amrita Bhateja","Communication Skills"],["Mr. Jay Shukla","Environmental Management & Sustainable Development"],["Dr. Saumya Rai","Indian Knowledge System · Co-curriculum"],["Mrs. Riddhi Patel","Stress Management · Co-curriculum"],["Ms. Jyoti Dubey","Constitution of India"]],
 facilities:[["Library","Book issue and a reading space. Students can see their library time and books in the portal."],["Computer labs","Practical labs used in batches (see Timetables)."],["Sports","See the Sports timetable."]],
 calendar:[],downloads:[],contact:{address:"",phone:"",email:"",hours:""}}}
SITE=defSite();

/* NoiseReveal WebGL port for this non-React portal.
   Dissolve mask adapted from fancy-ui NoiseReveal; Perlin cnoise by Stefan Gustavson (MIT, webgl-noise). */
let SITE_NOISE_OBSERVER=null;
const SITE_NOISE_JOBS=new Set(),SITE_NOISE_SEEN=new Set();
function siteNoiseReset(){
 if(SITE_NOISE_OBSERVER){SITE_NOISE_OBSERVER.disconnect();SITE_NOISE_OBSERVER=null}
 [...SITE_NOISE_JOBS].forEach(fn=>{try{fn()}catch(e){}});
 SITE_NOISE_JOBS.clear()
}
function siteNoiseFallback(box,img){
 box.classList.remove("noise-running");box.classList.add("noise-fallback");
 img.style.opacity="1";
 const c=box.querySelector(".site-noise-canvas");if(c)c.remove()
}
function siteNoiseShader(gl,type,source){
 const shader=gl.createShader(type);if(!shader)throw new Error("WebGL shader allocation failed");
 gl.shaderSource(shader,source);gl.compileShader(shader);
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(shader)||"Shader compile failed";gl.deleteShader(shader);throw new Error(log)}
 return shader
}
const SITE_NOISE_VERTEX=`
attribute vec2 position;
attribute vec2 uv;
uniform float uProgress;
varying vec2 vUv;
void main(){
 vec2 p=position;
 float distanceToCenter=distance(vec2(0.5),uv);
 float wave=(1.0-uProgress)*sin(distanceToCenter*20.0-uProgress*5.0);
 p+=normalize(position+vec2(0.0001))*wave*0.012;
 gl_Position=vec4(p,0.0,1.0);
 vUv=uv;
}`;
const SITE_NOISE_FRAGMENT=`
precision mediump float;
uniform sampler2D uTexture;
uniform float uTime;
uniform float uProgress;
uniform vec2 uRes;
uniform vec2 uImageRes;
varying vec2 vUv;
vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x,289.0);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
vec3 fade(vec3 t){return t*t*t*(t*(t*6.0-15.0)+10.0);}
float cnoise(vec3 P){
 vec3 Pi0=floor(P),Pi1=Pi0+vec3(1.0);
 Pi0=mod(Pi0,289.0);Pi1=mod(Pi1,289.0);
 vec3 Pf0=fract(P),Pf1=Pf0-vec3(1.0);
 vec4 ix=vec4(Pi0.x,Pi1.x,Pi0.x,Pi1.x);
 vec4 iy=vec4(Pi0.yy,Pi1.yy);
 vec4 iz0=Pi0.zzzz,iz1=Pi1.zzzz;
 vec4 ixy=permute(permute(ix)+iy);
 vec4 ixy0=permute(ixy+iz0),ixy1=permute(ixy+iz1);
 vec4 gx0=ixy0/7.0,gy0=fract(floor(gx0)/7.0)-0.5;
 gx0=fract(gx0);
 vec4 gz0=vec4(0.5)-abs(gx0)-abs(gy0),sz0=step(gz0,vec4(0.0));
 gx0-=sz0*(step(0.0,gx0)-0.5);gy0-=sz0*(step(0.0,gy0)-0.5);
 vec4 gx1=ixy1/7.0,gy1=fract(floor(gx1)/7.0)-0.5;
 gx1=fract(gx1);
 vec4 gz1=vec4(0.5)-abs(gx1)-abs(gy1),sz1=step(gz1,vec4(0.0));
 gx1-=sz1*(step(0.0,gx1)-0.5);gy1-=sz1*(step(0.0,gy1)-0.5);
 vec3 g000=vec3(gx0.x,gy0.x,gz0.x),g100=vec3(gx0.y,gy0.y,gz0.y);
 vec3 g010=vec3(gx0.z,gy0.z,gz0.z),g110=vec3(gx0.w,gy0.w,gz0.w);
 vec3 g001=vec3(gx1.x,gy1.x,gz1.x),g101=vec3(gx1.y,gy1.y,gz1.y);
 vec3 g011=vec3(gx1.z,gy1.z,gz1.z),g111=vec3(gx1.w,gy1.w,gz1.w);
 vec4 norm0=taylorInvSqrt(vec4(dot(g000,g000),dot(g010,g010),dot(g100,g100),dot(g110,g110)));
 g000*=norm0.x;g010*=norm0.y;g100*=norm0.z;g110*=norm0.w;
 vec4 norm1=taylorInvSqrt(vec4(dot(g001,g001),dot(g011,g011),dot(g101,g101),dot(g111,g111)));
 g001*=norm1.x;g011*=norm1.y;g101*=norm1.z;g111*=norm1.w;
 float n000=dot(g000,Pf0),n100=dot(g100,vec3(Pf1.x,Pf0.yz));
 float n010=dot(g010,vec3(Pf0.x,Pf1.y,Pf0.z)),n110=dot(g110,vec3(Pf1.xy,Pf0.z));
 float n001=dot(g001,vec3(Pf0.xy,Pf1.z)),n101=dot(g101,vec3(Pf1.x,Pf0.y,Pf1.z));
 float n011=dot(g011,vec3(Pf0.x,Pf1.yz)),n111=dot(g111,Pf1);
 vec3 fade_xyz=fade(Pf0);
 vec4 n_z=mix(vec4(n000,n100,n010,n110),vec4(n001,n101,n011,n111),fade_xyz.z);
 vec2 n_yz=mix(n_z.xy,n_z.zw,fade_xyz.y);
 float n_xyz=mix(n_yz.x,n_yz.y,fade_xyz.x);
 return 2.2*n_xyz;
}
vec2 CoverUV(vec2 u,vec2 s,vec2 i){
 float rs=s.x/s.y,ri=i.x/i.y;
 vec2 st=rs<ri?vec2(i.x*s.y/i.y,s.y):vec2(s.x,i.y*s.x/i.x);
 vec2 o=(rs<ri?vec2((st.x-s.x)/2.0,0.0):vec2(0.0,(st.y-s.y)/2.0))/st;
 return u*s/st+o;
}
void main(){
 vec2 newUv=CoverUV(vUv,uRes,uImageRes);
 vec2 displacedUv=vUv+cnoise(vec3(vUv*5.0,uTime*0.1));
 float strength=cnoise(vec3(displacedUv*5.0,uTime*0.2));
 float radialGradient=distance(vUv,vec2(0.5))*12.5-7.0*uProgress;
 strength+=radialGradient;
 strength=clamp(strength,0.0,1.0);strength=1.0-strength;
 vec3 textureColor=texture2D(uTexture,newUv).rgb;
 float opacityProgress=smoothstep(0.0,0.7,uProgress);
 gl_FragColor=vec4(textureColor,strength*opacityProgress);
}`;
function siteNoiseBuildGeometry(gl){
 const n=32,verts=new Float32Array((n+1)*(n+1)*4),idx=new Uint16Array(n*n*6);
 let v=0,k=0;
 for(let y=0;y<=n;y++)for(let x=0;x<=n;x++){
  const u=x/n,w=y/n;
  verts[v++]=u*2-1;verts[v++]=w*2-1;verts[v++]=u;verts[v++]=w
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const a=y*(n+1)+x,b=a+1,c=a+n+1,d=c+1;
  idx[k++]=a;idx[k++]=b;idx[k++]=c;idx[k++]=b;idx[k++]=d;idx[k++]=c
 }
 const vb=gl.createBuffer(),ib=gl.createBuffer();if(!vb||!ib)throw new Error("WebGL buffers unavailable");
 gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
 return {vb,ib,count:idx.length}
}
function siteNoiseRun(box,img){
 if(!img.naturalWidth||!img.naturalHeight){siteNoiseFallback(box,img);return}
 const key=img.currentSrc||img.src;
 if(SITE_NOISE_SEEN.has(key))return;
 if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 let canvas=null,gl=null,program=null,texture=null,geometry=null,raf=0,timer=0,resizeObserver=null,disposed=false,resizeHandler=null;
 const cleanup=()=>{
  if(disposed)return;disposed=true;
  if(raf)cancelAnimationFrame(raf);if(timer)clearTimeout(timer);
  if(resizeObserver)resizeObserver.disconnect();
  if(resizeHandler)window.removeEventListener("resize",resizeHandler);
  if(gl){if(texture)gl.deleteTexture(texture);if(geometry){gl.deleteBuffer(geometry.vb);gl.deleteBuffer(geometry.ib)}if(program)gl.deleteProgram(program)}
  if(canvas)canvas.remove();
  SITE_NOISE_JOBS.delete(cleanup)
 };
 SITE_NOISE_JOBS.add(cleanup);
 try{
  canvas=document.createElement("canvas");canvas.className="site-noise-canvas";canvas.setAttribute("aria-hidden","true");
  box.appendChild(canvas);
  gl=canvas.getContext("webgl",{alpha:true,antialias:false,premultipliedAlpha:false,depth:false,stencil:false});
  if(!gl)throw new Error("WebGL is unavailable");
  const vs=siteNoiseShader(gl,gl.VERTEX_SHADER,SITE_NOISE_VERTEX),fs=siteNoiseShader(gl,gl.FRAGMENT_SHADER,SITE_NOISE_FRAGMENT);
  program=gl.createProgram();if(!program)throw new Error("WebGL program unavailable");
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)||"WebGL link failed");
  geometry=siteNoiseBuildGeometry(gl);
  const tex=gl.createTexture();if(!tex)throw new Error("WebGL texture unavailable");texture=tex;
  gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,1);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.useProgram(program);
  const pos=gl.getAttribLocation(program,"position"),uv=gl.getAttribLocation(program,"uv");
  gl.bindBuffer(gl.ARRAY_BUFFER,geometry.vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,geometry.ib);
  gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,16,0);
  gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,16,8);
  const uTex=gl.getUniformLocation(program,"uTexture"),uTime=gl.getUniformLocation(program,"uTime");
  const uProgress=gl.getUniformLocation(program,"uProgress"),uRes=gl.getUniformLocation(program,"uRes");
  const uImageRes=gl.getUniformLocation(program,"uImageRes");
  gl.uniform1i(uTex,0);gl.uniform2f(uImageRes,img.naturalWidth,img.naturalHeight);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  const resize=()=>{
   const r=box.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,1.6);
   const w=Math.max(1,Math.round((r.width||img.naturalWidth)*dpr)),h=Math.max(1,Math.round((r.height||img.naturalHeight)*dpr));
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);gl.uniform2f(uRes,w,h)}
  };
  resize();resizeHandler=resize;window.addEventListener("resize",resize);
  if(typeof ResizeObserver!=="undefined"){resizeObserver=new ResizeObserver(resize);resizeObserver.observe(box)}
  const start=performance.now(),duration=1500;
  box.classList.add("noise-running");
  const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  const frame=now=>{
   if(disposed)return;
   const p=Math.min(1,Math.max(0,(now-start)/duration));
   gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
   gl.useProgram(program);gl.uniform1f(uProgress,ease(p));gl.uniform1f(uTime,(now-start)/1000);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.drawElements(gl.TRIANGLES,geometry.count,gl.UNSIGNED_SHORT,0);
   if(p<1)raf=requestAnimationFrame(frame);
   else{
    SITE_NOISE_SEEN.add(key);box.classList.remove("noise-running");box.classList.add("noise-finished");
    img.style.opacity="1";canvas.style.opacity="0";
    timer=setTimeout(cleanup,260)
   }
  };
  img.style.opacity="0";raf=requestAnimationFrame(frame)
 }catch(e){
  cleanup();siteNoiseFallback(box,img);
  if(!/WebGL is unavailable/.test(String(e&&e.message)))console.warn("NoiseReveal fallback:",e)
 }
}
function siteNoiseReveal(box){
 const img=box.querySelector(".site-noise-image");if(!img)return;
 let waiting=true;
 const onLoad=()=>{if(!waiting)return;waiting=false;SITE_NOISE_JOBS.delete(waitCleanup);siteNoiseRun(box,img)};
 const onError=()=>{if(!waiting)return;waiting=false;SITE_NOISE_JOBS.delete(waitCleanup);siteNoiseFallback(box,img)};
 const waitCleanup=()=>{if(!waiting)return;waiting=false;img.removeEventListener("load",onLoad);img.removeEventListener("error",onError);SITE_NOISE_JOBS.delete(waitCleanup)};
 if(img.complete){onLoad();return}
 img.addEventListener("load",onLoad,{once:true});img.addEventListener("error",onError,{once:true});
 SITE_NOISE_JOBS.add(waitCleanup)
}
function siteInitNoiseReveal(){
 const els=[...document.querySelectorAll("#app [data-noise-reveal]:not([data-noise-init])")];
 if(!els.length)return;
 const start=el=>{el.dataset.noiseInit="1";siteNoiseReveal(el)};
 if(!("IntersectionObserver" in window)){els.forEach(start);return}
 SITE_NOISE_OBSERVER=new IntersectionObserver(entries=>{
  entries.forEach(entry=>{if(entry.isIntersecting){SITE_NOISE_OBSERVER.unobserve(entry.target);start(entry.target)}})
 },{threshold:0.1,rootMargin:"0px"});
 els.forEach(el=>SITE_NOISE_OBSERVER.observe(el))
}


let SITE_MEDIA_PENDING_DELETE=[],sitePhotoMessage="";
function sitePhotoUrl(path){return path&&TSPDC.media?TSPDC.media.publicUrl(path):""}
function collegeGallery(){
 const g=(Array.isArray(SITE.gallery)?SITE.gallery:[]).filter(x=>x&&x.path);
 if(!g.length)return "";
 return '<section id="gallery"><h3>Gallery</h3><div class="site-gallery">'+g.map(x=>'<figure><div class="site-noise-reveal site-noise-gallery" data-noise-reveal><img class="site-noise-image" loading="lazy" crossorigin="anonymous" src="'+esc(sitePhotoUrl(x.path))+'" alt="'+esc(x.caption||"College photo")+'"></div>'+(x.caption?'<figcaption>'+esc(x.caption)+'</figcaption>':'')+'</figure>').join("")+'</div></section>'
}
function publicInfoPage(title,value,empty){return `<h2>${title}</h2><div class="card" style="white-space:pre-line;min-height:100px">${ph(value,empty)}</div><button class="btn g" onclick="go('home')">Back to Home</button>`}
function achievements(){return publicInfoPage("Achievements",SITE.achievements,"College achievements and student accomplishments will be published here.")}
function placements(){return publicInfoPage("Placements",SITE.placements,"Placement updates, recruiters and career opportunities will be published here.")}
function alumni(){return publicInfoPage("Alumni",SITE.alumni,"Alumni stories, experiences and network information will be published here.")}
window.siteMoveFaculty=function(from,to){
 if(!isAdmin||!Array.isArray(SD.faculty)||from<0||to<0||from>=SD.faculty.length||to>=SD.faculty.length||Math.abs(from-to)!==1)return;
 const item=SD.faculty.splice(from,1)[0];SD.faculty.splice(to,0,item);render();
};
function siteFacultyEditor(){
 SD.faculty=Array.isArray(SD.faculty)?SD.faculty:[];
 SD.faculty.forEach((r,i)=>{if(!Array.isArray(r))SD.faculty[i]=["",""]});
 return '<div class="card"><div class="mu">Use ↑ / ↓ to change the display order. Finish any photo upload before reordering, then save the website content.</div>'+SD.faculty.map((r,i)=>'<div class="site-photo-editor-row">'+(r[2]?'<img class="site-photo-preview" src="'+esc(sitePhotoUrl(r[2]))+'" alt="'+esc(r[0]||"Faculty photo")+'">':'<div class="site-photo-placeholder">No photo</div>')+'<div class="site-photo-editor-fields"><label>Faculty name</label><input value="'+esc(r[0]||"")+'" oninput="SD.faculty['+i+'][0]=this.value"><label>Role or subject</label><input value="'+esc(r[1]||"")+'" oninput="SD.faculty['+i+'][1]=this.value"><label>Faculty photo</label><input type="file" accept="image/jpeg,image/png,image/webp" onchange="siteUploadPhoto(\'faculty\','+i+',this)"><div class="mu">JPEG, PNG or WebP. Photo is automatically resized.</div>'+(r[2]?'<button class="btn g" type="button" onclick="siteRemoveFacultyPhoto('+i+')">Remove photo</button>':'')+'<div class="site-order-actions"><button class="btn g" type="button" '+(i===0?'disabled':'')+' onclick="siteMoveFaculty('+i+','+(i-1)+')" aria-label="Move '+esc(r[0]||"faculty member")+' up">↑ Move up</button><button class="btn g" type="button" '+(i===SD.faculty.length-1?'disabled':'')+' onclick="siteMoveFaculty('+i+','+(i+1)+')" aria-label="Move '+esc(r[0]||"faculty member")+' down">↓ Move down</button></div><button class="btn g" type="button" onclick="siteRemoveFaculty('+i+')">Remove faculty</button></div></div>').join("")+'<button class="btn g" type="button" onclick="SD.faculty.push([\'\',\'\']);render()">Add faculty member</button></div>'
}
function siteGalleryEditor(){
 SD.gallery=Array.isArray(SD.gallery)?SD.gallery:[];
 SD.gallery.forEach((x,i)=>{if(!x||typeof x!=="object")SD.gallery[i]={path:"",caption:""}});
 return '<div class="card">'+SD.gallery.map((x,i)=>'<div class="site-photo-editor-row">'+(x.path?'<img class="site-photo-preview" src="'+esc(sitePhotoUrl(x.path))+'" alt="'+esc(x.caption||"College photo")+'">':'<div class="site-photo-placeholder">No photo</div>')+'<div class="site-photo-editor-fields"><label>Photo caption (optional)</label><input value="'+esc(x.caption||"")+'" oninput="SD.gallery['+i+'].caption=this.value" placeholder="e.g. College campus"><label>College photo</label><input type="file" accept="image/jpeg,image/png,image/webp" onchange="siteUploadPhoto(\'gallery\','+i+',this)"><div class="mu">JPEG, PNG or WebP. Photo is automatically resized.</div><button class="btn g" type="button" onclick="siteRemoveGallery('+i+')">Remove photo</button></div></div>').join("")+'<button class="btn g" type="button" onclick="SD.gallery.push({path:\'\',caption:\'\'});render()">Add college photo</button></div>'
}
async function siteOptimizeImage(file,maxSide){
 if(!file||!/^image\/(jpeg|png|webp)$/i.test(file.type))throw new Error("Choose a JPEG, PNG or WebP image.");
 if(file.size>15*1024*1024)throw new Error("The selected image is larger than 15 MB. Choose a smaller image.");
 const url=URL.createObjectURL(file),img=new Image();
 try{
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error("This image could not be opened by the browser."));img.src=url});
  const scale=Math.min(1,maxSide/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale)),canvas=document.createElement("canvas");
  canvas.width=w;canvas.height=h;const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Image compression is unavailable in this browser.");
  ctx.drawImage(img,0,0,w,h);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",.84));
  if(!blob||!blob.size)throw new Error("The image could not be compressed.");
  if(blob.size>5*1024*1024)throw new Error("The compressed image is still over 5 MB. Choose another image.");
  return {blob,ext:blob.type==="image/webp"?"webp":blob.type==="image/png"?"png":"jpg"}
 }finally{URL.revokeObjectURL(url)}
}
function siteQueueDelete(path){if(path&&!SITE_MEDIA_PENDING_DELETE.includes(path))SITE_MEDIA_PENDING_DELETE.push(path)}
async function siteUploadPhoto(kind,index,input){
 if(!isAdmin||!SD||!input)return;
 const file=input.files&&input.files[0];input.value="";if(!file)return;input.disabled=true;sitePhotoMessage="Optimizing and uploading photo…";
 const target=kind==="faculty"?SD.faculty[index]:SD.gallery[index],old=kind==="faculty"?(target&&target[2]):(target&&target.path);
 try{
  if(!target)throw new Error("This photo row is no longer available. Refresh the editor and try again.");
  const packed=await siteOptimizeImage(file,kind==="faculty"?900:1600),uid=crypto.randomUUID?crypto.randomUUID():(Date.now()+"-"+Math.random().toString(36).slice(2)),path=(kind==="faculty"?"faculty/":"college/")+uid+"."+packed.ext;
  await TSPDC.media.upload(packed.blob,path);
  const exists=kind==="faculty"?SD.faculty.includes(target):SD.gallery.includes(target);
  if(!exists){try{await TSPDC.media.remove(path)}catch(e){}throw new Error("The editor row changed during upload. Select the photo again.");}
  if(kind==="faculty")target[2]=path;else target.path=path;
  if(old&&old!==path)siteQueueDelete(old);
  sitePhotoMessage="Photo uploaded. Press Save website content to publish it."
 }catch(e){sitePhotoMessage=e.message||"Photo upload failed."}
 if(tab==="admin"&&asub==="si")render()
}
function siteRemoveFacultyPhoto(i){if(!isAdmin||!SD||!SD.faculty[i])return;siteQueueDelete(SD.faculty[i][2]);SD.faculty[i][2]="";sitePhotoMessage="Photo removal queued. Press Save website content to confirm.";render()}
function siteRemoveFaculty(i){if(!isAdmin||!SD||!SD.faculty[i])return;siteQueueDelete(SD.faculty[i][2]);SD.faculty.splice(i,1);sitePhotoMessage="Faculty removal queued. Press Save website content to confirm.";render()}
function siteRemoveGallery(i){if(!isAdmin||!SD||!SD.gallery[i])return;siteQueueDelete(SD.gallery[i].path);SD.gallery.splice(i,1);sitePhotoMessage="Photo removal queued. Press Save website content to confirm.";render()}

function subSite(){DBH.doc("site/main").onSnapshot(s=>{if(s.exists){try{SITE={...defSite(),...JSON.parse(s.data().json)}}catch(e){}}if(tab!="me"&&tab!="admin")renderSoon();window.gateOk&&gateOk("site")},()=>{window.gateOk&&gateOk("site")})}
function subUpdates(){subUpdatesBase();subSite();subSeats()}
const ph=(v,m)=>v&&String(v).trim()?esc(v):`<span class="mu">${m}</span>`;
const badges=()=>``;
function about(){return `<h2>About PRKH Member Portal</h2>${badges()}<div class="card" style="white-space:pre-line">${ph(SITE.about,"Details coming soon.")}</div>${collegeGallery()}<h3>Facilities</h3><div class="row">${SITE.facilities.map(f=>`<div class="card"><b>${esc(f[0])}</b><div class="mu">${esc(f[1]||"")}</div></div>`).join("")}</div>`}
function courses(){return `<h2>Courses</h2><div class="mu">Programmes offered by the college.</div>${SITE.courses.map(c=>`<div class="card"><b>${esc(c[0])}</b>${c[1]?` <span class="tag">${esc(c[1])}</span>`:""}<div class="mu" style="white-space:pre-line">${esc(c[2]||"Syllabus and fee details will be published by the college.")}</div></div>`).join("")}<button class="btn g" onclick="go('tt')">View timetables</button>`}
function faculty(){return `<h2>Faculty and staff</h2><div class="site-faculty-grid">${SITE.faculty.map(f=>`<div class="card site-faculty-card">${f[2]?`<div class="site-noise-reveal site-noise-avatar" data-noise-reveal><img class="site-noise-image site-faculty-avatar" loading="lazy" src="${esc(sitePhotoUrl(f[2]))}" alt="${esc(f[0]||"Faculty photo")}"></div>`:`<div class="site-faculty-avatar" aria-hidden="true">👤</div>`}<div class="site-faculty-copy"><b>${esc(f[0])}</b><div class="mu">${esc(f[1]||"")}</div></div></div>`).join("")}</div>`}
function contact(){const c=SITE.contact||{},tel=String(c.phone||"").replace(/[^\d+]/g,"");
 return `<h2>Contact</h2><div class="card"><label>Address</label>${ph(c.address,"To be added by the college.")}<label>Phone</label>${tel?`<a href="tel:${esc(tel)}">${esc(c.phone)}</a>`:ph("","To be added.")}<label>Email</label>${c.email?`<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`:ph("","To be added.")}<label>Office hours</label>${ph(c.hours,"To be added.")}</div>`}
function footer(){const links=[["instagram","Instagram","#E4405F"],["facebook","Facebook","#1877F2"],["youtube","YouTube","#FF0000"],["linkedin","LinkedIn","#0A66C2"],["whatsapp","WhatsApp","#25D366"],["x","X","#111111"]];const urls=(SITE&&SITE.socials)||{};const renderLinks=(duplicate=false)=>links.map(([k,n,c])=>{const url=String(urls[k]||"").trim();const icon="https://cdn.simpleicons.org/"+k+"/"+c.replace("#","");const tab=duplicate?' tabindex="-1"':"";return url&&/^https:\/\//i.test(url)?'<a class="social-link" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer"'+tab+'><img loading="lazy" src="'+icon+'" alt=""><span>'+n+'</span></a>':'<span class="social-link disabled" aria-label="'+n+' profile not configured"><img loading="lazy" src="'+icon+'" alt=""><span>'+n+'</span></span>'}).join("");return '<div class="foot"><b>PRKH Member Portal</b><div class="mu">Connect with us</div><div class="social-marquee" aria-label="Social media links"><div class="social-links">'+renderLinks()+'</div><div class="social-links" aria-hidden="true">'+renderLinks(true)+'</div></div><div class="mu">Gallery · Achievements · Placements · Alumni</div></div>'}
var RND_H="",RND_SOFT=0;function render(){var soft=RND_SOFT;RND_SOFT=0;nav();const h=({home,tt,sports,me,admin,att,libd,jrf:window.jrf,spt,trnd:window.trainingDesk,myr,post,sa,updates,about,courses,admissions,faculty,contact,calendar,achievements,placements,alumni})[tab]()+footer();if(soft&&h===RND_H)return;RND_H=h;siteNoiseReset();$("#app").innerHTML=h;siteInitNoiseReveal()}
function home(){const L=inside()?UPD.slice(0,3):[];
 return `<div class="hero"> <h2>Welcome to PRKH Members</h2><p>Courses, admissions, timetables, attendance and notices in one place.</p><div style="margin-top:16px;display:flex;gap:14px;flex-wrap:wrap;align-items:center"><button class="btn" onclick="go('courses')">Explore courses</button><button class="btn g" onclick="go('me')">Student login</button></div></div>${badges()}${seatHtml()}${collegeGallery()}
 <div class="home-links">${[["🎓","Courses","Programmes offered","courses"],["📝","Admissions","How to apply","admissions"],["📅","My timetable","After student login","tt"],["✅","My attendance","Student login","me"],["👩‍🏫","Faculty","Principal and teachers","faculty"],["📞","Contact","Reach the college","contact"],["🏆","Achievements","College and student milestones","achievements"],["💼","Placements","Career and placement updates","placements"],["🎓","Alumni","Our alumni community","alumni"]].map(t=>`<div class="card tile home-link" tabindex="0" role="button" onclick="go('${t[3]}')" onkeydown="if(event.key=='Enter')go('${t[3]}')"><div class="ico">${t[0]}</div><div class="home-link-copy"><b class="home-link-title">${t[1]}</b><div class="mu home-link-desc">${t[2]}</div></div></div>`).join("")}</div>
 <h3>Latest notices</h3>${L.length?L.map(u=>`<div class="card upd" style="border-left-color:${(TYPES[u.type]||TYPES.notice)[1]};margin-bottom:8px"><b>${esc(u.title)}</b><div class="mu">${esc(u.course)}</div></div>`).join("")+`<button class="btn g" onclick="go('updates')">See all notices</button>`:`<div class="card mu">No notices yet.</div>`}`}
function adminSi(){SD=SD||JSON.parse(JSON.stringify(SITE));SD.contact=SD.contact||{};SD.faculty=Array.isArray(SD.faculty)?SD.faculty:[];SD.gallery=Array.isArray(SD.gallery)?SD.gallery:[];
 const inp=(v,h)=>`<input value="${esc(v)}" oninput="${h}=this.value">`;
 const tbl=(k,heads)=>`<div class="card scroll"><table><tr>${heads.map(h=>`<th>${h}</th>`).join("")}<th></th></tr>${SD[k].map((r,i)=>`<tr>${r.map((x,j)=>`<td>${inp(x,"SD."+k+"["+i+"]["+j+"]")}</td>`).join("")}<td><button class="btn g" style="margin:0" onclick="SD.${k}.splice(${i},1);render()">Remove</button></td></tr>`).join("")}</table><button class="btn g" onclick="SD.${k}.push(Array(${heads.length}).fill(''));render()">Add row</button></div>`;
 return `<h2>Website content</h2><div class="hint">These pages are public: About, Courses, Admissions, Faculty, Contact. Edit, then press Save.</div>
 <h3>About the college</h3><div class="card"><textarea rows="5" oninput="SD.about=this.value">${esc(SD.about)}</textarea></div>
 <h3>Admissions (dates, eligibility, documents)</h3><div class="card"><textarea rows="6" oninput="SD.admissions=this.value">${esc(SD.admissions)}</textarea></div>
 <h3>Courses</h3>${tbl("courses",["Programme","Duration","Details"])}<h3>Faculty and staff</h3>${siteFacultyEditor()}<h3>College photos</h3><div class="mu">Add campus, building, classroom and event photos. They appear on the Home and About pages.</div>${siteGalleryEditor()}<div class="mu" id="site-photo-status">${esc(sitePhotoMessage)}</div><h3>Facilities</h3>${tbl("facilities",["Facility","Description"])}<h3>Academic calendar (dates as YYYY-MM-DD)</h3>${tbl("calendar",["Date","Event","Type"])}<h3>Forms and downloads (links)</h3>${tbl("downloads",["Title","Link starting with https://"])}
 <h3>Achievements</h3><div class="card"><label>Achievements and awards</label><textarea rows="4" oninput="SD.achievements=this.value" placeholder="Add college awards, student achievements and milestones">${esc(SD.achievements||"")}</textarea></div>
 <h3>Placements</h3><div class="card"><label>Placement information</label><textarea rows="4" oninput="SD.placements=this.value" placeholder="Add placement statistics, recruiters and student success stories">${esc(SD.placements||"")}</textarea></div>
 <h3>Alumni</h3><div class="card"><label>Alumni information</label><textarea rows="4" oninput="SD.alumni=this.value" placeholder="Add alumni stories and alumni network details">${esc(SD.alumni||"")}</textarea></div>
 <h3>Social media profile links</h3><div class="card"><div class="mu">Paste official college profile URLs. Only configured links will be clickable on the public website.</div>${[['instagram','Instagram'],['facebook','Facebook'],['youtube','YouTube'],['linkedin','LinkedIn'],['whatsapp','WhatsApp'],['x','X']].map(([k,n])=>`<label>${n} URL</label><input type="url" value="${esc((SD.socials||{})[k]||'')}" placeholder="https://" oninput="SD.socials=SD.socials||{};SD.socials.${k}=this.value">`).join('')}</div>
 <h3>Contact</h3><div class="card"><label>Address</label><textarea rows="3" oninput="SD.contact.address=this.value">${esc(SD.contact.address||"")}</textarea><label>Phone</label>${inp(SD.contact.phone||"","SD.contact.phone")}<label>Email</label>${inp(SD.contact.email||"","SD.contact.email")}<label>Office hours</label>${inp(SD.contact.hours||"","SD.contact.hours")}</div>
 ${amsgH()}<button class="btn" onclick="siSave()">Save website content</button>`}
async function siSave(){if(!isAdmin)return;if(!DBH){amsg="Not connected.";amsgOk=false;return render()}
 if(String(SD.about).length>3000||String(SD.admissions).length>6000){amsg="Text is too long.";amsgOk=false;return render()}
 try{await DBH.doc("site/main").set({json:JSON.stringify(SD)});SITE={...defSite(),...JSON.parse(JSON.stringify(SD))};let cleanupFailed=0;const retired=[...new Set(SITE_MEDIA_PENDING_DELETE)];SITE_MEDIA_PENDING_DELETE=[];for(const path of retired){try{await TSPDC.media.remove(path)}catch(e){cleanupFailed++}}audit("website content saved","");amsg=cleanupFailed?"Saved, but "+cleanupFailed+" old photo file(s) could not be removed.":"Saved. The public pages are updated.";amsgOk=true}catch(e){amsg="Could not save.";amsgOk=false}render()}
/* ===== calendar, downloads, results ===== */
const fdate=x=>{const d=new Date(x+"T00:00:00");return isNaN(d)?x:d.toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"})};
function calendar(){const L=SITE.calendar.filter(r=>r[0]).sort((a,b)=>a[0]>b[0]?1:-1),t=today();
 return `<h2>Academic calendar</h2><div class="mu">Lectures, exams, holidays and events.</div>${L.length?`<div class="card scroll"><table><tr><th>Date</th><th>Event</th><th>Type</th></tr>${L.map(r=>`<tr style="${r[0]<t?"opacity:.55":""}"><td>${esc(fdate(r[0]))}</td><td>${esc(r[1])}</td><td><span class="tag">${esc(r[2]||"Event")}</span></td></tr>`).join("")}</table></div>`:`<div class="card mu">The academic calendar and exam dates will be published here.</div>`}`}
function admissions(){const D=SITE.downloads.filter(r=>r[0]);
 return `<h2>Admissions</h2><div class="card" style="white-space:pre-line">${ph(SITE.admissions,"Admission dates, eligibility and documents will be published by the college office.")}</div>
 ${D.length?`<h3>Forms and downloads</h3>${D.map(r=>`<div class="card">${/^https?:\/\//i.test(r[1]||"")?`<a href="${esc(r[1])}" target="_blank" rel="noopener noreferrer">${esc(r[0])}</a>`:esc(r[0])}</div>`).join("")}`:""}
 <button class="btn" onclick="go('contact')">Contact the college</button>`}
function adminRs(){return `<h2>Results and marks</h2><div class="card"><label>Student ID</label><input id="mr"><label>Exam (include the semester, for example Semester I Internal)</label><input id="me2"><label>Subject</label><input id="ms"><div class="row"><div><label>Marks obtained</label><input id="mm" type="number" step="0.5"></div><div><label>Out of</label><input id="mx" type="number" value="100"></div></div><button class="btn" onclick="rsSave()">Save marks</button></div>${amsgH()}`}
async function rsSave(){if(!isAdmin)return;const r=$v("mr").trim().toUpperCase(),ex=$v("me2").trim(),sj=$v("ms").trim(),m=Number($v("mm")),x=Number($v("mx"));
 try{if(!r||!ex||!sj||$v("mm").trim()===""||$v("mx").trim()===""||!Number.isFinite(m)||!Number.isFinite(x)||x<=0||m<0||m>x)throw new Error("Check the student ID, exam, subject and marks. Marks cannot exceed the maximum.");
  const sd=await DBH.doc("students/"+r).get();if(!sd.exists)throw new Error("No student with that ID.");
  const key=slug(ex+"_"+sj),ref=DBH.doc("results/"+r),old=await ref.get(),items=(old.exists&&old.data().items)||{};items[key]={exam:ex,sub:sj,marks:m,max:x};await ref.set({items});
  await putVault(r,"m_"+key,sd.data().pub,{t:"m",exam:ex,sub:sj,marks:m,max:x});audit("marks saved",r+" · "+ex+" · "+sj);amsg="Saved.";amsgOk=true}catch(err){amsg=err.message||"Could not save.";amsgOk=false}render()}
async function rebuildVault(r,n,c,pub){await rebuildVaultBase(r,n,c,pub);await rebuildExtra(r,pub);await rebuildSports(r,pub);await rebuildCls(r,pub);const rd=await DBH.doc("results/"+r).get();if(rd.exists){const it=rd.data().items||{};for(const k of Object.keys(it))await putVault(r,"m_"+k,pub,{t:"m",...it[k]})}await rebuildTrainingVault(r,pub)}
/* ===== attendance graphs: line graph and pie chart ===== */
let G={view:"line",type:"lec",per:"week",subject:"All",pie:"att"};
const PAL=["#1c4e9f","#2f6fd6","#12a4c9","#7c5cff","#d62839","#e8590c","#d98200","#12915a","#8a4fff","#5a6788"];
function seg(opts,cur,key){return `<div class="seg" role="group">${opts.map(([v,l])=>`<button class="${cur==v?"on":""}" aria-pressed="${cur==v}" onclick="G.${key}='${v}';render()">${l}</button>`).join("")}</div>`}
function groupBy(a,per){const g={};a.forEach(x=>{let d,l;if(per=="month"){d=new Date(x.d.getFullYear(),x.d.getMonth(),1);l=d.toLocaleDateString("en-IN",{month:"short",year:"2-digit"})}else{d=new Date(x.d);d.setDate(d.getDate()-((d.getDay()+6)%7));d.setHours(0,0,0,0);l=fd(d)}const k=+d;(g[k]=g[k]||{l,c:0,a:0});g[k].c++;if(x.att)g[k].a++});
 return Object.keys(g).map(Number).sort((p,q)=>p-q).map(k=>({...g[k],p:pct(g[k].a,g[k].c)}))}
function lineSvg(P,per){const W=640,H=320,L=54,R=18,T=20,B=62,iw=W-L-R,ih=H-T-B,n=P.length,X=i=>L+(n==1?iw/2:iw*i/(n-1)),Y=v=>T+ih*(1-v/100);
 const grid=[0,25,50,75,100].map(v=>`<line x1="${L}" x2="${W-R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--bd)"/><text x="${L-8}" y="${Y(v)+4}" text-anchor="end" font-size="12" fill="var(--mu)">${v}</text>`).join("");
 const line=n>1?`<polyline fill="none" stroke="var(--pr2)" stroke-width="3" stroke-linejoin="round" points="${P.map((q,i)=>X(i)+","+Y(q.p)).join(" ")}"/>`:"";
 const dots=P.map((q,i)=>`<g><circle cx="${X(i)}" cy="${Y(q.p)}" r="6" fill="var(--sf)" stroke="${col(q.p)}" stroke-width="3"><title>${esc(q.l)}: ${q.p}% (${q.a} of ${q.c} attended)</title></circle><text x="${X(i)}" y="${Y(q.p)-12}" text-anchor="middle" font-size="12" font-weight="700" fill="${col(q.p)}">${q.p}%</text></g>`).join("");
 const xl=P.map((q,i)=>`<text x="${X(i)}" y="${H-B+18}" text-anchor="${n>6?"end":"middle"}" font-size="12" fill="var(--mu)"${n>6?` transform="rotate(-35 ${X(i)} ${H-B+18})"`:""}>${esc(q.l)}</text>`).join("");
 return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Attendance percentage by ${per}">${grid}<line x1="${L}" x2="${W-R}" y1="${Y(75)}" y2="${Y(75)}" stroke="var(--rd)" stroke-width="1.5" stroke-dasharray="6 5"/><text x="${W-R}" y="${Y(75)-6}" text-anchor="end" font-size="11" fill="var(--rd)">75% minimum</text>${line}${dots}${xl}<line x1="${L}" x2="${L}" y1="${T}" y2="${T+ih}" stroke="var(--mu)"/><line x1="${L}" x2="${W-R}" y1="${T+ih}" y2="${T+ih}" stroke="var(--mu)"/><text x="${L+iw/2}" y="${H-6}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--tx)">${per=="month"?"Month":"Week starting"}</text><text transform="rotate(-90)" x="${-(T+ih/2)}" y="14" text-anchor="middle" font-size="12" font-weight="700" fill="var(--tx)">Attendance (%)</text></svg>`}
function pieSvg(I){const tot=I.reduce((a,x)=>a+x.v,0),cx=110,cy=110,r=100;let a0=-Math.PI/2;
 const sl=I.map(x=>{const f=x.v/tot,a1=a0+f*2*Math.PI,c=PAL[x.ci%PAL.length];let d;
  if(f>=.9999)d=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"><title>${esc(x.name)}: ${esc(x.v)} (100%)</title></circle>`;
  else{const p=a=>[cx+r*Math.cos(a),cy+r*Math.sin(a)],[x1,y1]=p(a0),[x2,y2]=p(a1);d=`<path d="M${cx} ${cy}L${x1} ${y1}A${r} ${r} 0 ${f>.5?1:0} 1 ${x2} ${y2}Z" fill="${c}" stroke="var(--sf)" stroke-width="2"><title>${esc(x.name)}: ${esc(x.v)} (${Math.round(f*100)}%)</title></path>`}
  const m=a0+(a1-a0)/2,lab=f>=.07?`<text x="${cx+r*.62*Math.cos(m)}" y="${cy+r*.62*Math.sin(m)+4}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">${Math.round(f*100)}%</text>`:"";a0=a1;return d+lab}).join("");
 return `<svg viewBox="0 0 220 220" width="240" height="240" role="img" aria-label="Pie chart of classes by subject">${sl}</svg>`}
function grTabBase(){const src=G.type=="prac"?data.prac:data.lec,subs=data.subs;if(G.subject!="All"&&!subs.includes(G.subject))G.subject="All";
 const head=`<h3>Attendance graphs</h3><div class="card"><div class="gctl"><span class="mu">Graph</span>${seg([["line","Line graph"],["pie","Pie chart"]],G.view,"view")}</div><div class="gctl"><span class="mu">Show</span>${seg([["lec","Lectures"],["prac","Practicals"]],G.type,"type")}</div>`;
 if(!src.length)return head+`<div class="mu">${G.type=="prac"?"No practicals held yet.":"No lectures held yet."}</div></div>`;
 if(G.view=="line"){const a=G.subject=="All"?src:src.filter(x=>x.sub==G.subject),P=groupBy(a,G.per),lo=P.length?P.reduce((m,q)=>q.p<m.p?q:m,P[0]):null,last=P[P.length-1];
  return head+`<div class="gctl"><span class="mu">Period</span>${seg([["week","Weekly"],["month","Monthly"]],G.per,"per")}</div><div class="gctl"><span class="mu">Subject</span><select onchange="G.subject=this.value;render()"><option>All</option>${subs.map(s=>`<option ${s==G.subject?"selected":""}>${esc(s)}</option>`).join("")}</select></div></div>
  <div class="card">${P.length?lineSvg(P,G.per)+`<div class="mu">Latest ${G.per}: <b style="color:${col(last.p)}">${last.p}%</b> · Lowest: <b style="color:${col(lo.p)}">${lo.p}%</b> (${esc(lo.l)}). Points below the red line are under 75%.</div>`:`<div class="mu">No classes for this subject yet.</div>`}</div>`}
 const items=subs.map((s,i)=>{const x=sum(src.filter(y=>y.sub==s));return{name:s,v:G.pie=="miss"?x.c-x.a:x.a,ci:i}}).filter(x=>x.v>0),tot=items.reduce((a,x)=>a+x.v,0),what=G.pie=="miss"?"missed":"attended";
 return head+`<div class="gctl"><span class="mu">Slices</span>${seg([["att","Classes attended"],["miss","Classes missed"]],G.pie,"pie")}</div></div>
 <div class="card">${tot?`<div style="text-align:center">${pieSvg(items)}</div><div class="legend">${items.map(x=>`<div><i style="background:${PAL[x.ci%PAL.length]}"></i>${esc(x.name)}<b>${x.v} (${pct(x.v,tot)}%)</b></div>`).join("")}</div><div class="mu">Each slice is one subject's share of all classes you ${what}: ${tot} in total.</div>`:`<div class="mu">${G.pie=="miss"?"You have not missed any classes yet.":"No attendance recorded yet."}</div>`}</div>`}
/* ===== fees (manual ledger), hall tickets, student list, printing ===== */
const rupee=n=>"₹"+Number(n).toLocaleString("en-IN",{maximumFractionDigits:2});
function printHtml(h){const el=$("#printarea");if(!el)return;el.innerHTML=h;try{window.print()}catch(e){alert("Printing is not available here. Open the site in your browser and try again.")}}
async function saveCsv(name,rows){const dl=await TSPDC.use("downloads");if(!dl)throw new Error("Downloads are not supported in this browser.");
 await dl.save({filename:`tspdc-${name}-${today()}.csv`,data:new Blob(["\ufeff"+toCsv(rows)],{type:"text/csv"})});}
async function rebuildExtra(r,pub){
 const f=await DBH.doc("fees/"+r).get();if(f.exists){const it=f.data().items||{};for(const k of Object.keys(it))await putVault(r,"f_"+k,pub,{t:"f",...it[k]})}
 const x=await DBH.doc("exams/"+r).get();if(x.exists){const it=x.data().items||{};for(const k of Object.keys(it))await putVault(r,"h_"+k,pub,{t:"h",...it[k]})}}
/* admin: fees */
function adminFe(){return `<h2>Fees (manual records)</h2><div class="hint">Record dues and payments that the college office has already received. The portal does not take online payments. To reverse a wrong payment, add a fee due of the same amount.</div>
 <div class="card"><label>Student ID</label><input id="fe_r"><div class="row"><div><label>Entry</label><select id="fe_k" onchange="feKindChanged()"><option value="charge">Fee due</option><option value="payment">Payment received</option><option value="waiver">Waiver or concession</option></select></div><div><label>Term</label><input id="fe_t" placeholder="Sem I 2026-27"></div><div><label>Head</label><select id="fe_h"><option>Tuition</option><option>Examination</option><option>Other</option></select></div><div><label>Amount (₹)</label><input id="fe_a" type="number" step="0.01"></div><div><label>Date</label><input id="fe_d" type="date" value="${today()}"></div><div id="fe_mode_wrap" class="tspdc-hidden"><label>Payment mode</label><select id="fe_m"><option>Cash</option><option>UPI</option><option>Bank transfer</option><option>Cheque</option></select></div></div>
 <div id="fe_ref_wrap" class="tspdc-hidden"><label>Receipt or reference number</label><input id="fe_x"></div><div id="fe_note_wrap" class="tspdc-hidden"><label>Waiver note</label><input id="fe_n"></div><button class="btn" onclick="feSave()">Save entry</button></div>${amsgH()}`}
function feKindChanged(){const k=$v("fe_k");document.getElementById("fe_mode_wrap").classList.toggle("tspdc-hidden",k!=="payment");document.getElementById("fe_ref_wrap").classList.toggle("tspdc-hidden",k!=="payment");document.getElementById("fe_note_wrap").classList.toggle("tspdc-hidden",k!=="waiver")}
async function feSave(){if(!isAdmin)return;const r=$v("fe_r").trim().toUpperCase(),k=$v("fe_k"),term=$v("fe_t").trim().slice(0,60),head=$v("fe_h"),raw=$v("fe_a").trim(),amt=Number(raw),date=$v("fe_d"),mode=$v("fe_m"),ref=$v("fe_x").trim().slice(0,60),note=$v("fe_n").trim().slice(0,200);
 try{if(!r||!term||raw===""||!Number.isFinite(amt)||amt<=0||amt>10000000)throw new Error("Enter the student ID, the term and a valid amount.");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||isNaN(new Date(date+"T00:00:00")))throw new Error("Enter a valid date.");
  if(k=="payment"&&!ref)throw new Error("A payment needs a receipt or reference number.");if(k=="waiver"&&!note)throw new Error("A waiver needs a note explaining it.");
  const sd=await DBH.doc("students/"+r).get();if(!sd.exists)throw new Error("No student with that ID.");
  const dref=DBH.doc("fees/"+r),old=await dref.get(),items=(old.exists&&old.data().items)||{};
  if(k=="payment"&&Object.values(items).some(x=>x.kind=="payment"&&x.ref==ref))throw new Error("This receipt number is already recorded for this student.");
  const id="f"+Date.now(),e={id,kind:k,term,head,amount:Math.round(amt*100)/100,date,mode:k=="payment"?mode:"",ref:k=="payment"?ref:"",note};
  items[id]=e;await dref.set({items});await putVault(r,"f_"+id,sd.data().pub,{t:"f",...e});audit("fee entry",r+" · "+k+" · "+rupee(e.amount));amsg="Saved.";amsgOk=true}catch(err){amsg=err.message||"Could not save.";amsgOk=false}render();feKindChanged()}
async function exportFees(){try{if(!DBH)throw new Error("Records are not reachable right now.");const st={};(await docsOf("students")).forEach(u=>{st[u.roll]=u});
 const rows=[["Student ID","Name","Course","Term","Head","Entry","Amount","Date","Mode","Receipt or reference","Note"]];
 (await DBH.collection("fees").get()).docs.forEach(d=>{const it=d.data().items||{},u=st[d.id]||{};Object.values(it).forEach(e=>rows.push([d.id,u.name||"",u.course||"",e.term,e.head,e.kind,e.amount,e.date,e.mode,e.ref,e.note]))});
 await saveCsv("fee-ledger",rows);amsg="Report ready: "+(rows.length-1)+" rows.";amsgOk=true}catch(e){amsg=e.code=="declined"?"Download cancelled.":(e.message||"Could not create the report.");amsgOk=false}render()}
/* admin: hall tickets */
function adminEx(){return `<h2>Hall tickets</h2><div class="hint">Enter seat details exactly as in the college examination notice. Each student can see and print only their own hall ticket.</div>
 <div class="card"><label>Student ID</label><input id="ex_r"><label>Exam name</label><input id="ex_e" placeholder="Semester I, November 2026"><div class="row"><div><label>Seat number</label><input id="ex_s"></div><div><label>Centre or room</label><input id="ex_c"></div></div><label>Date and time</label><input id="ex_w"><label>Instructions (optional)</label><textarea id="ex_n" rows="4"></textarea><button class="btn" onclick="exSave()">Save hall ticket</button></div>${amsgH()}`}
async function exSave(){if(!isAdmin)return;const r=$v("ex_r").trim().toUpperCase(),e=$v("ex_e").trim().slice(0,100),s=$v("ex_s").trim().slice(0,30),c=$v("ex_c").trim().slice(0,100),w=$v("ex_w").trim().slice(0,120),n=$v("ex_n").trim().slice(0,1000);
 try{if(!r||!e||!s)throw new Error("Enter the student ID, exam name and seat number.");const sd=await DBH.doc("students/"+r).get();if(!sd.exists)throw new Error("No student with that ID.");
  const key=slug(e),ref=DBH.doc("exams/"+r),old=await ref.get(),items=(old.exists&&old.data().items)||{};items[key]={exam:e,seat:s,centre:c,when:w,notes:n};await ref.set({items});
  await putVault(r,"h_"+key,sd.data().pub,{t:"h",exam:e,seat:s,centre:c,when:w,notes:n});audit("hall ticket saved",r+" · "+e);amsg="Saved.";amsgOk=true}catch(err){amsg=err.message||"Could not save.";amsgOk=false}render()}
/* admin: searchable, paged student list */
let STL=null,STQ="",STP=0;
async function stLoad(){try{STL=(await DBH.collection("students").get()).docs.map(d=>d.data()).sort((a,b)=>String(a.roll||"").localeCompare(String(b.roll||""),undefined,{numeric:true}));STP=0}catch(e){amsg="Could not load the student list.";amsgOk=false}render()}
function stListUi(){if(!STL)return `<h3>Student list</h3><button class="btn g" onclick="stLoad()">Load student list</button>`;
 const q=STQ.trim().toLowerCase(),F=STL.filter(s=>!q||(s.roll+" "+s.name+" "+(s.phone||"")+" "+s.course).toLowerCase().includes(q)),pages=Math.max(1,Math.ceil(F.length/20));if(STP>=pages)STP=pages-1;
 return `<h3>Student list (${STL.length})</h3><div class="card"><input placeholder="Search by ID, name or course, then press Enter" value="${esc(STQ)}" onchange="STQ=this.value;STP=0;render()"><div class="scroll"><table><tr><th>ID</th><th>Name</th><th>Phone</th><th>Course</th></tr>${F.slice(STP*20,STP*20+20).map(s=>`<tr><td>${esc(s.roll)}</td><td>${esc(s.name)}</td><td>${esc(s.phone||"—")}</td><td>${esc(s.course)}</td></tr>`).join("")||"<tr><td colspan=4>No match.</td></tr>"}</table></div>
 <div class="gctl"><button class="btn g" style="margin:0" onclick="STP=Math.max(0,STP-1);render()">Previous</button><span class="mu">Page ${STP+1} of ${pages}</span><button class="btn g" style="margin:0" onclick="STP=Math.min(${pages-1},STP+1);render()">Next</button><button class="btn g" style="margin:0" onclick="stLoad()">Reload</button></div></div>`}
/* admin: all students at a glance (ID, name, course, masked password) with totals */
var SLQ="",STAUTO=0;
function adminSl(){if(!isAdmin)return gate();
 if(!STL&&!STAUTO){STAUTO=1;stLoad()}
 if(!STL)return `<h2>All students</h2>${amsg?`${amsgH()}<button class="btn g" onclick="STAUTO=1;stLoad()">Try again</button>`:`<div class="skel-card" role="status" aria-label="Loading students"><div class="skel-line wide"></div><div class="skel-row"><div class="skel-block"></div><div class="skel-block"></div><div class="skel-block"></div></div><div class="skel-line mid"></div><div class="skel-line short"></div></div>`}`;
 const q=SLQ.trim().toLowerCase(),L=STL.filter(s=>!q||((s.roll||"")+" "+(s.name||"")+" "+(s.course||"")).toLowerCase().includes(q)),C={};
 STL.forEach(s=>{const k=s.course||"No course";C[k]=(C[k]||0)+1});
 const th='<th style="position:sticky;top:0">';
 return `<h2>All students</h2><div class="card"><div class="mu">Total students</div><div class="big">${STL.length}</div><div class="gctl" style="margin-bottom:0">${Object.keys(C).sort().map(k=>`<span class="tag">${esc(k)}: ${C[k]}</span>`).join("")}</div></div>
 <div class="card"><input aria-label="Search students" placeholder="Search, then press Enter" value="${esc(SLQ)}" onchange="SLQ=this.value;render()">
 <div class="gctl"><span class="mu">${q?`Showing ${L.length} of ${STL.length}`:`Showing all ${STL.length}`}</span><button class="btn g" style="margin:0" onclick="stLoad()">Reload</button></div>
 <div class="scroll" style="max-height:65vh;overflow:auto"><table style="min-width:0"><tr>${th}No.</th>${th}Roll no.</th>${th}Name</th>${th}Course</th>${th}Password</th></tr>${L.map((s,i)=>`<tr><td>${i+1}</td><td>${esc(s.roll)}</td><td>${esc(s.name)}</td><td>${esc(s.course)}</td><td title="Hidden for security">••••••••</td></tr>`).join("")||"<tr><td colspan=5>No match.</td></tr>"}</table></div>
 <div class="mu" style="margin-top:8px">Passwords are never stored, so they cannot be shown. To give a student a new one, use Students, then Reset a password.</div></div>`}
/* student: fees and hall ticket */
function feeTab(){const L=[...(data.fees||[])].sort((a,b)=>a.date>b.date?1:-1);if(!L.length)return `<h3>Fees</h3><div class="card mu">No fee records have been entered for you yet. Please contact the college office.</div>`;
 const due=L.filter(x=>x.kind=="charge").reduce((a,x)=>a+x.amount,0),paid=L.filter(x=>x.kind!="charge").reduce((a,x)=>a+x.amount,0),bal=Math.round((due-paid)*100)/100,st=bal<=0?["Paid","var(--ok)"]:paid>0?["Partly paid","var(--wn)"]:["Unpaid","var(--rd)"];
 return `<h3>Fees</h3><div class="card"><div class="row"><div><div class="mu">Total due</div><div class="big">${rupee(due)}</div></div><div><div class="mu">Paid or waived</div><div class="big ok">${rupee(paid)}</div></div><div><div class="mu">Balance</div><div class="big" style="color:${st[1]}">${rupee(Math.max(bal,0))}</div></div></div><span class="chip" style="color:${st[1]}">${st[0]}</span><div class="mu" style="margin-top:8px">Entered by the college office. The portal does not take online payments.</div></div>
 <div class="card scroll"><table><tr><th>Date</th><th>Term</th><th>Head</th><th>Entry</th><th>Amount</th><th>Transaction ID</th><th></th></tr>${L.map(x=>`<tr><td>${esc(fdate(x.date))}</td><td>${esc(x.term)}</td><td>${esc(x.head)}</td><td>${x.kind=="charge"?"Due":x.kind=="waiver"?"Waiver":"Paid"}</td><td><b>${rupee(x.amount)}</b></td><td>${esc(x.ref||"")}</td><td>${x.kind=="payment"?`<button class="btn g" style="margin:0;padding:4px 10px" onclick="printReceipt(${jq(x.id)})">Print</button>`:""}</td></tr>`).join("")}</table></div>`}
function printReceipt(id){const x=(data.fees||[]).find(y=>y.id==id);if(!x)return;
 printHtml(`<div style="max-width:640px;margin:auto"><h2 style="margin:0">PRKH Member Portal</h2><div>Fee receipt copy</div><hr><table><tr><td>Receipt or reference no.</td><td><b>${esc(x.ref)}</b></td></tr><tr><td>Date</td><td>${esc(fdate(x.date))}</td></tr><tr><td>Student</td><td>${esc(cur.name)} (${esc(cur.roll)}) · ${esc(cur.course)}</td></tr><tr><td>Term and head</td><td>${esc(x.term)} · ${esc(x.head)}</td></tr><tr><td>Mode</td><td>${esc(x.mode)}</td></tr><tr><td>Amount</td><td><b>${rupee(x.amount)}</b></td></tr></table><p style="font-size:12px;margin-top:28px">This is a copy of a record entered by the college office. The receipt issued by the college is the official proof of payment.</p></div>`)}
function hallTab(){const L=data.hall||[];if(!L.length)return `<h3>Hall ticket</h3><div class="card mu">No hall ticket has been issued for you yet. It appears here when the college office publishes it.</div>`;
 return `<h3>Hall tickets</h3>${L.map((x,i)=>`<div class="card"><b>${esc(x.exam)}</b> <span class="tag">Seat ${esc(x.seat)}</span><div class="mu">${esc(x.centre||"")}${x.when?" · "+esc(x.when):""}</div><button class="btn g" onclick="printHall(${i})">Print hall ticket</button></div>`).join("")}`}
function printHall(i){const x=(data.hall||[])[i];if(!x)return;
 printHtml(`<div style="max-width:640px;margin:auto"><h2 style="margin:0">PRKH Member Portal</h2><div>Hall ticket · ${esc(x.exam)}</div><hr><table><tr><td>Student</td><td><b>${esc(cur.name)}</b></td></tr><tr><td>Student ID</td><td>${esc(cur.roll)}</td></tr><tr><td>Course</td><td>${esc(cur.course)}</td></tr><tr><td>Seat number</td><td><b>${esc(x.seat)}</b></td></tr><tr><td>Centre or room</td><td>${esc(x.centre||"")}</td></tr><tr><td>Date and time</td><td>${esc(x.when||"")}</td></tr></table>${x.notes?`<h3>Instructions</h3><div style="white-space:pre-line">${esc(x.notes)}</div>`:""}<p style="margin-top:36px">Student signature: ______________ &nbsp; Principal: ______________</p><p style="font-size:12px">Issued by the college office from its records.</p></div>`)}
/* ===== role-based access, library desk password, journals, sports, audit v2 ===== */
var ROLE=null,DESK_OK=false,deskT=0,dFails=0,deskLock=0,JFX=null,SPX=null,STF=null,smsg="",smok=false;
const MODS={lib:"Library",jr:"Journals",att:"Attendance",sp:"Sports",trn:"Training & Bridge"},PRE={librarian:["lib"],faculty:["jr","att","trn"],sports:["sp"]};
function can(m){return isAdmin||!!(staff&&ROLE&&(ROLE.mods||[]).includes(m))}
const wnm=()=>isAdmin?"Admin":(ROLE&&ROLE.name)||"Staff";
const smHt=()=>smsg=="Loading…"?`<div class="skel-card" role="status" aria-label="Loading content"><div class="skel-line wide"></div><div class="skel-line mid"></div><div class="skel-row"><div class="skel-block"></div><div class="skel-block"></div><div class="skel-block"></div></div><div class="skel-line short"></div></div>`:smsg?`<div role="${smok?"status":"alert"}" class="notification-enter ${smok?"ok":"bad"}">${esc(smsg)}</div>`:"";
const say=(t,ok)=>{smsg=t;smok=!!ok;render()};
const vs=v=>({date:v.date,in:ft(v.inn),out:ft(v.inn+v.mins)});
const tstamp=t=>new Date(t).toLocaleString("en-IN",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"});
async function audit(a,d,o,n,m){try{if(!DBH)throw new Error("Database unavailable");await DBH.doc("audit/"+uid()).set({ts:Date.now(),who:WHO,nm:wnm(),role:isAdmin?"admin":(ROLE&&ROLE.role)||"",mod:m||"",a,d:String(d||"").slice(0,200),o:o==null?"":String(o).slice(0,400),n:n==null?"":String(n).slice(0,400)});return true}catch(e){AUDIT_WARN=true;console.error("TSPDC audit write failed:",e);return false}}
/* library desk: password + librarian only */
function lockDesk(){DESK_OK=false;LIS=null;SEAT.ent=null;SEAT.msg=null;clearTimeout(deskT);LB=null;render()}
function deskLogin(){return `<h2>Library desk</h2><div class="card"><label>Library desk password</label><input id="dp" type="password" autocomplete="off"><button class="btn" onclick="deskUnlock()">Unlock desk</button></div><div class="hint">Student library records are private. Only the librarian with the desk password can open them. The desk locks itself after 5 minutes.</div>${smHt()}`}
async function deskUnlock(){const pw=$v("dp");if(Date.now()<deskLock)return say("Too many attempts. Wait 30 seconds.");try{const d=await DBH.doc("desk/library").get();if(!d.exists)return say("No desk password is set. Ask the administrator.");const x=d.data();if(pw&&await pbk(pw,x.salt)===x.h){DESK_OK=true;dFails=0;smsg="";clearTimeout(deskT);deskT=setTimeout(lockDesk,300000);render()}else{if(++dFails>=5){deskLock=Date.now()+30000;dFails=0}say("Wrong password.")}}catch(e){say("Could not check the password.")}}
function libd(){if(!can("lib"))return gate();if(!isAdmin&&!DESK_OK)return deskLogin();catalogueWatch();const L=LB;let f="";
 if(L&&L.s){const d=L.doc,V=d.visits.map((v,i)=>[v,i]).slice(-15).reverse();f=`<div class="card"><b>${esc(L.s.name)}</b> <span class="tag">${esc(L.roll)}</span> <span class="tag">${esc(L.s.course)}</span></div>
 <h3>Log a visit</h3><div class="card"><div class="row"><div><label>Date</label><input id="vd" type="date" value="${today()}"></div><div><label>Time in</label><input id="vi" type="time"></div><div><label>Time out</label><input id="vo" type="time"></div></div><button class="btn" onclick="libVisit()">Log visit</button></div>
 <h3>Recent visits (correct mistakes here)</h3><div class="card scroll"><table><tr><th>Date</th><th>In</th><th>Out</th><th>Last change</th><th></th></tr>${V.map(([v,i])=>`<tr><td>${esc(v.date)}</td><td>${ft(v.inn)}</td><td>${ft(v.inn+v.mins)}</td><td class="mu">${esc(v.by||"—")}${v.at?" · "+tstamp(v.at):""}</td><td><button class="btn g" style="margin:0" onclick="libEdit(${i})">Edit</button> <button class="btn g" style="margin:0" onclick="libDel(${i})">Delete</button></td></tr>`).join("")||"<tr><td colspan=5>No visits yet.</td></tr>"}</table></div>
 <h3>Issue a book</h3><div class="card"><label for="bt">Select a book from the catalogue</label><select id="bt">${libraryCatalogueIssueOptions()}</select><div class="mu">Only books with available copies can be issued. The database updates stock when the issue is saved.</div><div class="row"><div><label>Issued on</label><input id="bd" type="date" value="${today()}"></div><div><label>Due on (blank = 14 days)</label><input id="bu" type="date"></div></div><button class="btn" onclick="libIssue()">Issue selected book</button></div>
 <h3>Books with this student</h3><div class="card scroll"><table><tr><th>Book</th><th>Issued</th><th>Due</th><th></th></tr>${d.books.map((b,i)=>`<tr><td>${esc(b.t)}</td><td>${esc(b.d)}</td><td>${esc(b.due)}</td><td>${b.ret?"Returned "+esc(b.rd||""):`<button class="btn g" style="margin:0" onclick="libRenew(${i})">Renew</button> <button class="btn g" style="margin:0" onclick="libReturn(${i})">Mark returned</button>`}</td></tr>`).join("")||"<tr><td colspan=4>No books issued yet.</td></tr>"}</table></div>`}
 return `<h2>Library desk</h2>${isAdmin?"":`<button class="btn g" onclick="lockDesk()">Lock desk</button>`}${deskSeats()}<div class="card"><label>Student roll number</label><input id="lr" value="${esc(L?L.roll:"")}"><button class="btn" onclick="libLoad()">Find student</button></div>${libIssuedHtml()}${smHt()}${libraryCatalogueDeskHtml()}${f}`}
async function libLoad(){if(!can("lib")||(!isAdmin&&!DESK_OK))return;const r=$v("lr").trim().toUpperCase();if(!DBH||!r)return say(!r?"Enter a student ID.":"Database is not connected.");try{const sdd=await stMade(r);if(!sdd){LB=null;return say("No student with that roll number. Only students created by the administrator can be used.")}const ld=await DBH.doc("library/"+r).get();LB={roll:r,s:sdd,doc:ld.exists?ld.data():{}};LB.doc.visits=LB.doc.visits||[];LB.doc.books=LB.doc.books||[];smsg="";render()}catch(e){say("Could not load this student.")}}
async function libSave(ok,extra,act,det,o,n){if(!can("lib")||!LB||(!isAdmin&&!DESK_OK))return;try{await DBH.doc("library/"+LB.roll).set(LB.doc);if(extra)await extra();await audit(act,LB.roll+" · "+det,o,n,"library");say(ok,true)}catch(e){const m=String(e&&e.message||"");say(/LIBRARY_PERMISSION_DENIED|42501/i.test(m)?"The database denied this Library change. Only the administrator or authorized librarian can edit these records.":/LIBRARY_VISIT|LIBRARY_BOOK|VALIDATION/i.test(m)?"The database rejected this Library record. Check the date, times, book details and student ID.":/fetch|network|timeout|503|502/i.test(m)?"College records are temporarily unavailable. No Library change was confirmed; reconnect and retry.":"Could not save the Library record. Check the student and database connection.")}}
function libVisit(){const d=$v("vd"),i=$v("vi"),o=$v("vo");if(!LB||!d||!i||!o||hm(o)<=hm(i))return say("Enter a date, a time in, and a later time out.");const v={id:"v"+Date.now(),date:d,inn:hm(i),mins:hm(o)-hm(i),by:wnm(),at:Date.now()};LB.doc.visits.push(v);libSave("Saved: visit logged.",()=>putVault(LB.roll,"v_"+v.id,LB.s.pub,{t:"v",date:v.date,inn:v.inn,mins:v.mins}),"visit added",d,"",JSON.stringify(vs(v)))}
function libEdit(i){const v=LB&&LB.doc.visits[i];if(!v)return;const d=prompt("Date (YYYY-MM-DD)",v.date),a=d&&prompt("Time in (HH:MM)",ft(v.inn)),b=a&&prompt("Time out (HH:MM)",ft(v.inn+v.mins));if(!b||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!/^\d{1,2}:\d{2}$/.test(a)||!/^\d{1,2}:\d{2}$/.test(b)||hm(b)<=hm(a))return say("Entry not changed. Check the date and times.");v.id=v.id||"L"+i;const o=JSON.stringify(vs(v));v.date=d;v.inn=hm(a);v.mins=hm(b)-hm(a);v.by=wnm();v.at=Date.now();libSave("Saved: visit corrected.",()=>putVault(LB.roll,"v_"+v.id,LB.s.pub,{t:"v",date:v.date,inn:v.inn,mins:v.mins}),"visit edited",d,o,JSON.stringify(vs(v)))}
function libDel(i){const v=LB&&LB.doc.visits[i];if(!v||!confirm("Delete this visit entry?"))return;v.id=v.id||"L"+i;const o=JSON.stringify(vs(v));LB.doc.visits.splice(i,1);libSave("Saved: visit deleted.",()=>DBH.doc("vault/"+LB.roll+"__v_"+v.id).delete(),"visit deleted",v.date,o,"")}
async function libIssue(){
 if(!LB||!LB.s)return say("Find a student first.");if(!can("lib")||(!isAdmin&&!DESK_OK))return say("Only the authorized librarian can issue books.");
 const catalogId=$v("bt"),book=catalogueAll().find(x=>x.id===catalogId&&x.availableCopies>0),d=$v("bd"),due=$v("bu")||addDays(d,14);
 if(!book)return say("Select a book that currently has an available copy. Reload the catalogue if stock changed.");
 if(!d||!due||due<d)return say("Enter a valid issue date and a due date on or after the issue date.");
 const b={id:"b"+Date.now().toString(36)+Math.random().toString(36).slice(2,8),t:book.title,d,due,ret:false,catalogId:book.id,catalogTitle:book.title,by:wnm(),at:Date.now()};
 const next=JSON.parse(JSON.stringify(LB.doc||{}));next.books=Array.isArray(next.books)?next.books:[];next.books.push(b);
 try{await DBH.doc("library/"+LB.roll).set(next);LB.doc=next;let vaultOk=true;try{await putVault(LB.roll,"b_"+b.id,LB.s.pub,{t:"b",id:b.id,title:b.t,d:b.d,due:b.due,ret:false,catalogId:b.catalogId})}catch(e){vaultOk=false}
 await audit("library catalogue book issued",LB.roll+" · "+book.title,"available "+book.availableCopies,"issued · due "+due,"library");
 CAT.stock=CAT.stock.map(s=>(s.bookId||s.id)===book.id?Object.assign({},s,{issuedCopies:(+s.issuedCopies||0)+1,availableCopies:Math.max(0,(+s.availableCopies||0)-1)}):s);
 say(vaultOk?"Book issued successfully: "+book.title+". One copy has been deducted from available stock.":"Book issued and stock updated, but the encrypted student copy did not sync. Ask the administrator to rebuild this student’s vault.",true);
 }catch(e){const m=String(e&&e.message||"");say(m.includes("LIBRARY_BOOK_OUT_OF_STOCK")?"This copy was just issued to another student. Refresh the catalogue and select another available book.":m.includes("LIBRARY_PERMISSION_DENIED")?"Only the administrator or an authorized librarian can issue catalogue books.":"Book was not issued. No stock was deducted; check the student record and try again.")}
}

/* journals: faculty scoped by course, subject, year, semester, division */
const JST={pending:"Pending",verified:"Verified",certified:"Certified",rejected:"Rejected"};
function scopeOk(s,sub){if(isAdmin)return true;const c=s.cls||{};return((ROLE&&ROLE.asg)||[]).some(a=>a.c==s.course&&a.s==sub&&(!a.y||a.y==c.y)&&(!a.m||a.m==c.m)&&(!a.d||a.d==c.d))}
/* sports in-charge */
const SPT={part:"Participation",event:"Event",att:"Attendance",ach:"Achievement"};
function spt(){if(!can("sp"))return gate();let f="";
 if(SPX){const L=SPX.doc.items;f=`<div class="card"><b>${esc(SPX.s.name)}</b> <span class="tag">${esc(SPX.roll)}</span> <span class="tag">${esc(SPX.s.course)}</span></div><h3>Add a record</h3><div class="card"><div class="row"><div><label>Type</label><input id="sp_t" maxlength="60" placeholder="e.g. Participation, Competition, Selection, Award"></div><div><label>Date</label><input id="sp_d" type="date" value="${today()}"></div></div><label>Sport / event</label><input id="sp_e"><label>Details</label><input id="sp_n"><button class="btn" onclick="spAdd()">Add</button></div><h3>Records</h3><div class="card scroll"><table><tr><th>Date</th><th>Type</th><th>Event</th><th>Details</th><th>By</th><th></th></tr>${L.map((x,i)=>[x,i]).reverse().map(([x,i])=>`<tr><td>${esc(x.d)}</td><td>${esc(SPT[x.ty]||x.ty)}</td><td>${esc(x.ev)}</td><td>${esc(x.n||"")}</td><td class="mu">${esc(x.by||"")}</td><td><button class="btn g" style="margin:0" onclick="spEdit(${i})">Edit</button> <button class="btn g" style="margin:0" onclick="spDel(${i})">Delete</button></td></tr>`).join("")||"<tr><td colspan=6>No records yet.</td></tr>"}</table></div>`}
 return `<h2>Sports desk</h2><div class="card"><label>Student roll number</label><input id="sp_r" oninput="window.SPORTS_LOOKUP_ROLL=this.value" value="${esc(SPX?SPX.roll:(window.SPORTS_LOOKUP_ROLL||""))}"><button class="btn" onclick="spLoad()">Find student</button></div>${smHt()}${f}`}
async function spLoad(){if(!can("sp"))return;const r=String($v("sp_r")||window.SPORTS_LOOKUP_ROLL||"").trim().toUpperCase();if(!r)return say("Enter a student roll number.");if(!DBH)return say("Student records are not connected. Reload the portal and try again.");window.SPORTS_LOOKUP_ROLL=r;try{const student=await stMade(r);if(!student){SPX=null;return say("No active student record found for roll number "+r+". Check the roll number or ask Admin to verify the student record.")}const d=await DBH.doc("sports/"+r).get();SPX={roll:r,s:student,doc:d.exists?d.data():{}};SPX.doc.items=SPX.doc.items||[];smsg="";render()}catch(e){console.error("Sports desk student lookup failed:",e);say("Could not load this student. Check the database connection and staff permission; no student data was deleted.")}}
const spv=x=>({t:"sp",id:x.id,ty:x.ty,ev:x.ev,d:x.d,n:x.n||""});
async function spSave(ok,extra,act,det,o,n){if(!can("sp")||!SPX)return;try{await DBH.doc("sports/"+SPX.roll).set(SPX.doc);if(extra)await extra();await audit(act,SPX.roll+" · "+det,o,n,"sports");say(ok,true)}catch(e){say("Could not save. You may not have permission.")}}
function spAdd(){const ty=$v("sp_t").trim().slice(0,60),d=$v("sp_d"),ev=$v("sp_e").trim().slice(0,100),n=$v("sp_n").trim().slice(0,300);if(!SPX||!ty||!d||!ev)return say("Enter a type, date and sport or event.");const x={id:"s"+Date.now(),ty,d,ev,n,by:wnm(),at:Date.now()};SPX.doc.items.push(x);spSave("Saved: record added.",()=>putVault(SPX.roll,"sp_"+x.id,SPX.s.pub,spv(x)),"sports added",ev,"",JSON.stringify({ty,d,ev,n}))}
function spEdit(i){const x=SPX&&SPX.doc.items[i];if(!x)return;const ty=prompt("Type",SPT[x.ty]||x.ty),ev=ty&&prompt("Sport / event",x.ev),n=ev&&prompt("Details",x.n||"");if(!ty||!ty.trim()||ev==null||!ev.trim()||n==null)return;const o=JSON.stringify({ty:x.ty,ev:x.ev,n:x.n});x.ty=ty.trim().slice(0,60);x.ev=ev.trim().slice(0,100);x.n=n.trim().slice(0,300);x.by=wnm();x.at=Date.now();spSave("Saved: record updated.",()=>putVault(SPX.roll,"sp_"+x.id,SPX.s.pub,spv(x)),"sports edited",x.ev,o,JSON.stringify({ty:x.ty,ev:x.ev,n:x.n}))}
function spDel(i){const x=SPX&&SPX.doc.items[i];if(!x||!confirm("Delete this record?"))return;SPX.doc.items.splice(i,1);spSave("Saved: record deleted.",()=>DBH.doc("vault/"+SPX.roll+"__sp_"+x.id).delete(),"sports deleted",x.ev,JSON.stringify({ty:x.ty,d:x.d,ev:x.ev}),"")}
async function rebuildSports(r,pub){const d=await DBH.doc("sports/"+r).get();if(d.exists)for(const x of d.data().items||[])await putVault(r,"sp_"+x.id,pub,spv(x))}
function sp(){const L=[...(data.sp||[])].sort((a,b)=>a.d<b.d?1:-1);return `<h3>Sports</h3><div class="card scroll"><table><tr><th>Date</th><th>Type</th><th>Sport / event</th><th>Details</th></tr>${L.map(x=>`<tr><td>${esc(fdate(x.d))}</td><td>${esc(SPT[x.ty]||x.ty)}</td><td>${esc(x.ev)}</td><td>${esc(x.n||"")}</td></tr>`).join("")||"<tr><td colspan=4>No sports records yet.</td></tr>"}</table></div>`}
/* staff self-view and admin role management */
function myr(){if(!staff&&!isAdmin)return gate();const R=ROLE;return `<h2>My staff role</h2><div class="card"><label>Your staff ID (give this to the administrator)</label><input readonly value="${esc(WHO)}" onclick="this.select()"></div><div class="card">${isAdmin?"<b>Administrator</b>: full access.":R?`<b>${esc(R.name||"")}</b> · ${esc(R.role||"")}<div class="mu">Modules: ${esc((R.mods||[]).map(m=>MODS[m]).join(", ")||"none")}</div>${(R.asg||[]).length?`<div class="mu">Assigned: ${R.asg.map(a=>esc([a.c,a.s,a.y,a.m,a.d].filter(Boolean).join(" · "))).join("<br>")}</div>`:""}`:"No role has been assigned yet. Ask the administrator."}</div>${isAdmin?`<div class="card"><b>Password</b><div class="mu">The administrator password can only be changed directly in the database, not from this website.</div></div>`:(TSPDC.email()?pwFields("fpw_","stfPwChange()"):"")}`}
function adminRl(){return `<h2>Staff roles</h2><div class="card"><b>Email verification</b><p class="mu">Send a fresh verification email to every existing staff, faculty and administrator account. Each person must verify before signing in again.</p><button class="btn" onclick="rlReverifyAll()">Send verification emails to all staff &amp; admins</button></div><div class="card"><label for="rl_id">Staff email (used for login)</label><input id="rl_id" type="email" autocomplete="email" placeholder="name@example.com"><p class="mu">Please enter a valid, active email address that the staff member can access.</p><label>Name</label><input id="rl_n"><label for="rl_pw">Login password (type one to create the login or reset it; leave blank to keep the current one)</label><input id="rl_pw" type="password" autocomplete="new-password"><label>Role</label><select id="rl_r" onchange="rlPre(this.value)"><option value="librarian">Librarian</option><option value="faculty">Faculty</option><option value="sports">Sports in-charge</option></select><label>Modules this person may edit</label>${Object.entries(MODS).map(([k,l])=>`<label class="chk"><input type="checkbox" id="rl_m_${k}" ${k=="lib"?"checked":""}>${l}</label>`).join("")}<div id="faculty-scope-fields" style="display:none"><label>Faculty teaching scope, one per line: Course|Subject|Year|Semester|Division (blank year, semester or division = all)</label><textarea id="rl_a" rows="4" placeholder="Only required for faculty assignments"></textarea><div class="row"><div><label for="rs_c">Add a subject: course</label><select id="rs_c" onchange="rsPick()">${Object.keys(COURSES).map(c=>`<option>${esc(c)}</option>`).join("")}</select></div><div><label for="rs_s">Subject</label><select id="rs_s">${(COURSES[Object.keys(COURSES)[0]]||[]).map(s=>`<option>${esc(s)}</option>`).join("")}</select></div></div><button class="btn g" onclick="rsAdd()">Add this subject to the scope</button></div><button class="btn" onclick="rlSave()">Save role</button></div>
 <h3>Current staff</h3><button class="btn g" onclick="rlLoad()">Load staff list</button><div class="card scroll"><table><tr><th>Name</th><th>Role</th><th>Modules</th><th>Scope lines</th><th></th></tr>${(STF||[]).map(s=>`<tr><td>${esc(s.name)}<div class="mu">${esc(s.id.slice(0,8))}…</div></td><td>${esc(s.role)}</td><td>${esc((s.mods||[]).map(m=>MODS[m]).join(", "))}</td><td>${(s.asg||[]).length}</td><td><button class="btn g" style="margin:0" onclick="rlEdit(${jq(s.id)})">Edit</button> <button class="btn g" style="margin:0" onclick="rlRevoke(${jq(s.id)})">Revoke</button> <button class="btn g" style="margin:0" onclick="mfaReset(${jq(s.id)})">Reset 2-step</button></td></tr>`).join("")||"<tr><td colspan=5>Press Load staff list.</td></tr>"}</table></div>
 <h3>Student class (used for faculty scope)</h3><div class="card"><label>One per line: Roll,Year,Semester,Division,Batch (Batch is only for classes whose practicals run in 2 batches: write 1 or 2, or A or B. Leave it empty if the class has a single batch.)</label><textarea id="rl_c" rows="4"></textarea><button class="btn" onclick="clsSave()">Save classes</button></div>
 <h3>Administrators</h3><div class="card"><label for="ad_e">Administrator email</label><input id="ad_e" type="email" autocomplete="email" placeholder="name@example.com"><p class="mu">Please enter a valid, active email address that you can access.</p><label for="ad_p">Login password (type one to create the login or reset it)</label><input id="ad_p" type="password" autocomplete="new-password"><button class="btn" onclick="admSave()">Add or update administrator</button> <button class="btn g" onclick="admLoad()">Load administrators</button>${(ADMS||[]).map(e=>`<div class="row" style="align-items:center"><span>${esc(e)}</span>${e==String(WHO).toLowerCase()?'<span class="mu">(you)</span>':`<button class="btn g" style="margin:0" onclick="admRemove(${jq(e)})">Remove</button><button class="btn g" style="margin:0" onclick="mfaReset(${jq(e)})">Reset 2-step</button>`}</div>`).join("")}</div><h3>Library desk password</h3><div class="card"><input id="rl_dp" type="password" autocomplete="new-password"><button class="btn" onclick="deskSet()">Set desk password</button></div>${smHt()}`}
function rlPre(r){Object.keys(MODS).forEach(k=>{const c=document.getElementById("rl_m_"+k);if(c)c.checked=(PRE[r]||[]).includes(k)});const scope=document.getElementById("faculty-scope-fields");if(scope)scope.style.display=r==="faculty"?"block":"none";if(r!=="faculty"){const a=document.getElementById("rl_a");if(a)a.value=""}}
async function rlSave(){if(!isAdmin)return;const id=$v("rl_id").trim(),name=$v("rl_n").trim().slice(0,60),role=$v("rl_r"),mods=Object.keys(MODS).filter(k=>document.getElementById("rl_m_"+k).checked),asg=role==="faculty"?$v("rl_a").split("\n").map(l=>l.split("|").map(x=>x.trim())).filter(p=>p[0]&&p[1]).map(p=>({c:p[0],s:p[1],y:p[2]||"",m:p[3]||"",d:p[4]||""})):[];
 if(!id||/[\/\\]/.test(id)||!name||!PRE[role])return say("Enter the staff email, a name and a role.");const em=id.toLowerCase(),pw=$v("rl_pw");if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))return say("Enter the staff email address (the one they will log in with).");if(pw&&(pw.length<8||pw.length>72))return say("Password must be 8 to 72 characters.");if(role==="faculty"&&mods.includes("jr")&&!asg.length)return say("Journal access needs at least one Course|Subject line.");if(role==="faculty"&&asg.some(a=>!COURSES[a.c]||!COURSES[a.c].includes(a.s)))return say("Check the course and subject spelling in the scope lines.");
 if(pw&&await admPwBlocked(em))return say(ADM_PW_MSG);if(!await admPwBlocked(em)){try{await TSPDC.staffAdmin({action:"save",email:em,password:pw||undefined});await audit("staff login set",em,"","","roles")}catch(e){return say("Login not created: "+e.message)}}
 try{const ref=DBH.doc("staff/"+id),ex=await ref.get(),o=ex.exists?JSON.stringify({role:ex.data().role,mods:ex.data().mods,scope:(ex.data().asg||[]).length}):"";await ref.set({name,role,mods,asg,by:WHO,ts:Date.now()});await audit("role assigned",name,o,JSON.stringify({role,mods,scope:asg.length}),"roles");say("Saved: "+name+" is now "+role+"."+(pw?" Login password set. Share the email and password with them privately.":""),true)}catch(e){say("Could not save the role.")}}
async function rlReverifyAll(){if(!isAdmin||!confirm("Send verification emails to every existing staff, faculty and administrator account? Confirmed accounts will need to verify again before signing in."))return;try{const r=await TSPDC.staffAdmin({action:"reverify-all"});S=null;LV=null;saveS();const details=(r.sent||[]).length+" email(s) sent; "+(r.skipped||[]).length+" account(s) skipped; "+(r.failed||[]).length+" failed.";say("Verification process finished. "+details+" Check each inbox and spam folder. You are now signed out; verify your own email before signing in again.",true)}catch(e){say("Could not send verification emails: "+e.message)}}
async function rlLoad(){if(!isAdmin)return;try{STF=(await DBH.collection("staff").get()).docs.map(d=>({id:d.id,...d.data()}))}catch(e){STF=[]}render()}
async function rlRevoke(id){if(!isAdmin||!confirm("Revoke this staff role?"))return;try{const ex=await DBH.doc("staff/"+id).get();if(!await admPwBlocked(String(id).toLowerCase()))await TSPDC.staffAdmin({action:"remove-staff",email:String(id).toLowerCase()});await DBH.doc("staff/"+id).delete();await audit("role revoked",ex.exists?ex.data().name:id,ex.exists?ex.data().role:"","","roles");STF=(STF||[]).filter(s=>s.id!=id);say("Role revoked.",true)}catch(e){say("Could not revoke.")}}
async function mfaReset(em){if(!isAdmin||!confirm("Remove the authenticator of "+em+"? They will set up 2-step verification again at their next login."))return;try{const r=await TSPDC.staffAdmin({action:"resetmfa",email:String(em).toLowerCase()});await audit("2-step reset",em,"","","roles");say(r.removed?"2-step verification reset for "+em+".":em+" had no authenticator set up.",true)}catch(e){say("Could not reset: "+e.message)}}
async function admLoad(){if(!isAdmin)return;try{ADMS=(await TSPDC.staffAdmin({action:"admins"})).admins||[]}catch(e){ADMS=null;return say("Could not load administrators: "+e.message)}render()}
async function admSave(){if(!isAdmin)return;const em=$v("ad_e").trim().toLowerCase(),pw=$v("ad_p");if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))return say("Enter the administrator's email address.");if(pw&&(pw.length<8||pw.length>72))return say("Password must be 8 to 72 characters.");if(pw&&await admPwBlocked(em))return say(ADM_PW_MSG);try{await TSPDC.staffAdmin({action:"save",email:em,password:pw||undefined,admin:true});await audit("administrator added",em,"","","roles");try{ADMS=(await TSPDC.staffAdmin({action:"admins"})).admins}catch(e){}say("Saved: "+em+" is an administrator"+(pw?" with the new password.":"."),true)}catch(e){say("Could not save: "+e.message)}}
async function admRemove(em){if(!isAdmin||!confirm("Remove administrator "+em+"? Their login will be deleted."))return;try{await TSPDC.staffAdmin({action:"remove",email:em});await audit("administrator removed",em,"","","roles");ADMS=(ADMS||[]).filter(x=>x!=em);say("Administrator removed.",true)}catch(e){say("Could not remove: "+e.message)}}

async function deskSet(){if(!isAdmin)return;const pw=$v("rl_dp");if(pw.length<6)return say("Use at least 6 characters.");try{const salt=hex(16),h=await pbk(pw,salt);await DBH.doc("desk/library").set({salt,h,by:WHO,ts:Date.now()});await audit("desk password changed","library","","","library");say("Library desk password saved.",true)}catch(e){say("Could not save the password.")}}
/* ===== student-only timetable, sports and notices; faculty notice approvals; insights; issued books ===== */
const PRIV=["tt","sports","updates"],inside=()=>!!cur;
const needLogin=t=>`<h2>${t}</h2><div class="card">This section is available after student login.</div><button class="btn" onclick="go('me')">Student login</button>`;

function sports(){if(!inside())return needLogin("Sports timetable");const c=cur&&cur.course;return `<h2>Sports timetable</h2>${c?`<div class="mu">Rows for ${esc(c)} are highlighted.</div>`:""}<div class="card scroll"><table><tr><th>Sport</th><th>Days</th><th>Time</th><th>Venue</th></tr>${CFG.sports.map(r=>{const hit=c&&r.some(x=>String(x).toLowerCase().includes(c.toLowerCase()));return `<tr${hit?' style="background:var(--pr);color:#fff"':""}>${r.map(x=>`<td>${esc(x)}</td>`).join("")}</tr>`}).join("")}</table></div>`}
function updates(){return inside()?updatesBase():needLogin("Updates")}
/* faculty proposes, admin approves */
var PRP=null,INS=null,LIS=null;

async function apLoad(){if(!isAdmin)return;try{PRP=(await DBH.collection("proposals").where("st","==","pending").get()).docs.map(d=>d.data())}catch(e){PRP=[]}render()}

/* admin insights: attendance % by course, fees paid or pending */

/* librarian: all books currently out with fine (Rs 5 per day after due date) */

/* ===== Phase 3: attendance calendar, clearer graphs, admin attendance analytics ===== */
function grTab(){return grTabBase()+(G.view=="pie"?`<div class="hint">This pie chart shows the share of classes you attended and missed out of all the classes shown. It is not the attendance percentage of one subject.</div>`:"")}
var CAL={m:"",t:"all",s:"All",f:"",o:"",day:""};
const dkey=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
function calRecs(){return[...data.lec.map(x=>({...x,ty:"lec"})),...data.prac.map(x=>({...x,ty:"prac"}))].map(x=>({...x,k:dkey(x.d)})).filter(x=>(CAL.t=="all"||x.ty==CAL.t)&&(CAL.s=="All"||x.sub==CAL.s)&&(!CAL.f||x.k>=CAL.f)&&(!CAL.o||x.k<=CAL.o))}
function calSet(k,v){if((k=="f"||k=="o")&&v){const y=parseInt(v.slice(0,4),10);if(!(y>=1990&&y<=2100))return}CAL[k]=v;CAL.day="";render()}
function calGo(n){const p=CAL.m.split("-").map(Number);CAL.m=dkey(new Date(p[0],p[1]-1+n,1)).slice(0,7);CAL.day="";render()}
function acalTabBase(){const all=calRecs();if(!CAL.m){const l=[...data.lec,...data.prac].map(x=>x.d).sort((a,b)=>b-a)[0];CAL.m=dkey(l||new Date()).slice(0,7)}
 const p=CAL.m.split("-").map(Number),first=new Date(p[0],p[1]-1,1),dim=new Date(p[0],p[1],0).getDate(),off=(first.getDay()+6)%7,byD={};all.forEach(x=>(byD[x.k]=byD[x.k]||[]).push(x));
 const s=sum(all),pc=pct(s.a,s.c),cells=[];for(let i=0;i<off;i++)cells.push("<div></div>");
 for(let d=1;d<=dim;d++){const k=CAL.m+"-"+String(d).padStart(2,"0"),L=byD[k]||[],a=L.filter(x=>x.att).length,ab=L.length-a,bg=!L.length?"var(--bd)":ab==0?"var(--ok)":a==0?"var(--rd)":"var(--wn)",tip=L.length?fdate(k)+": "+a+" present, "+ab+" absent":fdate(k)+": no class";
  cells.push(`<button style="padding:9px 0;border:${CAL.day==k?"2px solid var(--tx)":"0"};border-radius:8px;background:${bg};color:${L.length?"#fff":"var(--mu)"};font:inherit;font-weight:600" title="${esc(tip)}" aria-label="${esc(tip)}" ${L.length?`onclick="CAL.day='${k}';render()"`:"disabled"}>${d}</button>`)}
 const sel=CAL.day?(byD[CAL.day]||[]):[],subs=data.subs||[],need=Math.max(0,3*s.c-4*s.a),hist=[...data.prac].sort((a,b)=>b.d-a.d).slice(0,30);
 return `<h3>Attendance calendar</h3><div class="card"><div class="row"><div><label for="cl_t">Type</label><select id="cl_t" onchange="calSet('t',this.value)"><option value="all">Lectures and practicals</option><option value="lec" ${CAL.t=="lec"?"selected":""}>Lectures</option><option value="prac" ${CAL.t=="prac"?"selected":""}>Practicals</option></select></div><div><label for="cl_s">Subject</label><select id="cl_s" onchange="calSet('s',this.value)"><option>All</option>${subs.map(x=>`<option ${CAL.s==x?"selected":""}>${esc(x)}</option>`).join("")}</select></div></div><div class="row"><div><label for="cl_f">From date</label><input id="cl_f" type="date" value="${CAL.f}" onchange="calSet('f',this.value)"></div><div><label for="cl_o">To date</label><input id="cl_o" type="date" value="${CAL.o}" onchange="calSet('o',this.value)"></div></div></div>
 ${s.c?"":`<div class="card mu">${calNone()}</div>`}<div class="card" style="${s.c?"":"display:none"}"><div class="row"><div>Present<br><b>${s.a}</b></div><div>Absent<br><b>${s.c-s.a}</b></div><div>Total classes<br><b>${s.c}</b></div><div>Attendance<br><b style="color:${col(pc)}">${s.c?pc+"%":"—"}</b></div></div><div class="mu" style="margin-top:8px">Attendance % = attended ÷ conducted × 100${s.c?" = "+s.a+" ÷ "+s.c+" × 100 = "+pc+"%":""}</div>${s.c&&pc<75?`<div class="hint bad" role="alert">Below 75%. Attend the next ${need} class${need==1?"":"es"} in a row to reach 75%.</div>`:""}</div>
 <div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><button class="btn g" style="margin:0" onclick="calGo(-1)" aria-label="Previous month">‹</button><b>${first.toLocaleDateString("en-IN",{month:"long",year:"numeric"})}</b><button class="btn g" style="margin:0" onclick="calGo(1)" aria-label="Next month">›</button></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:10px;text-align:center">${["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(x=>`<div class="mu" style="font-size:12px">${x}</div>`).join("")}${cells.join("")}</div><div class="mu" style="margin-top:10px"><span style="color:var(--ok)">■</span> All present &nbsp;<span style="color:var(--wn)">■</span> Some absent &nbsp;<span style="color:var(--rd)">■</span> All absent &nbsp;<span style="color:var(--bd)">■</span> No class (never counted as absent)</div></div>
 ${CAL.day?`<h3>${esc(fdate(CAL.day))}</h3><div class="card scroll"><table><tr><th>Time</th><th>Subject</th><th>Type</th><th>Status</th></tr>${sel.map(x=>`<tr><td>${esc(x.time)}</td><td>${esc(x.sub)}</td><td>${x.ty=="prac"?"Practical":"Lecture"}</td><td class="${x.att?"ok":"bad"}">${x.att?"Present":"Absent"}</td></tr>`).join("")}</table></div>`:`<div class="mu">Tap a coloured day to see its classes.</div>`}
 ${CAL.t!="lec"&&hist.length?`<h3>Practical attendance history</h3><div class="card scroll"><table><tr><th>Date</th><th>Subject</th><th>Status</th></tr>${hist.map(x=>`<tr><td>${esc(fdate(dkey(x.d)))}</td><td>${esc(x.sub)}</td><td class="${x.att?"ok":"bad"}">${x.att?"Present":"Absent"}</td></tr>`).join("")}</table></div>`:""}`}
/* admin attendance analytics + fees */
var INF={c:"All",t:"all",f:"",o:"",s:"All"};
const rt=(a,c)=>c?Math.round(a/c*1000)/10:0;
async function insLoad(){if(!isAdmin)return;try{const sess=(await DBH.collection("sessions").get()).docs.map(d=>d.data()),st=(await DBH.collection("students").get()).docs.map(d=>d.data()),F={};(await DBH.collection("fees").get()).docs.forEach(d=>{F[d.id]=Object.values(d.data().items||{})});const fees=st.map(u=>{const f=F[u.roll]||[],due=f.filter(x=>x.kind=="charge").reduce((a,x)=>a+x.amount,0),paid=f.filter(x=>x.kind!="charge").reduce((a,x)=>a+x.amount,0);return{r:u.roll,n:u.name,c:u.course,due,paid,pend:Math.max(0,due-paid)}}).sort((a,b)=>a.r>b.r?1:-1);INS={raw:{sess,st},fees}}catch(e){INS={raw:{sess:[],st:[]},fees:[]}}render()}
function insCalc(){const R=INS.raw,Fl=INF,S=R.sess.filter(x=>(Fl.c=="All"||x.course==Fl.c)&&(Fl.t=="all"||(Fl.t=="prac")==(x.type=="prac"))&&(!Fl.f||x.date>=Fl.f)&&(!Fl.o||x.date<=Fl.o)),ST=R.st.filter(u=>(Fl.c=="All"||u.course==Fl.c)&&(Fl.s=="All"||((u.cls&&u.cls.m)||"Not set")==Fl.s)),B={course:{},subject:{},month:{},day:{},sem:{}},add=(m,k,p)=>{const o=m[k]=m[k]||{a:0,n:0};o.a+=p;o.n++},stu=[];
 ST.forEach(u=>{let a=0,n=0;S.forEach(x=>{if(x.course!=u.course||(x.roster&&!x.roster.includes(u.roll)))return;const p=(x.present||[]).includes(u.roll)?1:0;a+=p;n++;add(B.course,u.course,p);add(B.subject,x.subject,p);add(B.month,x.date.slice(0,7),p);add(B.day,x.date,p);add(B.sem,(u.cls&&u.cls.m)||"Not set",p)});stu.push({r:u.roll,n:u.name,c:u.course,a,t:n,p:rt(a,n)})});
 const act=stu.filter(x=>x.t>0),A=act.reduce((s,x)=>s+x.a,0),N=act.reduce((s,x)=>s+x.t,0),ok=act.filter(x=>x.p>=75).length;return{B,act,avg:rt(A,N),ok,low:act.filter(x=>x.p<75).sort((a,b)=>a.p-b.p),comp:rt(ok,act.length)}}
function insCsv(){const K=insCalc();saveCsv("low-attendance",[["Roll","Name","Course","Attended","Conducted","Percent"],...K.low.map(x=>[x.r,x.n,x.c,x.a,x.t,x.p])]).then(()=>say("Report ready.",true)).catch(e=>say(e.message||"Could not create the report."))}
function adminIns(){const I=INS,Fl=INF;if(!I)return `<h2>Insights</h2><button class="btn g" onclick="insLoad()">Load data</button><div class="card mu">Press Load data to read the attendance and fee records.</div>`;
 const K=insCalc(),cs=[...new Set(I.raw.st.map(u=>u.course))].sort(),sm=[...new Set(I.raw.st.map(u=>(u.cls&&u.cls.m)||"Not set"))].sort(),L=m=>Object.entries(m).map(([k,o])=>({l:k,p:Math.round(rt(o.a,o.n)),a:o.a,n:o.n})),
 tbl=a=>`<div class="card scroll"><table><tr><th></th><th>Present</th><th>Absent</th><th>Rate</th></tr>${a.map(x=>`<tr><td>${esc(x.l)}</td><td>${x.a}</td><td>${x.n-x.a}</td><td style="color:${col(x.p)}"><b>${x.p}%</b></td></tr>`).join("")||"<tr><td colspan=4>No records.</td></tr>"}</table></div>`,
 sec=(t,a,n)=>`<h3>${t}</h3>${n?`<div class="mu">${n}</div>`:""}<div class="card">${a.length?bars(a):"No records for these filters."}</div>${tbl(a)}`,
 days=L(K.B.day).sort((a,b)=>a.l>b.l?1:-1).slice(-14).map(x=>({...x,l:x.l.slice(5)})),months=L(K.B.month).sort((a,b)=>a.l>b.l?1:-1),opt=(v,c,l)=>`<option value="${esc(v)}" ${c==v?"selected":""}>${esc(l||v)}</option>`;
 return `<h2>Insights</h2><button class="btn g" onclick="insLoad()">Reload data</button>
 <div class="card"><div class="row"><div><label for="if_c">Course</label><select id="if_c" onchange="INF.c=this.value;render()">${opt("All",Fl.c)}${cs.map(c=>opt(c,Fl.c)).join("")}</select></div><div><label for="if_s">Semester</label><select id="if_s" onchange="INF.s=this.value;render()">${opt("All",Fl.s)}${sm.map(c=>opt(c,Fl.s)).join("")}</select></div><div><label for="if_t">Type</label><select id="if_t" onchange="INF.t=this.value;render()">${opt("all",Fl.t,"Lectures and practicals")}${opt("lec",Fl.t,"Lectures")}${opt("prac",Fl.t,"Practicals")}</select></div></div><div class="row"><div><label for="if_f">From date</label><input id="if_f" type="date" value="${Fl.f}" onchange="INF.f=this.value;render()"></div><div><label for="if_o">To date</label><input id="if_o" type="date" value="${Fl.o}" onchange="INF.o=this.value;render()"></div></div><div class="mu">Semester comes from the class set in Roles, Student class. Students without it appear as Not set.</div></div>
 <div class="row"><div class="card"><b style="font-size:26px;color:${col(K.avg)}">${K.avg}%</b><div class="mu">Average attendance rate<br>present records ÷ possible records × 100</div></div><div class="card"><b style="font-size:26px;color:${col(K.comp)}">${K.comp}%</b><div class="mu">Student compliance rate<br>${K.ok} of ${K.act.length} students at 75% or more</div></div></div><div class="hint">These are different measures. The average rate counts every attendance record. The compliance rate counts students.</div>
 ${sec("Course-wise comparison",L(K.B.course))}${sec("Semester-wise comparison",L(K.B.sem))}${sec("Subject-wise comparison",L(K.B.subject))}${sec("Monthly trend",months)}${sec("Daily present and absent (last 14 class days)",days)}
 <h3>Students below 75% (${K.low.length})</h3><button class="btn g" onclick="insCsv()">Download low-attendance report</button><div class="card scroll"><table><tr><th>Roll</th><th>Name</th><th>Course</th><th>Attended</th><th>Rate</th></tr>${K.low.map(x=>`<tr><td>${esc(x.r)}</td><td>${esc(x.n)}</td><td>${esc(x.c)}</td><td>${x.a} of ${x.t}</td><td style="color:var(--rd)"><b>${x.p}%</b></td></tr>`).join("")||"<tr><td colspan=5>No student is below 75%.</td></tr>"}</table></div>
 <h3>Fees</h3><div class="mu">${I.fees.filter(x=>x.pend>0).length} of ${I.fees.length} students have pending fees.</div><div class="card scroll"><table><tr><th>Roll</th><th>Name</th><th>Course</th><th>Due</th><th>Paid</th><th>Status</th></tr>${I.fees.map(x=>`<tr><td>${esc(x.r)}</td><td>${esc(x.n)}</td><td>${esc(x.c)}</td><td>${rupee(x.due)}</td><td>${rupee(x.paid)}</td><td style="color:${x.due==0?"inherit":x.pend>0?"var(--rd)":"var(--ok)"}"><b>${x.due==0?"No dues":x.pend>0?"Pending "+rupee(x.pend):"Paid"}</b></td></tr>`).join("")}</table></div>${smHt()}`}
/* ===== Phase 1: separate Public, Student, Staff and Admin navigation ===== */
function nav(){const n=UPD.filter(u=>u.ts>seenTs()&&mine(u)).length,B=(k,l,x)=>`<button class="${tab==k?"on":""}"${tab==k?' aria-current="page"':""} onclick="go('${k}')">${l}${x||""}</button>`,H=t=>`<span style="flex:none;align-self:center;padding:0 8px 0 12px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;opacity:.7;border-left:1px solid currentColor">${t}</span>`,
 P=[["home","Home"],["about","About"],["courses","Courses"],["admissions","Admissions"],["faculty","Faculty"],["calendar","Calendar"],["contact","Contact"]],S=cur?[["me","My dashboard"],["tt","Timetable"],["sports","Sports"],["updates","Updates"]]:(!staff&&!isAdmin?[["me","Student login"],["sa","Staff sign-in"]]:[]),F=[];
 if(can("att"))F.push(["att","Attendance"]);if(can("lib"))F.push(["libd","Library desk"]);if(can("jr"))F.push(["jrf","Journals"]);if(can("trn"))F.push(["trnd","Training & Bridge"]);if(can("sp"))F.push(["spt","Sports desk"]);if(staff&&ROLE&&ROLE.role=="faculty")F.push(["post","Post notice"]);if(staff||isAdmin)F.push(["myr","My role"]);
 const navEl=$("#nav"),markup=P.map(x=>B(x[0],x[1])).join("")+(cur?H("Student"):"")+S.map(x=>B(x[0],x[1],x[0]=="updates"&&n?`<span class="badge">${n}</span>`:"")).join("")+(F.length?H("Staff"):"")+F.map(x=>B(x[0],x[1])).join("")+(isAdmin?H("Admin")+B("admin","Admin"):""),tmp=document.createElement("div");tmp.innerHTML=markup;const same=navEl.children.length===tmp.children.length&&Array.from(tmp.children).every((e,i)=>{const a=navEl.children[i];return a.tagName===e.tagName&&(!e.matches("button")||a.getAttribute("onclick")===e.getAttribute("onclick"))});if(same){Array.from(tmp.children).forEach((e,i)=>{const a=navEl.children[i];if(e.matches("button")){a.className=e.className;if(e.hasAttribute("aria-current"))a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");if(a.innerHTML!==e.innerHTML)a.innerHTML=e.innerHTML}else if(a.innerHTML!==e.innerHTML)a.innerHTML=e.innerHTML})}else navEl.innerHTML=markup}
/* ===== self-service password change: students and staff (the administrator is excluded on purpose) ===== */
const PWMIN=8,PWMAX=72,ADM_PW_MSG="Administrator passwords can only be changed directly in the database, not from this website.";
const pwMsg=(id,t,ok)=>{const e=document.getElementById(id);if(e){e.textContent=t;e.className=ok?"ok":"bad"}};
function pwCheck(o,n,c){if(!o)return"Enter your current password.";if(n.length<PWMIN||n.length>PWMAX)return"New password must be "+PWMIN+" to "+PWMAX+" characters.";if(n!==c)return"The two new passwords do not match.";if(n===o)return"The new password must be different from the current one.";return""}
function pwFields(p,fn){return`<h3>Change password</h3><div class="card"><label for="${p}o">Current password</label><input id="${p}o" type="password" autocomplete="current-password"><label for="${p}n">New password (${PWMIN} to ${PWMAX} characters)</label><input id="${p}n" type="password" autocomplete="new-password"><label for="${p}c">Confirm new password</label><input id="${p}c" type="password" autocomplete="new-password"><div id="${p}m" role="status" class="bad"></div><button class="btn" id="${p}b" onclick="${fn}">Change password</button></div>`}
function pwTab(){return pwFields("cpw_","stPwChange()")+`<div class="mu">Keep your password private. If you forget it, the college office can reset it.</div>`}
async function admPwBlocked(em){if(!ADMS){try{ADMS=(await TSPDC.staffAdmin({action:"admins"})).admins||[]}catch(e){}}em=String(em).toLowerCase();return(ADMS||[]).map(x=>String(x).toLowerCase()).includes(em)||em==String(WHO).toLowerCase()}
async function stRewrap(oldPw,newPw,a){requireSecureCrypto();const raw=await crypto.subtle.decrypt({name:"AES-GCM",iv:ub(a.iv)},await pwKey(oldPw,ub(a.salt)),ub(a.wrapped)),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),w=await crypto.subtle.encrypt({name:"AES-GCM",iv},await pwKey(newPw,salt),raw);return{salt:b64(salt),iv:b64(iv),wrapped:b64(w),pub:a.pub}}
async function stPwChange(){const b=$("#cpw_b"),o=$v("cpw_o"),n=$v("cpw_n"),c=$v("cpw_c"),e=pwCheck(o,n,c);if(!cur||!cur.roll)return;if(e)return pwMsg("cpw_m",e);
 if(Date.now()<lockUntil)return pwMsg("cpw_m","Too many attempts. Wait "+Math.ceil((lockUntil-Date.now())/1000)+" seconds and try again.");
 b.disabled=true;pwMsg("cpw_m","Please wait…",true);
 try{if(!DBH)throw new Error("Records are not reachable right now. Try again in a minute.");const r=cur.roll,ad=await DBH.doc("auth/"+r).get();if(!ad.exists)throw new Error("Your login record was not found. Ask the college office.");
  const a=ad.data();let priv;try{priv=await unlock(o,a)}catch(x){if(++fails>=5){lockUntil=Date.now()+30000;fails=0}throw new Error("Current password is wrong.")}
  fails=0;const ch=await TSPDC.studentPw({action:"challenge",roll:r}),nonce=await crypto.subtle.decrypt({name:"RSA-OAEP"},priv,ub(ch.ch)),na=await stRewrap(o,n,a);
  await TSPDC.studentPw({action:"change",roll:r,tok:ch.tok,nonce:b64(nonce),auth:na});
  logout();const m=$("#m");if(m){m.textContent="Password changed. Log in again with your new password.";m.className="ok"}
 }catch(x){pwMsg("cpw_m",String(x.message||x));if(b)b.disabled=false}}
async function stfPwChange(){const b=$("#fpw_b"),o=$v("fpw_o"),n=$v("fpw_n"),c=$v("fpw_c"),e=pwCheck(o,n,c);if(isAdmin)return pwMsg("fpw_m",ADM_PW_MSG);if(e)return pwMsg("fpw_m",e);
 b.disabled=true;pwMsg("fpw_m","Please wait…",true);
 try{await TSPDC.changeMyPassword(o,n);try{await audit("password changed",WHO,"","","self")}catch(x){}
  ["fpw_o","fpw_n","fpw_c"].forEach(i=>{const el=document.getElementById(i);if(el)el.value=""});pwMsg("fpw_m","Password changed. Use the new password next time you sign in.",true)}
 catch(x){pwMsg("fpw_m",/invalid login|invalid_credentials/i.test(String(x.message))?"Current password is wrong.":String(x.message||x))}
 finally{if(b)b.disabled=false}}
/* ===== Phase 2: student dashboard (attendance, library, results by semester) and configurable fine ===== */
var FINE;
async function fineLoad(){try{const d=await DBH.doc("config/fine").get();FINE=d.exists?(+d.data().perDay||0):0}catch(e){FINE=0}render()}
async function fineSave(){if(!isAdmin)return;const v=Number($v("fn"));if(!(v>=0)||v>1000)return say("Enter a fine per day between 0 and 1000.");try{const d=await DBH.doc("config/fine").get();await DBH.doc("config/fine").set({perDay:v,by:WHO,ts:Date.now()});await audit("fine rate changed","per day",d.exists?String(d.data().perDay):"",String(v),"library");FINE=v;say("Fine rate saved.",true)}catch(e){say("Could not save the fine rate.")}}
function ov(){const subs=[...new Set([...data.subs,...data.prac.map(x=>x.sub)])],rows=subs.map(sb=>{const l=sum(data.lec.filter(y=>y.sub==sb)),p=sum(data.prac.filter(y=>y.sub==sb)),a=l.a+p.a,c=l.c+p.c;return{sb,l,p,a,c,pc:pct(a,c)}}),f=x=>x.c?`${x.a}/${x.c} (${pct(x.a,x.c)}%)`:"—";
 return ovBase()+`<h3>Subject-wise attendance</h3><div class="card scroll"><table><tr><th>Subject</th><th>Lecture</th><th>Practical</th><th>Total absent</th><th>Overall</th></tr>${rows.map(r=>`<tr><td>${esc(r.sb)}</td><td>${f(r.l)}</td><td>${f(r.p)}</td><td>${r.c-r.a}</td><td style="color:${r.c&&r.pc<75?"var(--rd)":"inherit"}"><b>${r.c?r.pc+"%":"—"}</b>${r.c&&r.pc<75?" ⚠":""}</td></tr>`).join("")||"<tr><td colspan=5>No attendance recorded yet.</td></tr>"}</table></div><div class="mu">Attendance % = attended ÷ conducted × 100. Below 75% is marked. Open Calendar for day-by-day detail.</div>`}
function lib(){if(FINE===undefined){FINE=null;fineLoad()}const V=[...data.vis].sort((a,b)=>b.d-a.d),tot=V.reduce((a,v)=>a+v.mins,0),dn=s=>Date.parse(s+"T00:00:00Z"),od=b=>b.ret?0:Math.max(0,Math.round((dn(today())-dn(dkey(b.due)))/864e5)),B=[...data.books].sort((a,b)=>b.d-a.d),out=B.filter(b=>!b.ret),late=out.filter(b=>od(b)>0),fine=late.reduce((a,b)=>a+od(b)*(FINE||0),0);
 return `${seatHtml()}<h3>Library summary</h3><div class="card"><div class="row"><div>Time spent<br><b>${Math.floor(tot/60)}h ${tot%60}m</b></div><div>Visits<br><b>${V.length}</b></div><div>Books with you<br><b>${out.length}</b></div><div>Overdue<br><b style="color:${late.length?"var(--rd)":"inherit"}">${late.length}</b></div></div>${late.length?(FINE?`<div class="hint bad" role="alert">Estimated fine: ${rupee(fine)} (${rupee(FINE)} per overdue day). Please return the overdue book${late.length==1?"":"s"} to the library.</div>`:`<div class="hint bad" role="alert">You have overdue books. Please return them. The fine rate has not been set yet.</div>`):""}</div>
 <h3>Library visits</h3><div class="card scroll"><table><tr><th>Date</th><th>Entry</th><th>Exit</th><th>Duration</th></tr>${V.map(v=>`<tr><td>${fd(v.d)}</td><td>${ft(v.inn)}</td><td>${ft(v.out!=null?v.out:v.inn+v.mins)}</td><td>${esc(v.mins)} min</td></tr>`).join("")||"<tr><td colspan=4>No library visits recorded yet.</td></tr>"}</table></div>
 <h3>Books</h3><div class="card scroll"><table><tr><th>Book</th><th>Issued</th><th>Due</th><th>Status</th><th>Fine</th></tr>${B.map(b=>{const o=od(b);return `<tr><td>${esc(b.t)}</td><td>${fd(b.d)}</td><td>${fd(b.due)}</td><td class="${b.ret?"ok":o?"bad":"wn"}">${b.ret?"Returned"+(b.rd?" "+fdate(b.rd):""):o?"Overdue "+o+" day"+(o==1?"":"s"):"With you"}${b.rn?` <span class="mu">(renewed ${b.rn}×)</span>`:""}</td><td>${b.ret?(b.fine?rupee(b.fine)+(b.fp?" (paid)":" (unpaid)"):"—"):o&&FINE?rupee(o*FINE):"—"}</td></tr>`}).join("")||"<tr><td colspan=5>No books issued yet.</td></tr>"}</table></div>${libraryCatalogueStudentHtml()}`}
function resTab(){const L=data.res||[];if(!L.length)return `<h3>Results</h3><div class="card mu">No marks have been published for you yet.</div>`;
 const sk=e=>{const m=String(e).match(/sem(?:ester)?\.?\s*([ivx]+|\d+)/i);return m?"Semester "+(RM[m[1].toUpperCase()]||m[1]):"Other exams"},RM={I:1,II:2,III:3,IV:4,V:5,VI:6,VII:7,VIII:8,IX:9,X:10},ord=s=>s=="Other exams"?99:(+s.split(" ")[1]||RM[s.split(" ")[1]]||98),S={};L.forEach(x=>{const s=sk(x.exam);S[s]=S[s]||{};(S[s][x.exam]=S[s][x.exam]||[]).push(x)});
 return `<h3>Results and marks</h3>${Object.keys(S).sort((a,b)=>ord(a)-ord(b)).map(s=>{const all=Object.values(S[s]).flat(),t=all.reduce((a,x)=>a+x.marks,0),m=all.reduce((a,x)=>a+x.max,0);return `<h3>${esc(s)} <span class="tag">${pct(t,m)}% overall (${t} of ${m})</span></h3>${Object.entries(S[s]).map(([ex,r])=>{const et=r.reduce((a,x)=>a+x.marks,0),em=r.reduce((a,x)=>a+x.max,0);return `<div class="card scroll"><b>${esc(ex)}</b> <span class="tag">${pct(et,em)}%</span><table><tr><th>Subject</th><th>Marks</th><th>Out of</th><th>%</th></tr>${r.map(x=>`<tr><td>${esc(x.sub)}</td><td>${esc(x.marks)}</td><td>${esc(x.max)}</td><td><b style="color:${col(pct(x.marks,x.max))}">${pct(x.marks,x.max)}%</b></td></tr>`).join("")}</table></div>`}).join("")}`}).join("")}`}
/* ===== Phase 4: faculty attendance scope, librarian tools, notice approval workflow, role editing ===== */
const attAsg=()=>isAdmin?null:((ROLE&&ROLE.asg)||[]);
function attCourses(){const a=attAsg();return a?[...new Set(a.map(x=>x.c))].filter(c=>COURSES[c]):Object.keys(COURSES)}
function attSubs(c){const a=attAsg();return a?[...new Set(a.filter(x=>x.c==c).map(x=>x.s))].filter(s=>(COURSES[c]||[]).includes(s)):(COURSES[c]||[])}
function attGrp(A){const a=attAsg();if(!a)return"";const x=a.find(y=>y.c==A.course&&y.s==A.subject&&(y.y||y.m||y.d));return x?[x.y,x.m,x.d].filter(Boolean).join("-"):""}
function rlEdit(id){const s=(STF||[]).find(x=>x.id==id);if(!s)return;const set=(i,v)=>{const e=document.getElementById(i);if(e)e.value=v};set("rl_id",s.id);set("rl_n",s.name||"");set("rl_r",s.role);Object.keys(MODS).forEach(k=>{const c=document.getElementById("rl_m_"+k);if(c)c.checked=(s.mods||[]).includes(k)});set("rl_a",(s.asg||[]).map(a=>[a.c,a.s,a.y,a.m,a.d].join("|")).join("\n"));rlPre(s.role);scrollTo(0,0)}

/* ===== Digital Library Catalogue ===== */
var CAT={books:[],stock:[],loaded:false,bookReady:false,stockReady:false,loading:false,subs:[],error:"",msg:"",ok:false,editId:"",studentQ:"",studentFilter:"available",deskQ:"",draft:{title:"",author:"",subject:"",isbn:"",publisher:"",edition:"",shelf:"",totalCopies:"1",coverUrl:""}};
function catalogueWatch(){
 if(!DBH){CAT.error="The portal database is not connected. Reload after the connection is restored.";return}if(CAT.subs.length||CAT.loading)return;CAT.loading=true;CAT.error="";CAT.loaded=false;
 const changed=()=>{if(CAT.bookReady&&CAT.stockReady)CAT.loaded=true;CAT.loading=false;if(tab==="libd"||(tab==="me"&&sub==="lib"))render()};
 const fail=e=>{CAT.error="The book catalogue could not be loaded. Check the connection and reload.";CAT.loading=false;CAT.loaded=false;console.error("Library catalogue load failed:",e);if(tab==="libd"||(tab==="me"&&sub==="lib"))render()};
 try{const a=DBH.collection("library_catalogue").onSnapshot(s=>{CAT.books=(s.docs||[]).map(d=>Object.assign({id:d.id},d.data()||{})).sort((x,y)=>String(x.title||"").localeCompare(String(y.title||"")));CAT.bookReady=true;changed()},fail);
 const b=DBH.collection("library_stock").onSnapshot(s=>{CAT.stock=(s.docs||[]).map(d=>Object.assign({id:d.id},d.data()||{}));CAT.stockReady=true;changed()},fail);CAT.subs=[a,b].filter(x=>typeof x==="function")}catch(e){fail(e)}
}
function catalogueAll(){const stock=new Map((CAT.stock||[]).map(s=>[s.bookId||s.id,s]));return(CAT.books||[]).map(b=>{const s=stock.get(b.id)||{};return Object.assign({},b,{totalCopies:Math.max(0,Number(b.totalCopies)||0),issuedCopies:Math.max(0,Number(s.issuedCopies)||0),availableCopies:Math.max(0,Number(s.availableCopies)||0)})})}
function libraryCatalogueIssueOptions(){if(!CAT.loaded)return '<option value="">Loading book stock…</option>';const A=catalogueAll().filter(b=>b.availableCopies>0);return '<option value="">Select an available book</option>'+A.map(b=>'<option value="'+esc(b.id)+'">'+esc(b.title)+' · '+b.availableCopies+' available</option>').join("")+(A.length?"":'<option value="" disabled>No books currently available</option>')}
function libraryCatalogueStudentHtml(){
 catalogueWatch();if(!CAT.loaded)return '<h3>Library book availability</h3>'+(CAT.error?'<div class="hint bad" role="alert">'+esc(CAT.error)+'</div>':'<div class="skel-card" role="status" aria-label="Loading book catalogue"><div class="skel-line wide"></div><div class="skel-line mid"></div><div class="skel-row"><div class="skel-block"></div><div class="skel-block"></div><div class="skel-block"></div></div></div>');
 const A=catalogueAll(),q=CAT.studentQ.trim().toLowerCase(),all=A.filter(b=>!q||[b.title,b.author,b.subject,b.isbn,b.publisher,b.edition,b.shelf].some(v=>String(v||"").toLowerCase().includes(q))),R=all.filter(b=>CAT.studentFilter==="available"?b.availableCopies>0:CAT.studentFilter==="unavailable"?b.availableCopies===0:true);
 const total=A.reduce((n,b)=>n+b.totalCopies,0),available=A.reduce((n,b)=>n+b.availableCopies,0),issued=A.reduce((n,b)=>n+b.issuedCopies,0);
 const cards=R.map(b=>{const status=b.availableCopies<=0?"Currently issued out":b.availableCopies<=2?"Limited copies":"Available",color=b.availableCopies<=0?"var(--rd)":b.availableCopies<=2?"var(--wn)":"var(--ok)",cover=b.coverUrl?'<img src="'+esc(b.coverUrl)+'" alt="'+esc(b.title)+' cover" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">':'<span aria-hidden="true">📘</span>';
 return '<article class="library-book-card"><div class="library-book-cover">'+cover+'</div><div class="library-book-info"><b>'+esc(b.title)+'</b><div class="mu">'+esc(b.author||"Author not listed")+'</div>'+(b.subject?'<div class="mu">'+esc(b.subject)+'</div>':"")+'<div style="margin-top:7px"><span class="chip" style="color:'+color+'">'+status+'</span></div><div class="mu" style="margin-top:6px">Shelf: '+esc(b.shelf||"Not specified")+'</div><div class="library-stock-counts"><div><strong>'+b.totalCopies+'</strong><span>Total</span></div><div><strong>'+b.issuedCopies+'</strong><span>Issued</span></div><div><strong>'+b.availableCopies+'</strong><span>Available</span></div></div>'+(b.isbn?'<div class="mu" style="margin-top:7px">ISBN: '+esc(b.isbn)+'</div>':"")+'</div></article>'}).join("");
 return '<h3>Library book availability</h3><div class="mu">Search the college catalogue and check copies currently available. Stock refreshes automatically while this page is open.</div><div class="card"><div class="row"><div><div class="mu">Titles</div><b class="big">'+A.length+'</b></div><div><div class="mu">Available copies</div><b class="big ok">'+available+'</b></div><div><div class="mu">Issued copies</div><b class="big">'+issued+'</b></div><div><div class="mu">Total copies</div><b class="big">'+total+'</b></div></div></div><div class="library-catalogue-toolbar"><input aria-label="Search books" placeholder="Search title, author, subject or ISBN" value="'+esc(CAT.studentQ)+'" onchange="CAT.studentQ=this.value;render()"><select aria-label="Filter books" onchange="CAT.studentFilter=this.value;render()"><option value="available" '+(CAT.studentFilter==="available"?"selected":"")+'>Available now</option><option value="unavailable" '+(CAT.studentFilter==="unavailable"?"selected":"")+'>Currently issued out</option><option value="all" '+(CAT.studentFilter==="all"?"selected":"")+'>All books</option></select></div>'+(CAT.error?'<div class="hint bad" role="alert">'+esc(CAT.error)+'</div>':"")+'<div class="library-book-grid" style="margin-top:12px">'+(cards||'<div class="card mu">'+(A.length?"No books match this search or filter.":"The library catalogue has not been populated by the librarian yet.")+'</div>')+'</div><div class="mu" style="margin-top:8px">Availability is informational. Book issue and return are handled by the librarian at the library desk.</div>';
}
function libraryCatalogueResetForm(){CAT.editId="";CAT.draft={title:"",author:"",subject:"",isbn:"",publisher:"",edition:"",shelf:"",totalCopies:"1",coverUrl:""}}
function libraryCatalogueStartEdit(id){const b=(CAT.books||[]).find(x=>x.id===id);if(!b)return;CAT.editId=id;CAT.draft={title:b.title||"",author:b.author||"",subject:b.subject||"",isbn:b.isbn||"",publisher:b.publisher||"",edition:b.edition||"",shelf:b.shelf||"",totalCopies:String(b.totalCopies??1),coverUrl:b.coverUrl||""};CAT.msg="";CAT.ok=false;render()}
function libraryCatalogueSaveField(k,v){if(Object.prototype.hasOwnProperty.call(CAT.draft,k))CAT.draft[k]=v}
async function libraryCatalogueSave(){
 if(!can("lib")||(!isAdmin&&!DESK_OK))return;const d=CAT.draft,title=String(d.title||"").trim(),total=Number(d.totalCopies),cover=String(d.coverUrl||"").trim();
 if(title.length<2||title.length>180){CAT.msg="Book title must be between 2 and 180 characters.";CAT.ok=false;return render()}
 if(!Number.isInteger(total)||total<1||total>5000){CAT.msg="Total copies must be a whole number between 1 and 5000.";CAT.ok=false;return render()}
 if(cover&&!/^https:\/\/[^\s]+$/i.test(cover)){CAT.msg="Book cover URL must start with https://.";CAT.ok=false;return render()}
 const id=CAT.editId||("BK"+Date.now().toString(36)+Math.random().toString(36).slice(2,10)),editing=!!CAT.editId,item={title,author:String(d.author||"").trim(),subject:String(d.subject||"").trim(),isbn:String(d.isbn||"").trim(),publisher:String(d.publisher||"").trim(),edition:String(d.edition||"").trim(),shelf:String(d.shelf||"").trim(),totalCopies:total,coverUrl:cover};
 try{await DBH.doc("library_catalogue/"+id).set(item);await audit(editing?"library catalogue book updated":"library catalogue book added",title,editing?"existing book":"",total+" copies","library");libraryCatalogueResetForm();CAT.msg=editing?"Book details updated.":"Book added to the catalogue.";CAT.ok=true;CAT.loaded=false;CAT.bookReady=false;CAT.stockReady=false;CAT.loading=false;CAT.subs.forEach(u=>{try{u()}catch(e){}});CAT.subs=[];catalogueWatch();render()}
 catch(e){const m=String(e&&e.message||"");CAT.msg=m.includes("LIBRARY_TOTAL_CANNOT_BE_BELOW_ISSUED")?"Total copies cannot be lower than the number of books currently issued.":m.includes("LIBRARY_PERMISSION_DENIED")?"Only the administrator or an authorized librarian can change the catalogue.":"Could not save this book. Check the details and your library permissions.";CAT.ok=false;render()}
}
async function libraryCatalogueDelete(id){
 if(!can("lib")||(!isAdmin&&!DESK_OK))return;const b=(CAT.books||[]).find(x=>x.id===id);if(!b)return;if(!confirm('Delete "'+b.title+'" from the library catalogue?'))return;
 try{await DBH.doc("library_catalogue/"+id).delete();await audit("library catalogue book deleted",b.title,"catalogue book","deleted","library");CAT.msg="Book removed from the catalogue.";CAT.ok=true;CAT.loaded=false;CAT.bookReady=false;CAT.stockReady=false;CAT.loading=false;CAT.subs.forEach(u=>{try{u()}catch(e){}});CAT.subs=[];catalogueWatch();render()}
 catch(e){const m=String(e&&e.message||"");CAT.msg=m.includes("LIBRARY_BOOK_HAS_ISSUED_COPIES")?"This book cannot be deleted while any copies are issued. Record the returns first.":"Could not delete this book. Check the connection and permissions.";CAT.ok=false;render()}
}
function libraryCatalogueDeskHtml(){
 if(!can("lib")||(!isAdmin&&!DESK_OK))return "";catalogueWatch();if(!CAT.loaded)return '<h3>Digital Library Catalogue</h3>'+(CAT.error?'<div class="hint bad" role="alert">'+esc(CAT.error)+'</div>':'<div class="skel-card" role="status" aria-label="Loading catalogue management"><div class="skel-line wide"></div><div class="skel-line mid"></div><div class="skel-block"></div></div>');
 const A=catalogueAll(),q=CAT.deskQ.trim().toLowerCase(),R=A.filter(b=>!q||[b.title,b.author,b.subject,b.isbn,b.shelf].some(v=>String(v||"").toLowerCase().includes(q))),d=CAT.draft;
 const field=(k,label,type,attrs,wide)=>'<div class="library-form-field'+(wide?' library-form-wide':'')+'"><label for="cat_'+k+'">'+label+'</label><input id="cat_'+k+'" type="'+(type||"text")+'" value="'+esc(d[k]??"")+'" '+(attrs||"")+' oninput="libraryCatalogueSaveField(\''+k+'\',this.value)"></div>';
 const rows=R.map(b=>'<tr><td><b>'+esc(b.title)+'</b><div class="mu">'+esc(b.author||"")+(b.subject?" · "+esc(b.subject):"")+'</div></td><td>'+b.totalCopies+'</td><td>'+b.issuedCopies+'</td><td><b class="'+(b.availableCopies?"ok":"bad")+'">'+b.availableCopies+'</b></td><td><button class="btn g" style="margin:0" onclick="libraryCatalogueStartEdit('+jq(b.id)+')">Edit</button> <button class="btn g" style="margin:0" onclick="libraryCatalogueDelete('+jq(b.id)+')">Delete</button></td></tr>').join("");
 const total=A.reduce((n,b)=>n+b.totalCopies,0),available=A.reduce((n,b)=>n+b.availableCopies,0),issued=A.reduce((n,b)=>n+b.issuedCopies,0);
 return '<section class="card library-catalogue-admin" aria-labelledby="library-catalogue-admin-title"><h3 id="library-catalogue-admin-title" style="margin-top:0">Digital Library Catalogue</h3><div class="mu">Manage the college book inventory and monitor live stock. Students can view the catalogue; only the administrator and authorized librarian can manage it.</div>'+
 '<div class="library-admin-stats"><div><span>Book titles</span><b>'+A.length+'</b></div><div><span>Total copies</span><b>'+total+'</b></div><div><span>Available copies</span><b class="ok">'+available+'</b></div><div><span>Issued copies</span><b>'+issued+'</b></div></div>'+
 '<div class="library-catalogue-form card"><div class="library-form-heading"><div><b>'+(CAT.editId?"Edit book details":"Add a book")+'</b><div class="mu">'+(CAT.editId?"Update the selected book’s information.":"Enter the book details and the number of physical copies.")+'</div></div>'+(CAT.editId?'<span class="chip">Editing</span>':"")+'</div>'+
 '<div class="library-form-grid">'+field("title","Book title","text",'maxlength="180" required')+field("author","Author","text",'maxlength="120"')+field("subject","Subject / category","text",'maxlength="80"')+field("publisher","Publisher","text",'maxlength="120"')+field("edition","Edition","text",'maxlength="60"')+field("isbn","ISBN","text",'maxlength="30"')+field("shelf","Shelf / rack location","text",'maxlength="60"')+field("totalCopies","Total copies","number",'min="1" max="5000" step="1"')+field("coverUrl","Cover image URL (optional HTTPS)","url",'maxlength="1000" placeholder="https://..."',true)+'</div>'+
 '<div class="library-form-actions"><button class="btn" onclick="libraryCatalogueSave()">'+(CAT.editId?"Save book changes":"Add book to catalogue")+'</button>'+(CAT.editId?'<button class="btn g" onclick="libraryCatalogueResetForm();CAT.msg=\'\';render()">Cancel edit</button>':"")+'</div></div>'+
 (CAT.msg?'<div role="'+(CAT.ok?"status":"alert")+'" class="notification-enter '+(CAT.ok?"ok":"bad")+'">'+esc(CAT.msg)+'</div>':"")+
 '<div class="library-inventory-heading"><div><h3>Book inventory</h3><div class="mu">'+R.length+' of '+A.length+' titles shown</div></div></div>'+
 '<div class="library-catalogue-search"><label for="cat_search">Search catalogue</label><input id="cat_search" value="'+esc(CAT.deskQ)+'" placeholder="Search book, author, subject or ISBN" onchange="CAT.deskQ=this.value;render()"></div>'+
 '<div class="card scroll library-inventory-table"><table style="min-width:560px"><tr><th>Book</th><th>Total</th><th>Issued</th><th>Available</th><th>Manage</th></tr>'+(rows||'<tr><td colspan="5">'+(A.length?"No books match this search.":"No books have been added yet.")+'</td></tr>')+'</table></div><div class="mu" style="margin-top:9px">A book with issued copies cannot be deleted. Total stock cannot be reduced below the number already issued.</div></section>';
}

/* librarian */
var LF={s:"active",q:""};
async function libReturn(i){
 const old=LB&&LB.doc&&LB.doc.books&&LB.doc.books[i];if(!old)return say("That book record is no longer available. Reload the student.");
 if(!can("lib")||(!isAdmin&&!DESK_OK))return say("Only the authorized librarian can return books.");if(FINE==null)await fineLoad();
 const next=JSON.parse(JSON.stringify(LB.doc)),b=next.books[i];if(!b)return say("Book record not found. Reload the student.");
 const dn=s=>Date.parse(s+"T00:00:00Z");b.id=b.id||"L"+i;b.ret=true;b.rd=today();b.late=Math.max(0,Math.round((dn(b.rd)-dn(b.due))/864e5));b.fine=b.late*(FINE||0);b.by=wnm();b.at=Date.now();
 try{await DBH.doc("library/"+LB.roll).set(next);LB.doc=next;let vaultOk=true;try{await putVault(LB.roll,"b_"+b.id,LB.s.pub,{t:"b",id:b.id,title:b.t,d:b.d,due:b.due,ret:true,rd:b.rd,rn:b.rn||0,fine:b.fine,catalogId:b.catalogId||""})}catch(e){vaultOk=false}
 if(b.catalogId){const sd=await DBH.doc("library_stock/"+b.catalogId).get();if(sd.exists){const ns=CAT.stock.map(s=>(s.bookId||s.id)===b.catalogId?Object.assign({id:sd.id},sd.data()):s);if(!ns.some(s=>(s.bookId||s.id)===b.catalogId))ns.push(Object.assign({id:sd.id},sd.data()));CAT.stock=ns}}
 await audit("book returned",b.t,"issued","returned "+b.rd+(b.fine?", fine "+b.fine:""),"library");
 say(vaultOk?"Book marked as returned. Available stock has been updated.":"Book returned and stock updated, but the encrypted student copy did not sync. Ask the administrator to rebuild this student’s vault.",true);
 }catch(e){const m=String(e&&e.message||"");say(m.includes("LIBRARY_STOCK_OUT_OF_SYNC")?"The stock record needs administrator review. The return was not saved.":"Return was not saved. The book remains issued; reload the student record and try again.")}
}
function libRenew(i){const b=LB&&LB.doc.books[i];if(!b||b.ret)return say("This book is not with the student.");const n=Math.round(+prompt("Renew for how many days from today?","14"));if(!(n>=1&&n<=90))return say("Renewal not changed. Enter 1 to 90 days.");b.id=b.id||"L"+i;const o=b.due;b.due=addDays(today(),n);b.rn=(b.rn||0)+1;b.by=wnm();b.at=Date.now();libSave("Saved: renewed until "+b.due+".",()=>putVault(LB.roll,"b_"+b.id,LB.s.pub,{t:"b",id:b.id,title:b.t,d:b.d,due:b.due,ret:false,rn:b.rn}),"book renewed",b.t,"due "+o,"due "+b.due)}

/* notices: faculty drafts, admin approves, rejects or requests changes */
var MYP=null,PPE=null;
const PST={pending:"Waiting for approval",approved:"Approved and published",rejected:"Rejected",changes:"Changes requested"};
async function ppLoad(){if(!staff)return;try{MYP=(await DBH.collection("proposals").where("by","==",WHO).get()).docs.map(d=>d.data()).sort((a,b)=>b.ts-a.ts)}catch(e){MYP=[]}render()}
function ppEdit(id){PPE=id;render();scrollTo(0,0)}
function post(){if(!(staff&&ROLE&&ROLE.role=="faculty")&&!isAdmin)return gate();const e=(PPE&&(MYP||[]).find(x=>x.id==PPE))||{},so=(arr,v)=>arr.map(([k,l])=>`<option value="${k}" ${v==k?"selected":""}>${l}</option>`).join("");
 return `<h2>${PPE?"Edit and resubmit":"Post a notice or extra lecture"}</h2><div class="hint">Your post goes to the administrator. Students see it only after approval.</div><div class="card"><div class="row"><div><label for="pp_t">Type</label><select id="pp_t">${so([["extra","Extra lecture"],["cancel","Cancelled"],["time","Time change"],["notice","Notice"]],e.type)}</select></div><div><label for="pp_c">Course</label><select id="pp_c"><option>All</option>${Object.keys(COURSES).map(c=>`<option ${e.course==c?"selected":""}>${esc(c)}</option>`).join("")}</select></div></div><label for="pp_h">Title</label><input id="pp_h" maxlength="120" value="${esc(e.title||"")}"><label for="pp_d">Details (date, time, room)</label><textarea id="pp_d" rows="3">${esc(e.detail||"")}</textarea><button class="btn" onclick="ppSend()">${PPE?"Resubmit for approval":"Send for approval"}</button>${PPE?` <button class="btn g" onclick="PPE=null;render()">Cancel edit</button>`:""}</div>${smHt()}
 <h3>My submissions</h3><button class="btn g" onclick="ppLoad()">${MYP?"Refresh":"Show my submissions"}</button>${(MYP||[]).map(p=>`<div class="card"><b>${esc(p.title)}</b> <span class="tag">${esc(PST[p.st]||p.st)}</span><div class="mu">${esc(p.course)} · ${tstamp(p.ts)}</div>${p.note?`<div class="mu">Administrator: ${esc(p.note)}</div>`:""}${p.st=="changes"?`<button class="btn g" onclick="ppEdit(${jq(p.id)})">Edit and resubmit</button>`:""}</div>`).join("")}`}
async function ppSend(){if(!staff)return;const h=$v("pp_h").trim(),d=$v("pp_d").trim().slice(0,500);if(!h||h.length>120)return say("Enter a title of up to 120 characters.");try{const id=PPE||uid();await DBH.doc("proposals/"+id).set({id,ts:Date.now(),by:WHO,nm:wnm(),type:$v("pp_t"),course:$v("pp_c"),title:h,detail:d,st:"pending",note:""});await audit(PPE?"notice resubmitted":"notice proposed",h,"","pending","notices");PPE=null;await ppLoad();say("Sent to the administrator for approval.",true)}catch(e){say("Could not send.")}}
function adminAp(){return `<h2>Faculty notices awaiting approval</h2><button class="btn g" onclick="apLoad()">Load pending</button>${(PRP||[]).map(p=>`<div class="card"><b>${esc(p.title)}</b> <span class="tag">${esc((TYPES[p.type]||TYPES.notice)[0])}</span> <span class="tag">${esc(p.course)}</span><div class="mu">${esc(p.detail)}</div><div class="mu">From ${esc(p.nm)} · ${tstamp(p.ts)}</div><button class="btn" onclick="apDo(${jq(p.id)},'approved')">Approve and publish</button> <button class="btn g" onclick="apDo(${jq(p.id)},'changes')">Request changes</button> <button class="btn g" onclick="apDo(${jq(p.id)},'rejected')">Reject</button></div>`).join("")||"<div class='card mu'>Nothing pending. Press Load pending.</div>"}${smHt()}`}
async function apDo(id,st){if(!isAdmin)return;const p=(PRP||[]).find(x=>x.id==id);if(!p)return;let note="";if(st!="approved"){note=(prompt(st=="changes"?"What should the faculty change?":"Reason for rejecting (shown to the faculty)","")||"").trim().slice(0,300);if(!note)return say("A short note is required.")}try{if(st=="approved")await addUpdate({type:p.type,course:p.course,title:p.title,detail:p.detail+" (by "+p.nm+")"});await DBH.doc("proposals/"+id).update({st,note,rv:WHO,rt:Date.now()});await audit("notice "+st,p.title,"pending",st,"notices");PRP=PRP.filter(x=>x.id!=id);say(st=="approved"?"Published to students.":"Sent back to the faculty.",true)}catch(e){say("Could not complete.")}}
/* ===== Phase 5: fee ledger with verification and corrections, audit history filters, library report ===== */
var FL=null,FF={q:"",c:"All",t:"All",s:"all"},AUF={m:"All",q:"",f:"",o:""},LRP=null;
const feV=e=>{const{corr,...r}=e;return{t:"f",...r}};
async function flLoad(){if(!isAdmin)return;try{const st=(await DBH.collection("students").get()).docs.map(d=>d.data()),F={};(await DBH.collection("fees").get()).docs.forEach(d=>{F[d.id]=d.data().items||{}});FL={st,F}}catch(e){FL={st:[],F:{}}}render()}
function flCalc(){const X=FF,q=X.q.toLowerCase(),rows=[],pay=[],C={};FL.st.forEach(u=>{const it=Object.values(FL.F[u.roll]||{}).filter(x=>X.t=="All"||x.term==X.t),due=it.filter(x=>x.kind=="charge").reduce((a,x)=>a+x.amount,0),paid=it.filter(x=>x.kind!="charge").reduce((a,x)=>a+x.amount,0),pend=Math.max(0,Math.round((due-paid)*100)/100),stt=due==0?"nodue":pend>0?"pending":"paid";
 if((X.c!="All"&&u.course!=X.c)||(q&&!(u.roll+" "+u.name).toLowerCase().includes(q))||(X.s!="all"&&X.s!=stt))return;rows.push({r:u.roll,n:u.name,c:u.course,due,paid,pend,stt});const c=C[u.course]=C[u.course]||{n:0,due:0,paid:0,pend:0,un:0};c.n++;c.due+=due;c.paid+=paid;c.pend+=pend;it.filter(x=>x.kind=="payment").forEach(x=>{pay.push({...x,r:u.roll,n:u.name});if(!x.vf)c.un++})});
 pay.sort((a,b)=>a.date<b.date?1:-1);return{rows,pay,C}}
function adminFlBase(){if(!FL)return `<h2>Fee ledger</h2><button class="btn g" onclick="flLoad()">Load fee records</button><div class="card mu">Press Load fee records.</div>${smHt()}`;
 const K=flCalc(),cs=[...new Set(FL.st.map(u=>u.course))].sort(),ts=[...new Set(Object.values(FL.F).flatMap(m=>Object.values(m).map(x=>x.term)))].sort(),o=(v,c,l)=>`<option value="${esc(v)}" ${c==v?"selected":""}>${esc(l||v)}</option>`,T=Object.values(K.C).reduce((a,c)=>({due:a.due+c.due,paid:a.paid+c.paid,pend:a.pend+c.pend}),{due:0,paid:0,pend:0});
 return `<h2>Fee ledger</h2><button class="btn g" onclick="flLoad()">Reload</button> <button class="btn g" onclick="flCsv()">Download CSV</button>
 <div class="card"><div class="row"><div><label for="ff_q">Search roll or name</label><input id="ff_q" value="${esc(FF.q)}" onchange="FF.q=this.value;render()"></div><div><label for="ff_c">Course</label><select id="ff_c" onchange="FF.c=this.value;render()">${o("All",FF.c)}${cs.map(c=>o(c,FF.c)).join("")}</select></div><div><label for="ff_t">Term or semester</label><select id="ff_t" onchange="FF.t=this.value;render()">${o("All",FF.t)}${ts.map(c=>o(c,FF.t)).join("")}</select></div><div><label for="ff_s">Status</label><select id="ff_s" onchange="FF.s=this.value;render()">${o("all",FF.s,"All")}${o("pending",FF.s,"Pending")}${o("paid",FF.s,"Paid")}${o("nodue",FF.s,"No dues")}</select></div></div></div>
 <div class="row"><div class="card"><div class="mu">Total due</div><b style="font-size:24px">${rupee(T.due)}</b></div><div class="card"><div class="mu">Paid or waived</div><b class="ok" style="font-size:24px">${rupee(T.paid)}</b></div><div class="card"><div class="mu">Pending</div><b class="bad" style="font-size:24px">${rupee(T.pend)}</b></div></div>
 <h3>Course-wise collection</h3><div class="card scroll"><table><tr><th>Course</th><th>Students</th><th>Due</th><th>Paid or waived</th><th>Pending</th><th>Collected</th><th>Unverified payments</th></tr>${Object.entries(K.C).map(([c,x])=>`<tr><td>${esc(c)}</td><td>${x.n}</td><td>${rupee(x.due)}</td><td>${rupee(x.paid)}</td><td>${rupee(x.pend)}</td><td><b>${x.due?pct(x.paid,x.due)+"%":"—"}</b></td><td>${x.un}</td></tr>`).join("")||"<tr><td colspan=7>No records.</td></tr>"}</table></div>
 <h3>Students (${K.rows.length})</h3><div class="card scroll"><table><tr><th>Roll</th><th>Name</th><th>Course</th><th>Due</th><th>Paid</th><th>Status</th></tr>${K.rows.map(x=>`<tr><td>${esc(x.r)}</td><td>${esc(x.n)}</td><td>${esc(x.c)}</td><td>${rupee(x.due)}</td><td>${rupee(x.paid)}</td><td style="color:${x.stt=="pending"?"var(--rd)":x.stt=="paid"?"var(--ok)":"inherit"}"><b>${x.stt=="pending"?"Pending "+rupee(x.pend):x.stt=="paid"?"Paid":"No dues"}</b></td></tr>`).join("")||"<tr><td colspan=6>No students match.</td></tr>"}</table></div>
 <h3>Payment records (${K.pay.length}${K.pay.length>100?", latest 100 shown":""})</h3><div class="card scroll"><table><tr><th>Date</th><th>Student</th><th>Term</th><th>Amount</th><th>Mode</th><th>Transaction ID</th><th>Status</th><th></th></tr>${K.pay.slice(0,100).map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.r)}<div class="mu">${esc(x.n)}</div></td><td>${esc(x.term)}</td><td><b>${rupee(x.amount)}</b></td><td>${esc(x.mode||"")}</td><td>${esc(x.ref||"")}</td><td>${x.vf?`<span class="ok">Verified</span><div class="mu">${esc(x.vf.nm||"")}</div>`:`<span class="wn">Not verified</span>`}${x.corr?`<div class="mu" title="${esc(x.corr[x.corr.length-1].why)}">Corrected ${x.corr.length}×</div>`:""}</td><td>${x.vf?"":`<button class="btn g" style="margin:0" onclick="flVerify(${jq(x.r)},${jq(x.id)})">Verify</button> `}<button class="btn g" style="margin:0" onclick="flCorrect(${jq(x.r)},${jq(x.id)})">Correct</button></td></tr>`).join("")||"<tr><td colspan=8>No payments match.</td></tr>"}</table></div><div class="mu">Verify means the office has matched the payment with the receipt or bank record. Automatic UPI verification needs the college backend.</div>${smHt()}`}
async function flVerify(r,id){if(!isAdmin)return;try{const ref=DBH.doc("fees/"+r),d=await ref.get(),it=(d.exists&&d.data().items)||{},e=it[id],u=FL.st.find(x=>x.roll==r);if(!e||!u)return say("Record not found. Reload.");e.vf={by:WHO,nm:wnm(),ts:Date.now()};await ref.set({items:it});await putVault(r,"f_"+id,u.pub,feV(e));FL.F[r]=it;await audit("payment verified",r+" · "+(e.ref||""),"not verified","verified","fees");say("Payment verified.",true)}catch(x){say("Could not verify.")}}
async function flCorrect(r,id){if(!isAdmin)return;const cur=(FL.F[r]||{})[id];if(!cur)return;const am=prompt("Amount (₹)",cur.amount),dt=am&&prompt("Date (YYYY-MM-DD)",cur.date),rf=dt&&(cur.kind=="payment"?prompt("Receipt or transaction ID",cur.ref||""):""),why=rf!=null&&dt&&prompt("Reason for the correction (required)","");
 if(!why||!why.trim())return say("Correction cancelled. A reason is required.");const a=Math.round(Number(am)*100)/100;if(!(a>0&&a<=1e7)||!/^\d{4}-\d{2}-\d{2}$/.test(dt)||(cur.kind=="payment"&&!rf.trim()))return say("Correction not saved. Check the amount, date and receipt number.");
 try{const ref=DBH.doc("fees/"+r),d=await ref.get(),it=(d.exists&&d.data().items)||{},e=it[id],u=FL.st.find(x=>x.roll==r);if(!e||!u)return say("Record not found. Reload.");if(e.kind=="payment"&&Object.values(it).some(x=>x.id!=id&&x.kind=="payment"&&x.ref==rf.trim()))return say("That receipt number is already used for this student.");
  const old={amount:e.amount,date:e.date,ref:e.ref||""};e.amount=a;e.date=dt;if(e.kind=="payment")e.ref=rf.trim();delete e.vf;e.corr=[...(e.corr||[]),{by:WHO,nm:wnm(),ts:Date.now(),why:why.trim().slice(0,200),old}];await ref.set({items:it});await putVault(r,"f_"+id,u.pub,feV(e));FL.F[r]=it;await audit("fee corrected",r+" · "+why.trim().slice(0,80),JSON.stringify(old),JSON.stringify({amount:a,date:dt,ref:e.ref||""}),"fees");say("Correction saved and logged. The payment needs verifying again.",true)}catch(x){say("Could not save the correction.")}}
function flCsv(){const K=flCalc();saveCsv("fee-ledger",[["Roll","Name","Course","Due","Paid or waived","Pending","Status"],...K.rows.map(x=>[x.r,x.n,x.c,x.due,x.paid,x.pend,x.stt])]).then(()=>say("Report ready.",true)).catch(e=>say(e.message||"Could not create the report."))}
/* audit history with filters */
async function auLoad(){try{AUL=(await DBH.collection("audit").orderBy("ts","desc").limit(300).get()).docs.map(d=>d.data())}catch(e){AUL=[]}render()}
function auRows(){const q=AUF.q.toLowerCase();return AUL.filter(x=>(AUF.m=="All"||x.mod==AUF.m)&&(!q||[x.nm,x.a,x.d,x.o,x.n].some(v=>String(v||"").toLowerCase().includes(q)))&&(!AUF.f||dkey(new Date(x.ts))>=AUF.f)&&(!AUF.o||dkey(new Date(x.ts))<=AUF.o))}
function adminAu(){const R=auRows(),ms=[...new Set(AUL.map(x=>x.mod||"").filter(Boolean))].sort();return `<h2>Audit history</h2><div class="mu">Latest 300 actions.</div><button class="btn g" onclick="auLoad()">${AUL.length?"Reload":"Load"}</button> <button class="btn g" onclick="auCsv()">Download CSV</button><div class="card"><div class="row"><div><label for="au_m">Module</label><select id="au_m" onchange="AUF.m=this.value;render()"><option>All</option>${ms.map(m=>`<option ${AUF.m==m?"selected":""}>${esc(m)}</option>`).join("")}</select></div><div><label for="au_q">Search</label><input id="au_q" value="${esc(AUF.q)}" onchange="AUF.q=this.value;render()"></div><div><label for="au_f">From</label><input id="au_f" type="date" value="${AUF.f}" onchange="AUF.f=this.value;render()"></div><div><label for="au_o">To</label><input id="au_o" type="date" value="${AUF.o}" onchange="AUF.o=this.value;render()"></div></div></div><h3>${R.length} entr${R.length==1?"y":"ies"}</h3><div class="card scroll"><table><tr><th>When</th><th>Who</th><th>Module</th><th>Action</th><th>Before → After</th></tr>${R.map(x=>`<tr><td>${tstamp(x.ts)}</td><td>${esc(x.nm||String(x.who).slice(0,10))}<div class="mu">${esc(x.role||"")}</div></td><td>${esc(x.mod||"")}</td><td>${esc(x.a)}<div class="mu">${esc(x.d)}</div></td><td>${x.o||x.n?esc(x.o)+" → "+esc(x.n):""}</td></tr>`).join("")||"<tr><td colspan=5>No entries. Press Load or change the filters.</td></tr>"}</table></div>${smHt()}`}
function auCsv(){saveCsv("audit-history",[["When","Who","Role","Module","Action","Details","Before","After"],...auRows().map(x=>[new Date(x.ts).toISOString(),x.nm||x.who,x.role||"",x.mod||"",x.a,x.d||"",x.o||"",x.n||""])]).then(()=>say("Report ready.",true)).catch(e=>say(e.message||"Could not create the report."))}
/* library report */
async function lrLoad(){if(!isAdmin)return;const E={v:0,m:0,iss:0,ret:0,out:0,od:0,fine:0};try{const st={},C={},S=[],K={...E},dn=s=>Date.parse(s+"T00:00:00Z"),T=dn(today());(await DBH.collection("students").get()).docs.forEach(d=>{const u=d.data();st[u.roll]=u});
 (await DBH.collection("library").get()).docs.forEach(d=>{const u=st[d.id]||{},c=u.course||"Unknown",o=C[c]=C[c]||{...E},L=d.data(),vs=L.visits||[],m=vs.reduce((a,v)=>a+v.mins,0);o.v+=vs.length;o.m+=m;K.v+=vs.length;K.m+=m;S.push({r:d.id,n:u.name||"",c,m,v:vs.length});(L.books||[]).forEach(b=>{K.iss++;o.iss++;if(b.ret){K.ret++;o.ret++;o.fine+=b.fine||0;K.fine+=b.fine||0}else{K.out++;o.out++;if(dn(b.due)<T){K.od++;o.od++}}})});LRP={K,C,top:S.sort((a,b)=>b.m-a.m).slice(0,5)}}catch(e){LRP={K:E,C:{},top:[]}}render()}
function adminLr(){if(!LRP)return `<h2>Library report</h2><button class="btn g" onclick="lrLoad()">Load library data</button><div class="card mu">Press Load library data.</div>`;const K=LRP.K,hm=m=>Math.floor(m/60)+"h "+(m%60)+"m",card=(l,v,c)=>`<div class="card"><div class="mu">${l}</div><b style="font-size:22px;color:${c||"inherit"}">${v}</b></div>`;
 return `<h2>Library report</h2><button class="btn g" onclick="lrLoad()">Reload</button><div class="row">${card("Visits",K.v)}${card("Library time",hm(K.m))}${card("Average visit",K.v?Math.round(K.m/K.v)+" min":"—")}</div><div class="row">${card("Books issued",K.iss)}${card("Returned",K.ret)}${card("Still out",K.out)}${card("Overdue now",K.od,K.od?"var(--rd)":"")}</div>${card("Fine recorded on returned books",rupee(K.fine))}<div class="mu">Fine on books still out is not included until they are returned.</div>
 <h3>Course-wise</h3><div class="card scroll"><table><tr><th>Course</th><th>Visits</th><th>Time</th><th>Issued</th><th>Out</th><th>Overdue</th><th>Fine recorded</th></tr>${Object.entries(LRP.C).map(([c,x])=>`<tr><td>${esc(c)}</td><td>${x.v}</td><td>${hm(x.m)}</td><td>${x.iss}</td><td>${x.out}</td><td style="color:${x.od?"var(--rd)":"inherit"}">${x.od}</td><td>${rupee(x.fine)}</td></tr>`).join("")||"<tr><td colspan=7>No library records yet.</td></tr>"}</table></div>
 <h3>Most library time</h3><div class="card scroll"><table><tr><th>Roll</th><th>Name</th><th>Course</th><th>Visits</th><th>Time</th></tr>${LRP.top.map(x=>`<tr><td>${esc(x.r)}</td><td>${esc(x.n)}</td><td>${esc(x.c)}</td><td>${x.v}</td><td>${hm(x.m)}</td></tr>`).join("")||"<tr><td colspan=5>No visits yet.</td></tr>"}</table></div>`}
/* ===== Phase 6: timetable by semester and batch, fine paid, fee due corrections, loading states, label fixes ===== */
const semN=s=>{s=String(s||"").trim();const m=s.match(/([ivx]+|\d+)\s*$/i)||s.match(/([ivx]+|\d+)/i);if(!m)return"";const v=m[1].toUpperCase(),R={I:1,II:2,III:3,IV:4,V:5,VI:6,VII:7,VIII:8,IX:9,X:10};return String(+v||R[v]||"")};
async function clsSave(){if(!isAdmin)return;const L=$v("rl_c").split("\n").map(l=>l.split(",").map(x=>x.trim())).filter(p=>p[0]);let n=0;try{for(const p of L){const r=p[0].toUpperCase(),ref=DBH.doc("students/"+r),sd=await ref.get();if(!sd.exists)throw new Error("No student "+r);const cls={y:p[1]||"",m:p[2]||"",d:p[3]||"",b:p[4]||""};await ref.update({cls});await putVault(r,"cls",sd.data().pub,{t:"c",...cls});n++}await audit("student class set",n+" student(s)","","","roles");say("Saved "+n+" student class record(s).",true)}catch(e){say((e.message||"Could not save")+" (saved "+n+").")}}
async function rebuildCls(r,pub){const d=await DBH.doc("students/"+r).get();if(d.exists&&d.data().cls)await putVault(r,"cls",pub,{t:"c",...d.data().cls})}
function tt(){if(!inside())return needLogin("Timetables");if(!cur)return ttBase();window.tc=cur.course;const k=CFG.courses[cur.course],cl=data.cls||{}; if(!k)return `<h2>My timetable</h2><div class="card">Your course timetable has not been published yet.</div>`;
 if(k.sem&&cl.m&&semN(k.sem)!==semN(cl.m))return `<h2>My timetable</h2><div class="card">The published timetable is for semester ${esc(k.sem)}. The timetable for your semester (${esc(cl.m)}) has not been published yet.</div>`;
 const b=String(cl.b||"").replace(/^batch\s*/i,"").trim(),re=b?new RegExp("(batch\s*|\\()"+b.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\b","i"):null,old=k.prac;let h;
 try{if(re)k.prac=old.filter(r=>!/batch/i.test(r.join(" "))||re.test(r.join(" ")));h=ttBase().replace(/<label>Course<\/label><select[\s\S]*?<\/select>/,"")}finally{k.prac=old}
 const tag=[cur.course,cl.y,cl.m&&"Semester "+cl.m,b&&"Batch "+b].filter(Boolean).join(" · ");return h.replace("<h2>Timetables</h2>",`<h2>My timetable</h2><div class="mu">${esc(tag)}</div>`)}
async function fpay(r,id){if(!can("lib")||(!isAdmin&&!DESK_OK))return;try{const sd=await DBH.doc("students/"+r).get(),ref=DBH.doc("library/"+r),ld=await ref.get();if(!sd.exists||!ld.exists)return say("Record not found.");const L=ld.data(),bs=L.books||[],b=bs.find((x,j)=>(x.id||"L"+j)==id);if(!b||!b.ret||!b.fine)return say("There is no fine to mark on this book.");if(b.fp)return say("Already marked as paid.");b.id=b.id||id;b.fp=true;b.fpd=today();b.fpb=wnm();await ref.set(L);await putVault(r,"b_"+b.id,sd.data().pub,{t:"b",id:b.id,title:b.t,d:b.d,due:b.due,ret:true,rd:b.rd||"",rn:b.rn||0,fine:b.fine,fp:true});await audit("fine paid",r+" · "+b.t,"unpaid","paid "+rupee(b.fine),"library");const x=(LIS||[]).find(q=>q.r==r&&q.id==id);if(x)x.fp=true;say("Fine marked as paid.",true)}catch(e){say("Could not save.")}}
async function libIssuedLoad(){if(!can("lib")||(!isAdmin&&!DESK_OK))return;try{if(FINE==null)await fineLoad();const st={},dn=s=>Date.parse(s+"T00:00:00Z"),T=dn(today()),dd=(a,b)=>Math.max(0,Math.round((a-b)/864e5)),rows=[];(await DBH.collection("students").get()).docs.forEach(d=>{const u=d.data();st[u.roll]=u});(await DBH.collection("library").get()).docs.forEach(d=>{const u=st[d.id]||{};(d.data().books||[]).forEach((b,i)=>{const late=b.ret?(b.late||0):dd(T,dn(b.due));rows.push({id:b.id||"L"+i,fp:!!b.fp,t:b.t,n:u.name||"",r:d.id,c:u.course||"",d:b.d,due:b.due,ret:!!b.ret,rd:b.rd||"",rn:b.rn||0,days:b.ret&&b.rd?dd(dn(b.rd),dn(b.d)):dd(T,dn(b.d)),late,fine:b.ret?(b.fine||0):late*(FINE||0)})})});rows.sort((a,b)=>b.late-a.late);LIS=rows}catch(e){LIS=[]}render()}
function libIssuedHtml(){const F=LF,q=F.q.toLowerCase(),R=(LIS||[]).filter(x=>(F.s=="all"||(F.s=="active"&&!x.ret)||(F.s=="overdue"&&!x.ret&&x.late>0)||(F.s=="returned"&&x.ret))&&(!q||[x.t,x.n,x.r,x.c].some(v=>String(v).toLowerCase().includes(q)))),tf=R.reduce((a,x)=>a+x.fine,0),o=(v,l)=>`<option value="${v}" ${F.s==v?"selected":""}>${l}</option>`;
 return `${isAdmin?`<div class="card"><label for="fn">Fine per overdue day (₹)</label><input id="fn" type="number" min="0" max="1000" value="${FINE||""}"><button class="btn g" onclick="fineSave()">Save fine rate</button></div>`:""}<button class="btn g" onclick="libIssuedLoad()">${LIS?"Reload":"Show"} all book records</button>${LIS?`<div class="card"><div class="row"><div><label for="lf_s">Show</label><select id="lf_s" onchange="LF.s=this.value;render()">${o("active","Issued, not returned")}${o("overdue","Overdue")}${o("returned","Returned")}${o("all","All records")}</select></div><div><label for="lf_q">Search book, student, roll or course</label><input id="lf_q" value="${esc(F.q)}" onchange="LF.q=this.value;render()"></div></div></div><h3>${R.length} book record${R.length==1?"":"s"}</h3><div class="mu">${FINE?"Fine: "+rupee(FINE)+" per day after the due date.":"Fine rate is not set. The administrator can set it above."} Fine total shown: ${rupee(tf)}</div><div class="card scroll"><table><tr><th>Book</th><th>Student</th><th>Roll</th><th>Course</th><th>Issued</th><th>Due</th><th>Returned / days out</th><th>Fine</th></tr>${R.map(x=>`<tr><td>${esc(x.t)}${x.rn?` <span class="mu">(renewed ${x.rn}×)</span>`:""}</td><td>${esc(x.n)}</td><td>${esc(x.r)}</td><td>${esc(x.c)}</td><td>${esc(x.d)}</td><td>${esc(x.due)}</td><td>${x.ret?"Returned "+esc(x.rd):x.days+" days"+(x.late?` <b style="color:var(--rd)">(${x.late} overdue)</b>`:"")}</td><td style="color:${x.fine&&!x.fp?"var(--rd)":"inherit"}"><b>${x.fine?rupee(x.fine):"—"}</b>${x.ret&&x.fine?(x.fp?` <span class="ok">paid</span>`:` <button class="btn g" style="margin:0 0 0 6px;padding:2px 8px" onclick="fpay(${jq(x.r)},${jq(x.id)})">Mark paid</button>`):""}</td></tr>`).join("")||"<tr><td colspan=8>No records match.</td></tr>"}</table></div>`:""}`}
function adminFl(){const h=adminFlBase();if(!FL)return h;const K=flCalc(),S=new Set(K.rows.map(x=>x.r)),oth=[];FL.st.forEach(u=>{if(!S.has(u.roll))return;Object.values(FL.F[u.roll]||{}).forEach(x=>{if(x.kind!="payment"&&(FF.t=="All"||x.term==FF.t))oth.push({...x,r:u.roll,n:u.name})})});oth.sort((a,b)=>a.date<b.date?1:-1);
 return h+`<h3>Fee dues and waivers (${oth.length}${oth.length>100?", latest 100 shown":""})</h3><div class="card scroll"><table><tr><th>Date</th><th>Student</th><th>Term</th><th>Entry</th><th>Amount</th><th>Note</th><th></th></tr>${oth.slice(0,100).map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.r)}<div class="mu">${esc(x.n)}</div></td><td>${esc(x.term)}</td><td>${x.kind=="charge"?"Due":"Waiver"}</td><td><b>${rupee(x.amount)}</b>${x.corr?`<div class="mu" title="${esc(x.corr[x.corr.length-1].why)}">Corrected ${x.corr.length}×</div>`:""}</td><td>${esc(x.note||"")}</td><td><button class="btn g" style="margin:0" onclick="flCorrect(${jq(x.r)},${jq(x.id)})">Correct</button></td></tr>`).join("")||"<tr><td colspan=7>No dues or waivers match.</td></tr>"}</table></div>`}
/* loading states for every loader, and label-to-field links for screen readers */
["flLoad","insLoad","lrLoad","auLoad","libIssuedLoad","apLoad","rlLoad","ppLoad","jfLoad","libLoad","spLoad"].forEach(n=>{const f=window[n];if(typeof f!="function")return;window[n]=async function(...a){smsg="Loading…";smok=true;render();try{return await f.apply(this,a)}finally{if(smsg=="Loading…")smsg="";render()}}});
function tspdcFormSnapshot(root){
 if(!root)return [];
 return Array.from(root.querySelectorAll("input,textarea,select")).map(function(el,index){
  return {id:el.id||"",name:el.name||"",index:index,tag:el.tagName,type:el.type||"",value:el.value,checked:!!el.checked,selected:el.tagName==="SELECT"?Array.from(el.options).map(function(o){return !!o.selected}):null};
 });
}
function tspdcHasValidationError(root){
 if(!root)return false;
 return Array.from(root.querySelectorAll(".bad,[role=alert],.form-error,[aria-invalid=true]")).some(function(el){
  const t=String(el.textContent||"").trim();
  return !!t && !/^(error|invalid)$/i.test(t);
 });
}
function tspdcRestoreFormAfterError(root,snapshot){
 if(!root||!snapshot||!snapshot.length)return;
 const fields=Array.from(root.querySelectorAll("input,textarea,select"));
 snapshot.forEach(function(v){
  let el=v.id?document.getElementById(v.id):null;
  if(!el||!root.contains(el))el=fields[v.index];
  if(!el||el.tagName!==v.tag||el.type==="file")return;
  try{
   if(el.tagName==="SELECT"){
    if(v.selected&&v.selected.length===el.options.length)v.selected.forEach(function(on,i){el.options[i].selected=on});
    else el.value=v.value;
   }else if(el.type==="checkbox"||el.type==="radio")el.checked=v.checked;
   else el.value=v.value;
  }catch(e){}
 });
 const msg=Array.from(root.querySelectorAll(".bad,[role=alert],.form-error")).map(function(el){return String(el.textContent||"")}).join(" ");
 const rules=[
  {re:/(student\s*id|roll|student|no student|record not found)/i,id:/(^r$|_r$|roll|student.?id)/i},
  {re:/date/i,id:/(date|_d$)/i},
  {re:/time/i,id:/(time|^vi$|^vo$)/i},
  {re:/(amount|marks|maximum)/i,id:/(amount|_a$|^mm$|^mx$)/i},
  {re:/course/i,id:/(course|^sc$)/i},
  {re:/name/i,id:/(name|^sn$)/i}
 ];
 let marked=false;
 rules.forEach(function(rule){
  if(!rule.re.test(msg))return;
  const el=fields.find(function(x){return rule.id.test(x.id||"")});
  if(el){el.classList.add("tspdc-invalid");el.setAttribute("aria-invalid","true");marked=true}
 });
 if(!marked&&fields.length&&msg.trim()){
  const first=fields.find(function(x){return !x.disabled&&x.type!=="hidden"});
  if(first){first.classList.add("tspdc-invalid");first.setAttribute("aria-invalid","true")}
 }
}
var _aid=0;const a11y=()=>{document.querySelectorAll("label:not([for])").forEach(l=>{const n=l.nextElementSibling;if(n&&/^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName)){if(!n.id)n.id="a"+(++_aid);l.setAttribute("for",n.id)}})};
window.renderSoon=(()=>{let t=0,n=0;const run=()=>{const a=document.activeElement;if(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&!/^(checkbox|radio|button|submit)$/.test(a.type||"")&&a.closest&&a.closest("#app")&&n<20){n++;t=setTimeout(run,1500);return}n=0;t=0;RND_SOFT=1;render()};return()=>{if(t)return;t=setTimeout(run,200)}})();
{const r0=render;var down=0,pend=0,soft=1,tm=0;
function holding(){return down&&Date.now()-down<1500}
function flush(){tm=0;if(!pend||holding())return;pend=0;window.RND_SOFT=soft?1:0;soft=1;window.render()}
window.render=function(){
 if(holding()){soft=pend?(soft&&!!window.RND_SOFT):!!window.RND_SOFT;pend=1;window.RND_SOFT=0;clearTimeout(tm);tm=setTimeout(function(){down=0;flush()},1600);return}
 const nv=document.getElementById("nav"),ap=document.getElementById("app"),pt=tab,nl=nv?nv.scrollLeft:0,ss=ap?[...ap.querySelectorAll(".sub,.scroll")].map(e=>e.scrollLeft):[],formSnapshot=tspdcFormSnapshot(ap);
 r0.apply(this,arguments);a11y();
 try{const ap2=document.getElementById("app");if(typeof smsg!=="undefined"&&smsg==="Loading…"&&ap2&&!ap2.querySelector(".skel-card")){const sk=document.createElement("div");sk.className="skel-card tspdc-global-skeleton";sk.setAttribute("role","status");sk.setAttribute("aria-label","Loading data");sk.innerHTML='<div class="skel-line wide"></div><div class="skel-line mid"></div><div class="skel-row"><div class="skel-block"></div><div class="skel-block"></div><div class="skel-block"></div></div><div class="skel-line short"></div>';ap2.insertBefore(sk,ap2.firstChild)}else if(ap2){const sk=ap2.querySelector(".tspdc-global-skeleton");if(sk)sk.remove()}if(tspdcHasValidationError(ap2))tspdcRestoreFormAfterError(ap2,formSnapshot);const nv2=document.getElementById("nav");if(nv2)nv2.scrollLeft=nl;if(tab===pt){const l=document.getElementById("app")?[...document.getElementById("app").querySelectorAll(".sub,.scroll")]:[];if(l.length===ss.length)l.forEach((e,i)=>{e.scrollLeft=ss[i]})}}catch(e){}
};
function up(){if(!down)return;down=0;if(pend){clearTimeout(tm);tm=setTimeout(flush,80)}}
document.addEventListener("pointerdown",function(e){var t=e.target;if(t&&t.closest&&t.closest("button,.tile,[onclick]"))down=Date.now()},true);
["pointerup","pointercancel","touchend","touchcancel","mouseup","dragend"].forEach(function(n){document.addEventListener(n,up,true)});
window.addEventListener("blur",up);
}
/* ===== Admin students: add courses here, change a student's course or name ===== */
const amsgSet=(t,ok)=>{amsg=t;amsgOk=!!ok;render()};
function adminSt(){return adminStBase().replace("<h3>Add many at once</h3>",`<h3>Add a course</h3><div class="card"><div class="mu">A course must exist before students can be added to it. Courses now: ${Object.keys(COURSES).map(esc).join(", ")||"none"}.</div><label for="nc2">Course name</label><input id="nc2" placeholder="for example BSc IT"><label for="ns2">Subjects (comma separated)</label><input id="ns2"><button class="btn g" onclick="stAddCourse()">Add course</button></div><h3>Change a student's course or name</h3><div class="card"><label for="ec_r">Student ID</label><input id="ec_r"><label for="ec_n">New name (leave blank to keep)</label><input id="ec_n"><label for="ec_c">Course</label><select id="ec_c">${copts()}</select><button class="btn g" onclick="stEdit()">Save change</button><div class="mu">Attendance moves to the new course. Library, fees, results and journals stay with the student. The password does not change. The student sees the change after logging in again.</div></div><h3>Add many at once</h3>`)}
async function stAddCourse(){if(!isAdmin)return;const n=$v("nc2").trim().slice(0,60),s=$v("ns2").split(",").map(x=>x.trim()).filter(Boolean);if(!n||!s.length)return amsgSet("Enter a course name and at least one subject.");if(COURSES[n])return amsgSet("That course already exists.");try{const nc=JSON.parse(JSON.stringify(CFG));nc.courses[n]={subs:s,grid:nc.slots.map(()=>DAYS.map(()=>"")),prac:[],legend:s.map(x=>[x,"","",""])};await DBH.doc("config/main").set({json:JSON.stringify(nc)});applyCfg(nc);draft=null;await audit("course added",n,"",s.join(", "),"courses");amsgSet("Course added. It now appears in the course lists. Add its timetable under Timetables.",true)}catch(e){amsgSet("Could not add the course.")}}
async function stEdit(){if(!isAdmin)return;const r=$v("ec_r").trim().toUpperCase(),nn=$v("ec_n").trim(),c=$v("ec_c");try{if(!r)throw new Error("Enter the Student ID.");if(!COURSES[c])throw new Error("Choose a course.");const ref=DBH.doc("students/"+r),sd=await ref.get();if(!sd.exists)throw new Error("No student with that ID.");const u=sd.data(),n=nn||u.name;if(n.length<2||n.length>80)throw new Error("Name must be 2 to 80 characters.");if(n==u.name&&c==u.course)throw new Error("Nothing to change.");
 if(c!=u.course)for(const d of (await DBH.collection("vault").where("roll","==",r).get()).docs)if(d.id.startsWith(r+"__s_"))await DBH.doc("vault/"+d.id).delete();
 await ref.update({name:n,course:c});await rebuildVault(r,n,c,u.pub);await audit("student changed",r,u.name+" · "+u.course,n+" · "+c,"students");STL=null;amsgSet("Saved. "+r+" is now "+n+", "+c+".",true)}catch(e){amsgSet(e.message||"Could not save the change.")}}
/* ===== clear message when no class has been held ===== */
const noCls=t=>`<div style="text-align:center" class="mu"><b>No ${t} held yet.</b></div>`;
function lec(){return data.lec.length?lecBase():`<h3>Lectures</h3><div class="card mu">No lectures held yet.</div>`}
function prac(){return data.prac.length?pracBase():`<h3>Practicals</h3><div class="card mu">No practicals held yet.</div>`}
function acalTab(){return acalTabBase()}
function calNone(){const none=CAL.t=="lec"?!data.lec.length:CAL.t=="prac"?!data.prac.length:!(data.lec.length+data.prac.length);return none?(CAL.t=="prac"?"No practicals held yet.":CAL.t=="lec"?"No lectures held yet.":"No lectures or practicals held yet."):"No classes match these filters."}
function rsPick(){const c=document.getElementById("rs_c").value,s=document.getElementById("rs_s");s.innerHTML=(COURSES[c]||[]).map(x=>`<option>${esc(x)}</option>`).join("")}
function rsAdd(){const c=document.getElementById("rs_c").value,s=document.getElementById("rs_s").value,t=document.getElementById("rl_a");if(!c||!s)return;const line=[c,s,"","",""].join("|");if(t.value.split("\n").some(l=>l.trim().startsWith(c+"|"+s+"|")))return;t.value=(t.value.trim()?t.value.trim()+"\n":"")+line}
/* ===== staff sign-in help: shows the staff ID and exactly what is missing ===== */
function sa(){return staffAccess()}
function staffAccess(){const R=ROLE,id=TSPDC.email(),st=!id?`<div class="card bad" role="alert">You are not signed in. Use the <b>Staff login</b> button to sign in with your college email.</div><div style="margin:8px 0"><button class="btn" onclick="TSPDC.ui.open()">Staff login</button></div>`:TSPDC.levelError()?`<div class="card bad" role="alert"><b>Could not check your access.</b> This is usually a slow or missing internet connection. Press Retry at the bottom right, or refresh the page.</div>`:TSPDC.needs2fa()?`<div class="card wn" role="alert"><b>One more step.</b> Enter the 6-digit code from your authenticator app to finish signing in.</div><div style="margin:8px 0"><button class="btn" onclick="TSPDC.ui.open()">Enter code</button></div>`:isAdmin?`<div class="card ok">You are the administrator.</div>`:R&&staff?`<div class="card ok"><b>Ready.</b> Your role is ${esc(R.role||"")}${(R.mods||[]).length?" ("+(R.mods||[]).map(m=>MODS[m]).join(", ")+")":""}. Your staff tabs are in the menu.</div>`:R?`<div class="card bad" role="alert"><b>Role found, but this account cannot save changes.</b> The administrator has given you the role ${esc(R.role||"")}, but this account cannot save changes yet. Sign out and sign in again, or ask the administrator.</div>`:staff?`<div class="card wn" role="alert"><b>Your account can edit, but you have no staff role yet.</b> Send the staff ID below to the administrator so they can add you in Admin, Roles.</div>`:`<div class="card wn" role="alert"><b>No role and no editor access yet.</b> Send the staff ID below to the administrator. They need to give you a role in Admin, Roles.</div>`;
 return `<h2>Staff sign-in</h2><div class="mu">Faculty, librarians and sports in-charges use their own account, not a student ID. Staff tabs appear automatically once the administrator has given you a role.</div>${st}${id?`<div style="margin:8px 0"><button class="btn g" onclick="TSPDC.signOut()">Log out</button></div>`:""}${id?`<div class="card"><label for="sa_id">Your staff email (send this to the administrator)</label><input id="sa_id" readonly value="${esc(id)}" onclick="this.select()"></div>`:""}`}
/* ===== Library live seats =====
   seatlog/<ID>  : who is inside right now (staff only: name, ID, time in)
   seats/live    : public count {occ, day, ts}  (no names)
   seatcfg/main  : total seats, set by the administrator */
const seatOK=()=>!!DBH&&can("lib")&&(isAdmin||DESK_OK);
const seatNow=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};
const seatCloseMin=()=>{if(!SEAT.closingTime)return null;const [h,m]=SEAT.closingTime.split(":").map(Number);if(!Number.isInteger(h)||!Number.isInteger(m)||h<0||h>23||m<0||m>59)return null;const period=SEAT.closingPeriod==="AM"?"AM":"PM";if(h>12&&period==="AM")return null;const hh=h>12?h:(h%12)+(period==="PM"?12:0);return hh*60+m};
const seatCloseLabel=()=>SEAT.closingTime?SEAT.closingTime+" "+(SEAT.closingPeriod||"PM"):"";
const seatClock=ts=>{const d=new Date(ts);return ft(d.getHours()*60+d.getMinutes())};
const seatOcc=()=>SEAT.day===today()?SEAT.occ:0;
const seatCol=p=>p>=30?"var(--ok)":p>=10?"var(--wn)":"var(--rd)";
const seatAuth=()=>!!(cur||staff||isAdmin);
function seatStop(){if(SEAT.un){SEAT.un.forEach(f=>{try{f()}catch(e){}});SEAT.un=null;SEAT.sub=false;SEAT.total=null;SEAT.occ=0;SEAT.ent=null}}
function seatHtml(){
 if(!seatAuth()){seatStop();return""}
 if(!SEAT.sub&&DBH)setTimeout(subSeats,0);
 if(SEAT.total===null)return '<div class="card seatbox" role="status"><b>📚 Library seats</b><div class="mu">Checking…</div></div>';
 const T=SEAT.total;
 if(!T)return '<div class="card seatbox" role="status"><b>📚 Library seats</b><div class="mu">Live seat availability has not been set up yet.</div></div>';
 const occ=seatOcc(),av=Math.max(0,T-occ),p=Math.round(av*100/T),c=seatCol(p),fill=Math.min(100,Math.round(occ*100/T));
 const fresh=SEAT.day===today()&&SEAT.ts,when=fresh?"Updated at "+seatClock(SEAT.ts)+" by the library desk.":"No entries recorded yet today.";
 const old=fresh&&occ>0&&Date.now()-SEAT.ts>3*36e5?" This count may be out of date.":"";
 return `<div class="card seatbox" role="status" aria-live="polite"><b>📚 Library seats right now</b>${occ>=T?` <span class="tag" style="color:var(--rd)">Full</span>`:""}<div class="row" style="margin-top:8px"><div>Total seats<br><b>${T}</b></div><div>Occupied<br><b>${occ}</b></div><div>Available<br><b style="color:${c}">${av}</b></div><div>Available %<br><b style="color:${c}">${p}%</b></div></div><div style="height:10px;background:rgba(148,163,184,.25);border-radius:6px;margin-top:10px;overflow:hidden"><div style="height:100%;width:${fill}%;background:${c}"></div></div><div class="mu" style="margin-top:6px">${when}${old}</div></div>`}
function seatPaint(){document.querySelectorAll(".seatbox").forEach(e=>{e.outerHTML=seatHtml()})}
function subSeats(){
 if(!DBH||SEAT.sub||!seatAuth())return;SEAT.sub=true;
 SEAT.un=[DBH.doc("seatcfg/main").onSnapshot(s=>{SEAT.total=s.exists?Math.max(0,parseInt(s.data().total)||0):0;SEAT.closingTime=s.exists?String(s.data().closingTime||""):"";SEAT.closingPeriod=s.exists?String(s.data().closingPeriod||"PM"):"PM";seatPaint()},()=>{}),
 DBH.doc("seats/live").onSnapshot(s=>{const d=s.exists?s.data():{};SEAT.occ=Math.max(0,parseInt(d.occ)||0);SEAT.day=d.day||"";SEAT.ts=d.ts||0;seatPaint()},()=>{})];
 if(!SEAT.iv){SEAT.iv=1;setInterval(seatPaint,60000);setInterval(seatDeskTick,30000)}}
const seatSay=(t,ok)=>{SEAT.msg={t,ok:!!ok};render();setTimeout(()=>{const i=document.getElementById("seat_id");if(i)i.focus()},0)};
async function seatSync(){
 const day=today(),q=await DBH.collection("seatlog").get();
 const all=q.docs.map(d=>({...d.data(),id:d.id})),cur=all.filter(e=>e.date===day).sort((a,b)=>a.ts-b.ts),old=all.filter(e=>e.date!==day).sort((a,b)=>a.ts-b.ts);
 /* earlier-day entries are NOT deleted here: their visits are still owed to library hours (see seatFix / seatDrop) */
 const ts=Date.now();await DBH.doc("seats/live").set({occ:cur.length,day,ts});
 SEAT.ent=cur;SEAT.stale=old;SEAT.occ=cur.length;SEAT.day=day;SEAT.ts=ts;return old.length}
async function seatLoad(){
 if(!seatOK())return;
 try{await seatSync()}catch(e){SEAT.msg={t:"Could not load the seat list.",ok:false}}
 SEAT.ld=false;render()}
/* a real student = the administrator created the login: students/<ID> with a key AND auth/<ID>. Anything else is rejected. */
async function stMade(r){if(!/^[A-Z0-9]{3,14}$/.test(r))return null;const sd=await DBH.doc("students/"+r).get();if(!sd.exists||!sd.data().pub)return null;const ad=await DBH.doc("auth/"+r).get();return ad.exists?sd.data():null}
async function seatVisit(e,mins,vid){
 const sd=await DBH.doc("students/"+e.roll).get();if(!sd.exists||!sd.data().pub)throw new Error("no login");
 const ld=await DBH.doc("library/"+e.roll).get(),doc=ld.exists?ld.data():{};doc.visits=doc.visits||[];doc.books=doc.books||[];
 /* the visit id is fixed per entry, so saving the same visit twice (two librarians, or a retry) can never add it twice */
 const id=vid||"v"+Date.now(),out=e.inn+mins,v={id,date:e.date,inn:e.inn,out,mins,by:wnm(),at:Date.now()};
 if(!doc.visits.some(x=>x.id===id)){doc.visits.push(v);await DBH.doc("library/"+e.roll).set(doc)}
 await putVault(e.roll,"v_"+id,sd.data().pub,{t:"v",date:v.date,inn:v.inn,out:v.out,mins:v.mins})}
async function seatIn(){
 if(!seatOK()||SEAT.busy)return;
 const r=$v("seat_id").trim().toUpperCase();if(!r)return seatSay("Enter the student ID.");
 if(SEAT.closingTime&&seatNow()>=seatCloseMin())return seatSay("The library is closed. New entries are disabled after "+seatCloseLabel()+".");
 SEAT.busy=true;
 const full=n=>"The library is full ("+n+" seats taken). No new entry can be recorded until someone exits.";
 try{
  /* ONE atomic database call. seat_enter (see library-seat-rpc.sql) checks the student, a duplicate entry and the seat limit and saves the entry inside a single locked
     transaction, so two desks pressing Enter at the same moment can never take the same last seat. There is no wait-and-recount any more. */
  let x=await DBH.rpc("seat_enter",{p_roll:r,p_by:wnm()});
  /* Recover a stale previous-day entry at the configured closing time, save its hours, then retry the new entry. */
  if(x&&x.code==="OLD_VISIT"&&SEAT.closingTime){
   const oldSnap=await DBH.doc("seatlog/"+r).get();
   if(oldSnap.exists){
    const sdd=await DBH.doc("students/"+r).get();
    if(!sdd.exists||!sdd.data().pub)throw new Error("Previous-day visit cannot be closed: student record is missing.");
    const old={...oldSnap.data(),roll:r,name:oldSnap.data().name||sdd.data().name||r};
    const out=seatCloseMin(),mins=Math.max(0,out-Number(old.inn||0));
    await seatVisit(old,mins,"s"+(old.ts||0)+"_"+r);
    await DBH.doc("seatlog/"+r).delete();
    await audit("previous-day library visit auto-closed",old.name+" "+old.date+" at "+seatCloseLabel(),"","","library");
    x=await DBH.rpc("seat_enter",{p_roll:r,p_by:wnm()});
   }
  }
  if(!x||x.ok!==true){
   try{await seatSync()}catch(_){}
   const c=x&&x.code,nm=(x&&x.name)||r;
   if(c==="NO_STUDENT")return seatSay("No student with that ID. Only students created by the administrator can be added.");
   if(c==="ALREADY_INSIDE")return seatSay(nm+" is already inside"+(x.inn!=null?" since "+ft(x.inn):"")+". Mark the exit first, or check the ID.");
   if(c==="OLD_VISIT")return seatSay(nm+" has an unfinished visit from "+x.date+". Close it in the list \"Not marked out on an earlier day\" first, so those hours are not lost.");
   if(c==="FULL")return seatSay(full(x.occ));
   if(c==="CLOSED")return seatSay("The library is closed. New entries stop at "+(x.closingTime||SEAT.closingTime||"the configured closing time")+" "+(x.closingPeriod||SEAT.closingPeriod||"PM")+".");
   if(c==="NOT_CONFIGURED")return seatSay("Library seat capacity has not been configured. Ask the administrator to set the total seats before recording entries.");
   return seatSay("Could not record the entry.")}
  try{await seatSync()}catch(_){}
  const e=x.entry||{},T=parseInt(x.total)||0,av=Math.max(0,T-(parseInt(x.occ)||0));
  seatSay("Entry recorded: "+(e.name||r)+" at "+ft(e.inn)+"."+(T?(av?" Seats available now: "+av+".":" The library is now full."):""),true)
 }catch(x){
  const m=String(x&&x.message||"");
  seatSay(/LIBRARY_FULL/i.test(m)?full(SEAT.total||""):/LIBRARY_CLOSED/i.test(m)?"The library is closed. New entries are disabled after "+seatCloseLabel()+".":/LIBRARY_PERMISSION_DENIED|42501/i.test(m)?"Only the administrator or an authorized librarian can record library entries.":/seat_enter/i.test(m)&&/could not find|does not exist|schema cache/i.test(m)?"The seat system is not installed in the database yet. Ask the administrator to run library-seat-rpc.sql in Supabase.":"Could not record the entry. Check the student ID, library settings and database connection.")}
 finally{SEAT.busy=false}}
/* one student leaves: save the visit to library hours first, then remove them from the inside list.
   If the visit cannot be saved the student stays inside, so no hours are ever lost. */
async function seatLeave(e,nowMin,anyDay){
 const mins=nowMin-e.inn;let saved=null;
 if((anyDay||e.date===today())&&mins>=1){try{await seatVisit(e,mins,"s"+(e.ts||0)+"_"+e.roll);saved=true}catch(x){if(String(x&&x.message)!=="no login")return{ok:false,mins,saved:false};saved=false}}
 try{await DBH.doc("seatlog/"+e.roll).delete()}catch(x){const g=await DBH.doc("seatlog/"+e.roll).get();if(g.exists)return{ok:false,mins,saved}}
 return{ok:true,mins,saved}}
async function seatOut(r){
 if(!seatOK()||SEAT.busy)return;SEAT.busy=true;
 try{
  const sn=await DBH.doc("seatlog/"+r).get();
  if(!sn.exists){await seatSync();return seatSay("That student is not marked inside.")}
  const e=sn.data(),L=await seatLeave(e,seatNow());await seatSync();
  if(!L.ok)return seatSay((e.name||r)+" is still marked inside because the visit could not be saved. Try again.");
  seatSay("Exit recorded: "+(e.name||r)+" at "+ft(seatNow())+"."+(L.saved?" The visit ("+L.mins+" min) was added to their library hours.":L.saved===false?" This student has no login record, so no hours were added.":""),true)
 }catch(x){const m=String(x&&x.message||"");seatSay(/LIBRARY_PERMISSION_DENIED|42501/i.test(m)?"Only the administrator or an authorized librarian can record exits.":/fetch|network|timeout|503|502/i.test(m)?"College records are temporarily unavailable. The student remains marked inside; retry when the connection returns.":"Could not record the exit. The student remains marked inside until the visit is saved.")}
 finally{SEAT.busy=false}}
async function seatClear(){
 if(!seatOK()||SEAT.busy)return;SEAT.busy=true;
 try{
  await seatSync();const E=(SEAT.ent||[]).slice();if(!E.length)return seatSay("Nobody is marked inside.");
  if(!confirm("Close for the day? "+E.length+" students are inside. Each visit will be added to library hours up to now ("+ft(seatNow())+"), then the list is cleared."))return;
  const nowMin=seatNow(),bad=[];let saved=0,none=0;
  for(const e of E){const L=await seatLeave(e,nowMin);if(!L.ok)bad.push(e.name||e.roll);else if(L.saved)saved++;else none++}
  await seatSync();await audit("seat list cleared",E.length+" entries, "+saved+" visits saved","","","library");
  seatSay(bad.length?"Cleared "+(E.length-bad.length)+" of "+E.length+". Visit could not be saved for: "+bad.join(", ")+". They are still marked inside. Press Clear all again.":"Cleared "+E.length+". "+saved+" visits were added to library hours"+(none?" ("+none+" had nothing to add: under a minute or no login)":"")+".",!bad.length)
 }catch(x){seatSay("Could not clear the list.")}
 finally{SEAT.busy=false}}
/* keeps every desk's "Inside now" list and the public count in step while the desk tab is open */
async function seatDeskTick(){if(document.hidden||!seatOK()||SEAT.busy||tab!=="libd")return;try{await seatSync()}catch(e){return}const i=document.getElementById("seat_id");if(!(i&&i.value))render()}
function seatStaleHtml(){const S=SEAT.stale||[];if(!S.length)return"";
 return`<div class="card scroll"><b>Not marked out on an earlier day (${S.length})</b><div class="mu">Enter the real time each student left. Hours are added only from the time you enter. Discard adds no hours.</div>${S.length>1?`<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0"><label for="seat_oall">Same out time for all</label><input type="time" id="seat_oall" style="width:120px"><button class="btn" style="margin:0" onclick="seatFixAll()">Save all visits</button></div>`:""}<table><tr><th>Student</th><th>Day</th><th>In</th><th>Out</th><th></th></tr>${S.map((e,i)=>`<tr><td>${esc(e.name)}<div class="mu">${esc(e.roll)}</div></td><td>${esc(e.date)}</td><td>${ft(e.inn)}</td><td><input type="time" id="seat_o${i}" aria-label="Time out for ${esc(e.name)}" style="width:110px"></td><td><button class="btn g" style="margin:0" onclick="seatFix(${jq(e.roll)},${i})">Save visit</button> <button class="btn g" style="margin:0" onclick="seatDrop(${jq(e.roll)})">Discard</button></td></tr>`).join("")}</table></div>`}
async function seatFix(r,i){
 if(!seatOK()||SEAT.busy)return;const e=(SEAT.stale||[]).find(x=>x.roll===r),o=$v("seat_o"+i);
 if(!e)return;if(!o)return seatSay("Enter the time this student left.");
 const mins=hm(o)-e.inn;if(!(mins>=1))return seatSay("The out time must be later than the in time ("+ft(e.inn)+").");
 SEAT.busy=true;
 try{
  try{await seatVisit(e,mins,"s"+(e.ts||0)+"_"+e.roll)}catch(x){if(String(x&&x.message)!=="no login")throw x}
  try{await DBH.doc("seatlog/"+r).delete()}catch(x){}
  await seatSync();await audit("earlier-day visit closed",(e.name||r)+" "+e.date,"",o,"library");
  seatSay("Saved: "+(e.name||r)+", "+e.date+", "+mins+" min added to library hours.",true)
 }catch(x){seatSay("Could not save the visit. It stays in the list; try again.")}
 finally{SEAT.busy=false}}
async function seatFixAll(){
 if(!seatOK()||SEAT.busy)return;const S=(SEAT.stale||[]).slice(),o=$v("seat_oall");
 if(!S.length)return;if(!o)return seatSay("Enter the out time to use for all earlier-day visits.");
 const out=hm(o);if(!confirm("Close "+S.length+" earlier-day visits with out time "+ft(out)+"? Hours are added from each student's in time to this time. Anyone whose in time is not before it is skipped."))return;
 SEAT.busy=true;
 try{let ok=0;const rest=[];
  for(const e of S){if(out-e.inn<1){rest.push(e.name||e.roll);continue}const L=await seatLeave(e,out,true);if(L.ok)ok++;else rest.push(e.name||e.roll)}
  await seatSync();await audit("earlier-day visits closed",ok+" visits","",o,"library");
  seatSay("Closed "+ok+" of "+S.length+"."+(rest.length?" Still in the list: "+rest.join(", ")+". Their in time is not before "+ft(out)+" or the save failed; use Save visit for them.":""),!rest.length)
 }catch(x){seatSay("Could not close the earlier-day visits.")}
 finally{SEAT.busy=false}}
async function seatDrop(r){
 if(!seatOK()||SEAT.busy)return;const e=(SEAT.stale||[]).find(x=>x.roll===r);if(!e)return;
 if(!confirm("Discard the unfinished visit of "+(e.name||r)+" on "+e.date+"? No library hours will be added."))return;
 SEAT.busy=true;
 try{await DBH.doc("seatlog/"+r).delete();await seatSync();await audit("earlier-day visit discarded",(e.name||r)+" "+e.date,"","","library");seatSay("Discarded. No hours were added.",true)}
 catch(x){seatSay("Could not discard it.")}
 finally{SEAT.busy=false}}
async function seatCap(){
 if(!isAdmin)return;const n=parseInt($v("seat_cap"),10),close=$v("seat_close"),period=$v("seat_period");
 if(!(n>=0&&n<=5000))return seatSay("Enter the total number of seats (0 to 5000).");
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(close)||!["AM","PM"].includes(period))return seatSay("Set a valid library closing time and AM/PM.");
 try{const old=SEAT.total,oldClose=seatCloseLabel();await DBH.doc("seatcfg/main").set({total:n,closingTime:close,closingPeriod:period});SEAT.total=n;SEAT.closingTime=close;SEAT.closingPeriod=period;await audit("library settings saved",n+" seats; closes at "+close+" "+period,String(old==null?"":old)+" seats; "+(oldClose||"no closing time"),String(n)+" seats; "+close+" "+period,"library");seatSay("Saved: "+n+" seats. New entries stop after "+close+" "+period+" (India time).",true)}
 catch(x){seatSay("Could not save the library settings.")}}
function deskSeats(){
 if(SEAT.ent===null){SEAT.ent=[];SEAT.ld=true;seatLoad()}
 const E=SEAT.ent||[],m=SEAT.msg;
 return `<h3>Library seats</h3>${seatHtml()}${m?`<div class="hint ${m.ok?"ok":"bad"}" role="alert">${esc(m.t)}</div>`:""}<div class="card"><label for="seat_id">Student ID</label><input id="seat_id" autocomplete="off" onkeydown="if(event.key=='Enter')seatIn()"><button class="btn" onclick="seatIn()">Mark entry (time in = now)</button></div><div class="card scroll"><b>Inside now (${E.length})</b><table><tr><th>Student</th><th>ID</th><th>In</th><th></th></tr>${E.map(e=>`<tr><td>${esc(e.name)}</td><td>${esc(e.roll)}</td><td>${ft(e.inn)}</td><td><button class="btn g" style="margin:0" onclick="seatOut(${jq(e.roll)})">Mark exit</button></td></tr>`).join("")||`<tr><td colspan=4>${SEAT.ld?`<span class="skel-line" style="display:block;max-width:180px" aria-label="Loading"></span>`:"Nobody is marked inside."}</td></tr>`}</table>${E.length?`<button class="btn g" onclick="seatClear()">Clear all (closing time)</button>`:""}</div>${seatStaleHtml()}${isAdmin?`<div class="card"><label for="seat_cap">Total seats in the library (admin only)</label><input id="seat_cap" type="number" min="0" max="5000" value="${SEAT.total||""}"><label for="seat_close">Library closing time (India time)</label><div class="row" style="align-items:center;gap:8px"><input id="seat_close" type="time" value="${esc(SEAT.closingTime||"05:00")}" style="flex:1"><select id="seat_period" style="width:110px"><option value="AM" ${(SEAT.closingPeriod||"PM")==="AM"?"selected":""}>AM</option><option value="PM" ${(SEAT.closingPeriod||"PM")==="PM"?"selected":""}>PM</option></select></div><div class="mu">At this time, the server automatically marks every remaining student out and adds the visit to their library hours. Previous-day unfinished entries are also reconciled at this closing time.</div><button class="btn" onclick="seatCap()">Save library settings</button></div>`:""}`}

render();
