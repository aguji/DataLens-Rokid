// Browser approximation for the limited set of Ink bindings used in report.template.
function mount(page,layout,css){
  const style=document.createElement('style')
  style.textContent=css
  document.head.append(style)
  const surface=document.getElementById('surface')
  const template=document.createElement('template')
  template.innerHTML=layout.trim()
  function value(expr){
    const s=expr.trim()
    const choice=s.match(/^(\w+) \? '(\w+)' : '(\w+)'$/)
    if(choice)return page.data[choice[1]]?choice[2]:choice[3]
    if(s.startsWith('!'))return !page.data[s.slice(1)]
    if(s.includes(' || '))return s.split(' || ').map(value).find(Boolean)||''
    return page.data[s]??''
  }
  const bind=str=>str.replace(/\{\{(.*?)\}\}/g,(_,e)=>value(e))
  function draw(){
    const content=template.content.cloneNode(true)
    for(const node of content.querySelectorAll('view,text')){
      const condition=node.getAttribute('ink:if')
      if(condition&&!value(condition.slice(2,-2))){node.remove();continue}
      node.className=bind(node.className)
      if(node.localName==='text')node.textContent=bind(node.textContent)
    }
    surface.replaceChildren(content)
  }
  function resize(){
    const scale=Math.min(1,(document.getElementById('deviceFrame').clientWidth-6)/480)
    Object.assign(document.getElementById('viewport').style,{width:480*scale+'px',height:352*scale+'px'})
    surface.style.transform='scale('+scale+')'
  }
  page.setData=patch=>{Object.assign(page.data,patch);draw()}
  window.glasses=page
  const buttons=document.querySelectorAll('[data-key]')
  for(const button of buttons)button.onclick=()=>page.onKeyDown({code:button.dataset.key,preventDefault(){}})
  document.addEventListener('keydown',event=>{
    if([...buttons].some(el=>el.dataset.key===event.code)){
      event.preventDefault()
      page.onKeyDown(event)
    }
  })
  window.addEventListener('resize',resize)
  window.addEventListener('pagehide',()=>page.onHide())
  window.addEventListener('pageshow',e=>{if(e.persisted)page.onShow()})
  draw();resize();page.onShow()
}
