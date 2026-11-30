from pathlib import Path
root=Path(__file__).resolve().parent.parent
def change(file,old,new):
 p=root/file;s=p.read_text(encoding='utf-8');assert old in s,(file,old[:70]);p.write_text(s.replace(old,new),encoding='utf-8')
change('server/company-assets.mjs',"tickets=(await w.all('asset_faults')).filter(t=>t.status!=='Closed')", "faults=await w.all('asset_faults'),tickets=faults.filter(t=>t.status!=='Closed')")
change('server/company-assets.mjs',"faults:tickets.filter(t=>t.kind===kind).map(safe)", "faults:faults.filter(t=>t.kind===kind).map(safe)")
change('src/company-assets-ui.jsx',"<Button onClick={state.reload}>Refresh</Button></Space>","<Button onClick={state.reload}>Refresh</Button><Button href={'/api/company-assets/export?'+query(workspace,{queue})}>Export allocation / handover history</Button></Space>")
print('Asset history export and closed tickets connected')
