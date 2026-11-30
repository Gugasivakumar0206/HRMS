import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),manifest=JSON.parse(await fs.readFile(path.join(root,'RELEASE-MANIFEST.json'),'utf8'));
for(const item of manifest.files){const target=path.resolve(root,item.file);if(!target.startsWith(path.resolve(root)+path.sep))throw Error('Invalid package manifest path');const hash=createHash('sha256');for await(const chunk of createReadStream(target))hash.update(chunk);if(hash.digest('hex')!==item.sha256)throw Error('Package file changed/corrupted: '+item.file);}
console.log('Release integrity verified: '+manifest.files.length+' critical files. Snapshot: '+manifest.source_records+' original records, '+manifest.employee_profiles+' employee profiles.');
