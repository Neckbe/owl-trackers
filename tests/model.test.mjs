import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/ui/model.js';
const {KEYS}=M;
const legacy=[
 {id:'HP',variant:'value-max',color:2,customColor:'#aabbcc',name:'HP',value:21,max:40,extra:{keep:true}},
 {id:'AC',variant:'value',color:8,value:17,inlineMath:true,showOnMap:false},
 {id:'counter',variant:'counter',color:6,value:-3,inlineMath:false},
 {id:'check',variant:'checkbox',color:2,checked:true},
 {id:'magic',variant:'spell-slots',color:9,name:'Magic',slots:[{level:1,max:4,used:2,extra:'keep'},{level:3,max:2,used:1}],pact:{level:2,max:2,used:1}},
 {id:'future',variant:'future-format',payload:{keep:[1,2,3]}}
];
test('legacy tracker, color, custom fields and future entries survive targeted update',()=>{
 const original=M.clone(legacy);const changed=M.editTracker(legacy,'HP',t=>M.adjustValue(t,-3));
 assert.equal(changed[0].value,18); assert.deepEqual(changed[0].extra,legacy[0].extra);
 assert.equal(changed[0].customColor,'#aabbcc');assert.deepEqual(changed.slice(1),original.slice(1));assert.deepEqual(legacy,original);
 assert.equal(M.displayedTrackers({[KEYS.trackers]:legacy}).length,5);
});
test('unreadable metadata is protected; duplicate or absent IDs are not edited',()=>{
 assert.throws(()=>M.requireRaw({[KEYS.trackers]:{future:'preserved'}}),/incompatible/);
 assert.throws(()=>M.editTracker([...legacy,legacy[0]],'HP',t=>t),/changed/);
 assert.throws(()=>M.deleteTracker(legacy,'missing'),/changed/);
});
test('inline arithmetic supports legacy syntax, decimals and protects invalid input',()=>{
 assert.equal(M.parseNumber('-5',21,true),16);
 assert.equal(M.parseNumber('=-5',21,true),-5);
 assert.equal(M.parseNumber('+1,5',21,true),22.5);
 assert.equal(M.parseNumber('-5',21,false),-5);
 for(const bad of ['', 'NaN','42 apples','Infinity','--1'])assert.throws(()=>M.parseNumber(bad,21));
});
test('spell slots preserve legacy ID, fields and pact usage',()=>{
 const t=legacy[4],spent=M.slotDelta(t,1,1);
 assert.equal(spent.slots[0].used,3);assert.equal(spent.slots[0].extra,'keep');assert.deepEqual(spent.pact,t.pact);
 assert.equal(M.slotDelta(spent,1,20).slots[0].used,4);assert.equal(M.slotDelta(t,1,-20).slots[0].used,0);
 const short=M.restSlots(t,false);assert.deepEqual(short.slots,t.slots);assert.equal(short.pact.used,0);
 const long=M.restSlots(t,true);assert.ok(long.slots.every(s=>s.used===0));assert.equal(long.pact.used,0);
 assert.equal(M.slotMax(t,1,1).slots[0].used,1);
 assert.deepEqual(M.applySlotPreset(t,5).slots.map(x=>x.max),[4,3,2]);
 assert.equal(M.applySlotPreset(t,5).slots[0].used,2);
});
test('spell points costs, highest level, exhaustion and long rest',()=>{
 let p=M.applyPointsPreset(M.makePoints(),20);assert.equal(p.max,133);assert.equal(p.maxLevel,9);
 p=M.castPoints(p,9);assert.equal(p.current,120);assert.ok(!M.canCast(p,9));
 assert.throws(()=>M.castPoints(p,9),/unavailable/);assert.ok(M.canCast(p,8));assert.deepEqual(M.restPoints(p).highUsed,[]);
 assert.equal(M.restPoints(p).current,133);assert.ok(!M.canCast({...p,current:1},1));
 assert.equal(M.adjustPoints(p,-200).current,0);assert.equal(M.adjustPoints(p,200).current,133);
 assert.equal(M.setPointsMax(p,50).current,50);
 assert.throws(()=>M.editPoints({[KEYS.points]:{version:2}},x=>x),/incompatible/);
 assert.equal(M.castPoints({...p,limitHigh:false},9).current,107);
});
test('templates never replace populated trackers; limits fail without partial changes',()=>{
 const r=M.mergeTemplate(legacy,[{...legacy[0],value:999},{...legacy[1],name:'New AC'}]);
 assert.deepEqual(r.slice(0,6),legacy);assert.equal(r.at(-1).name,'New AC');assert.notEqual(r.at(-1).id,legacy[1].id);
 const r2=M.mergeTemplate([{...legacy[0],name:'HP'}],[{...legacy[0],name:'HP',value:99}]);assert.equal(r2[0].value,21);
 const max=Array.from({length:12},(_,i)=>({...legacy[0],id:String(i)}));assert.throws(()=>M.addTracker(max,'value'),/limit/);
});
test('GM and permission/visibility constraints',()=>{
 const token={id:'1',type:'IMAGE',layer:'CHARACTER',visible:true,createdUserId:'owner',metadata:{}};
 assert.ok(M.canEdit(token,'GM',[],'gm'));assert.ok(!M.canEdit(token,'PLAYER',[],'owner'));
 assert.ok(M.canEdit(token,'PLAYER',['CHARACTER_UPDATE','CHARACTER_OWNER_ONLY'],'owner'));
 assert.ok(!M.canEdit(token,'PLAYER',['CHARACTER_UPDATE','CHARACTER_OWNER_ONLY'],'other'));
 assert.ok(!M.canRead({...token,metadata:{[KEYS.hidden]:true}},'PLAYER'));
});
