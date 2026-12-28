import {KEYS,clone,equal,canEdit,canRead,isToken} from './model.js';
/** Thin boundary around the existing Owlbear SDK. No debounce: ordered mutations read the latest
 * metadata inside updateItems, preserving unrelated values and queued edits to different tokens. */
export class TrackerStore {
  constructor(obr,mode,onChange) {
    this.obr=obr; this.mode=mode; this.onChange=onChange;
    this.state={role:null,permissions:[],userId:null,selection:[],items:[],scene:{},room:{},ready:false,theme:'DARK',loading:true};
    this.epoch=0; this.refreshId=0; this.queue=Promise.resolve(); this.pending=0;
    this.history=new Map(); this.error=''; this.notice=''; this.unsub=[];
  }
  emit(){this.onChange(this);}
  set(patch){Object.assign(this.state,patch);this.emit();}
  report(error){console.warn('Owl Trackers:',error);this.error=error instanceof Error?error.message:'save';this.notice='';this.emit();}
  async start(){
    const o=this.obr;
    try{
      this.state.userId=o.player.id;
      const [role,selection,theme,permissions,room,ready]=await Promise.all([
        o.player.getRole(),o.player.getSelection(),o.theme.getTheme(),
        o.room.getPermissions(),o.room.getMetadata(),o.scene.isReady()
      ]);
      Object.assign(this.state,{role,selection:selection??[],theme:theme.mode,permissions,room,ready,loading:false});
      this.unsub.push(
        o.player.onChange(p=>{const changed=!equal(this.state.selection,p.selection??[])||p.role!==this.state.role;
          if(changed){this.state.selection=p.selection??[];this.state.role=p.role;this.emit();this.refresh().catch(e=>this.report(e));}}),
        o.theme.onChange(t=>this.set({theme:t.mode})),
        o.room.onMetadataChange(room=>this.set({room})),
        o.room.onPermissionsChange(permissions=>this.set({permissions})),
        o.scene.onReadyChange(ready=>{
          this.epoch++;this.refreshId++;this.history.clear();
          this.set({ready,items:[],scene:{}});if(ready)this.refresh().catch(e=>this.report(e));
        }),
        o.scene.onMetadataChange(scene=>{if(this.state.ready)this.set({scene});}),
        o.scene.items.onChange(items=>{
          if(this.state.ready){
            const filtered=this.mode==='action'?items.filter(isToken):items.filter(item=>this.state.selection.includes(item.id));
            // Map movement, on-map local drawing and other irrelevant fields do not rebuild the UI.
            const view=arr=>arr.map(i=>[i.id,i.name,i.type,i.layer,i.visible,i.createdUserId,i.metadata?.[KEYS.trackers],i.metadata?.[KEYS.hidden],i.metadata?.[KEYS.points]]);
            if(!equal(view(filtered),view(this.state.items)))this.set({items:filtered});
          }
        })
      );
      await this.refresh();this.emit();
    }catch(error){this.state.loading=false;this.report(error);}
  }
  async refresh(){
    const s=this.state;if(!s.ready)return;
    const id=++this.refreshId, epoch=this.epoch, selection=[...s.selection];
    const [scene,items]=await Promise.all([
      this.obr.scene.getMetadata(),
      this.mode==='action'?this.obr.scene.items.getItems(isToken):selection.length?this.obr.scene.items.getItems(selection):Promise.resolve([])
    ]);
    if(id===this.refreshId&&epoch===this.epoch&&s.ready)this.set({scene,items});
  }
  selected(){const s=this.state;return s.ready&&s.selection.length===1?s.items.find(i=>i.id===s.selection[0]):undefined;}
  visible(item){return canRead(item,this.state.role);}
  writable(item){const s=this.state;return canEdit(item,s.role,s.permissions,s.userId);}
  historyKey(target){return target.kind==='item'?'item:'+target.id:target.kind;}
  getUndo(target){return this.history.get(this.historyKey(target));}
  /** Target is captured when the user clicks, not inferred after asynchronous operations. */
  write(target,mutator,{undoable=true}={}){
    const epoch=this.epoch;
    this.pending++;this.error='';this.notice='';this.emit();
    const job=async()=>{
      if(target.kind!=='room'&&(epoch!==this.epoch||!this.state.ready))throw new Error('sceneChanged');
      const o=this.obr, role=await o.player.getRole();
      let record=null;
      const compute=(metadata)=>{
        const patch=mutator(clone(metadata??{}));
        const before={},after={};
        for(const [key,val] of Object.entries(patch)){
          const old=metadata?.[key];
          if(!equal(old,val)){before[key]=clone(old);after[key]=clone(val);}
        }
        record={target,before,after};
        return after;
      };
      if(target.kind==='item'){
        const permissions=role==='GM'?[]:await o.room.getPermissions();
        await o.scene.items.updateItems([target.id],draft=>{
          if(epoch!==this.epoch)throw new Error('sceneChanged');
          const item=draft.find(i=>i.id===target.id);
          if(!canEdit(item,role,permissions,this.state.userId))throw new Error('permission');
          const patch=compute(item.metadata);
          for(const [key,value] of Object.entries(patch)){
            if(value===undefined)delete item.metadata[key];else item.metadata[key]=value;
          }
        });
        if(!record)throw new Error('changed');
        // SDK may silently ignore a write when permission/selection changed. Read back before reporting success.
        const current=(await o.scene.items.getItems([target.id])).find(i=>i.id===target.id);
        if(!current||!Object.entries(record.after).every(([k,v])=>equal(current.metadata?.[k],v)))throw new Error('conflict');
        if(epoch===this.epoch&&this.state.ready&&(this.mode==='action'||this.state.selection.includes(target.id))){
          const items=this.state.items.filter(i=>i.id!==target.id);items.push(current);this.state.items=items;
        }
      } else {
        if(role!=='GM')throw new Error('permission');
        const api=target.kind==='room'?o.room:o.scene;
        const metadata=await api.getMetadata();
        if(target.kind==='scene'&&epoch!==this.epoch)throw new Error('sceneChanged');
        const patch=compute(metadata);
        if(Object.keys(patch).length)await api.setMetadata(patch);
        const current=await api.getMetadata();
        if(!Object.entries(patch).every(([k,v])=>equal(current[k],v)))throw new Error('conflict');
        if(target.kind==='room')this.state.room=current;
        else if(epoch===this.epoch)this.state.scene=current;
      }
      if(record&&Object.keys(record.after).length){
        if(undoable && (target.kind==='room'||epoch===this.epoch))this.history.set(this.historyKey(target),record);
        this.notice='saved';
      }
      this.emit();
    };
    const result=this.queue.then(job).catch(e=>this.report(e)).finally(()=>{this.pending--;this.emit();});
    this.queue=result;
    return result;
  }
  renameItem(target,name){
    name=String(name).trim();if(!name)return;
    const epoch=this.epoch;this.pending++;this.error='';this.emit();
    const job=async()=>{
      if(epoch!==this.epoch||!this.state.ready)throw new Error('sceneChanged');
      const o=this.obr,role=await o.player.getRole(),permissions=role==='GM'?[]:await o.room.getPermissions();
      await o.scene.items.updateItems([target.id],draft=>{
        const item=draft.find(i=>i.id===target.id);
        if(epoch!==this.epoch||!canEdit(item,role,permissions,this.state.userId))throw new Error('permission');
        item.name=name;
      });
      const current=(await o.scene.items.getItems([target.id]))[0];
      if(current?.name!==name)throw new Error('conflict');
      if(epoch===this.epoch)this.state.items=this.state.items.map(i=>i.id===target.id?current:i);
      this.notice='saved';
    };
    this.queue=this.queue.then(job).catch(e=>this.report(e)).finally(()=>{this.pending--;this.emit();});
    return this.queue;
  }
  undo(target){
    const key=this.historyKey(target),record=this.history.get(key);
    if(!record)return;
    return this.write(target,metadata=>{
      if(!Object.entries(record.after).every(([k,v])=>equal(metadata[k],v)))throw new Error('conflict');
      // Scene metadata setter accepts a partial update. Empty tracker array is the original empty state.
      const restore={...record.before};if(target.kind==='scene'&&restore[KEYS.trackers]===undefined)restore[KEYS.trackers]=[];
      return restore;
    },{undoable:false}).then(()=>{if(!this.error)this.history.delete(key);this.emit();});
  }
}
