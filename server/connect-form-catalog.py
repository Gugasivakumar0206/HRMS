from pathlib import Path
p=Path(__file__).resolve().parent.parent/'src/forms-ui.jsx'
s=p.read_text(encoding='utf-8')
s=s.replace("import {SettingsScreen} from './settings-ui';","import {SettingsScreen} from './settings-ui';\nimport {FormCatalog} from './form-catalog-ui';")
s=s.replace('{state.data?.can_manage&&<section','<FormCatalog workspace={workspace} canManage={state.data?.can_manage} onInstalled={state.reload}/>{state.data?.can_manage&&<section')
p.write_text(s,encoding='utf-8')
