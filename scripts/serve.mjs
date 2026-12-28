import http from 'node:http';
import path from 'node:path';
import {readFile,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
const port=Number(process.env.PORT)||5173;
http.createServer(async(req,res)=>{
 try{
   const url=new URL(req.url,'http://localhost');let rel=decodeURIComponent(url.pathname).replace(/^\/owl-trackers(?:\/|$)/,'/').replace(/^\/+/, '');
   let file=path.resolve(root,rel);if(file!==root&&!file.startsWith(root+path.sep))throw Error();
   if((await stat(file)).isDirectory())file=path.join(file,'index.html');
   res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache','Access-Control-Allow-Origin':'*'});res.end(await readFile(file));
 }catch{res.writeHead(404);res.end('Not found');}
}).listen(port,'127.0.0.1',()=>console.log('Demo: http://127.0.0.1:'+port+'/owl-trackers/src/ui-1.5.3/demo.html?demo=1'));
