"""Run with Python 3.11+ and Node. Only the site's own fixtures are used."""
import json
from pathlib import Path
import runpy
import subprocess

ROOT = Path(__file__).resolve().parents[1]
lab = runpy.run_path(str(ROOT / 'scripts/sql-lab.py'))['lab_main']
fixtures = json.loads(subprocess.check_output(['node','-e',"""
const fs=require('node:fs'), vm=require('node:vm');
const source=['bank-webdb','sql'].map(name=>fs.readFileSync('dist/'+name+'.js','utf8')).join('\\n');
const fixtures=vm.runInNewContext('const bankItems=[];\\n'+source+
    '\\nbankItems.filter(q=>q.lang==="sql").map(p=>({...sqlSpec(p),answer:p.answer,title:p.title}))');
process.stdout.write(JSON.stringify(fixtures));
"""], cwd=ROOT).decode('utf8'))

def call(q, action='judge', code=None):
    return json.loads(lab(json.dumps(dict(q,action=action,code=q['answer'] if code is None else code))))

def expect(db, task, sql, correct):
    q=next(q for q in fixtures if q['db']==db and q['task']==task)
    r=call(q,code=sql.replace('@answer',q['answer']))
    if 'error' in r or r['passed']!=correct:
        raise AssertionError((db,task,sql,r.get('error') or r['tests']))

assert len(fixtures)==133
checks=0
for q in fixtures:
    assert 'schema' in call(q,'schema'),q
    assert 'results' in call(q,'run'),q
    result=call(q)
    assert result.get('passed'), (q['title'],result)
    checks+=len(result['tests'])
    assert call(q,code='SELECT 1;').get('passed') is False,q
    assert call(q,code='-- SELECT 1;').get('passed') is False,q
print(f'{len(fixtures)} exercises, {checks} checks. Reference answers passed, empty and unrelated answers rejected.')

# Alternative projections, aggregates, joins, result orders and database changes.
correct=[
 ('school',39008,'SELECT * FROM tb_student ORDER BY stu_id ASC'),
 ('school',39017,'SELECT stu_id 学号,stu_name 姓名,stu_addr 籍贯 FROM tb_student ORDER BY 1'),
 ('school',39080,"SELECT stu_name, IF(stu_sex=1,'男','女') FROM tb_student WHERE stu_name='杨过'"),
 ('school',39062,'SELECT cou_name,cou_credit FROM tb_course WHERE cou_credit>=3 ORDER BY cou_credit DESC,cou_id DESC'),
 ('school',39362,'SELECT stu_name,(SELECT COUNT(*) FROM tb_record r WHERE r.stu_id=s.stu_id) FROM tb_student s ORDER BY stu_name DESC'),
 ('school',39140,"SELECT stu_name FROM tb_student WHERE stu_addr IS NULL OR trim(stu_addr)=''"),
 ('school',38089,'UPDATE tb_college AS c SET col_intro=t.b FROM tb_temp t WHERE c.col_name=t.a AND t.b IS NOT NULL'),
 ('school',38051,'BEGIN; DELETE FROM tb_college WHERE col_id=1; SELECT changes(); ROLLBACK;'),
 ('school',40037,"grant delete,insert,update on school.* to 'demo'@'localhost'"),
 ('school',37021,"CREATE TABLE tb_college(col_id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,col_name VARCHAR(50) NOT NULL,col_intro VARCHAR(500) NOT NULL DEFAULT '');"),
 ('srs',39033,'SELECT round(avg(score),1) FROM tb_record WHERE cid=1111 AND score IS NOT NULL'),
 ('hrs',39057,'SELECT ename,sal FROM tb_emp WHERE sal IN (SELECT max(sal) FROM tb_emp)'),
 ('json',41114,'SELECT user_id FROM tb_users_tags WHERE 10 MEMBER OF (user_tags)'),
 ('shop',45355,"SELECT user_name, SUM(pay_amount) FROM fact_user_trade WHERE dt LIKE '2019-04-%' GROUP BY 1 HAVING SUM(pay_amount)>50000"),
 ('shop',45714,"SELECT FROM_UNIXTIME(pay_time) FROM fact_user_trade ORDER BY pay_time DESC LIMIT 5")
]
for db,task,sql in correct: expect(db,task,sql,True)
wrong=[
 ('school',37009,'CREATE DATABASE school; USE school;'),
 ('school',37021,"CREATE TABLE tb_college(col_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,col_name VARCHAR(50),col_intro VARCHAR(500) NOT NULL DEFAULT '');"),
 ('school',37395,'ALTER TABLE tb_student ADD CONSTRAINT wrong_name FOREIGN KEY(col_id) REFERENCES tb_college(col_id);'),
 ('school',38051,'BEGIN; DELETE FROM tb_college WHERE col_id=1; SELECT changes(); COMMIT;'),
 ('school',38051,'BEGIN; DELETE FROM tb_college WHERE col_id=1; SELECT 1; ROLLBACK;'),
 ('school',38070,"UPDATE tb_student SET stu_name='杨逍' WHERE stu_id=1001"),
 ('school',38070,"UPDATE tb_student SET stu_name='杨逍' WHERE stu_name='杨过'"),
 ('school',39008,'SELECT * FROM tb_student ORDER BY stu_id DESC'),
 ('school',39017,'SELECT stu_id,stu_name,stu_addr FROM tb_student ORDER BY stu_id'),
 ('school',39023,'SELECT cou_name 课程名称,cou_credit 学分 FROM tb_course ORDER BY cou_id DESC'),
 ('school',39140,"SELECT stu_name FROM tb_student WHERE stu_addr IS NULL"),
 ('school',39176,"SELECT '1985-04-17'"),
 ('school',39362,'SELECT stu_name,count(*) FROM tb_student LEFT JOIN tb_record USING(stu_id) GROUP BY stu_id'),
 ('school',40025,"GRANT SELECT ON school.* TO 'demo'@'localhost';"),
 ('school',40057,"REVOKE DELETE ON school.* FROM 'demo'@'localhost';"),
 ('school',43085,"EXPLAIN SELECT stu_name,stu_birth FROM tb_student WHERE stu_name='林平之'; CREATE INDEX ix ON tb_student(stu_name); EXPLAIN SELECT stu_name,stu_birth FROM tb_student WHERE stu_name='林平之';"),
 ('hrs',39057,'SELECT ename,sal FROM tb_emp ORDER BY sal DESC LIMIT 1'),
 ('hrs',39063,'SELECT dname,count(*) FROM tb_dept LEFT JOIN tb_emp USING(dno) GROUP BY dname'),
 ('hrs',42138,"CREATE FUNCTION shorten(s TEXT,n INT) RETURNS TEXT RETURN CONCAT(LEFT(s,n),'……')"),
 ('hrs',42188,"CREATE PROCEDURE raise_salary() UPDATE tb_emp SET sal=sal+300"),
 ('json',41114,"SELECT user_id FROM tb_users_tags WHERE user_tags LIKE '%10%'"),
 ('shop',45355,"SELECT user_name,SUM(pay_amount) FROM fact_user_trade WHERE dt LIKE '2019-04-%' GROUP BY 1 HAVING SUM(pay_amount)>=50000"),
 ('shop',45437,"SELECT * FROM fact_user_trade WHERE RAND()<0.5"),
 ('shop',45442,"SELECT * FROM fact_user_trade TABLESAMPLE(BUCKET 2 OUT OF 10 ON user_name)"),
 ('shop',45455,"CREATE VIEW v_user_categories AS SELECT user_name,sort_array(collect_set(goods_category)) AS categories FROM fact_user_trade GROUP BY user_name")
]
for db,task,sql in wrong: expect(db,task,sql,False)
print(f'{len(correct)} alternative solutions accepted, {len(wrong)} targeted mistakes rejected.')

