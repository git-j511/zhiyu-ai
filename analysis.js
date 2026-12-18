'use strict';

// Wheels are read from local assets, never from Python code or an external package index.
window.zhiyuModules=Object.create(null);
const pendingBundles=new Map();
const scientificLibraries={
  numpy:      {label:'NumPy',      version:'2.4.6', groups:['numpy']},
  pandas:     {label:'pandas',     version:'3.0.2', groups:['numpy','common','pandas']},
  matplotlib: {label:'Matplotlib', version:'3.10.8',groups:['numpy','common','graphics','matplotlib','chinese']}
};
function loadDataGroup(group){
  if(!pendingBundles.has(group)){
    const promise=new Promise((resolve,reject)=>{
      const tag=document.createElement('script');
      tag.src='vendor/analysis/'+group+'.js?v=5';
      tag.onload=()=>{
        if(!window.zhiyuModules[group]){tag.onerror();return}
        resolve(window.zhiyuModules[group]);
        tag.remove();
      };
      tag.onerror=()=>{
        pendingBundles.delete(group);tag.remove();
        reject(Error('数据分析组件未能加载，请检查网络或离线文件后重试。'));
      };
      document.head.append(tag);
    });
    pendingBundles.set(group,promise);
  }
  return pendingBundles.get(group);
}
async function localWheels(names){
  const groups=new Set(names.flatMap(name=>scientificLibraries[name].groups));
  return Object.assign({},...await Promise.all([...groups].map(loadDataGroup)));
}

// Inspect actual imports, including nested imports. pandas plotting methods use
// Matplotlib implicitly, so prepare the plotting backend for those calls too.
const sciencePython={
detect:String.raw`
import ast, json
def required_libraries(source):
    try:
        tree = ast.parse(source)
    except (ValueError, SyntaxError, RecursionError):
        return []
    modules = set()
    uses_plot = False
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            modules.update(n.name.split(".")[0] for n in node.names)
        elif isinstance(node, ast.ImportFrom) and node.module:
            modules.add(node.module.split(".")[0])
            if node.module.startswith("pandas.plotting"):
                uses_plot = True
        elif isinstance(node, ast.Attribute) and node.attr in ("plot", "plotting", "hist", "boxplot"):
            uses_plot = True
        elif isinstance(node, ast.Call) and node.args and isinstance(node.args[0], ast.Constant):
            if getattr(node.func, "id", "") == "__import__" or getattr(node.func, "attr", "") == "import_module":
                modules.add(str(node.args[0].value).split(".")[0])
    if uses_plot and "pandas" in modules:
        modules.add("matplotlib")
    return [x for x in ("numpy", "pandas", "matplotlib") if x in modules]
json.dumps(required_libraries(_source))
`,
configure:String.raw`
import sys, json
_libraries = json.loads(_requested)
if _libraries:
    import numpy as _np
if "pandas" in _libraries:
    import pandas as _pd
if "matplotlib" in _libraries:
    import matplotlib as _mpl
    _mpl.use("Agg")
    import matplotlib.pyplot as _plt
    from matplotlib import font_manager as _fm
    _font_path = "/tmp/zhiyu-sc.ttf"
    _fm.fontManager.addfont(_font_path)
    _family = _fm.FontProperties(fname=_font_path).get_name()
    _mpl.rcParams.update({
        "font.family": ["DejaVu Sans", _family],
        "font.sans-serif": [_family, "DejaVu Sans"],
        "axes.unicode_minus": False,
        "figure.figsize": (6.4, 4.1),
        "figure.dpi": 110,
        "axes.spines.top": False,
        "axes.spines.right": False,
    })
`,
render:String.raw`
def execute_cell(program, result, stream):
    import base64, warnings
    items = result["items"] = []
    review = PracticalReview(_practice, _source) if _practice else None
    plotting = "matplotlib" in _libraries
    def display(value, implicit=False):
        if len(items) >= 8:
            return
        if "pandas" in _libraries and isinstance(value, (_pd.Series, _pd.DataFrame)):
            if review and review.judge:
                review.tables.append(value.head(100).copy() if value.ndim == 1 else value.iloc[:100,:20].copy())
            df = value.to_frame() if isinstance(value, _pd.Series) else value
            sample = df.iloc[:50, :15]
            items.append({"type":"table", "shape":list(df.shape),
                "index":str(df.index.name or "")[:80],
                "columns":[str(c)[:128] for c in sample.columns],
                "rows":[[str(i)[:120]] + [str(x)[:240] for x in row]
                        for i, row in zip(sample.index, sample.itertuples(index=False, name=None))]})
        elif (_libraries and isinstance(value, (_np.ndarray, _np.generic))) or not implicit:
            print(value)
    def show(*args, **kwargs):
        for number in list(_plt.get_fignums()):
            fig = _plt.figure(number)
            if fig.axes and not _batch and len(items) < 8:
                buf = io.BytesIO()
                width, height = fig.get_size_inches()
                dpi = min(150, 1800 / max(width, height))
                with warnings.catch_warnings():
                    warnings.filterwarnings("ignore", message="The [xy] parameter as float was deprecated.*",
                                            category=_mpl.MatplotlibDeprecationWarning)
                    fig.savefig(buf, format="png", dpi=dpi, bbox_inches="tight", pad_inches=0.16)
                if buf.tell() > 3500000:
                    raise ValueError("图像过大，请减小画布尺寸或减少数据量。")
                items.append({"type":"chart","png":base64.b64encode(buf.getvalue()).decode("ascii")})
                if review and review.judge:
                    review.figures.append(fig)
            _plt.close(fig)
    if plotting:
        _plt.show = show
    scope = {"__name__":"__main__", "__file__":_name, "display":display}
    if _libraries and not _batch:
        tree = ast.parse(_source, filename=_name)
        if tree.body and isinstance(tree.body[-1], ast.Expr):
            original = tree.body[-1]
            wrapped = ast.Call(func=ast.Name(id="__show_last",ctx=ast.Load()),
                               args=[original.value], keywords=[])
            original.value = ast.copy_location(wrapped, original.value)
            program = compile(ast.fix_missing_locations(tree), _name, "exec")
            scope["__show_last"] = lambda value: display(value, True)
    if review:
        review.observe()
    try:
        exec(program, scope)
    finally:
        if review:
            review.stop()
    if plotting:
        show()
    if review:
        review.finish(result, scope, stream)
`
};

// Each guided example has its own saved draft, separate from the graded exercise.
const analysisExamples={
  0:['综合案例','一周学习报告',`import numpy as np
import pandas as pd
import matplotlib.pyplot as plt

days = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"]
minutes = np.array([20, 32, 15, 40, 36, 55, 47])
df = pd.DataFrame({"日期": days, "分钟": minutes})
df["达标"] = np.where(minutes >= 30, "是", "否")
print(f"本周学习 {minutes.sum()} 分钟")
print(f"日均时长 {minutes.mean():.1f} 分钟")

fig, ax = plt.subplots()
ax.bar(days, minutes, color="#3577ef", width=0.6)
ax.axhline(30, color="#f39939", ls="--", label="每日目标")
ax.set(title="一周学习时长", ylabel="分钟")
ax.legend()
plt.show()
print(df.groupby("达标").size().to_string())`],
  68:['NumPy','数组与形状',`import numpy as np

# 按顺序记录三天上午、下午的学习时长
minutes = np.array([15, 20, 10, 25, 30, 12])
week = minutes.reshape(3, 2)

print("学习记录")
print(week)
print("行数和列数", week.shape)
print("每天合计", week.sum(axis=1))
print("平均时长", week.mean())`],
  69:['NumPy','布尔筛选',`import numpy as np

names = np.array(["小林", "小雨", "阿宁", "小屿"])
scores = np.array([77, 88, 92, 63])
mask = scores >= 80
print("达标标记", mask)
print("达标学员", names[mask])
print("对应成绩", scores[mask])`],
  70:['NumPy','向量点积',`import numpy as np

# 三项特征分别为阅读、练习和项目分数
features = np.array([85, 92, 78])
weights = np.array([0.2, 0.3, 0.5])
print("各项贡献", features * weights)
print("加权总分", np.dot(features, weights))`],
  71:['NumPy','广播运算',`import numpy as np

points = np.array([[1, 2], [3, 5], [6, 8]])
offset = np.array([2, -1])
shifted = points + offset
print("校正后坐标")
print(shifted)
print("各列均值", shifted.mean(axis=0))`],
  72:['pandas','标签对齐',`import pandas as pd

first = pd.Series({"小林": 30, "小雨": 24, "小屿": 25})
second = pd.Series({"小雨": 31, "小林": 26})
report = pd.DataFrame({"上周": first, "本周": second})
report["合计"] = first.add(second, fill_value=0)

# 看看两周学员顺序不同，成绩是如何对齐的
print("共", len(report), "名学员")
report`],
  73:['pandas','填补缺失值',`import pandas as pd

df = pd.DataFrame({"分钟": [None, 25, None, 0, 40]})
df["缺失"] = df["分钟"].isna()
df["补全后"] = df["分钟"].ffill().fillna(0).astype(int)
df`],
  74:['pandas','分组统计',`import pandas as pd

df = pd.DataFrame({
    "课程": ["Python", "AI", "Python", "AI", "绘图"],
    "分钟": [20, 15, 36, 25, 42]
})

report = df.groupby("课程")["分钟"].agg(
    次数="size", 总时长="sum", 平均时长="mean"
)
print("总计", df["分钟"].sum(), "分钟")
report.sort_values("总时长", ascending=False)`],
  75:['pandas','关联两张表',`import pandas as pd

students = pd.DataFrame({
    "学号": [1, 2, 3], "姓名": ["小雨", "小林", "小屿"]
})
visits = pd.DataFrame({
    "学号": [2, 1, 1], "课程": ["AI", "统计", "绘图"]
})
# 改成 left，看看未选课的同学会出现在哪里
students.merge(visits, on="学号", how="inner")`],
  76:['pandas','滚动窗口',`import pandas as pd

df = pd.DataFrame({"分钟": [8, 25, 30, 16, 27, 35]})
df["近三日合计"] = df["分钟"].rolling(3).sum()
print("最高连续时长", df["近三日合计"].max())
df`],
  77:['pandas','交叉统计',`import pandas as pd

logs = pd.DataFrame({
    "班级": ["A", "B", "A", "A", "B"],
    "课程": ["绘图", "语法", "语法", "绘图", "语法"]
})
pd.crosstab(logs["班级"], logs["课程"], margins=True,
            margins_name="合计")`],
  78:['Matplotlib','中文柱状图',`import matplotlib.pyplot as plt

topics = ["基础语法", "数据清洗", "可视化", "机器学习"]
minutes = [35, 52, 40, 26]
colors = ["#3577ef", "#15a88a", "#f6ad42", "#8a74e5"]

fig, ax = plt.subplots(figsize=(6.4, 4))
bars = ax.bar(topics, minutes, color=colors, width=0.6)
ax.bar_label(bars, padding=4)
ax.set_title("各主题学习时长", fontsize=16, pad=16)
ax.set_ylabel("分钟")
ax.set_ylim(0, max(minutes) * 1.2)
plt.show()`],
  79:['Matplotlib','趋势折线图',`import matplotlib.pyplot as plt
import numpy as np

minutes = np.array([10, 20, 15, 40, 32, 50, 45])
days = np.arange(1, len(minutes) + 1)
end = np.diff(minutes).argmax() + 1

fig, ax = plt.subplots()
ax.plot(days, minutes, "o-", color="#286bf1", lw=2)
ax.scatter(days[end], minutes[end], s=100, color="#f6a825", zorder=3)
ax.grid(axis="y", alpha=0.22)
ax.set(title="七天学习趋势", xlabel="天数", ylabel="分钟")
print("增量最大的一天是第", days[end], "天")
plt.show()`],
  80:['Matplotlib','频数直方图',`import matplotlib.pyplot as plt

values = [0, 3, 8, 10, 10, 12, 16, 19, 20, 26, 30]
edges = [0, 10, 20, 30]
fig, ax = plt.subplots()
counts, _, _ = ax.hist(values, bins=edges, color="#159e8b",
                       edgecolor="white", linewidth=2)
ax.set_xticks(edges)
ax.set(title="学习时长分布", xlabel="分钟", ylabel="人数")
print("各区间人数", counts.astype(int))
plt.show()`]
};
const dataLink=day=>'#compiler/analysis/'+day;
// Build result nodes from strings and encoded PNG data only.
function showVisuals(host,items=[]){
  host.replaceChildren();
  let charts=0;
  for(const item of items){
    if(item.type==='chart'){
      const number=++charts;
      const figure=document.createElement('figure');
      figure.className='result-chart';
      const img=document.createElement('img');
      img.alt=`Matplotlib 图表 ${number}`;
      img.src='data:image/png;base64,'+item.png;
      const imageBtn=document.createElement('button');
      imageBtn.type='button';imageBtn.setAttribute('aria-label','放大图表 '+number);
      imageBtn.append(img);
      const actions=document.createElement('figcaption');
      actions.innerHTML=`<span>图 ${number}</span><button type="button">放大查看</button>`;
      const save=document.createElement('a');
      save.download='figure-'+number+'.png';save.textContent='下载 PNG';save.href=img.src;
      actions.append(save);
      imageBtn.onclick=actions.querySelector('button').onclick=()=>{
        const modal=document.createElement('dialog');
        modal.className='chart-modal';
        modal.setAttribute('aria-label',img.alt);
        const head=document.createElement('header');
        head.innerHTML=`<b>${img.alt}</b><button type="button" class="icon-button" aria-label="关闭图表">${icon('close',19)}</button>`;
        head.querySelector('button').onclick=()=>modal.close();
        head.firstChild.after(save.cloneNode(true));
        modal.append(head,img.cloneNode(true));
        document.body.append(modal);
        modal.onclose=()=>modal.remove();
        modal.showModal();
      };
      figure.append(imageBtn,actions);
      host.append(figure);
    }else if(item.type==='table'){
      const box=document.createElement('div');
      box.className='result-table';
      const [rows,cols]=item.shape;
      box.innerHTML=`<div>${rows} 行 × ${cols} 列${rows>50||cols>15?' · 预览前 '+Math.min(50,rows)+' 行、'+Math.min(15,cols)+' 列':''}</div>
        <div tabindex="0" role="region" aria-label="数据表预览"><table>
          <thead><tr><th scope="col">${esc(item.index||'索引')}</th>${item.columns.map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
          <tbody>${item.rows.map(row=>`<tr><th scope="row">${esc(row[0])}</th>${row.slice(1).map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table></div>`;
      host.append(box);
    }
  }
}
const csvDemo=`import pandas as pd

# 在“导入 CSV”中选择一个 UTF-8 文件
df = pd.read_csv("data.csv")
print(f"共 {len(df)} 行，{len(df.columns)} 列")
df.head(10)`;
function dataExampleButton(day){
  const example=analysisExamples[day];
  if(!example)return '';
  return `<a class="data-practice" href="${dataLink(day)}">${icon('play',16)}用 ${example[0]} 练习${example[1]} <span>›</span></a>`;
}
function analysisLinks(current){
  const picks=[[68,'NumPy','grid'],[74,'pandas','layers'],[78,'Matplotlib','map'],[0,'综合案例','spark']];
  return `<nav class="analysis-links" aria-label="数据分析示例"><strong>数据分析示例</strong>${picks.map(([id,label,glyph])=>`<a href="${dataLink(id)}" ${current===id?'aria-current="page"':''}>${icon(glyph,16)}${label}</a>`).join('')}<a href="${practiceLink}">${icon('pencil',16)}编程实操</a></nav>`;
}

