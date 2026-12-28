/** Small DOM reconciler for a small widget. Event wrappers stay on the original node; a snapshot
 * updates their callback. Numeric edits, rapid pointer clicks and keyboard focus never require
 * replacing the root or the control which just received input. Text is created as text nodes. */
const EXCLUDED=new Set(['value','checked','disabled','style']);
function ordinary(k){return !EXCLUDED.has(k)&&!k.startsWith('on');}
function applyProps(node,prev={},next={}){
  for(const k of Object.keys(prev))if(ordinary(k)&&!(k in next))node.removeAttribute(k==='class'?'class':k);
  for(const [k,v] of Object.entries(next)){
    if(!ordinary(k)||prev[k]===v)continue;
    const attr=k==='class'?'class':k;
    if(v===null||v===undefined||v===false)node.removeAttribute(attr);
    else node.setAttribute(attr,v===true?'':String(v));
  }
  const oldStyle=prev.style??{},style=next.style??{};
  for(const prop of Object.keys(oldStyle))if(!(prop in style))node.style.removeProperty(prop);
  for(const [prop,val] of Object.entries(style))if(oldStyle[prop]!==val)node.style.setProperty(prop,val);
  if('disabled'in prev||'disabled'in next)node.disabled=!!next.disabled;
  if('checked'in prev||'checked'in next)node.checked=!!next.checked;
  node._owlProps=next;
  // Install each DOM listener only once. The wrapper always dispatches the current handler.
  node._owlEvents??=new Set();
  for(const [k,v] of Object.entries(next))if(k.startsWith('on')&&typeof v==='function'&&!node._owlEvents.has(k)){
    node._owlEvents.add(k);
    node.addEventListener(k.slice(2).toLowerCase(),event=>node._owlProps?.[k]?.(event));
  }
}
function applyValue(node,props){
  if(!('value'in props))return;
  // Only protect a draft being actively typed. Other controls and values still update.
  if(node===document.activeElement&&node._owlDirty)return;
  const value=String(props.value??'');
  if(node.value!==value)node.value=value;
  node._owlCommitted=value;
}
export function h(tag,attrs={},...children){
  // Normalize absent optional attributes so removing them is explicit in a later patch.
  const node=document.createElement(tag);applyProps(node,{},attrs);
  for(const child of children.flat(Infinity))if(child!==null&&child!==undefined&&child!==false)
    node.append(child instanceof Node?child:document.createTextNode(String(child)));
  applyValue(node,attrs);
  return node;
}
const isElement=n=>n?.nodeType===1;
const key=n=>isElement(n)?(n.getAttribute('data-key')||n.getAttribute('data-focus')):null;
function compatible(a,b){
  return !!a&&!!b&&a.nodeType===b.nodeType&&(!isElement(a)||a.tagName===b.tagName);
}
function patchNode(old,next){
  if(!isElement(old)){
    if(old.nodeValue!==next.nodeValue)old.nodeValue=next.nodeValue;
    return;
  }
  const props=next._owlProps??{};
  applyProps(old,old._owlProps??{},props);
  // Status feedback is managed independently, not erased by view reconciliation.
  if(old.id!=='status')patchChildren(old,[...next.childNodes]);
  applyValue(old,props);
}
/** Keep keyed elements (especially inputs/buttons) in place across value changes. Keyed
 * reordering is explicit. No synthetic blur/focus; no root rebuild during normal updates. */
export function patchChildren(parent,nextNodes){
  const existing=[...parent.childNodes],used=new Set();
  const keyed=new Map(existing.filter(n=>key(n)).map(n=>[key(n),n]));
  let cursor=parent.firstChild;
  for(const next of nextNodes){
    const k=key(next);
    let old=k?keyed.get(k):(!key(cursor)&&compatible(cursor,next)&&!used.has(cursor)?cursor:null);
    if(old&&!compatible(old,next))old=null;
    if(old){
      used.add(old);patchNode(old,next);
      if(old!==cursor)parent.insertBefore(old,cursor);
      cursor=old.nextSibling;
    }else{
      parent.insertBefore(next,cursor);
      cursor=next.nextSibling;
    }
  }
  for(const old of existing)if(!used.has(old)&&old.parentNode===parent)parent.removeChild(old);
}
/** Enter commits once, Escape restores the current projected value. Pointer changes trigger one
 * native change commit. A render during an edit never clears the field or cancels focus. */
export function editInput(value,onCommit,{numeric=false,disabled=false,key:focusKey,label,className}={}){
  const commit=e=>{
    const n=e.currentTarget;
    if(n._owlCancelled)return;
    const value=n.value;
    if(value===n._owlCommitted)return;
    n._owlDirty=false;n._owlCommitted=value;
    onCommit(value);
  };
  return h('input',{class:className??(numeric?'field numeric':'field'),type:'text',value:String(value??''),
    inputmode:numeric?'decimal':null,placeholder:numeric?'0':label,'aria-label':label,disabled,
    autocomplete:'off',spellcheck:'false','data-focus':focusKey,
    onfocus:e=>{const n=e.currentTarget;n._owlCancelled=false;n._owlDirty=false;n._owlCommitted=n.value;if(numeric)n.select();},
    oninput:e=>{e.currentTarget._owlDirty=true;},
    onchange:commit,
    onblur:e=>{const n=e.currentTarget;if(n._owlDirty)commit(e);n._owlDirty=false;n._owlCancelled=false;},
    onkeydown:e=>{const n=e.currentTarget;
      if(e.key==='Enter'){e.preventDefault();commit(e);n.blur();}
      if(e.key==='Escape'){e.preventDefault();n._owlCancelled=true;n._owlDirty=false;const v=String(n._owlProps?.value??'');n.value=v;n._owlCommitted=v;n.blur();}
    }
  });
}
