from tasks_django import app,T
from tasks_python import exercise
comments="""posts={8:[{'id':i,'body':f'评论{i}'} for i in range(1,4)]}
def comments(request,article):
    if article not in posts:return JsonResponse({'error':'文章不存在'},status=404)
    rows=posts[article]
    if request.method=='POST':
        if not request.user.is_authenticated:return JsonResponse({'error':'需要登录'},status=401)
        text=request.POST.get('body','').strip()
        if not text:return JsonResponse({'error':'请填写内容'},status=400)
        item={'id':len(rows)+1,'body':text}
        rows.append(item)
        return JsonResponse(item,status=201)
    page=int(request.GET.get('page',1))
    start=(page-1)*2
    return JsonResponse({'count':len(rows),'items':rows[start:start+2]})
routes=[path('articles/<int:article>/comments/',comments)]
"""
url="url='/articles/8/comments/'\n"
app(180,comments,('(page-1)*2','page*2'),[T('第二页一条评论',"client.get(url,{'page':2}).json()",{'count':3,'items':[{'id':3,'body':'评论3'}]},'页码从 1 开始。'),T('文章缺失',"client.get('/articles/99/comments/').status_code",404,'先验证父资源存在。')],url+"preview(client.get(url,{'page':2}))",note='在选填说明中记录接口约定。')
app(181,comments,('status=201','status=200'),[T('匿名拒绝',"Client().post(url,{'body':'测试'}).status_code",401,'检查身份。'),T('空内容拒绝',"client.post(url,{'body':'  '}).status_code",400,'检查去空格后的内容。'),T('新增并回读',"""[client.post(url,{'body':'测试'}).status_code,client.get(url).json()['count']]""",[201,4],'创建成功返回 201。')],url+"login_as()\npreview(client.post(url,{'body':'新评论'}))",prep='feature.posts[8]=feature.posts[8][:3]\nlogin_as()',note='在选填说明中记录接口约定。')
for i in [191,231]:
    middle="""from uuid import uuid4
from django.http import HttpResponse
def trace(get_response):
    def inner(request):
        request.trace=uuid4().hex
        if request.path=='/ping/':response=HttpResponse('pong')
        else:response=get_response(request)
        response['X-Request-ID']=request.trace
        return response
    return inner
class Timer:
    def __init__(self,get_response):self.get_response=get_response
    def __call__(self,request):
        from time import perf_counter
        t=perf_counter()
        response=self.get_response(request)
        response['X-Elapsed']=str(perf_counter()-t)
        return response
"""
    app(i,middle,('self.get_response(request)','HttpResponse("跳过下游")') if i==191 else ("response['X-Request-ID']=request.trace","response['X-Request-ID']='constant'"),[T('请求与响应编号一致',"""r['X-Request-ID']==r.content.decode()""",True,'下游读取 request.trace，响应头复用这一编号。'),T('提前返回与请求隔离',"""[ping.content.decode(),ping['X-Request-ID']!=r['X-Request-ID']]""",['pong',True],'每次请求生成新编号。'),T('类式计时中间件',"""float(r['X-Elapsed'])>=0""",True,'先调用下游再记录用时。')],"""r=client.get('/')
ping=client.get('/ping/')
print(r.headers,ping.headers)
preview(r)""",target='middleware.py',extra={'options.py':"from hellodjango.settings import MIDDLEWARE\nMIDDLEWARE[:0]=['middleware.Timer','middleware.trace']", 'feature.py':"from views import *\ndef home(request):return HttpResponse(request.trace)"})
exercise(188,"""import sqlite3
def ingest(rows):
    db=sqlite3.connect(':memory:')
    db.execute('PRAGMA foreign_keys=ON')
    db.execute('CREATE TABLE orders(id INTEGER PRIMARY KEY)')
    db.execute('CREATE TABLE lines(id INTEGER PRIMARY KEY, order_id INT REFERENCES orders, qty INT CHECK(qty>0))')
    with db:
        for tag,n,parent,qty in sorted(rows,key=lambda row: row[0]!='order'):
            if tag=='order':db.execute('INSERT INTO orders VALUES(?)',(n,))
            else:db.execute('INSERT INTO lines VALUES(?,?,?)',(n,parent,qty))
    return db.execute('SELECT count(*) FROM lines').fetchone()[0]""",('qty>0','qty>=0'),"print('明细行',ingest(data))",[T('顺序无关',"ingest(__fixture__)",1,'先写订单，再写明细。'),T('拒绝孤立、重复和零数量明细',"[invalid(x) for x in [[2,9,1],[1,8,1],[2,8,0]]]",[True]*3,'保留外键、主键和正整数约束。')],[['line',1,8,2],['order',8,None,None]],prep="""def invalid(x):
    try:ingest(__fixture__+[['line',*x]])
    except sqlite3.IntegrityError:return True
    return False""",group='数据库应用')
for i in (213,214):
    code="""import sqlite3
def replay(events):
    db=sqlite3.connect(':memory:')
    db.executescript('''
      CREATE TABLE orders(id PRIMARY KEY, state);
      INSERT INTO orders VALUES(8,'pending');
      CREATE TABLE attempt(id PRIMARY KEY,order_id,result);
      CREATE TABLE ledger(order_id PRIMARY KEY,event UNIQUE);
    ''')
    for key,event,attempt in events:
        with db:
            if event=='start':
                db.execute("INSERT OR IGNORE INTO attempt VALUES(?,8,'pending')",(attempt,))
            elif event=='failed':
                db.execute("UPDATE attempt SET result='failed' WHERE id=? AND result='pending'",(attempt,))
            elif event=='verified':
                changed=db.execute("UPDATE attempt SET result='paid' WHERE id=? AND result='pending'",(attempt,)).rowcount
                if changed:
                    db.execute('INSERT OR IGNORE INTO ledger VALUES(8,?)',(key,))
                    db.execute("UPDATE orders SET state='paid' WHERE id=8")
            elif event=='timeout':
                db.execute("UPDATE orders SET state='checking' WHERE state='pending'")
    return [db.execute('SELECT state FROM orders').fetchone()[0],
            db.execute('SELECT count(*) FROM attempt').fetchone()[0],
            db.execute('SELECT count(*) FROM ledger').fetchone()[0]]
"""
    events=[[1,'start','A'],[2,'failed','A'],[3,'start','B'],[4,'return','B'],[5,'timeout','B'],[6,'verified','B'],[6,'verified','B']]
    exercise(i,code,("event=='verified'","event=='return'") if i==213 else ("event=='timeout'","event=='return'"),"for i in range(1,len(data)+1):print(data[i-1], replay(data[:i]))",[T('页面返回不确认支付','replay(__fixture__[:4])',['pending',2,0],'只有已核实的模拟通知能确认。'),T('超时进入待核对','replay(__fixture__[:5])',['checking',2,0],'超时不等于失败。'),T('两次尝试只记一笔','replay(__fixture__)',['paid',2,1],'关联支付尝试并在事务内去重。')],events,note='离线事件流。verified 表示模拟服务已校验的通知，return 只表示页面返回。',group='数据库应用')
conf="[program:web]\ndirectory=/srv/demo\ncommand=/srv/demo/venv/bin/uwsgi --ini conf/web.ini\nuser=app\nautostart=true\nautorestart=unexpected\nstopsignal=QUIT\nredirect_stderr=true\nstdout_logfile=/srv/demo/logs/web.log\n\n[program:worker]\ndirectory=/srv/demo\ncommand=/srv/demo/venv/bin/celery -A demo worker\nuser=app\nautostart=true\nautorestart=unexpected\nredirect_stderr=true\nstdout_logfile=/srv/demo/logs/worker.log"
exercise(215,conf,('autorestart=unexpected','autorestart=false'),"""from configparser import ConfigParser
cfg=ConfigParser(interpolation=None)
cfg.read('supervisor.ini',encoding='utf8')
print({k:dict(cfg[k]) for k in cfg.sections()})""",[T('两个前台进程','cfg.sections()',['program:web','program:worker'],'独立编写两个 program 段。'),T('目录、权限和重启策略',"""all(cfg[k]['user']=='app' and cfg[k]['directory']=='/srv/demo' and cfg[k].getboolean('autostart') and cfg[k]['autorestart']=='unexpected' for k in cfg.sections())""",True,'设置 autostart 和 autorestart。'),T('日志独立',"""len(set(cfg[k]['stdout_logfile'] for k in cfg.sections()))""",2,'避免两项服务共用日志。')],['web','worker'],target='supervisor.ini',note='通过 ConfigParser 读取并测试配置，不会拉起真实 Web 服务和队列。')

