import * as M from './model.js';
const {KEYS}=M;
const root=document.querySelector('#root');
const mode=document.body.dataset.mode || 'context';
const params=new URLSearchParams(location.search);
const browserStorage={
  get(key){try{return localStorage.getItem(key);}catch{return null;}},
  set(key,val){try{localStorage.setItem(key,val);return true;}catch{return false;}}
};
let language=browserStorage.get('owl-trackers-language')||'ru';
const L=(ru,en)=>language==='en'?en:ru;
let tab=params.get('tab')==='magic'?'magic':'stats';
let editing=mode==='scene', activeStore, raf=0, renderedId='', activeConfirm='', backupOpen=false;
let noticeTimer;
let presetPending=null;
function h(tag,attrs={},...children){
  const n=document.createElement(tag);
  for(const [k,v] of Object.entries(attrs)){
    if(v===null||v===undefined||v===false)continue;
    if(k==='class')n.className=v;
    else if(k==='style')for(const [prop,val] of Object.entries(v))n.style.setProperty(prop,val);
    else if(k.startsWith('on')&&typeof v==='function')n.addEventListener(k.slice(2).toLowerCase(),v);
    else if(k==='value')n.value=v;
    else if(k==='checked')n.checked=v;
    else if(k==='disabled')n.disabled=true;
    else n.setAttribute(k,v===true?'':String(v));
  }
  for(const c of children.flat(Infinity))if(c!==null&&c!==undefined&&c!==false)n.append(c instanceof Node?c:document.createTextNode(String(c)));
  return n;
}
const el=(cls,...children)=>h('div',{class:cls},children);
const small=text=>h('small',{class:'muted'},text);
const line=(...children)=>el('line',children);
const title=(text,sub)=>el('heading',h('strong',{},text),sub&&small(sub));
function btn(text,handler,opts={}){
  return h('button',{class:'btn '+(opts.class||''),type:'button',title:opts.tip||text,'aria-label':opts.tip||text,
    disabled:opts.disabled,'data-focus':opts.key,onclick:handler},text);
}
function input(value,callback,label,{numeric=false,disabled=false,key=label}={}){
  const n=h('input',{class:numeric?'field numeric':'field',value:String(value??''),type:'text',
    inputmode:numeric?'decimal':null,placeholder:numeric?'0':label,'aria-label':label,disabled,
    autocomplete:'off',spellcheck:'false','data-focus':key});
  const old=String(value??'');
  n.addEventListener('focus',()=>{if(numeric)n.select();});
  n.addEventListener('change',()=>{if(n.value!==old)callback(n.value);});
  n.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();n.blur();}
    if(e.key==='Escape'){e.preventDefault();n.value=old;n.blur();}
  });
  return n;
}
function toggle(label,value,callback,disabled=false){
  return h('label',{class:'toggle'},h('input',{type:'checkbox',checked:value,disabled,onchange:e=>callback(e.target.checked)}),
    h('span',{class:'switch'},''),h('span',{},label));
}
function select(label,choices,callback,{disabled=false,value='',key=label}={}){
  const n=h('select',{class:'field',disabled,'aria-label':label,'data-focus':key,onchange:e=>{callback(e.target.value);n.blur();}});
  for(const [v,t] of choices)n.append(h('option',{value:v},t));
  n.value=value;return n;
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
  unavailable:L('Недостаточно очков или ячейка недоступна.','Not enough points or spell level unavailable.'),
  sceneChanged:L('Сцена сменилась. Действие отменено.','Scene changed. Action cancelled.'),
  saved:L('Сохранено','Saved'), copied:L('Шаблон сохранён в браузере','Template saved in browser'),
  storage:L('Браузер не разрешил локальное сохранение.','Browser storage not available.'),
  invalidJSON:L('Формат JSON не распознан. Ничего не изменено.','Invalid JSON format. Nothing changed.')
});
function setStatus(){
  const n=document.querySelector('#status');if(!n||!activeStore)return;
  const s=activeStore;const msgs=statusMessages();
  n.className='status'+(s.error?' error':'');
  n.textContent=s.error?(msgs[s.error]||L('Не удалось сохранить. Проверьте связь и разрешения.','Could not save. Check connection and permissions.')):
    s.pending?L('Сохранение','Saving')+(s.pending>1?' · '+s.pending:'')+'…':msgs[s.notice]||'';
  n.title=s.error&&!(s.error in msgs)?s.error:'';
}
function schedule(force=false){
  if(!activeStore)return;
  setStatus();
  if(raf)cancelAnimationFrame(raf);
  raf=requestAnimationFrame(()=>{
    raf=0;
    const target=activeStore.selected()?.id||mode;
    // Do not disrupt a numeric/name field being edited by unrelated network events.
    if(!force&&renderedId===target&&root.contains(document.activeElement)&&['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName))return;
    if(renderedId!==target){activeConfirm='';backupOpen=false;presetPending=null;}
    renderedId=target;render();
  });
}
root.addEventListener('focusout',()=>schedule());
function showTab(next){tab=next;activeConfirm='';schedule(true);}
function langButton(){return btn(language==='ru'?'EN':'RU',()=>{language=language==='ru'?'en':'ru';browserStorage.set('owl-trackers-language',language);schedule(true);},{class:'subtle lang',tip:L('English interface','Русский интерфейс'),key:'lang'});}
function emitNotice(code){activeStore.error='';activeStore.notice=code;activeStore.emit();clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{if(activeStore.notice===code){activeStore.notice='';setStatus();}},2400);}
const targetFor=item=>mode==='scene'?{kind:'scene'}:{kind:'item',id:item.id};
function editRaw(target,fn){return activeStore.write(target,meta=>({[KEYS.trackers]:fn(M.requireRaw(meta))}));}
function editOne(target,id,fn){return editRaw(target,raw=>M.editTracker(raw,id,fn));}
function addChoice(target,raw,magic,disabled){
  const choices=magic?[['',L('+ Ячейки','+ Spell slots')],['spell-slots',L('Ячейки заклинаний','Spell slots')]]:
  [['',L('+ Трекер','+ Tracker')],['value',L('Число','Number')],['value-max',L('Ресурс / максимум','Resource / max')],['counter',L('Счётчик','Counter')],['checkbox',L('Метка','Checkbox')]];
  return select(choices[0][1],choices,v=>{if(v)editRaw(target,r=>M.addTracker(r,v, v==='spell-slots'?L('Заклинания','Spells'):''));},{disabled:disabled||raw.length>=M.MAX_TRACKERS,key:magic?'add-magic':'add-stat'});
}
function insertTemplate(target,template){
  if(!Array.isArray(template)||!template.length)return;
  editRaw(target,raw=>M.mergeTemplate(raw,template));
}
function openEditor(item){
  const url=new URL('../editor/editor.html',import.meta.url);
  url.searchParams.set('tab',tab); // the editor follows the current single selection, like the old extension.
  activeStore.obr.popover.open({id:'com.owl-trackers/editor',url:url.href,height:610,width:460,anchorOrigin:{horizontal:'CENTER',vertical:'CENTER'},transformOrigin:{horizontal:'CENTER',vertical:'CENTER'}}).catch(e=>activeStore.report(e));
}
function openScene(){
  activeStore.obr.popover.open({id:'com.owl-trackers/scene-editor',url:new URL('../sceneEditor/sceneEditor.html',import.meta.url).href,height:610,width:460,anchorOrigin:{horizontal:'CENTER',vertical:'CENTER'},transformOrigin:{horizontal:'CENTER',vertical:'CENTER'}}).catch(e=>activeStore.report(e));
}
function closePopover(){
  activeStore.obr.popover.close(mode==='scene'?'com.owl-trackers/scene-editor':'com.owl-trackers/editor').catch(e=>activeStore.report(e));
}
function settingBar(t,target,raw,disabled){
  const name=tname(t),edit=fn=>editOne(target,t.id,fn),idx=raw.findIndex(x=>x?.id===t.id);
  const presetColor=select(L('Цвет','Color'),[['',L('Палитра','Palette')],...M.COLORS.map((_,i)=>[String(i),L('Цвет ','Color ')+(i+1)])],v=>{
    if(v!=='')edit(o=>{const n={...o,color:Number(v)};delete n.customColor;return n;});
  },{key:t.id+'palette',disabled,value:t.customColor?'':String(((Math.trunc(t.color)%18)+18)%18)});
  const picker=h('input',{class:'color-picker',type:'color',value:M.trackerColor(t),'aria-label':L('Свой цвет','Custom color')+' '+name,
    disabled,onchange:e=>{const c=e.target.value;edit(o=>({...o,customColor:c}));}});
  return el('config',
    h('label',{class:'field-label'},small(L('Название','Name')),input(t.name||'',v=>edit(o=>({...o,name:v})),L('Название ','Name ')+name,{disabled,key:t.id+'name'})),
    line(presetColor,picker,
      btn('↑',()=>editRaw(target,r=>M.moveTracker(r,t.id,-1)),{disabled:disabled||idx===0,tip:L('Выше','Move up'),key:t.id+'up'}),
      btn('↓',()=>editRaw(target,r=>M.moveTracker(r,t.id,1)),{disabled:disabled||idx===raw.length-1,tip:L('Ниже','Move down'),key:t.id+'down'})),
    !M.isSpell(t)&&toggle(L('На карте','Show on map'),t.showOnMap!==false,v=>edit(o=>({...o,showOnMap:v})),disabled),
    ['value','counter','value-max'].includes(t.variant)&&toggle(L('Математика +/−','Inline math +/−'),t.inlineMath!==false,v=>edit(o=>({...o,inlineMath:v})),disabled),
    confirmBtn('del'+t.id,L('Удалить','Delete'),L('Удалить этот трекер?','Delete this tracker?'),()=>editRaw(target,r=>M.deleteTracker(r,t.id)),disabled)
  );
}
function statCard(t,target,raw,disabled){
  const name=tname(t),edit=fn=>editOne(target,t.id,fn), adjust=delta=>edit(o=>M.adjustValue(o,delta));
  const color=M.trackerColor(t);
  const valueInput=field=>input(t[field],v=>edit(o=>M.changeValue(o,field,v)),name+' '+(field==='max'?L('максимум','max'):L('значение','value')),{numeric:true,disabled,key:t.id+field});
  let controls;
  if(t.variant==='checkbox'){
    controls=btn(t.checked?'✓ '+L('Да','Yes'):'○ '+L('Нет','No'),()=>edit(o=>({...o,checked:!o.checked})),{class:'check-control '+(t.checked?'checked':''),tip:name,key:t.id+'check',disabled});
  }else{
    controls=el('number-controls',
      btn('−',e=>adjust(e.shiftKey?-5:-1),{class:'step',tip:name+' −1 / Shift −5',key:t.id+'minus',disabled}),
      valueInput('value'),
      btn('+',e=>adjust(e.shiftKey?5:1),{class:'step',tip:name+' +1 / Shift +5',key:t.id+'plus',disabled}));
    if(t.variant==='value-max'){
      const percent=t.max>0?Math.max(0,Math.min(100,t.value/t.max*100)):0;
      controls=el('bar-control',controls,
        el('progress-track',h('div',{class:'progress-fill',style:{width:percent+'%'}})),
        line(small(L('Макс.','Max')),valueInput('max'),btn('↟',()=>edit(o=>({...o,value:o.max})),{tip:L('До максимума','Fill to maximum'),disabled,key:t.id+'fill'})));
    }
  }
  return h('article',{class:'card stat '+(t.variant==='value-max'?'bar-card':''),style:{'--accent':color}},
    el('card-title',h('span',{class:'dot'}),h('strong',{title:name},name),
      t.showOnMap===false&&h('span',{class:'tiny',title:L('Скрыт на карте','Hidden on map')},'◌')),
    controls,editing&&settingBar(t,target,raw,disabled));
}
function slotRow(t,s,level,target,disabled){
  const name=level==='pact'?L('Договор','Pact')+' · '+s.level: L('Круг ','Level ')+level;
  const edit=fn=>editOne(target,t.id,fn),delta=n=>edit(o=>M.slotDelta(o,level,n));
  const rem=M.remaining(s),used=s.max-rem;
  const row=el('slot-row',h('span',{class:'slot-label'},name),el('pips',Array.from({length:Math.min(s.max,20)},(_,i)=>
    btn('',()=>delta(i<used?-1:1),{class:'pip '+(i<used?'used':'available'),tip:name+' · '+(i<used?L('Восстановить ячейку','Restore slot'):L('Потратить ячейку','Spend slot')),key:t.id+'pip'+level+i,disabled}))),
    h('strong',{class:'fraction'},rem+'/'+s.max),
    btn('−',()=>delta(1),{class:'mini',tip:name+' · '+L('Потратить','Spend'),disabled:disabled||rem===0,key:t.id+level+'spend'}),
    btn('+',()=>delta(-1),{class:'mini',tip:name+' · '+L('Восстановить','Restore'),disabled:disabled||used===0,key:t.id+level+'restore'}));
  if(editing){
    const remove=()=>edit(o=>level==='pact'?(()=>{const n={...o};delete n.pact;return n;})():({...o,slots:o.slots.filter(x=>x.level!==level)}));
    return el('slot-block',row,line(small(L('Макс.','Max')),
      input(s.max,v=>edit(o=>M.slotMax(o,level,M.parseNumber(v,s.max,false))),name+' '+L('макс.','max'),{numeric:true,disabled,key:t.id+level+'max'}),
      level==='pact'&&select(L('Круг договора','Pact level'),Array.from({length:5},(_,i)=>[String(i+1),L('Круг ','Level ')+(i+1)]),v=>edit(o=>({...o,pact:{...o.pact,level:Number(v)}})),{disabled,value:String(s.level),key:t.id+'pactlevel'}),
      confirmBtn(t.id+'remove'+level,'×',L('Удалить круг?','Remove level?'),remove,disabled)));
  }
  return row;
}
function spellCard(t,target,raw,disabled){
  const edit=fn=>editOne(target,t.id,fn),color=M.trackerColor(t);
  const preset=select(L('Пресет заклинателя','Caster preset'),[['',L('Полный заклинатель: уровень…','Full caster: level…')],...Array.from({length:20},(_,i)=>[String(i+1),L('Уровень ','Level ')+(i+1)])],v=>{
    if(v){presetPending={id:t.id,level:Number(v)};schedule(true);}
  },{disabled,key:t.id+'preset'});
  return h('article',{class:'card spell-card',style:{'--accent':color}},
    el('card-title',h('span',{class:'dot'}),h('strong',{},tname(t)),h('span',{class:'badge'},M.totalSlots(t)+' '+L('доступно','left'))),
    !t.slots.length&&!t.pact&&small(L('Добавьте круги в настройках.','Add levels in settings.')),
    [...t.slots].sort((a,b)=>a.level-b.level).map(s=>slotRow(t,s,s.level,target,disabled)),
    t.pact&&slotRow(t,t.pact,'pact',target,disabled),
    editing&&el('config',line(btn(L('+ Круг','+ Level'),()=>edit(M.addSlotLevel),{disabled:disabled||t.slots.length===9,key:t.id+'addlevel'}),
      !t.pact&&btn(L('+ Договор','+ Pact'),()=>edit(o=>({...o,pact:{level:1,max:1,used:0}})),{disabled,key:t.id+'addpact'})),
      preset,presetPending?.id===t.id&&el('confirm-line',small(L('Изменить максимумы по выбранному уровню? Потраченные ячейки сохранятся в пределах нового максимума.','Change slot maxima? Spent slots remain within new maxima.')),btn(L('Применить','Apply'),()=>{const level=presetPending.level;presetPending=null;edit(o=>M.applySlotPreset(o,level));schedule(true);},{disabled,key:t.id+'applypreset'}),btn(L('Отмена','Cancel'),()=>{presetPending=null;schedule(true);},{key:t.id+'cancelpreset'})),settingBar(t,target,raw,disabled)));
}
function pointsCard(p,target,disabled){
  if(p===undefined)return el('empty',small(L('Вариант с очками вместо обычных ячеек.','Optional points instead of ordinary slots.')),
    btn(L('+ Очки заклинаний','+ Spell points'),()=>activeStore.write(target,meta=>{
      if(meta[KEYS.points]!==undefined)throw new Error('conflict');return {[KEYS.points]:M.makePoints()};
    }),{class:'primary',disabled,key:'enablepoints'}));
  if(!M.validPoints(p))return el('warning',L('Неизвестный формат очков. Данные не изменены.','Unknown spell-points format. Data untouched.'));
  const edit=fn=>activeStore.write(target,meta=>({[KEYS.points]:M.editPoints(meta,fn)}));
  const changeMax=v=>edit(o=>M.setPointsMax(o,M.parseNumber(v,o.max,false)));
  const changeCurrent=v=>edit(o=>({...o,current:M.int(M.parseNumber(v,o.current,true),0,o.max)}));
  const preset=select(L('Пресет очков','Points preset'),[['',L('Полный заклинатель: уровень…','Full caster: level…')],...Array.from({length:20},(_,i)=>[String(i+1),L('Уровень ','Level ')+(i+1)])],v=>{
    if(v)edit(o=>M.applyPointsPreset(o,Number(v)));
  },{disabled,key:'pointspreset'});
  return h('article',{class:'card points-card'},
    el('card-title',h('span',{class:'dot'}),h('strong',{},L('Очки заклинаний','Spell points')),h('span',{class:'badge'},p.current+'/'+p.max)),
    el('points-main',btn('−',e=>edit(o=>M.adjustPoints(o,e.shiftKey?-5:-1)),{class:'step',tip:L('−1 очко / Shift −5','−1 point / Shift −5'),disabled:disabled||p.current===0,key:'pointsminus'}),
      input(p.current,changeCurrent,L('Текущие очки','Current points'),{numeric:true,disabled,key:'pointscurrent'}),
      btn('+',e=>edit(o=>M.adjustPoints(o,e.shiftKey?5:1)),{class:'step',tip:L('+1 очко / Shift +5','+1 point / Shift +5'),disabled:disabled||p.current===p.max,key:'pointsplus'}),small('/ '+p.max)),
    el('progress-track',h('div',{class:'progress-fill',style:{width:(p.max?p.current/p.max*100:0)+'%'}})),
    el('cast-grid',Array.from({length:p.maxLevel},(_,i)=>i+1).map(l=>h('button',{class:'cast',disabled:disabled||!M.canCast(p,l),
      type:'button',title:L('Потратить ','Spend ')+M.SPELL_COST[l]+L(' очков',' points'), 'aria-label':L('Круг ','Level ')+l+' · '+M.SPELL_COST[l],
      'data-focus':'cast'+l,onclick:()=>edit(o=>M.castPoints(o,l))},
      h('strong',{},l),small(p.limitHigh&&p.highUsed.includes(l)?L('исп.','used'):'−'+M.SPELL_COST[l])))),
    p.limitHigh&&p.maxLevel>=6&&small(L('Круги 6–9: по одному до длительного отдыха.','Levels 6–9: once each per long rest.')),
    editing&&el('config',line(h('label',{class:'field-label'},small(L('Максимум очков','Point maximum')),input(p.max,changeMax,L('Максимум очков','Point maximum'),{numeric:true,disabled,key:'pointsmax'})),
      h('label',{class:'field-label'},small(L('Высший круг','Highest level')),select(L('Высший круг','Highest level'),Array.from({length:9},(_,i)=>[String(i+1),String(i+1)]),v=>edit(o=>({...o,maxLevel:Number(v)})),{disabled,value:String(p.maxLevel),key:'maxlevel'}))),
      preset,toggle(L('Ограничить круги 6–9','Limit levels 6–9'),p.limitHigh,v=>edit(o=>({...o,limitHigh:v})),disabled),
      p.highUsed.length>0&&btn(L('Снять ограничения кругов','Clear used high levels'),()=>edit(o=>({...o,highUsed:[]})),{disabled,key:'clearhigh'}),
      confirmBtn('delpoints',L('Удалить очки','Remove points'),L('Удалить запас очков?','Remove point pool?'),()=>activeStore.write(target,meta=>{
        if(!M.validPoints(meta[KEYS.points]))throw new Error('incompatible');return {[KEYS.points]:undefined};
      }),disabled)));
}
function rest(target,long){
  return activeStore.write(target,meta=>{
    const raw=M.requireRaw(meta);
    const patch={[KEYS.trackers]:raw.map(t=>M.isTracker(t)&&M.isSpell(t)&&raw.filter(o=>o?.id===t.id).length===1?M.restSlots(t,long):t)};
    if(long&&M.validPoints(meta[KEYS.points]))patch[KEYS.points]=M.restPoints(meta[KEYS.points]);
    // Do not create an empty legacy tracker key on characters with points only.
    if(meta[KEYS.trackers]===undefined)delete patch[KEYS.trackers];
    return patch;
  });
}
function backupPanel(target,meta,disabled){
  let raw=M.rawTrackers(meta);
  const text=JSON.stringify({format:'owl-trackers-backup',version:1,trackers:raw,...(meta[KEYS.points]!==undefined?{points:meta[KEYS.points]}:{})},null,2);
  const box=h('textarea',{class:'field backup-text','aria-label':L('JSON резервной копии','Backup JSON'),readonly:true},text);
  const imp=h('textarea',{class:'field backup-text','aria-label':L('Вставьте JSON','Paste JSON'),placeholder:L('Вставьте JSON резервной копии','Paste backup JSON')});
  return el('config backup',small(L('Экспорт не изменяет персонажа. Импорт добавляет только отсутствующие трекеры и запас очков.','Export does not change the token. Import adds missing trackers and a point pool only if absent.')),
    box,btn(L('Выделить JSON','Select JSON'),()=>{box.focus();box.select();},{key:'selectjson'}),
    imp,btn(L('Добавить из JSON','Merge from JSON'),()=>{
      let doc;try{doc=JSON.parse(imp.value);if(doc.format!=='owl-trackers-backup'||doc.version!==1||!Array.isArray(doc.trackers)||!doc.trackers.every(M.isTracker)||(doc.points!==undefined&&!M.validPoints(doc.points)))throw Error();}
      catch{activeStore.report(new Error('invalidJSON'));return;}
      activeStore.write(target,meta=>{
        const patch={[KEYS.trackers]:M.mergeTemplate(M.requireRaw(meta),doc.trackers)};
        if(target.kind==='item'&&meta[KEYS.points]===undefined&&doc.points!==undefined)patch[KEYS.points]=doc.points;
        return patch;
      });
    },{disabled,key:'importjson'}));
}
function trackerView(item,meta,target,disabled){
  const raw=M.rawTrackers(meta),trackers=M.displayedTrackers(meta),stats=trackers.filter(t=>!M.isSpell(t)),spells=trackers.filter(M.isSpell);
  const state=activeStore.state,scene=M.displayedTrackers(state.scene);
  const malformed=M.malformedTrackers(meta);
  const character=target.kind==='item';
  const pool=meta[KEYS.points],magicCount=spells.length+(M.validPoints(pool)?1:0);
  disabled=disabled||malformed;
  const header=h('header',{class:'toolbar'},
    el('header-name',h('span',{class:'eyebrow'},mode==='scene'?L('ШАБЛОН СЦЕНЫ','SCENE TEMPLATE'):'OWL TRACKERS'),
      h('strong',{title:item?.name||''},item?.name||L('Трекеры сцены','Scene trackers'))),
    langButton(),
    character&&state.role==='GM'&&btn(meta[KEYS.hidden]===true?'◌':'◉',()=>activeStore.write(target,m=>({[KEYS.hidden]:m[KEYS.hidden]!==true})),{class:'subtle',tip:meta[KEYS.hidden]===true?L('Показать игрокам','Show to players'):L('Скрыть от игроков','Hide from players'),disabled,key:'visibility'}),
    btn(editing?'✓':'⚙',()=>{editing=!editing;activeConfirm='';schedule(true);},{class:editing?'primary':'subtle',tip:editing?L('Готово','Done'):L('Настройки','Configure'),disabled,key:'edit'}),
    mode==='context'?btn('⤢',()=>openEditor(item),{tip:L('Развернуть','Expand'),class:'subtle',key:'expand'}):btn('×',closePopover,{tip:L('Закрыть','Close'),class:'subtle',key:'close'}));
  const tabs=el('tabs',
    btn(L('Характеристики','Stats')+' · '+stats.length,()=>showTab('stats'),{class:'tab '+(tab==='stats'?'selected':''),key:'stats'}),
    btn(L('Магия','Magic')+(magicCount?' · '+magicCount:''),()=>showTab('magic'),{class:'tab '+(tab==='magic'?'selected':''),key:'magic'}));
  const toolbar=line(addChoice(target,raw,tab==='magic',disabled),
    activeStore.getUndo(target)&&btn('↶ '+L('Отмена','Undo'),()=>{if(!activeStore.pending)activeStore.undo(target);},{class:'subtle',disabled:disabled||activeStore.pending>0,key:'undo',tip:L('Отменить последнее сохранённое действие','Undo last saved change')}),
    h('span',{class:'count'},raw.length+'/'+M.MAX_TRACKERS));
  let content;
  if(tab==='stats'){
    content=el('body-content',toolbar,
      stats.length?el('stat-grid',stats.map(t=>statCard(t,target,raw,disabled))):
        el('empty',title(L('Нет характеристик','No stats yet')),small(L('Добавьте число, ресурс, счётчик или метку.','Add a number, resource, counter or checkbox.'))),
      character&&scene.length>0&&btn(L('Добавить из шаблона сцены','Add scene template'),()=>insertTemplate(target,scene),{disabled:disabled||raw.length>=M.MAX_TRACKERS,key:'scene-template'}),
      character&&state.role==='GM'&&btn(L('Настроить шаблон','Edit scene template'),openScene,{class:'subtle',key:'edittemplate'}));
  } else {
    const hasSlots=spells.length>0,hasPoints=M.validPoints(pool);
    const actions=el('rest-actions',
      btn(L('Короткий отдых','Short rest'),()=>rest(target,false),{disabled:disabled||!spells.some(t=>t.pact?.used>0),key:'short'}),
      btn(L('Длительный отдых','Long rest'),()=>rest(target,true),{class:'primary',disabled:disabled||(!hasSlots&&!hasPoints),key:'long'}));
    content=el('body-content',toolbar,
      character&&(hasSlots||hasPoints)&&actions,
      character&&pointsCard(pool,target,disabled),
      spells.map(t=>spellCard(t,target,raw,disabled)),
      !hasSlots&&(!character||pool!==undefined)&&small(L('Ячейки можно добавить независимо от очков.','Slots can be added independently of points.')),
      character&&hasSlots&&hasPoints&&small(L('Если используете очки вместо ячеек, не расходуйте один и тот же ресурс дважды.','If using points instead of slots, do not spend the same resource twice.')));
  }
  if(malformed||raw.length!==trackers.length)content.prepend(el('warning',L('Часть данных имеет неизвестный формат. Она сохранена без изменений.','Some data has an unknown format. It is preserved.')));
  if(character&&editing&&mode!=='context'){
    content.append(h('label',{class:'field-label'},small(L('Имя токена','Token name')),input(item.name||'',v=>activeStore.renameItem(target,v),L('Имя токена','Token name'),{disabled,key:'tokenname'})));
  }
  if(mode==='scene'){
    const k=activeStore.obr.room.id+'-local-trackers';
    let local;try{local=JSON.parse(browserStorage.get(k)||'null');}catch{local=null;}
    content.append(el('section-actions',
      btn(L('Сохранить шаблон в браузер','Save template in browser'),()=>{if(browserStorage.set(k,JSON.stringify(raw)))emitNotice('copied');else activeStore.report(new Error('storage'));},{disabled,key:'save-template'}),
      btn(L('Добавить шаблон браузера','Add browser template'),()=>insertTemplate(target,local),{disabled:disabled||!Array.isArray(local)||!local.length,key:'load-template'})));
  }
  if(mode!=='context'){
    content.append(btn(backupOpen?L('Закрыть резервную копию','Close backup'):L('Резервная копия / импорт','Backup / import'),()=>{backupOpen=!backupOpen;schedule(true);},{class:'subtle',key:'backup'}));
    if(backupOpen)content.append(backupPanel(target,meta,disabled));
  }
  return el('shell',header,tabs,h('div',{id:'status',class:'status',role:'status','aria-live':'polite'}),content);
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
function render(){
  const s=activeStore.state;document.documentElement.dataset.theme=s.theme==='LIGHT'?'light':'dark';
  document.documentElement.lang=language;
  document.body.dataset.mode=mode;
  const focus=document.activeElement?.dataset.focus;
  const scrollY=document.scrollingElement?.scrollTop||0;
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
  root.replaceChildren(ui);
  if(focus){
    const n=[...root.querySelectorAll('[data-focus]')].find(x=>x.dataset.focus===focus&&!x.disabled);
    if(n&&n.tagName==='BUTTON')n.focus({preventScroll:true});
  }
  if(scrollY)document.scrollingElement.scrollTop=scrollY;
  setStatus();
}
export function attachView(store){activeStore=store;render();return ()=>schedule();}
export function connectionScreen(message){
  root.replaceChildren(el('empty loading',title('Owl Trackers'),small(message),h('a',{class:'btn',href:new URL('./demo.html',import.meta.url).href},L('Открыть демо','Open demo'))));
}
