"""Browser SQL lab. This runs inside a dedicated Pyodide worker.
Only SQLite receives learner SQL. All connections and compatibility objects are
per attempt, with no external connections or persistent user-created objects.
"""
import calendar
import datetime as dt
import json
import math
import random
import re
import sqlite3
import statistics
import time
from collections import Counter
from contextlib import closing

# Student/course and employee examples follow the exercise fixtures in
# Python-100-Days, Day36-45 (38, 42, SRS and HRS). Other fixtures are local.
COLLEGES = [(1,'计算机学院','计算机与软件'),(2,'外国语学院','语言与文化'),(3,'经济管理学院','经济与管理')]
STUDENTS = [
    (1001,'杨过',1,'1990-03-04','湖南长沙',1),(1002,'任我行',1,'1992-02-02','湖南长沙',1),
    (1033,'王语嫣',0,'1989-12-03','四川成都',1),(1572,'岳不群',1,'1993-07-19','陕西咸阳',1),
    (1378,'纪嫣然',0,'1995-08-12','四川绵阳',1),(1954,'林平之',1,'1994-09-20','福建莆田',1),
    (2035,'东方不败',1,'1988-06-30',None,2),(3011,'林震南',1,'1985-12-12','福建莆田',3),
    (3755,'项少龙',1,'1993-01-25','四川成都',3),(3923,'杨不悔',0,'1985-04-17','四川成都',3)
]
TEACHERS = [(1122,'张三丰','教授',1),(1133,'宋远桥','副教授',1),(1144,'杨逍','副教授',1),
            (2255,'范遥','副教授',2),(3366,'韦一笑','助教',3)]
COURSES = [(1111,'Python程序设计',3,1122),(2222,'Web前端开发',2,1122),(3333,'操作系统',4,1122),
           (4444,'计算机网络',2,1133),(5555,'编译原理',4,1144),(6666,'算法和数据结构',3,1144),
           (7777,'经贸法语',3,2255),(8888,'成本会计',2,3366),(9999,'审计学',3,3366)]
RECORDS = [
    (1001,1111,'2017-09-01',95),(1001,2222,'2017-09-01',87.5),(1001,3333,'2017-09-01',100),
    (1001,4444,'2018-09-03',None),(1001,6666,'2017-09-02',100),(1002,1111,'2017-09-03',65),
    (1002,5555,'2017-09-01',42),(1033,1111,'2017-09-03',92.5),(1033,4444,'2017-09-01',78),
    (1033,5555,'2017-09-01',82.5),(1572,1111,'2017-09-02',78),(1378,1111,'2017-09-05',82),
    (1378,7777,'2017-09-02',65.5),(2035,7777,'2018-09-03',88),(2035,9999,'2019-09-02',None),
    (3755,1111,'2019-09-02',None),(3755,8888,'2019-09-02',None),(3755,9999,'2017-09-01',92)
]
DEPTS = [(10,'会计部','北京'),(20,'研发部','成都'),(30,'销售部','重庆'),(40,'运维部','深圳')]
STAFF = [
    (7800,'张三丰','总裁',None,9000,1200,20),(2056,'乔峰','分析师',7800,5000,1500,20),
    (3088,'李莫愁','设计师',2056,3500,800,20),(3211,'张无忌','程序员',2056,3200,None,20),
    (3233,'丘处机','程序员',2056,3400,None,20),(3251,'张翠山','程序员',2056,4000,None,20),
    (5566,'宋远桥','会计师',7800,4000,1000,10),(5234,'郭靖','出纳',5566,2000,None,10),
    (3344,'黄蓉','销售主管',7800,3000,800,30),(1359,'胡一刀','销售员',3344,1800,200,30),
    (4466,'苗人凤','销售员',3344,2500,None,30),(3244,'欧阳锋','程序员',3088,3200,None,20),
    (3577,'杨过','会计',5566,2200,None,10),(3588,'朱九真','会计',5566,2500,None,10)
]

def dump(x):
    return json.dumps(x, ensure_ascii=False, separators=(',',':'), sort_keys=True)

def insert(c, name, data):
    if data:
        qs=','.join('?' for _ in data[0])
        c.executemany('INSERT INTO '+name+' VALUES ('+qs+')', data)

def seed_school(c, db, task, variant):
    srs = db=='srs'
    if task in (37009,37021):
        return
    c.execute("CREATE TABLE tb_college(col_id INTEGER PRIMARY KEY AUTOINCREMENT, col_name VARCHAR(50) NOT NULL, col_intro VARCHAR(500) NOT NULL DEFAULT '')")
    colleges=COLLEGES[:]
    students=STUDENTS[:]
    courses=COURSES[:]
    records=RECORDS[:]
    if srs:
        students[8]=(*students[8][:4],None,3)
    if task in (38011,38027,38040):
        colleges=[] if not variant else [(8,'文学院','文学')]
    if task==38051 and variant==1:
        colleges=colleges[1:]
    if task in (38040,38089) or not task:
        c.execute("CREATE TABLE tb_temp(a TEXT PRIMARY KEY,b TEXT)")
        pairs=[('医学部','临床'),('设计学院','设计')] if task==38040 else [('外国语学院','翻译'),('计算机学院',None),('法学院','法律')]
        if variant==1:
            pairs=[] if task==38040 else [('经济管理学院',''),('计算机学院','智能科学')]
        if variant==2:
            pairs=[('商学院','经贸'),('计算机学院','大数据'),('外国语学院','语言')]
        insert(c,'tb_temp',pairs)
    insert(c,'tb_college',colleges)
    if task in (37030,37043,38011,38027,38040,38051,38089):
        return
    if variant==1:
        students.extend([(1003,'杨过',0,'1980-01-01','  ',2),(1004,'林雨嫣',1,'1980-01-01',' 湖南长沙 ',3),
                         (2007,'李不嫣',0,'1990-01-01','四川成都',2),(4443,'王语嫣',1,'1997-08-12','',2)])
        courses.append((4411,'摄影基础',1,2255))
        records.extend([(1003,1111,'2018-09-02',90),(1003,2222,'2019-04-10',90),
                        (1004,1111,'2018-09-02',95),(1004,2222,'2019-04-10',None),
                        (2007,1111,'2019-04-10',None),(1001,5555,'2019-04-10',0)])
    if variant==2:
        students[0]=(1001,'杨子安',1,'1999-01-01','四川成都',2)
        students.extend([(9003,'杨不',0,'1978-01-01','浙江绍兴',2),(9004,'杨柳青',1,'1980-12-31',None,3)])
        records=[(1001,1111,'2021-02-03',None),(1001,2222,'2021-02-04',68),
                 (9003,3333,'2021-02-03',80),(9003,4444,'2021-02-03',100)]
        if task in (39176,39180):
            students,records=[],[]
    if task in (37371,37377,37389):
        students=[]
    if task!=37054:
        extra=",stu_tel VARCHAR(20) NOT NULL DEFAULT ''" if task==37371 else ''
        fk='' if task==37395 else ', CONSTRAINT fk_student_col_id FOREIGN KEY(col_id) REFERENCES tb_college(col_id)'
        c.execute("CREATE TABLE tb_student(stu_id INT UNSIGNED NOT NULL PRIMARY KEY,stu_name VARCHAR(20) NOT NULL,stu_sex BOOLEAN NOT NULL DEFAULT 1,stu_birth DATE NOT NULL,stu_addr VARCHAR(255) DEFAULT '',col_id INT UNSIGNED NOT NULL"+extra+fk+")")
        insert(c,'tb_student',students)
    if task in (38070,38080) or 37363<=task<=37409:
        return
    c.execute("CREATE TABLE tb_teacher(tea_id INT UNSIGNED NOT NULL PRIMARY KEY,tea_name VARCHAR(20) NOT NULL,tea_title VARCHAR(10) NOT NULL DEFAULT '助教',col_id INT UNSIGNED NOT NULL REFERENCES tb_college(col_id))")
    insert(c,'tb_teacher',TEACHERS)
    if task==37054:
        return
    c.execute("CREATE TABLE tb_course(cou_id INT UNSIGNED NOT NULL PRIMARY KEY,cou_name VARCHAR(50) NOT NULL,cou_credit INT NOT NULL,tea_id INT UNSIGNED NOT NULL REFERENCES tb_teacher(tea_id))")
    insert(c,'tb_course',courses)
    if task==37065:
        return
    sid,cid=('sid','cid') if srs else ('stu_id','cou_id')
    c.execute(f"CREATE TABLE tb_record(rec_id INTEGER PRIMARY KEY AUTOINCREMENT,{sid} INT UNSIGNED NOT NULL REFERENCES tb_student(stu_id),{cid} INT UNSIGNED NOT NULL REFERENCES tb_course(cou_id),sel_date DATE NOT NULL,score DECIMAL(4,1),UNIQUE({sid},{cid}))")
    insert(c,'tb_record',[(i,*row) for i,row in enumerate(records,1)])

def seed_staff(c,variant):
    c.execute('CREATE TABLE tb_dept(dno INTEGER PRIMARY KEY,dname TEXT NOT NULL,dloc TEXT)')
    c.execute('CREATE TABLE tb_emp(eno INTEGER PRIMARY KEY,ename TEXT NOT NULL,job TEXT NOT NULL,mgr INT REFERENCES tb_emp(eno),sal INT NOT NULL,comm INT,dno INT REFERENCES tb_dept(dno))')
    insert(c,'tb_dept',DEPTS)
    staff=STAFF[:]
    if variant==1:
        staff.extend([(7654,'小叶','顾问',7800,9000,None,20),(7600,'阿宁','设计师',2056,5000,0,10),
                      (7601,'小徐','助理',7800,4000,900,10),(7719,'小唐','助理',7800,6000,0,None),
                      (7900,'小周','预算员',7800,6000,0,30)])
    if variant==2:
        staff=[(10,'许宁','总裁',None,8000,None,10),(11,'孟南','策划',10,8000,100,40),(12,'陈乔','编辑',10,8000,None,40)]
    insert(c,'tb_emp',staff)

def seed_json(c,task,variant):
    if task!=41025:
        c.execute('CREATE TABLE tb_test(user_id BIGINT UNSIGNED PRIMARY KEY NOT NULL,login_info JSON NOT NULL)')
        rows=[{'wechat':'demo','tel':'000-1001'},{'tel':'000-1002'},{'wechat':'island'}]
        if variant: rows=[{},{'wechat':None,'tel':'000-9999'},{'wechat':'learner'}]
        insert(c,'tb_test',[(i,dump(row)) for i,row in enumerate(rows,1)])
    c.execute('CREATE TABLE tb_users_tags(user_id INTEGER PRIMARY KEY,user_tags JSON NOT NULL)')
    rows=[[2,6,8,10],[3,10,12],[3,8,9,11]]
    if variant==1: rows=[['10'],[10],[2],[5,9],[2,10],[],[3]]
    if variant==2: rows=[[100],[2,3],[10,2,3],[9],[]]
    insert(c,'tb_users_tags',[(i,dump(row)) for i,row in enumerate(rows,1)])

def seed_shop(c,task,variant):
    if task==45236:
        return
    c.execute('CREATE TABLE dim_user_info(user_id TEXT,user_name TEXT,sex TEXT,age INT,city TEXT,first_active_time TEXT,level INT,extra1 TEXT,extra2 JSON)')
    users=[]
    names=['ELLA','JO','LILY','LU','CICI','JUNE','SAM','PAM','LEO','EVAN','AMY','RUI','DAN','MAX','BEN','QIN','KAI','IVY']
    for i,name in enumerate(names):
        age=[20,30,39,40,19,29,21,38,66,25,None,18][(i+variant)%12]
        active=['2018-01-01','2018-03-01','2018-03-18','2019-04-01','2019-04-02','2018-12-31',None][(i+variant)%7]
        brand=['海蓝','云朵','海蓝','星辰','','清风',None][(i+variant)%7]
        user=(str(100+i),name,'male' if i in (5,8,12) else 'female',age,'shanghai' if i in (3,14) else 'beijing',
              active and active+' 10:00:00',i%9+1,dump({'phonebrand':brand} if brand!=None else {}),
              dump({'marriage_status':str(i%2)} if i%5!=2 else {}))
        users.append(user)
    if variant==1: users=users[4:10]+users[:3]
    if variant==2: users=users[2:]+users[1::-1]
    insert(c,'dim_user_info',users)
    if task==45268:
        return
    c.execute('CREATE TABLE fact_user_trade(user_name TEXT,piece INT,price DOUBLE,pay_amount DOUBLE,goods_category TEXT,pay_time BIGINT,dt TEXT)')
    data=[
        ('ELLA','2018-01-01','food',320),('ELLA','2018-05-11','book',125),('ELLA','2018-12-31','sport',310),
        ('JO','2018-02-01','food',30),('JO','2018-02-02','food',32),('JO','2018-02-03','book',48),
        ('SAM','2019-01-01','book',148),('LILY','2019-02-15','clothes',532),
        ('ELLA','2019-03-24','food',31),('ELLA','2019-03-24','food',22),('LILY','2019-03-24','book',52),
        ('JO','2019-03-24','food',30),('LILY','2019-04-01','sport',30000),('LILY','2019-04-30','book',30000),
        ('ELLA','2019-04-12','food',20000),('ELLA','2019-04-15','food',30000),('JO','2019-04-03','food',10),
        ('JO','2019-04-03','food',10),('JO','2019-04-11','book',6),('JO','2019-04-11','sport',42),
        ('EVAN','2019-04-02','sport',160),('SAM','2019-04-20','food',60),('CICI','2019-04-14','book',160),
        ('RUI','2019-04-22','sport',68),('JUNE','2019-05-01','music',78000),('LILY','2019-05-06','food',38)]
    if variant==1:
        data=[('ELLA','2018-11-05','food',51),('JO','2018-12-05','book',51000),('JUNE','2019-04-30','food',50001),('JO','2019-04-01','music',99)]
    if variant==2:
        data=data[::-1]+[('BEN','2018-10-09','food',9),('BEN','2018-11-05','book',5),('BEN','2018-10-08','sport',30),('SAM','2019-04-15','food',50000)]
    trades=[]
    for i,(who,date,cat,pay) in enumerate(data):
        stamp=calendar.timegm(dt.date.fromisoformat(date).timetuple())+7*3600+i*60
        piece=i%3+1
        trades.append((who,piece,round(pay/piece+2,2),pay,cat,stamp,date))
    insert(c,'fact_user_trade',trades)
    if task not in (45455,45464):
        c.execute("""CREATE VIEW v_user_categories AS SELECT user_name,sort_array(collect_set(goods_category)) categories
                  FROM fact_user_trade WHERE dt LIKE '2019-04-%' GROUP BY user_name""")
        c.execute("""CREATE VIEW v_user_categories_map AS
            SELECT user_name,json_group_object(goods_category,CAST(n AS TEXT)) category_cnt_map FROM
            (SELECT user_name,goods_category,count(*) n FROM fact_user_trade WHERE dt LIKE '2019-04-%'
            GROUP BY user_name,goods_category) GROUP BY user_name""")


def as_date(s):
    return dt.date.fromisoformat(str(s)[:10])

def elapsed(unit,a,b):
    x,y=as_date(a),as_date(b)
    if y<x:
        return -elapsed(unit,b,a)
    if unit.lower()=='year':
        return y.year-x.year-((y.month,y.day)<(x.month,x.day))
    if unit.lower()=='month':
        return 12*(y.year-x.year)+y.month-x.month-(y.day<x.day)
    return (y-x).days

def hive_time(t,fmt='yyyy-MM-dd HH:mm:ss'):
    value=dt.datetime.fromtimestamp(int(t),dt.timezone(dt.timedelta(hours=8)))
    for key,spec in [('yyyy','%Y'),('MM','%m'),('dd','%d'),('HH','%H'),('mm','%M'),('ss','%S')]:
        fmt=fmt.replace(key,spec)
    return value.strftime(fmt[:100])

def bucket(text,n):
    number=0
    for b in str(text).encode():
        number=(31*number+(b if b<128 else b-256))&0x7fffffff
    return number%n

def join_text(separator,*values):
    if len(values)==1 and isinstance(values[0],str) and values[0].startswith('['):
        values=json.loads(values[0])
    return separator.join(str(x) for x in values if x is not None)

def json_matches(a,b,all_required):
    left=json.loads(a)
    right=json.loads(b) if isinstance(b,str) else b
    if isinstance(left,dict) and isinstance(right,dict):
        items=[left.get(k)==v and k in left for k,v in right.items()]
    else:
        if not isinstance(left,list): left=[left]
        if not isinstance(right,list): right=[right]
        items=[x in left for x in right]
    return int(all(items) if all_required else any(items))

def aggregator(fn):
    class Agg:
        def __init__(self): self.values=[]
        def step(self,v):
            if v is not None:
                if len(self.values)>6000: raise ValueError('聚合输入过大')
                self.values.append(v)
        def finalize(self):
            return fn(self.values) if self.values else None
    return Agg

def register(c,variant):
    rng=random.Random([42,931,706][variant])
    c.create_function('rand',0,rng.random)
    c.create_function('row_count',0,lambda:c.execute('select changes()').fetchone()[0])
    c.create_function('if',3,lambda cond,a,b:a if cond else b)
    c.create_function('concat_ws',-1,join_text)
    c.create_function('is_null',1,lambda x:int(x is None))
    def fn(name,n,action):
        c.create_function(name,n,lambda *xs:None if None in xs else action(*xs),deterministic=True)
    fn('year',1,lambda s:as_date(s).year)
    fn('month',1,lambda s:as_date(s).month)
    fn('day',1,lambda s:as_date(s).day)
    fn('timestampdiff',3,elapsed)
    fn('datediff',2,lambda a,b:(as_date(a)-as_date(b)).days)
    fn('to_date',1,lambda s:as_date(s).isoformat())
    fn('from_unixtime',-1,hive_time)
    fn('char_length',1,len)
    fn('character_length',1,len)
    fn('left_text',2,lambda s,n:s[:max(0,int(n))])
    fn('right_text',2,lambda s,n:s[-int(n):] if n>0 else '')
    fn('regexp',2,lambda pat,v:int(bool(re.search(str(pat),str(v),re.I))))
    fn('regexp_like',2,lambda v,pat:int(bool(re.search(str(pat),str(v),re.I))))
    fn('concat',-1,lambda *args:''.join(str(x) for x in args))
    fn('mod',2,lambda a,b:a%b)
    fn('floor',1,math.floor)
    fn('ceil',1,math.ceil)
    fn('pow',2,math.pow)
    fn('sqrt',1,math.sqrt)
    fn('json_contains',2,lambda a,b:json_matches(a,b,True))
    fn('json_overlaps',2,lambda a,b:json_matches(a,b,False))
    fn('get_json_object',2,lambda raw,k:json.loads(raw).get(k.removeprefix('$.')))
    fn('sort_array',1,lambda s:dump(sorted(json.loads(s))))
    fn('sort_array',2,lambda s,asc:dump(sorted(json.loads(s),reverse=not asc)))
    fn('str_to_map',3,lambda s,sep,kv:dump(dict(x.split(kv,1) for x in s.split(sep))))
    fn('bucket_of',2,bucket)
    for name,f in [('stddev_pop',statistics.pstdev),('stddev',statistics.pstdev),('std',statistics.pstdev),
                   ('var_pop',statistics.pvariance),('variance',statistics.pvariance),
                   ('collect_set',lambda vs:dump(list(dict.fromkeys(vs)))),('collect_list',dump)]:
        c.create_aggregate(name,1,aggregator(f))

def guard(code,a,b,dbname,origin):
    if code in (sqlite3.SQLITE_ATTACH,sqlite3.SQLITE_DETACH,sqlite3.SQLITE_PRAGMA,
                sqlite3.SQLITE_CREATE_VTABLE,sqlite3.SQLITE_CREATE_TRIGGER,sqlite3.SQLITE_CREATE_TEMP_TRIGGER):
        return sqlite3.SQLITE_DENY
    if code==sqlite3.SQLITE_FUNCTION and (b or '').lower() in ('load_extension','writefile','readfile'):
        return sqlite3.SQLITE_DENY
    return sqlite3.SQLITE_OK

def database(db,task,variant):
    c=sqlite3.connect(':memory:',isolation_level=None,cached_statements=0)
    c.execute('pragma temp_store=memory')
    c.execute('pragma foreign_keys=ON')
    for key,n in [('LENGTH',200000),('SQL_LENGTH',40000),('COLUMN',80),('COMPOUND_SELECT',32),
                  ('EXPR_DEPTH',100),('VARIABLE_NUMBER',100),('ATTACHED',0),('LIKE_PATTERN_LENGTH',800)]:
        c.setlimit(getattr(sqlite3,'SQLITE_LIMIT_'+key),n)
    c.execute('pragma max_page_count=512')
    register(c,variant)
    if db in ('school','srs'):seed_school(c,db,task,variant)
    elif db=='hrs':seed_staff(c,variant)
    elif db=='json':seed_json(c,task,variant)
    elif db=='shop':seed_shop(c,task,variant)
    else:raise ValueError('找不到示例库')
    budget=5000
    def halt():
        nonlocal budget
        budget-=1
        return budget<=0
    c.set_progress_handler(halt,1000)
    return c

def quote(s):
    return '"'+s.replace('"','""')+'"'

def unquote(s):
    return s.strip().strip(chr(96)+'"'+chr(39))

def tables(c):
    return c.execute("SELECT name,type FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY rowid").fetchall()

def columns(c,name):
    return c.execute('PRAGMA table_info('+quote(name)+')').fetchall()

def inspect_schema(c):
    schema=[]
    for name,kind in tables(c):
        cols=columns(c,name)
        schema.append(dict(name=name,kind=kind,columns=[dict(name=x[1],type=x[2],pk=bool(x[5])) for x in cols],
                           rows=c.execute('SELECT * FROM '+quote(name)+' LIMIT 40').fetchall()))
    return schema

def table_snapshot(c):
    result={}
    for name,kind in tables(c):
        if kind!='table': continue
        idx=[]
        for _,n,unique,origin,partial in c.execute('pragma index_list('+quote(name)+')'):
            if origin=='pk':continue
            keys=tuple(x[2] for x in c.execute('pragma index_info('+quote(n)+')'))
            idx.append((unique,keys,partial))
        keys=sorted(r[2:] for r in c.execute('pragma foreign_key_list('+quote(name)+')'))
        cols=[]
        for _,key,typ,required,default,pk in columns(c,name):
            typ=re.sub(r'\s+','',typ.upper()).replace('TINYINT(1)','BOOLEAN').replace('INTEGERUNSIGNED','INTUNSIGNED')
            if typ=='BOOL':typ='BOOLEAN'
            default=None if default is None or default.upper()=='NULL' else unquote(default)
            if default is not None and default.lower() in ('true','false'):
                default=str(int(default.lower()=='true'))
            if key.lower()=='stu_addr' and default=='': default=None
            cols.append((key.lower(),typ,bool(required or pk),default,pk))
        rows=c.execute('SELECT * FROM '+quote(name)+' LIMIT 401').fetchall()
        if len(rows)>400:raise ValueError('判题表超过 400 行，请检查插入语句。')
        result[name.lower()]=(cols,keys,sorted(idx,key=str),sorted(rows,key=str))
    return result

# Split statements using SQLite's tokenizer and hide literals before rewriting
# dialect-specific operators. Comments never stand in for executable SQL.
TOKEN=re.compile(r"""'(?:''|[^'])*'|"(?:""|[^"])*"|--[^\n]*|/\*.*?\*/""",re.S)
def statements(s):
    s=TOKEN.sub(lambda m:' ' if m[0].startswith(('--','/*')) else m[0],s)
    parts=[]
    start=0
    for i,ch in enumerate(s):
        if ch==';' and sqlite3.complete_statement(s[start:i+1]):
            part=s[start:i].strip()
            if part:parts.append(part)
            start=i+1
    if s[start:].strip():parts.append(s[start:].strip())
    if not parts:raise ValueError('请先写一条 SQL 语句。')
    if len(parts)>24:raise ValueError('一次最多执行 24 条 SQL。')
    return parts

def translate(sql):
    lit=[]
    def mark(m):
        lit.append(m[0])
        return '\x01'+str(len(lit)-1)+'\x02'
    if '\x01' in sql or '\x02' in sql or '\x00' in sql:raise ValueError('SQL 中有不可见的控制字符。')
    s=TOKEN.sub(mark,sql).replace(chr(96),'')
    def sub(pat,repl):
        nonlocal s
        s=re.sub(pat,repl,s,flags=re.I|re.S)
    sub(r'\b(?:school|srs|hrs)\.(?=tb_\w+)', '')
    sub(r'\b(START\s+TRANSACTION)\b','BEGIN')
    sub(r'\bINT(?:EGER)?\s*(?:\(\d+\))?\s+UNSIGNED','INT UNSIGNED')
    sub(r'\b(?:BIGINT|INT(?:EGER)?)\s*(?:UNSIGNED\s*)?(?:NOT\s+NULL\s*)?(?:AUTO_INCREMENT\s+PRIMARY\s+KEY|PRIMARY\s+KEY\s+AUTO_INCREMENT)\b','INTEGER PRIMARY KEY AUTOINCREMENT')
    sub(r'\b((?:BIG)?INT)\s*(?:UNSIGNED\s*)?(?:NOT\s+NULL\s*)?AUTO_INCREMENT\b','INTEGER')
    sub(r'\bCURRENT_DATE\s*\(\s*\)|\bCURDATE\s*\(\s*\)','CURRENT_DATE')
    sub(r'\bTIMESTAMPDIFF\s*\(\s*(year|month|day)\s*,',r"TIMESTAMPDIFF('\1',")
    sub(r'\bISNULL\s*\(','is_null(')
    sub(r'\bLEFT\s*\(','left_text(')
    sub(r'\bRIGHT\s*\(','right_text(')
    sub(r'\bAS\s+STRING\s*\)','AS TEXT)')
    sub(r'\bJSON_UNQUOTE\s*\(\s*JSON_EXTRACT\s*\(([^(),]+),\s*([^)]+)\)\s*\)',r'(\1 ->> \2)')
    sub(r'\b(\w+(?:\.\w+)?)\s*\[\s*(\x01\d+\x02)\s*\]', r"json_extract(\1, '$.' || \2)")
    sub(r'\b(\d+)\s+MEMBER\s+OF\s*\(([\w.]+)\)',r"json_contains(\2,\1)")
    sub(r'^\s*EXPLAIN\s+(?!QUERY\s+PLAN\b)', 'EXPLAIN QUERY PLAN ')
    sub(r'^(CREATE\s+(?:UNIQUE\s+)?INDEX\s+\w+\s+ON\s+\w+\s*\()\s*(\w+)\s*\(\s*(\d+)\s*\)\s*\)',r'\1substr(\2,1,\3))')
    sub(r'^UPDATE\s+(\w+)\s+(?:AS\s+)?(\w+)\s+(?:INNER\s+)?JOIN\s+(\w+)\s+(?:AS\s+)?(\w+)\s+ON\s+(.+?)\s+SET\s+(?:\2\.)?(\w+)\s*=\s*(.+?)\s+WHERE\s+(.+)$',
        r'UPDATE \1 AS \2 SET \6=\7 FROM \3 AS \4 WHERE (\5) AND (\8)')
    sub(r'\bTABLESAMPLE\s*\(\s*BUCKET\s+(\d+)\s+OUT\s+OF\s+(\d+)\s+ON\s+([\w.]+)\s*\)',r'WHERE bucket_of(\3,\2) = \1-1')
    expand=re.search(r'\bLATERAL\s+VIEW\s+EXPLODE\s*\(\s*([\w.]+)\s*\)\s+(\w+)\s+AS\s+(\w+)(?:\s*,\s*(\w+))?',s,re.I)
    if expand:
        column,alias,key,val=expand.groups()
        s=s[:expand.start()]+' JOIN json_each('+column+') AS '+alias+' ON 1=1 '+s[expand.end():]
        for label,target in [(key,'key' if val else 'value'),(val,'value')]:
            if label:sub(r'(?<![\w.])(?:'+re.escape(alias)+r'\.)?'+re.escape(label)+r'\b',alias+'.'+target)
    return re.sub('\x01(\\d+)\x02',lambda m:lit[int(m[1])],s)


def grid(columns,rows,title='查询结果'):
    return dict(columns=list(columns),rows=list(rows),title=title)

def cursor_grid(cur,title='查询结果'):
    rows=cur.fetchmany(201)
    if len(rows)>200:
        raise ValueError('结果超过 200 行，请使用 LIMIT 或增加筛选条件。')
    if sum(len(str(row)) for row in rows)>120000:
        raise ValueError('返回内容过长，请减少列数或截取文本。')
    return grid([col[0] for col in cur.description],rows,title)

def execute(c,sql,args=()):
    c.set_authorizer(guard)
    try:
        return c.execute(translate(sql),args)
    finally:
        c.set_authorizer(None)

def privilege(s,permissions):
    m=re.fullmatch(r"(grant|revoke)\s+([a-z,\s]+?)\s+on\s+(?:table\s+)?([\w.*]+)\s+(to|from)\s+['\"]?(\w+)['\"]?\s*@\s*['\"]?([\w.%]+)['\"]?",s,re.I)
    if not m or ((m[1].lower()=='grant')!=(m[4].lower()=='to')):
        raise ValueError('请按 GRANT … ON … TO 或 REVOKE … ON … FROM 的格式填写权限、范围和模拟用户。')
    for word in m[2].upper().split(','):
        p=word.strip()
        if p not in ('SELECT','UPDATE','DELETE','INSERT','ALTER','DROP','CREATE','ALL','ALL PRIVILEGES'):
            raise ValueError('练习库不支持此权限。')
        entry=(m[5]+'@'+m[6],m[3].lower(),p)
        if m[1].lower()=='grant':permissions.add(entry)
        else:permissions.discard(entry)
    return grid(['模拟账户','作用范围','现有权限'],sorted(permissions),'权限清单')

def hive_table(c,s):
    m=re.fullmatch(r'CREATE\s+(EXTERNAL\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(\w+)\s*\((.+?)\)\s*(?:PARTITIONED\s+BY\s*\((.+?)\))?\s*ROW\s+FORMAT\s+DELIMITED\s+(.+)',s,re.I|re.S)
    if not m:raise ValueError('请检查 Hive 的字段列表、分区和 ROW FORMAT DELIMITED 设置。')
    is_external,name,cols,part,opts=m.groups()
    opts=opts.strip().replace('\t','\\t')
    token=r"""['"]([^'"]+)['"]"""
    flags=re.fullmatch(r'FIELDS\s+TERMINATED\s+BY\s+'+token+r'(?:\s+COLLECTION\s+ITEMS\s+TERMINATED\s+BY\s+'+token+r'\s+MAP\s+KEYS\s+TERMINATED\s+BY\s+'+token+r')?\s+STORED\s+AS\s+(\w+)(?:\s+LOCATION\s+'+token+r')?',opts,re.I)
    if not flags:raise ValueError('请检查分隔符、存储格式和 LOCATION。')
    def normalized(x):return re.sub(r'\s+',' ',(x or '').lower().strip())
    decl=re.sub(r'map\s*<\s*string\s*,\s*string\s*>','MAP_STRING_STRING',cols,flags=re.I)
    fields=[normalized(x) for x in decl.split(',')]
    if part:fields.append(normalized(part))
    if not all(re.fullmatch(r'\w+ (?:string|int|bigint|double|map_string_string|float|smallint|boolean)',f) for f in fields):
        raise ValueError('每列都需要指定名称和字段类型。')
    definition=','.join(f.replace('map_string_string','JSON').replace(' string',' TEXT') for f in fields)
    execute(c,'CREATE TABLE '+name+' ('+definition+')')
    return (bool(is_external),name.lower(),fields,normalized(part),*flags.groups()[:3],flags[4].lower(),flags[5])

def alter_student(c,s):
    # Rebuild a private table with the requested column/constraint changes.
    name='tb_student'
    old=c.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name=?",(name,)).fetchone()
    if not old:raise ValueError('当前库没有 tb_student。')
    definition=old[0].split('(',1)[1][:-1]
    if re.search(r'\bMODIFY\b',s,re.I):
        m=re.fullmatch(r'ALTER\s+TABLE\s+tb_student\s+MODIFY\s+(?:COLUMN\s+)?(\w+)\s+(.+)',s,re.I|re.S)
        if not m or m[1].lower() not in [x[1] for x in columns(c,name)]:
            raise ValueError('请检查 MODIFY 指定的字段。')
        definition=re.sub(r'\b'+m[1]+r'\s+[^,]+',lambda _:m[1]+' '+m[2],definition,flags=re.I)
    elif re.search(r'\bDROP\b',s,re.I):
        m=re.fullmatch(r'ALTER\s+TABLE\s+tb_student\s+DROP\s+(?:FOREIGN\s+KEY|CONSTRAINT)\s+(\w+)',s,re.I)
        if not m:raise ValueError('请提供要移除的外键名称。')
        definition,n=re.subn(r',\s*CONSTRAINT\s+'+m[1]+r'\s+FOREIGN\s+KEY\s*\(\w+\)\s+REFERENCES\s+\w+\s*\(\w+\)','',definition,flags=re.I)
        if not n:raise ValueError('没有找到该外键名称。')
    else:
        add=re.sub(r'^ALTER\s+TABLE\s+tb_student\s+ADD\s+','',s,flags=re.I)
        definition+=','+add
    execute(c,'CREATE TABLE _rebuilt ('+definition+')')
    execute(c,'INSERT INTO _rebuilt SELECT * FROM tb_student')
    c.execute('DROP TABLE tb_student')
    c.execute('ALTER TABLE _rebuilt RENAME TO tb_student')

def routine(c,s,variant):
    function=re.fullmatch(r'CREATE\s+FUNCTION\s+(\w+)\s*\(\s*(\w+)\s+[\w ()]+\s*,\s*(\w+)\s+[\w ()]+\)\s*RETURNS\s+[\w\s()]+?\s+RETURN\s+(.+)',s,re.S|re.I)
    if function:
        name,a,b,expr=function.groups()
        if name.lower()!='shorten':raise ValueError('本题要求创建 shorten 函数。')
        if re.search(r'\b(?:select|pragma|attach)\b',expr,re.I):raise ValueError('该函数仅支持单个返回表达式。')
        def fn(x,n):
            return execute(c,'SELECT '+expr+' FROM (SELECT ? AS '+quote(a)+', ? AS '+quote(b)+')',(x,n)).fetchone()[0]
        samples=[
            [('数据分析',2),('SQL',3),('知屿',9),(None,2),('ABC',None)],
            [('Python',0),('一二三四五六',4),('😊文字',1),('',0),('岛',1)],
            [('短文本',3),('海边的晚风',1),('abcdef',5),(None,0)]
        ][variant]
        result=[(x,n,fn(x,n)) for x,n in samples]
        c.create_function('shorten',2,fn)
        return grid(['s','n','shorten(s,n)'],result,'模拟函数调用')
    proc=re.fullmatch(r'CREATE\s+PROCEDURE\s+raise_salary\s*\(\s*\)\s*(UPDATE\s+.+)',s,re.S|re.I)
    if not proc:raise ValueError('支持单条 RETURN 表达式的 shorten 函数或单条 UPDATE 的 raise_salary 存储过程。')
    before=c.execute('SELECT eno,sal FROM tb_emp ORDER BY eno').fetchall()
    execute(c,proc[1])
    after=dict(c.execute('SELECT eno,sal FROM tb_emp'))
    return grid(['工号','调整前','调整后'],[(k,v,after[k]) for k,v in before],'隔离副本中的调薪测试')

def inspect_table(c,name):
    field_info=columns(c,name)
    if not field_info:raise ValueError('未找到表 '+name)
    rows=[(r[1],r[2], '否' if r[3] or r[5] else '是',r[4],'主键' if r[5] else '') for r in field_info]
    return grid(['字段','类型','允许空值','默认值','约束'],rows,name+' · 表结构')

def run_program(c,source,db,task,variant):
    parts=statements(source)
    results=[]
    ops=[]
    metadata={}
    perms=set()
    if task==40057:
        perms={('demo@localhost','school.*',p) for p in ('INSERT','UPDATE','DELETE','SELECT')}
    database_names=set() if task==37009 else {db}
    for i,sql in enumerate(parts,1):
        bare=sql.replace(chr(96),'')
        norm=re.sub(r'\s+',' ',bare).strip()
        match=lambda pat:re.fullmatch(pat,norm,re.I)
        try:
            if m:=match(r'CREATE DATABASE (?:IF NOT EXISTS )?(\w+)(?: (?:DEFAULT )?(?:CHARACTER SET|CHARSET) ?=? ?\w+)?(?: COLLATE ?=? ?\w+)?'):
                database_names.add(m[1].lower())
                metadata['created']=m[1].lower()
                results.append(grid(['数据库'],[(m[1],)],'已创建练习库'))
                ops.append('create_db')
            elif m:=match(r'USE (\w+)'):
                if m[1].lower() not in database_names:
                    raise ValueError('目标库不存在，请先创建或选择当前示例库。')
                metadata['using']=m[1].lower()
                results.append(grid(['当前库'],[(m[1],)],'已切换练习库'))
                ops.append('use')
            elif re.match(r'^(?:GRANT|REVOKE)\b',norm,re.I):
                results.append(privilege(norm,perms))
                metadata['permissions']=sorted(perms)
                ops.append('permission')
            elif match('SHOW TABLES'):
                results.append(grid(['表名','对象'],tables(c),'库中对象'))
                ops.append('show')
            elif match('SHOW GRANTS'):
                results.append(grid(['模拟账户','作用范围','现有权限'],sorted(perms),'权限清单'))
                ops.append('show')
            elif m:=match(r'(?:DESC|DESCRIBE) (\w+)'):
                results.append(inspect_table(c,m[1]))
                ops.append('show')
            elif m:=match(r'SHOW CREATE TABLE (\w+)'):
                results.append(grid(['建表语句'],c.execute('SELECT sql FROM sqlite_master WHERE name=?',(m[1],)).fetchall()))
                ops.append('show')
            elif re.match(r'^CREATE (?:FUNCTION|PROCEDURE)\b',norm,re.I):
                entry=routine(c,bare,variant)
                results.append(entry)
                metadata['routine']=entry['rows']
                ops.append('routine')
            elif re.match(r'^CREATE (?:EXTERNAL )?TABLE ',norm,re.I) and re.search(r'ROW FORMAT DELIMITED',norm,re.I):
                metadata['hive']=hive_table(c,bare)
                results.append(inspect_table(c,metadata['hive'][1]))
                ops.append('hive')
            elif re.match(r'^ALTER TABLE tb_student (?:MODIFY |DROP (?:FOREIGN|CONSTRAINT)|ADD (?:CONSTRAINT|FOREIGN))',norm,re.I):
                alter_student(c,bare)
                results.append(inspect_table(c,'tb_student'))
                ops.append('alter')
            else:
                word=norm.split()[0].lower()
                if word not in ('select','with','values','create','drop','insert','replace','update','delete','alter',
                                'begin','start','rollback','commit','savepoint','release','end','explain'):
                    raise ValueError('暂不支持这条语句。可使用查询、建表、写入、事务和题目所需的兼容语法。')
                cur=execute(c,sql)
                ops.append(word)
                if cur.description:
                    results.append(cursor_grid(cur,'执行计划' if word=='explain' else '查询结果'))
                elif m:=match(r'CREATE TABLE (?:IF NOT EXISTS )?(\w+) .+|CREATE TABLE (?:IF NOT EXISTS )?(\w+)\(.+'):
                    results.append(inspect_table(c,m[1] or m[2]))
                elif m:=match(r'CREATE VIEW (\w+) AS .+'):
                    results.append(cursor_grid(execute(c,'SELECT * FROM '+quote(m[1])),m[1]+' · 视图预览'))
                elif m:=match(r'ALTER TABLE (\w+) (.+)'):
                    renamed=re.match(r'RENAME TO (\w+)',m[2],re.I)
                    results.append(inspect_table(c,renamed[1] if renamed else m[1]))
                elif cur.rowcount>=0:
                    results.append(grid(['语句','影响行数'],[(word.upper(),cur.rowcount)],'执行完成'))
                    if task==38051 and word=='delete':
                        metadata['deleted']=c.execute('SELECT * FROM tb_college ORDER BY col_id').fetchall()
                else:
                    results.append(grid(['语句','状态'],[(word.upper(),'成功')],'执行完成'))
        except (sqlite3.Error,ValueError,OverflowError,TypeError,IndexError,KeyError) as e:
            raise ValueError('第 '+str(i)+' 条语句 · '+str(e)[:350]) from None
    if task in (38011,38027,38040,38070,38080,38089) and ops[-1] in ('insert','update','replace','delete'):
        name='tb_student' if task in (38070,38080) else 'tb_college'
        results.append(cursor_grid(execute(c,'SELECT * FROM '+name),name+' · 操作后'))
    if task==38051 and 'deleted' in metadata:
        results.append(cursor_grid(execute(c,'SELECT * FROM tb_college ORDER BY col_id'),'tb_college · 事务结束后'))
    return results,ops,metadata


def canonical(v):
    if isinstance(v,(float,int)):
        if not math.isfinite(v):raise ValueError('数值溢出，请检查计算。')
        return round(v,7)
    if isinstance(v,str) and v.startswith(('[','{')):
        try:return dump(json.loads(v))
        except (ValueError,RecursionError):pass
    return v

def compare_rows(actual,expected,db,t):
    if len(actual['columns'])!=len(expected['columns']):
        return '应返回 '+str(len(expected['columns']))+' 列，实际返回 '+str(len(actual['columns']))+' 列。'
    if (db=='school' and t in (39017,39023) or t in (45455,45464)) and actual['columns']!=expected['columns']:
        return '请核对列名，预期为 '+'、'.join(expected['columns'])+'。'
    a=[tuple(map(canonical,x)) for x in actual['rows']]
    b=[tuple(map(canonical,x)) for x in expected['rows']]
    if len(a)!=len(b):return f'预期 {len(b)} 行，实际 {len(a)} 行。请检查筛选、连接或分组条件。'
    if Counter(a)!=Counter(b):
        return '行数正确，但数据或列的顺序不符。请检查空值、重复项与计算方式。'
    ordered=(db=='school' and t in (39008,39017,39023,39028,39074,39152,39162,39169,39236,39259,39282,39309,39320,39332)
             or db=='srs' and t in (39001,39047)
             or db=='hrs' and t==41158 or t in (45318,45372,45743))
    if ordered and a!=b:return '内容相同，行的顺序不符。请检查 ORDER BY 和并列时的排序规则。'
    if db=='hrs' and t==39059 or db=='school' and t==39062:
        if [r[1] for r in a]!=[r[1] for r in b]:return '请按指定数值从高到低排序。'
    return ''

def compare_tables(a,b,task):
    if a.keys()!=b.keys():return '表名或表的数量不符。请核对当前库中需要创建、保留和更名的表。'
    for name,value in b.items():
        for i,desc in enumerate(('字段、类型、主键、空值或默认值','外键的引用关系','唯一约束或索引列','数据内容')):
            actual,expected=a[name][i],value[i]
            if i==0 and task in (37021,37030,37043,37054,37065):
                actual,expected=sorted(actual),sorted(expected)
            if actual!=expected:return name+' 的'+desc+'与要求不符。'
    return ''

def check_attempt(actual,ref,source,db,task):
    a,ops,meta,after=actual
    b,expected_ops,expected_meta,target=ref
    clean=' '.join(statements(source)).replace(chr(96),'')
    lower=TOKEN.sub("''",clean.lower())
    msg=''
    if task==37009:
        if meta!=expected_meta or not ops[:2]==['create_db','use']:
            return '请先创建 school 库，然后用 USE 选择该库。'
        names=[n.lower() for n in re.findall(r'\btb_(?:college|student|teacher|course|record)\b',source,re.I)]
        if len(set(names))!=5:
            return '请在 SQL 后用注释写出五个表的完整名称和建表顺序。'
        for parent,child in [('college','student'),('college','teacher'),('teacher','course'),('student','record'),('course','record')]:
            if names.index('tb_'+parent)>names.index('tb_'+child):return '先创建被引用的父表，再创建有外键的子表。'
        if any(x not in ('create_db','use','create') for x in ops):return '只需建立并选择数据库，不能更改现有数据。'
        return ''
    if meta!=expected_meta:
        for k,desc in [('permissions','账户、授权范围或权限列表'),('hive','字段定义、文件格式、分区或路径'),
                       ('routine','函数或过程的行为'),('deleted','事务中删除后的记录')]:
            if meta.get(k)!=expected_meta.get(k):return desc+'与要求不符。'
        return '执行的操作与题目要求不符。'
    if after is not None:
        msg=compare_tables(after,target,task)
        if msg:return msg
    if task//1000==37 or task in (41025,45236,45268):
        if task in (37021,37065):
            if not re.search(r'\bauto_?increment\b',lower):return '需要为主键启用自增。'
            key_type=r'col_id\s+int(?:eger)?' if task==37021 else r'rec_id\s+bigint'
            if not re.search(r'\b'+key_type+r'(?:\s*\(\d+\))?\s+unsigned\b',lower):
                return '请检查自增主键的整数类型及 UNSIGNED 属性。'
        if task==37395 and not re.search(r'\bconstraint\s+fk_student_col_id\b',lower):return '需要按题目指定的名称建立外键。'
        if task in (37363,37371,37377,37383,37389,37395,37409) and 'alter' not in ops:return '请直接修改题目给出的表。'
        return ''
    if task//1000==38:
        if task==38051:
            if not (len(ops)==4 and ops[0] in ('begin','start') and ops[1:]==['delete','select','rollback']):
                return '需要依次开启事务、删除、查询影响行数并回滚。'
            if not re.search(r'\b(?:row_count|changes)\s*\(',lower):return '用 ROW_COUNT() 查询操作实际影响的行数。'
            return compare_rows(a[2],b[2],db,task)
        if [op for op in ops if op not in ('select','show')]!=expected_ops:
            return '请用一条对应的写入语句完成修改。'
        if task in (38011,38027,38040) and re.search(r'\bcol_id\b',lower.partition('values')[0].partition('select')[0]):
            return '编号由数据库自动生成，请省略 col_id。'
        return ''
    if task//1000==40 or task in (42138,42188):
        return '' if ops==expected_ops else '请只执行题目指定的权限操作或例程定义。'
    if task//1000==43:
        if ops!=['explain','create','explain']:return '先看执行计划，建立索引，再次查看同一查询的计划。'
        if meta.get('inspected')!=expected_meta.get('inspected'):return '前后两次计划需要针对指定的姓名、字段和表。'
        return ''
    if task in (42072,45455,45464):
        if ops[0]!='create' or any(x not in ('select','with') for x in ops[1:]):return '请先创建指定视图。'
        if task==42072 and (len(ops)!=2 or not re.search(r'\bfrom\s+vw_emp_simple\b',lower)):
            return '请通过刚创建的视图再查询部门 20 的员工。'
        if 'view' not in meta or meta['view']!=expected_meta['view']:return '视图名称或列结构不符合要求。'
        msg=compare_rows(a[0],b[0],db,task)
        if task==42072 and not msg:msg=compare_rows(a[-1],b[-1],db,task)
        return msg
    if any(op not in ('select','with','values') for op in ops):
        return '查询题请只提交 SELECT 或 WITH 查询。'
    if db=='srs' and task in (39049,39051) and not re.search(r'\(\s*select\b',lower):
        return '结果正确时还需按题目要求，先在子查询或公共表表达式中汇总数据。'
    if task==39134 and db=='school' and not re.search(r'\b(?:regexp|regexp_like)\b',lower):
        return '题目指定使用正则表达式，请使用 REGEXP。'
    if task in (41158,41178) and not re.search(r'\bover\s*\(',lower):
        return '题目要求使用窗口函数，检查 OVER 子句。'
    if task==45437 and not re.search(r'\brand\s*\(\s*\)',lower):return '请用 RAND() 对每一行独立抽样。'
    if task in (45714,45724):
        rows=[tuple(r) for r in a[-1]['rows']]
        if not rows or len(rows)>10 or len(a[-1]['columns'])!=len(b[-1]['columns']):return '请返回 1 至 10 行和题目指定的列。'
        if Counter(rows)-Counter(tuple(r) for r in b[-1]['rows']):return '请检查日期、时间戳单位和时区。'
        return ''
    return compare_rows(a[-1],b[-1],db,task)

def attempt(source,db,task,variant,judging=False):
    with closing(database(db,task,variant)) as c:
        results,ops,meta=run_program(c,source,db,task,variant)
        after=None
        if judging:
            if task in (42072,45455,45464):
                meta['view']=[(name.lower(),[x[1] for x in columns(c,name)]) for name,k in tables(c) if k=='view']
            if task//1000==43:
                checked=[]
                for stmt in statements(source):
                    sql=re.sub(r'^\s*explain\s+(?:query\s+plan\s+)?','',stmt,flags=re.I)
                    if sql!=stmt:checked.append(cursor_grid(execute(c,sql))['rows'])
                index_defs=c.execute("SELECT sql FROM sqlite_master WHERE type='index' AND tbl_name='tb_student' AND sql IS NOT NULL").fetchall()
                meta['inspected']=(checked,any(re.search(r'substr\s*\(\s*stu_name\s*,\s*1\s*,\s*1\s*\)',r[0],re.I) for r in index_defs))
            if task//1000 in (37,38,40,42,43) or task in (41025,45236,45268,45455,45464):
                after=table_snapshot(c)
        return results,ops,meta,after

def friendly(error):
    s=str(error)
    for before,after in [('no such table:','找不到表或视图：'),('no such column:','找不到字段：'),
        ('no such function:','当前练习库没有这个函数：'),('ambiguous column name:','字段来源不明确，请加表名：'),
        ('syntax error','语法错误'),('not authorized','练习库不允许此操作'),
        ('interrupted','运行超出限制，请检查连接条件或递归终止条件。'),
        ('FOREIGN KEY constraint failed','外键约束冲突，请检查父表中的编号。'),
        ('UNIQUE constraint failed:','唯一约束冲突：'),('NOT NULL constraint failed:','必填字段不能为空：'),
        ('user-defined function raised exception','函数参数不匹配，请检查数据格式、日期和 JSON。')]:
        s=s.replace(before,after)
    return s[:460]

def sql_request(req):
    task,db=int(req.get('task',0)),req['db']
    if req['action']=='schema':
        with closing(database(db,task,0)) as c:
            return dict(schema=inspect_schema(c),version=sqlite3.sqlite_version)
    source=req['code']
    if len(source)>30000:raise ValueError('请将 SQL 缩短到 30000 字符以内。')
    if req['action']!='judge':
        results=attempt(source,db,task,0)[0]
        return dict(results=results)
    labels=['示例数据','边界数据','补充数据']
    if task//1000 in (37,40) or task in (41025,45236,45268):
        labels=['对象与约束']
    elif task//1000==43:
        labels=['索引与执行计划','不同样本的查询']
    response={'tests':[],'passed':True,'results':[]}
    for v,label in enumerate(labels):
        try:
            actual=attempt(source,db,task,v,True)
            if not v:response['results']=actual[0]
        except Exception as exc:
            response['tests'].append(dict(label=label,ok=False,message=friendly(exc)))
            response['passed']=False
            break
        refsql=req['answer']
        if task in (45714,45724):
            refsql=re.sub(r'\s+LIMIT\s+10','',refsql,flags=re.I)
        ref=attempt(refsql,db,task,v,True)
        msg=check_attempt(actual,ref,source,db,task)
        response['tests'].append(dict(label=label,ok=not msg,message=msg))
        if msg:
            response['passed']=False
            if not v and task not in (45714,45724):
                response['expected']=ref[0]
    return response

def lab_main(request):
    try:
        return json.dumps(sql_request(json.loads(request)),ensure_ascii=False,allow_nan=False,
            default=lambda x:x.hex() if isinstance(x,bytes) else str(x))
    except Exception as exc:
        return dump({'error':friendly(exc)})

