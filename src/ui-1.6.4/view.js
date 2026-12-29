import * as M from './model.js';
import {h,patchChildren,editInput} from './dom.js';
import {openExpandedTracker,TRACKER_POPOVER} from './menu.js';
const {KEYS}=M;
const compact=document.body.dataset.mode==='context';
const root=document.querySelector('#root');
const mode=document.body.dataset.mode || 'context';
const expandedWindow=compact&&(document.body.dataset.surface==='expanded'||new URLSearchParams(location.search).get('popover')==='1');
const browserStorage={
  get(key){try{return localStorage.getItem(key);}catch{return null;}},
  set(key,val){try{localStorage.setItem(key,val);return true;}catch{return false;}}
};
let language=browserStorage.get('owl-trackers-language')||'ru';
const L=(ru,en)=>language==='en'?en:ru;
let editing=mode!=='context', activeStore, raf=0, renderedId='', activeConfirm='', backupOpen=false;
let forceNext=false,lastFingerprint='',expandedId=null,appearanceOpen=null;
let noticeTimer;
let presetPending=null,allocationPending=null;
let drag=null,dropNode=null;const secondaryPrefs=new Map();
const el=(cls,...children)=>h('div',{class:cls},children);
const small=text=>h('small',{class:'muted'},text);
const line=(...children)=>el('line',children);
const title=(text,sub)=>el('heading',h('strong',{},text),sub&&small(sub));
function btn(text,handler,opts={}){
  return h('button',{class:'btn '+(opts.class||''),type:'button',title:opts.tip||text,'aria-label':opts.tip||text,
    disabled:opts.disabled,'aria-pressed':opts.pressed===undefined?null:String(opts.pressed),'data-focus':opts.key,onclick:handler},text);
}
function input(value,callback,label,{numeric=false,disabled=false,key=label,className}={}){
  return editInput(value,v=>{callback(v);schedule(true);},{numeric,disabled,key,label,className});
}
function toggle(label,value,callback,disabled=false,key=undefined){
  return h('label',{class:'toggle','data-key':'toggle:'+label},h('input',{type:'checkbox',checked:value,disabled,'data-focus':key,onchange:e=>callback(e.target.checked)}),
    h('span',{class:'switch'},''),h('span',{},label));
}
function select(label,choices,callback,{disabled=false,value='',key=label}={}){
  return h('select',{class:'field',disabled,'aria-label':label,'data-focus':key,value,onchange:e=>{callback(e.currentTarget.value);e.currentTarget.blur();schedule(true);}},
    choices.map(([v,t])=>h('option',{value:v},t)));
}
function confirmBtn(key,text,question,run,disabled=false){
  const wrap=el('confirm-wrap');
  const asking=activeConfirm===key;
  if(!asking)return btn(text,()=>{activeConfirm=key;schedule(true);},{class:'danger subtle',disabled,key});
  return el('confirm-line',small(question),
    btn(L('Да','Yes'),()=>{activeConfirm='';run();schedule(true);},{class:'danger',key:key+'yes'}),
    btn(L('Отмена','Cancel'),()=>{activeConfirm='';schedule(true);},{key:key+'no'}));
}
const tname=t=>typeof t.name==='string'&&t.name.trim()?t.name.trim():({
  'value':L('Число','Number'),'value-max':L('Ресурс','Resource'),'counter':L('Счётчик','Counter'),
  'checkbox':L('Метка','Checkbox'),'spell-slots':L('Ячейки заклинаний','Spell slots')
}[t.variant]||t.variant);
const statusMessages=()=>({
  number:L('Некорректное число. Значение не изменено.','Invalid number. Value unchanged.'),
  limit:L('Лимит: 12 трекеров. Ничего не добавлено.','Limit: 12 trackers. Nothing added.'),
  incompatible:L('Неизвестный формат данных. Он оставлен без изменений.','Unknown data format. Left unchanged.'),
  conflict:L('Данные изменились в другой вкладке. Проверьте текущее значение.','Data changed elsewhere. Check the current value.'),
  changed:L('Трекер больше недоступен.','Tracker no longer available.'),
  permission:L('Нет разрешения на изменение.','No permission to edit.'),
  unavailable:L('Ресурс исчерпан.','Resource depleted.'),
  allocate:L('Выберите кости для восстановления.','Choose Hit Dice to recover.'),
  sceneChanged:L('Сцена сменилась. Действие отменено.','Scene changed. Action cancelled.'),
  saved:L('Сохранено','Saved'), copied:L('Шаблон сохранён в браузере','Template saved in browser'),
  storage:L('Браузер не разрешил локальное сохранение.','Browser storage not available.'),
  invalidJSON:L('Формат JSON не распознан. Ничего не изменено.','Invalid JSON format. Nothing changed.')
});
function setStatus(){
  const n=document.querySelector('#status');if(!n||!activeStore)return;
  const s=activeStore;const msgs=statusMessages();
  const message=s.error?(msgs[s.error]||L('Не удалось сохранить. Проверьте связь.','Could not save. Check connection.')):
    s.pending?L('Сохранение…','Saving…'):mode==='context'?'':s.notice==='saved'?'':msgs[s.notice]||'';
  n.className='status'+(s.error?' error':'')+(s.pending&&!s.error?' pending':'');
  if(n.textContent!==message)n.textContent=message;
  n.title=s.error&&!(s.error in msgs)?s.error:'';
}
function fingerprint(){
  const s=activeStore.state, item=activeStore.selected();
  const relevant=meta=>[meta?.[KEYS.trackers],meta?.[KEYS.hidden],meta?.[KEYS.hitDice],meta?.[KEYS.mapOffset],meta?.[KEYS.badgeScale],meta?.[KEYS.barScale]];
  const target=mode==='action'?{kind:'room'}:mode==='scene'?{kind:'scene'}:item?targetFor(item):null;
  return JSON.stringify([mode,editing,expandedId,appearanceOpen,activeConfirm,backupOpen,presetPending,allocationPending,language,M.getMenuWidth(),
    s.ready,s.loading,s.role,s.theme,s.permissions,secondaryOpen(item),
    item?[item.id,item.name,item.visible,item.createdUserId,relevant(item.metadata)]:null,
    relevant(s.scene),mode==='action'?[s.room[KEYS.settings],s.items.map(i=>relevant(i.metadata))]:null,
    target?Boolean(activeStore.getUndo(target)):false,Boolean(activeStore.pending),activeStore.error]);
}
function schedule(force=false){
  if(!activeStore)return;
  setStatus();forceNext=forceNext||force;
  if(raf)return;
  raf=requestAnimationFrame(()=>{
    raf=0;const target=activeStore.selected()?.id||mode;
    const changedTarget=renderedId!==target;
    if(changedTarget){endDrag();activeConfirm='';backupOpen=false;presetPending=null;expandedId=null;appearanceOpen=null;allocationPending=null;}
    renderedId=target;
    const sig=fingerprint(),shouldRender=forceNext||changedTarget||sig!==lastFingerprint;
    forceNext=false;
    if(shouldRender){lastFingerprint=sig;render(changedTarget);}
  });
}
function langButton(){return btn(language==='ru'?'EN':'RU',()=>{language=language==='ru'?'en':'ru';browserStorage.set('owl-trackers-language',language);schedule(true);},{class:'subtle lang',tip:L('English interface','Русский интерфейс'),key:'lang'});}
function emitNotice(code){activeStore.error='';activeStore.notice=code;activeStore.emit();clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{if(activeStore.notice===code){activeStore.notice='';setStatus();}},2400);}
const targetFor=item=>mode==='scene'?{kind:'scene'}:{kind:'item',id:item.id};
function editRaw(target,fn){return activeStore.write(target,meta=>({[KEYS.trackers]:fn(M.requireRaw(meta))}));}
function editOne(target,id,fn){return editRaw(target,raw=>M.editTracker(raw,id,fn));}
const sameTarget=(a,b)=>a?.kind===b?.kind&&a?.id===b?.id;
function secondaryKey(item){return 'owl-trackers-secondary:'+String(activeStore?.obr?.room?.id??'room')+':'+String(item?.id??'scene');}
function secondaryOpen(item){const key=secondaryKey(item);return secondaryPrefs.get(key)??(browserStorage.get(key)!=='0');}
function toggleSecondary(item){const key=secondaryKey(item),open=!secondaryOpen(item);secondaryPrefs.set(key,open);browserStorage.set(key,open?'1':'0');schedule(true);}
function clearDrop(){if(dropNode){dropNode.removeAttribute('data-drop');dropNode=null;}}
function endDrag(){clearDrop();drag=null;if(root?.dataset)delete root.dataset.dragging;}
function dragTitle(t,target,raw,disabled){
  const name=tname(t);
  if(!compact||disabled)return h('strong',{title:name},name);
  const group=M.trackerGroup(t);
  return h('button',{class:'drag-title',type:'button',draggable:'true','data-focus':'drag:'+t.id,
    title:L('Перетащите для сортировки · ↑/↓ на клавиатуре','Drag to reorder · keyboard ↑/↓'),
    'aria-label':L('Переместить ','Reorder ')+name+L('. Стрелки вверх и вниз','. Up and down arrows'),
    ondragstart:e=>{
      endDrag();drag={target:{...target},id:t.id,group};root.dataset.dragging=group;
      if(e.dataTransfer){e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',t.id);}
    },ondragend:endDrag,onkeydown:e=>{
      if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();
      editRaw(target,r=>M.moveWithinGroup(r,t.id,e.key==='ArrowUp'?-1:1));
    }},h('span',{class:'drag-grip','aria-hidden':'true'},'⋮'),h('strong',{title:name},name));
}
function dropProps(target,toId,group,disabled=false,end=false){
 if(!compact||disabled)return {};
 const allowed=()=>drag&&sameTarget(drag.target,target)&&((drag.group==='spells')===(group==='spells'))&&drag.id!==toId;
 const side=e=>{
  if(end)return 'after';
  const box=e.currentTarget.getBoundingClientRect?.();
  return box&&e.clientY>=box.top+box.height/2?'after':'before';
 };
 return {
  ondragover:e=>{
    if(!allowed())return;
    e.preventDefault();e.stopPropagation?.();
    if(e.dataTransfer)e.dataTransfer.dropEffect='move';
    if(dropNode!==e.currentTarget){clearDrop();dropNode=e.currentTarget;}
    dropNode.setAttribute('data-drop',side(e));
  },
  ondragleave:e=>{if(dropNode===e.currentTarget&&!e.currentTarget.contains?.(e.relatedTarget))clearDrop();},
  ondrop:e=>{
    if(!allowed())return;
    e.preventDefault();e.stopPropagation?.();
    const id=drag.id,where=side(e);endDrag();
    if(group==='secondary'){const item=activeStore.selected();if(item&&!secondaryOpen(item)){const key=secondaryKey(item);secondaryPrefs.set(key,true);browserStorage.set(key,'1');}}
    editRaw(target,r=>M.reorderTracker(r,id,toId,where,group));schedule(true);
  }
 };
}
function addChoice(target,raw,disabled){
  const choices=[['',L('+ Трекер','+ Tracker')],['value',L('Число','Number')],['value-max',L('Ресурс / максимум','Resource / max')],['counter',L('Счётчик','Counter')],['checkbox',L('Метка','Checkbox')],['spell-slots',L('Ячейки заклинаний','Spell slots')]];
  return select(choices[0][1],choices,v=>{if(v){const id=M.uid(),name=v==='spell-slots'?L('Заклинания','Spells'):'';editRaw(target,r=>M.addTracker(r,v,name,id));}},{disabled:disabled||raw.length>=M.MAX_TRACKERS,key:'add-stat'});
}
function insertTemplate(target,template){
  if(!Array.isArray(template)||!template.length)return;
  const ids=template.map(()=>M.uid());editRaw(target,raw=>M.mergeTemplate(raw,template,ids));
}
function openEditor(item){
  const url=new URL('../editor/editor.html',import.meta.url);
  url.searchParams.set('v','1.6.4'); // the editor follows the current single selection, like the old extension.
  activeStore.obr.popover.open({id:'com.owl-trackers/editor',url:url.href,height:560,width:390,anchorOrigin:{horizontal:'CENTER',vertical:'CENTER'},transformOrigin:{horizontal:'CENTER',vertical:'CENTER'}}).catch(e=>activeStore.report(e));
}
function openScene(){
  activeStore.obr.popover.open({id:'com.owl-trackers/scene-editor',url:new URL('../sceneEditor/sceneEditor.html?v=1.6.4',import.meta.url).href,height:560,width:390,anchorOrigin:{horizontal:'CENTER',vertical:'CENTER'},transformOrigin:{horizontal:'CENTER',vertical:'CENTER'}}).catch(e=>activeStore.report(e));
}
function closePopover(){
  activeStore.obr.popover.close(expandedWindow?TRACKER_POPOVER:mode==='scene'?'com.owl-trackers/scene-editor':'com.owl-trackers/editor').catch(e=>activeStore.report(e));
}
function configOpen(id){return !compact&&expandedId===id;}
function configButton(id,disabled=false){return btn(configOpen(id)?'⌃':'⋯',()=>{expandedId=configOpen(id)?null:id;appearanceOpen=null;activeConfirm='';presetPending=null;schedule(true);},{class:'tiny-action',key:'config:'+id,tip:configOpen(id)?L('Свернуть настройки','Collapse settings'):L('Настройки','Configure'),disabled,pressed:configOpen(id)});}
function restSettings(t,target,disabled){
  if(!M.restConfig(t))return el('warning',L('Формат правил отдыха неизвестен.','Unknown rest-rule format.'));
  const edit=fn=>editOne(target,t.id,fn);
  const choice=(kind,label)=>{
    const r=M.getRestRule(t,kind);
    const opts=t.variant==='checkbox'?[['',L('Без изменений','No change')],['check',L('Отметить','Check')],['uncheck',L('Снять отметку','Uncheck')]]:
      [['',L('Без изменений','No change')],...(t.variant==='value-max'?[['max',L('До максимума','Fill to max')]]:[]),['set',L('Установить значение','Set value')],['add',L('Прибавить / вычесть','Add / subtract')]];
    const selected=t.variant==='checkbox'&&r?.mode==='set'?(r.value?'check':'uncheck'):r?.mode||'';
    const change=v=>edit(o=>{
      const before=M.getRestRule(o,kind);
      if(!v)return M.setRestRule(o,kind,null);
      if(v==='check'||v==='uncheck')return M.setRestRule(o,kind,{mode:'set',value:v==='check'});
      return M.setRestRule(o,kind,v==='max'?{mode:'max'}:{mode:v,value:typeof before?.value==='number'?before.value:v==='add'?1:0});
    });
    return h('div',{class:'rest-setting','data-key':t.id+'rest'+kind},
      small(label),select(label,opts,change,{disabled,value:selected,key:t.id+'rest'+kind}),
      r&&t.variant!=='checkbox'&&['set','add'].includes(r.mode)&&input(r.value,v=>edit(o=>{
        const current=M.getRestRule(o,kind);if(!current||!['set','add'].includes(current.mode))throw Error('changed');
        return M.setRestRule(o,kind,{...current,value:M.parseNumber(v,current.value,false)});
      }),label+' '+L('значение','value'),{numeric:true,disabled,key:t.id+'rest'+kind+'value'}));
  };
  return el('rest-config',h('strong',{},L('Восстановление при отдыхе','Rest recovery')),
    choice('short',L('Короткий','Short')),choice('long',L('Долгий','Long')));
}
function appearancePicker(t,target,disabled){
 const selected=M.mapIcon(t),open=appearanceOpen===t.id;
 const label=icon=>icon?L(icon.ru,icon.en):L('Стандартный','Default');
 const swatch=icon=>h('span',{class:'map-icon-sample'+(t.variant==='value-max'?' resource-sample':''),style:{'background-image':'url("'+M.iconURL(icon,M.trackerColor(t),t.variant,M.borderColor(t),M.hideResourceMax(t))+'")'},'aria-hidden':'true'});
 const choose=icon=>{
   editOne(target,t.id,o=>{const next={...o};if(icon)next.owlMapIcon=icon.id;else delete next.owlMapIcon;return next;});
   appearanceOpen=null;schedule(true);
 };
 return el('appearance-picker',h('button',{class:'btn appearance-toggle',type:'button',
   'data-focus':t.id+'appearance','aria-expanded':String(open),disabled,onclick:()=>{appearanceOpen=open?null:t.id;schedule(true);}},
   swatch(selected),h('span',{class:'grow'},L('Внешний вид','Appearance')),h('span',{'aria-hidden':'true'},open?'⌃':'⌄')),
   open&&h('div',{class:'appearance-grid',role:'group','aria-label':L('Формы на токене и в меню','Map and menu shapes')},
     [undefined,...M.iconChoices(t.variant)].map(icon=>h('button',{type:'button',class:'appearance-choice','data-focus':t.id+'icon:'+(icon?.id||'none'),
       'aria-label':label(icon),'aria-pressed':String(selected?.id===icon?.id),disabled,onclick:()=>choose(icon)},
       swatch(icon)))),
   open&&small(L('Форма цветного фона. Размер числа не меняется.','Colored background shape. The value stays the same size.')));
}
function placementPicker(target,meta,disabled){
 const offset=M.tokenMapOffset(meta);
 const edit=fn=>activeStore.write(target,m=>({[KEYS.mapOffset]:Math.max(-200,Math.min(200,fn(M.tokenMapOffset(m))))}));
 return h('section',{class:'token-placement','data-key':'token-placement','aria-label':L('Положение на токене','Token placement')},
   line(h('strong',{class:'grow'},L('Положение на токене','Token placement')),
   btn('↓',()=>edit(v=>v-5),{tip:L('Опустить на 5% клетки','Move down 5% of a grid cell'),key:'map-down',disabled:disabled||offset<=-200}),
   h('label',{class:'offset-value'},input(offset,v=>edit(old=>M.parseNumber(v,old,false)),L('Сдвиг токена в процентах клетки','Token offset in percent of a grid cell'),{numeric:true,disabled,key:'map-offset'}),h('span',{},'%')),
   btn('↑',()=>edit(v=>v+5),{tip:L('Поднять на 5% клетки','Move up 5% of a grid cell'),key:'map-up',disabled:disabled||offset>=200}),
   btn('↺',()=>edit(()=>0),{tip:L('Сбросить сдвиг','Reset offset'),key:'map-reset',disabled:disabled||offset===0})),
   small(L('Относительно общей настройки комнаты. + вверх, − вниз.','Relative to room settings. + up, − down.')));
}
function mapScalePicker(target,meta,disabled){
 const row=(kind,name)=>{
  const key=kind==='bar'?KEYS.barScale:KEYS.badgeScale,value=M.tokenMapScale(meta,kind);
  const edit=fn=>activeStore.write(target,m=>({[key]:M.normalizeMapScale(fn(M.tokenMapScale(m,kind)))}));
  return line(h('strong',{class:'grow'},name),
   btn('−',()=>edit(v=>v-10),{tip:L('Уменьшить на 10%','Decrease 10%'),key:kind+'-scale-down',disabled:disabled||value<=M.MAP_SCALE_MIN}),
   h('label',{class:'offset-value'},input(value,v=>edit(old=>M.parseNumber(v,old,false)),name,{numeric:true,disabled,key:kind+'-scale'}),h('span',{},'%')),
   btn('+',()=>edit(v=>v+10),{tip:L('Увеличить на 10%','Increase 10%'),key:kind+'-scale-up',disabled:disabled||value>=M.MAP_SCALE_MAX}),
   btn('↺',()=>edit(()=>100),{tip:L('Исходный размер','Original size'),key:kind+'-scale-reset',disabled:disabled||value===100}));
 };
 return h('section',{class:'token-placement','data-key':'token-scale','aria-label':L('Размер трекеров на токене','Tracker size on token')},
  row('badge',L('Размер кружочков','Badge size')),row('bar',L('Размер полосок','Bar size')),
  small(L('50–200%. Меняется только отображение на карте, для этого токена.','50–200%. Only this token’s map display changes.')));
}
function menuWidthPicker(item,meta){
 const split=M.displayedTrackers(meta).some(M.hasActualSlots),pref=M.getMenuWidth(),width=M.resolveMenuWidth(split,pref);
 const save=value=>{
   if(!M.setMenuWidth(value)){activeStore.report(new Error('number'));return;}
   const width=M.getMenuWidth()??'auto';
   Promise.resolve(activeStore.obr.player?.setMetadata?.({[M.PLAYER_MENU_WIDTH_KEY]:width})).catch(e=>console.warn('Owl Trackers width sync:',e));
   schedule(true);
 };
 return h('section',{class:'token-placement menu-width-settings','data-key':'menu-width-settings','aria-label':L('Ширина меню','Menu width')},
   line(h('strong',{class:'grow'},L('Ширина меню трекеров','Tracker menu width')),
   btn('−',()=>save(width-20),{tip:L('Уже на 20 px','20 px narrower'),key:'width-down',disabled:width<=M.MENU_WIDTH_MIN}),
   h('label',{class:'offset-value'},input(width,v=>save(v),L('Ширина меню в пикселях','Menu width in pixels'),{numeric:true,key:'menu-width'}),h('span',{},'px')),
   btn('+',()=>save(width+20),{tip:L('Шире на 20 px','20 px wider'),key:'width-up',disabled:width>=M.MENU_WIDTH_MAX}),
   btn('↺',()=>save(null),{tip:L('Автоматическая ширина','Automatic width'),key:'width-reset',disabled:pref===null})),
   h('input',{type:'range',min:String(M.MENU_WIDTH_MIN),max:String(M.MENU_WIDTH_MAX),step:'10',value:width,'aria-label':L('Ширина меню трекеров','Tracker menu width'),'data-focus':'menu-width-slider',
     onchange:e=>save(e.currentTarget.value)}),
   line(small(pref===null?L('Авто · обычное подменю','Auto · native hover'):L('Личная настройка · широкое меню','Personal · wide menu')),
     btn('↗ '+L('Открыть','Open'),()=>openExpandedTracker(activeStore.obr,item).catch(e=>activeStore.report(e)),{key:'width-open',class:'subtle'})),
   small(L('При наведении на Owl Trackers открывается широкое окно. Если браузер не определил показ панели, наведите на неё. ↺ возвращает обычное подменю.','Hover Owl Trackers to open the wide window. If visibility is unavailable, move onto the panel. Reset restores native hover.')));
}
function settingBar(t,target,raw,disabled){
  const name=tname(t),edit=fn=>editOne(target,t.id,fn),siblings=M.displayedTrackers({[KEYS.trackers]:raw}).filter(x=>M.trackerGroup(x)===M.trackerGroup(t)),idx=siblings.findIndex(x=>x.id===t.id);
  const paletteNames=['Фуксия','Розовый','Красный','Оранжевый','Жёлтый','Лайм','Изумрудный','Бирюзовый','Синий','Индиго','Пурпурный','Розово-красный','Янтарный','Золотой','Морской','Голубой','Серый','Коричневый'];
  const english=['Fuchsia','Pink','Red','Orange','Yellow','Lime','Emerald','Cyan','Blue','Indigo','Magenta','Rose','Amber','Gold','Teal','Sky','Slate','Brown'];
  const palette=h('div',{class:'palette','aria-label':L('Цвет трекера','Tracker color')},M.COLORS.map((c,i)=>
    h('button',{class:'swatch',type:'button',style:{'--swatch':c},'aria-label':L(paletteNames[i],english[i]),title:L(paletteNames[i],english[i]),'aria-pressed':String(!t.customColor&&((Math.trunc(t.color)%18)+18)%18===i),disabled,'data-focus':t.id+'color'+i,
      onclick:()=>edit(o=>{const n={...o,color:i};delete n.customColor;return n;})},!t.customColor&&((Math.trunc(t.color)%18)+18)%18===i?'✓':'')));
  const picker=h('input',{class:'color-picker',type:'color',value:M.trackerColor(t),'aria-label':L('Свой цвет','Custom color')+' '+name,
    disabled,onchange:e=>{const c=e.target.value;edit(o=>({...o,customColor:c}));}});
  return el('config',
    h('label',{class:'field-label'},small(L('Название','Name')),input(t.name||'',v=>edit(o=>({...o,name:v})),L('Название ','Name ')+name,{disabled,key:t.id+'name'})),
    palette,line(small(L('Свой цвет','Custom color')),picker,
      btn('↑',()=>editRaw(target,r=>M.moveWithinGroup(r,t.id,-1)),{disabled:disabled||idx===0,tip:L('Выше','Move up'),key:t.id+'up'}),
      btn('↓',()=>editRaw(target,r=>M.moveWithinGroup(r,t.id,1)),{disabled:disabled||idx===siblings.length-1,tip:L('Ниже','Move down'),key:t.id+'down'})),
    !M.isSpell(t)&&line(small(L('Цвет обводки','Outline color')),
      h('input',{class:'color-picker',type:'color',value:M.borderColor(t),'aria-label':L('Цвет обводки ','Outline color ')+name,
        'data-focus':t.id+'border-color',disabled,onchange:e=>{const c=e.target.value;edit(o=>({...o,owlBorderColor:c}));}}),
      btn('↺',()=>edit(o=>{const n={...o};delete n.owlBorderColor;return n;}),{tip:L('Стандартная золотистая обводка','Default gold outline'),key:t.id+'border-reset',disabled:disabled||t.owlBorderColor===undefined})),
    !M.isSpell(t)&&appearancePicker(t,target,disabled),
    t.variant==='value-max'&&toggle(L('Скрыть максимум','Hide maximum'),M.hideResourceMax(t),v=>edit(o=>M.setResourceMaxHidden(o,v)),disabled,t.id+'hide-max'),
    M.hideResourceMax(t)&&h('label',{class:'field-label'},small(L('Максимум (скрыт в игре)','Maximum (hidden in play)')),input(t.max,v=>edit(o=>M.changeValue(o,'max',v)),name+' '+L('максимум','max'),{numeric:true,disabled,key:t.id+'max'})),

    !M.isSpell(t)&&toggle(L('На карте','Show on map'),t.showOnMap!==false,v=>edit(o=>({...o,showOnMap:v})),disabled),
    !M.isSpell(t)&&toggle(L('Второстепенный','Secondary tracker'),M.isSecondary(t),v=>editRaw(target,r=>M.setSecondary(r,t.id,v)),disabled),
    ['value','counter','value-max'].includes(t.variant)&&toggle(L('Математика +/−','Inline math +/−'),t.inlineMath!==false,v=>edit(o=>({...o,inlineMath:v})),disabled),
    !M.isSpell(t)&&restSettings(t,target,disabled),
    confirmBtn('del'+t.id,L('Удалить','Delete'),L('Удалить этот трекер?','Delete this tracker?'),()=>editRaw(target,r=>M.deleteTracker(r,t.id)),disabled)
  );
}
function statCard(t,target,raw,disabled){
  const name=tname(t),edit=fn=>editOne(target,t.id,fn),adjust=delta=>edit(o=>M.adjustValue(o,delta));
  const color=M.trackerColor(t);
  const valueInput=field=>input(t[field],v=>edit(o=>M.changeValue(o,field,v)),name+' '+(field==='max'?L('максимум','max'):L('значение','value'))+(t.inlineMath!==false?L(' · +/− и %',' · +/− and %'):''),{numeric:true,disabled,key:t.id+field,className:'tile-value '+(field==='max'?'tile-max':'')});
  const valuePlate=(...children)=>h('div',{class:'relic-value','data-key':'relic:'+t.id,style:{'background-image':'url("'+M.menuPlateURL(t)+'")'}},children);
  let controls;
  if(t.variant==='checkbox'){
    controls=valuePlate(btn(t.checked?'✓':'○',()=>edit(o=>({...o,checked:!o.checked})),{class:'tile-check '+(t.checked?'checked':''),tip:name+' · '+(t.checked?L('Отмечено','Checked'):L('Не отмечено','Unchecked')),key:t.id+'check',disabled,pressed:t.checked}));
  }else if(t.variant==='counter'){
    controls=el('tile-counter',
      btn('−',e=>adjust(e.shiftKey?-5:-1),{class:'tile-step',tip:name+' −1 / Shift −5',key:t.id+'minus',disabled}),
      valuePlate(valueInput('value')),
      btn('+',e=>adjust(e.shiftKey?5:1),{class:'tile-step',tip:name+' +1 / Shift +5',key:t.id+'plus',disabled}));
  }else if(t.variant==='value-max'){
    const fill=M.resourceFill(t.value,t.max);
    controls=el('tile-resource',
      el('resource-stepper',
        btn('−',e=>adjust(e.shiftKey?-5:-1),{class:'tile-step resource-step',tip:name+' −1 / Shift −5',key:t.id+'minus',disabled}),
        valuePlate(el('tile-fraction'+(M.hideResourceMax(t)?' single-value':''),valueInput('value'),!M.hideResourceMax(t)&&h('span',{class:'slash'},'/'),!M.hideResourceMax(t)&&valueInput('max'))),
        btn('+',e=>adjust(e.shiftKey?5:1),{class:'tile-step resource-step',tip:name+' +1 / Shift +5',key:t.id+'plus',disabled})),
      h('div',{class:'tile-meter relic-meter','aria-hidden':'true',title:fill.overflow>0?L('Превышение максимума','Above maximum'):undefined},h('i',{style:{width:(fill.base*100)+'%'}}),fill.overflow>0&&h('i',{class:'overflow-fill',style:{width:(fill.overflow*100)+'%',background:M.overflowColor(color)}})));
  }else controls=valuePlate(valueInput('value'));
  return h('article',{class:'stat-tile '+(t.variant==='value-max'?'resource-tile':'')+(configOpen(t.id)?' expanded':''),'data-key':'tracker:'+t.id,'data-variant':t.variant,style:{'--tile-color':color},...dropProps(target,t.id,M.trackerGroup(t),disabled)},
    el('tile-title',dragTitle(t,target,raw,disabled),
      !compact&&configButton(t.id,disabled)),
    controls,
    configOpen(t.id)&&el('tile-config',
      t.variant==='value-max'&&btn(L('До максимума','Fill to maximum'),()=>edit(o=>({...o,value:o.max})),{disabled,key:t.id+'fill'}),
      settingBar(t,target,raw,disabled)));
}
function slotRow(t,s,level,target,disabled){
  const name=level==='pact'?L('Договор','Pact')+' '+s.level: L('Круг ','Level ')+level;
  const edit=fn=>editOne(target,t.id,fn),delta=n=>edit(o=>M.slotDelta(o,level,n));
  const rem=M.remaining(s),used=s.max-rem,stepper=compact&&s.max>4;
  const row=h('div',{class:'slot-row '+(stepper?'slot-stepper':''),'data-key':t.id+':slot:'+level,'aria-label':name+' '+rem+'/'+s.max},
    h('span',{class:'slot-label',title:name},level==='pact'?(compact?L('Д','P')+s.level:name):String(level)),
    !stepper&&h('div',{class:'pips','aria-label':name},Array.from({length:Math.min(s.max,20)},(_,i)=>
      btn('',()=>edit(o=>{const slot=level==='pact'?o.pact:o.slots.find(x=>x.level===level);if(!slot)throw Error('changed');return M.slotDelta(o,level,i<slot.used?-1:1);}),{class:'pip '+(i<used?'used':'available'),tip:name+' · '+rem+'/'+s.max+' · '+(i<used?L('Восстановить ячейку','Restore slot'):L('Потратить ячейку','Spend slot')),key:t.id+'pip'+level+i,disabled,pressed:i>=used}))),
    (stepper||!compact)&&h('strong',{class:'fraction'},rem+'/'+s.max),
    (stepper||!compact)&&btn('−',()=>delta(1),{class:'mini',tip:name+' · '+L('Потратить','Spend'),disabled:disabled||rem===0,key:t.id+level+'spend'}),
    (stepper||!compact)&&btn('+',()=>delta(-1),{class:'mini',tip:name+' · '+L('Восстановить','Restore'),disabled:disabled||used===0,key:t.id+level+'restore'}));
  if(configOpen(t.id)){
    const remove=()=>edit(o=>level==='pact'?(()=>{const n={...o};delete n.pact;return n;})():({...o,slots:o.slots.filter(x=>x.level!==level)}));
    return h('div',{class:'slot-block','data-key':t.id+':slot:'+level},row,line(small(L('Всего','Max')),
      input(s.max,v=>edit(o=>M.slotMax(o,level,M.parseNumber(v,s.max,false))),name+' '+L('макс.','max'),{numeric:true,disabled,key:t.id+level+'max'}),
      level==='pact'&&select(L('Круг договора','Pact level'),Array.from({length:5},(_,i)=>[String(i+1),L('Круг ','Level ')+(i+1)]),v=>edit(o=>({...o,pact:{...o.pact,level:Number(v)}})),{disabled,value:String(s.level),key:t.id+'pactlevel'}),
      confirmBtn(t.id+'remove'+level,'×',L('Удалить круг?','Remove level?'),remove,disabled)));
  }
  return row;
}
function spellCard(t,target,raw,disabled){
  const edit=fn=>editOne(target,t.id,fn),color=M.trackerColor(t);
  const preset=configOpen(t.id)&&select(L('Пресет заклинателя','Caster preset'),[['',L('Полный заклинатель: уровень…','Full caster: level…')],...Array.from({length:20},(_,i)=>[String(i+1),L('Уровень ','Level ')+(i+1)])],v=>{
    if(v){presetPending={id:t.id,level:Number(v)};schedule(true);}
  },{disabled,key:t.id+'preset'});
  return h('article',{class:'magic-card spell-card','data-key':'spell:'+t.id,style:{'--slot-color':color},...dropProps(target,t.id,'spells',disabled)},
    el('magic-title',compact?dragTitle(t,target,raw,disabled):h('strong',{title:tname(t)},t.name?.trim()?tname(t):L('Ячейки','Slots')),!compact&&h('span',{class:'muted'},M.totalSlots(t)+' '+L('дост.','left')),!compact&&configButton(t.id,disabled)),
    !t.slots.length&&!t.pact&&small(L('Добавьте круги в настройках.','Add levels in settings.')),
    [...t.slots].filter(s=>!compact||s.max>0).sort((a,b)=>a.level-b.level).map(s=>slotRow(t,s,s.level,target,disabled)),
    t.pact&&(!compact||t.pact.max>0)&&slotRow(t,t.pact,'pact',target,disabled),
    configOpen(t.id)&&el('config',line(btn(L('+ Круг','+ Level'),()=>edit(M.addSlotLevel),{disabled:disabled||t.slots.length===9,key:t.id+'addlevel'}),
      !t.pact&&btn(L('+ Договор','+ Pact'),()=>edit(o=>({...o,pact:{level:1,max:1,used:0}})),{disabled,key:t.id+'addpact'})),
      preset,presetPending?.id===t.id&&el('confirm-line',small(L('Изменить максимумы по выбранному уровню? Потраченные ячейки сохранятся в пределах нового максимума.','Change slot maxima? Spent slots remain within new maxima.')),btn(L('Применить','Apply'),()=>{const level=presetPending.level;presetPending=null;edit(o=>M.applySlotPreset(o,level));schedule(true);},{disabled,key:t.id+'applypreset'}),btn(L('Отмена','Cancel'),()=>{presetPending=null;schedule(true);},{key:t.id+'cancelpreset'})),settingBar(t,target,raw,disabled)));
}
function hitDiceCard(hd,target,stats,disabled){
  if(hd===undefined){
    return !compact&&btn(L('+ Кости хитов','+ Hit Dice'),()=>activeStore.write(target,meta=>{
      if(meta[KEYS.hitDice]!==undefined)throw Error('conflict');return {[KEYS.hitDice]:M.makeHitDice()};
    }),{class:'subtle',disabled,key:'enablehd'});
  }
  if(!M.validHitDice(hd))return !compact&&el('warning',L('Неизвестный формат костей хитов. Данные не изменены.','Unknown Hit Dice format. Left unchanged.'));
  const edit=fn=>activeStore.write(target,meta=>({[KEYS.hitDice]:M.editHitDice(meta,fn)}));
  const roll=size=>{
    const face=Math.floor(Math.random()*size)+1,id=M.uid();
    activeStore.write(target,meta=>M.rollHitDie(meta,size,face,id));
  };
  if(compact&&!hd.pools.some(p=>p.max>0))return null;
  const last=hd.lastRoll,validLast=last&&M.HIT_DIE_SIZES.includes(last.size)&&M.number(last.total)&&M.number(last.face)&&M.number(last.conMod)&&(last.applied===null||M.number(last.applied));
  const conText=n=>n>=0?'+'+n:String(n);
  return h('article',{class:'hit-dice','data-key':'hit-dice'},
    el('magic-title',h('strong',{},L('Кости хитов','Hit Dice')),!compact&&configButton('hit-dice',disabled)),
    hd.pools.filter(p=>!compact||p.max>0).map(p=>h('div',{class:'hd-pool','data-key':'hd:'+p.size},
      btn('d'+p.size+' ⚄',()=>roll(p.size),{class:'hd-roll',disabled:disabled||p.used>=p.max,key:'hd-roll'+p.size,tip:L('Бросить d','Roll d')+p.size+' '+conText(hd.conMod)+L(' и потратить кость',' and spend die')}),
      h('span',{class:'hd-count'},M.remaining(p)+'/'+p.max),
      btn('−',()=>edit(o=>M.hitDiceDelta(o,p.size,1)),{class:'mini',disabled:disabled||p.used>=p.max,key:'hd-spend'+p.size,tip:L('Потратить кость без броска d','Spend die without rolling d')+p.size}),
      btn('+',()=>edit(o=>M.hitDiceDelta(o,p.size,-1)),{class:'mini',disabled:disabled||p.used===0,key:'hd-restore'+p.size,tip:L('Вернуть кость d','Restore d')+p.size}))),
    validLast&&h('div',{class:'hd-result','data-key':'result',title:'d'+last.size+': '+last.face+' '+conText(last.conMod)+' = '+last.total+(last.applied===null?'':L(' · применено ',' · applied ')+last.applied),'aria-live':'polite'},
      'd'+last.size+' '+last.face+conText(last.conMod)+' = ',h('strong',{},last.total),last.applied!==null?h('span',{},' → +'+last.applied+' HP'):h('span',{},' HP')),
    configOpen('hit-dice')&&el('config',
      small(L('Пулы по типам кости. Долгий отдых возвращает половину общего максимума (минимум 1, редакция D&D 2014).','Pools by die size. Long rest recovers half the total maximum (minimum 1, D&D 2014).')),
      hd.pools.map(p=>h('div',{class:'hd-config','data-key':'hdc:'+p.size},
        h('strong',{},'d'+p.size),
        h('label',{class:'field-label'},small(L('Доступно','Available')),input(p.max-p.used,v=>edit(o=>M.hitDiceAvailable(o,p.size,M.parseNumber(v,p.max-p.used,false))),L('Доступно d','Available d')+p.size,{numeric:true,disabled,key:'hd-current'+p.size})),
        h('label',{class:'field-label'},small(L('Всего','Total')),input(p.max,v=>edit(o=>M.hitDiceMax(o,p.size,M.parseNumber(v,p.max,false))),L('Всего d','Total d')+p.size,{numeric:true,disabled,key:'hd-max'+p.size})),
        confirmBtn('hd-del'+p.size,'×',L('Удалить пул?','Delete pool?'),()=>edit(o=>({...o,pools:o.pools.filter(d=>d.size!==p.size)})),disabled))),
      select(L('Добавить тип кости','Add die type'),[['',L('+ Тип кости','+ Die type')],...M.HIT_DIE_SIZES.filter(n=>!hd.pools.some(p=>p.size===n)).map(n=>[String(n),'d'+n])],v=>{if(v)edit(o=>M.addHitDie(o,Number(v)));},{disabled,value:'',key:'hd-add'}),
      h('label',{class:'field-label'},small(L('Модификатор Телосложения','Constitution modifier')),input(hd.conMod,v=>edit(o=>({...o,conMod:M.int(M.parseNumber(v,o.conMod,false),-20,20)})),L('Модификатор Телосложения','Constitution modifier'),{numeric:true,disabled,key:'hd-con'})),
      h('label',{class:'field-label'},small(L('Пополнять HP автоматически (необязательно)','Automatically restore HP (optional)')),
        select(L('Трекер HP','HP tracker'),[['',L('Без привязки','No link')],...stats.filter(t=>t.variant==='value-max').map(t=>[t.id,tname(t)])],
          v=>edit(o=>{const n={...o};if(v)n.hpTrackerId=v;else delete n.hpTrackerId;return n;}),{disabled,value:hd.hpTrackerId||'',key:'hd-link'})),
      small(L('Без привязки бросок только показывает лечение. Вы можете внести его вручную.','Without a link, the roll displays healing only. Apply manually.')),
      confirmBtn('hd-delete',L('Удалить кости хитов','Remove Hit Dice'),L('Удалить отдельный запас костей?','Delete Hit Dice pool?'),()=>activeStore.write(target,meta=>{if(!M.validHitDice(meta[KEYS.hitDice]))throw Error('incompatible');return {[KEYS.hitDice]:undefined};}),disabled)));
}
function beginRest(target,meta,kind){
  if(activeStore.pending)return;
  const hd=meta[KEYS.hitDice];
  if(kind==='long'&&M.needsHitDiceAllocation(hd)){
    allocationPending={target,original:M.clone(hd),allocation:M.defaultHitDiceAllocation(hd)};
    schedule(true);return;
  }
  activeStore.write(target,m=>M.restPatch(m,kind));
}
function allocationView(target,meta,disabled){
  if(!allocationPending||allocationPending.target.id!==target.id||target.kind!=='item')return null;
  const hd=meta[KEYS.hitDice],stale=!M.equal(hd,allocationPending.original);
  const budget=M.hitDiceBudget(hd),a=allocationPending.allocation;
  const total=Object.values(a).reduce((n,v)=>n+v,0);
  return h('div',{class:'allocation','data-key':'allocation'},
    h('strong',{},L('Возврат костей: ','Recover Hit Dice: ')+total+'/'+budget),
    stale?small(L('Данные изменились. Закройте выбор и повторите отдых.','Data changed. Close and start rest again.')):
    hd.pools.filter(p=>p.used>0).map(p=>line(h('strong',{},'d'+p.size),
      btn('−',()=>{a[p.size]=Math.max(0,(a[p.size]||0)-1);schedule(true);},{disabled:!(a[p.size]>0),key:'recovery-'+p.size}),
      h('span',{},String(a[p.size]||0)+'/'+p.used),
      btn('+',()=>{a[p.size]=Math.min(p.used,(a[p.size]||0)+1);schedule(true);},{disabled:total>=budget||(a[p.size]||0)>=p.used,key:'recovery+'+p.size}))),
    line(btn(L('Применить отдых','Apply rest'),()=>{
      const allocation=M.clone(allocationPending.allocation),original=allocationPending.original;allocationPending=null;
      activeStore.write(target,m=>{if(!M.equal(m[KEYS.hitDice],original))throw Error('conflict');return M.restPatch(m,'long',allocation);});schedule(true);
    },{class:'primary',disabled:disabled||stale||total!==budget,key:'rest-confirm'}),
    btn(L('Отмена','Cancel'),()=>{allocationPending=null;schedule(true);},{key:'rest-cancel'})));
}
function backupPanel(target,meta,disabled){
  let raw=M.rawTrackers(meta);
  const text=JSON.stringify({format:'owl-trackers-backup',version:1,trackers:raw,...(M.number(meta[KEYS.mapOffset])?{mapOffset:meta[KEYS.mapOffset]}:{}),...(M.number(meta[KEYS.badgeScale])?{badgeScale:meta[KEYS.badgeScale]}:{}),...(M.number(meta[KEYS.barScale])?{barScale:meta[KEYS.barScale]}:{}),...(meta[KEYS.hitDice]!==undefined?{hitDice:meta[KEYS.hitDice]}:{}),...(meta[KEYS.points]!==undefined?{legacyPoints:meta[KEYS.points]}:{})},null,2);
  const box=h('textarea',{class:'field backup-text','aria-label':L('JSON резервной копии','Backup JSON'),readonly:true,value:text,'data-focus':'backup-output'});
  const imp=h('textarea',{class:'field backup-text','aria-label':L('Вставьте JSON','Paste JSON'),placeholder:L('Вставьте JSON резервной копии','Paste backup JSON'),'data-focus':'backup-input'});
  return el('config backup',small(L('Экспорт не изменяет персонажа. Импорт добавляет только отсутствующие трекеры и запас костей хитов.','Export does not change the token. Import adds missing trackers and a Hit Dice pool only if absent.')),
    box,btn(L('Выделить JSON','Select JSON'),()=>{const current=root.querySelector('[data-focus=backup-output]');current?.focus();current?.select();},{key:'selectjson'}),
    imp,btn(L('Добавить из JSON','Merge from JSON'),()=>{
      let doc;try{doc=JSON.parse(root.querySelector('[data-focus=backup-input]')?.value||'');if(doc.format!=='owl-trackers-backup'||doc.version!==1||!Array.isArray(doc.trackers)||!doc.trackers.every(M.isTracker)||(doc.hitDice!==undefined&&!M.validHitDice(doc.hitDice)))throw Error();}
      catch{activeStore.report(new Error('invalidJSON'));return;}
      const ids=doc.trackers.map(()=>M.uid());
      activeStore.write(target,meta=>{
        const patch={[KEYS.trackers]:M.mergeTemplate(M.requireRaw(meta),doc.trackers,ids)};
        if(target.kind==='item'&&meta[KEYS.hitDice]===undefined&&doc.hitDice!==undefined){const imported=M.clone(doc.hitDice);if(imported.hpTrackerId){const index=doc.trackers.findIndex(t=>t.id===imported.hpTrackerId);const match=patch[KEYS.trackers].find(t=>t.id===ids[index]||t.id===imported.hpTrackerId);if(match?.variant==='value-max')imported.hpTrackerId=match.id;else delete imported.hpTrackerId;}patch[KEYS.hitDice]=imported;}
        if(target.kind==='item'&&meta[KEYS.mapOffset]===undefined&&M.number(doc.mapOffset))patch[KEYS.mapOffset]=M.tokenMapOffset({[KEYS.mapOffset]:doc.mapOffset});
        if(target.kind==='item')for(const [kind,key] of [['badgeScale',KEYS.badgeScale],['barScale',KEYS.barScale]])if(meta[key]===undefined&&M.number(doc[kind]))patch[key]=M.normalizeMapScale(doc[kind]);
        return patch;
      });
    },{disabled,key:'importjson'}));
}
function trackerView(item,meta,target,disabled){
  const raw=M.rawTrackers(meta),trackers=M.displayedTrackers(meta),stats=trackers.filter(t=>!M.isSpell(t)),primary=stats.filter(t=>!M.isSecondary(t)),secondary=stats.filter(M.isSecondary),spells=trackers.filter(M.isSpell);
  const state=activeStore.state,scene=M.displayedTrackers(state.scene);
  const malformed=M.malformedTrackers(meta),character=target.kind==='item',hd=meta[KEYS.hitDice];
  const visibleSpells=spells.filter(M.hasActualSlots),split=compact&&visibleSpells.length>0;
  const hasRest=character&&(visibleSpells.length>0||(M.validHitDice(hd)&&hd.pools.some(p=>p.max>0))||stats.some(t=>M.getRestRule(t,'short')||M.getRestRule(t,'long')));
  disabled=disabled||malformed;
  const undo=btn('↶',()=>activeStore.undo(target),{class:'icon-btn',disabled:disabled||!activeStore.getUndo(target)||activeStore.pending>0,key:'undo',tip:L('Отменить последнее сохранённое действие','Undo last saved change')});
  const visibility=character&&state.role==='GM'&&btn(meta[KEYS.hidden]===true?'◌':'◉',()=>activeStore.write(target,m=>({[KEYS.hidden]:m[KEYS.hidden]!==true})),{class:'icon-btn',tip:meta[KEYS.hidden]===true?L('Показать игрокам','Show to players'):L('Скрыть от игроков','Hide from players'),disabled,key:'visibility',pressed:meta[KEYS.hidden]!==true});
  const label=el('header-name',h('strong',{title:item?.name||''},item?.name||L('Трекеры сцены','Scene trackers')));
  const header=h('header',{class:compact?'compact-toolbar':'editor-toolbar','data-key':'header'},label,!compact&&langButton(),undo,visibility,
    compact?btn('⚙',()=>openEditor(item),{class:'icon-btn',tip:L('Настройки трекеров','Tracker settings'),key:'edit'}):null,
    compact&&!expandedWindow&&btn('↗',()=>openExpandedTracker(activeStore.obr,item).catch(e=>activeStore.report(e)),{class:'icon-btn overflow-action'+(M.getMenuWidth()!==null?' preferred-width':''),tip:L('Развернуть меню с выбранной шириной','Expand menu with preferred width'),key:'expand'}),
    (!compact||expandedWindow)&&btn('×',closePopover,{tip:L('Закрыть','Close'),class:'icon-btn',key:'close'}));
  const restActions=hasRest&&h('div',{class:'rest-actions','data-key':'rests'},
    btn(L('Короткий отдых','Short rest'),()=>beginRest(target,meta,'short'),{disabled:disabled||activeStore.pending>0||!M.restWouldChange(meta,'short'),key:'short'}),
    btn(L('Долгий отдых','Long rest'),()=>beginRest(target,meta,'long'),{disabled:disabled||activeStore.pending>0||!M.restWouldChange(meta,'long'),key:'long'}));
  const statSection=h('section',{class:'stats-panel','data-key':'stats-panel','aria-label':L('Характеристики','Stats')},
    primary.length?h('div',{class:'stat-grid','data-key':'primary-grid'},primary.map(t=>statCard(t,target,raw,disabled))):
      !split&&!secondary.length&&el('empty',small(L('Нет характеристик','No stats yet')),compact&&btn(L('+ Добавить','+ Add'),()=>openEditor(item),{class:'primary',disabled,key:'add-empty'})),
    compact&&h('div',{class:'reorder-zone primary-zone','data-key':'primary-zone',...dropProps(target,null,'primary',disabled,true)},L('Основные','Main trackers')),
    character&&!compact&&hitDiceCard(hd,target,stats,disabled),
    character&&scene.length>0&&(!compact||stats.length===0)&&btn(L('Из шаблона','From template'),()=>insertTemplate(target,scene),{disabled:disabled||raw.length>=M.MAX_TRACKERS,key:'scene-template'}));
  const showSpells=compact?visibleSpells:spells;
  const content=h('section',{class:'body-content','data-key':'content'},
    malformed||(!compact&&raw.length!==trackers.length)?el('warning',L('Неизвестный формат данных. Он не изменён.','Unknown data format. Left unchanged.')):null,
    !compact&&character&&placementPicker(target,meta,disabled),
    !compact&&character&&mapScalePicker(target,meta,disabled),
    !compact&&character&&menuWidthPicker(item,meta),
    !compact&&line(addChoice(target,raw,disabled),h('span',{class:'count'},raw.length+'/'+M.MAX_TRACKERS)),
    allocationView(target,meta,disabled),
    h('div',{class:'game-layout'+(split?' split':''),'data-key':'game-layout'},
      statSection,
      showSpells.length>0&&h('section',{class:'spells-panel','data-key':'spells-panel','aria-label':L('Ячейки заклинаний','Spell slots')},showSpells.map(t=>spellCard(t,target,raw,disabled)))),
    character&&compact&&hitDiceCard(hd,target,stats,disabled),
    secondary.length>0&&h('section',{class:'secondary-section','data-key':'secondary-section','aria-label':L('Второстепенные трекеры','Secondary trackers')},
      compact?h('button',{type:'button',class:'secondary-toggle','data-focus':'secondary-toggle','aria-expanded':String(secondaryOpen(item)),onclick:()=>toggleSecondary(item)},
        h('span',{},L('Второстепенные','Secondary')+' · '+secondary.length),h('span',{'aria-hidden':'true'},secondaryOpen(item)?'⌃':'⌄')):
        h('strong',{class:'secondary-heading'},L('Второстепенные','Secondary')),
      (!compact||secondaryOpen(item))&&h('div',{class:'stat-grid secondary-grid','data-key':'secondary-grid'},secondary.map(t=>statCard(t,target,raw,disabled)))),
    compact&&h('div',{class:'reorder-zone secondary-zone','data-key':'secondary-zone',...dropProps(target,null,'secondary',disabled,true)},L('Второстепенные','Secondary trackers')));
  if(character&&!compact)content.append(h('label',{class:'field-label'},small(L('Имя токена','Token name')),input(item.name||'',v=>activeStore.renameItem(target,v),L('Имя токена','Token name'),{disabled,key:'tokenname'})));
  if(!compact&&character&&state.role==='GM')content.append(btn(L('Шаблон сцены','Scene template'),openScene,{class:'subtle',key:'edittemplate'}));
  if(mode==='scene'){
    const k=activeStore.obr.room.id+'-local-trackers';
    let local;try{local=JSON.parse(browserStorage.get(k)||'null');}catch{local=null;}
    content.append(el('section-actions',
      btn(L('В браузер','Save template locally'),()=>{if(browserStorage.set(k,JSON.stringify(raw)))emitNotice('copied');else activeStore.report(new Error('storage'));},{disabled,key:'save-template'}),
      btn(L('Из браузера','Add local template'),()=>insertTemplate(target,local),{disabled:disabled||!Array.isArray(local)||!local.length,key:'load-template'})));
  }
  if(!compact){
    content.append(btn(backupOpen?L('Закрыть резервную копию','Close backup'):L('Резервная копия / импорт','Backup / import'),()=>{backupOpen=!backupOpen;schedule(true);},{class:'subtle',key:'backup'}));
    if(backupOpen)content.append(backupPanel(target,meta,disabled));
  }
  return el('shell',header,restActions,h('div',{id:'status',class:'status','data-key':'status',role:'status','aria-live':'polite'}),content);
}
function roomView(){
  const s=activeStore.state,settings=M.getSettings(s.room),target={kind:'room'};
  const write=fn=>activeStore.write(target,m=>{
    const old=m[KEYS.settings];
    if(old!==undefined&&(typeof old!=='object'||old===null||Array.isArray(old)))throw new Error('incompatible');
    return {[KEYS.settings]:{...(old||M.DEFAULT_SETTINGS),...fn(old||M.DEFAULT_SETTINGS)}};
  });
  const setting=(key,v)=>write(()=>({[key]:v}));
  const names=[...new Set([...s.items.flatMap(i=>M.displayedTrackers(i.metadata)),...M.displayedTrackers(s.scene)].filter(t=>t.variant==='value-max'&&t.name).map(t=>t.name))].sort();
  const actual=settings.segmentSettings;
  const modifySegments=fn=>write(old=>{const rows=old.segmentSettings;if(rows!==undefined&&!Array.isArray(rows))throw new Error('incompatible');return {segmentSettings:fn(rows||[])};});
  return el('shell',h('header',{class:'toolbar'},el('header-name',h('span',{class:'eyebrow'},'OWL TRACKERS'),h('strong',{},L('Настройки комнаты','Room settings'))),langButton()),
    h('div',{id:'status',class:'status',role:'status','aria-live':'polite'}),
    el('body-content',s.role!=='GM'?el('empty',title(L('Настройки для мастера','GM settings only')),small(L('Выберите токен и откройте Owl Trackers в его контекстном меню.','Select a token and open Owl Trackers in its context menu.'))):
      [el('card room-card',title(L('Сцена','Scene')),btn(L('Шаблон трекеров','Default trackers'),openScene,{disabled:!s.ready,class:'primary',key:'scene-open'}),small(L('Применяется вручную к выбранному токену.','Applied manually to the selected token.'))),
      el('card room-card',title(L('Отображение на карте','Map display')),h('label',{class:'field-label'},small(L('Смещение по высоте','Vertical offset')),input(settings.verticalOffset,v=>setting('verticalOffset',M.parseNumber(v,settings.verticalOffset,false)),L('Смещение по высоте','Vertical offset'),{numeric:true,key:'offset'})),
        toggle(L('Над токеном','Above token'),settings.trackersAboveToken,v=>setting('trackersAboveToken',v)),
        toggle(L('Тонкие полосы','Reduced bar height'),settings.barHeightIsReduced,v=>setting('barHeightIsReduced',v)),
        toggle(L('Сегменты полос','Bar segments'),settings.segmentsEnabled,v=>setting('segmentsEnabled',v))),
      settings.segmentsEnabled&&el('card room-card',title(L('Сегменты','Segments')),
        actual.map(([name,value],i)=>line(h('strong',{class:'grow'},name),input(value,v=>modifySegments(rows=>rows.map(r=>Array.isArray(r)&&r[0]===name?[name,M.int(M.parseNumber(v,r[1],false),0,100)]:r)),L('Сегменты ','Segments ')+name,{numeric:true,key:'segment'+i}),
          btn('×',()=>modifySegments(rows=>rows.filter(r=>!Array.isArray(r)||r[0]!==name)),{tip:L('Удалить настройку','Remove setting'),key:'segdel'+i}))),
        select(L('Добавить полосу','Add bar'),[['',L('+ Полоса','+ Bar')],...names.filter(n=>!actual.some(r=>r[0]===n)).map(n=>[n,n])],name=>{if(name)modifySegments(rows=>rows.some(r=>r?.[0]===name)?rows:[...rows,[name,0]]);},{key:'segmentadd'})),
      activeStore.getUndo(target)&&btn(L('Отменить изменение','Undo change'),()=>activeStore.undo(target),{disabled:activeStore.pending>0,key:'roomundo'})]));
}
function render(hard=false){
  const s=activeStore.state;document.documentElement.dataset.theme=s.theme==='LIGHT'?'light':'dark';
  document.documentElement.lang=language;
  document.body.dataset.mode=mode;
  if(compact)document.body.dataset.surface=expandedWindow?'expanded':'hover';
  let ui;
  if(s.loading)ui=el('empty loading',h('span',{class:'spinner'}),L('Подключение к Owlbear…','Connecting to Owlbear…'));
  else if(mode==='action')ui=roomView();
  else if(mode==='scene'){
    ui=s.role==='GM'&&s.ready?trackerView(null,s.scene,{kind:'scene'},false):
      el('empty',title(L('Нет доступной сцены','No available scene')),small(L('Настройки сцены доступны мастеру.','Scene settings are available to the GM.')),btn(L('Закрыть','Close'),closePopover));
  }else{
    const item=activeStore.selected();
    ui=item&&activeStore.visible(item)?trackerView(item,item.metadata??{},targetFor(item),!activeStore.writable(item)):
      el('empty',title(L('Выберите один токен','Select one token')),small(L('Персонаж или ездовое существо с доступом к трекерам.','A character or mount with tracker access.')),mode==='editor'&&btn(L('Закрыть','Close'),closePopover));
  }
  if(hard||!root.firstChild)root.replaceChildren(ui);else patchChildren(root,[ui]);
  setStatus();
}
export function attachView(store){activeStore=store;render(true);return ()=>schedule();}
export function disposeView(){endDrag();if(raf)cancelAnimationFrame(raf);raf=0;activeStore=null;clearTimeout(noticeTimer);}
export function connectionScreen(message){
  root.replaceChildren(el('empty loading',title('Owl Trackers'),small(message),h('a',{class:'btn',href:new URL('./demo.html',import.meta.url).href},L('Открыть демо','Open demo'))));
}
