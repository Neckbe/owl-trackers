import {KEYS,clone,equal,canEdit,canRead,isToken} from './model.js';
/** The host remains authoritative. Local pending operations are replayed over its latest snapshot
 * immediately, so input does not wait on an SDK round-trip. Consecutive operations on the same
 * target are committed in order in one updateItems transaction, with one verification read. */
const keyOf=t=>t.kind==='item'?'item:'+t.id:t.kind;
const patchMeta=(base,patch)=>{
  const next={...(base??{})};
  for(const [k,v] of Object.entries(patch)){if(v===undefined)delete next[k];else next[k]=v;}
  return next;
};
const samePatch=(meta,patch)=>Object.entries(patch).every(([k,v])=>equal(meta?.[k],v));
const displayItem=i=>[i.id,i.name,i.type,i.layer,i.visible,i.createdUserId,i.metadata?.[KEYS.trackers],i.metadata?.[KEYS.hidden],i.metadata?.[KEYS.hitDice],i.metadata?.[KEYS.mapOffset],i.metadata?.[KEYS.badgeScale],i.metadata?.[KEYS.barScale]];
const viewOf=items=>items.map(displayItem);
export class TrackerStore {
  constructor(obr,mode,onChange) {
    this.obr=obr;this.mode=mode;this.onChange=onChange;
    this.state={role:null,permissions:[],userId:null,selection:[],items:[],scene:{},room:{},ready:false,theme:'DARK',loading:true};
    this.base={items:new Map(),scene:{},room:{}};
    this.epoch=0;this.refreshId=0;this.itemRevision=0;this.sceneRevision=0;
    this.jobs=[];this.flight=null;this.flushScheduled=false;
    this.history=new Map();this.error='';this.notice='';this.unsub=[];
  }
  get pending(){return this.jobs.length;}
  emit(){this.onChange(this);}
  set(patch){Object.assign(this.state,patch);this.project();}
  report(error){console.warn('Owl Trackers:',error);this.error=error instanceof Error?error.message:'save';this.notice='';this.emit();}
  relevantIds(){return new Set([...this.state.selection,...this.jobs.filter(j=>j.target.kind==='item'&&j.epoch===this.epoch).map(j=>j.target.id)]);}
  receiveItems(items,full=false){
    const keep=this.relevantIds();const before=viewOf([...this.base.items.values()]);
    if(full){
      this.base.items=new Map(items.filter(i=>isToken(i)&&(this.mode==='action'||keep.has(i.id))).map(i=>[i.id,i]));
    }else{
      for(const i of items)if(isToken(i)&&(this.mode==='action'||keep.has(i.id)))this.base.items.set(i.id,i);
      if(this.mode!=='action')for(const id of this.base.items.keys())if(!keep.has(id))this.base.items.delete(id);
    }
    if(!equal(before,viewOf([...this.base.items.values()])))this.project();
  }
  async start(){
    const o=this.obr;
    try{
      this.state.userId=o.player.id;
      const [role,selection,theme,permissions,room,ready]=await Promise.all([
        o.player.getRole(),o.player.getSelection(),o.theme.getTheme(),
        o.room.getPermissions(),o.room.getMetadata(),o.scene.isReady()
      ]);
      this.base.room=room;
      Object.assign(this.state,{role,selection:selection??[],theme:theme.mode,permissions,ready,loading:false});
      this.unsub.push(
        o.player.onChange(p=>{const changed=!equal(this.state.selection,p.selection??[])||p.role!==this.state.role;
          if(changed){this.state.selection=p.selection??[];this.state.role=p.role;this.project();this.refresh().catch(e=>this.report(e));}}),
        o.theme.onChange(t=>this.set({theme:t.mode})),
        o.room.onMetadataChange(room=>{this.base.room=room;this.project();}),
        o.room.onPermissionsChange(permissions=>this.set({permissions})),
        o.scene.onReadyChange(ready=>{
          this.epoch++;this.refreshId++;this.itemRevision++;this.sceneRevision++;this.history.clear();
          this.base.items.clear();this.base.scene={};this.state.ready=ready;
          this.project();this.kick();if(ready)this.refresh().catch(e=>this.report(e));
        }),
        o.scene.onMetadataChange(scene=>{if(this.state.ready){this.sceneRevision++;this.base.scene=scene;this.project();}}),
        o.scene.items.onChange(items=>{if(this.state.ready){this.itemRevision++;this.receiveItems(items,true);}})
      );
      await this.refresh();this.project();
    }catch(error){this.state.loading=false;this.report(error);}
  }
  async refresh(){
    const s=this.state;if(!s.ready){this.project();return;}
    const id=++this.refreshId,epoch=this.epoch,selection=[...s.selection],ir=this.itemRevision,sr=this.sceneRevision;
    const [scene,items]=await Promise.all([
      this.obr.scene.getMetadata(),
      this.mode==='action'?this.obr.scene.items.getItems(isToken):selection.length?this.obr.scene.items.getItems(selection):Promise.resolve([])
    ]);
    if(id!==this.refreshId||epoch!==this.epoch||!s.ready)return;
    if(sr===this.sceneRevision)this.base.scene=scene;
    if(ir===this.itemRevision){
      if(this.mode==='action')this.base.items=new Map(items.filter(isToken).map(i=>[i.id,i]));
      else {
        for(const selected of selection)this.base.items.delete(selected);
        for(const i of items)if(isToken(i))this.base.items.set(i.id,i);
      }
    }
    this.project();
  }
  current(kind,id){return kind==='item'?this.state.items.find(i=>i.id===id)??this.base.items.get(id):kind==='scene'?this.state.scene:this.state.room;}
  selected(){const s=this.state;return s.ready&&s.selection.length===1?s.items.find(i=>i.id===s.selection[0]):undefined;}
  visible(item){return canRead(item,this.state.role);}
  writable(item){const s=this.state;return canEdit(item,s.role,s.permissions,s.userId);}
  historyKey(target){return keyOf(target);}
  getUndo(target){return this.history.get(keyOf(target));}
  isCurrent(job){return job.target.kind==='room'||(job.epoch===this.epoch&&this.state.ready);}
  /** A server event can arrive before the update Promise resolves. Do not apply a delta twice. */
  flightAlreadyApplied(){
    const f=this.flight;if(!f?.expected)return false;
    const t=f.target,base=t.kind==='item'?this.base.items.get(t.id):this.base[t.kind];
    if(!base)return false;
    const meta=t.kind==='item'?base.metadata:base;
    return samePatch(meta,f.expected.patch)&&(f.expected.name===undefined||base.name===f.expected.name);
  }
  project(){
    const items=new Map(this.base.items),sceneRoom={scene:this.base.scene,room:this.base.room};
    const skipFlight=this.flightAlreadyApplied();
    for(const job of this.jobs){
      if(!this.isCurrent(job)||(skipFlight&&this.flight.jobs.includes(job)))continue;
      const t=job.target;
      try{
        if(t.kind==='item'){
          const i=items.get(t.id);if(!i||!this.writable(i))continue;
          const metadata=job.mutator?patchMeta(i.metadata,job.mutator(clone(i.metadata??{}))):i.metadata;
          items.set(t.id,{...i,metadata,...(job.name!==undefined?{name:job.name}:{})});
        }else if(this.state.role==='GM'&&job.mutator){
          sceneRoom[t.kind]=patchMeta(sceneRoom[t.kind],job.mutator(clone(sceneRoom[t.kind])));
        }
      }catch{/* An operation may become invalid after a remote edit; real commit reports it. */}
    }
    const selected=this.state.selection;
    this.state.items=[...items.values()].filter(i=>this.mode==='action'||selected.includes(i.id));
    this.state.scene=sceneRoom.scene;this.state.room=sceneRoom.room;
    this.emit();
  }
  /** Mutators are pure and target IDs are captured at event time (never re-read from selection). */
  enqueue(target,mutator,{undoable=true,name}={}){
    try{
      if(target.kind!=='room'&&!this.state.ready)throw new Error('sceneChanged');
      const current=this.current(target.kind,target.id);
      if(target.kind==='item'?!this.writable(current):this.state.role!=='GM')throw new Error('permission');
      if(mutator)mutator(clone((target.kind==='item'?current?.metadata:current)??{}));
    }catch(e){this.report(e);return Promise.resolve(false);}
    this.error='';this.notice='';
    const job={target:{...target},mutator,undoable,name,epoch:this.epoch};
    const done=new Promise(resolve=>job.resolve=resolve);
    this.jobs.push(job);this.project();this.kick();return done;
  }
  write(target,mutator,opts){return this.enqueue(target,mutator,opts);}
  renameItem(target,name){
    name=String(name).trim();return name?this.enqueue(target,null,{undoable:false,name}):Promise.resolve(false);
  }
  kick(){
    if(this.flushScheduled||this.flight||!this.jobs.length)return;
    this.flushScheduled=true;
    queueMicrotask(()=>{this.flushScheduled=false;if(!this.flight&&this.jobs.length)void this.flush();});
  }
  /** Same-target operations accumulated during a host request are combined, not overwritten.
   * For safety, permissions/epoch are rechecked at the real write boundary and the latest draft
   * is used by Owlbear's own SDK. There is no timer/debounce that drops clicks. */
  async flush(){
    const first=this.jobs[0];if(!first)return;
    const target=first.target,key=keyOf(target),epoch=first.epoch;
    const jobs=[];
    for(const j of this.jobs){if(keyOf(j.target)!==key||j.epoch!==epoch)break;jobs.push(j);}
    const flight=this.flight={target,jobs,expected:null};
    const results=new Map();let records=[],error=null;const o=this.obr;
    const check=()=>{if(!this.isCurrent(first))throw new Error('sceneChanged');};
    const combine=(initialMeta,initialName)=>{
      let meta=clone(initialMeta??{}),name=initialName;const touched=new Set();records=[];results.clear();
      for(const job of jobs){
        try{
          if(job.mutator){
            const after=job.mutator(clone(meta)),before={},changed={};
            for(const [k,v] of Object.entries(after))if(!equal(meta[k],v)){before[k]=clone(meta[k]);changed[k]=clone(v);touched.add(k);}
            meta=patchMeta(meta,changed);
            if(Object.keys(changed).length)records.push({job,record:{target,before,after:changed}});
          }
          if(job.name!==undefined)name=job.name;
          results.set(job,true);
        }catch(e){results.set(job,false);error=e;}
      }
      const patch=Object.fromEntries([...touched].map(k=>[k,meta[k]]));
      flight.expected={patch,name:name!==initialName?name:undefined};
      return flight.expected;
    };
    try{
      check();
      if(target.kind==='item'){
        await o.scene.items.updateItems([target.id],draft=>{
          check();
          const item=draft.find(i=>i.id===target.id);
          if(!this.writable(item))throw new Error('permission');
          const {patch,name}=combine(item.metadata,item.name);
          for(const [k,v] of Object.entries(patch)){if(v===undefined)delete item.metadata[k];else item.metadata[k]=v;}
          if(name!==undefined)item.name=name;
        });
        if(!flight.expected)throw new Error('changed');
        // One verification per batch, not per click; the UI has already reacted.
        const current=(await o.scene.items.getItems([target.id])).find(i=>i.id===target.id);
        check();
        if(current)this.base.items.set(target.id,current);
        if(!current||!samePatch(current.metadata,flight.expected.patch)||(flight.expected.name!==undefined&&current.name!==flight.expected.name))throw new Error('conflict');
      }else{
        if(this.state.role!=='GM')throw new Error('permission');
        const api=target.kind==='room'?o.room:o.scene,meta=await api.getMetadata();
        check();if(this.state.role!=='GM')throw new Error('permission');
        const {patch}=combine(meta);
        if(Object.keys(patch).length)await api.setMetadata(patch);
        const current=await api.getMetadata();check();this.base[target.kind]=current;
        if(!samePatch(current,patch))throw new Error('conflict');
      }
      for(const {job,record} of records)if(job.undoable)this.history.set(key,record);
      if(!error)this.notice='saved';
    }catch(e){
      error=e;for(const j of jobs)results.set(j,false);
      // An uncertain host write is never retried automatically. Reconcile from host when possible.
      try{
        if(this.isCurrent(first)){
          if(target.kind==='item'){
            const current=(await o.scene.items.getItems([target.id])).find(i=>i.id===target.id);
            if(current)this.base.items.set(target.id,current);else this.base.items.delete(target.id);
          }else this.base[target.kind]=await (target.kind==='room'?o.room:o.scene).getMetadata();
        }
      }catch{/* preserve the latest known authoritative snapshot */}
    }finally{
      this.jobs.splice(0,jobs.length);this.flight=null;
      if(error){console.warn('Owl Trackers:',error);this.error=error.message||'save';this.notice='';}
      for(const j of jobs)j.resolve(results.get(j)===true);
      const keep=this.relevantIds();if(this.mode!=='action')for(const id of this.base.items.keys())if(!keep.has(id))this.base.items.delete(id);
      this.project();this.kick();
    }
  }
  undo(target){
    const key=keyOf(target),record=this.history.get(key);
    if(!record||this.jobs.some(j=>keyOf(j.target)===key))return Promise.resolve(false);
    return this.write(target,metadata=>{
      if(!samePatch(metadata,record.after))throw new Error('conflict');
      const restore={...record.before};if(target.kind==='scene'&&restore[KEYS.trackers]===undefined)restore[KEYS.trackers]=[];
      return restore;
    },{undoable:false}).then(ok=>{if(ok)this.history.delete(key);this.project();return ok;});
  }
}
