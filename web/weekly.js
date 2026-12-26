
const wx={navigateBack:()=>location.assign('/')}
function DataLens(base) {
  let token = '', context = null, pending = null, id = '', uncertain = false
  async function api(path, body) {
    const headers = {Authorization:'Bearer '+token}
    const options = {method:body===undefined?'GET':'POST',headers}
    if (body!==undefined) {
      if (typeof FormData!=='undefined' && body instanceof FormData) options.body=body
      else {headers['Content-Type']='application/json'; options.body=JSON.stringify(body)}
    }
    let timer
    let res, data
    try {
      const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('请求超时')),8500)})
      res=await Promise.race([fetch(base+path,options),timeout])
      data=await Promise.race([res.json(),timeout])
    } finally {clearTimeout(timer)}
    if (!res.ok) {
      const err = new Error(data.detail || '请求失败')
      err.status=res.status
      throw err
    }
    return data
  }
  return {
    api, authorize(value){token=value},
    disconnect(){token='';context=null;id='';pending=null;uncertain=false},
    async join(join,device_id,role='device'){
      token=(await api('/join',{join,device_id,role})).token
    },
    async query(text){
      if (uncertain || pending || id) throw Error('请先核实或结束当前展示')
      const prior=context && {shop:context.shop,metric:context.metric,version:context.version,expires:context.expires}
      context=await api('/query',{text,context:prior})
      return context
    },
    async prepare(){
      if (!context || id) throw Error('请先查数')
      if (!pending) {
        const {shop,metric,week,previous,cents,growth,version,target,expires}=context
        pending={shop,metric,week,previous,cents,growth,version,target,expires,op:Date.now()+'-'+Math.random()}
      }
      try {
        const p=await api('/prepare',pending)
        id=p.preview_id
        pending=null
        return p
      } catch(e){if(e.status) pending=null; throw e}
    },
    async decide(yes){
      if (!id || uncertain) throw Error('请核实预览状态')
      uncertain=true
      const p=await api(yes?'/publish':'/cancel',{preview_id:id})
      uncertain=false
      return p
    },
    async status(){
      const p=await api('/status?preview_id='+encodeURIComponent(id))
      uncertain=false
      return p
    },
    hide(){context=null},
    release(){if(!uncertain && !pending)id=''},
    reset(){if(!uncertain && !pending){context=null; id=''}},
    get id(){return id}, get pending(){return !!pending}
  }
}


const lens = DataLens('')
let shops = [], item = null, timer, speech, active = false, busy = false
let mode = 'start', confirmedAt = 0, expiry, epoch=0
function signed(v){return (v>0?'+':'')+yuan(v)}
function period(day){
  return item.week.slice(0,4)===item.previous.slice(0,4)?day.slice(5).replace('-','/') :day
}
function amountSize(s){
  return s.length>16?'compact':s.length>11?'medium':s.length>8?'large':'normal'
}
let question='', recorder=null, recTimer
function stopAudio(){
  if(recTimer)clearTimeout(recTimer)
  const rec=recorder
  recorder=null
  if(rec)rec.stop().catch(()=>{})
}
function encodePCM(frames){
  const digits='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let acc=0,bits=0,out=''
  for(const frame of frames){
    const data=new Uint8Array(frame)
    for(let i=0;i<data.length;i++){
      acc=(acc<<8)|data[i]
      bits+=8
      while(bits>=6){bits-=6;out+=digits[(acc>>>bits)&63]}
    }
  }
  if(bits)out+=digits[(acc<<(6-bits))&63]
  while(out.length%4)out+='='
  return out
}
function yuan(cents) {
  const v = (Math.abs(cents)/100).toFixed(2).split('.')
  return (cents<0?'-':'')+v[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',')+(v[1]==='00'?'':'.'+v[1])
}

const glasses={
  data:{tag:'数镜周报',hero:'正在连接',sub:'',info:'',hint:'',notice:'',stage:'start',
    badge:'连接中',caption:'DATALENS   /   02',size:'normal',left:'',right:'',wide:false,
    leftLabel:'',rightLabel:'',split:false,accent:false},
  onShow(){
    // Never replay a previous publish when resuming.
    active = true
    if(lens.id) this.run('poll')
    else if(lens.pending) this.run('prepare')
    else if(shops.length) this.home()
    else this.run('connect')
  },
  onHide(){
    active=false
    epoch++
    if(expiry)clearTimeout(expiry)
    stopAudio()
    question=''
    if(timer)clearTimeout(timer)
    if(speech){const old=speech;speech=null;old.abort()}
    lens.hide()
    if(!lens.id && !lens.pending) item=null
  },
  onUnload(){this.onHide()},
  showCard(stage,tag,hero,sub,info,hint,options={}){
    mode=stage
    const labels={pair:'配对',home:'仅自己',private:'私览',follow:'追问',analysis:'仅自己',
      review:'核对',confirm:'待确认',waiting:'待回执',done:'结束',retry:'离线',voice:'聆听中'}
    if(active)this.setData({stage,tag,hero,sub,info,hint,notice:'',badge:labels[stage]||'数镜',
      caption:'DATALENS   /   02',size:amountSize(hero),split:false,accent:false,wide:false,
      left:'',right:'',leftLabel:'',rightLabel:'',...options})
  },
  home(){
    if(expiry)clearTimeout(expiry)
    if(timer)clearTimeout(timer)
    item=null
    lens.reset()
    question=''
    this.showCard('home','数镜周报','说出门店和指标','例如「'+shops[0].slice(0,10)+'这周实收多少」','后滑接收手机问题','单击  语音查数      前滑  首店实收      双击  返回',
      {caption:'DATALENS   /   '+shops.length+' 家门店'})
  },
  display(){
    const g=item.growth
    const label=g===null?'不计算':(Number(g)>0?'+':'')+g+'%'
    const can=item.allowed!==false && item.paired && item.shop.length<=15
    const why=item.shop.length>15?'店名过长，仅可私查':item.allowed===false?'本场未授权此指标':!item.paired?'会议屏未连接':'单击准备展示'
    const longName=item.shop.length>15
    const detail=longName?item.metric+'  /  '+item.week+' 起  ·  仅私查':why+'    ·    双击查看拆解'
    this.showCard('private',item.shop.slice(0,15),yuan(item.cents[1])+' 元','',detail,
      '前滑  换指标       后滑  换店       双击  追问',
      {caption:longName?item.shop.slice(15):item.metric+'    /    '+item.week+' 起',split:true,leftLabel:'上周   '+period(item.previous)+' 起',
       rightLabel:g===null?'环比 · 基期非正':'周环比',left:yuan(item.cents[0]),right:label,
       wide:yuan(item.cents[0]).length>12||label.length>11,badge:can?'私览':'仅自己'})
  },
  analyze(){
    const a=item.analysis||{delta:item.cents[1]-item.cents[0]}
    const parts=typeof a.grossDelta==='number' && typeof a.refundDelta==='number'
    const left=signed(parts?a.grossDelta:item.cents[0])
    const right=signed(parts?a.refundDelta:item.cents[1])
    const note=parts?'净额变化 = 实收变化 − 退款变化':
      item.metric==='退款'?'具体原因需核对订单':a.basis==='已扣退款'?'实收已经扣除退款':'仅比较两周金额，未推断业务原因'
    this.showCard('analysis',item.shop.slice(0,15),signed(a.delta)+' 元','',note,
      '单击返回结果       ·       仅供个人核对',
      {caption:item.metric+'变化    /    '+period(item.week)+' 起较上周',
       split:true,leftLabel:parts?'实收变化':'上周金额',rightLabel:parts?'退款变化':'本周金额',
       left,right,wide:Math.max(left.length,right.length)>11})
  },
  status(s){
    if(s.state==='cancelled'){this.home();this.setData({notice:'已取消，会议屏未更新'});return}
    if(s.state==='prepared'){
      if(mode!=='confirm')confirmedAt=Date.now()
      const left=yuan(item.cents[0]),right=yuan(item.cents[1])
      this.showCard('confirm',item.shop,'周会屏 A','','仅公开这两周的'+item.metric+'（元）',
        '前滑  确认公开                  单击 / 双击  取消',
        {caption:'展示目标    /    '+item.metric,accent:true,split:true,leftLabel:period(item.previous)+' 起',
         rightLabel:period(item.week)+' 起',left,right,wide:Math.max(left.length,right.length)>11})
    }else if(s.state==='publishing'){
      this.showCard('waiting','周会屏 A','已提交','等待网页绘制回执','','请勿重复提交')
    }else{
      const ok=s.state==='drawn'
      this.showCard('done','周会屏 A',ok?'网页已绘制':s.state==='expired'?'预览已过期':'未收到绘制回执',item.shop+' · '+item.metric,
        ok?'请核对投影画面':'请核对会议屏后重新准备','单击  返回查数',{badge:ok?'已绘制':'需核实',caption:'展示回执    /    '+item.week+' 起'})
    }
  },
  async run(action,text){
    if(busy||!active)return
    busy=true
    const at=epoch
    if(timer)clearTimeout(timer)
    try{
      if(action==='connect'){
        this.showCard('start','数镜周报','正在连接','请先在电脑新建会议','','')
        const res=await lens.api('/device/request',{})
        lens.authorize(res.session)
        this.showCard('pair','连接眼镜',res.code,'在电脑输入眼镜码','周报管理  /  连接 Rokid 眼镜','批准后自动进入                   双击  返回',{caption:'眼镜配对码    /    两分钟内有效'})
      }else if(action==='claim'){
        const r=await lens.api('/device/status')
        if(r.token){
          lens.authorize(r.token)
          shops=r.shops
          this.home()
        }
      }else if(action==='receive'||action==='transcribe'){
        const r=action==='receive'?await lens.api('/device/question',{}):await lens.api('/speech',{pcm:text})
        if(active&&at===epoch)this.review(r.text,action==='receive'?'手机输入':'本机识别')
      }else if(action==='query'){
        const result=await lens.query(text)
        if(!active||at!==epoch){lens.hide();return}
        item=result
        if(expiry)clearTimeout(expiry)
        expiry=setTimeout(()=>{
          if(lens.id||lens.pending||busy||!active)return
          stopAudio()
          if(speech){const old=speech;speech=null;old.abort()}
          this.home()
          this.setData({notice:'本轮查询已过期，请重新查数'})
        },120000)
        if(item.explain)this.analyze()
        else this.display()
      }else if(action==='prepare'){
        this.status(await lens.prepare())
      }else if(action==='poll'){
        this.status(await lens.status())
      }else{
        this.status(await lens.decide(action==='publish'))
      }
    }catch(e){
      // Preserve operation IDs when a response is lost.
      const msg=e.status?e.message:'请检查服务地址和网络'
      if(at!==epoch)return
      if(e.status===403||action==='connect'){
        if(expiry)clearTimeout(expiry)
        shops=[];item=null
        lens.disconnect()
        this.showCard('retry','连接未建立','请重新连接',msg.slice(0,20),'检查电脑服务和会议状态','单击重连  ·  双击返回')
      }else if(action==='query'){
        this.showCard('clarify','查询未完成','请核对问题',msg.slice(0,20),msg.slice(20,44),'单击  重新查数                 双击  放弃')
      }else if(lens.id){
        this.showCard('waiting','正在核实','状态待核实',msg,'','自动查询，不重复发布')
      }else if(lens.pending){
        this.showCard('retryPrepare','周会屏 A','准备响应丢失','请重试原操作','','单击核实准备结果')
      }else{
        if(item)this.display()
        else if(shops.length)this.home()
        this.setData({notice:msg})
      }
    }finally{
      busy=false
      if(at!==epoch&&active){this.onShow();return}
      if(active && (mode==='pair'||mode==='confirm'||mode==='waiting')){
        timer=setTimeout(()=>this.run(mode==='pair'?'claim':'poll'),1400)
      }
    }
  },
  review(text,source){
    if(!text || text.length>40 || /取消|别|不要|发布|确认|展示|投屏/.test(text)){
      if(item)this.display()
      else this.home()
      this.setData({notice:!text?'暂无问题，请先从手机发送':text.length>40?'问题过长，请简短重说':'只接受查数，请用按键操作展示'})
      return
    }
    question=text
    this.showCard('review',source,'确认查询？',text.slice(0,20),text.slice(20),'单击  查询                      双击  放弃',{caption:'请核对门店与指标'})
  },
  localVoice(){
    const fallback=()=>{
      stopAudio()
      if(!active)return
      if(item)this.display()
      else this.home()
      this.setData({notice:'录音不可用，请用手机发送问题'})
    }
    try{
      const rec=wx.media && wx.media.getRecorderManager()
      if(!rec){fallback();return}
      recorder=rec
      const frames=[]
      rec.onFrameRecorded(e=>{if(recorder===rec)frames.push(e.frameBuffer.slice(0))})
      rec.onError(()=>{if(recorder===rec)fallback()})
      rec.onStop(()=>{
        if(recorder!==rec||!active)return
        if(recTimer)clearTimeout(recTimer)
        recorder=null
        this.showCard('transcribing','数镜周报','正在识别','音频仅发往周报服务','','')
        this.run('transcribe',encodePCM(frames))
      })
      this.showCard('recording','本机识别','请说话…','最多录音 5 秒','仅发往周报服务器','单击结束  ·  双击放弃')
      rec.start({format:'pcm',sampleRate:16000,numberOfChannels:1,frameSize:200}).then(()=>{
        if(recorder!==rec){rec.stop();return}
        recTimer=setTimeout(()=>{if(recorder===rec)rec.stop().catch(fallback)},5000)
      }).catch(fallback)
    }catch(e){fallback()}
  },
  listen(){
    try{
      const mic=new SpeechRecognition()
      speech=mic
      mic.lang='zh-CN'
      mic.interimResults=false
      mic.onresult=e=>{
        if(!active||speech!==mic)return
        const result=e.results[e.resultIndex]
        if(!result||result.isFinal===false)return
        speech=null
        this.review(result[0].transcript,'语音识别')
      }
      mic.onerror=mic.onend=event=>{
        if(active&&speech===mic){
          speech=null
          const reason=event && event.error
          console.log('weekly speech: '+(reason||'no result'))
          if(reason==='network'){
            const native=wx.media && wx.media.getRecorderManager && wx.media.getRecorderManager()
            this.showCard('offline','语音服务连接失败','可改用手机输入','在手机核对页录音或输入文字',native?'单击录音 5 秒，发给周报服务':'发送后，在此后滑接收','后滑接收  ·  前滑查数  ·  双击返回')
            return
          }
          if(item)this.display()
          else this.home()
          this.setData({notice:reason==='not-allowed'?'请允许麦克风访问，或前滑查数':reason==='audio-capture'?'未检测到麦克风，请前滑查数':'未识别，请重试或前滑查数'})
        }
      }
      this.showCard('voice','语音查数','请说话…','只识别门店和指标','','双击取消')
      mic.start()
    }catch(e){
      speech=null
      if(item)this.display()
      else this.home()
      this.setData({notice:'语音不可用，请前滑查数'})
    }
  },
  onKeyDown(e){
    const k=e.code
    if(k==='Backspace')e.preventDefault()
    if(busy||e.repeat)return
    if(mode==='analysis'){
      if(k==='Enter'||k==='Backspace')this.display()
    }else if(mode==='clarify'){
      if(k==='Enter'||k==='Backspace')this.home()
    }else if(mode==='review'){
      if(k==='Enter')this.run('query',question)
      if(k==='Backspace'){if(item)this.display();else this.home()}
    }else if(mode==='recording'){
      if(k==='Enter'&&recorder)recorder.stop().catch(()=>{stopAudio();this.home()})
      if(k==='Backspace'){stopAudio();this.home()}
    }else if(mode==='offline'){
      if(k==='Enter')this.localVoice()
      if(k==='ArrowUp')this.run('receive')
      if(k==='ArrowDown'){if(item)this.display();else this.run('query',shops[0]+'实收')}
      if(k==='Backspace')this.home()
    }else if(mode==='confirm'){
      if(k==='ArrowDown'&&Date.now()-confirmedAt>550)this.run('publish')
      if(k==='Enter'||k==='Backspace')this.run('cancel')
    }else if(mode==='waiting')return
    else if(mode==='retryPrepare'){if(k==='Enter')this.run('prepare')}
    else if(k==='Backspace'){
      if(speech){const old=speech;speech=null;old.abort()}
      if(mode==='private')this.showCard('follow','继续查数',item.metric+'追问','例如「为什么下降」','前滑查看变化拆解  ·  后滑收手机问题','单击  语音追问                    双击  清空',{caption:item.shop.slice(0,15)+'    /    '+period(item.week)})
      else if(mode==='follow'||mode==='voice'||mode==='done')this.home()
      else wx.navigateBack()
    }else if(mode==='retry'&&k==='Enter')this.run('connect')
    else if(mode==='home'){
      if(k==='ArrowUp')this.run('receive')
      if(k==='Enter')this.listen()
      if(k==='ArrowDown')this.run('query',shops[0]+'实收')
    }else if(mode==='follow'){
      if(k==='ArrowUp')this.run('receive')
      if(k==='Enter')this.listen()
      if(k==='ArrowDown')this.analyze()
    }else if(mode==='private'){
      if(k==='Enter'){
        if(item.shop.length>15)this.setData({notice:'店名过长，请核对原表，已阻止展示'})
        else if(item.allowed===false)this.setData({notice:'本场未授权，请切换指标'})
        else this.run('prepare')
      }
      if(k==='ArrowDown')this.run('query',item.shop+(item.metric==='净额'?'实收':'净额'))
      if(k==='ArrowUp')this.run('query',shops[(shops.indexOf(item.shop)+1)%shops.length]+item.metric)
    }else if(mode==='done'&&k==='Enter')this.home()
  },
  onKeyUp(e){e.preventDefault()},
}

mount(glasses,"\n  <view class=\"sheet\">\n    <view class=\"head\">\n      <view class=\"brand\"><view class=\"bar1\"></view><view class=\"bar2\"></view><view class=\"bar3\"></view></view>\n      <text class=\"tag\">{{tag}}</text>\n      <view class=\"pill {{accent ? 'bright' : 'dim'}}\"><text class=\"pilltext {{accent ? 'ink' : 'lime'}}\">{{badge}}</text></view>\n    </view>\n    <text class=\"caption\">{{caption}}</text>\n    <text class=\"hero {{size}}\">{{hero}}</text>\n    <view ink:if=\"{{split}}\" class=\"numbers\">\n      <view class=\"col\">\n        <text class=\"key\">{{leftLabel}}</text>\n        <text class=\"value {{wide ? 'tight' : 'standard'}}\">{{left}}</text>\n      </view>\n      <view class=\"line\"></view>\n      <view class=\"col second\">\n        <text class=\"key\">{{rightLabel}}</text>\n        <text class=\"value {{wide ? 'tight' : 'standard'}}\">{{right}}</text>\n      </view>\n    </view>\n    <view ink:if=\"{{!split}}\" class=\"words\"><text class=\"sub\">{{sub}}</text></view>\n    <text class=\"info {{notice ? 'lime' : 'muted'}}\">{{notice || info}}</text>\n    <view class=\"foot\"><text class=\"hint\">{{hint}}</text></view>\n  </view>\n","\n.sheet {display:flex;flex-direction:column;width:480px;height:352px;padding:14px 20px;box-sizing:border-box;background-color:#000000;}\n.head {display:flex;flex-direction:row;align-items:center;height:34px;}\n.brand {display:flex;flex-direction:row;align-items:flex-end;width:29px;height:20px;}\n.bar1,.bar2,.bar3 {width:4px;margin-right:3px;background-color:#40ff5e;}\n.bar1 {height:9px;}\n.bar2 {height:19px;}\n.bar3 {height:14px;}\n.tag {flex:1;font-size:21px;font-weight:bold;color:#40ff5e;}\n.pill {display:flex;align-items:center;justify-content:center;height:28px;width:80px;border-radius:5px;}\n.pilltext {font-size:16px;font-weight:bold;}\n.bright {background-color:#40ff5e;}\n.dim {background-color:rgba(64,255,94,0.15);}\n.ink {color:#000000;}\n.lime {color:#40ff5e;}\n.muted {color:rgba(64,255,94,0.77);}\n.caption {font-size:17px;margin-top:17px;height:28px;color:rgba(64,255,94,0.8);}\n.hero {font-weight:bold;height:79px;color:#40ff5e;}\n.normal {font-size:49px;}\n.large {font-size:39px;}\n.medium {font-size:29px;}\n.compact {font-size:22px;}\n.numbers,.words {height:77px;display:flex;flex-direction:row;align-items:center;}\n.col {width:218px;display:flex;flex-direction:column;}\n.second {padding-left:17px;box-sizing:border-box;}\n.line {width:1px;height:48px;background-color:rgba(64,255,94,0.42);}\n.key {font-size:17px;height:26px;color:rgba(64,255,94,0.74);}\n.value {font-weight:bold;color:#40ff5e;}\n.standard {font-size:26px;}\n.tight {font-size:15px;}\n.sub {font-size:20px;color:#40ff5e;}\n.info {font-size:17px;height:42px;padding-top:6px;box-sizing:border-box;}\n.foot {height:47px;display:flex;justify-content:center;flex-direction:column;border-top-width:1px;border-top-style:solid;border-top-color:rgba(64,255,94,0.38);}\n.hint {font-size:17px;color:#40ff5e;}\n")
