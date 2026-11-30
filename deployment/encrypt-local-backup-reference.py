from pathlib import Path
from datetime import datetime, timezone
import base64, hashlib, json, os, zipfile
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

root=Path(__file__).resolve().parents[2]
app=root/'outputs/Akshara-React-HRMS'
temp=Path('D:/HRMS-Git-Backup-20261130/private-work')
output=Path('D:/HRMS-Git-Backup-20261130/encrypted-data/local-20261130')
output.mkdir(parents=True,exist_ok=True)
keydir=Path(os.environ['USERPROFILE'])/'.codex/hrms-recovery'
keydir.mkdir(parents=True,exist_ok=True)
keyfile=keydir/'local-20261130.key'
if keyfile.exists():
    key=base64.b64decode(keyfile.read_bytes())
else:
    key=os.urandom(32)
    keyfile.write_bytes(base64.b64encode(key))
archive=temp/'local-data.zip'
dump=temp/'local-database.sql'
if dump.stat().st_size<1000000: raise RuntimeError('SQL snapshot is incomplete')
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    z.write(dump,'database/local-database.sql')
    for folder in ['migration','var/documents','var/private-uploads','var/device-source']:
        path=app/folder
        for file in path.rglob('*'):
            if file.is_file(): z.write(file,file.relative_to(app).as_posix())
    # User-completed/source HR collection sheets are kept encrypted as well.
    for folder in ['HO-November-December-20261130','Profile-Main-Details-20261130','November-Attendance-Review-20261130','ho-corrections-20261128','ho-fill-20261127']:
        for file in (root/'outputs'/folder).glob('*.xlsx'):
            z.write(file,'hr-workbooks/'+folder+'/'+file.name)
nonce=os.urandom(12)
encryptor=Cipher(algorithms.AES(key),modes.GCM(nonce)).encryptor()
cipherfile=temp/'encrypted-data.bin'
with archive.open('rb') as src,cipherfile.open('wb') as dst:
    while chunk:=src.read(1024*1024): dst.write(encryptor.update(chunk))
    dst.write(encryptor.finalize())
parts=[]
with cipherfile.open('rb') as src:
    index=1
    while chunk:=src.read(40*1024*1024):
        name=f'local-data.enc.part{index:03d}'
        (output/name).write_bytes(chunk)
        parts.append({'file':name,'bytes':len(chunk),'sha256':hashlib.sha256(chunk).hexdigest()})
        index+=1
manifest={'format':'AES-256-GCM chunked ZIP','scope':'LAPTOP LOCAL COPY ONLY; not latest office server backup','created_at':datetime.now(timezone.utc).isoformat(),'nonce_b64':base64.b64encode(nonce).decode(),'tag_b64':base64.b64encode(encryptor.tag).decode(),'zip_sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'parts':parts,'excluded':['active sessions','plaintext .env','collector secrets','private keys','MySQL runtime binaries'],'note':'SQL includes protected account password hashes for restoration; no plaintext login passwords are bundled. Recovery key is stored separately and must never be committed.'}
(output/'manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
decryptor=Cipher(algorithms.AES(key),modes.GCM(nonce,encryptor.tag)).decryptor()
checksum=hashlib.sha256()
for part in parts:
    checksum.update(decryptor.update((output/part['file']).read_bytes()))
checksum.update(decryptor.finalize())
assert checksum.hexdigest()==manifest['zip_sha256']
with zipfile.ZipFile(archive) as z: assert z.testzip() is None
print(json.dumps({'encrypted_backup_verified':True,'parts':len(parts),'encrypted_bytes':cipherfile.stat().st_size,'key_file':str(keyfile),'backup_folder':str(output),'scope':manifest['scope']}))
# Remove only the three plaintext/intermediate files made by this script.
for file in [archive,dump,cipherfile]: file.unlink()
