"""Run only our repository's own examples in fresh Python processes."""
from pathlib import Path
import tempfile,json,sys,subprocess,os,concurrent.futures
HERE=Path(__file__).resolve().parent
data=(HERE.parents[1]/'dist/project-catalog.js').read_text(encoding='utf8')
catalog=json.loads(data.split('const projectCatalog=')[1].split(';\nconst projectRunner=')[0])
def one(i):
    spec=catalog[str(i)]
    if spec['kind']=='web':return 0
    for solution in (True,False):
        proc=subprocess.run([sys.executable,'-B','-X','utf8',__file__,'--single',str(i),str(int(solution))],text=True,capture_output=True,encoding='utf8',timeout=60)
        if proc.returncode: print(i,solution,proc.stdout[-580:],proc.stderr[-460:],flush=True)
        else:
            r=json.loads(proc.stdout)
            if r['error'] or all(x['ok'] for x in r['checks'])!=solution:
                print(i,'ref' if solution else 'starter',r['error'] or [x for x in r['checks'] if not x['ok']][:2],flush=True)
            else:continue
        return -1
    return 1
if sys.argv[1:2]==['--single']:
    p=catalog[sys.argv[2]]
    if sys.argv[3]=='1':p['files'][p['target']]=p['solution']
    p['judge']=True
    with tempfile.TemporaryDirectory() as tmp:
        worker=(HERE/'runner.py').read_text(encoding='utf8').split('json.dumps(run_project(json.loads')[0].replace("'/home/pyodide/lab'",repr(tmp+'/lab'))
        for k,v in p['files'].items():
            p['files'][k]=v.replace('/tmp/zhiyu-sc.ttf',os.environ.get('LAB_FONT','/tmp/zhiyu-sc.ttf'))
        env={}
        exec(worker,env)
        cwd=os.getcwd()
        try:
            r=env['run_project'](p)
            print(json.dumps(dict(error=r['error'],checks=r['checks'])))
        finally:
            import logging,gc
            logging.shutdown()
            gc.collect()
            os.chdir(cwd)
else:
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        ids=[int(x) for x in catalog if len(sys.argv)==1 or int(sys.argv[1])<=int(x)<=int(sys.argv[2])]
        result=list(pool.map(one,ids))
        print('passed',result.count(1),'failed',result.count(-1))
        sys.exit(int(-1 in result))

