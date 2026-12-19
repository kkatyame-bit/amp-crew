const people=['Аня','Марк','Лев','Соня'],stages=['План','В работе','Готово'];
const initial=['Подготовить браслеты для гостей','Сверить список артистов','Настроить свет на сцене','Развесить афиши у входа','Принять оборудование'].map((title,i)=>({seq:i+1,task:i+1,version:1,kind:'created',title,owner:people[[0,1,2,3,1][i]],stage:[0,0,1,1,2][i]}));
let board=[],filter='',channelState=live?'Подключение':'Синхронизация вкладок';
const snapshot=events=>[...new Map(events.map(e=>[e.task,e])).values()];
function paint(){
 const visible=board.filter(e=>!filter||filter===e.owner);
 root.innerHTML=intro('team','Координация площадки',btn('new',icon('plus')+'Задача','primary'))+`
 <div class="eyebrow"><i></i> ${channelState}</div>
 <div class="pair title"><h1>Летняя сцена</h1><div class="chips">${['Все',...people].map((p,i)=>btn('person:'+i,p,(i?p:'')===filter?'active':'')).join('')}</div></div>
 <div class="measure"><progress value="${visible.filter(e=>e.stage===2).length}" max="${visible.length||1}"></progress><small>Готово ${visible.filter(e=>e.stage===2).length} из ${visible.length}</small></div>
 <div class="board">${stages.map((s,i)=>`<section class="list l${i}" data-zone="${i}"><h2><i></i>${s}<span>${visible.filter(e=>e.stage===i).length}</span></h2>
 ${visible.filter(e=>e.stage===i).map(card=>`<article class="card task" draggable="true" data-id="${card.task}" data-version="${card.version}"><div class="pair"><small>SC–${String(card.task).padStart(3,'0')}</small>${btn('log:'+card.task,'История','log')}</div><h3>${esc(card.title)}</h3><div class="person"><b class="av av${people.indexOf(card.owner)}">${card.owner[0]}</b>${card.owner}</div><div class="move">${stages.map((name,j)=>j===i?'':btn('to:'+card.task+':'+card.version+':'+j,name+icon('right',13))).join('')}</div></article>`).join('')||'<p class="empty">Перетащите задачу сюда</p>'}</section>`).join('')}</div>`
}
async function submit(body){
 try{
 board=await call('POST','/api/events',body,()=>{
   const entries=readDemo(initial),list=snapshot(entries),old=list.find(x=>x.task===body.task);
   if(old&&old.version!==body.version)throw Error('Карточка уже изменилась');
   const e=old?{...old,stage:body.stage,kind:'moved',version:old.version+1}:{...body,task:list.length+1,kind:'created',version:1};
   entries.push({...e,seq:entries.length+1});persist(entries);return snapshot(entries)
 });
 paint()
 }catch(e){await refresh();throw e}
}
async function action(a,v,version,stage){
 if(a==='person'){filter=people[Number(v)-1]||'';paint()}
 if(a==='new'){panel('Новая задача',`<div class="gap"><label>Название<input id="name" maxlength="80" placeholder="Например, проверить микрофоны"></label><label>Ответственный<select id="owner">${people.map(n=>`<option ${filter===n?'selected':''}>${n}</option>`).join('')}</select></label>${btn('create','Добавить в план','primary')}<p class="message" id="err"></p></div>`);el('name').focus()}
 if(a==='create'){
  const title=el('name').value.trim();if(!title){el('err').textContent='Укажите название';return}
  try{filter='';await submit({title,owner:el('owner').value,stage:0});el('sheet').close()}catch(e){el('err').textContent=e.message}
 }
 if(a==='to')await submit({task:+v,version:+version,stage:+stage});
 if(a==='log'){
  const events=await call('GET','/api/history/'+v,null,()=>readDemo(initial).filter(e=>e.task===+v));
  panel('История задачи',`<div class="gap"><h3>${esc(events[0].title)}</h3>${events.map(e=>`<div class="pair"><span>Версия ${e.version} · ${e.owner}</span><b>${stages[e.stage]}</b></div>`).join('')}</div>`)
 }
}
root.addEventListener('dragstart',e=>{const t=e.target.closest('.task');if(t)e.dataTransfer.setData('text/plain',JSON.stringify(t.dataset))});
root.addEventListener('dragover',e=>{if(e.target.closest('.list'))e.preventDefault()});
root.addEventListener('drop',e=>{
 const col=e.target.closest('.list');if(!col)return;e.preventDefault();
 try{const item=JSON.parse(e.dataTransfer.getData('text/plain')),t=board.find(x=>x.task===+item.id);
 if(t&&t.stage!==+col.dataset.zone)action('to',item.id,item.version,col.dataset.zone).catch(e=>notice(e.message))}catch{}
});
async function refresh(){board=await call('GET','/api/tasks',null,()=>snapshot(readDemo(initial)));paint()}
function listen(){
 const ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws');
 ws.onmessage=e=>{board=JSON.parse(e.data);channelState='В эфире · WebSocket';record('WS','/ws',null,board,'кадр');paint()};
 ws.onclose=()=>{channelState='Восстанавливаем соединение';paint();setTimeout(listen,2000)}
}
async function main(){await refresh();if(live)listen();else window.addEventListener('storage',e=>{if(e.key===storeKey)refresh()})}
boot()
