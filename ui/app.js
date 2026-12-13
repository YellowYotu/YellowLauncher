'use strict'
const $ = selector => document.querySelector(selector)
const form = $('form'), button = $(".bar button"), statusLine = $('[role=status]')
const nick = $('#nick'), version = $('#version'), ram = $('#ram')
ram.oninput = () => {
  ram.style.setProperty('--fill',100*(ram.value-ram.min)/(ram.max-ram.min)+'%')
  $('output').value = Number(ram.value)/1024 + ' ' + t('gb')
}
ram.oninput()
function request(data) {
  el("#create").disabled=true
  button.disabled = nick.disabled = $('fieldset').disabled = true
  $('progress').value = 0
  statusLine.className = ''
  statusLine.textContent = data.action === 'init' ? 'Загрузка версий…' : 'Подготовка игры…'
  statusLine.dataset.raw=statusLine.textContent
  statusLine.textContent=translate(statusLine.textContent)
  window.chrome.webview.postMessage(JSON.stringify(data))
}
window.chrome.webview.addEventListener('message', ({data}) => {
  if(data.update){receiveUpdate(data.update);return}
  if("wallpaper" in data){receiveWallpaper(data.wallpaper);return}
  if(data.installedId){downloaded.add(data.installedId);render()}
  if(data.versions) {
    for(const id of data.versions) version.add(new Option(id,id))
    downloaded=new Set(data.installed)
    const profile = data.profile
    if(data.versions.includes(profile.version)) version.value = profile.version
    selected=installs.find(x=>x.id===profile.instance&&x.version===profile.version)||null
    nick.value = profile.nick || ''
    ram.value = selected?.ram || defaults[version.value]?.ram || profile.ram || 4096
    ram.oninput()
  }
  statusLine.dataset.raw=data.status
  statusLine.textContent = translate(data.status)
  statusLine.className = data.error ? 'error' : ''
  $('progress').value = data.progress || 0
  if(data.done) {
    nick.disabled = $('fieldset').disabled = !version.length
    button.disabled = false
    el("#create").disabled=!version.length
    render()
    button.textContent = version.length ? t('play') : t('retry')
    document.title = 'YellowLauncher — ' + data.status
  }
})
form.onsubmit = event => {
  event.preventDefault()
  if(button.disabled)return
  if(version.length && !nick.validity.valid){
    statusLine.className="error"
    statusLine.textContent=t("badnick")
    nick.focus()
    return
  }
  request(version.length ? {action:'play',nick:nick.value,version:version.value,ram:+ram.value,instance:selected?.id||'',width:(selected||defaults[version.value])?.width||0,height:(selected||defaults[version.value])?.height||0} : {action:'init'})
}
request({action:'init'})


document.addEventListener('contextmenu',e=>e.preventDefault())
const menu=$('details'), picker=$('#picture')
let active=null, revision=0, pending=0, timer
function notice(text){
  clearTimeout(timer)
  $('#notice').textContent=translate(text)
  timer=setTimeout(()=>$('#notice').textContent='',4500)
}
function storage(write,value){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('YellowWallpaper',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('settings')
    open.onerror=()=>reject(open.error)
    open.onsuccess=()=>{
      const db=open.result
      const tx=db.transaction('settings',write?'readwrite':'readonly')
      const store=tx.objectStore('settings')
      const req=write?store.put(value,'background'):store.get('background')
      tx.oncomplete=()=>{db.close();resolve(req.result)}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  })
}
function mark(mode){
  active=mode
  for(const item of menu.querySelectorAll('button'))
    item.setAttribute('aria-pressed',String(item.id===mode))
}
async function apply(mode,file,src,id,save=true){
  const next=new Image()
  const url=file?URL.createObjectURL(file):src
  try{
    if(url){
      next.src=url
      await next.decode()
    }
    if(id!==revision)return
    const previous=$('#wall')
    next.id='wall'
    next.alt=''
    next.hidden=!url
    next.draggable=false
    previous.replaceWith(next)
    if(previous.src.startsWith('blob:'))URL.revokeObjectURL(previous.src)
    mark(mode)
    notice('')
    if(save)await storage(true,{mode,file}).catch(()=>notice('Фон не удалось сохранить'))
  }catch{
    if(id===revision)notice('Не удалось открыть изображение')
  }finally{
    if(file&&!next.isConnected)URL.revokeObjectURL(url)
  }
}
function official(){
  pending=++revision
  notice('Загрузка Deep Freeze…')
  window.chrome.webview.postMessage('wallpaper')
}
function receiveWallpaper(path){
  if(pending!==revision)return
  if(!path){notice('Deep Freeze недоступен. Попробуйте позже.');return}
  const url=new URL('file:///')
  url.pathname='/'+path
  apply('official',null,url.href,pending)
}
menu.onclick=e=>{if(e.target.matches('button'))menu.open=false}
document.addEventListener('click',e=>{if(!menu.contains(e.target))menu.open=false})
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.open=false})
$('#official').onclick=official
$('#custom').onclick=()=>picker.click()
picker.onchange=()=>{
  const file=picker.files[0]
  picker.value=''
  if(!file)return
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))return notice('Выберите JPG, PNG или WebP')
  apply('custom',file,null,++revision)
}
mark(active)
storage(false).catch(()=>null).then(saved=>{
  if(revision)return
  if(saved?.mode==='custom'&&saved.file)apply('custom',saved.file,null,++revision,false)
  else official()
})


initLauncher()
