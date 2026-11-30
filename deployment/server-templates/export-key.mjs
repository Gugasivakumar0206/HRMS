import fs from 'node:fs/promises';
import {createPrivateKey} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const dir=new URL('../private/',import.meta.url),jwk=JSON.parse((await fs.readFile(new URL('receiver-jwk.json',dir),'utf8')).replace(/^\uFEFF/,'')),key=createPrivateKey({key:jwk,format:'jwk'});await fs.writeFile(new URL('receiver-key.pem',dir),key.export({type:'pkcs8',format:'pem'}));await fs.unlink(new URL('receiver-jwk.json',dir));console.log('Loopback receiver key exported; private key not printed.');
