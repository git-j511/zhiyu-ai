"""Checks for the 30 file-based programming tasks. Executed in the same
disposable Pyodide interpreter as the learner's code, never on the server."""
import ast
import csv
import io
import json
import math
import os
import re
import sys
import timeit
from collections import Counter, defaultdict

_exercise_dir=os.getcwd()

def values_of(line):
    return [float(x) for x in re.findall(r'(?<![a-zA-Z0-9.])[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?', line)]

def near(a,b,tol=1e-6):
    try:return math.isclose(float(a),float(b),abs_tol=tol,rel_tol=1e-6)
    except (ValueError,TypeError,OverflowError):return False

def equal_points(a,b):
    try:
        return _np.shape(a)==_np.shape(b) and bool(_np.allclose(a,b,atol=0.00001,rtol=0.00001))
    except (ValueError,TypeError,AttributeError):return False

def same_tuples(a,b):
    return Counter(tuple(x) for x in a)==Counter(tuple(x) for x in b)

def percentages(text):
    return [float(x) for x in re.findall(r'(\d+(?:\.\d+)?)\s*[%％]',text)]

def lines_of(ax):
    return [line for line in ax.lines if line.get_visible()]

def tick_labels(ax):
    return [t.get_text() for t in ax.get_xticklabels()]

def legend_labels(ax):
    return [t.get_text() for t in ax.get_legend().get_texts()] if ax.get_legend() else []

def line_matches(ax,x,y):
    return any(equal_points(line.get_xdata(),x) and equal_points(line.get_ydata(),y) for line in lines_of(ax))

def counts_table(frame):
    if isinstance(frame,_pd.Series):
        return list(frame.items())
    if isinstance(frame,_pd.DataFrame):
        if frame.shape[1]==1:return list(frame.iloc[:,0].items())
        if frame.shape[1]==2:return list(frame.itertuples(index=False,name=None))
    return []

def chart_axes(fig):
    # Both fig.add_axes and ax.inset_axes are valid ways to build insets.
    result=list(fig.axes)
    for ax in fig.axes:
        result.extend(child for child in ax.child_axes if child not in result)
    return [ax for ax in result if ax.get_visible()]

class PracticalReview:
    def __init__(self, options, source):
        self.key=options['id']
        self.files=options['files']
        self.judge=options['judge']
        self.source=source
        self.figures=[]
        self.tables=[]
        self.checks=[]
        self.timers=[]
        self.readbacks=[]
        self.baseline={}
        self.layers=Counter()
        self.active_shape=None
        self.weight_samples=defaultdict(set)
        self.seed_values=[]
        self.accuracies=[]
        self.csv_path=os.path.abspath('counts.csv')

    def data(self,filename=None):
        text=self.files[filename] if filename else next(iter(self.files.values()))
        return list(csv.reader(io.StringIO(text)))[1:]

    def check(self,label,ok,tip):
        self.checks.append(dict(title=label,ok=bool(ok),tip='' if ok else tip))

    def observe(self):
        if not self.judge:return
        if self.key=='timing':
            original=timeit.timeit
            self.baseline['timeit']=original
            def timed(stmt='pass',setup='pass',timer=timeit.default_timer,number=timeit.default_number,globals=None):
                value=original(stmt,setup,timer,number,globals)
                self.timers.append((str(stmt),number,value))
                return value
            timeit.timeit=timed
        if self.key=='export' and 'pandas' in _libraries:
            old=_pd.read_csv
            self.baseline['read_csv']=old
            def read_csv(*args,**kwargs):
                df=old(*args,**kwargs)
                name=args[0] if args else kwargs.get('filepath_or_buffer')
                if hasattr(name,'name'):name=name.name
                if isinstance(name,(str,os.PathLike)) and os.path.abspath(name)==self.csv_path:
                    self.readbacks.append(df.copy())
                return df
            _pd.read_csv=read_csv
        if self.key=='network' and 'numpy' in _libraries:
            seed=_np.random.default_rng
            self.baseline['rng']=seed
            def init(*args,**kwargs):
                self.seed_values.append(args[0] if args else kwargs.get('seed'))
                return seed(*args,**kwargs)
            _np.random.default_rng=init
            # Observe shapes of the weights and actual predicted labels on
            # function returns, independent of the learner's variable names.
            def trace(frame,event,arg):
                if event!='return' or frame.f_code.co_filename!=_name:return
                arrays=[]
                for v in frame.f_locals.values():
                    if isinstance(v,(list,tuple)) and 2<=len(v)<=12 and all(
                            isinstance(m,_np.ndarray) and m.ndim==2 for m in v):
                        dims=[m.shape for m in v]
                        if dims[0][0]==2 and dims[-1][1]==3 and all(a[1]==b[0] for a,b in zip(dims,dims[1:])):
                            self.active_shape=tuple(d[1] for d in dims[:-1])
                            self.layers[self.active_shape]+=1
                            samples=self.weight_samples[self.active_shape]
                            if len(samples)<2:samples.add(v[-1].ravel()[:9].tobytes())
                    if isinstance(v,_np.ndarray) and v.ndim==1 and len(v) in (9,3):
                        arrays.append(v)
                for pred in arrays:
                    if pred.dtype.kind in 'iu' and (pred>=0).all() and (pred<=2).all():
                        truth=[int(r[2]) for r in self.data('petals_train.csv' if len(pred)==9 else 'petals_valid.csv')]
                        self.accuracies.append((self.active_shape,len(pred),float(_np.mean(pred==truth))*100))
            sys.setprofile(trace)

    def stop(self):
        if self.key=='network' and self.judge:sys.setprofile(None)
        if 'timeit' in self.baseline:timeit.timeit=self.baseline['timeit']
        if 'read_csv' in self.baseline:_pd.read_csv=self.baseline['read_csv']
        if 'rng' in self.baseline:_np.random.default_rng=self.baseline['rng']

    def finish(self,result,scope,stream):
        self.text=stream.getvalue()
        self.lines=[s.strip() for s in self.text.splitlines() if s.strip()]
        self.scope=scope
        if self.key=='export' and os.path.isfile(self.csv_path) and os.path.getsize(self.csv_path)<=65536:
            with open(self.csv_path,'rb') as f:
                result['artifact']=f.read(65536).decode('utf-8-sig',errors='replace')
        if not self.judge:return
        try:
            if self.key in ('branch','timing','fib','cache'): self.basics()
            elif self.key in ('network','folds','features'): self.models()
            elif self.key in ('filter','sum','top','groups','rank','frame','export'): self.frames(result)
            else:
                self.check('生成图表',bool(self.figures),'请绘制图表，并在关闭画布前调用 plt.show()。')
                if self.figures:
                    self.figure=self.figures[-1]
                    self.axes=chart_axes(self.figure)
                    self.plots()
        except Exception:
            self.check('检查输出格式',False,'请对照判题要求核对数据、输出类型或坐标轴设置。')
        result['checks']=self.checks or [dict(title='检查结果',ok=False,tip='请按题目要求展示结果。')]

    def basics(self):
        check=self.check
        tree=ast.parse(self.source)
        nodes=list(ast.walk(tree))
        if self.key=='branch':
            xs=[int(x[0]) for x in self.data()]
            expected=[5*x+3 if x < -1 else 3*x-5 if x>1 else x+2 for x in xs]
            rows=[values_of(line) for line in self.lines]
            check('两种结果一致',rows==[[x,y,y] for x,y in zip(xs,expected)],'每行打印 x 和两个分支的结果，注意两个端点都属于中间段。')
            branches=[v for v in nodes if isinstance(v,ast.If)]
            check('并列判断',any(isinstance(b,ast.If) and b.col_offset==a.col_offset for a in branches for b in a.orelse),'把第一种判断写成 if、elif、else。')
            check('嵌套判断',any(isinstance(b,ast.If) and b.col_offset>a.col_offset for a in branches for b in a.body+a.orelse),'在外层分支内再使用一层 if。')
            return
        if self.key=='timing':
            kinds=set()
            for stmt,n,seconds in self.timers:
                root=ast.parse(stmt.strip(),mode='eval').body
                if isinstance(root,(ast.List,ast.Tuple)) and list(ast.literal_eval(root))==list(range(1,10)):
                    kinds.add(type(root).__name__)
                if isinstance(root,ast.Call) and getattr(root.func,'id',None) in ('list','tuple') and root.args:
                    sub=root.args[0]
                    if isinstance(sub,ast.Call) and getattr(sub.func,'id',None)=='range' and [ast.literal_eval(a) for a in sub.args] in ([1,10],[1,10,1]):
                        kinds.add(root.func.id)
            check('四种表达式',len(kinds)==4,'使用 timeit 的字符串参数分别测试 1 到 9 的列表、元组字面量和两种 range 构造式。')
            check('相同的计时次数',len(self.timers)>=4 and all(n==10000 for _,n,_ in self.timers),'每次都设置 number=10000。')
            nums=[values_of(line) for line in self.lines]
            check('记录四次耗时',len(nums)>=4 and len(self.timers)>=4 and all(any(v and near(t[-1],v[-1],0.00051) for v in nums) for t in self.timers),'每行最后一个数字应为本次实际用时（秒），允许计时精度差异。')
            return
        fib=[1,1]
        while len(fib)<50:fib.append(fib[-1]+fib[-2])
        all_values=values_of(self.text)
        seq=any(all_values[i:i+50]==fib for i in range(len(all_values)-49))
        check('完整数列',seq,'请按顺序打印从 1、1 开始的前 50 项。')
        timed=[n for n in nodes if isinstance(n,ast.Call) and getattr(n.func,'attr',getattr(n.func,'id','')) in ('perf_counter','time','perf_counter_ns','monotonic','process_time','timeit')]
        if self.key=='fib':
            recursive=any(sum(isinstance(n,ast.Call) and getattr(n.func,'id','')==f.name for n in ast.walk(f))>=2 for f in nodes if isinstance(f,ast.FunctionDef))
            arrays=[list(x) for x in self.scope.values() if isinstance(x,(list,tuple)) and len(x)==20 and all(isinstance(i,int) for i in x)]
            check('递归与递推',recursive and (arrays.count(fib[:20])>=2 or 'True' in self.text) and len(timed)>=2,'用两种算法计算前 20 项并分别计时，输出比较结果。')
            check('总调用次数',65902560146 in all_values,'求每一项的调用次数后累加，别只统计第 50 项。')
        else:
            counts=re.findall(r'hits\s*=\s*(\d+),\s*misses\s*=\s*(\d+)',self.text)
            real=[f.cache_info() for f in self.scope.values() if callable(f) and hasattr(f,'cache_info') and not isinstance(f,type)]
            check('缓存运行两轮',len(counts)>=2 and bool(real) and len(timed)>=2,'用 lru_cache 保留缓存，打印每轮的 cache_info() 和用时。')
            check('第二轮全部命中',len(counts)>=2 and int(counts[-1][0])-int(counts[-2][0])==50 and counts[-1][1]==counts[-2][1] and any(s.hits==int(counts[-1][0]) and s.misses==int(counts[-1][1]) for s in real),'第二轮应增加 50 次命中，未命中次数不变。')

    def frames(self,result):
        check=self.check
        rows=[(r[0],int(r[1])) for r in self.data()]
        counts=Counter(r[0] for r in rows)
        if self.key=='sum':
            total=sum(n for _,n in rows if n>50000)
            check('点赞总和',bool(self.lines) and values_of(self.lines[-1])==[total],'用 print 输出点赞严格大于 50000 的记录之和。')
            return
        check('展示表格',bool(self.tables),'用 display(结果)，或将 DataFrame / Series 作为最后一个表达式。')
        if not self.tables:return
        table=self.tables[-1]
        if self.key in ('filter','top'):
            def pairs(t):
                if not isinstance(t,_pd.DataFrame) or list(t.columns)!=['频道','点赞']:return []
                return list(t.itertuples(index=False,name=None))
            if self.key=='filter':
                check('筛选条件与两列内容',same_tuples(pairs(table),[(s,n) for s,n in rows if n>50000]),'保留频道、点赞两列；点赞恰为 50000 的记录不入选。')
            else:
                expected=sorted(rows,key=lambda r:-r[1])[:10]
                check('降序前十名',pairs(table)==expected,'应按点赞量降序，最多保留十条记录。')
                check('两种取法结果相同',len(self.tables)>=2 and pairs(self.tables[-2])==expected,'请展示两个一致的结果，分别用 nlargest 和排序截取等方法。')
            return
        got=counts_table(table)
        check('各频道数量',same_tuples(got,counts.most_common(10 if self.key=='rank' else None)),'按频道统计条数，不是点赞总和。')
        if self.key=='rank':
            check('降序排列',all(x[1]>=y[1] for x,y in zip(got,got[1:])),'按数量从高到低排序，保留最多十个频道。')
        if self.key=='frame':
            check('列名与索引',isinstance(table,_pd.DataFrame) and list(table.columns)==['频道','数量'] and list(table.index)==list(range(len(counts))),'列名按顺序为频道、数量，索引从 0 开始。')
        if self.key=='export':
            content=list(csv.reader(io.StringIO(result.get('artifact',''))))
            valid=content and len(content[0])==2 and content[0][0]=='频道' and content[0][1] and same_tuples(content[1:],[(k,str(v)) for k,v in counts.items()])
            check('写入 counts.csv',valid,'文件需要两列、列标题以及每个频道一行，写出时设置 index=False。')
            check('读回并展示',bool(self.readbacks) and isinstance(table,_pd.DataFrame) and table.equals(self.readbacks[-1]),'在同一脚本内用 pd.read_csv("counts.csv") 读取并展示该表。')


    def plots(self):
        from matplotlib.patches import Wedge, Shadow, Rectangle
        from matplotlib.collections import PolyCollection, PathCollection
        from matplotlib.colors import to_rgba
        np=_np
        axes=self.axes
        ax=axes[0]
        check=self.check
        key=self.key
        rows=self.data()
        if key=='box':
            values=np.asarray(rows,float)
            lines=lines_of(ax)
            def mark(i,y):
                return any(near(np.mean(line.get_xdata()),i) and len(line.get_ydata()) and
                    np.allclose(line.get_ydata(),y) for line in lines if len(line.get_xdata()))
            check('两组箱体',tick_labels(ax)==['甲组','乙组'] and (len(lines)>=10 or len(ax.patches)>=2),
                  '将两列分别绘成箱线图，按顺序标注甲组、乙组。')
            check('中位数和均值',all(mark(i,np.median(group)) and mark(i,group.mean()) for i,group in enumerate(values.T,1)),
                  '使用原始分数绘制，设置 showmeans=True。')
            check('异常低分',mark(2,20),'使用 1.5 倍四分位距，显示乙组的异常点。')
        elif key=='sales':
            totals=Counter()
            for name,v in rows:totals[name]+=int(v)
            bars=sorted((p for p in ax.patches if isinstance(p,Rectangle)),key=lambda p:p.get_x())
            labels=tick_labels(ax)
            check('地区合计',len(bars)==len(labels)==len(totals) and set(labels)==set(totals) and
                  all(near(p.get_height(),totals[k]) for k,p in zip(labels,bars)),'先把重复地区的销售额相加，再标注地区名称。')
            check('横轴与单位',all(t.get_rotation()%180==0 for t in ax.get_xticklabels()) and '万元' in ax.get_ylabel(),
                  '横轴文字保持水平，纵轴标出「万元」。')
        elif key in ('shares','pie','fruit'):
            totals=Counter()
            for name,v in rows:totals[name]+=1 if key=='pie' else int(v)
            slices=[p for p in ax.patches if isinstance(p,Wedge)]
            texts=[t.get_text() for t in ax.texts]
            names=[t for t in texts if t in totals] or legend_labels(ax)
            check('扇区名称',Counter(names)==Counter(list(totals)),'每个类别仅标注一次，重复记录需要先汇总。')
            parts=[totals[n]*100/sum(totals.values()) for n in names]
            check('各扇区比例',len(slices)==len(parts)==len(totals) and all(near((p.theta2-p.theta1)/3.6,v,0.002) for p,v in zip(slices,parts)),
                  '核对每个类别和对应的圆心角，投稿量按记录数计算，销售额按金额求和。')
            pct=[s for s in texts if re.search(r'[%％]',s)]
            check('百分比',len(pct)==len(totals)==len(parts) and all(
                percentages(t) and near(percentages(t)[0],v,0.51 if key=='pie' else 0.051) and
                (key=='pie' or re.search(r'\.\d\s*[%％]',t)) for t,v in zip(pct,parts)),
                '使用 autopct="%.1f%%" 标注各项占比。')
            if key=='fruit':
                check('环形与阴影',all(p.width and 0<p.width<p.r for p in slices) and any(isinstance(p,Shadow) for p in ax.patches),
                      '设置 wedgeprops 中的 width，并开启 shadow。')
                shifts=[math.dist(p.center,(0,0)) for p in slices]
                check('分离第 1、3 区',len(shifts)==4 and shifts[2]>shifts[0]>0 and near(shifts[1]+shifts[3],0),
                      '仅让第一、第三个扇区偏移，第三个偏移更大。')
        elif key in ('waves','insets'):
            x=np.array([float(r[0]) for r in rows])
            if key=='waves':
                pair=sorted(axes,key=lambda a:a.get_position().x0)
                check('一行两列',len(pair)==2 and pair[0].get_position().x1<=pair[1].get_position().x0+0.01 and
                      near(pair[0].get_position().y0,pair[1].get_position().y0,0.04),'将两幅图左右并排放置。')
                check('两条函数曲线',len(pair)==2 and line_matches(pair[0],x,np.sin(x)) and line_matches(pair[1],x,np.cos(x)),
                      '使用文件中的 x，左图计算 sin(x)，右图计算 cos(x)。')
                labels=[' '.join([a.get_title(),a.get_xlabel(),a.get_ylabel(),*legend_labels(a)]).lower() for a in pair]
                check('标注及量程',len(pair)==2 and equal_points(pair[0].get_ylim(),pair[1].get_ylim()) and
                      ('sin' in labels[0] or '正弦' in labels[0]) and ('cos' in labels[1] or '余弦' in labels[1]),
                      '分别标注函数名，统一纵轴范围。')
            else:
                main,*small=sorted(axes,key=lambda a:-np.prod(a.get_position().size))
                rect=main.get_position()
                def corner(a):
                    box=a.get_position()
                    if not (rect.contains(*box.min) and rect.contains(*box.max)):return 0
                    pos=box.min+box.size/2-rect.min-rect.size/2
                    return 1 if min(pos)>0 else -1 if max(pos)<0 else 0
                check('两处内嵌位置',sorted(map(corner,small))==[-1,1],'在主图的左下方和右上方各放一个小坐标系。')
                check('正弦主图与余弦小图',line_matches(main,x,np.sin(x)) and len(small)==2 and all(line_matches(a,x,np.cos(x)) for a in small),
                      '主图画 sin(x)，两个小图都画 cos(x)。')
                check('插图颜色',len({to_rgba(lines_of(a)[0].get_color()) for a in small if lines_of(a)})==2,'两幅插图的曲线应使用不同颜色。')
        elif key=='bubble':
            pts=[p for p in ax.collections if isinstance(p,PathCollection)]
            data=np.array(rows,float)
            ok=len(pts)==1 and same_tuples(pts[0].get_offsets(),data[:,:2])
            check('收入和支出',ok,'横轴为月收入，纵轴为网购支出，使用 scatter 画出全部记录。')
            if ok:
                scatter=pts[0]
                lookup={tuple(r[:2]):r[2] for r in data}
                counts=np.array([lookup[tuple(r)] for r in scatter.get_offsets()])
                sizes=scatter.get_sizes()
                check('面积编码',len(sizes)==len(counts) and min(sizes)>0 and np.allclose(sizes/counts,sizes[0]/counts[0]),
                      '把次数乘一个正常数传给 s，面积与次数成正比。')
                colorbar=scatter.colorbar
                check('颜色条',equal_points(scatter.get_array(),counts) and colorbar is not None and
                      any((colorbar.ax.get_title(),colorbar.ax.get_xlabel(),colorbar.ax.get_ylabel())),
                      '将购物次数传给 c，并为这组气泡加上带标签的颜色条。')
        elif key=='week':
            layers=[c for c in ax.collections if isinstance(c,PolyCollection)]
            data=np.array(rows,float)
            heights=np.column_stack([data,24-data.sum(axis=1)]).T
            names=['睡眠','用餐','工作','休闲']
            check('四类时长与单位',len(layers)==4 and set(names).issubset(legend_labels(ax)) and ('小时' in ax.get_ylabel() or 'h' in ax.get_ylabel().lower()),
                  '堆叠睡眠、用餐、工作、休闲四类区域，显示图例及小时单位。')
            base=np.zeros(7)
            ok=len(layers)==4
            for i,layer in enumerate(layers[:4]):
                label=layer.get_label()
                top=base+heights[names.index(label) if label in names else i]
                v=layer.get_paths()[0].vertices
                ok=ok and len(np.unique(v[:,0]))==7 and all(
                    equal_points([ys.min(),ys.max()],[low,high]) for low,high,ys in
                    zip(base,top,[v[v[:,0]==x,1] for x in np.unique(v[:,0])]))
                base=top
            check('逐日堆叠',ok and np.allclose(base,24),'每天按 24 小时计算剩余休闲时间，保留七天原始顺序。')
        elif key=='radar':
            names=[r[0] for r in rows]
            lines=lines_of(ax)
            check('极坐标与六个指标',ax.name=='polar' and tick_labels(ax)==names and equal_points(ax.get_ylim(),[0,100]),
                  '用极坐标显示六个指标，把半径范围设为 0 至 100。')
            def outline(line,i):
                angles,radii=line.get_data()
                return len(angles)==7 and equal_points(np.exp(1j*np.asarray(angles)),np.exp(1j*np.r_[ax.get_xticks(),ax.get_xticks()[0]])) and equal_points(radii,[int(r[i]) for r in rows+[rows[0]]])
            check('两条闭合轮廓',len(lines)==2 and all(any(outline(line,i) for line in lines) for i in (1,2)),
                  '每条线末尾都要回到起点，分数应与指标逐项对应。')
            check('颜色和图例',len({to_rgba(line.get_color()) for line in lines})==2 and len(legend_labels(ax))==2,'两名选手分别使用一种颜色并标注图例。')
        elif key=='pairs':
            self.pairs()
        elif key=='regression':
            sample=[(int(a),int(b)) for a,b in rows]
            xs=sorted(a for a,b in sample)
            predicted=[sum(b for a,b in sorted(sample,key=lambda r:abs(x-r[0]))[:3])/3 for x in xs]
            check('训练散点',any(same_tuples(c.get_offsets(),sample) for c in ax.collections),'为每一对收入、支出绘制散点。')
            check('三近邻预测',line_matches(ax,xs,predicted),'取最近三条支出的平均值，按收入递增连接。')
        elif key=='cabin':
            pair=sorted(axes,key=lambda a:(-round(a.get_position().y1,1),a.get_position().x0))
            check('两个年龄段共用量程',len(pair)==2 and equal_points(pair[0].get_ylim(),pair[1].get_ylim()),
                  '按未满 18 岁和成年人分别画图，两个纵轴范围相同。')
            for child,a in zip([True,False],pair):
                rates=defaultdict(list)
                for c,s,age,v in rows:
                    if (int(age)<18)==child:rates[c,s].append(int(v))
                labels=legend_labels(a)
                ticks=tick_labels(a)
                check('未成年存活率' if child else '成人存活率',set(ticks)=={'1','3'} and set(labels)=={'F','M'} and len(a.containers)==2 and all(
                      equal_points([bar.get_height() for bar in bars],[np.mean(rates[t,s]) for t in ticks]) for bars,s in zip(a.containers,labels)),
                      '横轴为舱位 1、3，按 F 和 M 分别取存活标签的平均值并标明图例。')
        elif key=='learning':
            def sample(file):return [(int(a),s,int(v)) for a,s,v in self.data(file)]
            train,valid=sample('train.csv'),sample('valid.csv')
            def error(n,group):
                return sum(min(train[:n],key=lambda r:abs(r[0]-a)+10*(s!=r[1]))[2]!=v for a,s,v in group)/len(group)
            xs=[2,4,6,8]
            check('训练错误率',line_matches(ax,xs,[error(n,train[:n]) for n in xs]),'以样本数为横轴，在参与训练的前 n 项上计算错误率。')
            check('验证错误率',line_matches(ax,xs,[error(n,valid) for n in xs]),'验证集保持不变，注意性别不同的距离惩罚与并列顺序。')
        elif key=='rose':
            bars=[p for p in ax.patches if isinstance(p,Rectangle)]
            check('正北与顺时针',ax.name=='polar' and near(ax.get_theta_offset(),math.pi/2) and ax.get_theta_direction()==-1,
                  '使用极坐标，零点设为 N，方向设为 -1。')
            check('六根柱子',len(bars)==6 and all(any(near(p.get_height(),n) and near(math.cos(p.get_x()+p.get_width()/2-math.radians(float(d))),1) for p in bars) for d,n in rows),
                  '将角度转换成弧度，每隔 60° 画一根柱子。')
        elif key=='helix':
            t=np.array([float(r[0]) for r in rows])
            check('三维轨迹',ax.name=='3d' and any(equal_points(line.get_data_3d(),[np.cos(t),np.sin(t),t]) for line in lines_of(ax)),
                  '在 3D 坐标轴上绘制 200 个采样点，检查 x、y、z 顺序。')
            check('三轴标签',ax.name=='3d' and all(s.strip() for s in (ax.get_xlabel(),ax.get_ylabel(),ax.get_zlabel())),
                  '请为 x、y、z 三个坐标轴分别设置标签。')
        else:raise ValueError('Unknown exercise')

    def pairs(self):
        axes=sorted(self.axes,key=lambda a:(-round(a.get_position().y1,1),a.get_position().x0))
        if len(axes)!=4:
            self.check('2 × 2 布局',False,'创建一张包含四个子图的画布。')
            return
        boxes=[a.get_position() for a in axes]
        self.check('2 × 2 布局',boxes[0].x1<=boxes[1].x0+0.01 and boxes[0].y0>=boxes[2].y1-0.01 and
                   near(boxes[0].x0,boxes[2].x0,0.03),'创建上下各两张子图。')
        groups={g:[(float(x),float(y)) for x,y,s in self.data() if s==g] for g in ('A','B')}
        colors=defaultdict(set)
        for ax,j in [(axes[1],1),(axes[2],0)]:
            seen=set()
            for c in ax.collections:
                for g,rows in groups.items():
                    if same_tuples(c.get_offsets(),[(r[j],r[1-j]) for r in rows]):
                        seen.add(g)
                        colors[g].add(tuple(c.get_facecolor()[0][:3]))
            self.check('小费与账单' if j else '账单与小费',seen=={'A','B'},'A、B 两组分别绘制散点，左下横轴是账单，右上横轴是小费。')
        for j,ax in enumerate([axes[0],axes[3]]):
            matched=set()
            for bars in ax.containers:
                if len(bars)<2:continue
                bins=[b.get_x() for b in bars]+[bars[-1].get_x()+bars[-1].get_width()]
                for g,rows in groups.items():
                    if tuple(bars[0].get_facecolor()[:3]) not in colors[g]:continue
                    counts=_np.histogram([r[j] for r in rows],bins=_np.round(bins,9))[0]
                    if sum(counts)==len(rows) and equal_points([b.get_height() for b in bars],counts):matched.add(g)
            self.check('小费直方图' if j else '账单直方图',matched=={'A','B'},'按组绘制频数直方图，每组使用与散点相同的颜色。')
        self.check('分组颜色与图例',all(len(colors[g])==1 for g in groups) and colors['A']!=colors['B'] and
                   any(set(legend_labels(a))=={'A','B'} for a in axes),'A、B 各用一种固定颜色，至少一处图例中标注 A 和 B。')

    def models(self):
        check=self.check
        if self.key=='network':
            required={(1,),(32,32,32)}
            check('三组网络结构',required<=self.layers.keys() and len(self.layers)>=3,
                  '用二维权重矩阵列表表示各层，输入为 2 维，输出 3 类，并包含两种规定结构和一种自选结构。')
            nodes=list(ast.walk(ast.parse(self.source)))
            methods={v.attr for v in nodes if isinstance(v,ast.Attribute)}
            check('随机种子与训练',bool(self.seed_values) and all(isinstance(s,int) for s in self.seed_values)
                  and len(set(self.seed_values))==1 and 'exp' in methods and bool(methods.intersection({'maximum','clip','fmax'}))
                  and any(isinstance(n,(ast.For,ast.While)) for n in nodes) and any(len(x)>1 for x in self.weight_samples.values()),
                  '用 np.random.default_rng(固定整数) 初始化，循环训练 ReLU 和 softmax 网络，确认后续前向计算使用更新后的权重。')
            actual=Counter()
            for line in self.lines:
                rates=percentages(line)
                match=re.search(r'\(([\d ,]+)\)',line)
                if match and len(rates)==2:
                    shape=tuple(int(v) for v in re.findall(r'\d+',match[1]))
                    if shape in self.layers and all(any(trained==shape and n==size and near(observed,rate,0.051) for trained,n,observed in self.accuracies)
                         for size,rate in zip((9,3),rates)):actual[shape]+=1
            check('训练与验证准确率',required<=actual.keys() and len(actual)>=3,'评分函数中保留一维整数预测标签数组，按结构打印训练、验证百分比。')
            return
        rows=[(int(c),s,int(a),int(v)) for c,s,a,v in self.data()]
        if self.key=='folds':
            scores={}
            for k in (1,3):
                for weight in (0,0.1):
                    correct=0
                    for i,(c,s,a,y) in enumerate(rows):
                        train=[r for j,r in enumerate(rows) if j%3!=i%3]
                        neighbors=sorted(train,key=lambda r:abs(c-r[0])+(s!=r[1])+weight*abs(a-r[2]))[:k]
                        correct+=int(sum(r[-1] for r in neighbors)*2>k)==y
                    scores[k,weight]=correct*100/len(rows)
            results=[values_of(line) for line in self.lines if percentages(line)]
            check('三折的四组分数',len(results)==4 and all(any(len(r)==3 and r[:2]==list(p) and near(r[2],v,0.0051)
                  for r in results) for p,v in scores.items()),'按索引余数分折，验证样本排除在训练集之外。分别输出四组 k、权重、百分比。')
            check('最佳参数',bool(self.lines) and values_of(self.lines[-1])==list(max(scores,key=scores.get)),
                  '末行输出最佳参数，平分时优先选择较小的 k，再取较小的年龄权重。')
        else:
            rates=percentages(self.text)
            for size,title in enumerate(('性别','加入舱位','加入儿童标记'),1):
                def group(r):return (r[1],r[0],r[2]<12)[:size]
                hits=0
                for test in rows[8:]:
                    sample=[r for r in rows[:8] if group(r)==group(test)] or rows[:8]
                    hits+=int(sum(r[3] for r in sample)*2>len(sample))==test[3]
                check(title,len(rates)==3 and near(rates[size-1],hits*100/len(rows[8:]),0.051),
                      '用前 8 条训练、后 4 条验证。平票取 0，未见分组退回整体多数。按次序输出三个百分比。')

