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
function invalidate(m=''){epoch++;clearTimeout(expiryTimer);session=null;memberships=[];orgs=[];org=null;workspace=null;workspaces=[];rows=[];references={};editor=null;busy=false;page='overview';offset=0;menuOpen=false;setNotice(m,!!m);render()}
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
async function bootstrap(){
 memberships=await get('organization_members',{select:'organization_id,role,active',user_id:'eq.'+session.userId,active:'eq.true'});
 const institutions=await get('organizations',{select:'id,name,institution_type',order:'name.asc'});
 orgs=institutions.flatMap(o=>{const m=memberships.find(m=>m.organization_id===o.id);return m?[{...o,role:m.role}]:[]});
 await chooseOrg(orgs[0]?.id||'');
}
async function chooseOrg(id){
 org=orgs.find(o=>o.id===id)||null;workspace=null;workspaces=[];rows=[];references={};editor=null;page='overview';offset=0;
 if(org&&org.role!=='athlete'){workspaces=await get('workspaces',{organization_id:'eq.'+org.id,select:'id,name,sport',order:'sport.asc'});workspace=workspaces[0]||null}
}
async function listPage(){
 rows=[];references={};editor=null;
 if(!workspace||!canRead(page))return;
 const fields=schema[page].fields();
 const related=[...new Set(fields.filter(f=>f.type==='ref').map(f=>f.table))].filter(canRead);
 for(const t of related)references[t]=await allRefs(t);
 rows=await get(page,{...scope(),select:'*',order:'created_at.desc,id.asc',limit:String(limit+1),offset:String(offset)});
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
function login(){
 const register=authMode==='signup';
 return `<div class="market-landing"><header class="market-header"><a class="market-brand" href="#top" aria-label="MaTech homepage">${brand()}</a><nav aria-label="Main navigation"><a href="#platform">Platform</a><a href="#sports">Sports</a><a href="./demo.html">Explore demo</a></nav><div class="market-header-actions"><a class="market-link" href="#access" data-action="auth-signin">Sign in</a><a class="market-cta market-cta-small" href="#access" data-action="auth-signup">Create account <span aria-hidden="true">↗</span></a></div></header><section class="market-hero" id="top"><div class="market-hero-copy"><div class="market-overline"><span class="market-status-dot"></span> MATECH INTELLIGENTE</div><h1>THE GAME.<br> <span>YOUR CONTROL.</span></h1><p>The connected sports management platform for clubs, academies, schools and federations. Build your squad. Plan your season. Track every performance.</p><div class="market-hero-actions"><a class="market-cta" href="#access" data-action="auth-signup">Get started <span aria-hidden="true">↗</span></a><a class="market-outline" href="./demo.html">Explore the demo <span aria-hidden="true">→</span></a></div><div class="market-sport-line"><span>FOOTBALL</span><span>RUGBY</span><span>ATHLETICS</span><span>BASKETBALL</span></div></div><div class="market-hero-art"><div class="arena-coordinate">MATECH / FIELD OPERATIONS <span>01 — 04</span></div><svg class="arena-art" viewBox="0 0 760 520" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Original isometric sports stadium illustration"><defs><linearGradient id="arena-grass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#166c68"/><stop offset="1" stop-color="#103a48"/></linearGradient><linearGradient id="arena-wall" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#25394d"/><stop offset="1" stop-color="#101c2a"/></linearGradient><linearGradient id="arena-tier"><stop stop-color="#263748"/><stop offset=".5" stop-color="#35455f"/><stop offset="1" stop-color="#1d2d42"/></linearGradient><radialGradient id="arena-glow"><stop stop-color="#20e7d7" stop-opacity=".24"/><stop offset="1" stop-color="#20e7d7" stop-opacity="0"/></radialGradient><filter id="arena-light"><feGaussianBlur stdDeviation="3"/></filter></defs><ellipse cx="390" cy="380" rx="360" ry="132" fill="url(#arena-glow)"/><g opacity=".3" stroke="#37dcca" fill="none" stroke-width="1"><path d="M30 350L382 145 733 350 382 503Z"/><path d="M97 350L382 186 667 350 382 473Z"/><path d="M157 350L382 223 608 350 382 444Z"/><path d="M382 145v358M30 350h703"/></g><g><path d="M86 266L382 94 681 267 681 348 382 503 86 348Z" fill="url(#arena-wall)" stroke="#426a78" stroke-width="1"/><path d="M86 266L382 94 681 267 382 440Z" fill="#172b3c" stroke="#36d0c5" stroke-opacity=".7" stroke-width="2"/><path d="M116 267L382 113 650 267 382 420Z" fill="url(#arena-tier)" stroke="#455e72"/><path d="M146 267L382 132 619 267 382 402Z" fill="#0b1e2d" stroke="#62a7ad"/><path d="M116 267L382 113 650 267 382 420ZM128 267L382 120 638 267 382 413ZM137 267L382 126 629 267 382 407Z" fill="none" stroke="#6e859d" stroke-opacity=".43"/><path d="M159 267L382 140 605 267 382 394Z" fill="url(#arena-grass)" stroke="#79f2dc" stroke-width="1.4"/><g transform="matrix(.806 -.46 .806 .46 159 267)"><rect x="0" y="0" width="277" height="277" fill="none" stroke="#b0eddb" stroke-opacity=".8" stroke-width="1.4"/><g fill="#b2f9df" opacity=".065"><rect x="0" y="0" width="35" height="277"/><rect x="70" y="0" width="35" height="277"/><rect x="140" y="0" width="35" height="277"/><rect x="210" y="0" width="35" height="277"/></g><g stroke="#b9f1e0" stroke-opacity=".8" stroke-width="1.2" fill="none"><path d="M138.5 0v277M0 62h48v153H0m277-153h-48v153h48M0 104h19v69H0m277-69h-19v69h19"/><circle cx="138.5" cy="138.5" r="36"/></g><g fill="#33e9c8" stroke="#dbfff3" stroke-width="1.2"><circle cx="24" cy="138" r="6"/><circle cx="78" cy="38" r="6"/><circle cx="78" cy="105" r="6"/><circle cx="78" cy="172" r="6"/><circle cx="78" cy="239" r="6"/><circle cx="147" cy="65" r="6"/><circle cx="147" cy="138" r="6"/><circle cx="147" cy="212" r="6"/><circle cx="225" cy="42" r="6"/><circle cx="247" cy="138" r="6"/><circle cx="225" cy="235" r="6"/></g></g><path d="M86 348L382 503 681 348M86 313L382 469 681 313" stroke="#3e7380" stroke-opacity=".62" fill="none"/><path d="M86 282L382 439 681 282" stroke="#32e6c3" stroke-width="3" fill="none" filter="url(#arena-light)"/><path d="M86 282L382 439 681 282" stroke="#32e6c3" stroke-width="1.2" fill="none"/><g fill="#9774ed"><path d="M110 308l37 21v8l-37-20zM183 347l38 21v8l-38-20zM250 383l38 21v8l-38-20zM477 388l38-21v8l-38 21zM550 348l38-21v8l-38 21zM620 309l38-21v8l-38 21z"/></g><g stroke="#5f8999" stroke-width="3"><path d="M120 248V119M642 248V119M382 109V38"/></g><g fill="#d2fff3" stroke="#67ffe0"><path d="M103 108h34v14h-34zM625 108h34v14h-34zM365 27h34v14h-34z"/></g><g fill="#3de8db" opacity=".5" filter="url(#arena-light)"><ellipse cx="120" cy="115" rx="23" ry="10"/><ellipse cx="642" cy="115" rx="23" ry="10"/><ellipse cx="382" cy="34" rx="23" ry="10"/></g></g><g fill="none" stroke="#5bcbbf" stroke-opacity=".5" stroke-dasharray="4 6"><path d="M120 115H45v-30h90M642 115h72v-25h-95M382 503v-26"/></g></svg><div class="arena-caption"><span><i></i> MULTI-SPORT WORKSPACE</span><span>TACTICAL VIEW / CONCEPT</span></div></div></section><section id="platform" class="market-platform"><div class="market-section-heading"><div><div class="market-overline">THE PLATFORM</div><h2>Every department. One workspace.</h2></div><a href="./demo.html">Explore tools ↗</a></div><div class="market-feature-grid">${[{k:'lineups',t:'Tactical control',d:'Build lineups and manage player positions.'},{k:'athletes',t:'Athlete management',d:'Manage squads, profiles and development targets.'},{k:'match_reports',t:'Performance tracking',d:'Record sport-specific statistics and competition results.'},{k:'strategic_objectives',t:'Institutional operations',d:'Track objectives, equipment and partnerships.'}].map((f,i)=>`<article class="market-feature"><div class="market-feature-top"><div class="market-hex">${uiIcon(f.k)}</div><span>0${i+1}</span></div><h3>${esc(f.t)}</h3><p>${esc(f.d)}</p></article>`).join('')}</div></section><section class="market-sports" id="sports"><div class="market-section-heading"><div><div class="market-overline">CHOOSE YOUR FIELD</div><h2>Built for multiple disciplines.</h2></div></div><div class="market-sports-grid">${[['Football','11-a-side tactical management','football'],['Rugby','Squad and set-piece operations','rugby'],['Athletics','Events and individual progression','athletics'],['Basketball','Roster and match reporting','basketball']].map(([name,d,k])=>`<a class="market-sport-card sport-${k}" href="./demo.html"><svg viewBox="0 0 120 68" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width=".8">${k==='athletics'?'<rect x="8" y="8" width="104" height="52" rx="26"/><rect x="13" y="13" width="94" height="42" rx="21"/><rect x="18" y="18" width="84" height="32" rx="16"/>':k==='basketball'?'<rect x="6" y="5" width="108" height="58"/><path d="M60 5v58M6 24h22v20H6m108-20H92v20h22"/><circle cx="60" cy="34" r="10"/>':k==='rugby'?'<rect x="6" y="5" width="108" height="58"/><path d="M16 5v58M38 5v58M60 5v58M82 5v58M104 5v58"/>':'<rect x="6" y="5" width="108" height="58"/><path d="M60 5v58M6 19h18v30H6m108-30H96v30h18"/><circle cx="60" cy="34" r="10"/>'}</g></svg><div><h3>${name}</h3><p>${d}</p></div><span aria-hidden="true">↗</span></a>`).join('')}</div></section><section id="access" class="market-access"><div class="market-access-copy"><div class="market-overline">INSTITUTIONAL ACCESS</div><h2>Ready for<br>the next season?</h2><p>Sign in to your workspace or register an account. Your institution administrator controls membership and access to records.</p><a href="./demo.html" class="market-outline">Try the fictional demo →</a></div><div class="cloud-form market-account"><div class="auth-tabs" role="group" aria-label="Account access"><button type="button" data-action="auth-signin" aria-pressed="${!register}" class="${!register?'active':''}" ${busy?'disabled':''}>Sign in</button><button type="button" data-action="auth-signup" aria-pressed="${register}" class="${register?'active':''}" ${busy?'disabled':''}>Create account</button></div><h2>${register?'Create your MaTech account':'Welcome back'}</h2><p class="sub">${register?'Register with your email. Your institution administrator will grant workspace access.':'Sign in to your institutional workspace.'}</p>${notice()}<form id="${register?'signup-form':'login-form'}"><div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="username" value="${esc(authEmail)}" required ${busy?'disabled':''}></div><div class="field"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="${register?'new-password':'current-password'}" ${register?'minlength="12"':''} required ${busy?'disabled':''}></div>${register?`<div class="field"><label for="confirm-password">Confirm password</label><input id="confirm-password" name="confirmation" type="password" autocomplete="new-password" minlength="12" required ${busy?'disabled':''}></div><p class="fine">Use at least 12 characters. Email verification may be required.</p>`:''}<button class="btn market-submit" type="submit" ${busy?'disabled':''}>${busy?(register?'Creating account…':'Signing in…'):(register?'Create account':'Sign in')}</button></form></div></section><footer class="market-footer">${brand()}<span>Sports management & intelligence</span><a href="#top">Back to top ↑</a></footer></div>`;
}
function overview(){if(!org)return '<section class="panel"><h2>No institution assigned</h2><p class="sub">Your account is registered and signed in. An administrator must approve your institution membership before records become available.</p></section>';
 if(org.role==='athlete')return '<section class="panel"><h2>Athlete access</h2><p class="sub">Individual athlete account permissions are not yet enabled. Staff records are not displayed here.</p></section>';
 if(!workspace)return `<section class="panel"><h2>No sporting workspace</h2><p class="sub">Create a sport workspace to begin managing records.</p>${admin()?btn('new-workspace','Create workspace'):''}</section>`;
 const visible=Object.keys(schema).filter(canRead);
 return `<div class="panel"><div class="panelhead"><div><h2>${esc(org.name)}</h2><p class="sub">${esc(title(org.institution_type))} · ${esc(title(workspace.sport))} · ${esc(title(org.role))}</p></div><span class="cloud-live">Database workspace</span></div><p class="fine">Development environment — use fictional test records until access isolation and account security have been verified.</p></div><div class="cloud-overview">${visible.map(t=>`<section class="panel module-tile"><div class="module-glyph">${uiIcon(t)}</div><h2>${esc(schema[t].name)}</h2><p class="sub">${canWrite(t)?'View and manage records':'Read access'}</p>${btn('module','Open module','ghost',t)}</section>`).join('')}</div>`}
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
function lineupBoard(){
 if(page!=='lineup_positions'||editor)return '';
 const sets=references.lineups||[];
 if(!sets.length)return '<section class="panel"><h2>Tactical board</h2><p class="sub">Create a lineup record before assigning athletes to positions.</p></section>';
 const current=sets.find(l=>l.id===selectedBoardLineup)||sets[0];
 const points=rows.slice(0,limit).filter(r=>r.lineup_id===current.id);
 const sport=workspace.sport;
 let lines='';
 if(sport==='athletics')lines='<rect x="7" y="7" width="306" height="166" rx="82"/><rect x="18" y="18" width="284" height="144" rx="71"/><rect x="29" y="29" width="262" height="122" rx="60"/><rect x="40" y="40" width="240" height="100" rx="50"/>';
 else if(sport==='basketball')lines='<rect x="7" y="7" width="306" height="166"/><path d="M160 7v166M7 66h56v48H7m306-48h-56v48h56"/><circle cx="160" cy="90" r="22"/><path d="M7 20a70 70 0 0 1 0 140M313 20a70 70 0 0 0 0 140"/>';
 else if(sport==='rugby')lines='<rect x="7" y="7" width="306" height="166"/><path d="M27 7v166M81 7v166M160 7v166M239 7v166M293 7v166"/>';
 else lines='<rect x="7" y="7" width="306" height="166"/><path d="M160 7v166M7 47h47v86H7m306-86h-47v86h47M7 72h17v36H7m306-36h-17v36h17"/><circle cx="160" cy="90" r="22"/>';
 const markers=points.map(p=>{
 const a=references.athletes?.find(x=>x.id===p.athlete_id),x=14+292*Math.max(0,Math.min(100,Number(p.x)||0))/100,y=14+152*Math.max(0,Math.min(100,Number(p.y)||0))/100;
 const n=a?.jersey_number??'–';
 return '<g><title>'+esc(a?.display_name||'Athlete')+'</title><circle class="board-halo" cx="'+x+'" cy="'+y+'" r="10"/><circle class="board-dot" cx="'+x+'" cy="'+y+'" r="6.5"/><text x="'+x+'" y="'+(y+2.7)+'" text-anchor="middle" class="board-number">'+esc(n)+'</text></g>';
 }).join('');
 return '<section class="panel cloud-tactics"><div class="panelhead"><div><h2>Tactical board</h2><p class="sub">'+esc(current.name)+' · '+esc(current.formation)+'</p></div><div class="board-select"><label for="board-lineup">Lineup</label><select id="board-lineup" class="search">'+sets.map(l=>'<option value="'+esc(l.id)+'" '+(l.id===current.id?'selected':'')+'>'+esc(l.name)+'</option>').join('')+'</select></div></div><div class="cloud-field"><svg viewBox="0 0 320 180" role="img" aria-label="Saved athlete coordinates for '+esc(current.name)+'"><g class="board-lines">'+lines+'</g>'+markers+'</svg></div><p class="fine">'+points.length+' saved positions shown on this page. Edit coordinates in the record list below.</p></section>';
}

function tablePage(){const s=schema[page],fields=s.fields(),display=fields.filter(f=>f.type!=='textarea').slice(0,9),computed=page==='training_logs'?'Session load (AU)':page==='match_reports'&&workspace.sport==='football'?'Pass accuracy':page==='match_reports'&&workspace.sport==='basketball'?'FG percentage':'';
 const derived=r=>page==='training_logs'?esc(r.session_load):workspace.sport==='football'?r.metrics?.passes?esc((r.metrics.completed/r.metrics.passes*100).toFixed(1)+'%'):'—':r.metrics?.attempts?esc((r.metrics.made/r.metrics.attempts*100).toFixed(1)+'%'):'—';
 if(editor)return `<section class="panel cloud-editor"><div class="panelhead"><h2>${editor.id?'Edit':'Add'} record</h2>${btn('cancel','Cancel','ghost')}</div><form id="record-form"><div class="form-row">${fields.map(f=>editorField(f,editor)).join('')}</div><div class="form-actions">${editor.id?btn('delete','Delete','danger',editor.id):''}<span class="spacer"></span><button class="btn" type="submit" ${busy?'disabled':''}>${busy?'Saving…':'Save record'}</button></div></form></section>`;
 return lineupBoard()+`<section class="panel"><div class="panelhead"><div><h2>${esc(s.name)}</h2><p class="sub">${esc(workspace.name)} · ${canWrite(page)?'Manage records':'Read only'}</p></div><div class="cloud-actionbar">${btn('reload','Refresh','ghost')}${canWrite(page)?btn('add','+ Add record'):''}</div></div>${rows.length?(page==='athletes'?`<div class="cloud-player-grid">${rows.slice(0,limit).map(playerCard).join('')}</div>`:`<div class="table-scroll"><table><thead><tr>${display.map(f=>`<th>${esc(f.label)}</th>`).join('')}${computed?`<th>${computed}</th>`:''}<th>Action</th></tr></thead><tbody>${rows.slice(0,limit).map(r=>`<tr>${display.map(f=>`<td>${showValue(f,r)}</td>`).join('')}${computed?`<td>${derived(r)}</td>`:''}<td>${canWrite(page)?btn('edit','Edit','ghost',r.id):btn('details','Details','ghost',r.id)}</td></tr>`).join('')}</tbody></table></div>`):'<div class="empty">No records on this page.</div>'}<div class="cloud-pager">${offset?btn('prev','Previous','ghost'):''}<span class="caption">Page ${Math.floor(offset/limit)+1}</span>${rows.length>limit?btn('next','Next','ghost'):''}</div></section>`;
}
function workspaceForm(){return `<section class="panel cloud-editor"><h2>New sporting workspace</h2><p class="sub">One workspace per sport and institution.</p><form id="workspace-form"><div class="field"><label for="workspace-name">Workspace name</label><input id="workspace-name" name="name" maxlength="120" required></div><div class="field"><label for="field-sport">Sport</label>${selectMarkup('sport',Object.keys(sports).filter(s=>!workspaces.some(w=>w.sport===s)).map(s=>[s,title(s)]),'',false)}</div><div class="form-actions">${btn('cancel-workspace','Cancel','ghost')}<button class="btn" type="submit" ${busy?'disabled':''}>Create</button></div></form></section>`}
function shell(){
 const module=workspace&&canRead(page);
 return `<div class="shell cloud-shell"><aside class="rail ${menuOpen?'open':''}" id="cloud-rail">${brand()}<nav class="nav" aria-label="Workspace navigation">${navigation()}</nav><div class="railfoot"><span class="dot"></span><span class="micro">Signed in</span><p>Institutional access</p><a class="btn ghost" href="./demo.html">Fictional demo</a><button type="button" class="btn ghost" data-action="logout">Sign out</button></div></aside><div class="workspace"><header class="topbar"><div class="split"><button type="button" class="icon-btn mobile" aria-label="Toggle navigation" aria-expanded="${menuOpen}" aria-controls="cloud-rail" data-action="menu">☰</button><strong class="cloud-module-name">${esc(module?schema[page].name:'Overview')}</strong></div><div class="right">${orgs.length?`<select id="organization" aria-label="Institution" ${busy?'disabled':''}>${orgs.map(o=>`<option value="${esc(o.id)}" ${o.id===org?.id?'selected':''}>${esc(o.name)}</option>`).join('')}</select>`:''}${workspaces.length?`<select id="workspace" aria-label="Sport workspace" ${busy?'disabled':''}>${workspaces.map(w=>`<option value="${esc(w.id)}" ${w.id===workspace?.id?'selected':''}>${esc(w.name)}</option>`).join('')}</select>`:''}${admin()&&workspaces.length<4?btn('new-workspace','+ Sport','ghost'):''}<span class="cloud-role">${esc(org?.role||'No membership')}</span></div></header><div class="page"><div class="heading"><div><div class="eyebrow">MaTech / ${esc(org?.name||'Institutional workspace')}</div><h1>${esc(page==='workspace-new'?'Create workspace':module?schema[page].name:'Overview')}</h1></div><div class="cloud-actionbar">${busy?'<span class="cloud-top-note">Working…</span>':''}</div></div>${notice()}${page==='workspace-new'&&admin()?workspaceForm():module?tablePage():overview()}</div></div></div>`;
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
 if(f.id==='record-form'&&session&&workspace&&canWrite(page)){let data;try{data=validRecord(schema[page].fields(),fd)}catch(ex){setNotice(ex.message,true);render();return}const key=editor?.id;editor={...(editor||{}),...data};run(()=>saveRecord(data,key));return}
 if(f.id==='workspace-form'&&admin()){const name=String(fd.get('name')||'').trim(),sport=String(fd.get('sport')||'');if(!name||!sports[sport]||workspaces.some(w=>w.sport===sport)){setNotice('Choose an unused sport and enter a name.',true);render();return}run(async()=>{const r=await api('/rest/v1/workspaces',{method:'POST',data:{organization_id:org.id,name,sport},prefer:'return=representation'});if(!Array.isArray(r)||r.length!==1)throw new Error('Workspace could not be created.');workspaces.push(r[0]);workspace=r[0];page='overview';setNotice('Sport workspace created.')});}
});
root.addEventListener('change',e=>{if(busy||!session)return;if(e.target.id==='board-lineup'){selectedBoardLineup=e.target.value;render();return}if(e.target.id==='organization'){const value=e.target.value;run(()=>chooseOrg(value))}else if(e.target.id==='workspace'){const value=e.target.value;run(async()=>{workspace=workspaces.find(w=>w.id===value)||null;page='overview';editor=null;rows=[];references={};offset=0})}});
root.addEventListener('click',e=>{
 const el=e.target.closest('[data-action]');if(!el)return;const a=el.dataset.action,k=el.dataset.id;
 if(a==='logout'){void signOut();return}
 if(!session&&!busy&&(a==='auth-signin'||a==='auth-signup')){authEmail=document.querySelector('#email')?.value||authEmail;authMode=a==='auth-signup'?'signup':'signin';setNotice('');render();document.querySelector('#access')?.scrollIntoView?.({block:'start'});return}
 if(busy||!session)return;
 if(a==='menu'){menuOpen=!menuOpen;render();return}
 if(a==='module'&&(k==='overview'||workspace&&canRead(k))){run(async()=>{page=k;offset=0;menuOpen=false;await listPage()});return}
 if(a==='new-workspace'&&admin()){page='workspace-new';setNotice('');render();return}
 if(a==='cancel-workspace'){page='overview';render();return}
 if(a==='reload'||a==='prev'||a==='next'){run(async()=>{if(a==='prev')offset=Math.max(0,offset-limit);if(a==='next')offset+=limit;await listPage()});return}
 if(a==='add'&&canWrite(page)){editor={};setNotice('');render();return}
 if(a==='edit'&&canWrite(page)){editor=rows.find(r=>r.id===k)||null;setNotice('');render();return}
 if(a==='cancel'){editor=null;setNotice('');render();return}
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
