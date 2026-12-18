from tasks_django import *

app(96,settings,(",'first'",""),[T('已注册 first',"apps.is_installed('first')",True,'加入 INSTALLED_APPS。'),T('Django 检查通过','[e.id for e in run_checks() if e.is_serious()]',[],'检查模板、中间件与路由配置。')],
    'from django.apps import apps\nfrom django.core.checks import run_checks\nprint(list(apps.app_configs),run_checks())',target='hellodjango/settings.py',extra={'static/readme.txt':'存放静态文件'})
app(97,'''def hello(request):
    return HttpResponse('<h1>欢迎学习 Django</h1>')
routes = [path('hello/',hello)]''',('h1','h2'),[T('响应正常',"client.get('/hello/').status_code",200,'检查路由末尾斜杠。'),T('一级标题',"""'<h1>欢迎学习 Django</h1>' in client.get('/hello/').content.decode()""",True,'成对使用 h1 标签。')],"preview(client.get('/hello/'))")
fruit="""import random
def home(request):
    pool = json.loads(Path('sample.json').read_text(encoding='utf8'))['fruits']
    return render(request,'index.html',{'fruits': random.sample(pool,min(len(pool),3))})
"""
tpl='<ul>{% for name in fruits %}<li>{{ name }}</li>{% empty %}<li>暂无推荐</li>{% endfor %}</ul>'
app(98,fruit,(',3)',',2)'),[T('抽取三个水果','len(choices())',3,'修改 sample 的抽取数量。'),T('无重复且来自候选池','all(len(set(v))==3 and set(v)<=set(__fixture__["fruits"]) for v in (choices() for _ in range(6)))',True,'每个请求单独无放回抽样。')],extra={'templates/index.html':tpl},prep="import re\ndef choices(): return re.findall('<li>(.*?)</li>',client.get('/').content.decode())")
app(99,tpl,('暂无推荐',''),[T('逐项显示',"render_to_string('index.html',{'fruits':['梨','桃']}).count('<li>')",2,'每个名字对应一个 li。'),T('空列表反馈',"""'暂无推荐' in render_to_string('index.html',{'fruits':[]})""",True,'使用 for 的 empty 分支。')],extra={'feature.py':'from views import *\n'+fruit},target='templates/index.html',prep='from django.template.loader import render_to_string')
app(100,models.replace('managed = False','managed = True'),('default=0','default=1'),[T('教师关联一个学科',"Teacher.objects.first().subject.no",1,'检查外键关联。'),T('新教师评价从零开始','[Teacher().good_count,Teacher().bad_count]',[0,0],'两个评价数的默认值应为 0。'),T('表字段',"[f.name for f in Teacher._meta.fields]",['no','name','subject','sex','birth','photo','intro','good_count','bad_count'],'保留所有教师属性。')],"print(list(Teacher.objects.values()))",target='polls/models.py')
app(101,models,("db_column='sno'","db_column='subject_no'"),[T('既有表保持非托管','[m._meta.managed for m in [Subject,Teacher]]',[False,False],'两个 Meta 都设置 managed。'),T('列映射',"[Teacher._meta.get_field(x).column for x in ('subject','good_count','bad_count')]",['sno','gcount','bcount'],'分别设置 db_column。')],"print([f.column for f in Teacher._meta.fields])",target='polls/models.py')
adm="""from django.contrib import admin
class Subjects(admin.ModelAdmin):
    ordering = ('no',)
    search_fields = ('name',)
    list_display = ('no','name','intro','is_hot')
class Teachers(admin.ModelAdmin):
    ordering = ('no',)
    search_fields = ('name',)
    list_display = ('no','name','sex','birth','good_count','bad_count','subject')
admin.site.register(Subject,Subjects)
admin.site.register(Teacher,Teachers)
"""
adminmain="login_as()\npreview(client.get('/admin/polls/subject/'))"
app(120,adm,('admin.site.register(Teacher,Teachers)',''),[T('注册两张表','all(feature.admin.site.is_registered(m) for m in (Subject,Teacher))',True,'注册遗漏的模型。'),T('后台增查改删','roundtrip()',True,'以测试管理员提交表单并核对记录变化。')],adminmain,prep="""
def roundtrip():
    login_as()
    base='/admin/polls/subject/'
    client.post(base+'add/',{'name':'实验'})
    n=Subject.objects.get(name='实验').pk
    url=base+str(n)+'/'
    assert client.get(url+'change/').status_code==200
    client.post(url+'change/',{'name':'新实验'})
    assert Subject.objects.get(pk=n).name=='新实验'
    client.post(url+'delete/',{'post':'yes'})
    return not Subject.objects.filter(pk=n).exists()
""")
app(121,adm,("ordering = ('no',)","ordering = ('-no',)"),[T('升序且可搜索',"[[r[m].ordering,r[m].search_fields] for m in (Subject,Teacher)]",[[['no'],['name']]]*2,'两个管理类均配置 ordering 和 search_fields。'),T('后台展示字段',"[r[Subject].list_display,r[Teacher].list_display]",[['no','name','intro','is_hot'],['no','name','sex','birth','good_count','bad_count','subject']],'检查列表字段顺序。')],adminmain,prep='r=feature.admin.site._registry')
features="""def home(request):
    return render(request,'subjects.html',{'subjects':Subject.objects.order_by('no')})
def teachers(request):
    key = request.GET.get('sno','')
    s = Subject.objects.filter(pk=int(key)).first() if key.isdecimal() else None
    if not s: return redirect('/')
    return render(request,'teachers.html',{'s':s,'teachers':s.teacher_set.order_by('no')})
routes=[path('teachers/',teachers)]
"""
templates={'templates/subjects.html':'''{% for s in subjects %}
<h3>{{ s.name }} {% if s.is_hot %}热门{% endif %}</h3>
<p>{{ s.intro }}</p><a href="/teachers/?sno={{ s.no }}">查看教师</a>
{% endfor %}''','templates/teachers.html':'''<h2>{{ s.name }}</h2>{% for t in teachers %}<p>{{ t.name }} · {{ t.no }}</p>{% empty %}暂无教师{% endfor %}'''}
app(122,features,("order_by('no')","order_by('-no')"),[T('按编号展示入口',r"""re.findall(r'sno=(\d+)',body)""",[str(n) for n in range(1,12)],'按编号升序。'),T('热门标志与介绍',"[body.count('热门'),'全栈软件测试课程' in body]",[7,True],'模板按 is_hot 区分。')],extra=templates,prep="import re\nbody=client.get('/').content.decode()")
app(123,features,("s.teacher_set","Teacher.objects"),[T('只列目标教师',"re.findall('· ([0-9]+)',get(1).content.decode())",['1','3'],'通过反向关系筛选。'),T('非法编号返回首页',"[get(k).get('Location') for k in ['x',99]]",['/','/'],'先校验编号。'),T('暂未开课',"'暂无教师' in get(2).content.decode()",True,'提供空列表提示。')],"preview(client.get('/teachers/?sno=1'))",templates,prep="import re\ndef get(k): return client.get('/teachers/',{'sno':k})")
app(124,"{% load static %}<img src=\"{% static 'images/demo.png' %}\">"+templates['templates/teachers.html'],('images/','image/'),[T('模板路径',"""'/static/images/demo.png' in html""",True,'注意 images 目录的名称。'),T('加载本地 PNG',"(lambda r: (r.get('Content-Type'),r.close())[0])(client.get('/static/images/demo.png'))",'image/png','检查开发环境的静态路由。')],"""from PIL import Image
Path('static/images').mkdir(parents=True,exist_ok=True)
Image.new('RGB',(128,80),'skyblue').save('static/images/demo.png')
preview(client.get('/teachers/?sno=1'))
Path('out/demo.png').write_bytes(Path('static/images/demo.png').read_bytes())""",{**templates,'feature.py':'from views import *\n'+features+"""from django.contrib.staticfiles.views import serve
routes.append(path('static/<path:path>',serve,{'insecure':True}))
"""},'templates/teachers.html','graphics',"html=client.get('/teachers/?sno=1').content.decode()",note='静态图与页面分别输出，路由仅用于开发练习。')
votetests=[T('好评计数',"""post('/praise/',1).json()""",{'code':20000,'count':6},'检查加一和回读。'),T('差评计数与落库',"""[post('/criticize/',1).json()['count'],Teacher.objects.get(pk=1).bad_count]""",[2,2],'核对更新字段。'),T('非法与缺失教师',"""[post('/praise/',k).status_code for k in ('x',90)]""",[400,404],'区分格式错误和记录不存在。')]
votecheck="login_as()\ndef post(path,key): return client.post(path,{'tno':key})"
runvote="login_as()\npreview(client.post('/praise/',{'tno':1}))\npreview(client.post('/criticize/',{'tno':1}))"
app(126,views,("vote(request,'bad_count')","vote(request,'good_count')"),votetests,runvote,target='views.py',prep=votecheck)
app(127,'''def enroll():
    for n in ['testA','testB']:
        User.objects.create_user(username=n,password='demo-only-'+n)''',("['testA','testB']","['testA']"),[T('两位虚构用户','User.objects.count()',2,'循环创建两个用户。'),T('哈希验证',"""all(User.objects.get(username=n).check_password('demo-only-'+n) for n in ('testA','testB'))""",True,'使用 create_user。'),T('字段约束',"""[User._meta.get_field('username').unique,User.objects.first().last_login]""",[True,None],'用户名唯一，首次登录前为空。')],"feature.enroll()\nprint(list(User.objects.values('username','last_login')))")
form='<form method="post">{% csrf_token %}<input name="username"><input type="password" name="password"><button>登录</button></form>'
signin="""def signin(request):
    if request.method=='POST':
        user = auth.authenticate(request,username=request.POST.get('username'),password=request.POST.get('password'))
        if user is None: return HttpResponse('登录失败',status=400)
        auth.login(request,user)
        return redirect('/')
    return render(request,'login.html')
routes=[path('login/',signin)]
"""
authfiles={'templates/login.html':form}
app(128,form,('{% csrf_token %}',''),[T('用户名与密码',"""all(x in html for x in ('name="username"','type="password"','method="post"'))""",True,'核对表单字段。'),T('真实 CSRF 隐藏域',"""'csrfmiddlewaretoken' in html and 'csrftoken' in c.cookies""",True,'提交前用模板标签生成令牌。'),T('无令牌拒绝提交',"c.post('/login/',{}).status_code",403,'保留 CSRF 中间件。')],"preview(client.get('/login/'))",{'feature.py':'from views import *\n'+signin},'templates/login.html',prep="c=Client(enforce_csrf_checks=True)\nhtml=c.get('/login/').content.decode()")
app(129,'''from PIL import Image, ImageDraw
import io,secrets
def home(request):
    if request.method=='POST':
        saved=request.session.pop('code',None)
        return JsonResponse({'ok':bool(saved and saved==request.POST.get('code'))})
    code=''.join(secrets.choice('ABCDEFGHJKLMNPQRSTUVWXYZ23456789') for _ in range(4))
    request.session['code']=code
    img=Image.new('RGB',(110,40),'white')
    ImageDraw.Draw(img).text((18,12),code,fill='navy')
    buf=io.BytesIO()
    img.save(buf,'PNG')
    return HttpResponse(buf.getvalue(),content_type='image/png')''',('range(4)','range(3)'),[T('PNG 与四位测试码',"[r['Content-Type'],len(code)]",['image/png',4],'每次抽四个字符。'),T('一次性校验',"[client.post('/',{'code':code}).json()['ok'] for _ in range(2)]",[True,False],'提交后弹出保存的值。')],deps='graphics',prep="r=client.get('/')\ncode=client.session['code']")
app(130,signin,('auth.login(request,user)','pass'),[T('匿名入口',"""'登录' in client.get('/').content.decode()""",True,'首页检查认证状态。'),T('失败提示',"""attempt('bad').content.decode()""",'登录失败','使用统一提示。'),T('登录后首页',"[attempt('demo-only').get('Location'),client.get('/').content.decode()]",['/','xiao'],'调用 login 写入会话。')],"""User.objects.create_user('xiao',password='demo-only')
preview(client.post('/login/',{'username':'xiao','password':'demo-only'}))
preview(client.get('/'))""",authfiles,prep="client=Client()\ndef attempt(p): return client.post('/login/',{'username':'xiao','password':p})")
app(131,"""def signout(request):
    if request.method=='POST': auth.logout(request)
    return redirect('/')
routes=[path('logout/',signout)]""",("=='POST'","=='GET'"),[T('返回首页',"client.post('/logout/').get('Location')",'/',"使用 redirect。"),T('注销后无法投票',"client.post('/praise/',{'tno':1}).status_code",401,'调用 auth.logout 清除会话。')],"login_as()\npreview(client.post('/logout/'))\npreview(client.get('/'))",prep='login_as()')
app(132,"""SESSION_ENGINE='django.contrib.sessions.backends.cache'
SESSION_CACHE_ALIAS='default'
SESSION_COOKIE_AGE=86400
SESSION_EXPIRE_AT_BROWSER_CLOSE=True""",('86400','3600'),[T('一天有效期','client.session.get_expiry_age()',86400,'一天等于 86400 秒。'),T('会话 Cookie 与缓存',"[client.session.get_expire_at_browser_close(),settings.SESSION_CACHE_ALIAS,settings.SESSION_ENGINE]",[True,'default','django.contrib.sessions.backends.cache'],'使用 default 测试缓存与会话 Cookie。')],"from django.conf import settings\nprint(client.session.get_expiry_age(),client.session.get_expire_at_browser_close())",target='options.py')
app(133,views,('if not request.user.is_authenticated:', 'if False:'),[T('匿名票无效',"""[Client().post('/praise/',{'tno':1}).status_code,Teacher.objects.get(pk=1).good_count]""",[401,5],'在更新之前检查登录。'),*votetests[:2]],runvote,target='views.py',prep=votecheck)

