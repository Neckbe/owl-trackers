// The GitHub Pages root already contains the deployable static extension.
// This optional build copies that same site to dist for Actions or another static host.
import {cp,mkdir,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),dist=path.join(root,'dist');
await rm(dist,{recursive:true,force:true});await mkdir(dist);
for(const entry of ['assets','src','index.html','manifest.json','owl-trackers-logo.svg','owl-trackers-logo-outline.svg','.nojekyll']){
 await cp(path.join(root,entry),path.join(dist,entry),{recursive:true});
}
console.log('Static release copied to dist. No npm dependencies required.');
