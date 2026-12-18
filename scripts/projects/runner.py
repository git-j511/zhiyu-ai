"""One learner workspace, one new Pyodide worker. The network is disabled."""
import base64, contextlib, importlib, json, os, pathlib, runpy, sys, traceback, io
from pathlib import Path

class Console(io.StringIO):
    def write(self, chunk):
        if self.tell()+len(chunk)>48000:
            raise ValueError("输出超过 48000 个字符，请缩短调试信息。")
        return super().write(chunk)

def detail(exc):
    frames=traceback.extract_tb(exc.__traceback__)
    lines=[f'  {Path(f.filename).name} 第 {f.lineno} 行  {f.line or ""}' for f in frames if '/lab/' in f.filename or f.filename in ('main.py','check.py')]
    if isinstance(exc,SyntaxError):
        lines.append(f'{exc.filename} 第 {exc.lineno} 行  {exc.text or ""}')
    return ('\n'.join(lines[-5:]+[type(exc).__name__+' · '+str(exc)]))[-1500:]

def capture(folder):
    assets=[]
    budget=4500000
    for f in sorted(folder.glob('*'))[:12]:
        if not f.is_file() or f.is_symlink():continue
        if f.stat().st_size>budget:
            assets.append(dict(name=f.name,large=True))
            continue
        b=f.read_bytes()
        budget-=len(b)
        assets.append(dict(name=f.name,data=base64.b64encode(b).decode('ascii'),size=len(b)))
    return assets

def run_project(job):
    root=Path('/home/pyodide/lab')
    root.mkdir(parents=True,exist_ok=True)
    os.chdir(root)
    sys.path.insert(0,str(root))
    sys.dont_write_bytecode=True
    result=dict(out='',error='',checks=[],artifacts=[])
    console=Console()
    folder=root/'out'
    folder.mkdir(exist_ok=True)
    try:
        for name,content in job['files'].items():
            path=(root/name).resolve()
            if not path.is_relative_to(root):raise ValueError('项目路径无效')
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_text(content,encoding='utf8')
        importlib.invalidate_caches()
        sys.stdin=io.StringIO(job.get('input',''))
        with contextlib.redirect_stdout(console),contextlib.redirect_stderr(console):
            if job.get('setup'):
                runpy.run_path(str(root/'fixtures.py'),run_name='__main__')
            scope=runpy.run_path(str(root/'main.py'),run_name='__main__')
            os.chdir(root)
            result['artifacts']=capture(folder)
            if job['judge']:
                # Test expectations come from the lesson, never from the student's files.
                checkenv=dict(scope)
                checkenv['__name__']='__checks__'
                checkenv['__fixture__']=job.get('fixture',{})
                if job.get('prepare'):
                    exec(compile(job['prepare'],'check.py','exec'),checkenv)
                for label,expression,expected,tip in job['tests']:
                    try:
                        value=eval(compile(expression,'check.py','eval'),checkenv.copy())
                        value=json.loads(json.dumps(value,ensure_ascii=False,default=str))
                        passed=value==expected and (type(value) is type(expected) or (type(value),type(expected)) in [(int,float),(float,int)])
                        actual=str(value)[:460]
                    except BaseException as exc:
                        passed=False
                        actual=detail(exc)[-520:]
                    result['checks'].append(dict(ok=passed,actual=actual))
    except BaseException as exc:
        result['error']=detail(exc)
    result['out']=console.getvalue()[:48000]
    return result
json.dumps(run_project(json.loads(_project_json)),ensure_ascii=False)

