import {hasActualSlots,KEYS,resolveMenuWidth} from './model.js';
export const TRACKER_POPOVER='com.owl-trackers/gameplay';
export const CONDITION_POPOVER='com.owl-trackers/conditions';
export const HOVER_HEIGHT=430;
const url=path=>new URL(path,import.meta.url).href;
const icon=url('../../assets/owl-trackers-logo-outline-OtH26iaD.svg#icon');
const conditionsIcon=url('../conditions/icon.svg');
const tokenTests=[{key:'layer',value:'CHARACTER',coordinator:'||'},{key:'layer',value:'MOUNT'},{key:'type',value:'IMAGE'}];

/** Native embeds expose height only. A named SDK popover can use the
 * configured width and anchor to the token's projected screen position. */
export async function openExpandedTracker(obr,item,stillCurrent=()=>true){
 const trackers=item?.metadata?.[KEYS.trackers];
 const spell=Array.isArray(trackers)&&trackers.some(hasActualSlots);
 let width=resolveMenuWidth(spell),height=spell?400:320;
 let anchor={anchorOrigin:{horizontal:'CENTER',vertical:'CENTER'},transformOrigin:{horizontal:'CENTER',vertical:'CENTER'}};
 // A slow/unavailable viewport must not hold up the gameplay panel.
 let timer;
 try{
  const snapshot=await Promise.race([
   Promise.all([obr.viewport?.getWidth?.(),obr.viewport?.getHeight?.(),
    item?.position&&obr.viewport?.transformPoint?.(item.position)]),
   new Promise(resolve=>{timer=setTimeout(()=>resolve([]),120);})
  ]);
  const [vw,vh,point]=snapshot;
  if(Number.isFinite(vw))width=resolveMenuWidth(spell,undefined,Math.max(180,vw-32));
  if(Number.isFinite(vh))height=Math.max(90,Math.min(height,vh-60));
  if(Number.isFinite(vw)&&Number.isFinite(vh)&&Number.isFinite(point?.x)&&Number.isFinite(point?.y)){
   const left=point.x+60+width<=vw-16?point.x+60:point.x-60-width>=16?point.x-60-width:Math.max(16,Math.min(vw-width-16,point.x-width/2));
   anchor={anchorReference:'POSITION',anchorPosition:{left,top:Math.max(16,Math.min(vh-height-16,point.y-height/2))},
    anchorOrigin:{horizontal:'LEFT',vertical:'TOP'},transformOrigin:{horizontal:'LEFT',vertical:'TOP'}};
  }
 }catch{}finally{clearTimeout(timer);}
 if(!stillCurrent())return false;
 await obr.popover.open({id:TRACKER_POPOVER,url:url('../trackerMenu/trackerMenu.html?v=1.6.4&popover=1'),width,height,...anchor});
 return true;
}
export function registerMenus(obr){
 const embed={url:url('../trackerMenu/trackerMenu.html?v=1.6.4&hover=1'),height:HOVER_HEIGHT};
 obr.contextMenu.create({id:'com.owl-trackers/player-menu',icons:[{icon,label:'Owl Trackers',filter:{every:[...tokenTests,{key:['metadata',KEYS.hidden],value:true,operator:'!='}],permissions:['UPDATE'],roles:['PLAYER'],max:1}}],embed});
 obr.contextMenu.create({id:'com.owl-trackers/gm-menu',icons:[{icon,label:'Owl Trackers',filter:{every:tokenTests,roles:['GM'],max:1}}],embed});
 obr.contextMenu.create({id:'com.owl-trackers/conditions-menu',icons:[{icon:conditionsIcon,label:'Состояния / Conditions',filter:{every:tokenTests,permissions:['UPDATE']}}],onClick:(_,elementId)=>{
   return obr.popover.open({id:CONDITION_POPOVER,url:url('../conditions/conditions.html?v=1.6.4'),
    anchorElementId:elementId,width:350,height:410}).catch(console.warn);
 }});
}
