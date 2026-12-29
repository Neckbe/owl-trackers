import {fitPopover,watchHoverOverflow,watchHoverExpand,suppressWideHover} from './fit.js';
import {TRACKER_POPOVER,openExpandedTracker} from './menu.js';
import { O as OBR } from '../../assets/defaultTrackersState-BycAaM41.js';
import {MENU_WIDTH_KEY,PLAYER_MENU_WIDTH_KEY,canRead,getMenuWidth,applySharedMenuWidth} from './model.js';
import {TrackerStore} from './store.js';
import {attachView,connectionScreen} from './view.js';
const mode=document.body.dataset.mode||'context';
function start(obr){
  let changed=()=>{},hoverExpand,fit,metadataReady=false;
  const refresh=()=>{changed();hoverExpand?.refresh();fit?.refresh?.();};
  const store=new TrackerStore(obr,mode,refresh);
  changed=attachView(store);store.start();
  if(mode==='context'||mode==='editor'){
    globalThis.window?.addEventListener?.('storage',event=>{if(event.key===MENU_WIDTH_KEY){const value=event.newValue;applySharedMenuWidth({[PLAYER_MENU_WIDTH_KEY]:value===null||value==='auto'?'auto':Number(value)});refresh();}});
    // Personal player metadata bridges iframe storage differences. Local storage
    // remains the migration/default path, and no token / room data is modified.
    const readWidth=meta=>{const widthChanged=applySharedMenuWidth(meta);metadataReady=true;if(widthChanged)refresh();else hoverExpand?.refresh();};
    obr.player?.onChange?.(p=>{if(p.metadata&&applySharedMenuWidth(p.metadata))refresh();});
    let timer;
    Promise.race([Promise.resolve(obr.player?.getMetadata?.()),new Promise(resolve=>{timer=setTimeout(resolve,200);})])
     .then(readWidth,()=>readWidth()).finally(()=>clearTimeout(timer));
  }
  if(mode==='context'){
    const root=document.querySelector('#root'),params=new URLSearchParams(location.search);
    if(params.get('popover')==='1'){
      fit=fitPopover(obr,root,TRACKER_POPOVER,{manageWidth:true});
      globalThis.window?.addEventListener?.('pagehide',()=>suppressWideHover());
    }else {
      watchHoverOverflow(root);
      hoverExpand=watchHoverExpand(root,()=>{const item=store.selected();return canRead(item,store.state.role)?item:undefined;},
       (item,stillCurrent)=>openExpandedTracker(obr,item,stillCurrent),{preference:()=>metadataReady?getMenuWidth():null});
    }
  }
}
if (OBR.isAvailable) {
  let ready=false;
  const timer=setTimeout(()=>{if(!ready)connectionScreen('Owlbear не ответил / Owlbear did not respond');},9500);
  OBR.onReady(()=>{if(ready)return;ready=true;clearTimeout(timer);start(OBR);});
} else if(window.self===window.top && new URLSearchParams(location.search).get('demo')==='1'){
  import('./demo.js').then(({demoOBR})=>start(demoOBR()));
} else connectionScreen('Откройте расширение в комнате Owlbear Rodeo / Open the extension in an Owlbear Rodeo room');
