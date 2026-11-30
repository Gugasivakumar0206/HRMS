# SPDX-License-Identifier: GPL-2.0-only
"""Read attendance from serial-verified HO devices; never disable or clear them."""
import sys,json,datetime
from pathlib import Path
project=Path(__file__).resolve().parent.parent
workspace=project.parent.parent
sys.path.insert(0,str(workspace/'work/device-test-libs'))
sys.path.insert(0,str(project/'collector/vendor'))
from zk import ZK
devices=[('192.168.2.161','CEXJ194460137'),('192.168.2.162','JNP2261500614')]
folder=project/'var/device-source'/datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
folder.mkdir(parents=True,exist_ok=True)
import msvcrt
lock=(project/'var/ho-device-reader.lock').open('a+b');lock.seek(0);lock.write(b'0');lock.flush();lock.seek(0)
try:msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
except OSError:
 print(json.dumps([dict(verified=False,error='An existing device read is still active; retry next cycle')]))
 sys.exit(0)
results=[]
for ip,expected in devices:
 conn=None
 try:
  conn=ZK(ip,port=4370,timeout=8,password=0,force_udp=False,ommit_ping=True,verbose=False).connect()
  serial=conn.get_serialnumber().strip('\x00 ').strip()
  if serial!=expected:raise RuntimeError('Device serial mismatch; no attendance downloaded')
  source=conn.get_attendance()
  events=[dict(machine_id=str(p.user_id),punch_time=p.timestamp.strftime('%Y-%m-%d %H:%M:%S'),raw_status=int(p.status),raw_punch=int(p.punch),device_serial=serial) for p in source if p.timestamp.strftime('%Y-%m-%d')>='2026-11-01']
  filename=folder/(serial+'.json');filename.write_text(json.dumps(dict(ip=ip,serial=serial,read_at=datetime.datetime.now(datetime.timezone.utc).isoformat(),events=events),ensure_ascii=False),encoding='utf-8')
  counts={}
  for e in events:counts[str(e['raw_punch'])]=counts.get(str(e['raw_punch']),0)+1
  results.append(dict(ip=ip,serial=serial,verified=True,events=len(events),latest=max((e['punch_time'] for e in events),default=None),raw_punch_codes=counts,file=str(filename)))
 except Exception as e:results.append(dict(ip=ip,verified=False,error=type(e).__name__+': '+str(e)))
 finally:
  if conn:
   try:conn.disconnect()
   except Exception:pass
(folder/'read-status.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
print(json.dumps(results))

lock.seek(0);msvcrt.locking(lock.fileno(),msvcrt.LK_UNLCK,1);lock.close()
