// Local preview only. Never loaded in a live Owlbear iframe. Demo values are not real character data.
import {KEYS,clone} from './model.js';
export function demoOBR(){
  const shortAndLong={version:1,short:{mode:'set',value:1},long:{mode:'set',value:1}};
  const hpRest={version:1,long:{mode:'max'}};
  const base=(id,name,trackers,hitDice)=>({id,name,type:'IMAGE',layer:'CHARACTER',visible:true,createdUserId:'demo',position:{x:0,y:0},rotation:0,scale:{x:1,y:1},grid:{dpi:100,offset:{x:0,y:0}},image:{width:100,height:100,mime:'image/png',url:'https://example.invalid/demo.png'},metadata:{[KEYS.trackers]:trackers,[KEYS.hitDice]:hitDice}});
  const common=[
    {id:'hp',name:'Хиты',variant:'value-max',color:2,customColor:'#c9505e',value:38,max:52,owlMapIcon:'heart',owlRest:hpRest},
    {id:'ac',name:'КД',variant:'value',color:8,value:17,owlMapIcon:'shield'},
    {id:'inspiration',name:'Вдохновение',variant:'checkbox',color:4,checked:false},
    {id:'resource',name:'Способность',variant:'counter',color:6,value:0,owlMapIcon:'bolt',inlineMath:true,showOnMap:true,owlRest:shortAndLong},
    {id:'itemUses',name:'Заряды предмета',variant:'value-max',color:13,value:3,max:5,inlineMath:true,showOnMap:true,owlSecondary:true},
    {id:'potions',name:'Зелья',variant:'counter',color:5,value:2,inlineMath:true,showOnMap:true,owlSecondary:true}
  ];
  let items=[
    base('caster','Жрец · Demo',[...clone(common),{id:'magic',name:'Ячейки жреца',variant:'spell-slots',color:9,slots:[{level:1,max:4,used:1},{level:2,max:3,used:0},{level:3,max:2,used:1}],pact:{level:2,max:2,used:1}}],{version:1,conMod:2,hpTrackerId:'hp',pools:[{size:8,max:5,used:2}]}),
    base('fighter','Воин · Demo',clone(common),{version:1,conMod:3,hpTrackerId:'hp',pools:[{size:10,max:5,used:3}]}),
    base('archmage','Архимаг · Demo',[...clone(common),{id:'magic',name:'Ячейки',variant:'spell-slots',color:9,slots:[{level:1,max:4,used:2},{level:2,max:3,used:1},{level:3,max:3,used:1},{level:4,max:3,used:0},{level:5,max:3,used:1},{level:6,max:2,used:1},{level:7,max:2,used:1},{level:8,max:1,used:0},{level:9,max:1,used:1}],pact:{level:3,max:2,used:1}}],{version:1,conMod:2,hpTrackerId:'hp',pools:[{size:6,max:10,used:8},{size:8,max:10,used:7}]})
  ];
  let scene={},room={},selected='caster';
  const itemListeners=[],sceneListeners=[],roomListeners=[],playerListeners=[];
  function listen(a,fn){a.push(fn);return ()=>{const i=a.indexOf(fn);if(i>=0)a.splice(i,1);};}
  const notify=(l,v)=>[...l].forEach(fn=>fn(clone(v)));
  return {
    previewSelect:id=>{if(items.some(i=>i.id===id)){selected=id;notify(playerListeners,{id:'demo',selection:[id],role:'GM'});}},
    player:{id:'demo',getSelection:async()=>[selected],getRole:async()=>'GM',onChange:fn=>listen(playerListeners,fn)},
    theme:{getTheme:async()=>({mode:'DARK'}),onChange:()=>()=>{}},
    room:{id:'demo-only',getPermissions:async()=>[],onPermissionsChange:()=>()=>{},getMetadata:async()=>clone(room),onMetadataChange:fn=>listen(roomListeners,fn),setMetadata:async patch=>{room={...room,...clone(patch)};notify(roomListeners,room);}},
    scene:{grid:{getDpi:async()=>100},isReady:async()=>true,onReadyChange:()=>()=>{},getMetadata:async()=>clone(scene),onMetadataChange:fn=>listen(sceneListeners,fn),setMetadata:async patch=>{scene={...scene,...clone(patch)};notify(sceneListeners,scene);},
      items:{getItems:async filter=>clone(Array.isArray(filter)?items.filter(x=>filter.includes(x.id)):typeof filter==='function'?items.filter(filter):items),
        addItems:async added=>{items.push(...clone(added));notify(itemListeners,items);},deleteItems:async ids=>{items=items.filter(i=>!ids.includes(i.id));notify(itemListeners,items);},onChange:fn=>listen(itemListeners,fn),updateItems:async(ids,fn)=>{const copy=clone(items);fn(copy.filter(x=>ids.includes(x.id)));items=copy;notify(itemListeners,items);}}},
    popover:{open:async ({url})=>{const u=new URL(url);u.searchParams.set('demo','1');location.href=u.href;},close:async()=>{location.href=new URL('./demo.html',import.meta.url).href;}}
  };
}
