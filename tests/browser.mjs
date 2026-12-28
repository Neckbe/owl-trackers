import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const server=http.createServer(async(req,res)=>{
  try{
    const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/owl-trackers\//,'');
    const file=path.resolve(root,rel);if(!file.startsWith(root+path.sep))throw Error();
    const data=await fs.readFile(file);const type={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'}[path.extname(file)]||'application/octet-stream';
    res.writeHead(200,{'Content-Type':type});res.end(data);
  }catch{res.writeHead(404);res.end('Not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port+'/owl-trackers/';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:800,height:720}});
const errors=[],missing=[],resources=[];
page.on('pageerror',err=>errors.push(err.message));
page.on('response',r=>{if(r.status()>=400)missing.push(r.url()+' '+r.status());else resources.push(r.url());});
const K='com.owl-trackers/trackers',P='com.owl-trackers/spell-points';
const get=()=>page.evaluate(()=>window.fixture.items);
const fixture=(func,args)=>page.evaluate(([f,a])=>window.fixture[f](...a),[func,args||[]]);
const wait=async(pred,arg)=>page.waitForFunction(pred,arg,{timeout:8000});
const frame=page.frameLocator('#frame');
const expectValue=async(id,value)=>wait(([id,value])=>window.fixture.items.find(i=>i.id===id).metadata['com.owl-trackers/trackers'][0].value===value,[id,value]);
const button=key=>frame.locator('button[data-focus="'+key+'"]');
const input=key=>frame.locator('input[data-focus="'+key+'"]');
const done=async()=>{await frame.locator('#status').waitFor();await page.waitForFunction(()=>!/Сохранение|Saving/.test(document.querySelector('#frame').contentDocument.querySelector('#status')?.textContent||''));};
try{
 await page.goto(base+'tests/bridge.html');
 await button('hpminus').waitFor({timeout:8000});
 assert.equal((await page.evaluate(()=>window.fixture.writes)).length,0,'opening extension never writes');
 const before=await get();
 // Real SDK updateItems + rapid clicks use latest snapshots.
 await fixture('delay',[70]);await button('hpminus').click();await button('hpminus').click();await button('hpminus').click();
 await expectValue('a',35);await done();
 let a=(await get())[0];assert.deepEqual(a.metadata[K].slice(1),before[0].metadata[K].slice(1));assert.deepEqual(a.metadata['other/metadata'],{keep:42});assert.equal(a.metadata[K][0].customColor,'#c9505e');
 assert.deepEqual(a.metadata[K][0].extra,{keep:true});assert.deepEqual(a.metadata[P],before[0].metadata[P]);
 // Inline arithmetic; invalid input does not reset current values.
 await input('hpvalue').fill('+5');await input('hpvalue').press('Enter');await expectValue('a',40);await done();
 await input('hpvalue').fill('bad');await input('hpvalue').press('Enter');await frame.locator('#status.error').waitFor();assert.equal((await get())[0].metadata[K][0].value,40);
 // Switch selection immediately after a queued edit; only intended item is modified.
 await button('hpminus').click();await fixture('select',['b']);await expectValue('a',39);await button('otherplus').waitFor();
 await button('otherplus').click();await expectValue('b',9);await done();assert.equal((await get())[0].metadata[K][0].value,39);
 // New point pool on a token without one does not replace old tracker data.
 await button('magic').click();await button('enablepoints').click();
 await wait(()=>window.fixture.items[1].metadata['com.owl-trackers/spell-points']?.current===4);await done();
 assert.deepEqual((await get())[1].metadata[K],[{...before[1].metadata[K][0],value:9}]);
 // Existing spell slots and preexisting points pool, including extra metadata.
 await fixture('select',['a']);await button('cast6').waitFor();
 await button('cast6').click();await wait(()=>window.fixture.items[0].metadata['com.owl-trackers/spell-points'].current===21);await done();
 assert.ok(await button('cast6').isDisabled());assert.equal((await get())[0].metadata[P].extra,'keep');
 await button('spell1spend').click();await wait(()=>window.fixture.items[0].metadata['com.owl-trackers/trackers'][3].slots[0].used===2);await done();
 await button('short').click();await wait(()=>window.fixture.items[0].metadata['com.owl-trackers/trackers'][3].pact.used===0);await done();
 assert.equal((await get())[0].metadata[K][3].slots[0].used,2);assert.equal((await get())[0].metadata[P].current,21);
 await button('long').click();await wait(()=>window.fixture.items[0].metadata['com.owl-trackers/spell-points'].current===64);await done();
 a=(await get())[0];assert.equal(a.metadata[K][3].slots[0].used,0);assert.equal(a.metadata[K][3].slots[1].x,'keep');assert.deepEqual(a.metadata[P].highUsed,[]);
 await button('undo').click();await wait(()=>window.fixture.items[0].metadata['com.owl-trackers/spell-points'].current===21);await done();
 assert.equal((await get())[0].metadata[K][3].slots[0].used,2);
 // Stats display and scene template append preserve unknown entries.
 await button('stats').click();await button('scene-template').click();await wait(()=>window.fixture.items[0].metadata['com.owl-trackers/trackers'].length===6);await done();
 a=(await get())[0];assert.deepEqual(a.metadata[K][4],before[0].metadata[K][4]);assert.equal(a.metadata[K][5].name,'Initiative');
 // GM / player permissions and hidden tokens. 
 await fixture('role',['PLAYER']);await fixture('hide',['a',true]);await frame.getByText('Выберите один токен').waitFor();
 await fixture('hide',['a',false]);await button('hpminus').waitFor();assert.ok(!(await button('hpminus').isDisabled()));
 await fixture('select',['b']);await button('otherplus').waitFor();assert.ok(await button('otherplus').isDisabled());
 await fixture('role',['GM']);await fixture('select',['a']);await button('hpminus').waitFor();
 // 235px narrow view, light theme, no horizontal overflow.
 await fixture('load',['src/trackerMenu/trackerMenu.html',235,290]);await button('hpminus').waitFor();
 await fixture('theme',['LIGHT']);await frame.locator('html[data-theme=light]').waitFor();
 assert.ok(await page.evaluate(()=>{const d=document.querySelector('#frame').contentDocument;return d.documentElement.scrollWidth<=d.documentElement.clientWidth+1;}));
 await page.locator('#frame').screenshot({path:process.env.PREVIEW_DIR?path.join(process.env.PREVIEW_DIR,'owl-context.png'):'/tmp/owl-context.png'});
 await button('magic').click();await button('cast1').waitFor();await page.locator('#frame').screenshot({path:process.env.PREVIEW_DIR?path.join(process.env.PREVIEW_DIR,'owl-magic.png'):'/tmp/owl-magic.png'});
 // Expanded editor, settings, language and scene settings.
 await fixture('load',['src/editor/editor.html',460,610]);await button('edit').waitFor();await button('edit').click();
 await input('hpname').fill('Hit Points');await input('hpname').press('Enter');await wait(()=>window.fixture.items[0].metadata['com.owl-trackers/trackers'][0].name==='Hit Points');await done();
 await fixture('load',['src/action/action.html',330,440]);await frame.getByText('Настройки комнаты').waitFor();
 await input('offset').fill('12');await input('offset').press('Enter');await wait(()=>window.fixture.room['com.owl-trackers/settings'].verticalOffset===12);await done();
 assert.equal((await page.evaluate(()=>window.fixture.room))['other/room'],7);assert.equal((await page.evaluate(()=>window.fixture.room))['com.owl-trackers/settings'].extraSetting,'keep');
 await fixture('load',['src/sceneEditor/sceneEditor.html',460,610]);await button('save-template').waitFor();
 await frame.locator('select[data-focus=add-stat]').selectOption('counter');await wait(()=>window.fixture.scene['com.owl-trackers/trackers'].length===2);await done();assert.equal((await page.evaluate(()=>window.fixture.scene))['other/scene'],'untouched');
 // Background registration: check the stable context IDs/URLs and no persistent writes on load.
 const count=(await page.evaluate(()=>window.fixture.writes)).length;
 await fixture('load',['src/background/background.html',1,1,false]);await wait(()=>window.fixture.menus.length===2);
 const menus=await page.evaluate(()=>window.fixture.menus);assert.deepEqual(menus.map(m=>m.id).sort(),['com.owl-trackers/gm-menu','com.owl-trackers/player-menu']);assert.ok(menus.every(m=>m.embed.height===290&&m.embed.url.endsWith('/owl-trackers/src/trackerMenu/trackerMenu.html')));
 assert.equal((await page.evaluate(()=>window.fixture.writes)).length,count);
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
 console.log('PASS: actual bundled SDK bridge, legacy metadata, 3 rapid updates, selection change, spell slots/points/rest/undo, templates, permissions, theme, narrow viewport, settings, background registration.');
 console.log('Loaded files:',new Set(resources.map(u=>u.split('/owl-trackers/').at(-1))).size);
} finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
