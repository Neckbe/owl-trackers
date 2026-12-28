import test from 'node:test';
import assert from 'node:assert/strict';
import {KEYS,clone} from '../src/ui/model.js';
// Minimal DOM/event boundary: actual packaged SDK, actual rendering functions,
// actual metadata mutations, mocked host messages. The separate browser.mjs exercises layout.
class Elem {
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={setProperty:(k,v)=>{this.style[k]=v}};this.events={};this.attributes={};this.value='';this.disabled=false;this.checked=false;this.relList={supports:()=>true};this.scrollTop=0;}
 append(...nodes){for(const x of nodes)this.children.push(x);}
 prepend(...nodes){this.children.unshift(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(k,v){this.attributes[k]=v;if(k==='data-focus')this.dataset.focus=v;if(k==='id')this.id=v;}
 addEventListener(k,fn){(this.events[k]??=[]).push(fn);}
 get textContent(){return this._text??this.children.map(n=>n.textContent).join('');}
 set textContent(v){this._text=String(v);this.children=[];}
 contains(n){return this===n||this.children.some(c=>c.contains?.(n));}
 get lastElementChild(){return this.children.at(-1);}
 focus(){document.activeElement=this;}
 blur(){document.activeElement=document.body;}
 select(){}
 querySelectorAll(s){const out=[];for(const child of this.children){if(!(child instanceof Elem))continue;if(s==='[data-focus]'&&child.dataset.focus)out.push(child);out.push(...child.querySelectorAll(s));}return out;}
 emit(k,options={}){for(const fn of this.events[k]??[])fn({target:this,shiftKey:false,preventDefault(){},...options});}
}
globalThis.Node=Elem;
const root=new Elem('main'),body=new Elem('body'),html=new Elem('html');body.dataset.mode='context';root.id='root';body.append(root);
const walk=(n,fn)=>fn(n)?n:n.children?.map(c=>walk(c,fn)).find(Boolean);
globalThis.document={body,documentElement:html,scrollingElement:html,activeElement:body,
 createElement:t=>new Elem(t),createTextNode:t=>{const n=new Elem('#text');n.textContent=t;return n;},
 querySelector:s=>walk(body,n=>n.id===s.slice(1)),querySelectorAll:()=>[]};
globalThis.requestAnimationFrame=fn=>setTimeout(fn,0);globalThis.cancelAnimationFrame=clearTimeout;
globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.location={search:'?obrref='+Buffer.from('https://owlbear.test room').toString('base64')};
const listeners=[];
const legacy=[
 {id:'hp',variant:'value-max',color:2,customColor:'#aabbcc',name:'HP',value:38,max:52,extra:{keep:true}},
 {id:'ac',variant:'value',color:8,value:17,name:'AC',showOnMap:false},
 {id:'spell',variant:'spell-slots',color:9,name:'Spells',slots:[{level:1,max:4,used:1,x:'keep'}],pact:{level:2,max:2,used:1}},
 {id:'future',variant:'unknown-future',value:123,custom:{keep:'yes'}}
];
const basic={type:'IMAGE',layer:'CHARACTER',visible:true,createdUserId:'player',position:{x:0,y:0},scale:{x:1,y:1},rotation:0,grid:{offset:{x:0,y:0},dpi:100},image:{url:'https://example.invalid/mock.png',width:100,height:100,mime:'image/png'}};
let items=[{...basic,id:'a',name:'Legacy A',metadata:{[KEYS.trackers]:clone(legacy),'other/metadata':{keep:42},[KEYS.points]:{version:1,max:64,current:30,maxLevel:6,limitHigh:true,highUsed:[],extra:'keep'}}},
 {...basic,id:'b',name:'Legacy B',createdUserId:'other',metadata:{[KEYS.trackers]:[{id:'other',variant:'counter',name:'Other',color:1,value:8}],'another/key':'keep'}}];
let selection=['a'],role='GM',permissions=['CHARACTER_UPDATE','CHARACTER_OWNER_ONLY'],theme='DARK',scene={[KEYS.trackers]:[{id:'def',variant:'value',color:3,name:'Initiative',value:0}]},room={},writes=[],menus=[],localAdded=[];
function send(id,data){for(const listener of listeners)listener({origin:'https://owlbear.test',data:{id,data}});}
function changed(){send('OBR_SCENE_ITEMS_EVENT_CHANGE',{items:clone(items)});}
function playerChange(){send('OBR_PLAYER_EVENT_CHANGE',{player:{id:'player',role,selection}});}
globalThis.window={location,addEventListener:(name,fn)=>{if(name==='message')listeners.push(fn);},removeEventListener(){},setTimeout,clearTimeout,top:{},self:{},
 parent:{postMessage(m){setTimeout(()=>{
   const d=m.data||{},reply=data=>send(m.id+'_RESPONSE'+m.nonce,data||{});
   switch(m.id){
    case 'OBR_PLAYER_GET_ROLE':return reply({role});
    case 'OBR_PLAYER_GET_SELECTION':return reply({selection});
    case 'OBR_THEME_GET_THEME':return reply({theme:{mode:theme}});
    case 'OBR_ROOM_GET_PERMISSIONS':return reply({permissions});
    case 'OBR_ROOM_GET_METADATA':return reply({metadata:clone(room)});
    case 'OBR_SCENE_IS_READY':return reply({ready:true});
    case 'OBR_SCENE_GET_METADATA':return reply({metadata:clone(scene)});
    case 'OBR_SCENE_ITEMS_GET_ITEMS':return reply({items:clone(items.filter(i=>d.ids.includes(i.id)))});
    case 'OBR_SCENE_ITEMS_GET_ALL_ITEMS':return reply({items:clone(items)});
    case 'OBR_SCENE_GRID_GET_DPI':return reply({dpi:100});
    case 'OBR_CONTEXT_MENU_CREATE':menus.push(clone(d));return reply({});
    case 'OBR_SCENE_LOCAL_ADD_ITEMS':localAdded.push(...clone(d.items));return reply({});
    case 'OBR_SCENE_LOCAL_DELETE_ITEMS':return reply({});
    case 'OBR_SCENE_ITEMS_UPDATE_ITEMS':for(const patch of d.updates){const item=items.find(i=>i.id===patch.id);if(item)Object.assign(item,clone(patch));}writes.push(clone(d.updates));changed();return reply({});
    case 'OBR_SCENE_SET_METADATA':scene={...scene,...clone(d.update)};writes.push({scene:d.update});send('OBR_SCENE_METADATA_EVENT_CHANGE',{metadata:scene});return reply({});
    case 'OBR_ROOM_SET_METADATA':room={...room,...clone(d.update)};writes.push({room:d.update});send('OBR_ROOM_METADATA_EVENT_CHANGE',{metadata:room});return reply({});
    default:if(m.nonce)return reply({});
   }
 },2);}}};
const button=key=>walk(root,n=>n.dataset?.focus===key);
const click=key=>{const b=button(key);assert.ok(b,key+' not rendered');assert.ok(!b.disabled,key+' disabled');b.emit('click');};
async function until(pred,label){for(let i=0;i<200;i++){if(pred())return;await new Promise(r=>setTimeout(r,5));}assert.fail('Timeout: '+label+' UI: '+root.textContent.slice(0,200));}
const a=()=>items[0].metadata, b=()=>items[1].metadata;
test('real bundled SDK and active UI: legacy reads, updates, selection, magic and permissions',async()=>{
 await import('../src/ui/bootstrap.js');send('OBR_READY',{ref:'fixture',userId:'player'});
 await until(()=>button('hpminus'),'first render');assert.equal(writes.length,0);
 click('hpminus');click('hpminus');click('hpminus');
 await until(()=>a()[KEYS.trackers][0].value===35,'three quick edits');assert.deepEqual(a()[KEYS.trackers].slice(1),legacy.slice(1));
 assert.equal(a()[KEYS.trackers][0].customColor,'#aabbcc');assert.deepEqual(a()['other/metadata'],{keep:42});
 await until(()=>button('undo')&&!button('undo').disabled,'saved status');
 const field=button('hpvalue');field.value='+5';field.emit('change');
 await until(()=>a()[KEYS.trackers][0].value===40,'inline arithmetic');
 await until(()=>button('undo')&&!button('undo').disabled,'saved');
 click('hpminus');selection=['b'];playerChange();
 await until(()=>a()[KEYS.trackers][0].value===39&&button('otherplus'),'selection change');
 click('otherplus');await until(()=>b()[KEYS.trackers][0].value===9,'second token');
 click('magic');await until(()=>button('enablepoints'),'magic tab b');click('enablepoints');
 await until(()=>b()[KEYS.points]?.current===4,'new point pool');assert.equal(b()[KEYS.trackers][0].value,9);
 selection=['a'];playerChange();await until(()=>button('cast6'),'magic tab a');click('cast6');
 await until(()=>a()[KEYS.points].current===21&&button('cast6').disabled,'cast sixth level');
 assert.equal(a()[KEYS.points].extra,'keep');click('spell1spend');
 await until(()=>a()[KEYS.trackers][2].slots[0].used===2,'spent legacy slot');
 click('short');await until(()=>a()[KEYS.trackers][2].pact.used===0,'short rest');
 assert.equal(a()[KEYS.points].current,21);assert.equal(a()[KEYS.trackers][2].slots[0].used,2);
 click('long');await until(()=>a()[KEYS.points].current===64,'long rest');
 assert.equal(a()[KEYS.trackers][2].slots[0].used,0);assert.equal(a()[KEYS.trackers][2].slots[0].x,'keep');
 await until(()=>button('undo')&&!button('undo').disabled,'undo ready');click('undo');
 await until(()=>a()[KEYS.points].current===21,'undo long rest');assert.equal(a()[KEYS.trackers][2].slots[0].used,2);
 click('stats');await until(()=>button('scene-template'),'stats tab');click('scene-template');
 await until(()=>a()[KEYS.trackers].length===5,'template merge');assert.deepEqual(a()[KEYS.trackers][3],legacy[3]);
 role='PLAYER';a()[KEYS.hidden]=true;changed();playerChange();await until(()=>!button('hpminus'),'hide from player');
 a()[KEYS.hidden]=false;changed();await until(()=>button('hpminus')&&!button('hpminus').disabled,'own character');
 selection=['b'];playerChange();await until(()=>button('otherplus')?.disabled,'owner restriction');
 theme='LIGHT';send('OBR_THEME_EVENT_CHANGE',{theme:{mode:theme}});await until(()=>html.dataset.theme==='light','theme change');
});

test('retained map renderer registers the same menu IDs and only creates local overlays',async()=>{
 role='GM'; selection=['a'];playerChange();
 const before=clone(items),count=writes.length;
 await import('../assets/background-qol-1.5.0.js');
 await until(()=>menus.length===2,'context menu registration');
 assert.deepEqual(menus.map(m=>m.id).sort(),['com.owl-trackers/gm-menu','com.owl-trackers/player-menu']);
 assert.ok(menus.every(m=>m.embed.height===290&&m.embed.url.endsWith('/src/trackerMenu/trackerMenu.html')));
 await until(()=>localAdded.length>0,'local map overlays');
 assert.deepEqual(items,before);assert.equal(writes.length,count);
});
