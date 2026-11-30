from pathlib import Path
root=Path(__file__).resolve().parent.parent
def change(file,old,new):
 p=root/file;s=p.read_text(encoding='utf-8');assert old in s,(file,old[:65]);p.write_text(s.replace(old,new),encoding='utf-8')
change('src/location-ui.jsx','not proof of completed duty. It expires','not proof of completed duty or presence on a past date. For historical OD, HR must verify the actual duty evidence. It expires')
change('server/fuel-tools.mjs',"pending:records.filter(r=>r.status==='Pending').length", "pending:records.filter(r=>r.status==='Pending'&&JSON.parse(r.payload).event_date>=from&&JSON.parse(r.payload).event_date<=to).length")
change('server/fuel-tools.mjs',"await w.db.execute('SELECT 1');",'')
print('Trial notes updated')
