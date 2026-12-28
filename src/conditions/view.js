import {CATALOG,BY_ID} from './catalog.js';
import {conditionSets,matches,canMark,applyCondition,markerUrl} from './markers.js';
import {h,patchChildren} from '../ui-1.5.5/dom.js';
const PAGE=16;
export function mountConditions(obr,root,{buildImage,close,icon=markerUrl,preview=false}){
 let items=[],ids=[],role=null,permissions=[],query='',page=0,loading=true,ready=false,epoch=0,revision=0,error='',alive=true,working=false;
 const jobs=[],unsub=[];
 const targets=()=>ids.filter(id=>canMark(items.find(i=>i.id===id),role,permissions,obr.player.id));
 const projected=()=>{
  const sets=conditionSets(items,targets());
  for(const j of jobs)if(j.epoch===epoch)for(const id of j.ids){const set=sets.get(id);if(set){if(j.want)set.add(j.key);else set.delete(j.key);}}
  return sets;
 };
 const selectedCount=(sets,key)=>[...sets.values()].filter(s=>s.has(key)).length;
 const button=(key,title,handler,attrs={})=>h('button',{'data-key':key,type:'button',class:'btn',title,'aria-label':title,onclick:handler,...attrs},title);
 function toggle(key,force){
  const selection=targets(),sets=projected();
  if(!ready||!selection.length)return;
  jobs.push({ids:selection,key,want:force??(selectedCount(sets,key)!==selection.length),epoch});
  error='';render();void drain();
 }
 async function drain(){
  if(working||!alive)return;
  working=true;
  try{
   while(jobs.length){
    const j=jobs[0],check=()=>j.epoch===epoch&&ready;
    try{
     if(!check())throw Error('Scene changed');
     await applyCondition(obr,buildImage,j.ids,j.key,j.want,check);
     const rev=revision,fresh=await obr.scene.items.getItems();
     if(!check())throw Error('Scene changed');
     if(revision===rev)items=fresh;
     const sets=conditionSets(items,j.ids);
     if(j.ids.some(id=>sets.get(id)?.has(j.key)!==j.want))throw Error('Marker change not confirmed');
    }catch(e){error='Не удалось подтвердить изменение. Проверьте права и сцену.';console.warn('Owl Trackers conditions',e);
     try{if(check())items=await obr.scene.items.getItems();}catch{}
    }finally{jobs.shift();if(alive)render();}
   }
  }finally{working=false;}
 }
 function render(){
  if(!alive)return;
  const sets=projected(),keys=[...sets.keys()],all=CATALOG.filter(c=>matches(c,query)),pages=Math.max(1,Math.ceil(all.length/PAGE));
  page=Math.min(page,pages-1);
  const targetNames=keys.map(id=>items.find(i=>i.id===id)?.name??id);
  const state=c=>{const n=selectedCount(sets,c.id);return n===0?'false':n===keys.length?'true':'mixed';};
  const cell=c=>h('button',{class:'condition-btn','data-key':'condition-'+c.id,type:'button',title:c.ru+' / '+c.en,'aria-label':c.ru,'aria-pressed':state(c),disabled:!keys.length,onclick:()=>toggle(c.id)},
      h('img',{src:icon(c.id),alt:'',width:35,height:35}),h('span',{},c.ru));
  const active=CATALOG.filter(c=>selectedCount(sets,c.id)>0);
  patchChildren(root,[h('div',{class:'conditions-shell','data-key':'condition-shell'},
   h('header',{class:'conditions-header','data-key':'header'},h('strong',{},'Состояния'),button('close','×',close,{class:'btn icon-btn',title:'Закрыть','aria-label':'Закрыть'})),
   h('div',{class:'conditions-target','data-key':'target',title:targetNames.join(', ')},loading?'Подключение…':keys.length?targetNames.join(', '):'Выберите доступный токен'),
   active.length>0&&h('div',{class:'condition-active','data-key':'active-list','aria-label':'Активные состояния'},h('strong',{},'Активные:'),active.map(c=>h('button',{class:'btn primary','data-key':'active-'+c.id,title:'Изменить: '+c.ru,'aria-label':'Изменить: '+c.ru,'aria-pressed':state(c),onclick:()=>toggle(c.id,false)},h('img',{src:icon(c.id),alt:''}),h('span',{},c.ru+' ×')))),
   h('div',{class:'condition-toolbar','data-key':'toolbar'},h('input',{class:'field',type:'search',placeholder:'Поиск по названию…','aria-label':'Поиск состояний','data-key':'condition-search',value:query,oninput:e=>{query=e.target.value;page=0;render();}}),button('clear-search','Сброс',()=>{query='';page=0;render();},{disabled:!query})),
   h('div',{class:'condition-grid','data-key':'grid'},all.slice(page*PAGE,(page+1)*PAGE).map(cell)),
   !all.length&&h('div',{class:'muted','data-key':'no-matches'},'Ничего не найдено'),
   h('div',{class:'condition-nav','data-key':'nav'},button('prev','←',()=>{page--;render();},{disabled:page===0,'aria-label':'Предыдущая страница'}),h('span',{},(page+1)+' / '+pages+' · '+all.length),button('next','→',()=>{page++;render();},{disabled:page>=pages-1,'aria-label':'Следующая страница'})),
   (error||jobs.length>0)&&h('div',{class:error?'condition-error':'muted','data-key':'condition-status',role:'status'},error||'Сохранение…'),
   preview&&h('div',{class:'condition-board','data-key':'preview-board'},h('span',{class:'muted'},'Метки на выбранном токене:'),h('div',{class:'condition-token'},active.length?active.map(c=>h('img',{src:icon(c.id),alt:c.ru,title:c.ru})):h('span',{class:'muted'},'Нет состояний')))
  )]);
 }
 async function refresh(){
  const rev=revision,nonce=epoch;
  try{const [fresh,selection,r,p,isReady]=await Promise.all([obr.scene.items.getItems(),obr.player.getSelection(),obr.player.getRole(),obr.room.getPermissions(),obr.scene.isReady()]);
   if(!alive||epoch!==nonce)return;
   if(revision===rev)items=fresh;
   if(role===null){ids=selection??[];role=r;permissions=p;ready=isReady;}
   else if(revision===rev){ids=selection??[];role=r;permissions=p;ready=isReady;}
  }catch(e){error='Не удалось загрузить состояния.';console.warn(e);}
  finally{loading=false;render();}
 }
 unsub.push(obr.scene.items.onChange(next=>{revision++;items=next;render();}),
  obr.player.onChange(p=>{revision++;ids=p.selection??[];role=p.role;render();}),
  obr.room.onPermissionsChange(p=>{revision++;permissions=p;render();}),
  obr.theme.onChange(t=>{document.documentElement.dataset.theme=t.mode==='LIGHT'?'light':'dark';}),
  obr.scene.onReadyChange(v=>{epoch++;revision++;ready=v;items=[];error='';render();if(v)void refresh();}));
 obr.theme.getTheme().then(t=>{document.documentElement.dataset.theme=t.mode==='LIGHT'?'light':'dark';}).catch(()=>{});
 render();void refresh();
 return ()=>{alive=false;for(const f of unsub)f();};
}
