import {spawnSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
const build=spawnSync(process.execPath,['--max-old-space-size=512','--max-semi-space-size=4','node_modules/vite/bin/vite.js','build'],{stdio:'inherit'});
if(build.status!==0)process.exit(build.status||1);
for(const file of await fs.readdir('dist/assets'))if(/\.(js|css)$/.test(file)){
 const name=path.join('dist/assets',file);await fs.writeFile(name+'.gz',gzipSync(await fs.readFile(name),{level:9}));
}
console.log('Compressed static assets ready.');
