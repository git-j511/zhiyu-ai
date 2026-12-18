from catalog import src,project,broken,test as T
import json
def exercise(i,code,wrong,run,tests,rows=None,files=None,prep='',target='solution.py',note='修改目标文件，运行 main.py 查看输出。',deps='',group='Python 工程'):
    main="""import json
from pathlib import Path
data=json.loads(Path('sample.json').read_text(encoding='utf8'))
"""+('from solution import *\n' if target=='solution.py' else '')+src(run)
    project(i,group,note,target,code,broken(code,*wrong),main,tests,rows if rows!=None else [2,3],files,deps,prep)
exercise(2,"""def greet(message):
    print(message)
if __name__=='__main__': greet('脚本已启动')""",("'脚本已启动'","'等待启动'"),"""import runpy,io,contextlib
buf=io.StringIO()
with contextlib.redirect_stdout(buf):
    m=runpy.run_path('greet.py',run_name='__main__')
    m['greet'](data[0])
lines=buf.getvalue().splitlines()
print(*lines,sep='\\n')""",[T('第一次运行','lines[0]','脚本已启动','核对初次运行文案。'),T('更改消息','lines[1]','第二次运行','转发新消息。')],['第二次运行'],target='greet.py')
exercise(4,"""from east import label as east_label
from west import label as west_label
def line():
    return east_label()+' '+west_label()""",('from west','from east'),"print(line())",[T('调用结果','line()','东 西','从不同模块导入同名函数。'),T('两个独立函数','east_label is not west_label',True,'使用 as 设置不同别名。')],['东','西'],{'east.py':"def label():return '东'",'west.py':"def label():return '西'"})
for i in (23,24):
    code="""from functools import wraps
from time import perf_counter
def timed(report):
    def decorate(fn):
        @wraps(fn)
        def call(*args,**kwargs):
            start=perf_counter()
            try:
                return fn(*args,**kwargs)
            finally:
                report(fn.__name__,perf_counter()-start)
        return call
    return decorate
"""
    exercise(i,code,('return fn(*args,**kwargs)','fn(*args,**kwargs)') if i==23 else ('report(fn.__name__,perf_counter()-start)','for _ in range(2):report(fn.__name__,perf_counter()-start)'),"""events=[]
@timed(lambda name,seconds:events.append((name,seconds)))
def add(a,b):return a+b
v=add(data[0],b=data[1])
print(v,len(events))
print(events)""",[T('关键字参数与结果','v',5,'检查 return。'),T('恰好一条有效记录',"[len(events),events[0][0],events[0][1]>=0]",[1,'add',True],'每次调用只记录一次。'),T('异常继续传播','failure()',True,'在 finally 中回调。')],prep="""def failure():
    seen=[]
    @timed(lambda n,t:seen.append(n))
    def fail():raise ValueError()
    try:fail()
    except ValueError:return seen==['fail']""")
for i in (25,262):
    exercise(i,"""from threading import Lock
from functools import wraps
def singleton(cls):
    instance=None
    lock=Lock()
    @wraps(cls)
    def build(*args,**kwargs):
        nonlocal instance
        with lock:
            if instance is None:
                instance=cls(*args,**kwargs)
        return instance
    return build
@singleton
class Config:
    def __init__(self):
        self.value=0""",("if instance is None:","if True:"),"""first=Config()
first.value=data['value']
second=Config()
print(first is second, second.value)""",[T('同一对象和状态','[first is second,second.value]',[True,7],'创建后保存实例供后续使用。'),T('初始化失败可重试','retry()',True,'只有构造成功才写入缓存。')],{'value':7},prep="""def retry():
    @singleton
    class Service:
        def __init__(self,x):self.result=1/x
    try: Service(0)
    except ZeroDivisionError:pass
    return Service(2) is Service(3)""",note='测试单实例和失败重试，锁的并发行为请结合代码复核。浏览器不启动系统线程。')
exercise(29,"""class A:
    def show(self):return 'A'
class B(A):pass
class C(A):
    def show(self):return 'C'
class D(B,C):pass""",('D(B,C)','D(C,B)'),"print([x.__name__ for x in D.mro()], D().show())",[T('方法解析顺序','[x.__name__ for x in D.mro()]',['D','B','C','A','object'],'检查多继承的声明顺序。'),T('调用位置','D().show()','C','C 在共同父类 A 之前。')],['B','C'])
for i in (30,31):
    code="""import unittest
class Cases(unittest.TestCase):
    def test_algorithm(self):
        for fn in self.functions:
            for items,key,expected in self.examples:
                with self.subTest(fn=fn,key=key):
                    self.assertEqual(fn(items,key),expected)
""" if i==30 else """import unittest
class Cases(unittest.TestCase):
    def test_algorithm(self):
        for fn in self.functions:
            for items in self.examples:
                with self.subTest(items=items):
                    saved=items.copy()
                    self.assertEqual(fn(items),sorted(saved))
                    self.assertEqual(items,saved)
"""
    alg="""from bisect import bisect_left
def linear(items,k):return items.index(k) if k in items else -1
def binary(items,k):
    i=bisect_left(items,k)
    return i if i<len(items) and items[i]==k else -1
good=[linear,binary]
def last(items,k):
    return max((i for i,v in enumerate(items) if v==k),default=-1)
bad=[linear,last]
""" if i==30 else """good=[sorted]
def mutating(items):
    items.sort()
    return items
bad=[mutating]
"""
    example=[[[1,3,3,5],3,1],[[1,2],1,0],[[1,2],2,1],[[],1,-1],[[1],3,-1]] if i==30 else [[],[-3,-5,2],[3,2,1],[2,2],[1,2]]
    exercise(i,code,('self.functions:','self.functions[:1]:') if i==30 else ('self.assertEqual(items,saved)','pass'),"""import unittest,io,copy
from algorithms import good,bad
from test_lab import Cases
def check(functions):
    Cases.functions=functions
    Cases.examples=copy.deepcopy(data)
    log=io.StringIO()
    r=unittest.TextTestRunner(stream=log).run(unittest.defaultTestLoader.loadTestsFromTestCase(Cases))
    print(log.getvalue())
    return r.testsRun>0 and r.wasSuccessful()
print('正确实现通过',check(good))
print('能发现故障',not check(bad))""",[T('正确实现通过','check(good)',True,'对所有样例逐项断言。'),T('识别错误实现','check(bad)',False,'检测返回最后命中位置的实现。' if i==30 else '先备份列表，再检查调用没有修改原列表。')],example,{'algorithms.py':alg},target='test_lab.py')
exercise(211,"""def valid(x):return type(x)==int and 1<=x<=99""",('<=99','<99'),"print([(x,valid(x)) for x in data])",[T('两个边界和内部','[valid(x) for x in [1,50,99]]',[True]*3,'两端都包含。'),T('无效值',"""[valid(x) for x in [0,100,'3',True]]""",[False]*4,'区分布尔值和整数。')],[0,1,50,99,100,'3'])
exercise(223,"""from functools import wraps
def count(fn):
    @wraps(fn)
    def wrapper(*args,**kwargs):
        wrapper.calls+=1
        return fn(*args,**kwargs)
    wrapper.calls=0
    return wrapper""",('calls+=1','calls+=2'),"""@count
def add(x,y):return x+y
for x in data:print(add(x,y=3),add.calls)""",[T('调用计数','add.calls',2,'每次增加一。'),T('元信息和参数',"[add.__name__,add(2,y=8)]",['add',10],'使用 wraps 和参数转发。')])
exercise(224,"""class Box:
    def __init__(self,items):self.items=items
    def __len__(self):return len(self.items)
    def __getitem__(self,i):return self.items[i]
    def __iter__(self):return iter(self.items)
    def __repr__(self):return f'Box({self.items!r})'""",('items[i]','items[0]'),"box=Box(data)\nprint(box,len(box),box[-1],list(box))",[T('长度和负索引','[len(box),box[-1]]',[2,3],'索引参数应传给底层列表。'),T('遍历与调试','[list(box),repr(box)]',[[2,3],'Box([2, 3])'],'返回迭代器和可读文字。')])
exercise(225,"""def squares(n):
    for x in range(n):yield x*x
def forms(n):
    return [x*x for x in range(n)],(x*x for x in range(n)),squares(n)""",('yield x*x','yield x'),"""a,b,c=forms(data['n'])
print(a,list(b),list(c))
print(list(b),list(c))""",[T('三种写法结果一致','[list(x) for x in forms(5)]',[[0,1,4,9,16]]*3,'三种都需要平方。'),T('迭代器已耗尽','[list(b),list(c)]',[[],[]],'生成器是一次性对象。')],{'n':5})
exercise(261,"""def tour(size):
    path=[(0,0)]
    used=set(path)
    def moves(p):
        for a,b in ((1,2),(2,1),(-1,2),(-2,1),(1,-2),(2,-1),(-1,-2),(-2,-1)):
            pos=p[0]+a,p[1]+b
            if pos not in used and all(0<=v<size for v in pos):yield pos
    def solve():
        if len(path)==size*size:return True
        for q in sorted(moves(path[-1]),key=lambda x:len(list(moves(x)))):
            path.append(q)
            used.add(q)
            if solve():return True
            used.remove(q)
            path.pop()
        return False
    solve()
    return path""",('==size*size','==size*size-1'),"""path=tour(data['size'])
print(path)
Path('out/path.json').write_text(json.dumps(path))""",[T('起点和覆盖','[path[0],len(path),len(set(path))]',[[0,0],64,64],'完整路径需要 64 格。'),T('合法移动','all(sorted(abs(x-y) for x,y in zip(a,b))==[1,2] for a,b in zip(path,path[1:]))',True,'两坐标位移分别为 1 和 2。'),T('坐标合法','all(0<=v<8 for p in path for v in p)',True,'不能离开棋盘。')],{'size':8})
exercise(263,"""class StudyPlan:
    def minutes(self, days):
        return days * 30

def duration(n):
    return StudyPlan().minutes(n)""",('StudyPlan:\n    def minutes(self, days):','StudyPlan:\n    def minutes(self,days):'),"""import ast
source=Path('solution.py').read_text(encoding='utf8')
tree=ast.parse(source)
issues=[]
for node in ast.walk(tree):
    if isinstance(node,ast.ClassDef) and not node.name[0].isupper():issues.append('类名首字母大写')
    if isinstance(node,ast.FunctionDef) and 'self,' in source.splitlines()[node.lineno-1] and 'self, ' not in source.splitlines()[node.lineno-1]:issues.append('逗号后缺少空格')
print('检查结果',issues)
print(duration(data[0]))""",[T('静态检查','issues',[],'检查类名和参数间的空格。'),T('行为一致','duration(3)',90,'保持每天 30 分钟。')],note='main.py 内置 AST 小型检查器，检查类名和形参间距。')
exercise(266,"""class Book:
    def __init__(self,value):self.__title=value
    @property
    def title(self):return self.__title""",('    @property','    # @property'),"b=Book(data['title'])\nprint(b.title)",[T('只读值','b.title','Python','使用 property。'),T('直接覆盖失败','reject()',True,'无需 setter。')],{'title':'Python'},prep="""def reject():
    try:b.title='X'
    except AttributeError:return True
    return False""")
notebook={'nbformat':4,'nbformat_minor':4,'metadata':{},'cells':[{'cell_type':'markdown','source':['计算平均学习时长'],'metadata':{}},*({'cell_type':'code','source':[code],'metadata':{},'execution_count':None,'outputs':[]} for code in ['import numpy as np\nminutes=np.array([30,45,60])','average=minutes.mean()\nprint(average)'])]}
exercise(267,json.dumps(notebook,ensure_ascii=False,indent=2),('minutes.mean()','minutes.sum()'),"""nb=json.loads(Path('study.ipynb').read_text(encoding='utf8'))
state={}
for cell in nb['cells']:
    if cell['cell_type']=='code':exec(''.join(cell['source']),state)
Path('out/study.ipynb').write_text(json.dumps(nb,ensure_ascii=False),encoding='utf8')""",[T('单元格顺序',"[x['cell_type'] for x in nb['cells']]",['markdown','code','code'],'先说明目标，再依次执行两段代码。'),T('平均时长',"float(state['average'])",45.0,'调用 mean 计算均值。')],[30,45,60],target='study.ipynb',deps='numpy',note='使用独立 Python 环境按顺序执行笔记本单元格，导出 .ipynb 可在 JupyterLab 继续编辑。')

