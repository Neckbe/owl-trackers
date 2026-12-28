/** Build a single local HTML preview of the same production UI using isolated demo data.
 * No server/account/network connection required. The preview is never part of the Owlbear manifest. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),src=path.join(root,'src/ui-1.5.4');
async function scope(file,imports='',params=''){
 const source=await fs.readFile(path.join(src,file),'utf8');
 const names=[...source.matchAll(/^export\s+(?:const|(?:async\s+)?function|class)\s+(\w+)/gm)].map(m=>m[1]);
 const body=source.replace(/^import\s+.*;\s*$/gm,'').replace(/^export\s+/gm,'').replace(/new URLSearchParams\(location.search\)/g,"new URLSearchParams('tab='+initialTab)");
 return '(('+params+')=>{'+imports+'\n'+body+'\nreturn {'+names.join(',')+'};})';
}
const model=await scope('model.js');
const dom=await scope('dom.js');
const store=await scope('store.js','const {KEYS,clone,equal,canEdit,canRead,isToken}=Model;');
const view=await scope('view.js','const M=Model;const {h,patchChildren,editInput}=Dom;const TRACKER_POPOVER="com.owl-trackers/gameplay";const openExpandedTracker=obr=>obr.popover.open({url:new URL("/src/trackerMenu/trackerMenu.html?popover=1",location.href).href});','initialTab');
const demo=await scope('demo.js','const {KEYS,clone}=Model;');
const catalog=await scope('../conditions/catalog.js');
const markers=await scope('../conditions/markers.js','const {CATALOG,BY_ID}=Catalog;');
const conditions=await scope('../conditions/view.js','const {CATALOG,BY_ID}=Catalog;const {conditionSets,matches,canMark,applyCondition,markerUrl}=Markers;const {h,patchChildren}=Dom;');
const conditionDir=path.join(src,'../conditions/markers');
const images=Object.fromEntries(await Promise.all((await fs.readdir(conditionDir)).map(async file=>[file.slice(0,-4),'data:image/png;base64,'+(await fs.readFile(path.join(conditionDir,file))).toString('base64')])));
const fit=await scope('fit.js');
const css=(await fs.readFile(path.join(src,'owl.css'),'utf8'))+'\n'+(await fs.readFile(path.join(src,'../conditions/conditions.css'),'utf8'));
const js=`
const Model=${model}(),Dom=${dom}(),{TrackerStore}=${store}(),makeView=${view},{demoOBR}=${demo}();
const Catalog=${catalog}(),Markers=${markers}(),{mountConditions}=${conditions}(),images=${JSON.stringify(images)};
const fakeBuilder=(image,grid)=>{const item={type:'IMAGE',image,grid,id:'demo-marker-'+Math.random(),createdUserId:'demo'};const b={build:()=>item};for(const k of ['position','rotation','scale','attachedTo','layer','name','locked','disableHit','visible','metadata'])b[k]=v=>{item[k]=v;return b};return b};
const {watchHoverOverflow}=${fit}();
const obr=demoOBR(),panel=document.querySelector('#widget'),label=document.querySelector('#mode-label');
let view=null,store=null,disposeConditions=null,disposeOverflow=null,theme='DARK',latency=180;const themeListeners=[];
obr.theme.getTheme=async()=>({mode:theme});obr.theme.onChange=fn=>{themeListeners.push(fn);return ()=>{const i=themeListeners.indexOf(fn);if(i>=0)themeListeners.splice(i,1);}};
const write=obr.scene.items.updateItems;obr.scene.items.updateItems=async(...args)=>{await new Promise(r=>setTimeout(r,latency));return write(...args);};
const modeNames={context:'Быстрое подменю · 430 px',expanded:'Развёрнутое окно · динамическая высота',conditions:'Контекстное меню токена → Состояния',editor:'Настройки · 390 × 560',scene:'Шаблон сцены · 390 × 560',action:'Настройки комнаты · 300 × 390'};
function mount(mode='context',tab='stats'){
 if(disposeOverflow){disposeOverflow();disposeOverflow=null;}
 if(disposeConditions){disposeConditions();disposeConditions=null;}if(view)view.disposeView();if(store){store.onChange=()=>{};for(const fn of store.unsub)fn();}
 document.body.dataset.mode=mode==='expanded'?'context':mode;document.body.dataset.surface=mode==='expanded'?'expanded':'hover';document.documentElement.dataset.theme=theme==='LIGHT'?'light':'dark';
 panel.dataset.view=mode;label.textContent=modeNames[mode];
 if(mode==='conditions'){disposeConditions=mountConditions(obr,document.querySelector('#root'),{buildImage:fakeBuilder,close:()=>mount('context'),icon:id=>images[id],preview:true});return;}
 view=makeView(tab);let changed=()=>{};store=new TrackerStore(obr,mode==='expanded'?'context':mode,()=>changed());changed=view.attachView(store);store.start();
 if(mode==='context')disposeOverflow=watchHoverOverflow(document.querySelector('#root'),()=>430);
}
obr.popover.open=async({url})=>{const u=new URL(url,location.href);mount(u.pathname.includes('trackerMenu')?'expanded':u.pathname.includes('sceneEditor')?'scene':'editor',u.searchParams.get('tab')||'stats');};
obr.popover.close=async()=>mount('context');
const hover=document.querySelector('#preview-context');
const openHover=()=>{if(panel.dataset.view!=='context')mount('context');};hover.onclick=openHover;hover.onpointerenter=openHover;hover.onfocus=openHover;
document.querySelector('#preview-conditions').onclick=()=>mount('conditions');
document.querySelector('#preview-editor').onclick=()=>mount('editor');
document.querySelector('#preview-room').onclick=()=>mount('action');
document.querySelector('#preview-character').onchange=e=>{obr.previewSelect(e.target.value);};
document.querySelector('#preview-width').oninput=e=>{panel.style.setProperty('--preview-width',e.target.value+'px');};
document.querySelector('#preview-theme').onclick=()=>{theme=theme==='DARK'?'LIGHT':'DARK';for(const f of [...themeListeners])f({mode:theme});};
document.querySelector('#latency').oninput=e=>{latency=Number(e.target.value);document.querySelector('#latency-value').textContent=latency+' мс';};
mount();
`;
const html=`<!doctype html><html lang="ru" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Owl Trackers 1.5.4 — локальный предпросмотр</title><style>${css}
html,body{height:100%;margin:0}body{background:#12151f;color:#f1f3f8;font:14px/1.5 system-ui,sans-serif}.preview{max-width:740px;margin:0 auto;padding:24px}.preview h1{font-size:23px;margin:0 0 8px}.preview p{color:#c3cada;max-width:650px;margin:0 0 12px}.preview-controls{display:flex;flex-wrap:wrap;gap:7px;align-items:center;margin-bottom:16px}.preview-controls button{border:1px solid #707890;background:#2c3548;color:#fff;padding:7px 12px;border-radius:6px;cursor:pointer}.preview-controls input{width:100px}.preview-controls select{background:#2c3548;color:white;border:1px solid #707890;padding:5px;border-radius:5px}.preview-controls label{font-size:12px}#mode-label{font-size:12px;color:#c3cada;margin-bottom:6px}#widget{border-radius:8px;outline:1px solid var(--line);background:var(--bg);color:var(--text);overflow:auto;width:var(--preview-width,235px);height:430px;max-width:100%;font:13px/1.3 system-ui,sans-serif;box-shadow:0 10px 24px #0005}#widget[data-view=expanded]{width:350px;height:auto;max-height:none;overflow:visible}#widget[data-view=conditions]{width:350px;height:auto;overflow:visible}#widget[data-view=editor],#widget[data-view=scene]{width:390px;height:560px}#widget[data-view=action]{width:300px;height:390px}.preview small{color:#aab2c8}.preview-note{font-size:12px;margin:16px 0!important}#root{min-height:0;}#widget .status.pending:not(.error){background:var(--accent)}
</style></head><body data-mode="context"><div class="preview"><h1>Owl Trackers 1.5.4</h1><p>Интерактивный предпросмотр реального интерфейса обновления. Все данные тестовые; ничего не подключается к Owlbear и не отправляется в сеть.</p>
<div class="preview-controls"><button id="preview-context" title="Открывается наведением или фокусом">Owl Trackers ›</button><button id="preview-conditions">Состояния</button><button id="preview-editor">Настройки</button><button id="preview-room">Комната</button><button id="preview-theme">Тема</button><label>Персонаж <select id="preview-character"><option value="caster">Заклинатель</option><option value="fighter">Воин без магии</option><option value="archmage">9 кругов + Pact</option></select></label><label>Ширина <input id="preview-width" type="range" min="220" max="380" value="235"></label>
<label>Задержка сохранения <input id="latency" type="range" min="0" max="600" value="180" step="20"><span id="latency-value">180 мс</span></label></div>
<div id="mode-label"></div><div id="widget"><main id="root" aria-label="Owl Trackers preview"></main></div>
<p class="preview-note">Наведи на «Owl Trackers ›» после открытия другого меню: наведение возвращает обычный быстрый интерфейс. Выбери заклинателя или воина без магии: окно разделяется только при наличии ячеек. Попробуй короткий отдых, бросок кости хитов, долгий отдых, настройки восстановления через ⚙. Кнопка «Состояния» имитирует отдельный пункт контекстного меню: выбирайте маркеры и проверяйте их на тестовом токене. В режиме «9 кругов + Pact» можно проверить плотность и выбор разных костей для восстановления. Стрелка ↗ в заголовке появляется только при нехватке высоты и открывает полноразмерное окно.</p></div><script type="module">${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
const output=process.argv[2]||path.join(root,'owl-trackers-1.5.4-PREVIEW.html');
await fs.writeFile(output,html);console.log(output,Buffer.byteLength(html));
