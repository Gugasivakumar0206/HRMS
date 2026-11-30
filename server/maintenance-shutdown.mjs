import fs from 'node:fs/promises';
import mysql from 'mysql2/promise';
const password=(await fs.readFile('D:/Akshara-HRMS-Local/root-access.txt','utf8')).trim();
const db=await mysql.createConnection({host:'127.0.0.1',port:3316,user:'root',password});
await db.query('SHUTDOWN');await db.end();console.log('Local MySQL shut down cleanly for maintenance.');
