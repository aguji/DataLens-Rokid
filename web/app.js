const $=id=>document.getElementById(id)
const show=(id,on=true)=>$(id).hidden=!on
const put=(id,t)=>$(id).textContent=t
const role=['device','phone','screen'].find(k=>location.search==='?'+k)||'admin'
document.body.className=role
const lens=DataLens(''), api=lens.api
const money=n=>n==null?'缺列':(n/100).toLocaleString('zh-CN',{maximumFractionDigits:2})
const error=e=>put('notice',e.status?e.message:e.message+' · 请检查连接')
function click(id,fn){
  $(id).onclick=async()=>{
    $(id).disabled=true
    put('notice','')
    try{await fn()}catch(e){error(e)}finally{$(id).disabled=false}
  }
}
function poll(fn){
  async function run(){try{await fn()}catch(e){error(e)}finally{setTimeout(run,1200)}}
  run()
}
if(role==='admin'){
  show(role)
  if(location.hostname.endsWith('.app.github.dev')){
    $('file').closest('section').hidden=true
    put('notice','云端联调仅使用虚构样表。登录后直接新建会议。')
  }
  const fields=['门店','周一','实收','退款','净额']
  for(const k of fields){
    const el=document.createElement('input')
    el.id=k;el.placeholder=k+'列原名';$('mapping').append(el)
  }
  async function refresh(){
    const a=await api('/admin')
    show('glasses',!!a.join)
    put('glassesResult','')
    put('summary',a.report?.week?' 登录成功 · 当前周起始 '+a.report.week+' · '+a.report.count+' 行':' 登录成功，等待导入')
    put('joinCode',a.join||'—')
    if(a.public)$('allow').value=a.public[0]||''
  }
  $('summary').setAttribute('role','status')
  $('summary').style.color='#08775e'
  $('secret').oninput=()=>{$('login').textContent='连接服务器'}
  $('secret').onkeydown=e=>{if(e.key==='Enter')$('login').click()}
  click('login',async()=>{
    const key=$('secret').value.trim()
    if(!key){
      if(!$('summary').textContent)put('notice','请先输入管理密钥')
      $('secret').focus()
      return
    }
    $('secret').disabled=true
    $('secret').value=''
    put('summary',' 正在连接…')
    show('glasses',false)
    put('joinCode','—')
    lens.authorize(key)
    try{await refresh();$('login').textContent='已连接'}
    catch(e){
      lens.authorize('')
      $('login').textContent='重新连接'
      put('summary','')
      throw e
    }finally{$('secret').disabled=false}
  })
  click('approveGlasses',async()=>{
    put('glassesResult','')
    await api('/device/approve',{code:$('glassesCode').value.trim()})
    $('glassesCode').value=''
    put('glassesResult','已批准，请在眼镜查看连接状态')
  })
  let file, version
  async function upload(approve=''){
    const form=new FormData()
    if(!file)throw Error('请选择 XLSX')
    form.append('file',file);form.append('basis',$('basis').value)
    form.append('mapping',JSON.stringify(Object.fromEntries(fields.map(k=>[k,$(k).value.trim()]))))
    form.append('approve',approve)
    const a=await api('/import',form)
    version=a.version
    put('result',(approve?'已导入':'待核对')+' · '+a.count+' 行 · '+a.basis+'\n'+Object.values(a.columns).join(' / ')+'\n门店　周一　实收　退款　净额（元）\n'+a.trial.map(([s,d,...vals])=>[s,d,...vals.map(money)].join('　')).join('\n'))
    show('save',!approve)
    if(approve)await refresh()
  }
  $('admin').onchange=()=>show('save',false)
  click('demo',async()=>{file=await (await fetch('/sample.xlsx')).blob();$('basis').value='未扣退款';await upload()})
  click('trial',()=>{file=$('file').files[0];return upload()})
  click('save',()=>upload(version))
  for(const action of ['start','end'])click(action,async()=>{
    await api('/meeting/'+action,{public:[$('allow').value].filter(Boolean)})
    await refresh()
  })
}else if(role==='screen'){
  show(role)
  document.querySelector('nav').hidden=true
  let mode='',last='',chart,seen=0
  const script=document.createElement('script')
  script.src='/assets/echarts.min.js';document.head.append(script)
  function clear(title){
    chart?.clear();last='';put('title',title)
  }
  async function request(){
    const a=await api('/screen/request',{})
    lens.authorize(a.screen_session);put('code',a.code);put('title','等待手机配对')
    show('renew',false);mode='pair'
  }
  click('renew',request)
  request().catch(error)
  window.onresize=()=>chart?.resize()
  setInterval(()=>{if(last && Date.now()-seen>8000)clear('连接中断 · 已清屏')},500)
  poll(async()=>{
    if(!mode)return
    try{
      if(mode==='pair'){
        const a=await api('/screen/pair-status')
        if(!a.screen_token)return
        lens.authorize(a.screen_token);put('code','');mode='ready'
      }
      const a=await api('/screen/current')
      seen=Date.now();put('notice','')
      if(!a.publish_id)return clear('已配对 · 等待确认展示')
      if(a.publish_id!==last){
        if(!window.echarts)throw Error('图表组件未加载')
        chart=chart||echarts.init($('board'))
        put('title',a.shop+' · '+a.metric+'（元）')
        chart.setOption({animation:false,grid:{top:60,bottom:65},xAxis:{type:'category',data:[a.previous+' 起',a.week+' 起'],axisLabel:{color:'#bfd6d9',fontSize:16}},yAxis:{type:'value',axisLabel:{color:'#91aeb2'},splitLine:{lineStyle:{color:'#25424a'}}},series:[{type:'bar',barMaxWidth:165,label:{show:true,position:'top',color:'white',fontSize:24,formatter:p=>money(a.cents[p.dataIndex])},data:a.cents.map((v,i)=>({value:v/100,itemStyle:{color:i?'#57e1ae':'#6097ac',borderRadius:8}}))}]},true)
        last=a.publish_id
      }
      if(a.receipt){
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        if(last===a.publish_id && !document.hidden)await api('/screen/receipt',{publish_id:last})
      }
    }catch(e){
      if(e.status===403){mode='';clear('请重新配对');put('code','');show('renew')}
      throw e
    }
  })
}else{
  show('remote')
  const phone=role==='phone'
  if(phone)setupVoice(lens.api)
  put('heading',phone?'手机核对':'眼镜模拟')
  let pid='',busy=false,connected=false,unknown=false
  const labels={prepared:'待确认 · 周会屏 A',publishing:'已提交 · 等待绘制',drawn:'网页已绘制',cancelled:'已取消',expired:'已过期',failed:'未收到绘制回执'}
  function render(a){
    put('label',a.shop+'　/　'+a.metric+'　/　'+a.week+' 起')
    put('amount',money(a.cents[1])+' 元')
    put('detail',a.previous+' 起　'+money(a.cents[0])+' 元\n'+(a.growth==null?'基期非正，仅显示金额':'环比 '+(a.growth>0?'+':'')+a.growth+'%'))
    show('preview')
  }
  function state(a){
    pid=a.preview_id
    put('state',labels[a.state])
    show('prepare',false);show('actions',a.state==='prepared')
    show('back',!phone&&!['prepared','publishing'].includes(a.state))
    if(a.state==='cancelled'&&!phone)reset()
  }
  function reset(){lens.reset();pid='';show('preview',false);put('state','')}
  click('back',reset)
  click('enter',async()=>{
    await lens.join($('key').value.trim(),crypto.randomUUID?.()||String(Date.now()),role)
    show('gate',false);show(role);show('relay',phone);connected=true
  })
  click('pair',async()=>{
    await api('/pair',{code:$('pin').value.trim()});put('paired','已批准 · 等待眼镜准备');$('pin').value='';show('preview',false)
  })
  async function query(q){
    if(busy||lens.pending)throw Error('请先处理当前预览')
    if(pid){
      if($('actions').hidden)throw Error('请先核实展示状态')
      busy=true
      show('actions',false)
      try{
        const a=await lens.decide(false)
        if(a.state!=='cancelled'){state(a);return}
        pid=''
        lens.release()
      }finally{busy=false}
    }
    show('preview',false)
    busy=true
    try{
      const a=await lens.query(q);render(a)
      put('state',a.paired?'仅自己可见':'未连接会议屏')
      show('actions',false);show('prepare');show('back')
    }finally{busy=false}
  }
  click('ask',()=>{
    if(/取消|先别展示|不要展示/.test($('question').value)){
      if(!$('actions').hidden)$('cancel').click()
      else if(!pid)reset()
      return
    }
    return query($('question').value)
  })
  click('east',()=>query('那东湖呢'))
  click('net',()=>query('扣掉退款呢'))
  click('prepare',async()=>{
    show('back',false)
    try{state(await lens.prepare())}finally{show('back',!pid&&!lens.pending)}
  })
  for(const k of ['confirm','cancel'])click(k,async()=>{
    if(busy)return
    busy=true;show('actions',false);unknown=true;put('state','状态待核实')
    try{state(phone?await api(k==='confirm'?'/publish':'/cancel',{preview_id:pid}):await lens.decide(k==='confirm'))}
    finally{busy=false}
  })
  poll(async()=>{
    if(!connected||busy||(!phone&&!pid))return
    const old=pid
    try{
      const a=phone?await api('/preview/current'):await lens.status()
      if(busy||pid!==old)return
      if(!a.preview_id){show('preview',false);pid='';return}
      if(phone){
        render(a.card)
        $('detail').textContent+='\n实收'+a.basis+' · '+Object.values(a.columns).join(' / ')+'\n净额 = '+(a.columns['净额']|| (a.basis==='已扣退款'?'实收':'实收 − 退款'))
      }
      if(unknown){put('notice','');unknown=false}
      state(a)
    }catch(e){
      if(e.status===403){connected=false;show('preview',false);show('gate');show(role,false);location.reload();return}
      put('state','状态待核实');show('actions',false);unknown=true;throw e
    }
  })
}
