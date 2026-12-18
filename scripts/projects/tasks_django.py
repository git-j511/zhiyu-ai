from catalog import project, src, test as T, broken
from textwrap import indent

data={'subjects':[[n+1,s,n%3!=1] for n,s in enumerate(['Python全栈+人工智能','全栈软件测试','Python全栈','全栈开发','数据分析','视觉','数学','前端','运维','艺术','外语'])],
      'teachers':[[1,'陈晨',1,5,1],[2,'许诺',3,4,0],[3,'陈晨',1,7,2],[4,'沈青',5,2,3]],
      'fruits':['草莓','橙子','香蕉','苹果','桃子']}
settings=src('''
SECRET_KEY = 'local-disposable-demo'
DEBUG = False
ROOT_URLCONF = 'urls'
ALLOWED_HOSTS = ['testserver','localhost']
TIME_ZONE = 'UTC'
DEFAULT_AUTO_FIELD = 'django.db.models.AutoField'
INSTALLED_APPS = ['django.contrib.auth','django.contrib.contenttypes','django.contrib.sessions',
                  'django.contrib.messages','django.contrib.admin','django.contrib.staticfiles',
                  'rest_framework','polls','first']
MIDDLEWARE = ['django.contrib.sessions.middleware.SessionMiddleware',
              'django.middleware.csrf.CsrfViewMiddleware',
              'django.contrib.auth.middleware.AuthenticationMiddleware',
              'django.contrib.messages.middleware.MessageMiddleware']
DATABASES = {'default': {'ENGINE':'django.db.backends.sqlite3','NAME':':memory:'}}
TEMPLATES = [{'BACKEND':'django.template.backends.django.DjangoTemplates','DIRS':['templates'],'APP_DIRS':True,
              'OPTIONS':{'context_processors':['django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth','django.contrib.messages.context_processors.messages']}}]
CACHES = {'default':{'BACKEND':'django.core.cache.backends.locmem.LocMemCache'}}
SESSION_ENGINE = 'django.contrib.sessions.backends.cache'
STATIC_URL = '/static/'
STATICFILES_DIRS = ['static']
from options import *
''')
models=src('''
from django.db import models
class Subject(models.Model):
    no = models.AutoField(primary_key=True)
    name = models.CharField(max_length=80)
    intro = models.TextField(blank=True)
    is_hot = models.BooleanField(default=False)
    class Meta:
        db_table = 'tb_subject'
        managed = False

class Teacher(models.Model):
    no = models.AutoField(primary_key=True)
    name = models.CharField(max_length=40)
    subject = models.ForeignKey(Subject, db_column='sno', on_delete=models.PROTECT)
    sex = models.CharField(max_length=8, default='未填')
    birth = models.DateField(null=True)
    photo = models.CharField(max_length=80, default='demo.png')
    intro = models.TextField(blank=True)
    good_count = models.PositiveIntegerField(db_column='gcount',default=0)
    bad_count = models.PositiveIntegerField(db_column='bcount',default=0)
    class Meta:
        db_table = 'tb_teacher'
        managed = False
''')
boot=src('''
import os, json, django
from pathlib import Path
import hashlib, sys
if sys.platform=='emscripten' and not hasattr(hashlib,'pbkdf2_hmac'):
    def pbkdf2(algorithm, password, salt, iterations, dklen=None):
        from Crypto.Protocol.KDF import PBKDF2
        from Crypto.Hash import SHA256
        if algorithm!='sha256': raise ValueError('练习环境仅支持 SHA-256')
        return PBKDF2(password, salt, dklen or 32, iterations, hmac_hash_module=SHA256)
    hashlib.pbkdf2_hmac=pbkdf2
# 一次运行只在独立 Worker 内执行一条同步调用链
os.environ['DJANGO_ALLOW_ASYNC_UNSAFE'] = 'true'
os.environ['DJANGO_SETTINGS_MODULE'] = 'hellodjango.settings'
django.setup()
from django.db import connection
from django.contrib.auth.models import User, Group, Permission
from django.contrib.contenttypes.models import ContentType
from django.contrib.admin.models import LogEntry
from django.test import Client
from polls.models import Subject, Teacher
from django.core.cache import cache
with connection.schema_editor() as schema:
    for model in (ContentType, Permission, Group, User, LogEntry, Subject, Teacher):
        schema.create_model(model)

def seed(rows):
    cache.clear()
    Teacher.objects.all().delete()
    Subject.objects.all().delete()
    for n, name, hot in rows['subjects']:
        Subject.objects.create(no=n,name=name,is_hot=hot,intro=name+'课程')
    for n, name, subject, good, bad in rows['teachers']:
        Teacher.objects.create(no=n,name=name,subject_id=subject,intro=name+'老师',good_count=good,bad_count=bad)

sample = json.loads(Path('sample.json').read_text(encoding='utf8'))
seed(sample)
client = Client()
def login_as(c=client):
    demo, _ = User.objects.get_or_create(username='demo', defaults={'is_staff':True,'is_superuser':True})
    c.force_login(demo)
    return demo

def preview(r):
    print(r.request['REQUEST_METHOD'], r.request['PATH_INFO'], r.status_code)
    t = r.get('Content-Type','')
    ext = {'application/pdf':'pdf','image/png':'png','application/vnd.ms-excel':'xls',
           'application/json':'json','text/html':'html'}.get(t.split(';')[0],'txt')
    buf = b''.join(r.streaming_content) if r.streaming else r.content
    Path('out/result.'+ext).write_bytes(buf)
    if ext=='json': print(json.dumps(json.loads(buf),ensure_ascii=False,indent=2)[:2000])
    elif ext in ('html','txt'): print(buf.decode('utf8')[:1600])
    else: print('已生成',len(buf),'字节')

def replay():
    sequence=json.loads(Path('requests.json').read_text(encoding='utf8'))
    if not isinstance(sequence,list) or len(sequence)>12:raise ValueError('请求文件应是最多 12 项的数组')
    demo=Client()
    for item in sequence:
        method=item.get('method','GET').lower()
        url=item['path']
        if not url.startswith('/') or url.startswith('//') or method not in ('post','get','put','patch','delete'):
            raise ValueError('请使用站内路径和 GET、POST、PUT、PATCH 或 DELETE 方法')
        if item.get('login') is True:login_as(demo)
        if item.get('login') is False:demo.logout()
        args={'content_type':'application/json'} if method in ('put','patch') else {}
        preview(getattr(demo,method)(url,item.get('data',{}),**args))
''')
views=src('''
from django.http import JsonResponse, HttpResponse
from django.shortcuts import render, redirect
from django.db.models import F
from django.urls import path
from django.contrib import auth
from django.contrib.auth.models import User
from django.core.cache import cache
from polls.models import Subject, Teacher
from pathlib import Path
import json
def home(request):
    return HttpResponse(request.user.username if request.user.is_authenticated else '<a href="/login/">登录</a>')
def vote(request, field):
    if not request.user.is_authenticated:
        return JsonResponse({'error':'请登录'},status=401)
    if request.method != 'POST': return JsonResponse({'error':'请提交表单'},status=405)
    tno = request.POST.get('tno','')
    if not tno.isdecimal(): return JsonResponse({'error':'编号非法'},status=400)
    item = Teacher.objects.filter(pk=int(tno))
    if not item.update(**{field:F(field)+1}):
        return JsonResponse({'error':'不存在'},status=404)
    return JsonResponse({'code':20000,'count':getattr(item.get(),field)})
def praise(request): return vote(request,'good_count')
def criticize(request): return vote(request,'bad_count')
''')
urls=src('''
from django.urls import path
from django.contrib import admin
import feature as f
urlpatterns = getattr(f,'routes',[]) + [
    path('', f.home), path('praise/',f.praise), path('criticize/',f.criticize),
    path('admin/',admin.site.urls)
]
''')
shared={'hellodjango/__init__.py':'','hellodjango/settings.py':settings,'first/__init__.py':'','polls/__init__.py':'','polls/models.py':models,'boot.py':boot,'options.py':'','urls.py':urls,'views.py':views,'feature.py':'from views import *\n'}
def app(i,body,wrong,tests,run="preview(client.get('/'))",extra=None,target='feature.py',deps='',prep='',note='',rows=None,category='Django 应用'):
    files={**shared,**(extra or {})}
    if category!='Django ORM':
        files['requests.json']='[]\n'
    if i in (127,130): deps+=' pdfbin'
    if i in (127,130):
        files['options.py']="PASSWORD_HASHERS=['local_hash.DemoHasher']\n"
        files['local_hash.py']="from django.contrib.auth.hashers import PBKDF2PasswordHasher\nclass DemoHasher(PBKDF2PasswordHasher):\n    iterations=30000  # 仅用于浏览器的虚构账号\n"
    code=('from views import *\n' if target=='feature.py' else '')+src(body)
    main='from boot import *\nimport feature\n'+src(run)
    if 'requests.json' in files:main+='\n# 可用同一个客户端连续请求项目内的接口\nreplay()\n'
    info='Django 测试客户端发起本地请求，SQLite 每次运行重建。'+note
    project(i,category,info,target,code,broken(code,*wrong),main,tests,rows if rows is not None else data,files,'dj '+deps,'seed(__fixture__)\n'+src(prep))

queries=["for name, hot in [(\"Python全栈开发\", True), (\"全栈软件测试\", False), (\"JavaEE分布式开发\", True)]:\n    Subject.objects.create(name=name, intro=name, is_hot=hot)","Subject.objects.filter(pk=2).delete()","Subject.objects.filter(pk=1).update(name=\"Python全栈+人工智能\")","Subject.objects.all()","Subject.objects.filter(name__exact=\"Python全栈+人工智能\")","Subject.objects.filter(name__contains=\"全栈\")","Subject.objects.filter(name__startswith=\"全栈\")","Subject.objects.filter(name__endswith=\"全栈\")","Subject.objects.filter(is_hot=True)","Subject.objects.filter(no__lt=10, no__gt=3)","Subject.objects.filter(no__gte=3, no__lte=7)","Subject.objects.filter(pk=1).first()","Subject.objects.order_by(\"pk\")","Subject.objects.order_by(\"-pk\")","Subject.objects.order_by(\"pk\")[:3]","Subject.objects.count()","Teacher.objects.filter(subject_id=1)","Teacher.objects.filter(subject__name__contains=\"全栈\")"]
for i,expr in enumerate(queries,102):
    rows=data
    if i==102:
        rows={'subjects':[],'teachers':[]}
        wrong=('True','False')
        tests=[T('新增三门学科',"list(Subject.objects.values_list('name',flat=True))",['Python全栈开发','全栈软件测试','JavaEE分布式开发'],'依次创建三条记录。'),
               T('热门标记',"list(Subject.objects.values_list('is_hot',flat=True))",[True,False,True],'只把第 2 门设为非热门。')]
    elif i==103:
        wrong=('pk=2','pk=4')
        tests=[T('移除 2 号',"Subject.objects.filter(pk=2).exists()",False,'按主键过滤后删除。'),T('重复执行仍保留其他学科',"(query(),list(Subject.objects.values_list('pk',flat=True)))[1]",[1,*range(3,12)],'不要误删其他记录。')]
    elif i==104:
        rows={**data,'subjects':[[1,'Python',True]]+data['subjects'][1:]}
        wrong=('pk=1','pk=3')
        tests=[T('更新名称','Subject.objects.get(pk=1).name',data['subjects'][0][1],'检查过滤条件。'),T('简介和其他学科不变',"[Subject.objects.get(pk=1).intro, Subject.objects.get(pk=3).name]",['Python课程','Python全栈'],'仅更新 1 号名称。')]
    else:
        expr='return '+expr
        wrong=[('all()','filter(is_hot=True)'),('__exact','__contains'),('__contains','__startswith'),('__startswith','__contains'),('__endswith','__contains'),('True','False'),('no__lt','no__lte'),('no__gte','no__gt'),('pk=1','pk=2'),('"pk"','"-pk"'),('"-pk"','"pk"'),(':3',':4'),('objects.count','objects.filter(is_hot=True).count'),('subject_id=1','subject_id=3'),('contains','startswith')][i-105]
        want=[[*range(1,12)],[1],[1,2,3,4],[2,4],[3],[1,3,4,6,7,9,10],[*range(4,10)],[*range(3,8)],1,[*range(1,12)],[*range(11,0,-1)],[1,2,3],11,[1,3],[1,2,3]][i-105]
        value='query()' if i==117 else "getattr(query(),'no',None)" if i==113 else '[x.no for x in query()]'
        tests=[T('初始数据的结果',value,want,'核对筛选字段、边界和排序方向。'),
               T('增加一条相似名称记录',"(Subject.objects.create(no=15,name='Python全栈+人工智能课程'),"+value+")[1]",{105:[*range(1,12),15],107:[1,2,3,4,15],114:[*range(1,12),15],115:[15,*range(11,0,-1)],117:12}.get(i,want),'注意精确匹配与包含的区别，不要硬编码行号。'),
               T('空表处理',"(Teacher.objects.all().delete(),Subject.objects.all().delete(),"+value+")[-1]",0 if i==117 else None if i==113 else [],'空结果应能正常返回。')]
    app(i,'from polls.models import Subject, Teacher\n\ndef query():\n'+indent(expr,'    '),wrong,tests,
        '''from query import query
from django.test.utils import CaptureQueriesContext
with CaptureQueriesContext(connection) as logs:
    result = query()
    if hasattr(result,'values'): result = list(result.values())
print('查询结果',result if result is not None else list(Subject.objects.values()))
for row in logs: print(row['sql'])''',target='query.py',prep='query()' if i<105 else '',rows=rows,category='Django ORM')

