function setupVoice(api){
  const el=id=>document.getElementById(id)
  const say=text=>{el('speechStatus').textContent=text}
  const question=el('utterance')
  let recording=null
  function controls(on){
    el('stopAudio').hidden=el('discard').hidden=!on
    el('speak').hidden=on
    el('relaySend').disabled=question.disabled=on
  }
  async function finish(save){
    const rec=recording
    if(!rec)return
    recording=null
    clearTimeout(rec.timeout)
    if(rec.stream)rec.stream.getTracks().forEach(t=>t.stop())
    if(rec.processor)rec.processor.disconnect()
    if(rec.ctx)rec.ctx.close().catch(()=>{})
    controls(false)
    if(!save){say('已放弃录音');return}
    el('relaySend').disabled=el('speak').disabled=question.disabled=true
    say('正在识别…')
    try{
      let bytes=''
      const audio=new Uint8Array(rec.samples.buffer,0,rec.count*2)
      for(let i=0;i<audio.length;i+=4096)bytes+=String.fromCharCode(...audio.subarray(i,i+4096))
      const data=await api('/speech',{pcm:btoa(bytes)})
      question.value=data.text
      say('请核对门店和指标，确认后再发送。')
    }catch(e){say(e.message)}
    finally{el('relaySend').disabled=el('speak').disabled=question.disabled=false}
  }
  el('speak').onclick=async()=>{
    if(!window.isSecureContext || !navigator.mediaDevices){
      say('录音需要本机 localhost 或 HTTPS。可使用输入法语音转文字。')
      return
    }
    const rec={samples:new Int16Array(80000),count:0}
    recording=rec
    controls(true)
    el('relayNote').textContent=''
    question.value=''
    say('等待麦克风授权…')
    try{
      rec.ctx=new AudioContext({sampleRate:16000})
      await rec.ctx.resume()
      if(recording!==rec)return
      const stream=await navigator.mediaDevices.getUserMedia({audio:true})
      if(recording!==rec){stream.getTracks().forEach(t=>t.stop());return}
      rec.stream=stream
      const input=rec.ctx.createMediaStreamSource(stream)
      const processor=rec.processor=rec.ctx.createScriptProcessor(2048,1,1)
      processor.onaudioprocess=e=>{
        if(recording!==rec)return
        const frame=e.inputBuffer.getChannelData(0)
        for(let i=0;i<frame.length && rec.count<80000;i++)
          rec.samples[rec.count++]=Math.round(Math.max(-1,Math.min(1,frame[i]))*32767)
      }
      input.connect(processor)
      processor.connect(rec.ctx.destination)
      say('正在录音，请说门店和指标…')
      rec.timeout=setTimeout(()=>finish(true),5000)
    }catch(e){
      if(recording===rec){finish(false);say('麦克风不可用，请检查权限或手动输入。')}
    }
  }
  el('discard').onclick=()=>finish(false)
  el('stopAudio').onclick=()=>finish(true)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finish(false)})
  window.addEventListener('pagehide',()=>finish(false))
  el('relaySend').onclick=async()=>{
    el('relaySend').disabled=true
    try{
      await api('/phone/question',{text:question.value.trim()})
      el('relayNote').textContent='已发送，请在眼镜查数或追问页后滑接收。60 秒内有效。'
      question.value=''
    }catch(e){el('relayNote').textContent=e.message}
    finally{el('relaySend').disabled=false}
  }
}
