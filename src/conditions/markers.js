import {CATALOG,BY_ID} from './catalog.js';
export const MARKER_KEY='keegan.dev.condition-markers/metadata';
export const PREFIX='Condition Marker - ';
export const markerType=item=>{
 if(item?.type!=='IMAGE'||item.layer!=='ATTACHMENT'||!item.attachedTo||item.metadata?.[MARKER_KEY]?.enabled!==true)return null;
 const name=item.name?.startsWith(PREFIX)?item.name.slice(PREFIX.length):'';
 return CATALOG.find(c=>c.en===name)?.id??null;
};
export function conditionSets(items,ids){
 const sets=new Map(ids.map(id=>[id,new Set()]));
 for(const i of items){const k=markerType(i);if(k)sets.get(i.attachedTo)?.add(k);}
 return sets;
}
export function normalizeSearch(s){return String(s).toLowerCase().replace(/ё/g,'е').replace(/[-']/g,'').trim();}
export function matches(c,s){const q=normalizeSearch(s);return normalizeSearch(c.ru).includes(q)||normalizeSearch(c.en).includes(q)||c.id.includes(q);}
export function canMark(item,role,permissions,user){
 if(item?.type!=='IMAGE'||!['CHARACTER','MOUNT'].includes(item.layer))return false;
 if(role==='GM')return true;
 return role==='PLAYER'&&item.visible!==false&&permissions.includes(item.layer+'_UPDATE')&&(!permissions.includes(item.layer+'_OWNER_ONLY')||item.createdUserId===user);
}
/** Compute in the token's unrotated pixel grid, then transform exactly once.
 * Anchored upper left; square icons on screen, even for a non-square token. */
export function markerGeometry(token,index,total,dpi){
 const w=token.image.width,h=token.image.height,grid=token.grid,scale=token.scale;
 const xScale=Number(scale.x),yScale=Number(scale.y);
 if(![w,h,grid.dpi,dpi,xScale,yScale].every(v=>Number.isFinite(v)&&v>0))throw Error('Invalid token geometry');
 const cols=Math.max(5,Math.round(Math.sqrt(Math.max(25,total)*w/h)));
 const rows=Math.max(5,Math.ceil(total/cols));
 const size=Math.min(w/cols,h/rows);
 const dx=((index%cols)*size-grid.offset.x)*dpi/grid.dpi*xScale;
 const dy=(Math.floor(index/cols)*size-grid.offset.y)*dpi/grid.dpi*yScale;
 const a=token.rotation*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a);
 return {size,position:{x:token.position.x+dx*cos-dy*sin,y:token.position.y+dx*sin+dy*cos},rotation:token.rotation,scale:{x:xScale,y:yScale}};
}
export function buildMarker(buildImage,token,id,g,url){
 return buildImage({width:g.size,height:g.size,mime:'image/png',url},{dpi:token.grid.dpi,offset:{x:0,y:0}})
  .position(g.position).rotation(g.rotation).scale(g.scale).attachedTo(token.id).layer('ATTACHMENT')
  .name(PREFIX+BY_ID.get(id).en).locked(true).disableHit(false).visible(token.visible)
  .metadata({[MARKER_KEY]:{enabled:true}}).build();
}
export const markerUrl=id=>new URL('./markers/'+id+'.png',import.meta.url).href;
/** Update only known marker objects, never the character or unrelated attachments. */
export async function applyCondition(obr,buildImage,ids,key,want,check=()=>true){
 if(!BY_ID.has(key))throw Error('Unknown condition');
 const [all,role,permissions,dpi,ready]=await Promise.all([obr.scene.items.getItems(),obr.player.getRole(),obr.room.getPermissions(),obr.scene.grid.getDpi(),obr.scene.isReady()]);
 if(!ready||!check())throw Error('Scene changed');
 const tokens=ids.map(id=>all.find(i=>i.id===id));
 if(tokens.some(t=>!canMark(t,role,permissions,obr.player.id)))throw Error('No permission');
 const additions=[],deletions=[],layout=new Map();
 for(const token of tokens){
  const existing=all.filter(i=>i.attachedTo===token.id&&markerType(i));
  const matching=existing.filter(i=>markerType(i)===key);
  let kept=existing;
  if(!want){deletions.push(...matching.map(i=>i.id));kept=existing.filter(i=>markerType(i)!==key);}
  const add=want&&!matching.length,total=kept.length+(add?1:0);
  if(!add&&kept.length===existing.length)continue;
  for(let n=0;n<kept.length;n++)layout.set(kept[n].id,{geometry:markerGeometry(token,n,total,dpi),token});
  if(add)additions.push(buildMarker(buildImage,token,key,markerGeometry(token,kept.length,total,dpi),markerUrl(key)));
 }
 if(!check())throw Error('Scene changed');
 if(deletions.length)await obr.scene.items.deleteItems(deletions);
 if(!check())throw Error('Scene changed');
 if(additions.length)await obr.scene.items.addItems(additions);
 if(!check())throw Error('Scene changed');
 if(layout.size)await obr.scene.items.updateItems([...layout.keys()],draft=>{
  if(!check())throw Error('Scene changed');
  for(const item of draft){
   const info=layout.get(item.id);if(!info||!markerType(item)||item.attachedTo!==info.token.id)continue;
   const {geometry:g,token}=info;
   // Repack after add/remove. Preserve image URL, name, metadata, lock and visibility.
   // Legacy markers often copied the token grid offset; normalize it for exact placement.
   item.position=g.position;item.rotation=g.rotation;item.scale=g.scale;
   item.image.width=g.size;item.image.height=g.size;item.grid={dpi:token.grid.dpi,offset:{x:0,y:0}};
  }
 });
}
