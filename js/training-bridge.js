/* Admin-managed Training & Bridge Courses.
   Only a matching Admin-created student profile + auth key may be enrolled.
   Student-facing course and attendance details are encrypted in that student's own vault. */
var TRN={loaded:false,loading:false,courses:[],enrollments:[],sessions:[],students:[],selected:[],roster:[],present:[],courseId:"",sessionId:"",date:"",time:"",topic:"",q:"",verified:false,msg:"",ok:false,skipped:0};
function trainingSay(m,ok){TRN.msg=m;TRN.ok=!!ok;render()}
function trainingCourse(){return TRN.courses.find(function(c){return c.id===TRN.courseId})||null}
async function trainingVerifiedStudents(){
 const pair=await Promise.all([DBH.collection("students").get(),DBH.collection("auth").get()]);
 const auth=new Map(pair[1].docs.map(function(d){return [String(d.id).toUpperCase(),d.data()]}));
 const out=[];
 for(const d of pair[0].docs){
  const s=d.data(),r=String(s.roll||"").trim().toUpperCase(),a=auth.get(r);
  if(r===String(d.id).toUpperCase()&&/^[0-9]{3}$/.test(r)&&s.name&&s.pub&&a&&a.pub===s.pub)out.push({id:d.id,roll:r,name:s.name,course:s.course,pub:s.pub});
 }
 return out;
}
async function trainingLoad(){
 if(!can("trn")||!staff||!DBH||TRN.loading)return;
 TRN.loading=true;TRN.msg="Loading verified student and course records…";render();
 try{
  const pair=await Promise.all([DBH.collection("training").get(),trainingVerifiedStudents()]);
  TRN.students=pair[1];TRN.skipped=pair[1].length;
  const rawStudents=(await DBH.collection("students").get()).docs.length;TRN.skipped=rawStudents-TRN.students.length;
  TRN.docs=pair[0].docs.map(function(d){return Object.assign({id:d.id},d.data())});
  TRN.courses=TRN.docs.filter(function(d){return d.kind==="course"}).sort(function(a,b){return String(b.createdAt||"").localeCompare(String(a.createdAt||""))});
  TRN.enrollments=TRN.docs.filter(function(d){return d.kind==="enrollment"});
  TRN.sessions=TRN.docs.filter(function(d){return d.kind==="session"}).sort(function(a,b){return String(b.date||"").localeCompare(String(a.date||""))||String(b.time||"").localeCompare(String(a.time||""))});
  if(!TRN.courses.some(function(c){return c.id===TRN.courseId}))TRN.courseId=TRN.courses[0]?TRN.courses[0].id:"";
  TRN.selected=TRN.enrollments.filter(function(e){return e.courseId===TRN.courseId&&e.active!==false}).map(function(e){return e.roll});
  TRN.loaded=true;TRN.msg="Verified records loaded.";TRN.ok=true;
 }catch(e){TRN.loaded=false;TRN.msg="Could not load training records. Check administrator access and try again.";TRN.ok=false}
 finally{TRN.loading=false;render()}
}
function trainingPickCourse(id){
 TRN.courseId=id;TRN.selected=TRN.enrollments.filter(function(e){return e.courseId===id&&e.active!==false}).map(function(e){return e.roll});
 TRN.roster=[];TRN.present=[];TRN.sessionId="";TRN.topic="";TRN.time="";TRN.date=today();TRN.verified=false;TRN.msg="";render();
}
async function trainingCreateCourse(){
 if(!isAdmin||!DBH)return;
 const name=$v("trn_name").trim(),category=$v("trn_type"),description=$v("trn_desc").trim().slice(0,500);
 if(name.length<3||name.length>100)return trainingSay("Enter a course name between 3 and 100 characters.");
 if(category!=="Training"&&category!=="Bridge Course")return trainingSay("Choose Training or Bridge Course.");
 if(TRN.courses.some(function(c){return c.name.toLowerCase()===name.toLowerCase()&&c.category===category}))return trainingSay("A course with this name and type already exists.");
 try{
  const id="course_"+uid(),now=Date.now();
  await DBH.doc("training/"+id).set({kind:"course",id:id,name:name,category:category,description:description,active:true,createdAt:now,createdBy:WHO});
  await audit("training course created",name,"",category,"training");
  TRN.loaded=false;TRN.courseId=id;await trainingLoad();trainingSay("Course created. Assign students only from the verified Admin student list.",true);
 }catch(e){trainingSay("Course could not be created. Check administrator permissions.")}
}
function trainingToggleStudent(roll,on){
 TRN.selected=TRN.selected.filter(function(x){return x!==roll});if(on)TRN.selected.push(roll);render();
}
async function rebuildTrainingVault(roll,pub){
 if(!isAdmin)return;
 const docs=(await DBH.collection("training").get()).docs.map(function(d){return Object.assign({id:d.id},d.data())});
 const courses={};docs.filter(function(x){return x.kind==="course"}).forEach(function(c){courses[c.id]=c});
 for(const e of docs.filter(function(x){return x.kind==="enrollment"&&x.roll===roll})){
  const c=courses[e.courseId];if(!c)continue;
  await putVault(roll,"training_e_"+c.id,pub,{t:"te",courseId:c.id,courseName:c.name,category:c.category,status:e.active===false?"withdrawn":"active"});
 }
 for(const s of docs.filter(function(x){return x.kind==="session"&&Array.isArray(x.roster)&&x.roster.includes(roll)})){
  await putVault(roll,"training_s_"+s.id,pub,{t:"ts",courseId:s.courseId,courseName:s.courseName,category:s.category,date:s.date,time:s.time||"",topic:s.topic||"",att:Array.isArray(s.present)&&s.present.includes(roll)});
 }
}
async function trainingSaveEnrollments(){
 if(!can("trn")||!staff||!trainingCourse())return trainingSay("You do not have permission to assign students, or no course is selected.");
 const course=trainingCourse(),unique=Array.from(new Set(TRN.selected)),facultyMode=!isAdmin;
 try{
  const verified=await trainingVerifiedStudents(),valid=new Map(verified.map(function(s){return [s.roll,s]}));
  if(unique.some(function(r){return !valid.has(r)}))return trainingSay("A selected student is not present in the verified Admin student list. Refresh before saving.");
  const currentCount=TRN.enrollments.filter(function(e){return e.courseId===course.id&&e.active!==false}).length;
  if(facultyMode&&!unique.length)return trainingSay("Select at least one student to add. Faculty can add students; only Admin can withdraw them.");
  if(isAdmin&&!unique.length&&currentCount&&!confirm("This will withdraw every currently assigned student from this course. Continue?"))return;
  let added=0,removed=0;
  for(const roll of unique){
   const s=valid.get(roll),id="enrol_"+course.id+"_"+roll,old=TRN.enrollments.find(function(e){return e.id===id});
   const item={kind:"enrollment",id:id,courseId:course.id,roll:roll,studentName:s.name,studentCourse:s.course,active:true,addedAt:(old||{}).addedAt||Date.now(),updatedAt:Date.now()};
   if(!old||old.active===false)added++;
   await DBH.doc("training/"+id).set(item);
   await putVault(roll,"training_e_"+course.id,s.pub,{t:"te",courseId:course.id,courseName:course.name,category:course.category,status:"active"});
  }
  for(const old of (isAdmin?TRN.enrollments.filter(function(e){return e.courseId===course.id&&e.active!==false&&!unique.includes(e.roll)}):[])){
   const s=valid.get(old.roll);
   await DBH.doc("training/"+old.id).set(Object.assign({},old,{active:false,updatedAt:Date.now()}));
   if(s)await putVault(old.roll,"training_e_"+course.id,s.pub,{t:"te",courseId:course.id,courseName:course.name,category:course.category,status:"withdrawn"});
   removed++;
  }
  await audit("training participants updated",course.name,"","Added "+added+", withdrawn "+removed,"training");
  TRN.loaded=false;await trainingLoad();trainingSay("Participant list saved. Only verified college student accounts were accepted.",true);
 }catch(e){const m=String(e&&e.message||"");trainingSay(/TRAINING_ENROLLMENT_PERMISSION_DENIED|42501/i.test(m)?"The database denied this enrollment. Faculty can only add verified students to an active Bridge Course.":/TRAINING_ENROLLMENT_VALIDATION_FAILED/i.test(m)?"The student or Bridge Course record failed server-side verification. Refresh the verified student list and try again.":/fetch|network|timeout|503|502/i.test(m)?"College records are temporarily unavailable. No successful enrollment was confirmed; reconnect and retry.":"Participant list could not be saved. Check the verified student and course records.")}
}
function trainingLoadRoster(){
 if(!isAdmin||!trainingCourse())return trainingSay("Select a course first.");
 const enteredDate=$v("trn_date"),enteredTime=$v("trn_time"),enteredTopic=$v("trn_topic");
 const c=trainingCourse(),active=TRN.enrollments.filter(function(e){return e.courseId===c.id&&e.active!==false}),byRoll=new Map(TRN.students.map(function(s){return [s.roll,s]}));
 if(!active.length)return trainingSay("No students are enrolled. Assign students from the verified student list first.");
 const missing=active.filter(function(e){return !byRoll.has(e.roll)});
 if(missing.length)return trainingSay("Attendance blocked: "+missing.length+" enrolled profile(s) do not match a live Admin student and auth record.");
 TRN.roster=active.map(function(e){return byRoll.get(e.roll)});TRN.present=[];TRN.sessionId="";TRN.date=enteredDate||today();TRN.time=enteredTime||"";TRN.topic=enteredTopic||"";TRN.verified=false;
 TRN.msg="Roster loaded. Mark Present only after checking the attendance register; then confirm the list before saving.";TRN.ok=true;render();
}
function trainingEditSession(id){
 const s=TRN.sessions.find(function(x){return x.id===id});if(!s)return;
 const byRoll=new Map(TRN.students.map(function(x){return [x.roll,x]})),roster=(s.roster||[]).map(function(r){return byRoll.get(r)});
 if(!roster.length||roster.some(function(x){return !x}))return trainingSay("This session includes a missing/unverified student record. It cannot be edited until that record is restored.");
 TRN.courseId=s.courseId;TRN.roster=roster;TRN.present=(s.present||[]).filter(function(r){return roster.some(function(x){return x.roll===r})});
 TRN.sessionId=s.id;TRN.date=s.date;TRN.time=s.time||"";TRN.topic=s.topic||"";TRN.verified=false;
 TRN.msg="Editing a saved session. Re-check the full roster before saving the correction.";TRN.ok=true;render();
}
function trainingToggleAttendance(roll,on){
 TRN.present=TRN.present.filter(function(r){return r!==roll});
 if(on&&TRN.roster.some(function(s){return s.roll===roll}))TRN.present.push(roll);render();
}
async function trainingSaveSession(){
 if(!isAdmin||!DBH)return;
 const course=trainingCourse(),date=$v("trn_date"),time=$v("trn_time"),topic=$v("trn_topic").trim().slice(0,120);
 if(!course)return trainingSay("Choose a course.");
 if(!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)||isNaN(new Date(date+"T00:00:00").getTime()))return trainingSay("Enter a valid session date.");
 if(date>today())return trainingSay("Future sessions cannot be marked as attended.");
 if(!time)return trainingSay("Enter the session time.");
 if(topic.length<2)return trainingSay("Enter a session topic or title.");
 if(!TRN.roster.length)return trainingSay("Load the enrolled roster first.");
 if(!TRN.verified)return trainingSay("Confirm that you checked every student on this roster. Unchecked students will be saved as Absent.");
 const present=Array.from(new Set(TRN.present));
 try{
  const latest=(await DBH.collection("training").get()).docs.map(function(d){return Object.assign({id:d.id},d.data())});
  const liveCourse=latest.find(function(x){return x.id===course.id&&x.kind==="course"&&x.active!==false});
  if(!liveCourse)throw new Error("Course no longer exists or is inactive.");
  const verified=await trainingVerifiedStudents(),liveStudents=new Map(verified.map(function(s){return [s.roll,s]}));
  let roster=[];
  if(TRN.sessionId){
   const saved=latest.find(function(x){return x.id===TRN.sessionId&&x.kind==="session"&&x.courseId===course.id});
   if(!saved)throw new Error("Saved session no longer exists.");
   roster=(saved.roster||[]).map(function(r){return liveStudents.get(r)});
  }else{
   const en=latest.filter(function(x){return x.kind==="enrollment"&&x.courseId===course.id&&x.active!==false});
   if(!en.length)throw new Error("No active enrollments exist.");
   roster=en.map(function(e){return liveStudents.get(e.roll)});
  }
  if(!roster.length||roster.some(function(s){return !s}))throw new Error("An enrolled student no longer has a matching Admin-created student profile and auth key.");
  const rolls=new Set(roster.map(function(s){return s.roll}));
  if(present.some(function(r){return !rolls.has(r)}))throw new Error("Attendance includes a student outside the verified roster.");
  if(!TRN.sessionId&&latest.some(function(x){return x.kind==="session"&&x.courseId===course.id&&x.date===date&&x.time===time&&x.topic===topic}))throw new Error("A session with this course, date, time and title already exists. Edit the existing session instead.");
  const id=TRN.sessionId||("session_"+uid()),now=Date.now(),old=latest.find(function(x){return x.id===id});
  const item={kind:"session",id:id,courseId:course.id,courseName:course.name,category:course.category,date:date,time:time,topic:topic,roster:Array.from(rolls),present:present,total:rolls.size,createdAt:(old||{}).createdAt||now,updatedAt:now,updatedBy:WHO};
  await DBH.doc("training/"+id).set(item);
  let failed=0;
  for(const s of roster){
   try{await putVault(s.roll,"training_s_"+id,s.pub,{t:"ts",courseId:course.id,courseName:course.name,category:course.category,date:date,time:time,topic:topic,att:present.includes(s.roll)})}catch(e){failed++}
  }
  const oldSession=TRN.sessions.find(function(x){return x.id===id});
  if(oldSession)TRN.sessions=TRN.sessions.map(function(x){return x.id===id?item:x});else TRN.sessions.unshift(item);
  TRN.roster=roster;TRN.present=present;TRN.sessionId=id;TRN.date=date;TRN.time=time;TRN.topic=topic;TRN.verified=false;
  await audit("training session attendance saved",course.name+" · "+topic+" · "+date,"",present.length+"/"+roster.length+" present","training");
  trainingSay(failed?"Session saved, but "+failed+" encrypted student record(s) did not sync. Edit the same session and Save again to retry.":"Session saved and synchronized to all "+roster.length+" student accounts.",failed===0);
 }catch(e){trainingSay("Attendance was not saved: "+String(e&&e.message||"Reload and verify the course roster."))}
}
async function trainingDeleteSession(id){
 if(!isAdmin)return;
 const s=TRN.sessions.find(function(x){return x.id===id});if(!s)return;
 if(prompt("Permanently delete this session and its student attendance copies? Type DELETE to confirm.")!=="DELETE")return;
 try{
  await DBH.doc("training/"+id).delete();
  for(const roll of (s.roster||[]))await DBH.doc("vault/"+roll+"__training_s_"+id).delete();
  TRN.sessions=TRN.sessions.filter(function(x){return x.id!==id});
  if(TRN.sessionId===id){TRN.sessionId="";TRN.roster=[];TRN.present=[];TRN.verified=false}
  await audit("training session deleted",s.courseName+" · "+s.topic+" · "+s.date,"saved session","deleted","training");
  trainingSay("Session and linked student attendance copies deleted.",true);
 }catch(e){trainingSay("Delete was incomplete. Refresh the session list and check linked student records before retrying.")}
}
function trainingStudent(){
 const E=(data.trainingEnrollments||[]).slice().sort(function(a,b){return String(a.courseName||"").localeCompare(String(b.courseName||""))});
 if(!E.length)return '<h3>Training & Bridge Courses</h3><div class="card"><b>No course participation recorded</b><div class="mu" style="margin-top:6px">The college has not assigned a training or bridge course to this Student ID yet. Only courses assigned by the administrator appear here.</div></div>';
 return '<h3>Training & Bridge Courses</h3><div class="mu">Course-wise participation and session-wise attendance. This panel is view-only.</div>'+E.map(function(e){
  const sessions=(data.trainingSessions||[]).filter(function(s){return s.courseId===e.courseId}).sort(function(a,b){return String(b.date||"").localeCompare(String(a.date||""))});
  const attended=sessions.filter(function(s){return s.att===true}).length,total=sessions.length,percent=total?pct(attended,total):null;
  const status=attended>0?"Appeared":(e.status==="withdrawn"?"Withdrawn":"Not appeared");
  const color=attended>0?"var(--ok)":(e.status==="withdrawn"?"var(--wn)":"var(--rd)");
  const detail=total?'<div class="card scroll"><table style="min-width:0"><tr><th>Date</th><th>Session</th><th>Time</th><th>Attendance</th></tr>'+sessions.map(function(s){return '<tr><td>'+esc(s.date||"—")+'</td><td>'+esc(s.topic||"Session")+'</td><td>'+esc(s.time||"—")+'</td><td class="'+(s.att?"ok":"bad")+'">'+(s.att?"Present":"Absent")+'</td></tr>'}).join("")+'</table></div>':'<div class="mu">No attendance sessions have been recorded yet.</div>';
  return '<div class="card"><div class="row" style="align-items:center"><div><b>'+esc(e.courseName||"Training course")+'</b><div class="mu">'+esc(e.category||"Training / Bridge Course")+'</div></div><span class="chip" style="color:'+color+'">'+status+'</span></div><div class="row" style="margin:12px 0"><div><div class="mu">Sessions attended</div><b class="big">'+attended+' / '+total+'</b></div><div><div class="mu">Attendance</div><b class="big">'+(percent===null?"—":percent+"%")+'</b></div></div><div class="bar"><i style="width:'+(percent===null?0:percent)+'%;background:'+(percent===null?"var(--bd)":color)+'"></i></div><div class="mu" style="margin-top:10px">Appeared means at least one recorded Present session. Attendance uses only saved sessions.</div>'+detail+'</div>';
 }).join("");
}
function trainingDesk(){
 if(!can("trn"))return gate();
 if(!TRN.loaded&&!TRN.loading){trainingLoad();return '<h2>Training & Bridge Courses</h2><div class="skel-card" role="status" aria-label="Loading verified college records"><div class="skel-line wide"></div><div class="skel-line mid"></div><div class="skel-row"><div class="skel-block"></div><div class="skel-block"></div><div class="skel-block"></div></div><div class="skel-line short"></div></div>'}
 if(TRN.loading)return '<h2>Training & Bridge Courses</h2><div class="skel-card" role="status" aria-label="Loading verified college records"><div class="skel-line wide"></div><div class="skel-line mid"></div><div class="skel-row"><div class="skel-block"></div><div class="skel-block"></div><div class="skel-block"></div></div><div class="skel-line short"></div></div>';
 const c=trainingCourse(),active=c?TRN.enrollments.filter(function(e){return e.courseId===c.id&&e.active!==false}):[];
 const q=TRN.q.trim().toLowerCase(),students=TRN.students.filter(function(s){return !q||(s.roll+" "+s.name+" "+s.course).toLowerCase().includes(q)});
 const courses=TRN.courses.map(function(x){return '<option value="'+esc(x.id)+'"'+(x.id===TRN.courseId?" selected":"")+'>'+esc(x.name)+' · '+esc(x.category)+'</option>'}).join("");
 const people=students.map(function(s){return '<tr><td><input type="checkbox" style="width:auto" '+(TRN.selected.includes(s.roll)?"checked":"")+' onchange="trainingToggleStudent('+jq(s.roll)+',this.checked)"></td><td>'+esc(s.roll)+'</td><td>'+esc(s.name)+'</td><td>'+esc(s.course)+'</td></tr>'}).join("");
 const attList=TRN.roster.map(function(s){return '<label class="chk"><input type="checkbox" '+(TRN.present.includes(s.roll)?"checked":"")+' onchange="trainingToggleAttendance('+jq(s.roll)+',this.checked)">'+esc(s.roll)+' · '+esc(s.name)+'</label>'}).join("");
 const history=TRN.sessions.filter(function(s){return !c||s.courseId===c.id}).map(function(s){return '<tr><td>'+esc(s.date)+'</td><td>'+esc(s.topic||"Session")+'</td><td>'+esc(s.time||"—")+'</td><td>'+esc((s.present||[]).length)+' / '+esc((s.roster||[]).length)+'</td><td><button class="btn g" style="margin:0" onclick="trainingEditSession('+jq(s.id)+')">Edit</button> <button class="btn g" style="margin:0" onclick="trainingDeleteSession('+jq(s.id)+')">Delete</button></td></tr>'}).join("");
 return '<h2>Training & Bridge Courses</h2><div class="hint">Select students from any college course. Only verified student accounts with a matching Student ID, profile and authentication key are selectable. Faculty can add students; only Admin can withdraw them.</div>'+
 (isAdmin?'<div class="card"><h3 style="margin-top:0">Create a course</h3><label>Course name</label><input id="trn_name" maxlength="100" placeholder="Training / Bridge Course name"><label>Type</label><select id="trn_type"><option>Training</option><option>Bridge Course</option></select><label>Description (optional)</label><textarea id="trn_desc" rows="2" maxlength="500"></textarea><button class="btn" onclick="trainingCreateCourse()">Create course</button></div>':'')+
 '<div class="card"><h3 style="margin-top:0">Assign students</h3>'+(TRN.courses.length?'<label>Select course</label><select onchange="trainingPickCourse(this.value)">'+courses+'</select><div class="mu" style="margin-top:6px">'+active.length+' active student(s) assigned.</div><label>Search verified student list</label><input value="'+esc(TRN.q)+'" placeholder="Search by Student ID, name or class" onchange="TRN.q=this.value;render()"><div class="scroll"><table style="min-width:0"><tr><th>Assign</th><th>Student ID</th><th>Name</th><th>College class</th></tr>'+people+'</table></div><button class="btn" onclick="trainingSaveEnrollments()">Save assigned students</button>':'<div class="mu">Create a course first. The picker includes verified students from every college course, with a matching authentication record.</div>')+'</div>'+
 (isAdmin?'<div class="card"><h3 style="margin-top:0">Mark session-wise attendance</h3>'+(TRN.courses.length?'<div class="mu">Course: '+esc(c?c.name:"")+'</div><div class="row"><div><label>Session date</label><input id="trn_date" type="date" value="'+esc(TRN.date||today())+'" onchange="TRN.date=this.value"></div><div><label>Session time</label><input id="trn_time" type="time" value="'+esc(TRN.time||"")+'" onchange="TRN.time=this.value"></div></div><label>Session topic / title</label><input id="trn_topic" maxlength="120" value="'+esc(TRN.topic||"")+'" placeholder="Session title" oninput="TRN.topic=this.value"><button class="btn g" onclick="trainingLoadRoster()">Load currently assigned students</button>'+(TRN.sessionId?'<div class="hint">Editing saved session: '+esc(TRN.sessionId)+'</div>':'')+(TRN.roster.length?'<h3>'+TRN.roster.length+' verified students</h3><div class="card">'+attList+'</div><div class="mu">'+TRN.present.length+' Present · '+(TRN.roster.length-TRN.present.length)+' Absent</div><label class="chk"><input type="checkbox" '+(TRN.verified?"checked":"")+' onchange="TRN.verified=this.checked"> I checked every student on this roster. Unchecked students are to be recorded as Absent.</label><button class="btn" onclick="trainingSaveSession()">Save attendance</button>':'<div class="mu">Load the roster first. Attendance cannot be saved until the full list has been checked and confirmed.</div>'):'<div class="mu">Create a course first.</div>')+'</div>':'')+
 (isAdmin?'<h3>Recorded sessions</h3><div class="card scroll"><table style="min-width:0"><tr><th>Date</th><th>Topic</th><th>Time</th><th>Present / Total</th><th></th></tr>'+(history||'<tr><td colspan="5">No sessions recorded for this course yet.</td></tr>')+'</table></div>':'')+
 '<div class="'+(TRN.ok?"ok":"bad")+'" role="status">'+esc(TRN.msg||"")+'</div><button class="btn g" onclick="trainingLoad()">Refresh verified records</button>'+(TRN.skipped?'<div class="mu" style="margin-top:8px">'+TRN.skipped+' incomplete or non-matching profile(s) were excluded from the student picker.</div>':'');
}
