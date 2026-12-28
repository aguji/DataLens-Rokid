"""Build the weekly page, an incremental patch and full Studio projects."""
import json
from pathlib import Path
import sys
from zipfile import ZipFile, ZIP_DEFLATED
from urllib.parse import urlsplit

here=Path(__file__).resolve().parent
old=here/'storesystem'
base=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765'
url=urlsplit(base)
cloud=base!='http://127.0.0.1:8765'
if cloud and not (url.scheme=='https' and url.hostname and url.username is None and
    url.path in ('','/') and not url.query and not url.fragment and
    not any(ch.isspace() or ch in '\\<>"?#' for ch in base) and url.port!=0):
    raise ValueError('真机需要 HTTPS 服务地址')
dest=here/'cloud' if cloud else here
out=dest/'store_system'
(out/'pages/index').mkdir(exist_ok=True,parents=True)
config=json.loads((old/'app.json').read_text('utf8'))
config['permissions']=['RECORD_AUDIO','INTERNET']
config['pages'].append('pages/report')
(out/'app.json').write_text(json.dumps(config,indent=2,ensure_ascii=False)+'\n','utf8')
home=(old/'pages/index/index.ink').read_text('utf8')
home=home.replace('        selectedIdx: 0,','        selectedIdx: 0,\n        offset: 0,\n        menuItems: MENU_ITEMS.slice(0, 4),')
home=home.replace('const MENU_ITEMS = [',"""const MENU_ITEMS = [
  { key: 'weekly', label: '数镜周报  ·  语音查数与展示', url: '/pages/report' },""")
home=home.replace('menuItems: MENU_ITEMS,','menuItems: MENU_ITEMS.slice(0, 4),\n    offset: 0,')
for idx in ('idx','idx2'):
    home=home.replace('selectedIdx: '+idx+',',f'''selectedIdx: {idx},
        offset: Math.max(0, {idx} - 3),
        menuItems: MENU_ITEMS.slice(Math.max(0, {idx} - 3), Math.max(0, {idx} - 3) + 4),''')
home=home.replace('selectedIdx === index','selectedIdx === index + offset').replace('▲▼选择 Enter确认','前后滑动选择 · 单击进入')
(out/'pages/index/index.ink').write_text(home,'utf8')
report=(here/'report.template').read_text('utf8')
client=(here.parent/'web/client.js').read_text('utf8')
report=report.replace('// CLIENT',client).replace('SERVER_ORIGIN',json.dumps(base.rstrip('/')))
(out/'pages/report.ink').write_text(report,'utf8')
standalone=dest/'weekly_standalone'
(standalone/'pages').mkdir(parents=True,exist_ok=True)
(standalone/'pages/report.ink').write_text(report,'utf8')
# Compile the same page into a local, same-origin browser harness for layout checks.
script=report.split('<script setup>')[1].split('</script>')[0]
script=script.replace("import wx from 'wx'", "const wx={navigateBack:()=>location.assign('/')}").replace('export default {','const glasses={')
script=script.replace('DataLens('+json.dumps(base.rstrip('/'))+')',"DataLens('')")
layout=report.split('<page>')[1].split('</page>')[0]
styles=report.split('<style>')[1].split('</style>')[0]
if not cloud:
    (here.parent/'web/weekly.js').write_text(script+'\nmount(glasses,'+json.dumps(layout,ensure_ascii=False)+','+json.dumps(styles)+')\n','utf8')
config=dict(config,pages=['pages/report'])
config['window']['navigationBarTitleText']='数镜周报'
(standalone/'app.json').write_text(json.dumps(config,indent=2,ensure_ascii=False)+'\n','utf8')
(standalone/'app.js').write_text("export default { data: {}, onLaunch() {} }\n",'utf8')
(standalone/'AGENTS.md').write_text("# 数镜周报\n查门店周报、比较两周金额。个人查询只在眼镜展示。不得用语音确认展示，必须在待确认页由用户明确操作。\n",'utf8')
if cloud:
    for folder, names in [(out,['app.json','pages/index/index.ink','pages/report.ink']),
                          (standalone,['app.json','app.js','AGENTS.md','pages/report.ink'])]:
        with ZipFile(dest/(folder.name+'.zip'),'w',ZIP_DEFLATED) as z:
            for name in names:
                z.write(folder/name,name)

# Only bundle known project files, even when a developer has local settings.
original_pages=json.loads((old/'app.json').read_text('utf8'))['pages']
files=['app.json','app.js','AGENTS.md','utils/api.js','utils/config.js',
       'utils/format.js','utils/mock.js']+[p+'.ink' for p in original_pages]
for integrated in (False, True):
    name='storesystem-weekly.zip' if integrated else 'storesystem-original.zip'
    with ZipFile(dest/name,'w',ZIP_DEFLATED) as z:
        for path in files+(['pages/report.ink'] if integrated else []):
            if integrated and path in ('app.json','pages/index/index.ink','pages/report.ink'):
                z.write(out/path,path)
            elif integrated and path=='AGENTS.md':
                z.writestr(path,(old/path).read_text('utf8')+'\n'+(standalone/path).read_text('utf8'))
            else:
                z.write(old/path,path)
    with ZipFile(dest/name) as bundle:
        routes=json.loads(bundle.read('app.json'))['pages']
        if bundle.testzip() or any(p+'.ink' not in bundle.namelist() for p in routes):
            raise ValueError('Incomplete AIUI package: '+name)
