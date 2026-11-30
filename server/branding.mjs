import fs from 'node:fs/promises';
const logo=await fs.readFile(new URL('../public/akshara-logo.png',import.meta.url));
export const brandMark='<img alt="Akshara Group" src="data:image/png;base64,'+logo.toString('base64')+'" style="width:120px;height:80px;object-fit:contain;background:white;border-radius:8px;padding:4px;display:block;margin-bottom:12px"/>';
