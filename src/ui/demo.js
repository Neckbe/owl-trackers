// Local preview only. Never loaded in a live Owlbear iframe. Demo values are not real character data.
import {KEYS,clone} from './model.js';
export function demoOBR(){
  const item={id:'demo-oscar',name:'Оскар · Demo',type:'IMAGE',layer:'CHARACTER',visible:true,createdUserId:'demo',metadata:{
    [KEYS.trackers]:[
      {id:'hp',name:'Хиты',variant:'value-max',color:2,customColor:'#c9505e',value:38,max:52},
      {id:'ac',name:'КД',variant:'value',color:8,value:17},
      {id:'inspiration',name:'Вдохновение',variant:'checkbox',color:4,checked:false},
      {id:'hitdice',name:'Кости хитов',variant:'counter',color:6,value:5,inlineMath:false},
      {id:'magic',name:'Ячейки жреца',variant:'spell-slots',color:9,slots:[{level:1,max:4,used:1},{level:2,max:3,used:0},{level:3,max:2,used:1}],pact:{level:2,max:2,used:1}}
    ],[KEYS.points]:{version:1,max:27,current:19,maxLevel:3,limitHigh:true,highUsed:[]}
  }};
  let items=[item],scene={},room={};
  const itemListeners=[],sceneListeners=[],roomListeners=[];
  function listen(a,fn){a.push(fn);return ()=>a.splice(a.indexOf(fn),1);}
  const notify=(l,v)=>l.forEach(fn=>fn(clone(v)));
  return {
    player:{id:'demo',getSelection:async()=>[item.id],getRole:async()=>'GM',onChange:()=>()=>{}},
    theme:{getTheme:async()=>({mode:'DARK'}),onChange:()=>()=>{}},
    room:{id:'demo-only',getPermissions:async()=>[],onPermissionsChange:()=>()=>{},getMetadata:async()=>clone(room),onMetadataChange:fn=>listen(roomListeners,fn),setMetadata:async patch=>{room={...room,...clone(patch)};notify(roomListeners,room);}},
    scene:{isReady:async()=>true,onReadyChange:()=>()=>{},getMetadata:async()=>clone(scene),onMetadataChange:fn=>listen(sceneListeners,fn),setMetadata:async patch=>{scene={...scene,...clone(patch)};notify(sceneListeners,scene);},
      items:{getItems:async filter=>clone(Array.isArray(filter)?items.filter(x=>filter.includes(x.id)):typeof filter==='function'?items.filter(filter):items),
        onChange:fn=>listen(itemListeners,fn),updateItems:async(ids,fn)=>{const copy=clone(items);fn(copy.filter(x=>ids.includes(x.id)));items=copy;notify(itemListeners,items);}}},
    popover:{open:async ({url})=>{const u=new URL(url);u.searchParams.set('demo','1');location.href=u.href;},close:async()=>{location.href=new URL('./demo.html',import.meta.url).href;}}
  };
}
