from catalog import project, src, test as T, broken

def record(i, note, target, code, wrong, main, tests, data, files=None, packs='', prepare=''):
    project(i,'数据库应用',note,target,code,broken(code,*wrong),main,tests,data,files,packs,prepare)

contacts=src('''
import sqlite3
def open_book(rows):
    conn = sqlite3.connect(':memory:')
    conn.execute('CREATE TABLE tb_contacter(conid INTEGER PRIMARY KEY, conname TEXT, contel TEXT, conemail TEXT)')
    conn.executemany('INSERT INTO tb_contacter VALUES (?, ?, ?, ?)', rows)
    return conn
''')
people=[[1,'小林','1001','lin@example.test'],[2,'林雪','1002','xue@example.test'],[3,'小林','1003','lin2@example.test'],[4,'阿青','1004','a@example.test'],[5,'陈雨','1005','b@example.test'],[6,'刘海','1006','c@example.test'],[7,'小夏','1007','d@example.test']]
book=src('''
def add(db, name, tel, email):
    cur = db.execute("INSERT INTO tb_contacter(conname,contel,conemail) VALUES(?,?,?)", (name,tel,email))
    return cur.lastrowid

def remove(db, cid):
    return db.execute("DELETE FROM tb_contacter WHERE conid=?", (cid,)).rowcount

def edit(db, cid, name='', tel='', email=''):
    sql = """UPDATE tb_contacter SET
             conname=coalesce(nullif(?,''),conname),
             contel=coalesce(nullif(?,''),contel),
             conemail=coalesce(nullif(?,''),conemail) WHERE conid=?"""
    return db.execute(sql, (name,tel,email,cid)).rowcount

def detail(db, cid):
    return db.execute("SELECT * FROM tb_contacter WHERE conid=?", (cid,)).fetchone()

def page(db, p):
    rows = db.execute("SELECT * FROM tb_contacter ORDER BY conid LIMIT 6 OFFSET ?", ((p-1)*5,)).fetchall()
    return rows[:5], len(rows)>5

def search(db, keyword):
    return db.execute("SELECT * FROM tb_contacter WHERE instr(conname,?)>0 ORDER BY conid", (keyword,)).fetchall()
''')
book_main=src('''
import json
from pathlib import Path
from database import open_book
from contacts import add, remove, edit, detail, page, search

entries = json.loads(Path('sample.json').read_text())
db = open_book(entries)
print('检索 林', search(db,'林'))
uid = add(db,'新朋友','1200','new@example.test')
print('新增编号', uid)
print('更新条数', edit(db,1,tel='8888'), '详情', detail(db,1))
print('移除条数', remove(db,2))
rows, more = page(db,1)
print('第一页',rows,'还有下一页',more)
Path('out/通讯录.json').write_text(json.dumps(db.execute("SELECT * FROM tb_contacter").fetchall(),ensure_ascii=False,indent=2))
db.rollback()
db.close()
''')
book_prep=src('''
from database import open_book
import contacts as api
def probe(fn,*args):
    db=open_book(__fixture__)
    answer=getattr(api,fn)(db,*args)
    return answer,db.execute('SELECT * FROM tb_contacter ORDER BY conid').fetchall()
''')
for i,note,wrong,tests in [
 (79,'add 返回数据库生成的编号。',('return cur.lastrowid','return cur.rowcount'),[
    T('自增编号',"probe('add','苏','42','s')[0]",8,'返回 lastrowid，受影响的行数通常为 1。'),
    T('含单引号的姓名',"""probe('add',"O'Neil",'7','n')[1][-1][1:]""",["O'Neil",'7','n'],'使用参数绑定，保留原始字符。')]),
 (80,'remove 按唯一编号操作。',('WHERE conid=?','WHERE conid<>?'),[
    T('只移除目标编号',"probe('remove',1)[0]",1,'按 conid 精确匹配。'),
    T('保留同名者',"[x[0] for x in probe('remove',1)[1] if x[1]=='小林']",[3],'同名不代表同一人。'),
    T('不存在的编号',"probe('remove',99)[0]",0,'返回受影响行数。')]),
 (81,'edit 只更新非空字段。',("coalesce(nullif(?,''),conname)","?"),[
    T('单改电话',"probe('edit',1,'','9999','')[1][0]",[1,'小林','9999','lin@example.test'],'将空值回退到旧字段。'),
    T('不影响其他联系人',"probe('edit',2,'新名')[1][0]",people[0],'核对 WHERE 与参数次序。')]),
 (82,'detail 返回完整记录或 None。',('SELECT * FROM tb_contacter WHERE conid=?','SELECT * FROM tb_contacter WHERE conid>=? ORDER BY conid DESC'),[
    T('读取指定联系人',"probe('detail',3)[0]",people[2],'按编号查询一条。'),
    T('查无此人',"probe('detail',100)[0]",None,'空结果不能取下标。')]),
 (83,'page 每页展示 5 条，多读一条判断下一页。',('LIMIT 6','LIMIT 5'),[
    T('有下一页',"probe('page',1)[0][1]",True,'多取一条判断下一页。'),
    T('第一页长度',"len(probe('page',1)[0][0])",5,'额外读取的那条不展示。'),
    T('末页编号',"[r[0] for r in probe('page',2)[0][0]]",[6,7],'计算偏移量时从第 1 页开始。')]),
 (84,'search 匹配姓名中任意位置出现的文字。',('instr(conname,?)>0','instr(conname,?)=1'),[
    T('中间出现也算命中',"[x[0] for x in probe('search','林')[0]]",[1,2,3],'instr 返回的位置可以大于 1。'),
    T('重复姓名',"len(probe('search','小林')[0])",2,'取回全部匹配行。'),
    T('原样搜索百分号',"probe('search','%')[0]",[],'按字面量匹配输入。')])
]:
    record(i,note+' 运行完整通讯录会执行增删改查并生成 JSON。站内版用 SQLite 的 ? 占位符。','contacts.py',book,wrong,book_main,tests,people,{'database.py':contacts},prepare=book_prep)

schema=src('''
CREATE TABLE users(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, last_login TEXT, credential TEXT DEFAULT 'demo');
CREATE TABLE messages(
  id INTEGER PRIMARY KEY, sender_id INTEGER NOT NULL REFERENCES users(id),
  recipient_id INTEGER NOT NULL REFERENCES users(id), title TEXT, body TEXT,
  sent_at TEXT DEFAULT CURRENT_TIMESTAMP, is_read INTEGER DEFAULT 0, deleted INTEGER DEFAULT 0
);
''')
mail=src('''
import sqlite3
from pathlib import Path

def connect(sample):
    db=sqlite3.connect(':memory:')
    db.execute('PRAGMA foreign_keys=ON')
    db.executescript(Path('schema.sql').read_text())
    db.executemany("INSERT INTO users(id,username) VALUES(?,?)",sample['users'])
    db.executemany("INSERT INTO messages(id,sender_id,recipient_id,title,body,is_read,deleted) VALUES(?,?,?,?,?,?,?)",sample['mail'])
    return db

def login(db,session,name,verified):
    session.clear()
    row=db.execute('SELECT id FROM users WHERE username=?',(name,)).fetchone()
    if not verified or not row:
        return False
    session['uid']=row[0]
    db.execute('UPDATE users SET last_login=CURRENT_TIMESTAMP WHERE id=?',row)
    return True

def send(db,session,name,title,body):
    uid=session.get('uid')
    to=db.execute("SELECT id FROM users WHERE username=?",(name,)).fetchone()
    if not (uid and to and title.strip() and body.strip()):
        return None
    return db.execute("INSERT INTO messages(sender_id,recipient_id,title,body) VALUES(?,?,?,?)",(uid,to[0],title,body)).lastrowid

def inbox(db,session,unread=False):
    sql='SELECT id,title,is_read FROM messages WHERE recipient_id=? AND deleted=0'
    if unread:
        sql+=' AND is_read=0'
    return db.execute(sql+' ORDER BY sent_at DESC,id DESC',(session.get('uid'),)).fetchall()

def read(db,session,mid):
    return db.execute("SELECT title,body FROM messages WHERE recipient_id=? AND deleted=0 AND id=?",(session.get('uid'),mid)).fetchone()

def mark(db,session,mid):
    return db.execute("UPDATE messages SET is_read=1 WHERE recipient_id=? AND deleted=0 AND is_read=0 AND id=?",(session.get('uid'),mid)).rowcount

def remove(db,session,mid):
    return db.execute("UPDATE messages SET deleted=1 WHERE recipient_id=? AND deleted=0 AND id=?",(session.get('uid'),mid)).rowcount

def clear(db,session):
    return db.execute("UPDATE messages SET deleted=1 WHERE recipient_id=? AND deleted=0",(session.get('uid'),)).rowcount

def logout(session):
    session.clear()

def register(db,name):
    if not name or not name.strip():
        return False
    return bool(db.execute("INSERT OR IGNORE INTO users(username) VALUES(?)",(name.strip(),)).rowcount)

def navigate(menu,action):
    routes={('guest','登录'):'home',('guest','注册'):'register',('register','返回'):'guest',
            ('home','收件箱'):'inbox',('inbox','返回'):'home',('home','未读'):'unread',
            ('unread','返回'):'home',('home','注销'):'guest',('guest','退出'):'end'}
    return routes.get((menu,action),menu)
''')
maildata={'users':[[1,'小林'],[2,'夏禾'],[3,'阿青']],'mail':[[1,2,1,'欢迎','一起学习',0,0],[2,2,1,'通知','明天见',1,0],[3,1,2,'周报','已完成',0,0],[4,2,1,'过期','已移除',0,1]]}
mailmain=src('''
from mailbox_app import *
import json
db=connect(json.loads(Path('sample.json').read_text()))
state={}
print('新用户注册',register(db,'小白'))
print('登录',login(db,state,'小林',True),'菜单',navigate('guest','登录'))
print('未读',inbox(db,state,True))
print('打开第 1 封',read(db,state,1))
print('标记已读',mark(db,state,1))
print('发送给夏禾',send(db,state,'夏禾','问候','邮件已收到'))
print('收件箱',inbox(db,state))
print('移除一封',remove(db,state,1))
print('清理余下消息',clear(db,state))
logout(state)
print('注销后',state)
Path('out/投递记录.json').write_text(json.dumps(db.execute("SELECT id,title,is_read,deleted FROM messages").fetchall(),ensure_ascii=False,indent=2))
db.close()
''')
mprep=src('''
from mailbox_app import *
def verify(mode,*args):
    db=connect(__fixture__)
    state={'uid':1,'last':'private'}
    if mode in ('unique','fk'):
        try:
            if mode=='unique':db.execute("INSERT INTO users(username) VALUES('小林')")
            else:db.execute("INSERT INTO messages(sender_id,recipient_id) VALUES(1,200)")
            return False
        except sqlite3.IntegrityError:return True
    if mode=='default':
        return db.execute("INSERT INTO messages(sender_id,recipient_id) VALUES(1,2) RETURNING is_read,deleted").fetchone()
    if mode=='login':
        ok=login(db,state,'小林',args[0])
        return (ok,state.get('uid'),db.execute("SELECT last_login IS NOT NULL FROM users WHERE id=1").fetchone()[0])
    if mode=='send':
        send(db,state,*args)
        return db.execute('SELECT sender_id,recipient_id,title,is_read FROM messages WHERE id>4').fetchall()
    if mode=='list':return [x[0] for x in inbox(db,{'uid':args[0]},args[1])]
    if mode=='read':return read(db,state,args[0])
    if mode=='mark':return [mark(db,state,args[0]),mark(db,state,args[0])]
    if mode=='remove':remove(db,state,args[0])
    if mode=='clear':clear(db,state)
    if mode in ('remove','clear'):
        return [x[0] for x in db.execute("SELECT id FROM messages WHERE deleted=0 ORDER BY id")]
    if mode=='logout':
        logout(state)
        return [state,inbox(db,state)]
    if mode=='register':
        register(db,args[0])
        return db.execute("SELECT username,last_login FROM users WHERE id>3").fetchall()
''')
mailcases={
68:('schema.sql','设计用户唯一约束和消息外键。',('TEXT UNIQUE NOT NULL','TEXT NOT NULL'),[
    T('用户去重',"verify('unique')",True,'对用户名添加唯一约束。'),T('不存在的收件人',"verify('fk')",True,'用外键关联用户。'),T('初始状态',"verify('default')",[0,0],'新消息默认未读且未移除。')]),
85:('mailbox_app.py','修复 login 的失败分支。',('if not verified or not row:', 'if not row:'),[
    T('验证失败',"verify('login',False)",[False,None,0],'失败时不能建立会话或更新时间。'),T('验证成功',"verify('login',True)",[True,1,1],'只在验证通过后更新登录时间。')]),
86:('mailbox_app.py','修复 send 的输入检查。',('and title.strip() and body.strip()','and body.strip()'),[
    T('成功投递',"verify('send','夏禾','问候','嗨')",[[1,2,'问候',0]],'从会话取发件人编号。'),T('空白标题',"verify('send','夏禾','  ','嗨')",[],'去掉标题两端空白再验证。'),T('未知收件人',"verify('send','无人','标题','内容')",[],'先确认目标用户存在。')]),
87:('mailbox_app.py','修复 inbox 的未读过滤。',("sql+=' AND is_read=0'","sql+=' AND deleted=0'"),[
    T('仅返回未读',"verify('list',1,True)",[1],'同时过滤阅读和删除标记。'),T('另一个收件箱',"verify('list',2,True)",[3],'核对收件人。')]),
88:('mailbox_app.py','给 read 补齐可见范围。',('SELECT title,body FROM messages WHERE recipient_id=? AND deleted=0','SELECT title,body FROM messages WHERE recipient_id=?'),[
    T('本人的消息',"verify('read',1)",['欢迎','一起学习'],'取回标题与正文。'),T('已删除',"verify('read',4)",None,'排除已移除的消息。'),T('非本人',"verify('read',3)",None,'必须限定收件人。')]),
89:('mailbox_app.py','修复 mark 的重复执行行为。',('AND is_read=0 AND id=?','AND id=?'),[
    T('重复标记',"verify('mark',1)",[1,0],'只更新仍为未读的记录。'),T('非收件人',"verify('mark',3)",[0,0],'保护其他收件人的消息。')]),
90:('mailbox_app.py','让 inbox 同时展示已读和未读。',('if unread:', 'if not unread:'),[
    T('读取全部',"verify('list',1,False)",[2,1],'按时间及编号倒序，保留已读消息。'),T('过滤已删除',"verify('list',2,False)",[3],'注意收件人隔离。')]),
91:('mailbox_app.py','修正 remove 的目标范围。',('SET deleted=1 WHERE recipient_id=? AND deleted=0 AND id=?','SET deleted=1 WHERE recipient_id=? AND deleted=0 AND id>=?'),[
    T('仅移除一封',"verify('remove',1)",[2,3],'按消息编号精确匹配。'),T('跨账户操作',"verify('remove',3)",[1,2,3],'收件人与编号必须都匹配。')]),
92:('mailbox_app.py','只清理本人的收件箱。',('SET deleted=1 WHERE recipient_id=? AND deleted=0",','SET deleted=1 WHERE recipient_id<>? AND deleted=0",'),[
    T('只保留他人消息',"verify('clear')",[3],'核对收件人条件的比较符。'),T('初始收件箱',"verify('list',1,False)",[2,1],'练习库要保留原始数据。')]),
93:('mailbox_app.py','清理整个会话。',('def logout(session):\n    session.clear()', "def logout(session):\n    session.pop('uid',None)"),[
    T('移除缓存',"verify('logout')[0]",{},'一并清除旧消息与用户编号。'),T('匿名无法访问',"verify('logout')[1]",[],'会话不应留下旧的收件人编号。')]),
94:('mailbox_app.py','处理空白和同名用户。',('if not name or not name.strip():','if not name:'),[
    T('空格输入',"verify('register','   ')",[],'清除首尾空白后再校验。'),T('重名注册',"verify('register','小林')",[],'已有用户名不可重复。'),T('新账号',"verify('register','新用户')",[['新用户',None]],'创建时还没有登录记录。')]),
95:('mailbox_app.py','修复 navigate 的返回路径。',("('inbox','返回'):'home'","('inbox','返回'):'end'"),[
    T('收件箱返回',"navigate('inbox','返回')",'home','子菜单应回到登录后主页。'),T('取消注册',"navigate('register','返回')",'guest','注册返回匿名菜单。'),T('主菜单退出',"navigate('guest','退出')",'end','只有主菜单退出才结束。')])
}
for i,(target,note,wrong,tests) in mailcases.items():
    fs={'schema.sql':schema,'mailbox_app.py':mail}
    record(i,note+' main.py 连续演示注册、登录、收发、清理与注销。使用虚构身份，无需口令。',target,fs.pop(target),wrong,mailmain,tests,maildata,fs,prepare=mprep)

