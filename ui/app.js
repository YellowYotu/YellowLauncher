'use strict'
const $ = selector => document.querySelector(selector)
const form = $('form'), button = $(".bar button"), statusLine = $('[role=status]')
const version = $('#version'), ram = $('#ram')
ram.oninput = () => {
  ram.style.setProperty('--fill',100*(ram.value-ram.min)/(ram.max-ram.min)+'%')
  $('output').value = Number(ram.value)/1024 + ' ' + t('gb')
}
ram.oninput()
let onlineName='', loading=false, restoring=true, authBusy=false, reminderShown=false
const loginButton=$('#signIn'), logoutButton=$('#signOut'), device=$('#device')
const loginPrompt=$('#loginPrompt'), profileButton=$('#profileButton'), reminderSetting=$('#loginReminder')
const neverRemind=$('#promptNever')
reminderSetting.checked=prefs.loginReminder!==false
reminderSetting.onchange=()=>{
  prefs.loginReminder=reminderSetting.checked
  savePrefs()
}
function syncControls(){
  const busy=loading||authBusy||restoring
  $('fieldset').disabled=busy||!version.length
  $('#create').disabled=busy||!version.length
  button.disabled=busy
  loginButton.disabled=logoutButton.disabled=profileButton.disabled=busy
  loginButton.hidden=!!onlineName
  logoutButton.hidden=!onlineName
  refreshAccountLabels()
  render()
}
function refreshAccountLabels(){
  profileButton.textContent=onlineName||t('signIn')
  button.textContent=t(!version.length?'retry':onlineName?'play':'signIn')
}
function showAccounts(){
  go('settings')
  $('[data-sub="accounts"]').click()
}
function auth(action){
  if(loading||authBusy||(restoring&&action!=='restore'))return
  authBusy=true
  $('#accountStatus').dataset.t='authWait'
  $('#accountStatus').textContent=t('authWait')
  syncControls()
  post('auth:'+action)
}
function showLoginReminder(){
  if(reminderShown||onlineName||prefs.loginReminder===false||restoring||authBusy||loading)return
  if(document.querySelector('dialog[open]'))return
  reminderShown=true
  neverRemind.checked=false
  loginPrompt.showModal()
}
loginButton.onclick=()=>auth('login')
logoutButton.onclick=()=>auth('logout')
profileButton.onclick=()=>{showAccounts();if(!onlineName)auth('login')}
function dismissLoginReminder(){
  if(neverRemind.checked){
    prefs.loginReminder=false
    reminderSetting.checked=false
    savePrefs()
  }
  loginPrompt.close()
}
$('#promptLogin').onclick=()=>{dismissLoginReminder();showAccounts();auth('login')}
$('#promptLater').onclick=dismissLoginReminder
loginPrompt.oncancel=event=>{event.preventDefault();dismissLoginReminder()}
$('#browserLogin').onclick=()=>post('auth:browser')
function cancelLogin(event){
  event?.preventDefault()
  post('auth:cancel')
  device.close()
}
$('#cancelLogin').onclick=device.oncancel=cancelLogin
function accountReply(data){
  if(data.account==='code'){
    $('#deviceCode').textContent=data.code
    if(!device.open)device.showModal()
    return
  }
  if(device.open)device.close()
  const wasRestoring=restoring
  restoring=false
  authBusy=false
  onlineName=data.account==='online'?data.name||'':''
  const state=data.account==='network'?'authNetwork':data.account
  $('#accountStatus').dataset.t=state
  $('#accountStatus').textContent=t(state)
  syncControls()
  if(wasRestoring)showLoginReminder()
  if(!document.querySelector('dialog[open]')&&release&&state==='available')offer()
}
function request(data){
  if(loading||authBusy)return
  loading=true
  syncControls()
  $('progress').value=0
  statusLine.className=''
  statusLine.dataset.raw=data.action==='init'?'Загрузка версий…':'Подготовка игры…'
  statusLine.textContent=translate(statusLine.dataset.raw)
  post(JSON.stringify(data))
}
window.chrome.webview.addEventListener('message',({data})=>{
  if(data.account){accountReply(data);return}
  if(data.update){receiveUpdate(data.update);return}
  if('wallpaper' in data){receiveWallpaper(data.wallpaper);return}
  if(data.installedId){downloaded.add(data.installedId);render()}
  if(data.versions){
    versionCatalog=data.versions
    versionTypes=data.versionTypes||Object.fromEntries(versionCatalog.map(id=>[id,'release']))
    loaderCatalog=data.loaders||{}
    loaderErrors=data.loaderErrors||[]
    updateLoaderOptions()
    downloaded=new Set(data.installed)
    const profile=data.profile||{}
    selected=installs.find(x=>x.id===profile.instance&&x.version===profile.version)||null
    fillVersions(version,profile.version,!!selected)
    ram.value=selected?.ram||defaults[version.value]?.ram||profile.ram||4096
    ram.oninput()
  }
  statusLine.dataset.raw=data.versions&&loaderErrors.length?'loaderCatalogUnavailable':data.status
  statusLine.textContent=translate(statusLine.dataset.raw)
  statusLine.className=data.error?'error':''
  $('progress').value=data.progress||0
  if(data.done){
    loading=false
    if(data.error&&['authRequired','authFailed','noGame','denied','storage','network'].includes(data.status)){
      onlineName=''
      $('#accountStatus').dataset.t=data.status==='network'?'authNetwork':data.status
      $('#accountStatus').textContent=t($('#accountStatus').dataset.t)
    }
    syncControls()
    if(restoring&&!authBusy)auth('restore')
    document.title='YellowLauncher — '+statusLine.textContent
  }
})
form.onsubmit=event=>{
  event.preventDefault()
  if(button.disabled)return
  if(!version.length){request({action:'init'});return}
  if(selected&&!launchableLoader(selected)){
    statusLine.dataset.raw=selected.loader==='liteloader'?'legacyUnsupported':'incompatibleLoader'
    statusLine.textContent=t(statusLine.dataset.raw)
    statusLine.className='error'
    return
  }
  if(!onlineName){showAccounts();auth('login');return}
  request({action:'play',version:version.value,loader:selected?.loader||'vanilla',ram:+ram.value,instance:selected?.id||'',width:(selected||defaults[version.value])?.width||0,height:(selected||defaults[version.value])?.height||0})
}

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
for(const dialog of document.querySelectorAll('dialog')){
  dialog.addEventListener('close',()=>{
    if(!reminderShown)showLoginReminder()
    if(!document.querySelector('dialog[open]')&&release&&!staged&&!checking&&state==='available'&&!authBusy){
      offer()
    }
  })
}
request({action:'init'})
