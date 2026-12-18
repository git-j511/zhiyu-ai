from tasks_office import task,common,T
sample={'pages':['Chapter 1','','Chapter 3'],'marks':['A','B'],'password':'book-test-2026'}
pdfdata="""from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
def create(name,pages):
    pdf=Canvas(name,pagesize=A4)
    for label in pages:
        if label:pdf.drawString(56,700,label)
        pdf.showPage()
    pdf.save()
create('book.pdf',data['pages'])
for label in data['marks']:create(label+'.pdf',[label])
"""
reader=common+"""from pypdf import PdfReader,PdfWriter
def pages(name='book.pdf'):return PdfReader(name).pages
"""
pdfdeps='reports graphics'
task(14,reader+"""def run():
    lines=[]
    for n,p in enumerate(pages(),1):
        text=p.extract_text().strip() or '无可提取文本'
        lines.append(f'第 {n} 页\\n{text}')
    Path('out/text.txt').write_text('\\n'.join(lines),encoding='utf8')
    print(*lines,sep='\\n')""",('enumerate(pages(),1)','enumerate(pages(),0)'),[T('页号及顺序','lines[::2]',['第 1 页','第 2 页','第 3 页'],'页号从 1 开始。'),T('无文字页','lines[1::2]',['Chapter 1','无可提取文本','Chapter 3'],'先去除空白字符再判断。')],pdfdata,sample,pdfdeps,"lines=Path('out/text.txt').read_text(encoding='utf8').splitlines()")
task(15,reader+"""def run():
    doc=PdfWriter()
    for n,p in enumerate(pages(),1):
        doc.add_page(p.rotate(-90 if n%2 else 90))
    doc.write('out/turned.pdf')""",('-90 if','90 if'),[T('奇偶旋转',"[p.rotation%360 for p in pages('out/turned.pdf')]",[270,90,270],'逆时针 90 度即 -90 度。'),T('保留源文件',"[p.rotation for p in pages()]",[0,0,0],'不要覆盖输入。')],pdfdata,sample,pdfdeps)
task(16,reader+"""def protect(names,password):
    for name in names:
        doc=PdfWriter(clone_from=name)
        doc.encrypt(password,algorithm='AES-256')
        doc.write('out/'+name)
def run(): protect(['book.pdf','A.pdf'],data['password'])""",("['book.pdf','A.pdf']","['book.pdf']"),[T('两份加密副本',"[PdfReader('out/'+n).is_encrypted for n in ('book.pdf','A.pdf')]",[True,True],'遍历全部文件。'),T('口令验证',"""[bool(PdfReader('out/book.pdf').decrypt(p)) for p in ['wrong',__fixture__['password']]]""",[False,True],'向 encrypt 传入调用者提供的测试口令。'),T('原件未改',"""PdfReader('book.pdf').is_encrypted""",False,'另存到 out。')],pdfdata,sample,pdfdeps+' pdfbin')
for i in (17,18):
    cond="'A.pdf'" if i==17 else "'A.pdf' if n%2 else 'B.pdf'"
    task(i,reader+"""def run():
    doc=PdfWriter()
    for n,p in enumerate(pages(),1):
        mark=pages("""+cond+""")[0]
        page=doc.add_page(p)
        page.merge_page(mark)
    doc.write('out/stamped.pdf')""",("'A.pdf'","'B.pdf'"),[T('水印顺序',"""[p.extract_text().strip()[-1] for p in pages('out/stamped.pdf')]""",list('AAA' if i==17 else 'ABA'),'从第一页开始选择水印。'),T('正文保留',"""pages('out/stamped.pdf')[2].extract_text().startswith('Chapter 3')""",True,'将水印合并到正文页。')],pdfdata,sample,pdfdeps)
task(19,common+"""from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
def run():
    pdfmetrics.registerFont(TTFont('CN','/tmp/zhiyu-sc.ttf'))
    doc=Canvas('out/design.pdf',pagesize=A4)
    doc.drawImage('cover.png',50,400,440,220)
    doc.showPage()
    doc.setFont('CN',24)
    doc.drawString(50,730,data['title'])
    doc.saveState()
    doc.translate(50,630)
    doc.rotate(15)
    doc.setFont('Helvetica',18)
    doc.drawString(0,0,'Hello Python')
    doc.restoreState()
    doc.showPage()
    doc.save()""",('rotate(15)','rotate(0)'),[T('两页且首张有图','[len(p),len(p[0].images)]',[2,1],'绘制后调用 showPage。'),T('倾斜英文',"""any(abs(float(args[1]))>0.01 for args,op in p[1].get_contents().operations if op==b'cm')""",True,'在保存状态后旋转画布。'),T('中英文字',"""all(t in p[1].extract_text() for t in ('学习计划','Hello Python'))""",True,'先注册本地字体。')],"""from PIL import Image, ImageDraw
im=Image.new('RGB',(440,220),'#2556b5')
ImageDraw.Draw(im).ellipse((40,20,220,200),fill='#badfff')
im.save('cover.png')""",{'title':'学习计划'},pdfdeps+' chinese',"from pypdf import PdfReader\np=PdfReader('out/design.pdf').pages")
task(20,reader+"""def run():
    pdf=PdfWriter()
    for name in data['order']:pdf.append(name)
    pdf.write('out/distinct.pdf')""",("data['order']","dict.fromkeys(data['order'])"),[T('保留重复输入',"len(pages('out/distinct.pdf'))",3,'按原列表遍历。'),T('拼接顺序',"[p.extract_text().strip() for p in pages('out/distinct.pdf')]",['B','A','B'],'不要排序或去重。')],pdfdata,{**sample,'order':['B.pdf','A.pdf','B.pdf']},pdfdeps)
task(21,common+"""from PIL import Image
def run():
    piece=Image.open('A.png').crop(tuple(data['box']))
    canvas=Image.open('B.png')
    piece=piece.resize((piece.width*2//3,piece.height*2//3))
    canvas.paste(piece,tuple(data['at']))
    canvas.save('out/result.png')""",('height*2//3','height//3'),[T('粘贴边界','[im.getpixel(p) for p in [(172,40),(324,265),(325,266)]]',[[255,0,0],[255,0,0],[255,255,255]],'检查裁剪宽高、向下取整和坐标。'),T('底图大小','im.size',[640,400],'输出完整底图。')],"""from PIL import Image
a=Image.new('RGB',(400,400),'navy')
a.paste('red',(80,20,310,360))
a.save('A.png')
Image.new('RGB',(640,400),'white').save('B.png')""",{'box':[80,20,310,360],'at':[172,40]},'graphics',"im=Image.open('out/result.png')")
task(22,common+"""from PIL import Image,ImageDraw,ImageFont
def run():
    im=Image.new('RGB',(800,600),'white')
    d=ImageDraw.Draw(im)
    d.text((300,20),data['greeting'],fill='red',font=ImageFont.truetype('/tmp/zhiyu-sc.ttf',30))
    d.line((0,0,799,599),'blue',4)
    d.line((799,0,0,599),'blue',4)
    d.rectangle((340,240,460,360),outline='red',width=4)
    for i,color in enumerate(data['colors']):
        x=220+i*120
        d.ellipse((x-80,390,x+80,550),outline=color,width=5)
    im.save('out/rings.png')""",('i*120','i*90'),[T('画布与中心红框',"[im.size,im.getpixel((340,300)),im.getpixel((400,300))]",[[800,600],[255,0,0],[0,0,255]],'检查中心和对角线。'),T('四个圆环上缘',"[im.getpixel((x,390)) for x in (220,340,460,580)]",[[255,0,0],[0,128,0],[0,0,255],[255,165,0]],'圆心间距为 120。')],rows={'greeting':'你好，世界','colors':['red','green','blue','orange']},deps='graphics chinese',prep="im=Image.open('out/rings.png')")

