from pathlib import Path
root=Path(__file__).resolve().parent
for name in ['workflows.mjs','policy-library.mjs']:
 p=root/name;s=p.read_text(encoding='utf-8');s="import {legacyPrivateFile} from './legacy-private-files.mjs';\n"+s
 old="new URL('../../HRMS-Testing-20261013-104446/storage/app/private/'+path,import.meta.url)"
 assert old in s,name;s=s.replace(old,'legacyPrivateFile(path)');p.write_text(s,encoding='utf-8')
print('Portable private policy root connected')
