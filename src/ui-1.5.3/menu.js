import {hasActualSlots,KEYS} from './model.js';
export const TRACKER_POPOVER='com.owl-trackers/gameplay';
export const CONDITION_POPOVER='com.owl-trackers/conditions';
const url=path=>new URL(path,import.meta.url).href;
const icon=url('../../assets/owl-trackers-logo-outline-OtH26iaD.svg#icon');
const conditionsIcon=url('../conditions/icon.svg');
const tokenTests=[{key:'layer',value:'CHARACTER',coordinator:'||'},{key:'layer',value:'MOUNT'},{key:'type',value:'IMAGE'}];
export function registerMenus(obr){
 const openTracker=(context,elementId)=>{
   const item=context.items?.[0],trackers=item?.metadata?.[KEYS.trackers];
   const spell=Array.isArray(trackers)&&trackers.some(hasActualSlots);
   return obr.popover.open({id:TRACKER_POPOVER,url:url('../trackerMenu/trackerMenu.html?v=1.5.3&popover=1'),
    anchorElementId:elementId,width:spell?330:260,height:spell?350:240}).catch(console.warn);
 };
 obr.contextMenu.create({id:'com.owl-trackers/player-menu',icons:[{icon,label:'Owl Trackers',filter:{every:[...tokenTests,{key:['metadata',KEYS.hidden],value:true,operator:'!='}],permissions:['UPDATE'],roles:['PLAYER'],max:1}}],onClick:openTracker});
 obr.contextMenu.create({id:'com.owl-trackers/gm-menu',icons:[{icon,label:'Owl Trackers',filter:{every:tokenTests,roles:['GM'],max:1}}],onClick:openTracker});
 obr.contextMenu.create({id:'com.owl-trackers/conditions-menu',icons:[{icon:conditionsIcon,label:'Состояния / Conditions',filter:{every:tokenTests,permissions:['UPDATE']}}],onClick:(_,elementId)=>{
   return obr.popover.open({id:CONDITION_POPOVER,url:url('../conditions/conditions.html?v=1.5.3'),
    anchorElementId:elementId,width:350,height:410}).catch(console.warn);
 }});
}
