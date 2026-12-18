from tasks_django import *
import base64
app(134,'''import io,xlwt
from urllib.parse import quote
def report(request):
    book=xlwt.Workbook()
    sheet=book.add_sheet('教师')
    rows=[['姓名','简介','好评','差评','学科']]
    for t in Teacher.objects.select_related('subject').order_by('no'):
        rows.append([t.name,t.intro,t.good_count,t.bad_count,t.subject.name])
    for i,row in enumerate(rows):
        for j,x in enumerate(row): sheet.write(i,j,x)
    b=io.BytesIO()
    book.save(b)
    r=HttpResponse(b.getvalue(),content_type='application/vnd.ms-excel')
    r['Content-Disposition']="attachment; filename*=UTF-8''"+quote('老师.xls')
    return r
routes=[path('excel/',report)]''',('t.good_count,t.bad_count','t.bad_count,t.good_count'),[T('下载名称',"""'老师.xls' in unquote(r['Content-Disposition'])""",True,'对中文名称做 URL 编码。'),T('字段顺序','sheet(r).row_values(1)',['陈晨','陈晨老师',5,1,data['subjects'][0][1]],'依次输出好评、差评和学科。'),T('空表保留标题',"""(Teacher.objects.all().delete(),sheet(client.get('/excel/')).nrows)[1]""",1,'先写表头。')],"preview(client.get('/excel/'))",deps='sheets',prep="import xlrd\nfrom urllib.parse import unquote\ndef sheet(r):return xlrd.open_workbook(file_contents=r.content).sheet_by_index(0)\nr=client.get('/excel/')")
app(135,'''from reportlab.pdfgen.canvas import Canvas
def home(request):
    r=HttpResponse(content_type='application/pdf')
    r['Content-Disposition']='inline; filename="report.pdf"'
    doc=Canvas(r)
    doc.drawString(70,740,'Vote report')
    doc.showPage()
    doc.save()
    return r''',('inline','attachment'),[T('预览响应头',"""r['Content-Disposition']""",'inline; filename="report.pdf"','使用 inline。'),T('单页标题','[len(pdf.pages),pdf.pages[0].extract_text().strip()]',[1,'Vote report'],'保存一页带标题的 PDF。')],deps='reports graphics',prep="import io,pypdf\nr=client.get('/')\npdf=pypdf.PdfReader(io.BytesIO(r.content))")
app(136,'''def chart(request):
    rows=Teacher.objects.order_by('no')
    return JsonResponse({'names':[t.name for t in rows],
                         'good':[t.good_count for t in rows],
                         'bad':[t.bad_count for t in rows]})
routes=[path('teachers_data/',chart)]''',('t.bad_count','t.good_count'),[T('保留同名教师',"chart()['names']",['陈晨','许诺','陈晨','沈青'],'不要按名字去重。'),T('双系列逐项对应',"[chart()['good'],chart()['bad']]",[[5,4,7,2],[1,0,2,3]],'核对好评和差评字段。'),T('空数据',"(Teacher.objects.all().delete(),chart())[1]",dict(names=[],good=[],bad=[]),'空数组也要返回。')],"preview(client.get('/teachers_data/'))",prep="def chart(): return client.get('/teachers_data/').json()",note='结果面板用 ECharts 绘制接口返回的两组数据。')
app(137,"""LOGGING={
 'version':1,'disable_existing_loggers':False,
 'formatters':{'line':{'format':'%(asctime)s %(levelname)s %(name)s %(message)s'}},
 'handlers':{
   'console':{'class':'logging.StreamHandler','level':'INFO','formatter':'line'},
   'disk':{'class':'logging.handlers.RotatingFileHandler','filename':'out/vote.log',
           'maxBytes':65536,'backupCount':2,'level':'WARNING','formatter':'line'}},
 'loggers':{'polls':{'handlers':['console','disk'],'level':'INFO','propagate':False}}
}""",("'level':'WARNING'","'level':'INFO'"),[T('输出分级',"[h.level for h in logger.handlers]",[20,30],'终端 INFO，磁盘 WARNING。'),T('轮转文件仅记录警告',"['WARNING polls disk' in text,'console' in text,logger.handlers[1].backupCount>0]",[True,False,True],'检查文件阈值、格式和备份数量。')],"import logging\nlogger=logging.getLogger('polls')\nlogger.info('console')\nlogger.warning('disk')\ntext=Path('out/vote.log').read_text()",target='options.py')
app(138,"""from hellodjango.settings import INSTALLED_APPS, MIDDLEWARE
DEBUG=True
INTERNAL_IPS=['127.0.0.1']
if DEBUG:
    INSTALLED_APPS.append('debug_toolbar')
    MIDDLEWARE.append('debug_toolbar.middleware.DebugToolbarMiddleware')
DEBUG_TOOLBAR_CONFIG={'IS_RUNNING_TESTS':False}
""",("['127.0.0.1']","[]"),[T('仅本机开发配置',"[settings.DEBUG,settings.INTERNAL_IPS,'debug_toolbar' in settings.INSTALLED_APPS]",[True,['127.0.0.1'],True],'设置内部地址并仅在 DEBUG 下加载。'),T('请求实际 SQL 数','len(logs)',1,'在连接上捕获查询次数。')],"""from django.conf import settings
from django.test.utils import CaptureQueriesContext
with CaptureQueriesContext(connection) as logs:
    preview(client.get('/teachers/'))
print(len(logs),'次查询')""",extra={'feature.py':"""from views import *
from debug_toolbar.toolbar import debug_toolbar_urls
def teachers(request):return HttpResponse('<html><body>'+','.join(t.name for t in Teacher.objects.all())+'</body></html>')
routes=[path('teachers/',teachers)]+debug_toolbar_urls()
"""},target='options.py',note='只验证开发配置，在测试客户端用 CaptureQueriesContext 输出查询次数。')
app(139,"""def home(request):
    rows=Teacher.objects.select_related('subject')
    return JsonResponse([[t.name,t.subject.name] for t in rows],safe=False)""",(".select_related('subject')",".all()"),[T('教师与学科','listing[1]',['许诺','Python全栈'],'读取关联对象 name。'),T('SQL 查询次数','len(logs)',1,'用 select_related 合并外键查询。')],"""from django.test.utils import CaptureQueriesContext
with CaptureQueriesContext(connection) as logs:
    r=client.get('/')
    listing=r.json()
preview(r)
print(len(logs),'次查询')""")
app(140,"""def gate(get_response):
    def check(request):
        protected=['/praise/','/criticize/','/excel/','/teachers_data/']
        if request.path in protected and not request.user.is_authenticated:
            if request.headers.get('X-Requested-With')=='XMLHttpRequest':
                return JsonResponse({'error':'请登录'},status=401)
            from django.contrib.auth.views import redirect_to_login
            return redirect_to_login(request.get_full_path(),'/login/')
        return get_response(request)
    return check
routes=[path('excel/',home),path('teachers_data/',home)]
""",("'/excel/',",""),[T('异步请求被拦截',"[client.get(path,HTTP_X_REQUESTED_WITH='XMLHttpRequest').status_code for path in ('/praise/','/criticize/','/excel/','/teachers_data/')] ",[401]*4,'保护所有四条路由。'),T('保留来源页面',"""client.get('/excel/').get('Location')""",'/login/?next=/excel/','附加本地 next 地址。'),T('已登录可访问',"(login_as(),client.get('/excel/').status_code)[1]",200,'登录后继续处理。')],"preview(client.get('/excel/',HTTP_X_REQUESTED_WITH='XMLHttpRequest'))",extra={'options.py':"from hellodjango.settings import MIDDLEWARE\nMIDDLEWARE.append('feature.gate')"})
app(141,"""def home(request):
    rows=Subject.objects.order_by('no').values('no','name','intro',isHot=F('is_hot'))
    return JsonResponse(list(rows),safe=False)""",('isHot','hot'),[T('公开字段和布尔标志',"client.get('/').json()[0]",dict(no=1,name=data['subjects'][0][1],intro=data['subjects'][0][1]+'课程',isHot=True),'将 is_hot 别名设为 isHot。'),T('空表 JSON',"""(Teacher.objects.all().delete(),Subject.objects.all().delete(),client.get('/').json())[-1]""",[],'以 safe=False 输出数组。')])
drf="""from rest_framework import serializers, generics, viewsets, permissions
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError, NotFound
from rest_framework.routers import SimpleRouter
from rest_framework.pagination import PageNumberPagination
class SubjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subject
        fields = ('no','name','intro','is_hot')
class TeacherSerializer(serializers.ModelSerializer):
    class Meta:
        model = Teacher
        fields = ('no','name','intro','photo','good_count','bad_count')
"""
listview="""class Subjects(generics.ListAPIView):
    queryset = Subject.objects.order_by('no')
    serializer_class = SubjectSerializer
routes = [path('api/subjects/',Subjects.as_view())]
"""
def api(i,code,wrong,tests,run="preview(client.get('/api/subjects/'))",prep='',**kw):
    app(i,drf+code,wrong,tests,run,prep="def read(q=''):return client.get('/api/subjects/'+q).json()\n"+prep,category='Django REST',**kw)
basic=[T('编号升序',"[r['no'] for r in read()]",list(range(1,12)),'按 no 排序。'),T('只接受读取',"client.post('/api/subjects/').status_code",405,'检查允许的方法。')]
api(143,listview,(",'is_hot'",""),[T('公开属性','sorted(read()[0])',['intro','is_hot','name','no'],'逐一列出四个字段。'),T('字段白名单','list(feature.SubjectSerializer.Meta.fields)',['no','name','intro','is_hot'],'避免公开内部列。')])
api(144,"""@api_view(['GET'])
def subjects(request):
    return Response(SubjectSerializer(Subject.objects.order_by('no'),many=True).data)
routes=[path('api/subjects/',subjects)]""",("order_by('no')","order_by('-no')"),basic)
api(145,"""@api_view(['GET'])
def teachers(request):
    n=request.GET.get('sno','')
    s=Subject.objects.filter(pk=int(n)).first() if n.isdecimal() else None
    if not s: raise NotFound()
    rows=s.teacher_set.order_by('no')
    return Response({'subject':{'no':s.no,'name':s.name},'teachers':TeacherSerializer(rows,many=True).data})
routes=[path('api/teachers/',teachers)]""",('s.teacher_set','Teacher.objects'),[T('精简学科',"""get('1').json()['subject']""",{'no':1,'name':data['subjects'][0][1]},'只返回编号和名称。'),T('学科内教师',"[x['no'] for x in get('1').json()['teachers']]",[1,3],'用学科关联筛选。'),T('异常编号',"[get(n).status_code for n in ('x','99')]",[404,404],'异常输入需返回 404。')],"preview(client.get('/api/teachers/?sno=1'))","def get(k):return client.get('/api/teachers/',{'sno':k})")
api(148,listview,("order_by('no')","order_by('-no')"),basic)
api(149,"""class Resources(viewsets.ModelViewSet):
    queryset=Subject.objects.order_by('no')
    serializer_class=SubjectSerializer
    permission_classes=[permissions.IsAuthenticatedOrReadOnly]
    def get_permissions(self):
        return [permissions.AllowAny()] if self.request.method in permissions.SAFE_METHODS else [permissions.IsAdminUser()]
router=SimpleRouter()
router.register('api/subjects',Resources)
routes=router.urls
""",('permissions.IsAdminUser()','permissions.AllowAny()'),[T('匿名只能读',"[client.get(base).status_code,client.post(base,{'name':'test'}).status_code]",[200,403],'写入要求管理员权限。'),T('管理员增查改删','edit()',[201,200,200,204,404],'注册详情和列表路由。')],prep="""base='/api/subjects/'
def edit():
    login_as()
    r=client.post(base,{'name':'新学科'})
    path=base+str(r.json()['no'])+'/'
    return [r.status_code,client.get(path).status_code,client.put(path,{'name':'更新'},content_type='application/json').status_code,client.delete(path).status_code,client.get(path).status_code]""")
many={'subjects':[[n,str(n),True] for n in range(1,24)],'teachers':[]}
app(150,"""REST_FRAMEWORK={'DEFAULT_PAGINATION_CLASS':'rest_framework.pagination.PageNumberPagination','PAGE_SIZE':10}""",(':10',':8'),[T('第一页',"len(page(1)['results'])",10,'配置每页 10 条。'),T('第三页',"[r['no'] for r in page(3)['results']]",[21,22,23],'使用有序结果。')],"preview(client.get('/api/subjects/?page=3'))",extra={'feature.py':'from views import *\n'+drf+listview},target='options.py',prep="def page(n):return client.get('/api/subjects/',{'page':n}).json()",rows=many,category='Django REST')
api(151,"""class Pages(PageNumberPagination):
    page_size=5
    page_size_query_param='size'
    max_page_size=50
"""+listview.replace('    queryset','    pagination_class=Pages\n    queryset'),('page_size=5\n','page_size=6\n'),[T('默认与自定义',"[len(read(q)['results']) for q in ('','?size=3')]",[5,3],'分页器默认大小为 5。'),T('最大值',"len(read('?size=100')['results'])",50,'限制 max_page_size。')],rows={'subjects':[[n,str(n),False] for n in range(1,61)],'teachers':[]})
api(152,"""class Teachers(generics.ListAPIView):
    serializer_class=TeacherSerializer
    def get_queryset(self):
        sno=self.request.GET.get('sno','')
        if not sno.isdecimal() or int(sno)<=0: raise ValidationError('编号须为正整数')
        return Teacher.objects.filter(subject_id=int(sno)).order_by('no')
routes=[path('api/teachers/',Teachers.as_view())]""",('<=0','<0'),[T('按学科限制',"[t['no'] for t in get(1).json()]",[1,3],'查询参数应传给过滤器。'),T('缺失与非法输入',"[get(n).status_code for n in ('',0,-1,'abc')]",[400]*4,'0 也不合法。')],"preview(client.get('/api/teachers/?sno=1'))","def get(n):return client.get('/api/teachers/',{'sno':n})")

