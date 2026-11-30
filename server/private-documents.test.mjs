import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyFile} from './private-documents.mjs';
test('private uploads reject executable, spoofed, traversing and malformed content',()=>{
 const pdf=Buffer.from('%PDF-1.4\nprivate fixture').toString('base64');assert.equal(verifyFile('licence.pdf',pdf).extension,'pdf');assert.equal(verifyFile('licence.pdf',pdf).sha256.length,64);
 for(const [name,content] of [['run.exe',pdf],['fake.png',pdf],['../escape.pdf',pdf],['path\\escape.pdf',pdf],['doc.pdf','@@@'],['empty.pdf',''],['x.pdf',Buffer.from('Not a PDF').toString('base64')]])assert.throws(()=>verifyFile(name,content));
});
