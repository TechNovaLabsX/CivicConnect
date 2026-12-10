'use strict';
const $=id=>document.getElementById(id), form=$('issue'), statuses=['Logged','Reported','Resolved'], categories=['Road','Water','Waste','Streetlight','Other'], key='civicconnect-v1', cap=300;
let issues=[], editId=null;
function message(s){$('message').textContent=s;}
function valid(row){
  const f=(s,n,min=1)=>typeof s==='string'&&s.trim().length>=min&&s.length<=n;
  return row&&f(row.id,50)&&/^[a-z0-9-]+$/i.test(row.id)&&f(row.title,80)&&f(row.area,100)&&f(row.notes,300,0)&&statuses.includes(row.status)&&categories.includes(row.category)&&Number.isSafeInteger(row.created)&&row.created>0&&row.created<=8640000000000000;
}
function validated(data){
  if(!data||data.version!==1||!Array.isArray(data.issues)||data.issues.length>cap||!data.issues.every(valid)||new Set(data.issues.map(x=>x.id)).size!==data.issues.length)throw Error('Invalid backup');
  return data.issues.map(({id,title,area,notes,status,category,created})=>({id,title,area,notes,status,category,created}));
}
try{const s=localStorage.getItem(key);if(s!==null)issues=validated(JSON.parse(s));}
catch{message('Existing data could not be read. Consider making a backup before starting again.');}
function save(next,info){
  try{localStorage.setItem(key,JSON.stringify({version:1,issues:next}));}
  catch{message('This browser did not save the change. Check its storage settings.');return false;}
  issues=next;draw();message(info);return true;
}
function reset(){editId=null;form.reset();$('editor').textContent='Log an issue';$('save').textContent='Save locally';$('cancel').hidden=true;}
function draw(){
  const f=$('filter').value,q=$('query').value.trim().toLowerCase(), view=issues.filter(r=>(f==='All'||f===r.status)&&[r.title,r.area,r.category,r.notes].some(x=>x.toLowerCase().includes(q))).sort((a,b)=>b.created-a.created);
  $('summary').textContent=statuses.map(s=>`${s}: ${issues.filter(r=>r.status===s).length}`).join(' · ');
  $('empty').hidden=view.length>0;$('list').replaceChildren();
  for(const row of view){
    const node=$('card').content.cloneNode(true), pick=node.querySelector('select'), panel=node.querySelector('.confirm');
    node.querySelector('h3').textContent=row.title;
    node.querySelector('.meta').textContent=`${row.category} · ${row.area} · ${new Date(row.created).toLocaleDateString()}`;
    node.querySelector('.detail').textContent=row.notes;
    pick.value=row.status;pick.id='state-'+row.id;pick.setAttribute('aria-label',`Status for ${row.title}`);
    pick.addEventListener('change',()=>{if(!save(issues.map(x=>x.id===row.id?{...x,status:pick.value}:x),'Status saved locally.'))pick.value=row.status;else ($(pick.id)??$('filter')).focus();});
    node.querySelector('.edit').onclick=()=>{editId=row.id;for(const k of ['title','area','notes','category'])$(k).value=row[k];$('editor').textContent='Edit issue';$('save').textContent='Save changes';$('cancel').hidden=false;$('title').focus();};
    const remove=node.querySelector('.remove'); remove.onclick=()=>{panel.hidden=false;panel.querySelector('.no').focus();};
    panel.querySelector('.no').onclick=()=>{panel.hidden=true;remove.focus();};
    panel.querySelector('.yes').onclick=()=>{if(save(issues.filter(x=>x.id!==row.id),'Issue deleted.')&&editId===row.id)reset();};
    $('list').append(node);
  }
}
form.addEventListener('submit',e=>{
  e.preventDefault();
  const old=issues.find(x=>x.id===editId);
  if(!old&&issues.length>=cap){message('This tracker can hold 300 issues. Back up and remove an old issue first.');return;}
  const issue={id:old?.id??crypto.randomUUID(),created:old?.created??Date.now(),status:old?.status??'Logged'};
  for(const k of ['title','area','notes','category'])issue[k]=$(k).value.trim();
  if(!valid(issue)){message('Enter an issue title and a public area.');return;}
  if(save(old?issues.map(x=>x.id===old.id?issue:x):[...issues,issue],old?'Changes saved locally.':'Issue logged locally. Nothing was sent.'))reset();
});
$('query').addEventListener('input',draw);$('filter').addEventListener('change',draw);$('cancel').onclick=reset;
$('export').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,issues},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='civicconnect-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('Backup downloaded to your device.');
};
$('import').onclick=()=>$('file').click();
$('file').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  try{
    if(f.size>600000)throw Error('Large backup');
    const incoming=validated(JSON.parse(await f.text())), ids=new Set(issues.map(x=>x.id)), fresh=incoming.filter(x=>!ids.has(x.id));
    if(issues.length+fresh.length>cap)throw Error('Too many items');
    save([...issues,...fresh],`Restored ${fresh.length} new issue(s). Existing copies were kept.`);
  }catch{message('The backup was not restored. No existing data was changed.');}
});
draw();
