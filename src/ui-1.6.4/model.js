import {TEXTURES} from './texture-data.js';
/** Persistent contract. Existing keys, IDs and tracker variants are intentionally unchanged. */
export const KEYS = Object.freeze({
  trackers: 'com.owl-trackers/trackers', hidden: 'com.owl-trackers/hidden',
  settings: 'com.owl-trackers/settings', points: 'com.owl-trackers/spell-points',
  hitDice: 'com.owl-trackers/hit-dice', mapOffset: 'com.owl-trackers/map-offset',
  badgeScale: 'com.owl-trackers/badge-scale', barScale: 'com.owl-trackers/bar-scale',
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
/** Solid, deliberately broad silhouettes. The central reading area is never
 * reserved for a pictogram: all values retain the original text box/font. */
export const MAP_ICONS = [
 ['heart','Сердце','Heart','12,4 8,1 4,1 1,4 0,8 1,13 5,18 12,24 19,18 23,13 24,8 23,4 20,1 16,1'],
 ['shield','Щит','Shield','12,0 23,3 23,12 21,17 17,21 12,24 7,21 3,17 1,12 1,3'],
 ['temp-shield','Временный щит','Temporary shield','12,0 24,3 22,6 23,12 21,18 16,19 12,24 8,19 3,18 1,12 2,6 0,3'],
 ['sword','Клинок','Blade','12,0 21,4 23,14 19,18 24,20 20,24 4,24 0,20 5,18 1,14 3,4'],
 ['cross','Лечение','Healing','7,0 17,0 17,5 24,5 24,19 17,19 17,24 7,24 7,19 0,19 0,5 7,5'],
 ['bolt','Молния','Lightning','9,0 24,0 20,7 24,7 15,24 0,24 4,17 0,17'],
 ['flame','Пламя','Flame','12,0 18,5 19,1 23,9 24,15 21,21 16,24 8,24 3,21 0,15 2,9 7,4 7,9'],
 ['drop','Капля','Drop','12,0 18,5 23,11 24,16 22,21 17,24 7,24 2,21 0,16 1,11 6,5'],
 ['star','Звезда','Star','12,0 16,5 23,5 21,12 24,18 17,20 12,24 7,20 0,18 3,12 1,5 8,5'],
 ['spark','Искра','Spark','12,0 17,5 24,8 21,12 24,16 17,19 12,24 7,19 0,16 3,12 0,8 7,5'],
 ['gem','Кристалл','Gem','6,1 18,1 24,7 23,15 12,24 1,15 0,7'],
 ['potion','Зелье','Potion','7,0 17,0 17,4 20,7 23,11 24,17 21,22 17,24 7,24 3,22 0,17 1,11 4,7 7,4'],
 ['coin','Монета','Coin','8,0 16,0 21,3 24,8 24,16 21,21 16,24 8,24 3,21 0,16 0,8 3,3'],
 ['bag','Сумка','Bag','4,1 20,1 17,5 22,10 24,16 22,22 17,24 7,24 2,22 0,16 2,10 7,5'],
 ['arrow','Стрела','Arrow','12,0 24,9 21,9 21,18 17,24 12,21 7,24 3,18 3,9 0,9'],
 ['target','Цель','Target','8,0 16,0 16,3 21,3 21,8 24,8 24,16 21,16 21,21 16,21 16,24 8,24 8,21 3,21 3,16 0,16 0,8 3,8 3,3 8,3'],
 ['eye','Глаз','Eye','12,2 18,4 23,9 24,12 23,15 18,20 12,22 6,20 1,15 0,12 1,9 6,4'],
 ['hourglass','Песочные часы','Hourglass','0,0 24,0 21,5 20,9 20,15 21,19 24,24 0,24 3,19 4,15 4,9 3,5'],
 ['moon','Луна','Moon','16,0 14,4 19,5 24,9 24,15 20,21 14,24 7,23 2,19 0,12 2,6 7,2'],
 ['sun','Солнце','Sun','12,0 16,3 21,2 22,7 24,12 22,17 21,22 16,21 12,24 8,21 3,22 2,17 0,12 2,7 3,2 8,3'],
 ['book','Книга','Book','1,0 10,1 12,3 14,1 23,0 24,21 15,21 12,24 9,21 0,21'],
 ['die','Кость','Die','4,0 20,0 24,4 24,20 20,24 4,24 0,20 0,4'],
 ['skull','Череп','Skull','7,0 17,0 22,4 24,9 24,16 20,19 20,24 15,24 15,22 9,22 9,24 4,24 4,19 0,16 0,9 2,4'],
 ['check','Галочка','Check','0,4 8,4 11,7 19,0 24,4 24,18 18,24 6,24 0,18'],
 ['lock','Замок','Lock','7,0 17,0 21,4 21,8 24,8 24,24 0,24 0,8 3,8 3,4'],
 ['leaf','Лист','Leaf','24,0 24,10 22,17 16,23 8,24 2,20 0,14 2,7 9,2']
].map(([id,ru,en,outline])=>({id,ru,en,outline:outline.split(' ').map(pair=>{const [x,y]=pair.split(',').map(Number);return {x,y};})}));
const ICON_BY_ID=new Map(MAP_ICONS.map(i=>[i.id,i]));
export const mapIcon=t=>ICON_BY_ID.get(t?.owlMapIcon);
export function iconChoices(variant){
 const preferred=({'value-max':['heart','temp-shield','shield','potion','bolt'],value:['shield','eye','sword','target'],counter:['shield','heart','temp-shield','potion','coin'],checkbox:['check','lock','star','eye']})[variant]??[];
 return [...preferred.map(id=>ICON_BY_ID.get(id)),...MAP_ICONS.filter(i=>!preferred.includes(i.id))];
}
const unitCircle=Array.from({length:32},(_,i)=>({x:12+12*Math.cos(i*Math.PI/16),y:12+12*Math.sin(i*Math.PI/16)}));
export function badgeOutline(icon,size=30){
 return (icon?.outline??unitCircle).map(p=>({x:p.x*size/24,y:p.y*size/24}));
}
/** Stretch the middle of a resource plate, not the motif: preserve themed caps.
 * Use the silhouette's horizontal envelope; the reading area stays rectangular. */
/** Relic resource plates: distinct silhouettes, not a stretched badge.
 * Profiles are x-monotone, so clipping from either edge stays well-defined. */
const RELIC_PROFILES={
 heart:['0,8 5,2 14,0 22,3 30,4 70,4 78,3 86,0 95,2 100,8','0,16 5,21 14,23 30,20 50,24 70,20 86,23 95,21 100,16'],
 shield:['0,3 10,0 25,3 50,0 75,3 90,0 100,3','0,16 8,21 24,20 50,24 76,20 92,21 100,16'],
 'temp-shield':['0,5 4,0 13,0 17,3 40,3 50,1 60,3 83,3 87,0 96,0 100,5','0,16 4,22 13,22 17,19 40,20 50,24 60,20 83,19 87,22 96,22 100,16'],
 sword:['0,5 9,5 9,0 16,0 16,4 89,4 100,12','0,20 9,20 9,24 16,24 16,20 89,20 100,12.1'],
 cross:['0,6 12,6 12,1 26,1 26,4 43,4 43,0 57,0 57,4 74,4 74,1 88,1 88,6 100,6','0,18 12,18 12,23 26,23 26,20 43,20 43,24 57,24 57,20 74,20 74,23 88,23 88,18 100,18'],
 bolt:['0,6 9,0 20,5 34,0 44,4 58,0 69,4 83,0 91,5 100,1','0,23 9,18 20,24 34,20 44,24 58,20 69,24 83,20 91,24 100,18'],
 flame:['0,11 6,3 12,6 19,0 31,4 43,1 57,3 69,0 81,5 88,1 94,5 100,10','0,16 6,21 18,24 30,20 50,23 70,20 82,24 94,21 100,16'],
 drop:['0,12 8,5 18,1 30,0 75,2 90,4 96,7 100,11','0,12.1 8,19 18,23 30,24 75,22 90,20 96,17 100,13'],
 star:['0,10 5,2 13,5 21,0 28,5 42,2 50,0 58,2 72,5 79,0 87,5 95,2 100,10','0,14 5,22 13,19 21,24 28,19 42,22 50,24 58,22 72,19 79,24 87,19 95,22 100,14'],
 spark:['0,12 6,3 16,0 25,4 40,4 50,0 60,4 75,4 84,0 94,3 100,12','0,12.1 6,21 16,24 25,20 40,20 50,24 60,20 75,20 84,24 94,21 100,12.1'],
 gem:['0,12 9,1 24,1 31,4 69,4 76,1 91,1 100,12','0,12.1 9,23 24,23 31,20 69,20 76,23 91,23 100,12.1'],
 potion:['0,7 7,7 7,3 13,3 13,9 20,2 31,0 76,0 91,3 98,8 100,12','0,17 7,17 7,21 13,21 13,15 20,22 31,24 76,24 91,21 98,16 100,12.1'],
 coin:['0,11 3,5 9,1 18,0 25,4 75,4 82,0 91,1 97,5 100,11','0,13 3,19 9,23 18,24 25,20 75,20 82,24 91,23 97,19 100,13'],
 bag:['0,9 5,4 10,4 13,0 21,0 25,4 75,4 79,0 87,0 90,4 95,4 100,9','0,17 6,22 20,24 32,21 68,21 80,24 94,22 100,17'],
 arrow:['0,2 8,6 16,2 21,6 82,6 82,0 100,12','0,22 8,18 16,22 21,18 82,18 82,24 100,12.1'],
 target:['0,8 5,8 5,3 11,3 11,0 19,0 19,3 30,3 70,3 81,3 81,0 89,0 89,3 95,3 95,8 100,8','0,16 5,16 5,21 11,21 11,24 19,24 19,21 30,21 70,21 81,21 81,24 89,24 89,21 95,21 95,16 100,16'],
 eye:['0,12 9,6 22,2 39,0 61,0 78,2 91,6 100,12','0,12.1 9,18 22,22 39,24 61,24 78,22 91,18 100,12.1'],
 hourglass:['0,0 13,0 20,4 35,5 65,5 80,4 87,0 100,0','0,24 13,24 20,20 35,19 65,19 80,20 87,24 100,24'],
 moon:['0,5 8,0 17,2 23,5 73,3 86,0 100,3','0,19 8,24 17,22 23,19 73,21 86,24 100,21'],
 sun:['0,12 5,3 11,6 17,0 23,4 32,1 40,4 50,0 60,4 68,1 77,4 83,0 89,6 95,3 100,12','0,12.1 5,21 11,18 17,24 23,20 32,23 40,20 50,24 60,20 68,23 77,20 83,24 89,18 95,21 100,12.1'],
 book:['0,0 15,0 36,3 50,6 64,3 85,0 100,0','0,21 15,21 36,23 50,24 64,23 85,21 100,21'],
 die:['0,7 7,0 21,0 25,3 75,3 79,0 93,0 100,7','0,17 7,24 21,24 25,21 75,21 79,24 93,24 100,17'],
 skull:['0,7 7,1 18,0 24,3 76,3 82,0 93,1 100,7','0,16 6,20 6,24 13,24 13,21 20,21 20,24 27,24 27,20 73,20 73,24 80,24 80,21 87,21 87,24 94,24 94,20 100,16'],
 check:['0,4 9,4 16,8 24,1 38,3 75,3 90,0 100,4','0,21 9,21 16,24 24,19 38,21 75,21 90,18 100,20'],
 lock:['0,8 7,8 7,4 14,0 23,0 30,4 70,4 77,0 86,0 93,4 93,8 100,8','0,22 10,24 24,22 76,22 90,24 100,22'],
 leaf:['0,12 9,4 21,0 36,3 50,1 64,4 80,0 92,3 100,12','0,12.1 9,21 21,24 36,21 50,23 64,20 80,24 92,21 100,12.1']
};
const parseProfile=path=>path.split(' ').map(pair=>{const [x,y]=pair.split(',').map(Number);return{x,y};});
export function barOutline(icon,width,height){
 const profile=RELIC_PROFILES[icon?.id];
 if(profile){
   return [...parseProfile(profile[0]),...parseProfile(profile[1]).reverse()].map(p=>({x:p.x/100*width,y:p.y/24*height}));
 }
 const cap=Math.min(width/4,height/2),rows=[];
 for(let i=0;i<=12;i++){const f=i/12,dx=cap*(1-Math.sqrt(Math.max(0,1-(2*f-1)**2)));rows.push({y:f*height,left:dx,right:width-dx});}
 return [...rows.map(r=>({x:r.left,y:r.y})),...rows.slice().reverse().map(r=>({x:r.right,y:r.y}))];
}
export const DEFAULT_BORDER_COLOR='#a18b64';
export const borderColor=t=>typeof t?.owlBorderColor==='string'&&/^#[\da-f]{6}$/i.test(t.owlBorderColor)?t.owlBorderColor:DEFAULT_BORDER_COLOR;
export function clipUnfilled(points,width,fraction){
 return clipFill(points.map(p=>({x:width-p.x,y:p.y})),width,1-fraction).map(p=>({x:width-p.x,y:p.y}));
}
export function clipFill(points,width,fraction){
 if(!(fraction>0))return [];
 if(fraction>=1)return points;
 const bound=width*fraction,out=[];
 for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length],inside=a.x<=bound,nextInside=b.x<=bound;
   if(inside)out.push(a);
   if(inside!==nextInside)out.push({x:bound,y:a.y+(b.y-a.y)*(bound-a.x)/(b.x-a.x)});
 }
 return out.length>=3?out:[];
}
/** Display-only opt-in. The actual maximum remains part of the tracker. */
export const hideResourceMax=t=>t?.variant==='value-max'&&t.owlHideMax===true;
export const resourceLabel=t=>hideResourceMax(t)?String(t.value):t.value+'/'+t.max;
export function setResourceMaxHidden(t,hidden){
 if(t?.variant!=='value-max')return t;
 const next={...t};
 if(hidden)next.owlHideMax=true;else delete next.owlHideMax;
 return next;
}
export function resourceFill(value,max){
 if(!number(value)||!number(max)||max<=0||value<=0)return {base:0,overflow:0};
 return {base:Math.min(1,value/max),overflow:value>max?Math.min(1,(value-max)/max):0};
}
export function overflowColor(color){
 const rgb=/^#[0-9a-f]{6}$/i.test(color)?[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)):[160,80,80];
 const candidates=[[113,198,214],[232,194,120]],dist=c=>c.reduce((sum,v,i)=>sum+(v-rgb[i])**2,0);
 return dist(candidates[0])>=dist(candidates[1])?'#71c6d6':'#e8c278';
}
export function shapeCSS(points,width,height){
 return 'polygon('+points.map(p=>(p.x/width*100).toFixed(3)+'% '+(p.y/height*100).toFixed(3)+'%').join(',')+')';
}
/** Quiet material cues, composed as a maximum of three clipped vector facets.
 * No bitmap, foreign URL, or texture overlays above the numeric label. */
const MATERIALS={
 metal: {ids:['shield','temp-shield','sword','arrow','lock'],light:'0,1 9,0 4,16 0,21',dark:'20,3 24,0 24,24 12,24',detail:'10,0 11.6,0 8.5,9 7,9'},
 crystal:{ids:['gem','spark','star','die'],light:'0,0 15,0 6,9 0,13',dark:'24,0 24,24 12,24 18,14',detail:'0,0 24,0 13,3 6,2'},
 glass:{ids:['potion','drop','eye'],light:'3,2 7,1 4,14 1,17',dark:'23,4 24,24 7,24 17,20',detail:'8,0 9.5,0 6,13 4.8,13'},
 leather:{ids:['bag','book'],light:'0,0 24,0 18,3 0,5',dark:'0,14 4,20 24,21 24,24 0,24',detail:'0,0 3,0 3,24 0,24'},
 organic:{ids:['heart','leaf','flame'],light:'0,0 15,0 7,6 0,12',dark:'24,6 24,24 9,24 18,17',detail:'0,1 12,1 7,3 1,6'},
 enamel:{ids:['cross','check','target','coin'],light:'0,0 24,0 24,3 0,5',dark:'0,20 24,19 24,24 0,24',detail:'0,4 3,4 3,18 0,20'},
 arcane:{ids:['bolt','sun','moon'],light:'0,0 15,0 8,5 0,10',dark:'24,5 24,24 7,24 17,19',detail:'15,0 24,0 24,4'},
 bone:{ids:['skull','hourglass'],light:'0,0 17,0 10,4 0,8',dark:'24,8 24,24 2,24 12,20',detail:'0,0 4,0 3,9 0,12'}
};
const MATERIAL_BY_ICON=new Map(Object.values(MATERIALS).flatMap(m=>m.ids.map(id=>[id,m])));
MATERIAL_BY_ICON.set('leaf',{...MATERIALS.organic,detail:'1,19 1,16 11,5 12,5'});
MATERIAL_BY_ICON.set('flame',{...MATERIALS.organic,detail:'4,9 8,5 7,16 4,20'});
MATERIAL_BY_ICON.set('temp-shield',{...MATERIALS.metal,detail:'3,2 14,0 18,1 5,4'});
MATERIAL_BY_ICON.set('coin',{...MATERIALS.enamel,detail:'1,6 3,4 3,19 1,17'});
const parseFacet=path=>path.split(' ').map(pair=>{const [x,y]=pair.split(',').map(Number);return {x,y};});
function signedArea(points){return points.reduce((sum,p,i)=>{const q=points[(i+1)%points.length];return sum+p.x*q.y-q.x*p.y;},0)/2;}
// Intersect a silhouette with a small convex facet. No decorative region can
// extend beyond the actual colored fill; max=0 never gets a texture.
function clipFacet(subject,mask){
 const sign=signedArea(mask)>=0?1:-1;let out=subject;
 for(let i=0;i<mask.length&&out.length;i++){
   const a=mask[i],b=mask[(i+1)%mask.length],cross=p=>sign*((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x));
   const next=[];
   for(let j=0;j<out.length;j++){
    const p=out[j],q=out[(j+1)%out.length],u=cross(p),v=cross(q),inside=u>=-1e-8,after=v>=-1e-8;
    if(inside)next.push(p);
    if(inside!==after){const f=u/(u-v);next.push({x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f});}
   }
   out=next;
 }
 return out.length>=3&&Math.abs(signedArea(out))>.08?out:[];
}
export function textureTint(color,light,amount){
 const valid=/^#[0-9a-f]{6}$/i.test(color)?color:'#667085',target=light?255:0;
 return '#'+[1,3,5].map(i=>{const c=parseInt(valid.slice(i,i+2),16);return Math.round(c+(target-c)*amount).toString(16).padStart(2,'0');}).join('');
}
export function textureFacets(icon,outline,width,height,color,bar=false){
 const material=icon&&MATERIAL_BY_ICON.get(icon.id);
 if(!material||outline.length<3||!(width>0&&height>0))return [];
 const edge=bar?Math.min(width/2,height*1.35):width;
 const masks=[
  {path:material.light,light:true,amount:.29,opacity:.66,side:'left'},
  {path:material.dark,light:false,amount:.30,opacity:.61,side:'right'},
  {path:material.detail,light:true,amount:.38,opacity:.42,side:'left'}
 ];
 return masks.flatMap((f,index)=>{
   const mask=parseFacet(f.path).map(p=>({x:(bar&&f.side==='right'?width-edge:0)+p.x*edge/24,y:p.y*height/24}));
   const points=clipFacet(outline,mask);
   return points.length?[{index,points,color:textureTint(color,f.light,f.amount),opacity:f.opacity}]:[];
 });
}
/** Shared placement for native image overlays and the offline picker.
 * Resource strips occupy only their filled, straight central band. Keeping
 * the caps clear avoids any alpha spilling over the shape or black section. */
export function retroTexture(icon,width,height,bar=false,fraction=1){
 if(!icon||!TEXTURES[icon.id]||!(width>0&&height>0)||!(fraction>0))return null;
 const kind=bar?'bar':'badge',pixelWidth=bar?112:48,pixelHeight=bar?26:48;
 return {kind,id:icon.id,filename:icon.id+'-'+kind+'.png',url:TEXTURES[icon.id][kind],x:0,y:0,width,height,pixelWidth,pixelHeight};
}
export function relicOrnaments(icon,width,height){
 if(!icon||width<80)return [];
 const size=Math.min(height*.21,width*.025);
 return [.09,.91].map(f=>{const x=width*f,y=height/2;return [{x,y:y-size*1.35},{x:x+size,y},{x,y:y+size*1.35},{x:x-size,y}];});
}
function relicSVG({icon,color,border=DEFAULT_BORDER_COLOR,variant='value',value=1,max=1,label='',width,height}){
 const bar=variant==='value-max',w=width??(bar?112:32),h=height??(bar?26:32);
 const outline=bar?barOutline(icon,w,h):badgeOutline(icon,w),points=p=>p.map(q=>q.x.toFixed(3)+','+q.y.toFixed(3)).join(' ');
 const polygon=(p,fill,extra='')=>p.length?'<polygon points="'+points(p)+'" fill="'+fill+'" '+extra+'/>':'';
 const fill=bar?resourceFill(value,max):{base:1,overflow:0};
 let content=polygon(outline,bar?'#000000':color);
 if(bar){content+=polygon(clipFill(outline,w,fill.base),color);content+=polygon(clipFill(outline,w,fill.overflow),overflowColor(color));}
 const t=retroTexture(icon,w,h,bar,fill.base);
 if(t)content+='<image href="'+t.url+'" x="0" y="0" width="'+w+'" height="'+h+'" preserveAspectRatio="none"/>';
 if(bar&&fill.base<1)content+=polygon(clipUnfilled(outline,w,fill.base),'#000000');
 content+=polygon(outline,'none','stroke="'+border+'" stroke-width="1" stroke-linejoin="round" vector-effect="non-scaling-stroke"');
 if(bar)content+=relicOrnaments(icon,w,h).map(p=>polygon(p,'none','stroke="'+border+'" stroke-width=".65" vector-effect="non-scaling-stroke"')).join('');
 if(label)content+='<text x="'+w/2+'" y="'+(h/2+(bar?5:6))+'" text-anchor="middle" font-family="sans-serif" font-size="'+(bar?16:18)+'" font-weight="600" fill="white" stroke="#10151c" stroke-width=".65" paint-order="stroke">'+label+'</text>';
 return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none">'+content+'</svg>');
}
export function iconURL(icon,color='#4064a4',variant='value',border=DEFAULT_BORDER_COLOR,hideMax=false){
 return relicSVG({icon,color,border,variant,value:8,max:12,label:variant==='value-max'?(hideMax?'8':'8/12'):variant==='checkbox'?'✓':'17',width:variant==='value-max'?112:32,height:variant==='value-max'?32:32});
}
export function menuPlateURL(t){
 const bar=t.variant==='value-max';
 return relicSVG({icon:mapIcon(t),color:trackerColor(t),border:borderColor(t),variant:t.variant,value:bar?t.value:1,max:bar?t.max:1,width:bar?112:32,height:bar?26:32});
}
/** Local, personal preference: never writes character or room metadata. */
export const MENU_WIDTH_KEY='owl-trackers-menu-width';
export const MENU_WIDTH_MIN=240,MENU_WIDTH_MAX=600;
export const PLAYER_MENU_WIDTH_KEY='com.owl-trackers/menu-width';
let sharedMenuWidth;
export function applySharedMenuWidth(metadata){
 const v=metadata?.[PLAYER_MENU_WIDTH_KEY];
 if(v!=='auto'&&(!number(v)||v<MENU_WIDTH_MIN||v>MENU_WIDTH_MAX))return false;
 const next=v==='auto'?null:Math.round(v),before=getMenuWidth();
 sharedMenuWidth=next;
 try{globalThis.localStorage?.setItem(MENU_WIDTH_KEY,next??'auto');}catch{}
 return before!==next;
}

export function getMenuWidth(storage){
 if(storage===undefined&&sharedMenuWidth!==undefined)return sharedMenuWidth;
 try{const raw=(storage??globalThis.localStorage)?.getItem(MENU_WIDTH_KEY);if(raw==null||raw==='auto')return null;const n=Number(raw);return Number.isFinite(n)&&n>=MENU_WIDTH_MIN&&n<=MENU_WIDTH_MAX?Math.round(n):null;}catch{return null;}
}
export function setMenuWidth(value,storage){
 const n=value===null||value==='auto'?null:Number(value);
 if(n!==null&&(!Number.isFinite(n)||String(value).trim()===''))return false;
 const next=n===null?null:Math.min(MENU_WIDTH_MAX,Math.max(MENU_WIDTH_MIN,Math.round(n)));
 if(storage===undefined)sharedMenuWidth=next;
 try{const target=storage??globalThis.localStorage;if(!target)return storage===undefined;
  target.setItem(MENU_WIDTH_KEY,next??'auto');return true;
 }catch{return storage===undefined;}
}
export function resolveMenuWidth(split,preference=getMenuWidth(),viewportLimit=MENU_WIDTH_MAX){
 return Math.max(180,Math.min(viewportLimit,preference??(split?350:280)));
}
export function tokenMapOffset(metadata){
 const v=metadata?.[KEYS.mapOffset];
 return number(v)?Math.max(-200,Math.min(200,v)):0;
}
export const MAP_SCALE_MIN=50,MAP_SCALE_MAX=200;
export function normalizeMapScale(value){
 return number(value)?Math.min(MAP_SCALE_MAX,Math.max(MAP_SCALE_MIN,Math.round(value))):100;
}
export function tokenMapScale(metadata,kind){
 return normalizeMapScale(metadata?.[kind==='bar'?KEYS.barScale:KEYS.badgeScale]);
}
/** Pack in menu order, then anchor the *bottom* of the block at y. This is
 * top-to-bottom for both above and below placement, not elevation-inverted. */
export function planMapRows(raw,{x,y,width,barHeight,hidden=false,badgeScale=100,barScale=100}){
 const entries=mapTrackers(raw),bs=normalizeMapScale(badgeScale)/100,rs=normalizeMapScale(barScale)/100;
 const diameter=30*bs,spacing=32*bs,columns=Math.max(1,Math.floor(width/spacing));
 const rows=[];let badges=0,bars=0;
 let row=null;
 const addBadge=(tracker,kind='badge')=>{
   if(!row||row.entries.length>=columns){row={height:spacing,entries:[]};rows.push(row);}
   row.entries.push({kind,tracker,index:kind==='badge'?badges++:null,scale:bs,width:diameter,height:diameter,
     x:diameter>width?x:x+2*bs-width/2+row.entries.length*spacing+15*bs});
 };
 for(const tracker of entries){
   if(tracker.variant==='value-max'){
     row=null;const height=barHeight*rs;
     rows.push({height,entries:[{kind:'bar',tracker,index:bars++,x,height,width:Math.max(1,width-4)*rs,scale:rs}]});
   }else addBadge(tracker);
 }
 if(hidden)addBadge(null,'hidden');
 let top=y-rows.reduce((total,row)=>total+row.height,0);
 return rows.flatMap(row=>{
   top+=row.height;
   return row.entries.map(entry=>({...entry,y:entry.kind==='bar'?top:top-17*bs}));
 });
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
