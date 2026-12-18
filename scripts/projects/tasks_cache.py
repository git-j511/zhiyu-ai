from tasks_django import *

for i in (153,154):
    cacheview="""from django.views.decorators.cache import cache_page
@cache_page(86400)
def home(request):
    return JsonResponse(list(Subject.objects.order_by('no').values()),safe=False)
""" if i==153 else """def home(request):
    rows=cache.get('subjects')
    if rows is None:
        rows=list(Subject.objects.order_by('no').values())
        cache.set('subjects',rows,86400)
    return JsonResponse(rows,safe=False)
"""
    app(i,cacheview,('86400','0') if i==153 else ('rows is None','not rows'),[T('冷读和重复访问','hits()',[1,0],'首次只查一次，第二次命中缓存。'),T('空列表依然命中','hits(True)',[1,0],'区分 None 和空数组。'),T('过期时间约一天','ttl()',True,'缓存时间传入 86400 秒。')],"""from django.test.utils import CaptureQueriesContext
for _ in range(2):
    with CaptureQueriesContext(connection) as logs:
        result=client.get('/')
    print(result.status_code,len(result.json()),'条记录，SQL 次数',len(logs))
""",prep="""def hits(empty=False):
    if empty:
        Teacher.objects.all().delete()
        Subject.objects.all().delete()
    cache.clear()
    counts=[]
    for _ in range(2):
        with CaptureQueriesContext(connection) as logs: client.get('/')
        counts.append(len(logs))
    return counts
def ttl():
    import time
    return any(t and 86340<t-time.time()<=86401 for t in cache._expire_info.values())
""")
app(157,r"""import re,secrets
def code(number):
    if not re.fullmatch(r'1[3-9][0-9]{9}',number):return None
    return str(secrets.randbelow(1000000)).zfill(6)
def home(request):
    return JsonResponse({'code':code(request.GET.get('phone',''))})""",('[3-9]','[0-9]'),[T('合法测试号码',"len(feature.code('13800000000'))",6,'补足六位。'),T('非法输入',"""[feature.code(x) for x in ('11000000000','123','138００００００００')]""",[None]*3,'检查第二位和 ASCII 数字。'),T('前导零',"""zero()""",'000007','使用 zfill。')],"preview(client.get('/?phone=13800000000'))",prep="from unittest.mock import patch\ndef zero():\n    with patch('secrets.randbelow',return_value=7):return feature.code('13800000000')",note='只生成本机测试码。')
app(158,'''from PIL import Image
from django.core.files.storage import InMemoryStorage
from django.core.files.base import ContentFile
from django.middleware.csrf import get_token
store=InMemoryStorage()
def home(request):
    if request.method=='GET':
        return HttpResponse(f'<form method="post" enctype="multipart/form-data"><input type="hidden" name="csrfmiddlewaretoken" value="{get_token(request)}"><input type="file" name="photo"><button>提交</button></form>')
    file=request.FILES.get('photo')
    if not file: return HttpResponse(status=400)
    try:
        image=Image.open(file)
        image.verify()
        if image.format!='PNG':return HttpResponse(status=400)
    except (OSError,ValueError,SyntaxError): return HttpResponse(status=400)
    file.seek(0)
    return JsonResponse({'file':store.save('demo.png',ContentFile(file.read()))})
''',("image.format!='PNG'","image.format=='GIF'"),[T('内存与临时文件','[upload(),temporary()]',[200,200],'通过文件接口读取。'),T('伪装文件与缺失文件',"[upload('JPEG'),client.post('/').status_code]",[400,400],'使用 Pillow 检查真实格式。')],"""from io import BytesIO
from PIL import Image
from django.test import override_settings
def upload(fmt='PNG'):
    buf=BytesIO()
    Image.new('RGB',(15,15),'blue').save(buf,fmt)
    buf.seek(0)
    buf.name='image.png'
    return client.post('/',{'photo':buf}).status_code
def temporary():
    with override_settings(FILE_UPLOAD_MAX_MEMORY_SIZE=1): return upload()
print('上传响应',upload())""",deps='graphics')
app(159,"""from collections import deque
from uuid import uuid4
jobs,queue={},deque()
def home(request):
    if request.method=='POST':
        key=uuid4().hex
        jobs[key]={'type':request.POST.get('kind'),'status':'queued'}
        queue.append(key)
        return JsonResponse({'id':key},status=202)
    return JsonResponse(jobs[request.GET['id']])
def consume():
    key=queue.popleft()
    job=jobs[key]
    job['status']='done' if job['type'] in ('sms','copy') else 'failed'
    return key
""",('popleft()','pop()'),[T('不同任务独立排队',"""[a!=b,status(a),status(b)]""",[True,'queued','queued'],'创建任务后立即返回。'),T('先进先出',"""[feature.consume()==a,status(a),status(b)]""",[True,'done','queued'],'队首取出一个任务。'),T('第二项完成',"""[feature.consume()==b,status(b)]""",[True,'done'],'只更新已消费任务。')],"""def submit(kind): return client.post('/',{'kind':kind}).json()['id']
def status(key): return client.get('/',{'id':key}).json()['status']
for kind in ('sms','copy'):
    key=submit(kind)
    print(key,status(key))
    feature.consume()
    print(key,status(key))""",prep="a=submit('sms')\nb=submit('copy')",note='队列在本机消费，不会实际发短信或上传文件。')
app(160,"""from django.test import TestCase
from django.contrib.auth.models import User
from polls.models import Teacher
class VoteTests(TestCase):
    def post(self,n):
        return self.client.post('/praise/',{'tno':n})
    def test_anonymous(self):
        self.assertEqual(self.post(1).status_code,401)
        self.assertEqual(Teacher.objects.get(pk=1).good_count,5)
    def test_praise(self):
        self.client.force_login(User.objects.create(username='test'))
        self.assertEqual(self.post(1).status_code,200)
        self.assertEqual(Teacher.objects.get(pk=1).good_count,6)
    def test_missing(self):
        self.client.force_login(User.objects.create(username='test'))
        self.assertEqual(self.post(999).status_code,404)""",('code,404','code,200'),[T('三个独立场景','result.testsRun',3,'分别写三个 test_ 方法。'),T('断言通过','result.wasSuccessful()',True,'检查缺失教师和匿名返回码。')],"""import unittest
from tests import VoteTests
suite=unittest.defaultTestLoader.loadTestsFromTestCase(VoteTests)
result=unittest.TextTestRunner(verbosity=2).run(suite)
""",target='tests.py')

