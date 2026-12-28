'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const today=()=>iso(new Date());
const ICONS={home:'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',task:'M4 12l5 5L20 6',note:'M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3',plus:'M12 5v14M5 12h14',box:'M4 7h16v13H4zM3 4h18v3H3zM10 11h4',sun:'M12 8a4 4 0 100 8 4 4 0 000-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19',moon:'M20 14A8 8 0 0110 4a8 8 0 1010 10z',back:'M15 5l-7 7 7 7',trash:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',list:'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',pin:'M9 3h6l-1 6 4 4H6l4-4zM12 13v8',dots:'M5 12h.01M12 12h.01M19 12h.01'};
const ic=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
const waves=`<svg class="waves" viewBox="0 0 800 220" preserveAspectRatio="none" fill="none" stroke="#fff" stroke-width="1.2"><path d="M430 -10C480 70 570 20 610 90S720 130 810 90"/><path d="M470 -10C520 50 610 5 660 70S740 90 810 55"/><path d="M-10 180C80 130 130 230 230 190S360 190 390 230"/></svg>`;

/* ---------- данные ---------- */
const KEY='taskline';
let DB={items:{},synced:0};
try{DB={...DB,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){}
let view='home',arg=null,tab='today',query='',toastT;
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(DB))}catch(e){toast('Память браузера заполнена: скачай копию')}};
function save(o){o.u=Math.max(Date.now(),(o.u||0)+1);DB.items[o.id]=o;persist();queueSync()}
const all=type=>Object.values(DB.items).filter(o=>o.type==type&&!o.del);
function remove(ids){
 const old=ids.map(id=>structuredClone(DB.items[id]));
 ids.forEach(id=>save({id,type:DB.items[id].type,del:true,u:DB.items[id].u}));
 closeSheet();render();
 toast('Удалено',()=>{old.forEach(o=>{o.u=DB.items[o.id].u;save(o)});render()});
}
function toast(text,undo){
 $('.toast')?.remove();clearTimeout(toastT);
 const t=document.createElement('div');t.className='toast';t.textContent=text;
 if(undo){const b=document.createElement('button');b.textContent='Вернуть';b.onclick=()=>{t.remove();undo()};t.append(b)}
 document.body.append(t);toastT=setTimeout(()=>t.remove(),6000);
}

/* ---------- задачи ---------- */
function nextDate(due,rep){
 const [y,m,d]=(due||today()).split('-').map(Number);
 if(rep=='month')return iso(new Date(y,m,Math.min(d,new Date(y,m+1,0).getDate())));
 return iso(new Date(y,m-1,d+(rep=='week'?7:1)));
}
function toggle(id){
 const t=DB.items[id];t.done=t.done?'':today();
 if(t.rep){
  const due=nextDate(t.due,t.rep),nid=(t.root||t.id)+'@'+due,n=DB.items[nid];
  if(t.done&&(!n||n.del))save({...structuredClone(t),id:nid,root:t.root||t.id,due,done:'',fresh:true,u:n?.u,sub:(t.sub||[]).map(s=>({...s,d:false}))});
  else if(!t.done&&n&&!n.del&&n.fresh)save({id:nid,type:'task',del:true,u:n.u});
 }
 save(t);render();
}
const sortTasks=a=>a.sort((x,y)=>(!!x.done-!!y.done)||(!!y.imp-!!x.imp)||(x.due||'9').localeCompare(y.due||'9')||x.c-y.c);
function dueText(d){
 if(!d)return'';if(d==today())return'сегодня';
 if(d==nextDate(today(),'day'))return'завтра';
 const s=new Date(d+'T12:00').toLocaleDateString('ru',{day:'numeric',month:'short'});
 return d<today()?`<span class="late">просрочено: ${s}</span>`:s;
}
function taskRow(t){
 const sub=t.sub||[],l=DB.items[t.list];
 const info=[t.imp?'★ важно':'',dueText(t.due),t.rep?'повтор':'',sub.length?`${sub.filter(s=>s.d).length} из ${sub.length}`:'',l&&!l.del&&view!='list'?esc(l.title):''].filter(Boolean).join(' · ');
 return`<div class="item ${t.done?'done':''}" onclick="editTask('${t.id}')"><button class="check" aria-label="${t.done?'Вернуть в работу':'Выполнить'}" onclick="event.stopPropagation();toggle('${t.id}')">${t.done?ic('task'):''}</button><div><b>${esc(t.title)}</b><span class="mut">${info}</span></div></div>`;
}
const rows=(a,empty)=>a.length?a.map(taskRow).join(''):`<div class="empty">${empty}</div>`;
function addTask(e){
 e.preventDefault();const i=e.target.q,title=i.value.trim();if(!title)return;
 const id=uid();
 save({id,type:'task',title,list:view=='list'?arg:'',due:view=='tasks'&&tab=='today'||view=='home'?today():'',c:Date.now(),done:'',sub:[]});
 if(view=='tasks'&&(tab=='done'||tab=='soon'))tab='all';
 render();$('.quick input')?.focus();
}
const quick=`<form class="quick" onsubmit="addTask(event)"><input name="q" placeholder="Новая задача и Enter" aria-label="Новая задача" autocomplete="off"><button class="pri" aria-label="Добавить">${ic('plus')}</button></form>`;
const listOptions=sel=>`<option value="">Без списка</option>`+all('list').map(l=>`<option value="${l.id}" ${l.id==sel?'selected':''}>${esc(l.title)}</option>`).join('');
let draft;
function editTask(id){
 draft=structuredClone(DB.items[id]);draft.sub||=[];
 openSheet('Задача',`<form onsubmit="saveTask(event)">
 <label for="ft">Название</label><input id="ft" name="title" required value="${esc(draft.title)}">
 <label for="fn">Описание</label><textarea id="fn" name="text" rows="3">${esc(draft.text)}</textarea>
 <label for="fd">Срок</label><input id="fd" type="date" name="due" value="${draft.due||''}">
 <label for="fr">Повторять</label><select id="fr" name="rep">${[['','Не повторять'],['day','Каждый день'],['week','Каждую неделю'],['month','Каждый месяц']].map(([v,n])=>`<option value="${v}" ${v==(draft.rep||'')?'selected':''}>${n}</option>`).join('')}</select>
 <label for="fl">Список</label><select id="fl" name="list">${listOptions(draft.list)}</select>
 <label class="sub"><input type="checkbox" name="imp" ${draft.imp?'checked':''}> Важная</label>
 <label>Подзадачи</label><div id="subs"></div><button type="button" onclick="draft.sub.push({t:'',d:false});subs();$('#subs .sub:last-child input[type=text]').focus()">＋ Подзадача</button>
 <div class="row"><button class="pri">Сохранить</button><button type="button" onclick="remove(['${id}'])">Удалить</button></div></form>`);
 subs();
}
function subs(){
 $('#subs').innerHTML=draft.sub.map((s,i)=>`<div class="sub"><input type="checkbox" aria-label="Готово" ${s.d?'checked':''} onchange="draft.sub[${i}].d=this.checked"><input type="text" aria-label="Подзадача" value="${esc(s.t)}" oninput="draft.sub[${i}].t=this.value"><button type="button" class="icon" aria-label="Убрать" onclick="draft.sub.splice(${i},1);subs()">✕</button></div>`).join('');
}
function saveTask(e){
 e.preventDefault();const f=e.target.elements,title=f.title.value.trim();if(!title)return;
 save({...draft,title,text:f.text.value,due:f.due.value,rep:f.rep.value,list:f.list.value,imp:f.imp.checked,fresh:false,u:DB.items[draft.id].u,sub:draft.sub.filter(s=>s.t.trim())});
 closeSheet();render();
}

/* ---------- заметки и списки ---------- */
function addNote(){const id=uid();save({id,type:'note',title:'',body:'',list:view=='list'?arg:'',c:Date.now()});closeSheet();go('note',id)}
function noteInput(){
 const n=DB.items[arg];if(!n||n.del)return;
 n.title=$('#title').value;n.body=$('#body').value;n.list=$('#nlist').value;save(n);
}
const noteCard=n=>`<div class="note" onclick="go('note','${n.id}')"><b>${n.pin?'★ ':''}${esc(n.title||'Без названия')}</b><p>${esc(n.body.slice(0,300))}</p></div>`;
const notesSorted=a=>a.sort((x,y)=>(!!y.pin-!!x.pin)||y.u-x.u);
const notes=(a,empty)=>a.length?`<div class="cols">${notesSorted(a).map(noteCard).join('')}</div>`:`<div class="empty">${empty}</div>`;
function pin(){const n=DB.items[arg];n.pin=!n.pin;save(n);render()}
function listForm(id){
 const l=id&&DB.items[id];
 openSheet(l?'Список':'Новый список',`<form onsubmit="saveList(event,'${id||''}')"><label for="ln">Название</label><input id="ln" name="title" required value="${esc(l?.title)}"><div class="row"><button class="pri">Сохранить</button>${l?`<button type="button" onclick="view='home';remove(['${id}'])">Удалить список</button>`:''}</div></form>${l?'<p class="mut">Задачи и заметки из списка останутся.</p>':''}`);
 $('#ln').focus();
}
function saveList(e,id){
 e.preventDefault();const title=e.target.elements.title.value.trim();if(!title)return;
 const o=id?DB.items[id]:{id:uid(),type:'list',c:Date.now()};o.title=title;save(o);closeSheet();go('list',o.id);
}
function addMenu(){
 openSheet('Добавить',`<div class="row"><button class="pri" onclick="closeSheet();go('tasks');$('.quick input').focus()">Задачу</button><button onclick="addNote()">Заметку</button><button onclick="listForm()">Список</button></div>`);
}
function closeSheet(){$('.ov')?.remove()}
function openSheet(title,html){
 closeSheet();const o=document.createElement('div');o.className='ov';
 o.innerHTML=`<div class="sh" role="dialog" aria-modal="true"><div class="shh"><b>${title}</b><button class="icon" aria-label="Закрыть" onclick="closeSheet()">✕</button></div>${html}</div>`;
 o.onmousedown=e=>{if(e.target==o)closeSheet()};document.body.append(o);
}

/* ---------- экраны ---------- */
function go(v,a=null){view=v;arg=a;query='';closeSheet();render();scrollTo(0,0)}
const theme=()=>{DB.theme=DB.theme=='dark'?'light':'dark';persist();render()};
function search(v){
 query=v.trim().toLowerCase();
 const has=o=>[o.title,o.text,o.body,...(o.sub||[]).map(s=>s.t)].join(' ').toLowerCase().includes(query);
 $('#found').innerHTML=query?`<h2>Задачи</h2>${rows(sortTasks(all('task').filter(has)),'Ничего не найдено')}<h2>Заметки</h2>${notes(all('note').filter(has),'Ничего не найдено')}`:'';
 $('#rest').hidden=!!query;
}
function home(){
 const t=all('task'),now=t.filter(x=>!x.done&&x.due&&x.due<=today()),done=t.filter(x=>x.done==today()).length,total=done+now.length,p=total?Math.round(done/total*100):0;
 return`<div class="hero">${waves}<div style="flex:1;min-width:0"><h1>Что сделаем сегодня?</h1><div class="mut">Выполнено ${done} из ${total}</div><input type="search" placeholder="Поиск по задачам и заметкам" aria-label="Поиск" value="${esc(query)}" oninput="search(this.value)"></div><div class="ring" style="--p:${p}"><span>${p}%</span></div></div>
 <div id="found"></div><div id="rest"><h2>Мои списки</h2><div class="tiles">${all('list').map(l=>`<button class="tile" onclick="go('list','${l.id}')"><b>${esc(l.title)}</b><small>задач: ${t.filter(x=>x.list==l.id&&!x.done).length}</small></button>`).join('')}<button class="tile" style="background:var(--card);color:var(--text);border:1.5px dashed var(--line);justify-content:center;align-items:center" onclick="listForm()">${ic('plus')}<b>Список</b></button></div>
 <h2>На сегодня</h2>${quick}${rows(sortTasks(now),'На сегодня всё. Добавь задачу выше.')}
 <h2>Недавние заметки</h2>${notes(all('note').sort((a,b)=>b.u-a.u).slice(0,6),'Заметок пока нет')}<div class="row"><button class="pri" onclick="addNote()">＋ Новая заметка</button></div></div>`;
}
const seg=(tabs)=>`<div class="seg">${tabs.map(([k,n])=>`<button class="${tab==k?'on':''}" onclick="tab='${k}';render()">${n}</button>`).join('')}</div>`;
function tasks(){
 const f={today:t=>!t.done&&t.due&&t.due<=today()||t.done==today(),soon:t=>!t.done&&t.due>today(),all:t=>!t.done,done:t=>t.done};
 let a=all('task').filter(f[tab]);
 a=tab=='done'?a.sort((x,y)=>y.done.localeCompare(x.done)):sortTasks(a);
 return`<h1>Задачи</h1>${seg([['today','Сегодня'],['soon','Скоро'],['all','Все'],['done','Готовые']])}${quick}${rows(a,'Здесь пусто')}`;
}
function listView(){
 const l=DB.items[arg];
 return`<div class="head"><button class="icon" aria-label="Назад" onclick="go('home')">${ic('back')}</button><h1>${esc(l.title)}</h1><button class="icon" aria-label="Изменить список" onclick="listForm('${l.id}')">${ic('dots')}</button></div>
 <h2>Задачи</h2>${quick}${rows(sortTasks(all('task').filter(t=>t.list==arg)),'В списке нет задач')}
 <h2>Заметки</h2>${notes(all('note').filter(n=>n.list==arg),'В списке нет заметок')}<div class="row"><button class="pri" onclick="addNote()">＋ Новая заметка</button></div>`;
}
function noteView(){
 const n=DB.items[arg];
 return`<div class="head"><button class="icon" aria-label="Назад" onclick="go('notes')">${ic('back')}</button><h1>Заметка</h1><button class="icon ${n.pin?'pri':''}" aria-label="Закрепить" onclick="pin()">${ic('pin')}</button><button class="icon" aria-label="Удалить" onclick="view='notes';remove(['${n.id}'])">${ic('trash')}</button></div>
 <div class="row"><input id="title" placeholder="Название" aria-label="Название" value="${esc(n.title)}" oninput="noteInput()"><select id="nlist" aria-label="Список" onchange="noteInput()">${listOptions(n.list)}</select></div>
 <textarea id="body" placeholder="Начни писать…" aria-label="Текст заметки" oninput="noteInput()">\n${esc(n.body)}</textarea>`;
}
function dataView(){
 return`<h1>Копии и синхронизация</h1><h2>Google Диск</h2><p>Данные лежат в скрытой папке приложения на твоём Диске. Остальные файлы Диска Taskline не видит.</p>
 <p class="mut" role="status">${esc(syncText())}</p><div class="row"><button class="pri" onclick="syncNow()">${DB.gid?'Синхронизировать':'Подключить Google Диск'}</button>${DB.gid?'<button onclick="disconnect()">Отключить</button>':''}</div>
 <h2>Файл-копия</h2><div class="row"><button onclick="backup()">Скачать копию</button><button onclick="$('#file').click()">Загрузить копию</button></div>`;
}
function render(){
 if((view=='note'||view=='list')&&(!DB.items[arg]||DB.items[arg].del))view='home';
 document.documentElement.dataset.theme=DB.theme||'light';
 const on=v=>view==v||view=='note'&&v=='notes'?'on':'';
 const nav=(v,i,n)=>`<button class="${on(v)}" onclick="go('${v}')">${ic(i)}<span>${n}</span></button>`;
 const dark=DB.theme=='dark',main=nav('home','home','Главная')+nav('tasks','task','Задачи')+nav('notes','note','Заметки');
 $('#app').innerHTML=`<div class="shell"><aside><div class="logo">[ Taskline ]</div>${main}<button onclick="addMenu()">${ic('plus')}<span>Добавить</span></button>${nav('data','box','Копии')}
 <div class="mut">Списки</div>${all('list').map(l=>`<button class="${view=='list'&&arg==l.id?'on':''}" onclick="go('list','${l.id}')">${ic('list')}<span>${esc(l.title)}</span></button>`).join('')}<div class="sp"></div>
 <button onclick="theme()">${ic(dark?'sun':'moon')}<span>${dark?'Светлая':'Тёмная'} тема</span></button></aside>
 <div style="min-width:0"><div class="top"><div class="logo">[ Taskline ]</div><button class="icon" aria-label="Сменить тему" onclick="theme()">${ic(dark?'sun':'moon')}</button></div><main id="main"></main></div></div>
 <nav class="tabbar">${main}<button onclick="addMenu()">${ic('plus')}<span>Добавить</span></button>${nav('data','box','Копии')}</nav>`;
 $('#main').innerHTML=view=='home'?home():view=='tasks'?tasks():view=='list'?listView():view=='note'?noteView():view=='data'?dataView():
  `<h1>Заметки</h1><div class="row" style="margin-bottom:14px"><button class="pri" onclick="addNote()">＋ Новая заметка</button></div>${notes(all('note'),'Заметок пока нет')}`;
}

/* ---------- слияние, копии ---------- */
function merge(remote,since){
 let changed=false;
 for(const r of Object.values(remote||{})){
  if(!r||typeof r.id!='string'||!/^[\w@-]+$/.test(r.id)||!['task','note','list'].includes(r.type))continue;
  const l=DB.items[r.id];
  if(l&&JSON.stringify(l)==JSON.stringify(r))continue;
  /* заметку правили на двух устройствах: проигравшую версию оставляем копией */
  if(l&&r.type=='note'&&!l.del&&!r.del&&l.u>since&&r.u>since&&(l.body!=r.body||l.title!=r.title)){
   const lose=l.u>r.u?r:l,cid=r.id+'-c'+lose.u;
   if(!DB.items[cid]){DB.items[cid]={...lose,id:cid,title:(lose.title||'Без названия')+' (копия)'};changed=true}
  }
  if(!l||r.u>l.u){DB.items[r.id]=r;changed=true}
 }
 return changed;
}
function backup(){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:KEY,items:DB.items})],{type:'application/json'}));
 a.download=`taskline-${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('#file').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{const d=JSON.parse(await f.text());if(d.app!=KEY)throw 0;merge(d.items,DB.synced);persist();queueSync();render();toast('Копия загружена')}
 catch(err){toast('Это не копия Taskline')}
};

/* ---------- Google Диск ---------- */
let token=null,tokenClient,syncing=false,syncT,syncError='';
try{token=JSON.parse(sessionStorage.getItem('tlToken'))}catch(e){}
const alive=()=>token&&token.until>Date.now();
const gsi=document.createElement('script');gsi.src='https://accounts.google.com/gsi/client';document.head.append(gsi);
function syncText(){
 if(!DB.gid)return'Не подключён';
 if(syncError)return syncError;
 const last=DB.synced?'Последняя синхронизация: '+new Date(DB.synced).toLocaleString('ru'):'Ещё не синхронизировано';
 return alive()?last:last+'. Нажми «Синхронизировать», чтобы войти.';
}
const status=()=>{if(view=='data')render()};
function syncNow(){
 if(location.protocol=='file:')return toast('Google Диск работает только на сайте https://');
 if(!DB.gid){
  const id=(prompt('Вставь Client ID из Google Cloud (…apps.googleusercontent.com)')||'').trim();
  if(!id)return;DB.gid=id;persist();render();
 }
 if(alive())return sync();
 if(!window.google?.accounts)return toast('Вход Google ещё загружается или нет интернета');
 tokenClient=google.accounts.oauth2.initTokenClient({client_id:DB.gid,scope:'https://www.googleapis.com/auth/drive.appdata',
  callback:r=>{if(!r.access_token)return toast('Google не дал доступ');
   token={token:r.access_token,until:Date.now()+(r.expires_in-60)*1000};sessionStorage.setItem('tlToken',JSON.stringify(token));sync()},
  error_callback:()=>toast('Не удалось войти в Google')});
 tokenClient.requestAccessToken({prompt:''});
}
function disconnect(){delete DB.gid;DB.synced=0;token=null;sessionStorage.removeItem('tlToken');syncError='';persist();render()}
function queueSync(){clearTimeout(syncT);if(DB.gid&&alive())syncT=setTimeout(sync,2500)}
async function drive(url,opt={}){
 const r=await fetch('https://www.googleapis.com/'+url,{...opt,headers:{Authorization:'Bearer '+token.token,...opt.headers}});
 if(r.status==401){token=null;sessionStorage.removeItem('tlToken')}
 if(!r.ok)throw Error('Google Диск ответил ошибкой '+r.status);
 return r;
}
async function sync(){
 if(syncing)return queueSync();
 if(!DB.gid||!alive()||!navigator.onLine)return;
 syncing=true;
 try{
  const started=Date.now(),since=DB.synced;
  const files=(await(await drive("drive/v3/files?spaces=appDataFolder&orderBy=createdTime&fields=files(id)&q="+encodeURIComponent("name='taskline.json'"))).json()).files;
  let changed=false,remote={};
  for(const f of files){
   const d=await(await drive(`drive/v3/files/${f.id}?alt=media`)).json();
   changed=merge(d.items,since)||changed;Object.assign(remote,d.items);
  }
  const mine=DB.items;
  if(!files.length||Object.keys(mine).length!=Object.keys(remote).length||Object.values(mine).some(o=>remote[o.id]?.u!=o.u)){
   const body=JSON.stringify({app:KEY,items:mine});
   let id=files[0]?.id;
   if(!id)id=(await(await drive('drive/v3/files',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'taskline.json',parents:['appDataFolder']})})).json()).id;
   await drive(`upload/drive/v3/files/${id}?uploadType=media`,{method:'PATCH',headers:{'Content-Type':'application/json'},body});
  }
  DB.synced=started;syncError='';persist();
  if(changed)refresh();else status();
 }catch(e){syncError=e.message.startsWith('Google')?e.message:'Нет связи с Google Диском';status()}
 finally{syncing=false}
}
/* не перерисовываем экран под пальцами во время набора */
function refresh(){
 if($('.ov')||/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName))return setTimeout(refresh,3000);
 render();
}
addEventListener('online',()=>sync());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
setInterval(()=>{if(!document.hidden)sync()},60000);
addEventListener('storage',e=>{if(e.key==KEY&&e.newValue){DB=JSON.parse(e.newValue);refresh()}});
addEventListener('keydown',e=>{if(e.key=='Escape')closeSheet()});
if('serviceWorker'in navigator&&location.protocol!='file:')navigator.serviceWorker.register('sw.js');
render();sync();
