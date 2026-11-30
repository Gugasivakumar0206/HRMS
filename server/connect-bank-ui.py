from pathlib import Path
p=Path(__file__).resolve().parent.parent/'src/shift-ui.jsx'
s=p.read_text(encoding='utf-8');s=s.replace("import {SettingsScreen} from './settings-ui';","import {SettingsScreen} from './settings-ui';\nimport {BankSourceApproval} from './bank-source-ui';")
needle='This reference screen does not overwrite account details." showIcon/></Drawer>'
assert needle in s
s=s.replace(needle,'The approved profile update is required before payroll uses these details." showIcon/>{selected&&<BankSourceApproval key={selected.id} workspace={workspace} source={selected} onSaved={()=>{setSelected(null);state.reload();}}/>}</Drawer>')
p.write_text(s,encoding='utf-8')
