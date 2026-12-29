import { planMapRows,mapTrackers,displayedTrackers,mapIcon,tokenMapOffset,tokenMapScale,badgeOutline,barOutline,clipFill,resourceFill,overflowColor,trackerColor,textureFacets,retroTexture,borderColor,clipUnfilled,relicOrnaments,resourceLabel } from '../src/ui-1.6.4/model.js';import { registerMenus } from '../src/ui-1.6.4/menu.js';import{A as e,D as t,M as n,O as r,a as i,i as a,j as o,k as s,o as c,r as l,t as u}from"./defaultTrackersState-BycAaM41.js";import{n as d}from"./colorHelpers-BtQnmOza.js";function f(e){return e.type===`IMAGE`}function p(e,t){return Math.round(e/t)*t}function m(e,t){return Math.floor(e/t)*t}function h(e){return Math.PI/180*e}function g(e,t,n){return e*(1-n)+t*n}var _=class{static magnitudeSquared(e){return e.x*e.x+e.y*e.y}static magnitude(e){let t=Math.sqrt(this.magnitudeSquared(e));return isNaN(t)?0:t}static normalize(e){let t=this.magnitude(e);return t===0?{x:0,y:0}:this.divide(e,t)}static dot(e,t){return e.x*t.x+e.y*t.y}static subtract(e,t){return typeof t==`number`?{x:e.x-t,y:e.y-t}:{x:e.x-t.x,y:e.y-t.y}}static add(e,t){return typeof t==`number`?{x:e.x+t,y:e.y+t}:{x:e.x+t.x,y:e.y+t.y}}static multiply(e,t){return typeof t==`number`?{x:e.x*t,y:e.y*t}:{x:e.x*t.x,y:e.y*t.y}}static divide(e,t){return typeof t==`number`?{x:e.x/t,y:e.y/t}:{x:e.x/t.x,y:e.y/t.y}}static rotate(e,t,n){let r=Math.cos(h(n)),i=Math.sin(h(n)),a=this.subtract(e,t);return{x:t.x+r*a.x-i*a.y,y:t.y+i*a.x+r*a.y}}static min(e,t){return typeof t==`number`?{x:Math.min(e.x,t),y:Math.min(e.y,t)}:{x:Math.min(e.x,t.x),y:Math.min(e.y,t.y)}}static componentMin(e){return e.x<e.y?e.x:e.y}static max(e,t){return typeof t==`number`?{x:Math.max(e.x,t),y:Math.max(e.y,t)}:{x:Math.max(e.x,t.x),y:Math.max(e.y,t.y)}}static componentMax(e){return e.x>e.y?e.x:e.y}static roundTo(e,t){return{x:p(e.x,t.x),y:p(e.y,t.y)}}static floorTo(e,t){return{x:m(e.x,t.x),y:m(e.y,t.y)}}static sign(e){return{x:Math.sign(e.x),y:Math.sign(e.y)}}static abs(e){return{x:Math.abs(e.x),y:Math.abs(e.y)}}static pow(e,t){return typeof t==`number`?{x:e.x**+t,y:e.y**+t}:{x:e.x**+t.x,y:e.y**+t.y}}static clamp(e,t,n){return{x:Math.min(Math.max(e.x,t),n),y:Math.min(Math.max(e.y,t),n)}}static boundingBox(e){let t=2**53-1,n=-(2**53-1),r=2**53-1,i=-(2**53-1);for(let a of e)t=a.x<t?a.x:t,n=a.x>n?a.x:n,r=a.y<r?a.y:r,i=a.y>i?a.y:i;let a=n-t,o=i-r,s={x:(t+n)/2,y:(r+i)/2};return{min:{x:t,y:r},max:{x:n,y:i},width:a,height:o,center:s}}static pointInPolygon(e,t){let n=this.boundingBox(t);if(e.x<n.min.x||e.x>n.max.x||e.y<n.min.y||e.y>n.max.y)return!1;let r=!1;for(let n=0,i=t.length-1;n<t.length;i=n++)t[n].y>e.y!=t[i].y>e.y&&e.x<(t[i].x-t[n].x)*(e.y-t[n].y)/(t[i].y-t[n].y)+t[n].x&&(r=!r);return r}static compare(e,t,n){return this.magnitudeSquared(this.subtract(e,t))<n*n}static distance(e,t){return this.magnitude(this.subtract(e,t))}static lerp(e,t,n){return{x:g(e.x,t.x,n),y:g(e.y,t.y,n)}}static centroid(e){let t={x:0,y:0};for(let n of e)t.x+=n.x,t.y+=n.y;return e.length>0&&(t={x:t.x/e.length,y:t.y/e.length}),t}};function ee(e,t,n=0){return e<=0?0:e>=t?1:n===0?e/t:Math.ceil(e/t*n)/n}function v(e,t,n,r=1,i=6){if(n*2>t&&(n=t*.5),r>=1)return[{x:n,y:0},{x:e-n,y:0},...y({x:e-n,y:n},n,Math.PI*.5,-Math.PI*.5,i),...y({x:e-n,y:t-n},n,0,-Math.PI*.5,i),{x:e-n,y:t},{x:0+n,y:t},...y({x:n,y:t-n},n,-Math.PI*.5,-Math.PI*.5,i),...y({x:n,y:n},n,-Math.PI,-Math.PI*.5,i)];let a=r*e;if(a<n){let e=Math.acos((n-a)/n);return[...y({x:n,y:t-n},n,Math.PI+e,-e,i),...y({x:n,y:n},n,Math.PI,-e,i)]}let o=e-a;if(o<n){let r=Math.acos((n-o)/n);return[{x:n,y:0},{x:e-n,y:0},...y({x:e-n,y:n},n,Math.PI*.5,-Math.PI*.5+r,i),...y({x:e-n,y:t-n},n,-r,-Math.PI*.5+r,i),{x:e-n,y:t},{x:n,y:t},...y({x:n,y:t-n},n,-Math.PI*.5,-Math.PI*.5,i),...y({x:n,y:n},n,-Math.PI,-Math.PI*.5,i)]}return[{x:n,y:0},{x:a,y:0},{x:a,y:t},{x:n,y:t},...y({x:n,y:t-n},n,-Math.PI*.5,-Math.PI*.5,i),...y({x:n,y:n},n,-Math.PI,-Math.PI*.5,i)]}function y(e,t,n,r,i){i--;let a=[],o=r/i,s=n;for(let n=0;n<=i;n++)a.push({x:e.x+t*Math.cos(s),y:e.y-t*Math.sin(s)}),s+=o;return a}function b(e,t){let n={x:0,y:0};return n=_.add(n,_.multiply({x:e.image.width,y:e.image.height},.5)),n=_.subtract(n,e.grid.offset),n=_.multiply(n,t/e.grid.dpi),n=_.multiply(n,e.scale),n=_.rotate(n,{x:0,y:0},e.rotation),n=_.add(n,e.position),n}var x=`Roboto, sans-serif`,S=!0,C=.7,w=[`ROTATION`,`VISIBLE`,`COPY`,`SCALE`],T=-1.2,te=22,ne=15,re=32;function plate(token,id,position,points,color,opacity,zOrder=0){
 return s().fillColor(color).fillOpacity(opacity).strokeWidth(0).strokeOpacity(0)
  .position(position).attachedTo(token.id).layer('ATTACHMENT').zIndex(Date.now()+zOrder).disableAutoZIndex(true).locked(true).id(id)
  .visible(token.visible).disableAttachmentBehavior(w).disableHit(S).tension(0).closed(true).points(points).build();
}
const frameId=(tokenId,index,kind)=>`${tokenId}-${index}-owl-frame-${kind}`;
function frame(token,id,position,points,color,width=1,zOrder=12){
 return s().fillOpacity(0).strokeColor(color).strokeOpacity(.95).strokeWidth(width)
  .position(position).attachedTo(token.id).layer('ATTACHMENT').locked(true).id(id)
  .visible(token.visible).disableAttachmentBehavior(w).disableHit(S).tension(0).closed(true).points(points)
  .zIndex(Date.now()+zOrder).disableAutoZIndex(true).build();
}
const textureId=(tokenId,index,kind,part)=>`${tokenId}-${index}-owl-texture-${kind}-${part}`;
function textureItems(token,index,kind,icon,outline,width,height,color,position,bar=false,zOrder=1){
 return textureFacets(icon,outline,width,height,color,bar).map(f=>
   plate(token,textureId(token.id,index,kind,f.index),position,f.points,f.color,f.opacity*.65,zOrder+f.index));
}
function retroItem(token,index,kind,icon,width,height,position,dpi,bar=false,fraction=1,zOrder=5){
 const t=retroTexture(icon,width,height,bar,fraction);
 if(!t)return [];
 const image={width:t.pixelWidth,height:t.pixelHeight,mime:'image/png',url:new URL('../src/ui-1.6.4/textures/'+t.filename,import.meta.url).href};
 const grid={offset:{x:t.pixelWidth/2,y:t.pixelHeight/2},dpi};
 return [e(image,grid).position({x:position.x+t.x+t.width/2,y:position.y+t.y+t.height/2})
  .scale({x:t.width/t.pixelWidth,y:t.height/t.pixelHeight})
  .attachedTo(token.id).layer('ATTACHMENT').locked(true).disableHit(S).disableAttachmentBehavior(w)
  .visible(token.visible).id(textureId(token.id,index,kind,3)).zIndex(Date.now()+zOrder).disableAutoZIndex(true).build()];
}
function ie(token,tracker,at,index,dpi,scale=1){
 const icon=mapIcon(tracker),color=trackerColor(tracker),size=30*scale,half=size/2,pos={x:at.x-half,y:at.y-half};
 const background=icon?plate(token,A(token.id,index),pos,badgeOutline(icon,size),color,C):
  o().width(size).height(size).shapeType('CIRCLE').fillColor(color).fillOpacity(C).strokeColor(borderColor(tracker)).strokeOpacity(.95).strokeWidth(scale).position(at)
   .attachedTo(token.id).layer('ATTACHMENT').locked(true).id(A(token.id,index)).visible(token.visible).disableAttachmentBehavior(w).disableHit(S).build();
 const label=tracker.variant==='checkbox'?(tracker.checked?'✓':'◯'):String(tracker.value);
 const text=n().position({x:pos.x,y:pos.y+(T+(tracker.variant==='checkbox'?3:0))*scale})
  .plainText(label.length>5?Number.isFinite(tracker.value)?Number(tracker.value).toPrecision(2):label.slice(0,5):label)
  .textAlign('CENTER').textAlignVertical('MIDDLE').fontSize((label.length<=2?te:label.length===3?ne:11)*scale)
  .fontFamily(x).textType('PLAIN').height(re*scale).width(size).fontWeight(400).strokeColor('#10141b').strokeOpacity(.65).strokeWidth(.55*scale)
  .attachedTo(token.id).layer('TEXT').locked(true).id(j(token.id,index)).visible(token.visible).disableAttachmentBehavior(w).disableHit(S).build();
 return [background,...retroItem(token,index,"badge",icon,size,size,pos,dpi,false,1,1),
  ...(icon?[frame(token,frameId(token.id,index,"badge"),pos,badgeOutline(icon,size),borderColor(tracker),scale)]:[]),text];
}
function ae(token,dpi,at,color,urlValue,imageId,circleId,scale=1){
 const size=30*scale;
 const background=o().width(size).height(size).shapeType('CIRCLE').fillColor(color).fillOpacity(C).strokeColor(color).strokeOpacity(.5).strokeWidth(0).position(at)
  .attachedTo(token.id).layer('ATTACHMENT').locked(true).id(circleId).visible(token.visible).disableAttachmentBehavior(w).disableHit(S).build();
 const image={width:150,height:150,mime:'image/png',url:urlValue},imageDpi=dpi*150/(24*scale);
 return [background,e(image,{offset:{x:dpi/2,y:dpi/2},dpi:imageDpi}).position(at).attachedTo(token.id).locked(true).id(imageId).layer('NOTE').disableHit(S).visible(token.visible).disableAttachmentBehavior(w).build()];
}
function oe(token,bounds,tracker,at,index,reduced=false,dpi=100,scale=1){
 const height=(reduced?16:20)*scale,width=Math.max(1,bounds.width-4)*scale,position={x:at.x-width/2,y:at.y-height};
 const icon=mapIcon(tracker),outline=barOutline(icon,width,height),fill=resourceFill(tracker.value,tracker.max),color=trackerColor(tracker);
 const items=[plate(token,M(token.id,index),position,outline,'black',1)];
 const base=clipFill(outline,width,fill.base);if(base.length)items.push(plate(token,N(token.id,index),position,base,color,.95,1));
 const over=clipFill(outline,width,fill.overflow),accent=overflowColor(color);if(over.length)items.push(plate(token,overflowId(token.id,index),position,over,accent,1,2));
 items.push(...retroItem(token,index,"base",icon,width,height,position,dpi,true,fill.base,3));
 if(icon&&fill.base>0&&fill.base<1){const empty=clipUnfilled(outline,width,fill.base);if(empty.length)items.push(plate(token,frameId(token.id,index,"empty"),position,empty,'black',1,5));}
 items.push(frame(token,frameId(token.id,index,"bar"),position,outline,borderColor(tracker),1.1*scale));
 for(const [part,points] of relicOrnaments(icon,width,height).entries())items.push(frame(token,frameId(token.id,index,"ornament"+part),position,points,borderColor(tracker),.65*scale,13));
 items.push(n().position({x:position.x,y:position.y+(T-5.3-(reduced?-.8:0))*scale})
  .plainText(resourceLabel(tracker)).textAlign('CENTER').textAlignVertical('MIDDLE').fontSize((reduced?18:22)*scale)
  .fontFamily(x).textType('PLAIN').height((reduced?24:28)*scale).width(width).fontWeight(400).strokeColor('#10141b').strokeOpacity(.7).strokeWidth(.6*scale)
  .attachedTo(token.id).fillOpacity(1).layer('TEXT').locked(true).id(P(token.id,index)).visible(token.visible).disableAttachmentBehavior(w).disableHit(S).build());
 return items;
}
// Hidden player view preserves anonymous resource bars with proportionate geometry.
function se(token,bounds,tracker,at,segments=0,index,scale=1){
 const width=Math.max(1,bounds.width-4)*scale,height=12*scale,position={x:at.x-width/2,y:at.y-height};
 const outline=barOutline(null,width,height),fill=resourceFill(tracker.value,tracker.max);
 const portion=segments>0?Math.ceil(fill.base*segments)/segments:fill.base;
 const result=[plate(token,M(token.id,index),position,outline,'black',.8)];
 const base=clipFill(outline,width,portion);if(base.length)result.push(plate(token,N(token.id,index),position,base,trackerColor(tracker),.95,1));
 return result;
}
var A=(e,t)=>`${e}-${t}-bubble-bg`,j=(e,t)=>`${e}-${t}-bubble-text`,ce=(e,t)=>`${e}-${t}-img-bg`,le=(e,t)=>`${e}-${t}-img`,M=(e,t)=>`${e}-${t}-bar-bg`,N=(e,t)=>`${e}-${t}-bar-fill`,P=(e,t)=>`${e}-${t}-bar-text`;function F(e,t){return[A(e,t),j(e,t)]}function I(e,t){return[ce(e,t),le(e,t)]}function L(e,t){return[M(e,t),N(e,t),P(e,t),overflowId(e,t)]}var ue=class{origin;bounds;barCount;barHeight;aboveToken;rowIndex=0;columnIndex=0;constructor(e,t,n,r,i=!1){this.origin=e,this.bounds=t,this.barCount=n,this.barHeight=r,this.aboveToken=i}getNew(){(this.rowIndex+1)*32>this.bounds.width&&(this.aboveToken?this.columnIndex--:this.columnIndex++,this.rowIndex=0);let e={x:this.origin.x+2-this.bounds.width/2+this.rowIndex*32+15,y:this.origin.y-(this.aboveToken?-17:17)-this.columnIndex*32-(this.aboveToken?0:this.barCount*this.barHeight)+this.bounds.height/2};return this.rowIndex++,e}},R=[],z=[],B=[],V=!1,H,U=0,W=!1,G=!1,K=!0,q=new Map,J=!1,Y=1e3;let mapEpoch=0,unknownCleanup=false;const overlayIds=new Map(),affected=new Set();
function discardMap(){B.length=0;z.length=0;affected.clear();unknownCleanup=false;}
async function de(){
 r.scene.onReadyChange(async ready=>{
  mapEpoch++;overlayIds.clear();R=[];J=false;
  if(ready){await X();await Z();await fe();const epoch=mapEpoch;setTimeout(()=>{if(epoch===mapEpoch&&!J){J=true;Z()}},Y);}
 });
 if(await r.scene.isReady()){await X();await Z();await fe();const epoch=mapEpoch;setTimeout(()=>{if(epoch===mapEpoch&&!J){J=true;Z()}},Y);}
}
async function X(e){e===void 0&&(e=await r.room.getMetadata());let n=l.partial().safeParse(e[t(`settings`)]),i={...u,...n.data},a=i.verticalOffset!==U||i.trackersAboveToken!==W||i.barHeightIsReduced!==G||i.segmentsEnabled!==K;U=i.verticalOffset,W=i.trackersAboveToken,G=i.barHeightIsReduced,K=i.segmentsEnabled;let o=!1,s=i.segmentSettings;s.length!==q.size&&(o=!0);for(let e of s)q.has(e[0])&&q.get(e[0])===e[1]||(o=!0);return q=new Map(s),a||o}let mapChain=Promise.resolve();
function queueMap(work){
 const epoch=mapEpoch;
 mapChain=mapChain.then(async()=>{if(epoch===mapEpoch)await work(epoch);}).catch(error=>{
  console.warn("Owl Trackers overlay update",error);discardMap();overlayIds.clear();R=[];
 });
 return mapChain;
}
async function commitMap(epoch){
 if(epoch!==mapEpoch){discardMap();return;}
 if(B.length){
  let ids=[...new Set(B)];
  // Compatibility cleanup can enumerate many possible old IDs. For new
  // tokens/initial mount, check once and delete only IDs actually present.
  // Normal value edits still use the cached exact IDs and need no read.
  if(unknownCleanup)try{
   const existing=await r.scene.local.getItems();
   if(Array.isArray(existing)){const present=new Set(existing.map(i=>i.id));ids=ids.filter(id=>present.has(id));}
  }catch(error){console.warn("Owl Trackers compatibility cleanup",error);}
  if(epoch!==mapEpoch){discardMap();return;}
  if(ids.length)await r.scene.local.deleteItems(ids);
 }
 if(epoch!==mapEpoch){discardMap();return;}
 if(z.length)await ve(z);
 if(epoch!==mapEpoch){discardMap();return;}
 // Record only objects created by this renderer; never touch another extension's overlays.
 const next=new Map([...affected].map(id=>[id,new Set()]));
 for(const item of z)next.get(item.attachedTo)?.add(item.id);
 const active=new Set(R.map(i=>i.id));
 for(const [id,ids] of next)if(active.has(id))overlayIds.set(id,ids);else overlayIds.delete(id);
 discardMap();
}
function Z(){return queueMap(drawAll)}
async function drawAll(epoch){
 const items=await r.scene.items.getItems(e=>(e.layer===`CHARACTER`||e.layer===`MOUNT`)&&f(e));
 const role=await r.player.getRole(),dpi=await r.scene.grid.getDpi();
 if(epoch!==mapEpoch)return;
 for(const old of R)if(!items.some(i=>i.id===old.id))ge(old.id);
 R=items;for(const item of items)me(item,role,dpi);
 await commitMap(epoch);
}async function fe(){if(!V){V=!0,H=await r.player.getRole();let e=r.player.onChange(e=>{e.role!==H&&(Z(),H=e.role)}),t=r.room.onMetadataChange(async e=>{await X(e)&&Z()}),n=r.scene.items.onChange(e=>{queueMap(async(epoch)=>{
 let tokens=e.filter(n=>(n.layer===`CHARACTER`||n.layer===`MOUNT`)&&f(n));
 let changed=pe(tokens);R=tokens;if(!changed.length&&!B.length)return;
 let role=await r.player.getRole(),dpi=await r.scene.grid.getDpi();
 if(epoch!==mapEpoch){discardMap();return;}
 for(const item of changed)me(item,role,dpi);
 await commitMap(epoch);
})}),i=r.scene.onReadyChange(r=>{r||(e(),t(),n(),i(),V=!1)})}}function pe(items){
 const prev=new Map(R.map(i=>[i.id,i]));const changed=[];
 const signature=i=>JSON.stringify([i.scale,i.grid,i.rotation,i.image?.width,i.image?.height,i.visible,i.metadata[t(`trackers`)],i.metadata[t(`hidden`)],tokenMapOffset(i.metadata),tokenMapScale(i.metadata,"badge"),tokenMapScale(i.metadata,"bar")]);
 for(const item of items){const old=prev.get(item.id);if(!old||signature(old)!==signature(item))changed.push(item);prev.delete(item.id);}
 for(const id of prev.keys())ge(id);
 return changed;
}const iconId=(id,index,part)=>`${id}-owl-icon-${index}-${part}`; // clean up 1.5.6 overlays
const overflowId=(id,index)=>`${id}-${index}-bar-overflow`;
function me(e,t,n){ge(e.id);const extraOffset=tokenMapOffset(e.metadata)*n/100,badgeScale=tokenMapScale(e.metadata,"badge"),barScale=tokenMapScale(e.metadata,"bar");let r=displayedTrackers(e.metadata);let o=i(e);t===`GM`&&r.length===0&&!o||t===`PLAYER`&&r.length===0||t===`PLAYER`&&o&&!K?ge(e.id):t===`PLAYER`&&o?(console.log(`Experimental limited view being displayed`),s()):c();function s(){let t=he(e,n);t.width=Math.abs(t.width),t.height=Math.abs(t.height);let i={width:Math.max(t.width,n),height:Math.max(t.height,n)},a=b(e,n);W&&(a.y-=i.height);let o=[...q.keys()],s=mapTrackers(r).filter(e=>e.name!==void 0&&o.includes(e.name)&&e.variant===`value-max`);s.map((t,n)=>{t.name!==void 0&&q.has(t.name)&&z.push(...se(e,i,t,{x:a.x,y:a.y-(s.length-1-n)*12*barScale/100+i.height/2-U-extraOffset},q.get(t.name),n,barScale/100))});}function c(){
  let t=he(e,n);t.width=Math.abs(t.width);t.height=Math.abs(t.height);
  let i={width:Math.max(t.width,n),height:Math.max(t.height,n)},a=b(e,n);
  const rows=planMapRows(r,{x:a.x,y:a.y+(W?-i.height/2:i.height/2)-U-extraOffset,width:i.width,barHeight:G?16:20,hidden:o,badgeScale,barScale});
  for(const [index,entry] of rows.entries()){
    const at={x:entry.x,y:entry.y};
    if(entry.kind==='bar')z.push(...oe(e,i,entry.tracker,at,entry.index,G,n,entry.scale));
    else if(entry.kind==='badge')z.push(...ie(e,entry.tracker,{...at},entry.index,n,entry.scale));
    else if(entry.kind==='hidden')z.push(...ae(e,n,at,`black`,new URL(`../src/assets/visibility_off.png`,import.meta.url).href,le(e.id,`hide`),ce(e.id,`hide`),entry.scale));
  }
}}var he=(e,t)=>{let n=t/e.grid.dpi;return{width:e.image.width*n*e.scale.x,height:e.image.height*n*e.scale.y}};function ge(e){if(affected.has(e))return;affected.add(e);const known=overlayIds.get(e);if(known){B.push(...known);return;}unknownCleanup=true;for(let t=0;t<12;t++)B.push(...L(e,t));_e(e),Q(e)}function _e(e){for(let t=0;t<12;t++)B.push(...F(e,t))}function Q(e){B.push(...I(e,`hide`));for(let index=0;index<12;index++){for(const kind of ["badge","bar","empty","ornament0","ornament1"])B.push(frameId(e,index,kind));for(let part=0;part<5;part++)B.push(iconId(e,index,part));for(const kind of ["badge","base","overflow"])for(let part=0;part<4;part++)B.push(textureId(e,index,kind,part));}}var $=100;async function ve(e){for(let t=0;t<Math.ceil(e.length/$);t++)await r.scene.local.addItems(e.slice(t*$,(t+1)*$))}r.onReady(async()=>{registerMenus(r);de()});
