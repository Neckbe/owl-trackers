/** Owlbear embeds cannot resize, but named popovers can. Measure intrinsic content,
 * cap only to available viewport, serialize updates and ignore identical dimensions. */
export function fitPopover(obr,root,id,{padding=2,min=90,max=850,manageWidth=false}={}){
 if(typeof ResizeObserver==='undefined'||!root||!obr.popover?.setHeight)return ()=>{};
 let disposed=false,running=false,queued=false,last=-1,lastWidth=0,limit=max,limitWidth=380;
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
     const width=Math.min(limitWidth,root.querySelector('.game-layout.split')?330:260);
     if(lastWidth!==width){await obr.popover.setWidth(id,width);lastWidth=width;queued=true;}
    }
   }while(queued&&!disposed);
  }catch(error){console.warn('Owl Trackers popover size:',error);}
  finally{running=false;}
 }
 let raf=0;
 const schedule=()=>{if(disposed||raf)return;raf=requestAnimationFrame(()=>{raf=0;void resize();});};
 const observer=new ResizeObserver(schedule);observer.observe(root);
 Promise.allSettled([obr.viewport?.getHeight?.(),obr.viewport?.getWidth?.()]).then(([height,width])=>{
  if(height.status==='fulfilled'&&Number.isFinite(height.value))limit=Math.max(min,Math.min(max,height.value-60));
  if(width.status==='fulfilled'&&Number.isFinite(width.value))limitWidth=Math.max(210,Math.min(380,width.value-32));
  schedule();
 });
 schedule();
 return ()=>{disposed=true;observer.disconnect();cancelAnimationFrame(raf);};
}
