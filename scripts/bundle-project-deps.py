"""Pack local published wheels and npm tarballs for the offline edition."""
import base64, hashlib, io, json, pathlib, sys, tarfile, zipfile
src=pathlib.Path(sys.argv[1])
out=pathlib.Path(__file__).resolve().parents[1]/'dist/vendor/analysis'
notices=['Project runner · offline dependency notices\n']
allfiles=list(src.iterdir())
def blob(group,assets):
    s='window.zhiyuModules['+json.dumps(group)+']='+json.dumps({k:base64.b64encode(v).decode() for k,v in assets.items()},separators=(',',':'))+';\n'
    (out/(group+'.js')).write_text(s,'ascii',newline='\n')
    print(group,len(s))
def find(name,ext):
    f,=[p for p in allfiles if p.name.startswith(name+'-') and p.suffix==ext]
    notices.append('\n'+f.name+' · SHA256 '+hashlib.sha256(f.read_bytes()).hexdigest())
    return f
groups={
    'dj':['django','asgiref','sqlparse','djangorestframework','django_debug_toolbar','tzdata'],
    'sheets':['openpyxl','et_xmlfile','xlrd','xlwt'],
    'office':['python_docx','python_pptx','typing_extensions','xlsxwriter'],
    'reports':['reportlab','charset_normalizer','pypdf'],
    'xmlbin':['lxml'],'pdfbin':['pycryptodome']
}
for group,names in groups.items():
    assets={}
    mem=io.BytesIO()
    with zipfile.ZipFile(mem,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as dest:
        for name in names:
            wheel=find(name,'.whl')
            if group.endswith('bin'):assets[wheel.name]=wheel.read_bytes()
            with zipfile.ZipFile(wheel) as z:
                for path in z.namelist():
                    if path.endswith('/'):continue
                    if any(k in path.lower().split('/')[-1] for k in ('copyright','license','copying','notice')):
                        notices.extend([path,z.read(path).decode('utf-8','replace')])
                    if group.endswith('bin'):continue
                    # Retain Python and all resources used by the exercises. Omit
                    # translation catalogs and framework docs to reduce boot time.
                    if '/locale/' in path and not ('/zh_Hans/' in path or '/en/' in path or path.endswith('.py')):continue
                    if path.endswith(('.pyi','.map','.po','.pxd')):continue
                    if path.startswith('django/contrib/admin/static/admin/js/vendor/select2/i18n'):continue
                    if path.startswith('django/conf/locale/') and not path.endswith(('__init__.py','formats.py')):continue
                    if name=='reportlab' and '/fonts/' in path and not path.endswith(('.pfb','.ttf','.txt','.afm')):continue
                    dest.writestr(zipfile.ZipInfo(path),z.read(path),compress_type=zipfile.ZIP_DEFLATED)
    if not assets:assets['extra-'+group+'.zip']=mem.getvalue()
    blob(group,assets)
for name,group,files in [
    ('vue','projectvue',{'vue':'dist/vue.min.js'}),
    ('element-ui','element',{'element':'lib/index.js','theme':'lib/theme-chalk/index.css','icons':'lib/theme-chalk/fonts/element-icons.woff'}),
    ('bulma','bulma',{'bulma':'css/bulma.min.css'}),
    ('echarts','echarts',{'echarts':'dist/echarts.min.js'})
]:
    tgz=find(name,'.tgz')
    with tarfile.open(tgz) as t:
        for p in t.getnames():
            if p.lower() in ['package/license','package/license.txt','package/notice','package/notice.txt','package/license.md','package/licenses.txt']:
                notices.append(t.extractfile(p).read().decode('utf-8','replace'))
        blob(group,{k:t.extractfile('package/'+p).read() for k,p in files.items()})
(out/'PROJECT-LICENSE.txt').write_text('\n'.join(notices),encoding='utf8',newline='\n')

