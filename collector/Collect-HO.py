import argparse,sqlite3,json,ssl,hashlib,http.client,uuid,os,msvcrt,datetime,sys
from pathlib import Path
UTC=datetime.timezone.utc
def now():return datetime.datetime.now(UTC).isoformat()
def atomic(path,value):
 temp=path.with_suffix('.tmp');temp.write_text(json.dumps(value),encoding='utf-8');os.replace(temp,path)
def send(config,path,body=None):
 from urllib.parse import urlsplit
 uri=urlsplit(config['receiver_url'])
 if uri.scheme!='https':raise ValueError('Receiver must use HTTPS')
 ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT);ctx.check_hostname=False;ctx.verify_mode=ssl.CERT_NONE
 conn=http.client.HTTPSConnection(uri.hostname,uri.port or 443,context=ctx,timeout=30)
 try:
  conn.connect();cert=conn.sock.getpeercert(binary_form=True)
  if hashlib.sha256(cert).hexdigest().lower()!=config['certificate_sha256'].lower():raise ValueError('Receiver certificate pin mismatch')
  # The exact receiver certificate is pinned before credentials or employee data are sent.
  import tempfile
  with tempfile.NamedTemporaryFile(suffix='.pem',delete=False) as f:cert_file=Path(f.name);f.write(ssl.DER_cert_to_PEM_cert(cert).encode())
  try:
   dates=ssl._ssl._test_decode_cert(str(cert_file));current=datetime.datetime.now(UTC).timestamp()
   if not ssl.cert_time_to_seconds(dates['notBefore'])<=current<=ssl.cert_time_to_seconds(dates['notAfter']):raise ValueError('Receiver certificate expired / not yet valid')
  finally:cert_file.unlink(missing_ok=True)
  conn.request('POST' if body is not None else 'GET',path,body=None if body is None else json.dumps(body),headers={} if body is None else {'Content-Type':'application/json','Authorization':'Bearer '+config['token']})
  response=conn.getresponse();result=json.loads(response.read())
  if response.status!=200:raise ValueError('Receiver rejected request: '+str(response.status)+' '+str(result.get('message','')))
  return result
 finally:conn.close()
def collect_rows(db_path,last_id=0):
 path=Path(db_path).resolve()
 if path.name!='akshara_ho.sqlite' or not path.is_file():raise ValueError('Select the actual existing akshara_ho.sqlite tenant file')
 c=sqlite3.connect(path.as_uri()+'?mode=ro',uri=True);c.row_factory=sqlite3.Row
 try:
  c.execute('BEGIN');columns={r['name'] for r in c.execute('PRAGMA table_info(raw_punches)')};employee_columns={r['name'] for r in c.execute('PRAGMA table_info(employees)')}
  if not {'id','emp_id','punch_time','direction'}<=columns or not {'id','emp_code','machine_id'}<=employee_columns:raise ValueError('HO source schema differs; do not guess its columns')
  max_id=c.execute('SELECT COALESCE(MAX(id),0) FROM raw_punches').fetchone()[0]
  if max_id<last_id:raise ValueError('Source ID moved backwards: source restore/replacement needs review')
  people={r['id']:dict(r) for r in c.execute('SELECT id,emp_code,machine_id FROM employees')}
  cutoff=datetime.datetime.now(UTC);local_cutoff=(cutoff+datetime.timedelta(hours=5,minutes=30)).strftime('%Y-%m-%d %H:%M:%S.%f')[:23];overlap=(cutoff+datetime.timedelta(hours=5,minutes=30)-datetime.timedelta(hours=48)).strftime('%Y-%m-%d %H:%M:%S')
  rows=[]
  for row in c.execute("SELECT * FROM raw_punches WHERE punch_time >= '2026-11-01' AND punch_time < ? AND (id > ? OR punch_time >= ?) ORDER BY id",(local_cutoff,last_id,overlap)):
   r=dict(row);p=people.get(r['emp_id'],{});rows.append({'source_id':str(r['id']),'machine_id':str(r.get('machine_id') or p.get('machine_id') or '').strip(),'employee_code':str(p.get('emp_code') or r.get('employee_code') or '').strip(),'punch_time':str(r['punch_time']).replace('T',' '),'direction':str(r['direction'] or '').upper(),'device_id':str(r.get('device_id') or r.get('device_serial') or '')})
  latest=c.execute('SELECT MAX(punch_time) FROM raw_punches').fetchone()[0]
  return rows,max_id,latest
 finally:c.close()
def main():
 parser=argparse.ArgumentParser();parser.add_argument('--config',default=str(Path(__file__).with_name('collector.local.json')));parser.add_argument('--test',action='store_true');parser.add_argument('--receiver-only',action='store_true');args=parser.parse_args();config_path=Path(args.config).resolve();config=json.loads(config_path.read_text(encoding='utf-8-sig'));root=config_path.parent;state=root/'state';outbox=root/'outbox';state.mkdir(exist_ok=True);outbox.mkdir(exist_ok=True)
 lock=(state/'collector.lock').open('a+b');lock.seek(0);lock.write(b'0');lock.flush();lock.seek(0)
 try:msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
 except OSError:print('Collector is already running');return
 try:
  health=send(config,'/health')
  if health.get('service')!='akshara-punch-receiver':raise ValueError('Wrong receiver')
  if args.receiver_only:print('Pinned HTTPS receiver connected; no rows imported');return
  cursor_file=state/'cursor.json';cursor=json.loads(cursor_file.read_text()) if cursor_file.exists() else {};rows,max_id,latest=collect_rows(config['sqlite_path'],int(cursor.get('last_source_id',0)))
  if args.test:print(json.dumps({'source_exists':True,'candidate_rows':len(rows),'latest_source_punch':latest,'no_import_performed':True}));return
  def flush():
   for file in sorted(outbox.glob('*.json')):
    body=json.loads(file.read_text());ack=send(config,'/v1/collect/ho',body)
    if not ack.get('ok') or ack.get('batch_id')!=body['batch_id'] or ack.get('source_id')!='ho-live-sqlite':raise ValueError('Exact batch was not acknowledged')
    file.unlink()
  flush()
  for start in range(0,max(1,len(rows)),1000):
   batch={'source_id':'ho-live-sqlite','batch_id':str(uuid.uuid4()),'source_cutoff':now(),'source_latest_punch':str(latest or ''),'rows':rows[start:start+1000]};atomic(outbox/(batch['batch_id']+'.json'),batch)
  flush();atomic(cursor_file,{'last_source_id':max_id,'source_path':config['sqlite_path']});atomic(state/'status.json',{'status':'Delivered','last_success':now(),'source_latest_punch':latest,'source_rows_examined':len(rows),'pending_batches':0});print('HO batches acknowledged; check React raw counts and holds')
 except Exception as e:atomic(state/'status.json',{'status':'Retry pending','last_attempt':now(),'error':str(e),'pending_batches':len(list(outbox.glob('*.json')))});raise
 finally:lock.close()
if __name__=='__main__':
 try:main()
 except Exception as e:print(str(e),file=sys.stderr);sys.exit(1)
