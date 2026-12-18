from catalog import project,src,test as T,broken
rows={'dept':[[10,'销售','成都'],[20,'研发','广州'],[30,'设计','上海']],'staff':[[1,'阿青','设计',8000,None,30],[2,'小陈','开发',9000,600,20],[3,'小江','开发',9000,None,20],[4,'小宋','测试',6000,None,None]]}
db="""from pathlib import Path
import sqlite3, json
def connect(data):
    c=sqlite3.connect(':memory:')
    c.executescript('''
        PRAGMA foreign_keys=ON;
        CREATE TABLE tb_dept(dno INTEGER PRIMARY KEY,dname TEXT,dloc TEXT);
        CREATE TABLE tb_emp(eno INTEGER PRIMARY KEY,ename TEXT,job TEXT,sal INT,comm INT,dno INT REFERENCES tb_dept);
        CREATE TABLE staff_import(eno INTEGER PRIMARY KEY,ename TEXT,job TEXT,sal INT,comm INT,dept_name TEXT);
    ''')
    c.executemany('INSERT INTO tb_dept VALUES (?,?,?)',data['dept'])
    c.executemany('INSERT INTO tb_emp VALUES (?,?,?,?,?,?)',data['staff'])
    c.commit()
    return c
data=json.loads(Path('sample.json').read_text(encoding='utf8'))
"""
def sql(i,code,bug,run,tests,prep='',packs='',files=None,setup=''):
    project(i,'数据库应用','浏览器使用临时 SQLite 和 ? 占位符演练事务与查询。PyMySQL 写法可在参考思路里对照。','service.py',code,broken(code,*bug),
        'from database import *\nfrom service import *\nconn=connect(data)\n'+src(run),tests,rows,{'database.py':db,**(files or {})},packs,'c=connect(__fixture__)\n'+src(prep),setup)
order="""def init(c,amount):
    c.executescript('CREATE TABLE stock(id INTEGER PRIMARY KEY,amount INT);CREATE TABLE journal(id INT,qty INT,ok INT);CREATE TABLE notice(message TEXT);')
    c.execute('INSERT INTO stock VALUES(1,?)',(amount,))
    c.commit()
def order(c,item,qty):
    if type(qty)!=int or qty<=0:raise ValueError('数量必须为正整数')
    with c:
        c.execute('BEGIN IMMEDIATE')
        ok=c.execute('UPDATE stock SET amount=amount-? WHERE id=? AND amount>=?',(qty,item,qty)).rowcount
        c.execute('INSERT INTO journal VALUES(?,?,?)',(item,qty,ok))
        c.execute('INSERT INTO notice VALUES(?)',('成功' if ok else '库存不足',))
    return ok
"""
sql(69,order,('amount>=?','amount>?'),"""init(conn,5)
for count in (5,2):print('结果',order(conn,1,count))
print(conn.execute('SELECT * FROM notice').fetchall())""",[T('刚好售完','order(c,1,5)',1,'库存等于需求也应成功。'),T('不足不扣减',"""[order(c,1,2),c.execute('SELECT amount FROM stock').fetchone()[0]]""",[0,0],'在同一事务内按条件更新。'),T('两次都有流水和通知',"""[c.execute('SELECT ok FROM journal').fetchall(),c.execute('SELECT message FROM notice').fetchall()]""",[[[1],[0]],[['成功'],['库存不足']]],'成功失败都要记录。')],"init(c,5)")
for i,statement,args,demo,expected,wrong in [
    (70,'INSERT INTO tb_dept VALUES (?,?,?)','no,name,city',"(40,'支持','西安')",[40,'支持','西安'],('no,name,city))','no,city,name))')),
    (72,'DELETE FROM tb_dept WHERE dno=?','no,','(10,)',None,('WHERE dno=?','WHERE dno=? AND 0')),
    (73,'UPDATE tb_dept SET dname=?,dloc=? WHERE dno=?','name,city,no',"(10,'市场','杭州')",[10,'市场','杭州'],('name,city,no))','city,name,no))'))]:
    code="""def change(conn,no,name='',city=''):
    try:
        cur=conn.cursor()
        cur.execute('"""+statement+"',("+args+"""))
        count=cur.rowcount
        conn.commit()
        return count
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
"""
    sql(i,code,wrong,'print("影响行数",change(conn,*'+demo+'))',[T('受影响行数及修改后记录','check()', [1,expected,True,True],'核对目标编号与参数顺序。'),T('异常回滚并关闭连接','failure()',[True,True],'保留 except 回滚和 finally 关闭。')],"""class Recorder:
    def __init__(self):
        self.conn=connect(__fixture__)
        self.closed=self.committed=self.rolled=False
    def cursor(self):return self.conn.cursor()
    def close(self):self.closed=True
    def commit(self):
        self.conn.commit()
        self.committed=True
    def rollback(self):
        self.conn.rollback()
        self.rolled=True
def check():
    spy=Recorder()
    args="""+demo+"""
    n=change(spy,*args)
    return [n,spy.conn.execute('SELECT * FROM tb_dept WHERE dno=?',(args[0],)).fetchone(),spy.committed,spy.closed]
def failure():
    spy=Recorder()
    spy.conn.execute('DROP TABLE tb_emp')
    spy.conn.execute('DROP TABLE tb_dept')
    try: change(spy,90)
    except sqlite3.Error:return [spy.rolled,spy.closed]""")
sql(71,"""from time import perf_counter
def benchmark(conn,rows,batch):
    conn.execute('DROP TABLE IF EXISTS bench')
    conn.execute('CREATE TEMP TABLE bench(id INTEGER PRIMARY KEY, txt TEXT)')
    start=perf_counter()
    with conn:
        query='INSERT INTO bench VALUES (?,?)'
        if batch:conn.executemany(query,rows)
        else:
            for pair in rows:conn.execute(query,pair)
    elapsed=perf_counter()-start
    return conn.execute('SELECT count(*),sum(id) FROM bench').fetchone(),elapsed""",('query,rows)','query,rows[:-1])'),"""pairs=[(n,str(n)) for n in range(10000)]
for batch in [False,True]: print('批量' if batch else '逐条',benchmark(conn,pairs,batch))""",[T('逐条校验','benchmark(c,pairs,False)[0]',[10000,49995000],'计时前建表。'),T('批量校验','benchmark(c,pairs,True)[0]',[10000,49995000],'两种方法应写入完全相同的数据。')])
for i in (74,75):
    code="""def show(cur):
    cur.execute('SELECT dno,dname,dloc FROM tb_dept ORDER BY dno')
    for row in """+("cur" if i==74 else "iter(cur.fetchone,None)")+""":
        print(*row)
"""
    sql(i,code,('ORDER BY dno','ORDER BY dno DESC'),"show(conn.cursor())",[T('输出顺序','capture()',["10 销售 成都","20 研发 广州","30 设计 上海"],'按编号升序输出。'),T('空查询不打印','capture(True)',[],'不要打印 None。')]+([T('双参数迭代器',"""'iter(' in Path('service.py').read_text(encoding='utf8')""",True,'用 iter 配合 fetchone。')] if i==75 else []),"""import contextlib,io
def capture(empty=False):
    if empty:
        c.execute('DELETE FROM tb_emp')
        c.execute('DELETE FROM tb_dept')
    buf=io.StringIO()
    with contextlib.redirect_stdout(buf):show(c.cursor())
    return buf.getvalue().splitlines()""")
sql(76,"""import sqlite3
def page(c,p,size):
    c.row_factory=sqlite3.Row
    sql='SELECT eno,ename,job,sal FROM tb_emp ORDER BY sal DESC, eno ASC LIMIT ? OFFSET ?'
    return [dict(x) for x in c.execute(sql,(size,(p-1)*size))]""",("eno ASC","eno DESC"),"print(page(conn,1,2))",[T('同薪工号升序',"[row['eno'] for row in page(c,1,2)]",[2,3],'第二排序键按升序。'),T('偏移与末页',"[len(page(c,n,3)) for n in [2,3]]",[1,0],'页码从 1 开始。')])
heading=['工号','姓名','职位','月薪','补贴','部门名']
export="""from openpyxl import Workbook,load_workbook
def export(c,name):
    book=Workbook()
    ws=book.active
    ws.append("""+repr(heading)+""")
    for row in c.execute('''SELECT eno,ename,job,sal,comm,dname FROM tb_emp
        LEFT JOIN tb_dept USING(dno) ORDER BY eno'''):
        ws.append(row)
    book.save(name)"""
sql(77,export,('LEFT JOIN','INNER JOIN'),"export(conn,'out/staff.xlsx')\nprint(list(load_workbook('out/staff.xlsx').active.values))",[T('表头和首行','rows[:2]',[heading,[1,'阿青','设计',8000,None,'设计']],'关联部门名称。'),T('无部门员工也保留','rows[-1]',[4,'小宋','测试',6000,None,None],'使用 LEFT JOIN。')],"rows=list(load_workbook('out/staff.xlsx').active.values)",'sheets')
sql(78,"""from openpyxl import load_workbook
def ingest(c,name):
    rows=load_workbook(name).active.values
    next(rows)
    with c:
        for row in rows:
            if all(x is None for x in row):continue
            if row[0] is None:raise ValueError('工号必填')
            c.execute('INSERT INTO staff_import VALUES(?,?,?,?,?,?)',row)
    return c.execute('SELECT count(*) FROM staff_import').fetchone()[0]""",("if row[0] is None:","if False:"),"print('导入行数',ingest(conn,'staff.xlsx'))",[T('导入员工','ingest(c,"staff.xlsx")',4,'跳过表头和空行。'),T('缺失与重复整批回滚','[invalid(None),invalid(1)]',[0,0],'插入前检查工号，使用同一个事务。')],"""def invalid(no):
    c=connect(__fixture__)
    b=load_workbook('staff.xlsx')
    b.active.append([no,'新用户'])
    b.save('bad.xlsx')
    try:ingest(c,'bad.xlsx')
    except (ValueError,sqlite3.IntegrityError):pass
    return c.execute('SELECT count(*) FROM staff_import').fetchone()[0]""",'sheets',setup="from database import *\n"+export+"\nexport(connect(data),'staff.xlsx')")

