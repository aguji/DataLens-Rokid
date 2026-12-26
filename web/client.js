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
