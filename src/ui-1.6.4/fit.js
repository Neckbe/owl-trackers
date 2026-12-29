import {resolveMenuWidth,MENU_WIDTH_MAX,MENU_WIDTH_KEY,getMenuWidth} from './model.js';
/** Owlbear embeds cannot resize, but named popovers can. Measure intrinsic content,
 * cap only to available viewport, serialize updates and ignore identical dimensions. */
export function fitPopover(obr,root,id,{padding=2,min=90,max=850,manageWidth=false}={}){
 if(typeof ResizeObserver==='undefined'||!root||!obr.popover?.setHeight)return ()=>{};
 let disposed=false,running=false,queued=false,last=-1,lastWidth=0,limit=max,limitWidth=MENU_WIDTH_MAX;
 const measure=()=>Math.min(limit,Math.max(min,Math.ceil(root.getBoundingClientRect().height+padding)));
 async function resize(){
  if(disposed||running){queued=true;return;}
  running=true;
  try{
   do{
    queued=false;
    const h=measure();
    if(h!==last){await obr.popover.setHeight(id,h);last=h;}
    if(manageWidth){
     const width=resolveMenuWidth(!!root.querySelector('.game-layout.split'),undefined,limitWidth);
     if(lastWidth!==width){await obr.popover.setWidth(id,width);lastWidth=width;queued=true;}
    }
   }while(queued&&!disposed);
  }catch(error){console.warn('Owl Trackers popover size:',error);}
  finally{running=false;}
 }
 let raf=0;
 const schedule=()=>{if(disposed||raf)return;raf=requestAnimationFrame(()=>{raf=0;void resize();});};
 const observer=new ResizeObserver(schedule);observer.observe(root);
 const storageChanged=e=>{if(e.key===MENU_WIDTH_KEY)schedule();};globalThis.window?.addEventListener?.('storage',storageChanged);
 Promise.allSettled([obr.viewport?.getHeight?.(),obr.viewport?.getWidth?.()]).then(([height,width])=>{
  if(height.status==='fulfilled'&&Number.isFinite(height.value))limit=Math.max(min,Math.min(max,height.value-60));
  if(width.status==='fulfilled'&&Number.isFinite(width.value))limitWidth=Math.max(210,Math.min(MENU_WIDTH_MAX,width.value-32));
  schedule();
 });
 schedule();
 const stop=()=>{disposed=true;observer.disconnect();globalThis.window?.removeEventListener?.('storage',storageChanged);cancelAnimationFrame(raf);};stop.refresh=schedule;return stop;
}

/** In a native hover iframe, do not try to resize the parent. Show a large-window
 * escape hatch only when the actual content is taller than the available embed.
 * The scrollbar stays accessible for keyboard/mouse users on very small screens. */
export function watchHoverOverflow(root,available=()=>window.innerHeight,Resize=globalThis.ResizeObserver){
 if(!root||typeof Resize!=='function')return ()=>{};
 let frame=0,stopped=false;
 const update=()=>{
  const limit=Number(available());
  if(!Number.isFinite(limit)||limit<=0)return;
  const content=Math.ceil(root.getBoundingClientRect().height);
  const next=String(content>limit+1);
  if(root.dataset.overflow!==next)root.dataset.overflow=next;
 };
 const schedule=()=>{if(!stopped&&!frame)frame=requestAnimationFrame(()=>{frame=0;update();});};
 const observer=new Resize(schedule);observer.observe(root);
 globalThis.window?.addEventListener?.('resize',schedule);schedule();
 return ()=>{stopped=true;observer.disconnect();globalThis.window?.removeEventListener?.('resize',schedule);cancelAnimationFrame(frame);};
}


/** Native submenu width is host-owned. A visible iframe is a signal that
 * the native hover submenu has actually opened, even when the pointer remains
 * on the context-menu row. Browser IO v2 is preferred to avoid pre-mounted,
 * occluded frames. Pointer entry is a fallback; no parent DOM access. */
const WIDE_COOLDOWN='owl-trackers-wide-hover-until';
export function suppressWideHover(storage,ms=1200){
 try{(storage??globalThis.sessionStorage)?.setItem(WIDE_COOLDOWN,String(Date.now()+ms));}catch{}
}
function coolingDown(storage){
 try{return Number((storage??globalThis.sessionStorage)?.getItem(WIDE_COOLDOWN))>Date.now();}catch{return false;}
}
export function watchHoverExpand(root,getItem,open,{delay=55,preference=getMenuWidth,observeVisibility=true,Intersection=globalThis.IntersectionObserver,doc=globalThis.document,storage}={}){
 if(!root)return {refresh(){},dispose(){}};
 let timer=0,inside=false,visible=false,seenOffscreen=false,activeId=null,attempted=false,opening=false,interacted=false,disposed=false,observer;
 const cancel=()=>{clearTimeout(timer);timer=0;};
 const exposed=()=>!doc?.hidden&&(visible||inside);
 const refresh=()=>{
  if(disposed)return;
  const item=getItem(),id=item?.id;
  if(id!==activeId){cancel();activeId=id;attempted=false;interacted=false;opening=false;}
  if(!id||!exposed()||attempted||opening||interacted||preference()===null||timer||coolingDown(storage))return;
  timer=setTimeout(()=>{
   timer=0;
   const current=getItem();
   if(disposed||!exposed()||attempted||opening||interacted||preference()===null||!current||current.id!==id||coolingDown(storage))return;
   opening=true;suppressWideHover(storage);
   const stillCurrent=()=>!disposed&&exposed()&&!interacted&&preference()!==null&&getItem()?.id===id;
   Promise.resolve().then(()=>open(current,stillCurrent)).then(result=>{
    if(activeId===id){opening=false;attempted=result!==false;if(attempted)suppressWideHover(storage);}
   }).catch(err=>{if(activeId===id){opening=false;attempted=true;}console.warn('Owl Trackers wide hover:',err);});
  },delay);
 };
 // Listen on the frame itself as well as root: pointerenter is enough; no
 // mousemove or click is required. Touch must not trigger hover.
 const enter=e=>{if(e.pointerType==='touch'||e.buttons>0)return;inside=true;refresh();};
 const leave=()=>{inside=false;if(!visible)cancel();};
 const interact=()=>{interacted=true;cancel();};
 const visibility=()=>{if(doc?.hidden)cancel();else refresh();};
 const signalVisible=value=>{visible=!!value;if(!visible&&!inside)cancel();else refresh();};
 root.addEventListener('pointerenter',enter);root.addEventListener('pointermove',enter);root.addEventListener('pointerleave',leave);
 root.addEventListener('mouseenter',enter);doc?.addEventListener?.('pointerover',enter,true);
 root.addEventListener('pointerdown',interact,true);root.addEventListener('focusin',interact,true);
 doc?.addEventListener?.('visibilitychange',visibility);
 if(observeVisibility&&typeof Intersection==='function'){
  const observed=entries=>{
   const entry=entries.at(-1);if(!entry)return;
   const geometric=entry.isIntersecting&&entry.intersectionRatio>0;
   // v2 explicitly certifies visibility. In older browsers, only a real
   // hidden→shown transition is enough, not a possibly pre-mounted frame.
   if(!geometric)seenOffscreen=true;
   const shown=geometric&&(typeof entry.isVisible==='boolean'?entry.isVisible:seenOffscreen);
   signalVisible(shown);
  };
  try{observer=new Intersection(observed,{threshold:[0,.01],trackVisibility:true,delay:100});observer.observe(root);}
  catch{try{observer=new Intersection(observed,{threshold:[0,.01]});observer.observe(root);}catch{}}
 }
 return {refresh,signalVisible,dispose(){disposed=true;cancel();observer?.disconnect();doc?.removeEventListener?.('pointerover',enter,true);doc?.removeEventListener?.('visibilitychange',visibility);root.removeEventListener?.('pointerenter',enter);root.removeEventListener?.('pointermove',enter);root.removeEventListener?.('mouseenter',enter);root.removeEventListener?.('pointerleave',leave);root.removeEventListener?.('pointerdown',interact,true);root.removeEventListener?.('focusin',interact,true);}};
}
