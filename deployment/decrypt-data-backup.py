"""Decrypt into a NEW ZIP file. Does not restore databases or overwrite app files."""
from pathlib import Path
import argparse, base64, hashlib, json
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

parser=argparse.ArgumentParser()
parser.add_argument('--backup',required=True,type=Path)
parser.add_argument('--key-file',required=True,type=Path)
parser.add_argument('--output-zip',required=True,type=Path)
args=parser.parse_args()
manifest=json.loads((args.backup/'manifest.json').read_text(encoding='utf-8'))
key=base64.b64decode(args.key_file.read_bytes())
decryptor=Cipher(algorithms.AES(key),modes.GCM(base64.b64decode(manifest['nonce_b64']),base64.b64decode(manifest['tag_b64']))).decryptor()
if args.output_zip.exists(): raise SystemExit('Output already exists; choose a new ZIP path.')
checksum=hashlib.sha256()
try:
    with args.output_zip.open('xb') as output:
        for part in manifest['parts']:
            name=part['file']
            if Path(name).name!=name:raise ValueError('Invalid part path')
            part_hash=hashlib.sha256()
            with (args.backup/name).open('rb') as source:
                while chunk:=source.read(1024*1024):part_hash.update(chunk)
            if part_hash.hexdigest()!=part['sha256']:raise ValueError('Encrypted part hash mismatch')
            with (args.backup/name).open('rb') as source:
                while chunk:=source.read(1024*1024):
                    plain=decryptor.update(chunk);output.write(plain);checksum.update(plain)
        final=decryptor.finalize();output.write(final);checksum.update(final)
    if checksum.hexdigest()!=manifest['zip_sha256']:raise ValueError('Decrypted ZIP hash mismatch')
except Exception:
    args.output_zip.unlink(missing_ok=True)
    raise
print('Decryption and authenticated integrity passed. Keep the ZIP private; restore only into an isolated review environment first.')
