(function cloudApp(){
'use strict';
const URL_ROOT='https://xqgnvfztapieiocepvsq.supabase.co';
const PUBLIC_KEY='sb_publishable_SIUX4piFzLqCEvz9C0azNQ_NUiwosP-';
const root=document.querySelector('#cloud');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const title=v=>String(v??'').replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
const opts=a=>a.map(x=>[x,title(x)]);
const role=(read,write)=>({read:['owner','admin',...read],write:['owner','admin',...write]});
const field=(key,label,type='text',more={})=>({key,label,type,...more});
const ref=(key,label,table,optional=false)=>field(key,label,'ref',{table,optional});
const choice=(key,label,values,optional=false)=>field(key,label,'select',{values:opts(values),optional});
const num=(key,label,min,max,step='1',optional=false)=>field(key,label,'number',{min,max,step,optional});
const text=(key,label,optional=false)=>field(key,label,'text',{optional});
const note=(key,label)=>field(key,label,'textarea',{optional:true});
const day=(key,label,optional=false)=>field(key,label,'date',{optional});
const baseStatus=choice('status','Status',['scheduled','completed','cancelled']);
const sports={
 football:['Goalkeeper','Defender','Midfielder','Forward'],
 rugby:['Prop','Hooker','Lock','Flanker','Scrum-half','Fly-half','Centre','Wing','Fullback'],
 athletics:['Sprinter','Middle distance','Long distance','Jumps','Throws'],
 basketball:['Point guard','Shooting guard','Small forward','Power forward','Centre']
};
const metricFields={
 football:[num('possession','Possession (%)',0,100,'0.1'),num('passes','Passes attempted',0,10000),num('completed','Passes completed',0,10000),num('shots','Shots',0,1000),num('saves','Goalkeeper saves',0,1000)],
 rugby:[num('tackles','Tackles',0,1000),num('scrums','Scrums won',0,1000),num('lineouts','Lineouts won',0,1000),num('territory','Territory (%)',0,100,'0.1'),num('ruck','Ruck time (seconds)',0,600,'0.1')],
 athletics:[num('result','Event result',0,100000,'0.001'),choice('unit','Result unit',['seconds','metres']),num('split','Split time (seconds)',0,100000,'0.001',true),num('goal','Qualification standard',0,100000,'0.001',true)],
 basketball:[num('points','Points',0,1000),num('attempts','Field goals attempted',0,1000),num('made','Field goals made',0,1000),num('rebounds','Rebounds',0,1000),num('possessions','Possessions',0,1000)]
};
const schema={
 squads:{name:'Squads',...role(['coach','analyst','scout','operations'],['coach','operations']),fields:()=>[text('name','Squad name'),text('coach_name','Coach',true),text('age_group','Age group',true)]},
 athletes:{name:'Athletes',...role(['coach','analyst','scout','operations'],['coach','operations']),fields:()=>[text('display_name','Athlete name'),ref('squad_id','Squad','squads',true),num('jersey_number','Athlete number',0,999,'1',true),field('position','Position / discipline','select',{values:(sports[workspace.sport]||[]).map(x=>[x,x])}),choice('status','Status',['active','inactive','archived']),num('rating','Manual rating / 100',0,100,'0.01',true)]},
 training_sessions:{name:'Training',...role(['coach','analyst','operations'],['coach','operations']),fields:()=>[text('title','Session title'),ref('squad_id','Squad','squads'),day('session_date','Session date'),baseStatus]},
 fixtures:{name:'Competitions',...role(['coach','analyst','scout','operations'],['coach','operations']),fields:()=>[text('title','Event title'),ref('squad_id','Squad','squads'),day('event_date','Event date'),text('opponent','Opponent',true),baseStatus,text('result','Result',true)]},
 match_reports:{name:'Match reports',...role(['coach','analyst','scout'],['coach','analyst']),fields:()=>[ref('fixture_id','Fixture / event','fixtures'),ref('athlete_id','Athlete','athletes',workspace.sport!=='athletics'),text('discipline','Event / discipline',workspace.sport!=='athletics'),...metricFields[workspace.sport].map(f=>({...f,metric:true})),note('notes','Technical notes')]},
 development_plans:{name:'Development',...role(['coach','analyst'],['coach']),fields:()=>[ref('athlete_id','Athlete','athletes'),text('title','Development target'),day('review_date','Review date',true),num('progress','Progress (%)',0,100),choice('status','Status',['planned','in_progress','achieved']),note('coach_feedback','Coach feedback')]},
 training_logs:{name:'Training & testing',...role(['coach','analyst'],['coach','analyst']),fields:()=>[ref('athlete_id','Athlete','athletes'),ref('session_id','Training session','training_sessions'),choice('attendance','Attendance',['present','absent','excused']),num('minutes','Duration (minutes)',0,1440),num('effort','Session effort (0–10)',0,10),text('test_name','Test / measurement',true),text('test_result','Test result and unit',true)]},
 scouting_prospects:{name:'Scouting',...role(['scout','coach'],['scout']),fields:()=>[text('display_name','Prospect'),text('current_organization','Current organization',true),text('position','Position / discipline',true),num('rating','Evaluation rating',0,100,'0.01',true),choice('potential','Development potential',['not_assessed','emerging','promising','high'],true),choice('stage','Stage',['watching','shortlisted','trial','offer','closed']),note('notes','Scout report')]},
 strategic_objectives:{name:'Objectives',...role(['operations','coach','analyst','finance','commercial','scout'],['operations']),fields:()=>[text('title','Objective'),text('department','Department'),day('target_date','Target date',true),num('progress','Progress (%)',0,100),choice('status','Status',['planned','in_progress','achieved']),note('notes','Notes')]},
 equipment:{name:'Equipment',...role(['operations','coach'],['operations']),fields:()=>[text('name','Equipment'),text('department','Department',true),num('quantity','Quantity',0,100000),choice('condition','Condition',['good','service_required','retired']),note('notes','Notes')]},
 partnerships:{name:'Partnerships',...role(['commercial','finance'],['commercial']),fields:()=>[text('partner_name','Partner'),text('deliverable','Deliverable'),day('due_date','Due date',true),choice('status','Status',['planned','in_progress','delivered']),num('audience_reach','Audience reach',0,1000000000,'1',true),note('notes','Notes')]},
 lineups:{name:'Lineups',...role(['coach','analyst'],['coach']),fields:()=>[text('name','Lineup name'),ref('squad_id','Squad','squads'),ref('fixture_id','Fixture','fixtures',true),text('formation','Formation / layout')]},
 lineup_positions:{name:'Tactical board',...role(['coach','analyst'],['coach']),fields:()=>[ref('lineup_id','Lineup','lineups'),ref('athlete_id','Athlete','athletes'),num('x','Horizontal coordinate (%)',0,100,'0.001'),num('y','Vertical coordinate (%)',0,100,'0.001')]}
};

const navGroups=[
 ['Command',['overview','squads','athletes','lineups','lineup_positions']],
 ['Sport operations',['training_sessions','fixtures','match_reports','development_plans','training_logs','scouting_prospects']],
 ['Institution',['strategic_objectives','equipment','partnerships']]
];
const iconPaths={
 overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 squads:'<circle cx="9" cy="8" r="3"/><path d="M2 21v-2a7 7 0 0 1 14 0v2m0-16a3 3 0 0 1 0 6m2 3a6 6 0 0 1 4 5v2"/>',
 athletes:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
 lineups:'<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M12 4v16M3 9h4v6H3m18-6h-4v6h4"/><circle cx="12" cy="12" r="3"/>',
 lineup_positions:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
 training_sessions:'<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
 fixtures:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-14 5h3m4 0h3"/>',
 match_reports:'<path d="M3 3v18h18M7 16l5-5 4 3 5-8"/>',
 development_plans:'<path d="M4 19l5-5 4 3 7-11M15 6h5v5"/>',
 training_logs:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',
 scouting_prospects:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
 strategic_objectives:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 equipment:'<path d="m12 3 9 5v8l-9 5-9-5V8zM3 8l9 5 9-5m-9 5v8"/>',
 partnerships:'<path d="M3 12l5-6 4 2 4-2 5 6-5 6h-3l-3 2-7-8zM8 6l4 8 3-3"/>'
};
const uiIcon=k=>'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(iconPaths[k]||iconPaths.overview)+'</svg>';

let authMode='signin',authEmail='',session=null, expiryTimer=null, epoch=0, memberships=[], orgs=[], org=null, workspace=null, workspaces=[], page='overview', rows=[], references={}, offset=0, editor=null, busy=false, message='', error=false, menuOpen=false;
const limit=50;
const canRead=t=>!!org&&schema[t]?.read.includes(org.role);
const canWrite=t=>!!org&&schema[t]?.write.includes(org.role);
const admin=()=>!!org&&['owner','admin'].includes(org.role);
const scope=()=>({organization_id:'eq.'+org.id,workspace_id:'eq.'+workspace.id});
const brand=()=>'<div class="brand"><div class="logo" aria-hidden="true">M</div><div><strong>MaTech</strong><small>INTELLIGENTE</small></div></div>';
function btn(action,label,kind='',id=''){return `<button type="button" class="btn ${kind}" data-action="${esc(action)}" data-id="${esc(id)}" ${busy?'disabled':''}>${esc(label)}</button>`}
function setNotice(m,isError=false){message=m;error=isError}
function notice(){return message?`<div role="${error?'alert':'status'}" class="cloud-notice ${error?'error':''}">${esc(message)}</div>`:''}
function invalidate(m=''){onboardingReady=false;platformAdmin=false;institutionRequests=[];requestView=false;dashboardData={};profileData=null;boardPoints=[];boardPlayer='';epoch++;clearTimeout(expiryTimer);session=null;memberships=[];orgs=[];org=null;workspace=null;workspaces=[];rows=[];references={};editor=null;busy=false;page='overview';offset=0;menuOpen=false;setNotice(m,!!m);render()}
function expire(){invalidate('Your session has expired. Sign in again.')}
function setSession(s){session={token:s.access_token,userId:s.user.id,expires:Date.now()+Number(s.expires_in)*1000};clearTimeout(expiryTimer);expiryTimer=setTimeout(expire,Math.min(2147483647,Math.max(0,session.expires-Date.now()-1000)))}
async function api(path,{method='GET',data,params={},authenticated=true,token,prefer}={}){
 const e=epoch;
 if(authenticated&&(!session||Date.now()>=session.expires)){expire();throw new Error('Sign in again.')}
 const headers={'apikey':PUBLIC_KEY,'Accept':'application/json'};
 const jwt=token??(authenticated?session?.token:null);
 if(jwt)headers.Authorization='Bearer '+jwt;
 if(data!==undefined)headers['Content-Type']='application/json';
 if(prefer)headers.Prefer=prefer;
 const q=new URLSearchParams(params).toString(),url=URL_ROOT+path+(q?'?'+q:'');
 let res;
 try{res=await fetch(url,{method,headers,body:data===undefined?undefined:JSON.stringify(data),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})}catch{throw new Error('Cannot reach MaTech database. Check your connection.')}
 if(e!==epoch)throw new Error('Session changed.');
 let body=null;try{body=await res.json()}catch{}
 if(!res.ok){
  if(res.status===401&&authenticated){expire();throw new Error('Sign in again.')}
  if(path.startsWith('/auth/')){if(res.status===429)throw new Error('Too many attempts. Try again later.');if(path.endsWith('/signup'))throw new Error('Registration could not be completed. Check your email and password, or contact your administrator.');throw new Error('Sign-in failed. Check your credentials and email confirmation.');}
  const code=body?.code;
  if(res.status===403||code==='42501')throw new Error('Access denied by database permissions.');
  if(code==='23503')throw new Error('Linked records prevent this change. Check the related records.');
  if(code==='23505')throw new Error('A record with these details already exists.');
  if(code==='23514'||code==='23502'||code==='22P02')throw new Error('The record does not satisfy database validation.');
  throw new Error('Database request failed ('+res.status+'). Contact your administrator.');
 }
 return body;
}
const get=(table,params)=>api('/rest/v1/'+table,{params});
async function allRefs(table){
 const data=[];for(let start=0;start<5000;start+=200){
  const part=await get(table,{...scope(),select:'*',order:'id.asc',limit:'200',offset:String(start)});
  if(!Array.isArray(part))throw new Error('Unexpected response.');
  data.push(...part);if(part.length<200)return data;
 }
 throw new Error('Too many linked records for this editor. A searchable selector is required.');
}

let onboardingReady=false,platformAdmin=false,institutionRequests=[],requestView=false;
const institutionTypes=['club','academy','school','university','federation','association','sports_management'];
async function loadOnboarding(){
 onboardingReady=false;platformAdmin=false;institutionRequests=[];
 if(!session)return;
 const stamp=epoch;
 try{
  const admins=await get('platform_administrators',{select:'user_id',user_id:'eq.'+session.userId,active:'eq.true',limit:'1'});
  const isAdmin=admins.length===1;
  const requests=await get('institution_requests',{select:'id,requester_id,name,institution_type,sport,status,created_at,reviewed_at,organization_id',...(isAdmin?{}:{requester_id:'eq.'+session.userId}),order:'created_at.desc,id.asc',limit:'100'});
  if(epoch!==stamp||!session)return;
  platformAdmin=isAdmin;institutionRequests=requests;onboardingReady=true;
 }catch{ /* Missing extension or inaccessible API: preserve existing tenant console. */ }
}
function requestStatus(r){return '<span class="onboarding-status status-'+esc(r.status)+'">'+esc(title(r.status))+'</span>'}
function onboardingPage(){
 if(!onboardingReady)return '<section class="panel"><h2>Institution onboarding unavailable</h2><p class="sub">The administrator must install the onboarding extension or restore database access.</p>'+btn('request-refresh','Retry','ghost')+'</section>';
 const own=institutionRequests.filter(r=>r.requester_id===session.userId),pending=own.some(r=>r.status==='pending');
 const form='<form id="institution-request-form" class="onboarding-form"><div class="field"><label for="institution-name">Institution name</label><input id="institution-name" name="name" maxlength="120" required></div><div class="field"><label for="institution-type">Institution type</label><select id="institution-type" name="institution_type">'+institutionTypes.map(t=>'<option value="'+t+'">'+esc(title(t))+'</option>').join('')+'</select></div><div class="field"><label for="initial-sport">Primary sport</label><select id="initial-sport" name="sport">'+Object.keys(sports).map(t=>'<option value="'+t+'">'+esc(title(t))+'</option>').join('')+'</select></div><button class="btn" type="submit" '+(busy?'disabled':'')+'>Submit registration request</button></form>';
 return '<div class="onboarding-banner"><div class="market-overline">MATECH / INSTITUTIONS</div><h2>Bring your institution on board.</h2><p>Register an organization. After independent platform approval, its first workspace and owner membership are created together.</p></div><div class="onboarding-layout"><section class="panel"><div class="panelhead"><h2>Register institution</h2></div>'+(pending?'<p class="sub">You already have a pending request. Check its status below.</p>':form)+'</section><section class="panel"><div class="panelhead"><h2>Your requests</h2>'+btn('request-refresh','Refresh','ghost')+'</div>'+(own.length?own.map(r=>'<div class="onboarding-item"><div><strong>'+esc(r.name)+'</strong><small>'+esc(title(r.institution_type))+' · '+esc(title(r.sport))+'</small></div>'+requestStatus(r)+'</div>').join(''):'<p class="sub">No applications submitted.</p>')+'<p class="fine">After approval, refresh to load your new institution.</p></section></div>';
}
function platformPage(){
 if(!onboardingReady||!platformAdmin)return '<section class="panel"><h2>Platform access unavailable</h2></section>';
 const queue=institutionRequests.filter(r=>r.status==='pending'),reviewed=institutionRequests.filter(r=>r.status!=='pending');
 const renderRow=r=>'<tr><td><strong>'+esc(r.name)+'</strong><small class="request-meta">'+esc(r.created_at.slice(0,10))+'</small></td><td>'+esc(title(r.institution_type))+'</td><td>'+esc(title(r.sport))+'</td><td>'+requestStatus(r)+'</td><td>'+(r.status==='pending'&&r.requester_id!==session.userId?btn('request-approve','Approve','',r.id)+' '+btn('request-reject','Reject','danger',r.id):r.status==='pending'?'Independent reviewer required':'Reviewed')+'</td></tr>';
 return '<div class="onboarding-banner"><div class="market-overline">PLATFORM ADMINISTRATION</div><h2>Institution review centre</h2><p>Review new applications. This platform permission does not grant access to another institution’s sporting records.</p></div><div class="onboarding-layout"><section class="panel"><div class="micro">Pending in latest 100</div><h2 class="onboarding-number">'+queue.length+'</h2></section><section class="panel"><div class="micro">Reviewed in latest 100</div><h2 class="onboarding-number">'+reviewed.length+'</h2></section></div><section class="panel"><div class="panelhead"><h2>Registration requests</h2>'+btn('platform-refresh','Refresh','ghost')+'</div><p class="fine">Verify the requester’s authority outside MaTech before approval. Display limited to the most recent 100 requests.</p><div class="table-scroll"><table><thead><tr><th>Institution</th><th>Type</th><th>Sport</th><th>Status</th><th>Review</th></tr></thead><tbody>'+[...queue,...reviewed].map(renderRow).join('')+'</tbody></table></div>'+(!institutionRequests.length?'<p class="empty">No requests received.</p>':'')+'</section>';
}

async function bootstrap(){
 memberships=await get('organization_members',{select:'organization_id,role,active',user_id:'eq.'+session.userId,active:'eq.true'});
 const institutions=await get('organizations',{select:'id,name,institution_type',order:'name.asc'});
 orgs=institutions.flatMap(o=>{const m=memberships.find(m=>m.organization_id===o.id);return m?[{...o,role:m.role}]:[]});
 await chooseOrg(orgs[0]?.id||'');await loadOnboarding();
}
async function chooseOrg(id){
 org=orgs.find(o=>o.id===id)||null;workspace=null;workspaces=[];rows=[];references={};editor=null;page='overview';offset=0;
 if(org&&org.role!=='athlete'){workspaces=await get('workspaces',{organization_id:'eq.'+org.id,select:'id,name,sport',order:'sport.asc'});workspace=workspaces[0]||null;await loadDashboard()}
}
async function listPage(){
 rows=[];references={};editor=null;profileData=null;
 if(page==='overview'){await loadDashboard();return}
 if(!workspace||!canRead(page))return;
 const fields=schema[page].fields();
 const related=[...new Set(fields.filter(f=>f.type==='ref').map(f=>f.table))].filter(canRead);
 for(const t of related)references[t]=await allRefs(t);
 rows=await get(page,{...scope(),select:'*',order:'created_at.desc,id.asc',limit:String(limit+1),offset:String(offset)});if(page==='lineup_positions')await loadBoardPoints();
}
async function run(fn,{preserve=false}={}){
 if(busy)return;busy=true;const e=epoch;if(!preserve)setNotice('');render();
 try{await fn()}catch(ex){if(e===epoch)setNotice(ex.message||'Operation failed.',true)}
 finally{if(e===epoch){busy=false;render()}}
}
function label(t,r){return r.display_name||r.name||r.title||r.partner_name||r.id}
function showValue(f,r){const v=f.metric?r.metrics?.[f.key]:r[f.key];if(v==null||v==='')return '—';if(f.type==='ref')return esc(references[f.table]?.find(x=>x.id===v)?label(f.table,references[f.table].find(x=>x.id===v)):'Linked record');if(f.type==='select')return esc(f.values.find(x=>x[0]===v)?.[1]||title(v));return esc(v)}
function selectMarkup(key,values,value,optional){return `<select id="field-${esc(key)}" name="${esc(key)}" ${optional?'':'required'}>${optional?'<option value="">Unassigned / not set</option>':'<option value="">Select...</option>'}${values.map(([v,l])=>`<option value="${esc(v)}" ${String(value??'')===String(v)?'selected':''}>${esc(l)}</option>`).join('')}</select>`}
function editorField(f,r){const v=f.metric?r.metrics?.[f.key]:r[f.key];let input='';
 if(f.type==='ref')input=selectMarkup(f.key,(references[f.table]||[]).map(x=>[x.id,label(f.table,x)]),v,f.optional);
 else if(f.type==='select')input=selectMarkup(f.key,f.values,v,f.optional);
 else if(f.type==='textarea')input=`<textarea id="field-${f.key}" name="${f.key}" rows="4" maxlength="2000" ${f.optional?'':'required'}>${esc(v)}</textarea>`;
 else input=`<input id="field-${f.key}" name="${f.key}" type="${f.type}" value="${esc(v)}" ${f.optional?'':'required'} ${f.type==='number'?`min="${f.min}" max="${f.max}" step="${f.step}"`:f.type==='text'?'maxlength="120"':''}>`;
 return `<div class="field"><label for="field-${f.key}">${esc(f.label)}${f.optional?' (optional)':''}</label>${input}</div>`;
}

const showcaseTabs=[['lineups','Tactical room','Set the shape. Move players. Prepare the next fixture.'],['athletes','Squad hub','A single view of athlete records and development.'],['training_logs','Performance lab','Turn recorded training and match data into clear comparisons.']];
function showcaseContent(k){
 const markers=[[26,90],[80,28],[80,69],[80,111],[80,152],[151,45],[151,90],[151,135],[237,29],[270,90],[237,151]];
 if(k==='lineups')return '<div class="preview-tactic"><div class="preview-pitch"><svg viewBox="0 0 320 180" role="img" aria-label="Illustrative 4-3-3 football formation"><g fill="none" stroke="#a3c8b9" stroke-opacity=".65" stroke-width=".8"><rect x="5" y="5" width="310" height="170"/><path d="M160 5v170M5 45h45v90H5m310-90h-45v90h45M5 71h17v38H5m310-38h-17v38h17"/><circle cx="160" cy="90" r="23"/></g>'+markers.map(([x,y],i)=>'<g><circle cx="'+x+'" cy="'+y+'" r="10" fill="#32e6c3" opacity=".15"/><circle cx="'+x+'" cy="'+y+'" r="6.5" fill="#32e6c3" stroke="#cbfff1" stroke-width=".7"/><text x="'+x+'" y="'+(y+2.5)+'" font-size="7" text-anchor="middle" fill="#062c27" font-weight="800">'+(i+1)+'</text></g>').join('')+'</svg></div><div class="preview-lineup"><div class="preview-mini-label">FORMATION</div><strong>4–3–3</strong><div class="preview-mini-label">STARTING XI</div>'+[['01','Goalkeeper'],['04','Defender'],['08','Midfielder'],['09','Forward']].map(([n,p])=>'<div class="preview-list-row"><span>'+n+'</span>'+p+'</div>').join('')+'</div></div>';
 if(k==='athletes')return '<div class="preview-roster">'+[['07','AM','Midfielder','84'],['09','JO','Forward','89'],['04','NK','Defender','81']].map(([n,i,p,r])=>'<article><div class="preview-player-art"><span>'+n+'</span><b>'+i+'</b><small>DEMO ATHLETE</small></div><div class="preview-player-data"><div><strong>'+p+'</strong><span>Recorded rating</span></div><b>'+r+'</b></div></article>').join('')+'</div>';
 return '<div class="preview-analysis"><div><span class="preview-mini-label">SAMPLE SESSION LOAD</span><strong>420 <small>AU</small></strong><div class="preview-chart" role="img" aria-label="Illustrative training loads of 240, 360, 300, 480, 420 and 360 arbitrary units">'+[240,360,300,480,420,360].map((v,i)=>'<div><span>'+v+'</span><i class="preview-bar b'+i+'"></i><small>S'+(i+1)+'</small></div>').join('')+'</div></div><div class="preview-analysis-aside"><span class="preview-mini-label">DEVELOPMENT</span><strong>72%</strong><div class="preview-progress"><i></i></div><p>Illustrative target completion</p></div></div>';
}
function showcase(){
 return '<section id="platform" class="arena-showcase"><div class="arena-showcase-intro"><div class="market-overline">THE PLATFORM / 01</div><h2>Built for the<br>touchline.</h2><p>Take a closer look at the tools behind the game. From squad planning to athlete development.</p><div class="showcase-tabs" role="group" aria-label="Product preview">'+showcaseTabs.map(([k,t,d],i)=>'<button type="button" class="showcase-tab '+(!i?'is-active':'')+'" data-action="preview-tab" data-id="'+k+'" aria-pressed="'+(!i)+'">'+uiIcon(k)+'<span><strong>'+t+'</strong><small>'+d+'</small></span><span aria-hidden="true">↗</span></button>').join('')+'</div><a class="showcase-link" href="./demo.html">Enter the interactive demo <span>→</span></a></div><div class="arena-preview"><div class="preview-window-head"><div><i></i><strong>MaTech / Workspace preview</strong></div><span>Illustrative data</span></div><div class="preview-window-body"><div class="preview-sidebar" aria-hidden="true">'+['overview','athletes','lineups','training_logs'].map(k=>'<span>'+uiIcon(k)+'</span>').join('')+'</div><div class="preview-main"><div class="preview-main-heading"><div><span class="preview-mini-label">FOOTBALL / SAMPLE WORKSPACE</span><h3 id="preview-title">Tactical room</h3></div><span class="preview-indicator">PREVIEW</span></div><div id="preview-content">'+showcaseContent('lineups')+'</div><div class="preview-foot"><span>Illustrative interface, not live institution data.</span><a href="./demo.html">Explore demo ↗</a></div></div></div></div></section>';
}

function login(){
 const register=authMode==='signup';
 return `<div class="market-landing"><header class="market-header"><a class="market-brand" href="#top" aria-label="MaTech homepage">${brand()}</a><nav aria-label="Main navigation"><a href="#platform">Platform</a><a href="#sports">Sports</a><a href="./demo.html">Explore demo</a></nav><div class="market-header-actions"><a class="market-link" href="#access" data-action="auth-signin">Sign in</a><a class="market-cta market-cta-small" href="#access" data-action="auth-signup">Create account <span aria-hidden="true">↗</span></a></div></header><section class="market-hero" id="top"><div class="hero-stadium">${photo("stadium",true)}</div><div class="market-hero-copy"><div class="market-overline"><span class="market-status-dot"></span> SPORTS OPERATIONS / KENYA</div><h1>OWN THE<br><span>GAME.</span></h1><p>One command centre for coaches, athletes and sporting institutions. From the training ground to the next competition.</p><div class="market-hero-actions"><a class="market-cta" href="#access" data-action="auth-signup">Get started <span aria-hidden="true">↗</span></a><a class="market-outline" href="./demo.html">Explore the demo <span aria-hidden="true">→</span></a></div></div><div class="hero-location"><span class="market-status-dot"></span><div><strong>Kasarani Stadium</strong><small>Nairobi, Kenya</small></div></div></section><div class="arena-sport-ribbon"><span>FOOTBALL</span><span>RUGBY</span><span>ATHLETICS</span><span>BASKETBALL</span></div>${showcase()}<section class="market-sports" id="sports"><div class="market-section-heading"><div><div class="market-overline">CHOOSE YOUR FIELD</div><h2>Made for the field.</h2></div></div><div class="market-sports-grid">${[['Football','11-a-side tactical management','football'],['Rugby','Squad and set-piece operations','rugby'],['Athletics','Events and individual progression','athletics'],['Basketball','Roster and match reporting','basketball']].map(([name,d,k])=>`<a class="market-sport-card sport-${k}" href="./demo.html?sport=${encodeURIComponent(name)}">${photo(k)}<div class="sport-card-caption"><small>${esc(sportPhotos[k].location.toUpperCase())}</small><h3>${name}</h3><p>${d}</p></div><span aria-hidden="true">↗</span></a>`).join('')}</div></section><section id="access" class="market-access"><div class="market-access-copy"><div class="market-overline">INSTITUTIONAL ACCESS</div><h2>Ready for<br>the next season?</h2><p>Sign in to your workspace or register an account. Your institution administrator controls membership and access to records.</p><a href="./demo.html" class="market-outline">Try the fictional demo →</a></div><div class="cloud-form market-account"><div class="auth-tabs" role="group" aria-label="Account access"><button type="button" data-action="auth-signin" aria-pressed="${!register}" class="${!register?'active':''}" ${busy?'disabled':''}>Sign in</button><button type="button" data-action="auth-signup" aria-pressed="${register}" class="${register?'active':''}" ${busy?'disabled':''}>Create account</button></div><h2>${register?'Create your MaTech account':'Welcome back'}</h2><p class="sub">${register?'Register with your email. Your institution administrator will grant workspace access.':'Sign in to your institutional workspace.'}</p>${notice()}<form id="${register?'signup-form':'login-form'}"><div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="username" value="${esc(authEmail)}" required ${busy?'disabled':''}></div><div class="field"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="${register?'new-password':'current-password'}" ${register?'minlength="12"':''} required ${busy?'disabled':''}></div>${register?`<div class="field"><label for="confirm-password">Confirm password</label><input id="confirm-password" name="confirmation" type="password" autocomplete="new-password" minlength="12" required ${busy?'disabled':''}></div><p class="fine">Use at least 12 characters. Email verification may be required.</p>`:''}<button class="btn market-submit" type="submit" ${busy?'disabled':''}>${busy?(register?'Creating account…':'Signing in…'):(register?'Create account':'Sign in')}</button></form></div></section><footer class="market-footer">${brand()}<span>Sports management & intelligence · <a href="./photo-credits.html">Photography & credits</a></span><a href="#top">Back to top ↑</a></footer></div>`;
}

const sportPhotos={
 football:{id:'1768492263433-b81fdcdce0e9',alt:'Football practice under floodlights in Nairobi, Kenya',location:'Nairobi'},
 athletics:{id:'1769878621200-ed1431057a3b',alt:'Athletes preparing to race in Nairobi, Kenya',location:'Nairobi'},
 rugby:{url:'https://upload.wikimedia.org/wikipedia/commons/0/08/Kenyaschoolrugby.jpg',alt:'RVA and Mang’u school rugby scrum in Kenya',location:'Kenya'},
 basketball:{url:'https://upload.wikimedia.org/wikipedia/commons/1/1c/Homabay_kmtc_branch_basketball_team_training.jpg',alt:'College basketball training at Homa Bay, Kenya',location:'Homa Bay'},
 stadium:{url:'https://upload.wikimedia.org/wikipedia/commons/9/9c/Inside_the_Kasarani_Stadium.jpg',alt:'Inside Kasarani Stadium in Nairobi, Kenya',location:'Kasarani, Nairobi'}
};
function photo(k,hero=false){
 const p=sportPhotos[hero?'stadium':k];if(!p)return '';
 const url=w=>'https://images.unsplash.com/photo-'+p.id+'?auto=format&fit=max&w='+w+'&q=84';
 const src=p.url||url(960);
 const responsive=p.id?' srcset="'+[480,800,1280,1920,2560,3840].map(w=>url(w)+' '+w+'w').join(', ')+'" sizes="(max-width: 720px) 100vw, 45vw"':'';
 return '<img class="'+(hero?'arena-photo':'sport-photo')+'" src="'+src+'"'+responsive+' alt="'+esc(p.alt)+'" '+(hero?'fetchpriority="high"':'loading="lazy"')+' decoding="async" referrerpolicy="no-referrer">';
}
let dashboardData={}, profileData=null, boardPoints=[], boardPlayer='';
const dashboardFields={athletes:'id,display_name,rating,position,status,jersey_number',squads:'id,name',training_sessions:'id,title,session_date,status',fixtures:'id,title,event_date,status,opponent,result',development_plans:'id,title,progress,status,review_date',training_logs:'id,minutes,effort,session_load,attendance,created_at'};
async function loadDashboard(){
 dashboardData={};if(!workspace)return;
 const today=new Date().toISOString().slice(0,10), stamp=epoch, workspaceId=workspace.id;
 const result=await Promise.all(Object.keys(dashboardFields).filter(canRead).map(async t=>{
 const params={...scope(),select:dashboardFields[t],limit:'6',order:'created_at.desc,id.asc'};
 if(t==='fixtures'){params.event_date='gte.'+today;params.status='eq.scheduled';params.order='event_date.asc,id.asc'}
 if(t==='training_sessions'){params.session_date='gte.'+today;params.status='eq.scheduled';params.order='session_date.asc,id.asc'}
 try{return [t,await get(t,params)]}catch(e){return [t,null]}
 }));
 if(epoch===stamp&&workspace?.id===workspaceId)dashboardData=Object.fromEntries(result);
}
const recent=t=>Array.isArray(dashboardData[t])?dashboardData[t]:[];
const available=t=>Array.isArray(dashboardData[t]);
function meterMarkup(v,max=100){return '<meter class="command-meter" min="0" max="'+Math.max(1,max)+'" value="'+Math.max(0,Math.min(Math.max(1,max),Number(v)||0))+'"></meter>'}
function eventRows(t,dateKey){
 if(!available(t))return '<p class="fine">Records unavailable.</p>';
 const list=recent(t);if(!list.length)return '<p class="fine">No upcoming scheduled records.</p>';
 return list.map(r=>'<div class="command-event"><time>'+esc(r[dateKey])+'</time><div><strong>'+esc(r.title)+'</strong><small>'+esc(r.opponent||title(r.status))+'</small></div></div>').join('');
}
function commandPanel(t,label,content){return '<section class="panel command-panel"><div class="panelhead"><h2>'+esc(label)+'</h2>'+btn('module','Open','ghost',t)+'</div>'+content+'</section>'}

function commandDashboard(){
 const athletes=recent('athletes'),rated=athletes.filter(a=>a.rating!=null&&Number.isFinite(Number(a.rating)));
 const avg=rated.length?(rated.reduce((s,a)=>s+Number(a.rating),0)/rated.length).toFixed(1):'—';
 const cards=[['athletes','Recent athletes',available('athletes')?athletes.length:'—','Latest 6 records'],['athletes','Average rating',avg,'Recent rated athletes'],['training_sessions','Training sessions',available('training_sessions')?recent('training_sessions').length:'—','Next 6 scheduled'],['fixtures','Competitions',available('fixtures')?recent('fixtures').length:'—','Next 6 scheduled']].filter(x=>canRead(x[0]));
 const loads=recent('training_logs'),max=Math.max(1,...loads.map(x=>Number(x.session_load)||0));
 const fixture=recent('fixtures')[0], training=recent('training_sessions')[0];
 const next=[fixture?{...fixture,when:fixture.event_date,kind:'Competition',module:'fixtures'}:null,training?{...training,when:training.session_date,kind:'Training',module:'training_sessions'}:null].filter(Boolean).sort((a,b)=>String(a.when).localeCompare(String(b.when)))[0];
 const roster=available('athletes')?(athletes.map(a=>'<div class="command-athlete"><span class="mini-avatar">'+esc(String(a.display_name||'').split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase())+'</span><div><strong>'+esc(a.display_name)+'</strong><small>'+esc(a.position)+'</small></div><b>'+esc(a.rating??'—')+'</b></div>').join('')||'<div class="arena-empty">'+uiIcon('athletes')+'<strong>Build your squad</strong><span>Register athletes to populate this view.</span></div>'):'<p class="fine">Records unavailable.</p>';
 const loadChart=available('training_logs')?(loads.length?'<div class="arena-load-chart">'+loads.slice().reverse().map((p,i)=>'<div class="arena-load-row"><span>'+esc(String(p.created_at||'').slice(0,10)||'Entry '+(i+1))+'</span>'+meterMarkup(p.session_load,max)+'<b>'+esc(p.session_load??0)+' AU</b></div>').join('')+'</div><p class="fine">Latest recorded sessions · relative to the highest displayed load.</p>':'<div class="arena-empty">'+uiIcon('training_logs')+'<strong>No training load recorded</strong><span>Session duration × recorded effort appears here.</span></div>'):'<p class="fine">Records unavailable.</p>';
 const main=[],side=[];
 if(canRead('athletes'))main.push(commandPanel('athletes','Squad hub',roster));
 if(canRead('training_logs'))main.push(commandPanel('training_logs','Performance lab',loadChart));
 if(canRead('development_plans'))main.push(commandPanel('development_plans','Development targets',available('development_plans')?(recent('development_plans').map(p=>'<div class="command-progress"><div><strong>'+esc(p.title)+'</strong><span>'+esc(p.progress)+'%</span></div>'+meterMarkup(p.progress)+'</div>').join('')||'<p class="fine">No development plans yet.</p>'):'<p class="fine">Records unavailable.</p>'));
 if(canRead('fixtures'))side.push(commandPanel('fixtures','Competition calendar',eventRows('fixtures','event_date')));
 if(canRead('training_sessions'))side.push(commandPanel('training_sessions','Training schedule',eventRows('training_sessions','session_date')));
 const actions=['athletes','lineup_positions','training_sessions','fixtures'].filter(canRead);
 return '<div class="arena-matchday"><section class="command-hero">'+photo(workspace.sport==='basketball'?'stadium':workspace.sport)+'<div class="command-hero-copy"><div class="market-overline">'+esc(title(workspace.sport))+' / WORKSPACE</div><h2>'+esc(org.name)+'</h2><p>'+esc(workspace.name)+' · '+esc(title(org.role))+'</p>'+btn('dashboard-refresh','Refresh overview','ghost')+'</div></section><section class="arena-next"><div class="arena-next-label"><span class="market-status-dot"></span> NEXT ACTIVITY</div>'+(next?'<div class="arena-next-date">'+esc(next.when)+'</div><h2>'+esc(next.title)+'</h2><p>'+esc(next.kind)+(next.opponent?' · '+esc(next.opponent):'')+'</p>'+btn('module','View schedule','ghost',next.module):'<h2>No scheduled activity</h2><p>'+((available('fixtures')||available('training_sessions'))?'Plan the next session or competition.':'Schedule information is unavailable or restricted.')+'</p>')+'</section></div><div class="command-kpis">'+cards.map(([t,label,value,desc])=>'<section class="panel"><div class="kpi-head"><span class="micro">'+esc(label)+'</span><span class="kpi-icon">'+uiIcon(t)+'</span></div><strong>'+esc(value)+'</strong><small>'+esc(desc)+'</small></section>').join('')+'</div><div class="arena-quicknav">'+actions.map(t=>'<button type="button" data-action="module" data-id="'+t+'" '+(busy?'disabled':'')+'>'+uiIcon(t)+'<span>'+esc(schema[t].name)+'</span><span aria-hidden="true">↗</span></button>').join('')+'</div><div class="arena-ops-grid"><div class="arena-ops-main">'+main.join('')+'</div><aside class="arena-ops-side">'+side.join('')+'</aside></div>';
}
async function fetchProfile(id){
 const a=rows.find(r=>r.id===id);if(!a||!canRead('athletes'))return;
 profileData={athlete:a,plans:[],logs:[],reports:[],unavailable:[]};
 const stamp=epoch,ctx=profileData;
 await Promise.all([['development_plans','plans'],['training_logs','logs'],['match_reports','reports']].filter(([t])=>canRead(t)).map(async ([t,k])=>{
 try{const result=await get(t,{...scope(),athlete_id:'eq.'+id,select:'*',order:'created_at.desc,id.asc',limit:'6'});if(epoch===stamp&&profileData===ctx)ctx[k]=result}catch{if(epoch===stamp&&profileData===ctx)ctx.unavailable.push(k)}
 }));
}
function athleteProfile(){
 const p=profileData,a=p.athlete;
 const rowList=(items,fn,empty)=>items.length?items.map(fn).join(''):'<p class="fine">'+empty+'</p>';
 return '<section class="panel"><div class="panelhead"><div><h2>Athlete profile</h2><p class="sub">Recorded data · '+esc(workspace.name)+'</p></div>'+btn('profile-back','Back to roster','ghost')+'</div><div class="profile-grid"><div>'+playerCard(a)+'</div><div class="profile-facts"><h2>'+esc(a.display_name)+'</h2><p>'+esc(a.position)+' · #'+esc(a.jersey_number??'—')+'</p><div class="command-kpis profile-kpis"><section class="panel"><span class="micro">Manual rating</span><strong>'+esc(a.rating??'—')+'</strong></section><section class="panel"><span class="micro">Recent training entries</span><strong>'+esc(canRead('training_logs')&&!p.unavailable.includes('logs')?p.logs.length:'—')+'</strong></section></div>'+(canRead('development_plans')?'<h3>Development targets</h3>'+rowList(p.plans,r=>'<div class="command-progress"><div><strong>'+esc(r.title)+'</strong><span>'+esc(r.progress)+'%</span></div>'+meterMarkup(r.progress)+'<small>'+esc(r.coach_feedback||'')+'</small></div>',p.unavailable.includes('plans')?'Records unavailable.':'No recent plans.'):'')+(canRead('training_logs')?'<h3>Training history</h3>'+rowList(p.logs,r=>'<div class="command-event"><time>'+esc(String(r.created_at||'').slice(0,10))+'</time><div><strong>'+esc(r.attendance)+' · '+esc(r.minutes)+' min</strong><small>'+esc(r.session_load)+' AU · '+esc(r.test_name||'')+'</small></div></div>',p.unavailable.includes('logs')?'Records unavailable.':'No recent entries.'):'')+(canRead('match_reports')?'<h3>Competition reports</h3>'+rowList(p.reports,r=>'<div class="command-event"><time>'+esc(String(r.created_at||'').slice(0,10))+'</time><div><strong>'+esc(r.discipline||'Match report')+'</strong><small>'+esc(r.notes||'Statistics recorded')+'</small></div></div>',p.unavailable.includes('reports')?'Records unavailable.':'No recent reports.'):'')+'</div></div></section>';
}

function overview(){if(!org&&onboardingReady)return onboardingPage();if(!org)return '<section class="panel"><h2>No institution assigned</h2><p class="sub">Your account is registered and signed in. An administrator must approve your institution membership before records become available.</p></section>';
 if(org.role==='athlete')return '<section class="panel"><h2>Athlete access</h2><p class="sub">Individual athlete account permissions are not yet enabled. Staff records are not displayed here.</p></section>';
 if(!workspace)return `<section class="panel"><h2>No sporting workspace</h2><p class="sub">Create a sport workspace to begin managing records.</p>${admin()?btn('new-workspace','Create workspace'):''}</section>`;
 const visible=Object.keys(schema).filter(canRead);
 return commandDashboard()+`<details class="arena-directory"><summary>All workspace modules <span>${visible.length} available</span></summary><div class="panel"><div class="panelhead"><div><h2>${esc(org.name)}</h2><p class="sub">${esc(title(org.institution_type))} · ${esc(title(workspace.sport))} · ${esc(title(org.role))}</p></div><span class="cloud-live">Database workspace</span></div><p class="fine">Development environment — use fictional test records until access isolation and account security have been verified.</p></div><div class="cloud-overview">${visible.map(t=>`<section class="panel module-tile"><div class="module-glyph">${uiIcon(t)}</div><h2>${esc(schema[t].name)}</h2><p class="sub">${canWrite(t)?'View and manage records':'Read access'}</p>${btn('module','Open module','ghost',t)}</section>`).join('')}</div></details>`}
function navigation(){
 return navGroups.map(([label,keys])=>{
 const allowed=keys.filter(t=>t==='overview'||workspace&&canRead(t));
 if(!allowed.length)return '';
 return `<div class="nav-group"><div class="nav-group-label">${esc(label)}</div>${allowed.map(t=>`<button type="button" class="${page===t?'active':''}" data-action="module" data-id="${t}" ${page===t?'aria-current="page"':''} ${busy?'disabled':''}>${uiIcon(t)}<span>${esc(t==='overview'?'Overview':schema[t].name)}</span></button>`).join('')}</div>`;
 }).join('');
}
function playerCard(a){
 const rating=a.rating==null?'—':String(Number(a.rating)), name=a.display_name||'Athlete', initials=name.trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase(), squad=references.squads?.find(x=>x.id===a.squad_id);
 return `<article class="cloud-player"><div class="cloud-player-visual"><div class="cloud-player-score"><strong>${esc(rating)}</strong><small>RATING</small></div><span class="cloud-player-number">${a.jersey_number==null?'—':esc(String(a.jersey_number).padStart(2,'0'))}</span><span class="cloud-player-monogram">${esc(initials)}</span><span class="cloud-player-pos">${esc(a.position)}</span></div><div class="cloud-player-info"><div class="split"><span class="micro">${esc(squad?.name||'Unassigned')}</span><span class="pill ${a.status==='active'?'':'muted'}">${esc(title(a.status))}</span></div><h3>${esc(name)}</h3>${a.rating!=null?`<meter class="cloud-rating-meter" min="0" max="100" value="${Math.max(0,Math.min(100,Number(a.rating)||0))}" aria-label="Recorded rating"></meter>`:'<p class="fine">Rating not recorded</p>'}<div class="actions">${btn('details','Profile','ghost',a.id)}${canWrite('athletes')?btn('edit','Edit record','',a.id):''}</div></div></article>`;
}

let selectedBoardLineup='';
async function loadBoardPoints(){
 boardPoints=[];if(page!=='lineup_positions'||!workspace)return;
 const current=(references.lineups||[]).find(l=>l.id===selectedBoardLineup)||references.lineups?.[0];if(!current)return;
 const result=await get('lineup_positions',{...scope(),lineup_id:'eq.'+current.id,select:'*',order:'id.asc',limit:'200'});
 boardPoints=result;selectedBoardLineup=current.id;
}
function lineupBoard(){
 if(page!=='lineup_positions'||editor)return '';
 const sets=references.lineups||[];
 if(!sets.length)return '<section class="panel"><h2>Tactical board</h2><p class="sub">Create a lineup record before assigning athletes to positions.</p></section>';
 const current=sets.find(l=>l.id===selectedBoardLineup)||sets[0];
 const points=boardPoints.filter(r=>r.lineup_id===current.id);const picked=points.find(p=>p.id===boardPlayer);
 const sport=workspace.sport;
 let lines='';
 if(sport==='athletics')lines='<rect x="7" y="7" width="306" height="166" rx="82"/><rect x="18" y="18" width="284" height="144" rx="71"/><rect x="29" y="29" width="262" height="122" rx="60"/><rect x="40" y="40" width="240" height="100" rx="50"/>';
 else if(sport==='basketball')lines='<rect x="7" y="7" width="306" height="166"/><path d="M160 7v166M7 66h56v48H7m306-48h-56v48h56"/><circle cx="160" cy="90" r="22"/><path d="M7 20a70 70 0 0 1 0 140M313 20a70 70 0 0 0 0 140"/>';
 else if(sport==='rugby')lines='<rect x="7" y="7" width="306" height="166"/><path d="M27 7v166M81 7v166M160 7v166M239 7v166M293 7v166"/>';
 else lines='<rect x="7" y="7" width="306" height="166"/><path d="M160 7v166M7 47h47v86H7m306-86h-47v86h47M7 72h17v36H7m306-36h-17v36h17"/><circle cx="160" cy="90" r="22"/>';
 const markers=points.map(p=>{
 const a=references.athletes?.find(x=>x.id===p.athlete_id),x=14+292*Math.max(0,Math.min(100,Number(p.x)||0))/100,y=14+152*Math.max(0,Math.min(100,Number(p.y)||0))/100;
 const n=a?.jersey_number??'–';
 return '<g data-action="board-select" data-id="'+esc(p.id)+'" class="board-click '+(boardPlayer===p.id?'board-selected':'')+'"><title>'+esc(a?.display_name||'Athlete')+'</title><circle class="board-halo" cx="'+x+'" cy="'+y+'" r="10"/><circle class="board-dot" cx="'+x+'" cy="'+y+'" r="6.5"/><text x="'+x+'" y="'+(y+2.7)+'" text-anchor="middle" class="board-number">'+esc(n)+'</text></g>';
 }).join('');
 return '<section class="panel cloud-tactics"><div class="panelhead"><div><h2>Tactical board</h2><p class="sub">'+esc(current.name)+' · '+esc(current.formation)+'</p></div><div class="board-select"><label for="board-lineup">Lineup</label><select id="board-lineup" class="search">'+sets.map(l=>'<option value="'+esc(l.id)+'" '+(l.id===current.id?'selected':'')+'>'+esc(l.name)+'</option>').join('')+'</select></div></div><div class="arena-coach-grid"><div><div class="cloud-field"><svg viewBox="0 0 320 180" role="img" aria-label="Saved athlete coordinates for '+esc(current.name)+'"><g class="board-lines">'+lines+'</g>'+markers+'</svg></div><p class="fine">'+points.length+' saved positions'+(points.length===200?' (first 200)':'')+'. Select a player to adjust coordinates.</p></div><div class="arena-coach-roster"><div class="preview-mini-label">SAVED POSITIONS</div><div class="board-player-list">'+points.map(p=>btn('board-select',references.athletes?.find(a=>a.id===p.athlete_id)?.display_name||'Athlete',boardPlayer===p.id?'':'ghost',p.id)).join('')+'</div>'+(picked&&canWrite('lineup_positions')?'<div class="board-move"><span>Move selected player (5% per step)</span>'+['left','up','down','right'].map(d=>btn('board-move',({left:'←',up:'↑',down:'↓',right:'→'})[d],'ghost',d)).join('')+'</div>':'')+'</div></div></section>';
}

function tablePage(){if(page==='athletes'&&profileData&&!editor)return athleteProfile();const s=schema[page],fields=s.fields(),display=fields.filter(f=>f.type!=='textarea').slice(0,9),computed=page==='training_logs'?'Session load (AU)':page==='match_reports'&&workspace.sport==='football'?'Pass accuracy':page==='match_reports'&&workspace.sport==='basketball'?'FG percentage':'';
 const derived=r=>page==='training_logs'?esc(r.session_load):workspace.sport==='football'?r.metrics?.passes?esc((r.metrics.completed/r.metrics.passes*100).toFixed(1)+'%'):'—':r.metrics?.attempts?esc((r.metrics.made/r.metrics.attempts*100).toFixed(1)+'%'):'—';
 if(editor)return `<section class="panel cloud-editor"><div class="panelhead"><h2>${editor.id?'Edit':'Add'} record</h2>${btn('cancel','Cancel','ghost')}</div><form id="record-form"><div class="form-row">${fields.map(f=>editorField(f,editor)).join('')}</div><div class="form-actions">${editor.id?btn('delete','Delete','danger',editor.id):''}<span class="spacer"></span><button class="btn" type="submit" ${busy?'disabled':''}>${busy?'Saving…':'Save record'}</button></div></form></section>`;
 return lineupBoard()+`<section class="panel"><div class="panelhead"><div><h2>${esc(s.name)}</h2><p class="sub">${esc(workspace.name)} · ${canWrite(page)?'Manage records':'Read only'}</p></div><div class="cloud-actionbar">${btn('reload','Refresh','ghost')}${canWrite(page)?btn('add','+ Add record'):''}</div></div>${rows.length?(page==='athletes'?`<div class="cloud-player-grid">${rows.slice(0,limit).map(playerCard).join('')}</div>`:`<div class="table-scroll"><table><thead><tr>${display.map(f=>`<th>${esc(f.label)}</th>`).join('')}${computed?`<th>${computed}</th>`:''}<th>Action</th></tr></thead><tbody>${rows.slice(0,limit).map(r=>`<tr>${display.map(f=>`<td>${showValue(f,r)}</td>`).join('')}${computed?`<td>${derived(r)}</td>`:''}<td>${canWrite(page)?btn('edit','Edit','ghost',r.id):btn('details','Details','ghost',r.id)}</td></tr>`).join('')}</tbody></table></div>`):'<div class="empty">No records on this page.</div>'}<div class="cloud-pager">${offset?btn('prev','Previous','ghost'):''}<span class="caption">Page ${Math.floor(offset/limit)+1}</span>${rows.length>limit?btn('next','Next','ghost'):''}</div></section>`;
}
function workspaceForm(){return `<section class="panel cloud-editor"><h2>New sporting workspace</h2><p class="sub">One workspace per sport and institution.</p><form id="workspace-form"><div class="field"><label for="workspace-name">Workspace name</label><input id="workspace-name" name="name" maxlength="120" required></div><div class="field"><label for="field-sport">Sport</label>${selectMarkup('sport',Object.keys(sports).filter(s=>!workspaces.some(w=>w.sport===s)).map(s=>[s,title(s)]),'',false)}</div><div class="form-actions">${btn('cancel-workspace','Cancel','ghost')}<button class="btn" type="submit" ${busy?'disabled':''}>Create</button></div></form></section>`}
function shell(){
 const module=workspace&&canRead(page);const platformView=page==='platform-review'&&platformAdmin;
 return `<div class="shell cloud-shell"><aside class="rail ${menuOpen?'open':''}" id="cloud-rail">${brand()}<div class="arena-club-chip"><span class="arena-club-mark">${esc((org?.name||"MaTech").trim().split(/\s+/).map(w=>w[0]||"").slice(0,2).join("").toUpperCase())}</span><div><strong>${esc(org?.name||"MaTech")}</strong><small>${esc(workspace?title(workspace.sport):"Institutional access")}</small></div></div><nav class="nav" aria-label="Workspace navigation">${navigation()}<div class="nav-group"><div class="nav-group-label">Account & institution</div><button type="button" data-action="institution-onboard" ${busy?'disabled':''} class="${page==='institution-onboard'?'active':''}">${uiIcon('squads')}<span>Register institution</span></button>${platformAdmin?`<button type="button" data-action="platform-review" ${busy?'disabled':''} class="${platformView?'active':''}">${uiIcon('strategic_objectives')}<span>Platform review</span></button>`:''}</div></nav><div class="railfoot"><span class="dot"></span><span class="micro">Signed in</span><p>Institutional access</p><a class="btn ghost" href="./demo.html">Fictional demo</a><button type="button" class="btn ghost" data-action="logout">Sign out</button></div></aside><div class="workspace"><header class="topbar"><div class="split"><button type="button" class="icon-btn mobile" aria-label="Toggle navigation" aria-expanded="${menuOpen}" aria-controls="cloud-rail" data-action="menu">☰</button><strong class="cloud-module-name">${esc(module?schema[page].name:'Overview')}</strong></div><div class="right">${orgs.length?`<select id="organization" aria-label="Institution" ${busy?'disabled':''}>${orgs.map(o=>`<option value="${esc(o.id)}" ${o.id===org?.id?'selected':''}>${esc(o.name)}</option>`).join('')}</select>`:''}${workspaces.length?`<select id="workspace" aria-label="Sport workspace" ${busy?'disabled':''}>${workspaces.map(w=>`<option value="${esc(w.id)}" ${w.id===workspace?.id?'selected':''}>${esc(w.name)}</option>`).join('')}</select>`:''}${admin()&&workspaces.length<4?btn('new-workspace','+ Sport','ghost'):''}<span class="cloud-role">${esc(org?.role||'No membership')}</span></div></header><div class="page"><div class="heading"><div><div class="eyebrow">MaTech / ${esc(org?.name||'Institutional workspace')}</div><h1>${esc(platformView?'Platform administration':page==='institution-onboard'?'Institution registration':page==='workspace-new'?'Create workspace':module?schema[page].name:'Overview')}</h1></div><div class="cloud-actionbar">${busy?'<span class="cloud-top-note">Working…</span>':''}</div></div>${notice()}${platformView?platformPage():page==='institution-onboard'?onboardingPage():page==='workspace-new'&&admin()?workspaceForm():module?tablePage():overview()}</div></div></div>`;
}
function render(){root.innerHTML=session?shell():login()}
function validRecord(fields,fd){
 const data={},metrics={};for(const f of fields){const raw=String(fd.get(f.key)??'').trim();let value=raw;
  if(!raw){if(!f.optional)throw new Error('Enter '+f.label+'.');value=null}
  else if(f.type==='number'){value=Number(raw);if(!Number.isFinite(value)||value<f.min||value>f.max||(f.step==='1'&&!Number.isInteger(value)))throw new Error('Check '+f.label+'.')}
  else if(f.type==='select'&&!f.values.some(x=>x[0]===raw))throw new Error('Choose a valid '+f.label+'.');
  else if(f.type==='ref'&&!(references[f.table]||[]).some(x=>x.id===raw))throw new Error('Choose a valid '+f.label+'.');
  if(f.metric)metrics[f.key]=value;else data[f.key]=value;
 }
 if(page==='match_reports'){if((workspace.sport==='football'&&metrics.completed>metrics.passes)||(workspace.sport==='basketball'&&metrics.made>metrics.attempts))throw new Error('Completed attempts cannot exceed attempts.');data.metrics=metrics}
 if(page==='training_logs'&&data.attendance!=='present'&&(data.minutes!==0||data.effort!==0))throw new Error('Absent or excused athletes must have zero duration and effort.');
 return data;
}
async function saveRecord(data,id){
 if(!canWrite(page))throw new Error('You do not have write access.');
 const p={...scope(),id:'eq.'+id};
 const result=await api('/rest/v1/'+page,{method:id?'PATCH':'POST',params:id?p:{},data:id?data:{...data,organization_id:org.id,workspace_id:workspace.id},prefer:'return=representation'});
 if(!Array.isArray(result)||result.length!==1)throw new Error('No record was saved. Check your permission or refresh.');
 editor=null;offset=0;await listPage();setNotice('Record saved to MaTech.');
}
async function signOut(){const token=session?.token;invalidate();if(token){try{await api('/auth/v1/logout',{method:'POST',params:{scope:'local'},authenticated:false,token})}catch{setNotice('Signed out on this device. Server session revocation could not be verified.',true);render()}}}
root.addEventListener('submit',e=>{
 e.preventDefault();if(busy)return;const f=e.target,fd=new FormData(f);
 if(f.id==='signup-form'){
 const email=String(fd.get('email')||'').trim(),password=String(fd.get('password')||''),confirmation=String(fd.get('confirmation')||'');
 authEmail=email;
 if(password.length<12||password!==confirmation){setNotice('Use at least 12 characters and make sure both passwords match.',true);render();return}
 run(async()=>{await api('/auth/v1/signup',{method:'POST',params:{redirect_to:window.location.origin+'/'},data:{email,password},authenticated:false});authMode='signin';setNotice('If registration is available for this email, check your inbox for a confirmation link, then sign in. Your administrator must assign an institution.');});return
 }
 if(f.id==='login-form'){const email=String(fd.get('email')||'').trim(),password=String(fd.get('password')||'');if(!email||!password)return;authEmail=email;run(async()=>{const s=await api('/auth/v1/token',{method:'POST',params:{grant_type:'password'},data:{email,password},authenticated:false});if(!s?.access_token||!s?.user?.id||!Number.isFinite(Number(s.expires_in)))throw new Error('No valid session returned.');setSession(s);await bootstrap()});return}
 if(f.id==='institution-request-form'&&session&&onboardingReady){
 const name=String(fd.get('name')||'').trim(),institution_type=String(fd.get('institution_type')||''),sport=String(fd.get('sport')||'');
 if(!name||name.length>120||!institutionTypes.includes(institution_type)||!Object.hasOwn(sports,sport)){setNotice('Enter a valid institution name, type and sport.',true);render();return}
 run(async()=>{const r=await api('/rest/v1/institution_requests',{method:'POST',data:{name,institution_type,sport},prefer:'return=representation'});if(!Array.isArray(r)||r.length!==1)throw new Error('Registration request not saved.');await loadOnboarding();setNotice('Registration request submitted for independent approval.')});return
 }
 if(f.id==='record-form'&&session&&workspace&&canWrite(page)){let data;try{data=validRecord(schema[page].fields(),fd)}catch(ex){setNotice(ex.message,true);render();return}const key=editor?.id;editor={...(editor||{}),...data};run(()=>saveRecord(data,key));return}
 if(f.id==='workspace-form'&&admin()){const name=String(fd.get('name')||'').trim(),sport=String(fd.get('sport')||'');if(!name||!sports[sport]||workspaces.some(w=>w.sport===sport)){setNotice('Choose an unused sport and enter a name.',true);render();return}run(async()=>{const r=await api('/rest/v1/workspaces',{method:'POST',data:{organization_id:org.id,name,sport},prefer:'return=representation'});if(!Array.isArray(r)||r.length!==1)throw new Error('Workspace could not be created.');workspaces.push(r[0]);workspace=r[0];page='overview';await loadDashboard();setNotice('Sport workspace created.')});}
});
root.addEventListener('change',e=>{if(busy||!session)return;if(e.target.id==='board-lineup'){selectedBoardLineup=e.target.value;boardPlayer='';run(loadBoardPoints);return}if(e.target.id==='organization'){const value=e.target.value;run(()=>chooseOrg(value))}else if(e.target.id==='workspace'){const value=e.target.value;run(async()=>{workspace=workspaces.find(w=>w.id===value)||null;page='overview';editor=null;rows=[];references={};offset=0;profileData=null;await loadDashboard()})}});
root.addEventListener('click',e=>{
 const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action,k=el.dataset.id;
 if(a==='logout'){void signOut();return}
 if(!session&&a==='preview-tab'&&showcaseTabs.some(t=>t[0]===k)){const content=document.querySelector('#preview-content'),heading=document.querySelector('#preview-title');if(content&&heading){content.innerHTML=showcaseContent(k);heading.textContent=showcaseTabs.find(t=>t[0]===k)[1];root.querySelectorAll('.showcase-tab').forEach(b=>{const active=b.dataset.id===k;b.classList.toggle('is-active',active);b.setAttribute('aria-pressed',String(active))})}return}
 if(!session&&!busy&&(a==='auth-signin'||a==='auth-signup')){authEmail=document.querySelector('#email')?.value||authEmail;authMode=a==='auth-signup'?'signup':'signin';setNotice('');render();document.querySelector('#access')?.scrollIntoView?.({block:'start'});return}
 if(busy||!session)return;
 if(a==='menu'){menuOpen=!menuOpen;render();return}
 if(a==='institution-onboard'){page='institution-onboard';menuOpen=false;run(loadOnboarding);return}
 if(a==='platform-review'&&platformAdmin){page='platform-review';menuOpen=false;run(loadOnboarding);return}
 if(a==='request-refresh'){run(async()=>{await bootstrap();page=org?'overview':'institution-onboard'});return}
 if(a==='platform-refresh'&&platformAdmin){run(loadOnboarding);return}
 if((a==='request-approve'||a==='request-reject')&&platformAdmin&&onboardingReady){
 const r=institutionRequests.find(x=>x.id===k&&x.status==='pending'&&x.requester_id!==session.userId);if(!r)return;
 const status=a==='request-approve'?'approved':'rejected';
 if(!window.confirm((status==='approved'?'Approve and create institution: ':'Reject application: ')+r.name+'?'))return;
 run(async()=>{const result=await api('/rest/v1/institution_requests',{method:'PATCH',params:{id:'eq.'+r.id,status:'eq.pending'},data:{status},prefer:'return=representation'});if(!Array.isArray(result)||result.length!==1)throw new Error('Request was not reviewed. Refresh to check its current status.');await loadOnboarding();setNotice(status==='approved'?'Institution and first sporting workspace created.':'Request rejected.')});return
 }
 if(a==='board-select'&&page==='lineup_positions'&&boardPoints.some(p=>p.id===k)){boardPlayer=k;render();return}
 if(a==='board-move'&&page==='lineup_positions'&&canWrite(page)){const p=boardPoints.find(r=>r.id===boardPlayer);if(!p||!['left','right','up','down'].includes(k))return;const clamp=n=>Math.max(0,Math.min(100,n));const data={x:clamp(Number(p.x)+(k==='left'?-5:k==='right'?5:0)),y:clamp(Number(p.y)+(k==='up'?-5:k==='down'?5:0))};run(async()=>{const result=await api('/rest/v1/lineup_positions',{method:'PATCH',params:{...scope(),id:'eq.'+p.id,lineup_id:'eq.'+p.lineup_id},data,prefer:'return=representation'});if(!Array.isArray(result)||result.length!==1)throw new Error('Position was not saved.');await listPage();setNotice('Player position saved.')});return}
 if(a==='module'&&(k==='overview'||workspace&&canRead(k))){run(async()=>{page=k;offset=0;menuOpen=false;await listPage()});return}
 if(a==='new-workspace'&&admin()){page='workspace-new';setNotice('');render();return}
 if(a==='cancel-workspace'){page='overview';render();return}
 if(a==='reload'||a==='prev'||a==='next'){run(async()=>{if(a==='prev')offset=Math.max(0,offset-limit);if(a==='next')offset+=limit;await listPage()});return}
 if(a==='add'&&canWrite(page)){editor={};setNotice('');render();return}
 if(a==='edit'&&canWrite(page)){profileData=null;editor=rows.find(r=>r.id===k)||null;setNotice('');render();return}
 if(a==='cancel'){editor=null;setNotice('');render();return}
 if(a==='profile-back'){profileData=null;render();return}
 if(a==='dashboard-refresh'){run(loadDashboard);return}
 if(a==='details'&&page==='athletes'&&canRead(page)){run(()=>fetchProfile(k));return}
 if(a==='details'&&canRead(page)){const r=rows.find(r=>r.id===k);if(r){setNotice(schema[page].fields().map(f=>f.label+': '+String(f.metric?r.metrics?.[f.key]??'—':f.type==='ref'?references[f.table]?.find(x=>x.id===r[f.key])?label(f.table,references[f.table].find(x=>x.id===r[f.key])):'Linked record':r[f.key]??'—')).join(' · '));render()}return}
 if(a==='delete'&&canWrite(page)&&editor?.id===k&&window.confirm('Permanently delete this record?')){run(async()=>{const result=await api('/rest/v1/'+page,{method:'DELETE',params:{...scope(),id:'eq.'+k},prefer:'return=representation'});if(!Array.isArray(result)||result.length!==1)throw new Error('No record deleted. Check your permissions.');offset=0;await listPage();setNotice('Record deleted.')})}
});
if(typeof window!=='undefined'&&window.location&&window.history){
 const hash=window.location.hash||'';
 const search=window.location.search||'';
 if(/(?:^|[&#?])(access_token|refresh_token|error|error_code|code)=/.test(hash+search)){
  window.history.replaceState(null,'',window.location.pathname);
  setNotice('Return to sign in after confirming your email. If verification failed, contact your administrator.');
 }
}
render();
})();
