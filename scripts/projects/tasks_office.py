from catalog import project, src, test as T, broken
sheet=[['姓名','语文','数学','英语'],['小陈',93,87,79],['小许',75,90,85],['阿兰',82,80,83],['小江',76,67,90],['小叶',88,90,95]]
common="""from pathlib import Path
import json
data=json.loads(Path('sample.json').read_text(encoding='utf8'))
"""
def task(i,solution,wrong,tests,fixture='',rows=sheet,deps='sheets',prep='',demo=''):
    project(i,'文档与图像','输入由 sample.json 生成。运行后可在结果区预览或下载 out 目录里的文件。','process.py',solution,broken(solution,*wrong),
        common+'from process import *\n'+src(demo or 'run()')+"\nfor item in Path('out').iterdir():print(item.name,item.stat().st_size,'字节')",
        tests,rows,packs=deps,setup=(common+src(fixture)) if fixture else '',prepare=prep)
task(6,common+"""import xlwt
def run():
    wb=xlwt.Workbook()
    ws=wb.add_sheet('期末成绩')
    title=xlwt.easyxf('font: bold on; align: horiz center; borders: left thin, right thin, top thin, bottom thin')
    for i,row in enumerate(data):
        for j,v in enumerate(row):
            ws.write(i,j,v,title if i==0 else xlwt.Style.default_style)
    wb.save('out/scores.xls')""",("bold on","bold off"),[T('表名与成绩记录',"[s.name,[s.row_values(i) for i in range(s.nrows)]]",['期末成绩',sheet],'保留表头和五行成绩。'),T('四列标题格式','all(styled(j) for j in range(4))',True,'检查字体粗细、居中和四周边框。')],prep="""import xlrd
w=xlrd.open_workbook('out/scores.xls',formatting_info=True)
s=w.sheet_by_index(0)
def styled(j):
    x=w.xf_list[s.cell_xf_index(0,j)]
    return bool(w.font_list[x.font_index].bold and x.alignment.hor_align==2 and all(getattr(x.border,k+'_line_style') for k in ['left','top','bottom','right']))""")
xlsx="""from openpyxl import Workbook,load_workbook
def save(name,rows):
    book=Workbook()
    for row in rows:book.active.append(row)
    book.save(name)
"""
for i in (7,8):
    stock=[['Volume','Date','Close'],[12,'2025-01-01',9.4],[25,'2025-01-02',9.6],[37,'汇总',9.5]]
    code=xlsx+("""from datetime import date
from openpyxl.utils import get_column_letter
def run(source='input.xlsx',dest='out/result.xlsx'):
    header,*rows=list(load_workbook(source).active.values)
    cols={v:i for i,v in enumerate(header)}
    keep=[]
    for row in rows:
        try:date.fromisoformat(str(row[cols['Date']])[:10])
        except ValueError:continue
        keep.append(row)
    total=[None]*len(header)
    total[cols['Date']]='汇总' if keep else '无数据'
    if keep:
        for key,op in [('Close','AVERAGE'),('Volume','SUM')]:
            col=get_column_letter(cols[key]+1)
            total[cols[key]]=f'={op}({col}2:{col}{len(keep)+1})'
    save(dest,[header,*keep,total])
""" if i==7 else """from openpyxl.styles import Font, Alignment
def run(source='input.xlsx',dest='out/result.xlsx'):
    book=load_workbook(source)
    ws=book.active
    ws['E1']='平均分'
    ws['E1'].font=Font(bold=True)
    ws['E1'].alignment=Alignment(horizontal='center')
    for r in range(2,ws.max_row+1):
        ws[f'E{r}']=f'=AVERAGE(B{r}:D{r})'
    book.save(dest)
""")
    tests=[T('列移动与已有汇总','list(ws.values)[-1]',['=SUM(A2:A3)','汇总','=AVERAGE(C2:C3)'],'按列名定位并排除非交易日。'),T('重跑不重复统计',"""(run('out/result.xlsx','again.xlsx'),load_workbook('again.xlsx').active.max_row)[1]""",4,'只复制明细。')] if i==7 else [T('标题、粗体和居中',"""[ws['E1'].value,ws['E1'].font.bold,ws['E1'].alignment.horizontal]""",['平均分',True,'center'],'设置 E1。'),T('每行公式',"[ws.cell(n,5).value for n in range(2,7)]",[f'=AVERAGE(B{n}:D{n})' for n in range(2,7)],'取 B 至 D 三科，含最后一行。')]
    tests+=[T('空表处理','empty()',2 if i==7 else 1,'先判断明细数。'),T('输入未改变',"list(load_workbook('input.xlsx').active.values)",stock if i==7 else sheet,'另存新文件。')]
    task(i,code,('len(keep)+1','len(keep)+2') if i==7 else (':D{r}',':C{r}'),tests,xlsx+"save('input.xlsx',data)",stock if i==7 else sheet,prep="""ws=load_workbook('out/result.xlsx').active
def empty():
    save('empty.xlsx',__fixture__[:1])
    run('empty.xlsx','empty-out.xlsx')
    return load_workbook('empty-out.xlsx').active.max_row""")
task(9,common+"""from openpyxl import Workbook,load_workbook
from openpyxl.chart import BarChart,Reference
def run():
    wb=Workbook()
    ws=wb.active
    for row in data:ws.append(row)
    chart=BarChart()
    chart.type='col'
    chart.x_axis.title='类别'
    chart.y_axis.title='销量'
    chart.add_data(Reference(ws,min_col=2,max_col=3,min_row=1,max_row=5),titles_from_data=True)
    chart.set_categories(Reference(ws,min_col=1,min_row=2,max_row=5))
    ws.add_chart(chart,'A10')
    wb.save('out/sales.xlsx')""",("max_col=3","max_col=2"),[T('两组数据','len(c.series)',2,'取两列数值系列。'),T('插入位置和坐标轴','[c.anchor._from.col,c.anchor._from.row,bool(c.x_axis.title),bool(c.y_axis.title)]',[0,9,True,True],'A10 的存储索引为 0 和 9。'),T('类别范围',"""c.series[0].cat.numRef.f.endswith('$A$2:$A$5')""",True,'跳过标题。')],rows=[['类别','A 组','B 组'],['手机',40,30],['平板',50,60],['笔记本',80,70],['配件',20,10]],prep="c=load_workbook('out/sales.xlsx').active._charts[0]")
task(10,xlsx+"""def merge(names,output):
    rows=[]
    for filename in names:
        header,*items=list(load_workbook(filename).active.values)
        if not rows:rows.append(header)
        if header!=rows[0]:raise ValueError(filename)
        rows.extend(r for r in items if any(v is not None for v in r))
    save(output,rows)
def run():merge(['a.xlsx','b.xlsx'],'out/all.xlsx')""",('if any(v is not None for v in r)',''),[T('按序跳过空行','list(load_workbook("out/all.xlsx").active.values)',sheet,'只写一次表头并排除全空行。'),T('不一致时停止','mismatch()',['bad.xlsx',False],'先检查所有表头再保存。')],xlsx+"""save('a.xlsx',data[:3])
save('b.xlsx',[data[0],[None]*4,*data[3:]])""",prep="""def mismatch():
    save('bad.xlsx',[['成绩']])
    try:merge(['a.xlsx','bad.xlsx'],'bad-out.xlsx')
    except ValueError as e:return [str(e),Path('bad-out.xlsx').exists()]""")
office='office xmlbin graphics'
doc="""from docx import Document
d=Document()
"""
task(11,"""from docx import Document
from pathlib import Path
def run():
    lines=[f'{i} {p.text}' for i,p in enumerate(Document('demo.docx').paragraphs, start=0)]
    Path('out/report.txt').write_text('\\n'.join(lines),encoding='utf8')
    print(*lines,sep='\\n')""",('start=0','start=1'),[T('起始编号','lines[0]','0 学习计划','从 0 计数。'),T('保留空段','[x.rstrip() for x in lines[1:]]',['1','2 每日练习'],'不跳过空段落。')],doc+"for p in data:d.add_paragraph(p)\nd.save('demo.docx')",['学习计划','','每日练习'],office,"lines=Path('out/report.txt').read_text(encoding='utf8').splitlines()")
task(12,common+"""from docx import Document
def run():
    for row in data:
        d=Document('template.docx')
        for p in d.paragraphs:
            for run in p.runs:
                for key,value in row.items():
                    run.text=run.text.replace('{'+key+'}',value)
        d.save('out/'+row['id']+'.docx')""",("row['id']","row['name']"),[T('同名员工独立输出',"sorted(p.name for p in Path('out').glob('*.docx'))",['A1.docx','A2.docx'],'用唯一证件代号区分同名文件。'),T('保留格式与日期',"[doc.runs[0].bold,doc.text]",[True,'陈星 A1 2023-01-01 2025-05-01'],'逐 run 替换。')],doc+"p=d.add_paragraph()\np.add_run('{name}').bold=True\np.add_run(' {id} {start} {end}')\nd.save('template.docx')",[dict(name='陈星',id='A'+str(i),start='2023-01-01',end='2025-05-01') for i in (1,2)],office,"doc=Document(sorted(Path('out').glob('*.docx'))[0]).paragraphs[0]")
task(13,common+"""from pptx import Presentation
def run():
    deck=Presentation()
    page=deck.slides.add_slide(deck.slide_layouts[0])
    page.shapes.title.text=data[0]
    page.placeholders[1].text=data[1]
    page=deck.slides.add_slide(deck.slide_layouts[1])
    page.shapes.title.text=data[2]
    text=page.placeholders[1].text_frame
    text.text=data[3]
    for item in data[4:]:
        p=text.add_paragraph()
        p.text=item
        p.level=1
    deck.save('out/intro.pptx')""",('p.level=1','p.level=0'),[T('两页标题','[s.shapes.title.text for s in slides]',['学习之旅','本周目标'],'创建标题页和内容页。'),T('主项与子项','[p.level for p in slides[1].placeholders[1].text_frame.paragraphs]',[0,1,1],'子项缩进一级。')],rows=['学习之旅','从实践开始','本周目标','文档','表格','演示'],deps=office,prep="slides=Presentation('out/intro.pptx').slides")

