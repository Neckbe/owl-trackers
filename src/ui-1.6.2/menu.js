import {hasActualSlots,KEYS,resolveMenuWidth} from './model.js';
export const TRACKER_POPOVER='com.owl-trackers/gameplay';
export const CONDITION_POPOVER='com.owl-trackers/conditions';
export const HOVER_HEIGHT=430;
const url=path=>new URL(path,import.meta.url).href;
const icon=url('../../assets/owl-trackers-logo-outline-OtH26iaD.svg#icon');
const conditionsIcon=url('../conditions/icon.svg');
const tokenTests=[{key:'layer',value:'CHARACTER',coordinator:'||'},{key:'layer',value:'MOUNT'},{key:'type',value:'IMAGE'}];

/** Native context-menu embeds are the ONLY documented way to open automatically
 * on hover. The host fixes their height; a separate larger popover is available
 * from the embedded UI for exceptional overflow, not required for normal play. */
export function openExpandedTracker(obr,item){
 const trackers=item?.metadata?.[KEYS.trackers];
 const spell=Array.isArray(trackers)&&trackers.some(hasActualSlots);
 return obr.popover.open({id:TRACKER_POPOVER,url:url('../trackerMenu/trackerMenu.html?v=1.6.2&popover=1'),
   width:resolveMenuWidth(spell),height:spell?400:320,
   anchorOrigin:{horizontal:'CENTER',vertical:'CENTER'},transformOrigin:{horizontal:'CENTER',vertical:'CENTER'}});
}
export function registerMenus(obr){
 const embed={url:url('../trackerMenu/trackerMenu.html?v=1.6.2&hover=1'),height:HOVER_HEIGHT};
 obr.contextMenu.create({id:'com.owl-trackers/player-menu',icons:[{icon,label:'Owl Trackers',filter:{every:[...tokenTests,{key:['metadata',KEYS.hidden],value:true,operator:'!='}],permissions:['UPDATE'],roles:['PLAYER'],max:1}}],embed});
 obr.contextMenu.create({id:'com.owl-trackers/gm-menu',icons:[{icon,label:'Owl Trackers',filter:{every:tokenTests,roles:['GM'],max:1}}],embed});
 obr.contextMenu.create({id:'com.owl-trackers/conditions-menu',icons:[{icon:conditionsIcon,label:'Состояния / Conditions',filter:{every:tokenTests,permissions:['UPDATE']}}],onClick:(_,elementId)=>{
   return obr.popover.open({id:CONDITION_POPOVER,url:url('../conditions/conditions.html?v=1.6.2'),
    anchorElementId:elementId,width:350,height:410}).catch(console.warn);
 }});
}
