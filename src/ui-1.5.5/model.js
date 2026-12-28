/** Persistent contract. Existing keys, IDs and tracker variants are intentionally unchanged. */
export const KEYS = Object.freeze({
  trackers: 'com.owl-trackers/trackers', hidden: 'com.owl-trackers/hidden',
  settings: 'com.owl-trackers/settings', points: 'com.owl-trackers/spell-points',
  hitDice: 'com.owl-trackers/hit-dice',
});
export const MAX_TRACKERS = 12;
export const DEFAULT_SETTINGS = Object.freeze({
  verticalOffset:0, trackersAboveToken:false, barHeightIsReduced:false,
  segmentsEnabled:false, segmentSettings:[],
});
export const COLORS = ['#9c43b2','#af2d6c','#ab2022','#c85217','#a58421','#6d9142','#378873','#5092a3','#4064a4','#5b46a8','#a8328a','#b03746','#c06a1e','#b08a26','#2c8a8a','#2f6fb0','#5a6472','#8a6a44'];
export const clone = (x) => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
function stable(x) {
  if(Array.isArray(x))return x.map(stable);
  if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().filter(k=>x[k]!==undefined).map(k=>[k,stable(x[k])]));
  return x;
}
export const equal = (a,b) => JSON.stringify(stable(a)) === JSON.stringify(stable(b));
export const number = x => typeof x === 'number' && Number.isFinite(x);
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
export const int = (x, min, max) => Math.min(max, Math.max(min, Math.trunc(Number.isFinite(x) ? x : min)));
export const uid = () => globalThis.crypto?.randomUUID?.() ?? Date.now()+'-'+Math.random().toString(36).slice(2);
export const isToken = item => item?.type === 'IMAGE' && ['CHARACTER','MOUNT'].includes(item.layer);
export const rawTrackers = metadata => Array.isArray(metadata?.[KEYS.trackers]) ? metadata[KEYS.trackers] : [];
export const malformedTrackers = metadata => metadata?.[KEYS.trackers] !== undefined && !Array.isArray(metadata[KEYS.trackers]);
export const isSpell = t => t?.variant === 'spell-slots';
export const isSecondary=t=>!isSpell(t)&&t?.owlSecondary===true;
export const trackerGroup=t=>isSpell(t)?'spells':isSecondary(t)?'secondary':'primary';
export const slotValid = (s,maxLevel=9) => object(s) && Number.isInteger(s.level) && s.level>=1 && s.level<=maxLevel &&
  Number.isInteger(s.max) && s.max>=0 && s.max<=20 && Number.isInteger(s.used) && s.used>=0;
export function isTracker(t) {
  if (!object(t) || typeof t.id !== 'string' || !number(t.color) ||
      (t.name!==undefined&&typeof t.name!=='string')||
      (t.customColor!==undefined&&typeof t.customColor!=='string')||
      (t.showOnMap!==undefined&&typeof t.showOnMap!=='boolean')||
      (t.inlineMath!==undefined&&typeof t.inlineMath!=='boolean')) return false;
  switch(t.variant) {
    case 'value': case 'counter': return number(t.value);
    case 'value-max': return number(t.value) && number(t.max);
    case 'checkbox': return typeof t.checked === 'boolean';
    case 'spell-slots': return Array.isArray(t.slots) && t.slots.every(s=>slotValid(s)) &&
      new Set(t.slots.map(s=>s.level)).size === t.slots.length && (t.pact===undefined || slotValid(t.pact,5));
    default: return false;
  }
}
export function displayedTrackers(metadata) {
  const raw = rawTrackers(metadata);
  return raw.filter(t=>isTracker(t) && raw.filter(o=>o?.id===t.id).length===1);
}
export function trackerColor(t) {
  return typeof t.customColor==='string' && /^#[\da-f]{6}$/i.test(t.customColor)
    ? t.customColor : COLORS[((Math.trunc(t.color)%COLORS.length)+COLORS.length)%COLORS.length];
}
export function requireRaw(metadata) {
  if (malformedTrackers(metadata)) throw new Error('incompatible');
  return rawTrackers(metadata);
}
/** Only the addressed entry is edited. Unknown entries and fields never get filtered from a write. */
export function editTracker(raw,id,fn) {
  const matches = raw.filter(t=>t?.id===id);
  if(matches.length!==1 || !isTracker(matches[0])) throw new Error('changed');
  return raw.map(t=>t===matches[0] ? fn(clone(t)) : t);
}
export function deleteTracker(raw,id) {
  // Validate uniqueness and type before deleting.
  editTracker(raw,id,t=>t);
  return raw.filter(t=>t?.id!==id);
}
export function moveTracker(raw,id,direction) {
  editTracker(raw,id,t=>t);
  const from = raw.findIndex(t=>t?.id===id);
  const to = from+direction;
  if(to<0||to>=raw.length) return raw;
  const result = raw.slice();
  [result[from],result[to]]=[result[to],result[from]];
  return result;
}
/** Reorder by stable IDs against the latest draft. Unknown/duplicate records are
 * not editable; the operation preserves their contents and relative order. */
export function reorderTracker(raw,id,toId,side='before',group){
  editTracker(raw,id,t=>t);
  if(!['before','after'].includes(side)||!['primary','secondary','spells'].includes(group))throw Error('changed');
  const moved=raw.find(t=>t?.id===id);
  if(isSpell(moved)!==(group==='spells'))throw Error('changed');
  if(toId===id)return raw;
  if(toId!=null){
    editTracker(raw,toId,t=>t);
    if(trackerGroup(raw.find(t=>t?.id===toId))!==group)throw Error('changed');
  }
  const next=raw.filter(t=>t!==moved);
  // Only modify the secondary flag when crossing groups. Other keys stay intact.
  let entry=moved;
  if(!isSpell(moved)&&isSecondary(moved)!==(group==='secondary')){
    entry={...moved,owlSecondary:group==='secondary'};
  }
  let index;
  if(toId!=null)index=next.findIndex(t=>t?.id===toId)+(side==='after'?1:0);
  else{
    // Empty group or group-end drop: insert after its final sibling. For a
    // newly created group, append (display/map order is derived by group).
    let last=-1;next.forEach((t,i)=>{if(isTracker(t)&&trackerGroup(t)===group)last=i;});
    index=last<0?next.length:last+1;
  }
  next.splice(index,0,entry);return next;
}
export function moveWithinGroup(raw,id,direction){
  const current=displayedTrackers({[KEYS.trackers]:raw}).find(t=>t.id===id);
  if(!current)throw Error('changed');
  const group=trackerGroup(current),siblings=displayedTrackers({[KEYS.trackers]:raw}).filter(t=>trackerGroup(t)===group);
  const index=siblings.findIndex(t=>t.id===id),neighbor=siblings[index+direction];
  return neighbor?reorderTracker(raw,id,neighbor.id,direction<0?'before':'after',group):raw;
}
export function setSecondary(raw,id,secondary){
  const entry=raw.find(t=>t?.id===id);editTracker(raw,id,t=>t);
  if(isSpell(entry))throw Error('changed');
  if(isSecondary(entry)===secondary)return raw;
  return reorderTracker(raw,id,null,'after',secondary?'secondary':'primary');
}
/** Same visible sequence for normal map rendering and grouped gameplay cards. */
export function mapTrackers(raw){
  const trackers=displayedTrackers({[KEYS.trackers]:raw}).filter(t=>!isSpell(t)&&t.showOnMap!==false);
  return [...trackers.filter(t=>!isSecondary(t)),...trackers.filter(isSecondary)];
}
/** Lay out map bars and badges in the same order as the gameplay groups.
 * The first tracker is closest to the chosen token edge, later rows extend
 * upward. Badges share a row until a resource bar or width limit interrupts it. */
export function planMapRows(raw,{x,y,width,barHeight,hidden=false}){
 const entries=mapTrackers(raw),columns=Math.max(1,Math.floor(width/32));
 const result=[];let rowY=y,col=0,bars=0,badges=0;
 const flush=()=>{if(col){rowY-=32;col=0;}};
 const addBadge=(tracker,kind='badge')=>{
   if(col>=columns)flush();
   result.push({kind,tracker,index:kind==='badge'?badges++:null,x:x+2-width/2+col*32+15,y:rowY-17});
   col++;
 };
 for(const tracker of entries){
   if(tracker.variant==='value-max'){flush();result.push({kind:'bar',tracker,index:bars++,x,y:rowY});rowY-=barHeight;}
   else addBadge(tracker);
 }
 if(hidden)addBadge(null,'hidden');
 return result;
}
export function makeTracker(variant,raw=[],name='',id=uid()) {
  const count=raw.filter(t=>t?.variant===variant).length;
  const color=({value:5,counter:6,'value-max':2,checkbox:2,'spell-slots':8}[variant]+count*2)%9;
  const base={id,variant,color,name};
  if(variant==='value') return {...base,value:0,showOnMap:true,inlineMath:true};
  if(variant==='counter') return {...base,value:0,showOnMap:true,inlineMath:true};
  if(variant==='value-max') return {...base,value:0,max:0,showOnMap:true,inlineMath:true};
  if(variant==='checkbox') return {...base,checked:false,showOnMap:true};
  if(variant==='spell-slots') return {...base,inlineMath:false,showOnMap:false,slots:[{level:1,max:2,used:0}]};
  throw new Error('incompatible');
}
export function addTracker(raw,variant,name='',id=uid()) {
  if(raw.length>=MAX_TRACKERS) throw new Error('limit');
  return [...raw,makeTracker(variant,raw,name,id)];
}
export function mergeTemplate(raw,template,ids) {
  if(!Array.isArray(template) || !template.every(isTracker)) throw new Error('incompatible');
  ids??=template.map(()=>uid());
  const signature=t=>t?.variant+'|'+(typeof t?.name==='string'?t.name.trim().toLowerCase():'');
  const seen=new Set(raw.filter(isTracker).map(signature));
  const result=raw.slice();
  for(const [index,entry] of template.entries()) {
    if(seen.has(signature(entry))) continue;
    if(result.length>=MAX_TRACKERS) throw new Error('limit');
    result.push({...clone(entry),id:ids[index]??uid()});
    // Preserve multiple same-type unnamed trackers from the same template on an empty token.
    if(entry.name?.trim()) seen.add(signature(entry));
  }
  return result;
}
/** Strict inline math. +N/-N deltas and =-N absolute are backward
 * compatible. A percentage uses the supplied baseline (max for a resource's
 * current value, otherwise magnitude of current value). A bare percent sets
 * the percentage of that baseline, and a signed percent adds/subtracts it.
 * Retain fractional values, normalized against binary floating-point noise. */
export function parseNumber(text,previous,inline=true,percentBase=previous) {
  let s=String(text).trim().replace(/[−–]/g,'-').replace(/＋/g,'+').replace(/％/g,'%').replace(',','.'),delta=inline;
  if(s.startsWith('=')){delta=false;s=s.slice(1).trim();}
  s=s.replace(/^([+-])\s+/,'$1');
  const percent=s.endsWith('%');
  if(percent){if(!inline||!number(percentBase))throw Error('number');s=s.slice(0,-1).trim();}
  if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) throw Error('number');
  const numeric=Number(s);
  const value=percent?Math.abs(percentBase)*(numeric/100):numeric;
  let next=delta&&/^[+-]/.test(s)?previous+value:value;
  if(percent&&Number.isFinite(next)&&!Number.isSafeInteger(next))next=Number(next.toPrecision(14));
  if(!Number.isFinite(next)||Math.abs(next)>Number.MAX_SAFE_INTEGER)throw Error('number');
  return next;
}
export function changeValue(t,field,text) {
  if(!number(t[field]))throw Error('changed');
  const base=t.variant==='value-max'&&field==='value'?t.max:t[field];
  return {...t,[field]:parseNumber(text,t[field],t.inlineMath!==false,base)};
}
export function adjustValue(t,delta) {
  if(!number(t.value)) throw new Error('changed');
  const n=t.value+delta;
  if(!number(n)||Math.abs(n)>Number.MAX_SAFE_INTEGER) throw new Error('number');
  return {...t,value:n};
}
export function remaining(s) {return Math.max(0,s.max-s.used);}
export function totalSlots(t) {
  return t.slots.reduce((a,s)=>a+remaining(s),0)+(t.pact?remaining(t.pact):0);
}
export function editSlot(t,level,fn) {
  if(!isSpell(t)) throw new Error('changed');
  if(level==='pact') {
    if(!t.pact) throw new Error('changed');
    return {...t,pact:fn({...t.pact})};
  }
  if(!t.slots.some(s=>s.level===level)) throw new Error('changed');
  return {...t,slots:t.slots.map(s=>s.level===level?fn({...s}):s)};
}
export function slotDelta(t,level,delta) {
  return editSlot(t,level,s=>({...s,used:int(s.used+delta,0,s.max)}));
}
export function slotMax(t,level,max) {
  return editSlot(t,level,s=>({...s,max:int(max,0,20),used:Math.min(s.used,int(max,0,20))}));
}
export function addSlotLevel(t) {
  const level=Array.from({length:9},(_,i)=>i+1).find(n=>!t.slots.some(s=>s.level===n));
  if(!level) return t;
  return {...t,slots:[...t.slots,{level,max:1,used:0}].sort((a,b)=>a.level-b.level)};
}
export function restSlots(t,long) {
  if(!isSpell(t)) return t;
  return {...t,slots:long?t.slots.map(s=>({...s,used:0})):t.slots,
    ...(t.pact ? {pact:{...t.pact,used:0}} : {})};
}
export const FULL_CASTER_SLOTS = [
 [],[2],[3],[4,2],[4,3],[4,3,2],[4,3,3],[4,3,3,1],[4,3,3,2],[4,3,3,3,1],
 [4,3,3,3,2],[4,3,3,3,2,1],[4,3,3,3,2,1],[4,3,3,3,2,1,1],[4,3,3,3,2,1,1],
 [4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1],[4,3,3,3,2,1,1,1,1],
 [4,3,3,3,3,1,1,1,1],[4,3,3,3,3,2,1,1,1],[4,3,3,3,3,2,2,1,1]
];
export function applySlotPreset(t,level) {
  const maxima=FULL_CASTER_SLOTS[int(level,1,20)];
  return {...t,slots:maxima.map((max,i)=>{
    const old=t.slots.find(s=>s.level===i+1);
    return {...old,level:i+1,max,used:Math.min(old?.used??0,max)};
  })};
}
// Per-tracker rest rules are opt-in. The versioned field lives on the original tracker;
// older clients can read the original fields, and unfamiliar rules remain untouched.
export const REST_FIELD='owlRest';
export function restConfig(t){
  const c=t?.[REST_FIELD];
  return c===undefined?{version:1}:object(c)&&c.version===1?c:null;
}
export function validRestRule(t,r){
  if(!object(r))return false;
  if(r.mode==='max')return t.variant==='value-max';
  if(r.mode==='set')return t.variant==='checkbox'?typeof r.value==='boolean':number(r.value);
  if(r.mode==='add')return t.variant!=='checkbox'&&!isSpell(t)&&number(r.value);
  return false;
}
export function getRestRule(t,kind){
  const c=restConfig(t),r=c?.[kind];
  return !isSpell(t)&&validRestRule(t,r)?r:null;
}
export function setRestRule(t,kind,rule){
  if(!['short','long'].includes(kind)||isSpell(t)||!restConfig(t))throw new Error('incompatible');
  const c={...restConfig(t)};
  if(rule===null)delete c[kind];
  else{if(!validRestRule(t,rule))throw new Error('incompatible');c[kind]=rule;}
  return {...t,[REST_FIELD]:c};
}
export function applyTrackerRest(t,kind){
  if(isSpell(t))return restSlots(t,kind==='long');
  const r=getRestRule(t,kind);
  if(!r)return t;
  if(t.variant==='checkbox')return {...t,checked:r.value};
  let val=r.mode==='max'?t.max:r.mode==='set'?r.value:t.value+r.value;
  if(r.mode==='add'&&r.value>0&&t.variant==='value-max'){
    // A positive replenishment tops up a bar but never lowers an existing over-max value.
    val=Math.max(t.value,Math.min(val,t.max));
  }
  if(!number(val)||Math.abs(val)>Number.MAX_SAFE_INTEGER)throw new Error('number');
  return {...t,value:val};
}
export function hasActualSlots(t){
  return isTracker(t)&&isSpell(t)&&(t.slots.some(s=>s.max>0)||(t.pact?.max??0)>0);
}
// Dedicated hit dice metadata, separate from generic trackers. Do not infer/migrate any
// pre-existing named counter; players configure it explicitly.
export const HIT_DIE_SIZES=[6,8,10,12];
export function validHitDice(h){
  return object(h)&&h.version===1&&Number.isInteger(h.conMod)&&h.conMod>=-20&&h.conMod<=20&&
    Array.isArray(h.pools)&&h.pools.length<=4&&
    h.pools.every(p=>object(p)&&HIT_DIE_SIZES.includes(p.size)&&Number.isInteger(p.max)&&p.max>=0&&p.max<=100&&
      Number.isInteger(p.used)&&p.used>=0&&p.used<=p.max)&&new Set(h.pools.map(p=>p.size)).size===h.pools.length&&
    (h.hpTrackerId===undefined||typeof h.hpTrackerId==='string');
}
export function makeHitDice(){return {version:1,conMod:0,pools:[{size:8,max:1,used:0}]};}
export function editHitDice(meta,fn){
  const value=meta?.[KEYS.hitDice];if(!validHitDice(value))throw new Error('incompatible');
  const next=fn(clone(value));if(!validHitDice(next))throw new Error('number');return next;
}
export function addHitDie(h,size){
  if(!HIT_DIE_SIZES.includes(size)||h.pools.some(p=>p.size===size))return h;
  return {...h,pools:[...h.pools,{size,max:1,used:0}].sort((a,b)=>a.size-b.size)};
}
export function updateHitDie(h,size,fn){
  if(!h.pools.some(p=>p.size===size))throw new Error('changed');
  return {...h,pools:h.pools.map(p=>p.size===size?fn({...p}):p)};
}
export function hitDiceDelta(h,size,delta){return updateHitDie(h,size,p=>({...p,used:int(p.used+delta,0,p.max)}));}
export function hitDiceMax(h,size,max){return updateHitDie(h,size,p=>({...p,max:int(max,0,100),used:int(p.used,0,int(max,0,100))}));}
export function hitDiceAvailable(h,size,value){return updateHitDie(h,size,p=>({...p,used:p.max-int(value,0,p.max)}));}
export function hitDiceBudget(h){
  if(!validHitDice(h))return 0;
  const total=h.pools.reduce((n,p)=>n+p.max,0),used=h.pools.reduce((n,p)=>n+p.used,0);
  return total?Math.min(used,Math.max(1,Math.floor(total/2))):0;
}
export function needsHitDiceAllocation(h){
  return validHitDice(h)&&h.pools.filter(p=>p.used>0).length>1&&hitDiceBudget(h)<h.pools.reduce((n,p)=>n+p.used,0);
}
export function defaultHitDiceAllocation(h){
  let budget=hitDiceBudget(h);const allocation={};
  if(!validHitDice(h))return allocation;
  for(const p of [...h.pools].sort((a,b)=>b.size-a.size)){
    const take=Math.min(p.used,budget);allocation[p.size]=take;budget-=take;
  }
  return allocation;
}
export function recoverHitDice(h,allocation=defaultHitDiceAllocation(h)){
  const budget=hitDiceBudget(h);let used=0;
  if(!validHitDice(h)||!object(allocation))throw new Error('incompatible');
  const pools=h.pools.map(p=>{
    const n=allocation[p.size]??0;
    if(!Number.isInteger(n)||n<0||n>p.used)throw new Error('conflict');
    used+=n;return {...p,used:p.used-n};
  });
  if(used!==budget||Object.keys(allocation).some(k=>!h.pools.some(p=>String(p.size)===k)))throw new Error('conflict');
  return {...h,pools};
}
export function rollHitDie(meta,size,face,rollId){
  // The actual random face and ID are generated once at click time, never in the replayable mutation.
  let h=meta?.[KEYS.hitDice];
  if(!validHitDice(h)||!Number.isInteger(face)||face<1||face>size)throw new Error('incompatible');
  const pool=h.pools.find(p=>p.size===size);
  if(!pool||pool.used>=pool.max)throw new Error('unavailable');
  const heal=Math.max(0,face+h.conMod);
  const patch={};let applied=null;
  if(h.hpTrackerId&&Array.isArray(meta?.[KEYS.trackers])){
    const raw=meta[KEYS.trackers],matches=raw.filter(t=>t?.id===h.hpTrackerId);
    if(matches.length===1&&isTracker(matches[0])&&matches[0].variant==='value-max'){
      const hp=matches[0],value=Math.max(hp.value,Math.min(hp.max,hp.value+heal));
      applied=value-hp.value;
      patch[KEYS.trackers]=editTracker(raw,hp.id,t=>({...t,value}));
    }
  }
  h=hitDiceDelta(h,size,1);
  patch[KEYS.hitDice]={...h,lastRoll:{id:rollId,size,face,conMod:h.conMod,total:heal,applied}};
  return patch;
}
export function restPatch(meta,kind,allocation){
  if(!['short','long'].includes(kind))throw new Error('incompatible');
  const raw=requireRaw(meta),patch={};
  if(meta[KEYS.trackers]!==undefined){
    const unique=new Set(displayedTrackers(meta).map(t=>t.id));
    const next=raw.map(t=>unique.has(t?.id)?applyTrackerRest(t,kind):t);
    if(!equal(raw,next))patch[KEYS.trackers]=next;
  }
  const hd=meta[KEYS.hitDice];
  if(kind==='long'&&validHitDice(hd)&&hitDiceBudget(hd)>0){
    if(allocation===undefined&&needsHitDiceAllocation(hd))throw new Error('allocate');
    patch[KEYS.hitDice]=recoverHitDice(hd,allocation);
  }
  return patch; // Spell-point metadata is deliberately never written, not even on rest.
}
export function restWouldChange(meta,kind){
  try{
    if(kind==='long'&&needsHitDiceAllocation(meta[KEYS.hitDice]))return true;
    return Object.keys(restPatch(meta,kind)).length>0;
  }catch{return false;}
}
export function getSettings(metadata){
  const raw=metadata?.[KEYS.settings];
  const s=object(raw)?raw:{};
  return {...DEFAULT_SETTINGS,...s,
    verticalOffset:number(s.verticalOffset)?s.verticalOffset:0,
    trackersAboveToken:s.trackersAboveToken===true,barHeightIsReduced:s.barHeightIsReduced===true,
    segmentsEnabled:s.segmentsEnabled===true,
    segmentSettings:Array.isArray(s.segmentSettings)?s.segmentSettings.filter(v=>Array.isArray(v)&&typeof v[0]==='string'&&number(v[1])):[]};
}
export function canRead(item,role) {
  return isToken(item)&&(role==='GM'||(role==='PLAYER'&&item.visible!==false&&item.metadata?.[KEYS.hidden]!==true));
}
export function canEdit(item,role,permissions,userId) {
  if(!canRead(item,role))return false;
  if(role==='GM')return true;
  return role==='PLAYER'&&permissions.includes(item.layer+'_UPDATE') &&
    (!permissions.includes(item.layer+'_OWNER_ONLY') || item.createdUserId===userId);
}
