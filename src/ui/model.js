/** Persistent contract. Existing keys, IDs and tracker variants are intentionally unchanged. */
export const KEYS = Object.freeze({
  trackers: 'com.owl-trackers/trackers', hidden: 'com.owl-trackers/hidden',
  settings: 'com.owl-trackers/settings', points: 'com.owl-trackers/spell-points',
});
export const MAX_TRACKERS = 12;
export const SPELL_COST = [0,2,3,5,6,7,9,10,11,13];
const FULL_CASTER_POINTS = [0,4,6,14,17,27,32,38,44,57,64,73,73,83,83,94,94,107,114,123,133];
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
export function makeTracker(variant,raw=[],name='') {
  const count=raw.filter(t=>t?.variant===variant).length;
  const color=({value:5,counter:6,'value-max':2,checkbox:2,'spell-slots':8}[variant]+count*2)%9;
  const base={id:uid(),variant,color,name};
  if(variant==='value') return {...base,value:0};
  if(variant==='counter') return {...base,value:0,inlineMath:false};
  if(variant==='value-max') return {...base,value:0,max:0};
  if(variant==='checkbox') return {...base,checked:false};
  if(variant==='spell-slots') return {...base,inlineMath:false,showOnMap:false,slots:[{level:1,max:2,used:0}]};
  throw new Error('incompatible');
}
export function addTracker(raw,variant,name='') {
  if(raw.length>=MAX_TRACKERS) throw new Error('limit');
  return [...raw,makeTracker(variant,raw,name)];
}
export function mergeTemplate(raw,template) {
  if(!Array.isArray(template) || !template.every(isTracker)) throw new Error('incompatible');
  const signature=t=>t?.variant+'|'+(typeof t?.name==='string'?t.name.trim().toLowerCase():'');
  const seen=new Set(raw.filter(isTracker).map(signature));
  const result=raw.slice();
  for(const entry of template) {
    if(seen.has(signature(entry))) continue;
    if(result.length>=MAX_TRACKERS) throw new Error('limit');
    result.push({...clone(entry),id:uid()});
    // Preserve multiple same-type unnamed trackers from the same template on an empty token.
    if(entry.name?.trim()) seen.add(signature(entry));
  }
  return result;
}
/** Strict numeric edit, including legacy inline +N/-N and =-N. Invalid/empty values never become zero. */
export function parseNumber(text,previous,inline=true) {
  let s=String(text).trim().replace(',','.');
  if(s.startsWith('=')){inline=false;s=s.slice(1).trim();}
  if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) throw new Error('number');
  const value=Number(s);
  const next=inline&&/^[+-]/.test(s) ? previous+value : value;
  if(!Number.isFinite(next) || Math.abs(next)>Number.MAX_SAFE_INTEGER) throw new Error('number');
  return next;
}
export function changeValue(t,field,text) {
  if(!number(t[field])) throw new Error('changed');
  return {...t,[field]:parseNumber(text,t[field],t.inlineMath!==false)};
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
// New optional resource uses a separate metadata key: no legacy values are migrated or repurposed.
export function makePoints() {return {version:1,max:4,current:4,maxLevel:1,limitHigh:true,highUsed:[]};}
export function validPoints(p) {
  return object(p)&&p.version===1&&Number.isInteger(p.max)&&p.max>=0&&p.max<=9999&&
    Number.isInteger(p.current)&&p.current>=0&&p.current<=p.max&&Number.isInteger(p.maxLevel)&&
    p.maxLevel>=1&&p.maxLevel<=9&&typeof p.limitHigh==='boolean'&&Array.isArray(p.highUsed)&&
    p.highUsed.every(n=>Number.isInteger(n)&&n>=6&&n<=9);
}
export function editPoints(metadata,fn){
  const p=metadata?.[KEYS.points];
  if(!validPoints(p)) throw new Error('incompatible');
  const next=fn(clone(p));
  if(!validPoints(next)) throw new Error('number');
  return next;
}
export function canCast(p,level) {
  return validPoints(p)&&Number.isInteger(level)&&level>=1&&level<=p.maxLevel&&p.current>=SPELL_COST[level]&&
    !(p.limitHigh&&level>=6&&p.highUsed.includes(level));
}
export function castPoints(p,level) {
  if(!canCast(p,level)) throw new Error('unavailable');
  return {...p,current:p.current-SPELL_COST[level],
    highUsed:p.limitHigh&&level>=6?[...new Set([...p.highUsed,level])]:p.highUsed};
}
export function adjustPoints(p,delta){return {...p,current:int(p.current+delta,0,p.max)};}
export function setPointsMax(p,max){max=int(max,0,9999);return {...p,max,current:Math.min(p.current,max)};}
export function restPoints(p){return {...p,current:p.max,highUsed:[]};}
export function applyPointsPreset(p,level) {
  level=int(level,1,20);const max=FULL_CASTER_POINTS[level];
  const spent=p.max-p.current;
  return {...p,max,current:Math.max(0,max-spent),maxLevel:Math.min(9,Math.ceil(level/2))};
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
