from catalog import project, test as T, broken
items=[dict(id=i,name=n,quantity=k) for i,n,k in [(1,'笔记本',2),(2,'钢笔',0),(3,'书签',5)]]
def page(i,html,js,wrong,tests,data=items,libs='projectvue',target='app.js',aux=''):
    files={'index.html':html,'app.js':js,'style.css':'''body{font:15px/1.7 system-ui;color:#172a44;margin:18px}
article,section{padding:12px;margin:6px 0;background:#f1f6ff;border-radius:10px}
button:not(.el-button){border:0;border-radius:6px;background:#1765f8;color:white;padding:6px 10px;cursor:pointer}
input{width:65px;padding:6px;border:1px solid #bdd2ff;border-radius:6px}
strong{color:#126048} em{color:#b34123} h2{font-size:18px}'''}
    if aux:files['api.js']=aux
    answer=files[target]
    project(i,'前端交互','独立预览页使用 sample.json。运行后可直接操作页面，批改会在另一份页面上模拟用户操作。',target,answer,broken(answer,*wrong),'',tests,data,files,libs,kind='web')
page(32,"""<div class="columns">
  <div class="column">甲</div><div class="column">乙</div>
  <div class="column">丙</div><div class="column">丁</div>
</div>
<button class="button is-primary">完成练习</button>
<progress class="progress is-info" value="60" max="100"></progress>
<table class="table"><tr><th>课程</th><th>进度</th></tr><tr><td>Web</td><td>60%</td></tr></table>""",'',('value="60"','value="30"'),[T('四列与按钮',"[all('.columns>.column').length,!!one('.button.is-primary')]",[4,True],'使用四个同级 column。'),T('进度与表格',"[one('progress').position,one('tr').cells.length]",[0.6,2],'value 和 max 的比应为 0.6。')],{},'bulma','index.html')
html="""<div id="app">
  <h2>文具库存</h2>
  <p v-if="state">{{ state }}</p>
  <article v-for="p in products" :key="p.id">
    <b>{{ p.name }}</b> · <span>{{ p.quantity }}</span>
    <em v-if="p.quantity === 0">售罄</em>
    <input :value="p.quantity" @change="set(p,$event.target)">
    <button @click="p.quantity += 1">补货</button>
  </article>
  <strong>共 {{ total }} 件</strong>
</div>"""
js="""const vm = new Vue({
  el:'#app',
  data:{products:sample, state:''},
  computed:{
    total(){return this.products.reduce((s,p)=>s+p.quantity,0)}
  },
  methods:{
    set(p,input){
      const v=Number(input.value)
      if(input.value.trim() && Number.isInteger(v) && v>=0) p.quantity=v
      input.value=p.quantity
    }
  }
})"""
page(33,html,js,('=== 0','> 0'),[T('产品名称',"all('article b').map(x=>x.innerText)",['笔记本','钢笔','书签'],'用 v-for 显示每项。'),T('仅缺货标记',"all('article').map(x=>!!x.querySelector('em'))",[False,True,False],'只在数量等于零时显示售罄。')],target='index.html')
page(34,html,js,('p.quantity,0','p.quantity,1'),[T('初始总数',"one('strong').innerText",'共 7 件','求和从 0 开始。'),T('响应式更新',"(vm.products[0].quantity=8,await tick(),one('strong').innerText)",'共 13 件','使用计算属性。')])
page(35,html,js,('+= 1','+= 2'),[T('单行补货',"""(all('button')[1].click(),await tick(),vm.products.map(p=>p.quantity))""",[2,1,5],'目标行只加一。'),T('标志和总数',"[!!one('em'),one('strong').innerText]",[False,'共 8 件'],'绑定同一份响应式数据。')],target='index.html')
page(36,html,js,('v>=0','v>=-1'),[T('合法输入',"await edit('4')",[4,9],'转为数值再计算。'),T('拒绝负数',"await edit('-1')",[4,9],'非负才写回。'),T('清空与小数',"[await edit(''),await edit('2.2')]",[[4,9],[4,9]],'非法输入时恢复原值。')],aux="""async function edit(value){
  const input=document.querySelector('input')
  input.value=value
  input.dispatchEvent(new Event('change'))
  await Vue.nextTick()
  return [vm.products[0].quantity,vm.total]
}""")
page(37,html,js.replace("products:sample","products:[]").replace('  methods:{',"""  created(){this.refresh()},
  methods:{
    async refresh(mode){
      this.state='加载中'
      this.products=[]
      try{
        this.products=await loadProducts(mode)
        this.state=this.products.length?'':'暂无商品'
      }catch(e){this.state='加载失败'}
    },"""),('暂无商品','加载中'),[T('启动自动加载',"all('article').length",3,'在 created 中调用刷新。'),T('空列表',"(await vm.refresh('empty'),vm.state)",'暂无商品','空数组也是成功结果。'),T('加载失败',"(await vm.refresh('error'),vm.state)",'加载失败','在 catch 提供反馈。')],aux="""function loadProducts(mode){
  if(mode==='error')return Promise.reject(Error('模拟失败'))
  return Promise.resolve(mode==='empty'?[]:sample)
}""")
page(38,"""<div id="app"><el-button type="primary" @click="show=true">打开问候</el-button>
<el-dialog title="问候" :visible.sync="show" width="80%">{{ greeting }}</el-dialog></div>""","const vm=new Vue({el:'#app',data:{show:false,greeting:sample.message}})",('click="show=true','click="show=false'),[T('单击可见',"""(one('.el-button').click(),await tick(),vm.show)""",True,'点击时将 show 设为 true。'),T('关闭与再次打开',"""(one('.el-dialog__close').click(),await tick(),!vm.show&&(one('.el-button').click(),await tick(),vm.show))""",True,'使用 visible.sync 同步。')],{'message':'你好，学习者！'},'projectvue element','index.html')
page(39,"""<div id="app">
<el-table :data="rows" stripe>
  <el-table-column prop="date" label="日期"></el-table-column>
  <el-table-column prop="name" label="姓名"></el-table-column>
  <el-table-column prop="address" label="地址"></el-table-column>
</el-table>
</div>""","const vm=new Vue({el:'#app',data:{rows:sample}})",(' stripe',''),[T('条纹表格',"!!one('.el-table--striped')",True,'添加 stripe 属性。'),T('三列映射',"all('.el-table__body tr:first-child .cell').map(x=>x.textContent.trim())",['2026-01-01','小雨','星海路'],'核对 prop 和字段名。')],[{'date':'2026-01-01','name':'小雨','address':'星海路'},{'date':'2026-02-02','name':'韩林','address':'枫林路'}],'projectvue element','index.html')
page(142,"""<div id="app">
<article v-for="s in subjects" :key="s.no">
  <b>{{ s.name }}</b> <em v-if="s.isHot">热门</em>
  <p>{{ s.intro }}</p><a :href="'/teachers/?sno='+s.no" @click.prevent>教师</a>
</article></div>""","const vm=new Vue({el:'#app',data:{subjects:sample}})",('s.isHot','s.is_hot'),[T('热门标志',"all('em').length",1,'注意 isHot 大小写。'),T('链接参数与简介',"""[all('a')[1].getAttribute('href'),one('article p').textContent]""",['/teachers/?sno=8','入门编程'],'绑定学科编号。')],[dict(no=2,name='Python',intro='入门编程',isHot=True),dict(no=8,name='数学',intro='微积分',isHot=False)],target='index.html')
votehtml="""<div id="app">
  <h2>{{ subject.name }}</h2>
  <p v-if="!teachers.length">暂无教师</p>
  <article v-for="t in teachers" :key="t.no">
    <img alt="头像" width="32" :src="t.photo"> {{ t.name }} · {{ t.intro }}
    <button @click="vote(t,'good')">赞 {{ t.good }}</button>
    <button @click="vote(t,'bad')">踩 {{ t.bad }}</button>
  </article>
  <em v-if="message">{{ message }}</em>
</div>"""
for i in [125,146]:
    page(i,votehtml,"""const vm=new Vue({
  el:'#app',
  data:{...sample,message:''},
  methods:{
    async vote(t,key){
      try{
        const reply=await postVote(t.no,key)
        if(reply.code!==20000)throw Error()
        t[key]=reply.count
        this.message=''
      }catch(e){this.message='投票失败'}
    }
  }
})""",('t[key]=reply.count','t.good=reply.count'),[T('投票只影响对应字段',"""(all('button')[1].click(),await tick(),[vm.teachers[0].good,vm.teachers[0].bad])""",[5,2],'按 key 写回接口的新计数。'),T('失败时提示',"""(await vm.vote({no:999},'bad'),vm.message)""",'投票失败','捕获失败并说明。'),T('空列表',"""(vm.teachers=[],await tick(),one('p').textContent)""",'暂无教师','保留空状态。')],{'subject':{'name':'Python'},'teachers':[dict(no=n,name=name,intro='编程老师',good=5,bad=1,photo='data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="15" fill="skyblue"/></svg>') for n,name in [(1,'林老师'),(2,'许老师')]]},aux="""const server=JSON.parse(JSON.stringify(sample.teachers))
async function postVote(no,key){
  const row=server.find(t=>t.no===no)
  if(!row)throw Error('不存在')
  return {code:20000,count:++row[key]}
}""")

