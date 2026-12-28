import {resolveMenuWidth,MENU_WIDTH_MAX,MENU_WIDTH_KEY} from './model.js';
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
 return ()=>{disposed=true;observer.disconnect();globalThis.window?.removeEventListener?.('storage',storageChanged);cancelAnimationFrame(raf);};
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
