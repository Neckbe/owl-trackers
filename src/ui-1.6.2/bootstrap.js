import {fitPopover,watchHoverOverflow} from './fit.js';
import {TRACKER_POPOVER} from './menu.js';
import { O as OBR } from '../../assets/defaultTrackersState-BycAaM41.js';
import {MENU_WIDTH_KEY} from './model.js';
import {TrackerStore} from './store.js';
import {attachView,connectionScreen} from './view.js';
const mode=document.body.dataset.mode||'context';
function start(obr){
  let changed=()=>{};const store=new TrackerStore(obr,mode,()=>changed());
  changed=attachView(store);store.start();
  globalThis.window?.addEventListener?.('storage',event=>{if(event.key===MENU_WIDTH_KEY)changed();});
  if(mode==='context'){
    const root=document.querySelector('#root');
    if(new URLSearchParams(location.search).get('popover')==='1')fitPopover(obr,root,TRACKER_POPOVER,{manageWidth:true});
    else watchHoverOverflow(root);
  }
}
if (OBR.isAvailable) {
  let ready=false;
  const timer=setTimeout(()=>{if(!ready)connectionScreen('Owlbear не ответил / Owlbear did not respond');},9500);
  OBR.onReady(()=>{if(ready)return;ready=true;clearTimeout(timer);start(OBR);});
} else if(window.self===window.top && new URLSearchParams(location.search).get('demo')==='1'){
  import('./demo.js').then(({demoOBR})=>start(demoOBR()));
} else connectionScreen('Откройте расширение в комнате Owlbear Rodeo / Open the extension in an Owlbear Rodeo room');
