import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
export function legacyPrivateFile(relative){const root=process.env.LEGACY_PRIVATE_ROOT?path.resolve(process.env.LEGACY_PRIVATE_ROOT):fileURLToPath(new URL('../../HRMS-Testing-20261013-104446/storage/app/private/',import.meta.url));const result=path.resolve(root,relative);if(!result.startsWith(root+path.sep))throw Error('Invalid private file path');return pathToFileURL(result);}
