'use strict'
const $ = selector => document.querySelector(selector)
const form = $('form'), button = $('#start'), statusLine = $('[role=status]')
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
  profileButton.textContent=onlineName||t('accounts')
  button.classList.toggle('login',!onlineName&&!!version.length)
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
profileButton.onclick=showAccounts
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
  statusLine.dataset.raw=data.action==='init'?'Загрузка версий':'Подготовка игры'
  statusLine.textContent=translate(statusLine.dataset.raw)
  post(JSON.stringify(data))
}
window.chrome.webview.addEventListener('message',({data})=>{
  if(data.share||data.shareProgress){sharing.reply(data);return}
  if(data.rinth||data.rinthProgress){modBrowser.reply(data);return}
  if(data.content){showFiles(data.content);return}
  if(data.pinId){pins[data.pinId]=data.pin;fillVersions(version,gameVersion(),!!selected);render();return}
  if(data.account){accountReply(data);return}
  if(data.update){receiveUpdate(data.update);return}
  if(data.installedId){downloaded.add(data.installedId);fillVersions(version,gameVersion(),!!selected);render()}
  if(data.versions){
    pins=data.pins||{}
    versionCatalog=data.versions
    versionTypes=data.versionTypes||Object.fromEntries(versionCatalog.map(id=>[id,'release']))
    loaderCatalog=data.loaders||{}
    loaderErrors=data.loaderErrors||[]
    updateLoaderOptions()
    if(!$('#modBrowser').hidden)setTimeout(()=>modBrowser.show(),0)
    downloaded=new Set(data.installed)
    const profile=data.profile||{}
    recoverInstalls(profile)
    if(data.legacyGame&&!installs.some(x=>x.id==='legacy')){
      const previous=!profile.instance&&versionCatalog.includes(profile.version)?profile.version:[...downloaded][0]||latestRelease()
      installs.push({id:'legacy',name:t('legacyGame'),version:previous,loader:'vanilla',ram:profile.ram||4096})
      localStorage.installs=JSON.stringify(installs)
    }
    selected=installs.find(x=>x.id===profile.instance&&x.version===profile.version)||null
    fillVersions(version,profile.version,!!selected)
    ram.value=selected?.ram||defaults[gameVersion()]?.ram||profile.ram||4096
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
    document.title='YellowLauncher - '+statusLine.textContent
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
  request({action:'play',version:gameVersion(),loader:selected?.loader||'vanilla',ram:+ram.value,instance:selected?.id||'',width:(selected||defaults[gameVersion()])?.width||0,height:(selected||defaults[gameVersion()])?.height||0})
}

document.addEventListener('contextmenu',e=>e.preventDefault())
const menu=$('details'), picker=$('#picture')
let timer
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
function playIntro(){
  const intro=$('#intro')
  if(matchMedia('(prefers-reduced-motion: reduce)').matches ||
     performance.getEntriesByType('navigation')[0]?.type==='reload'){
    intro.remove()
    post('intro:done')
    return
  }
  const finish=()=>{if(intro.open)intro.close()}
  intro.onclick=finish
  intro.onanimationend=e=>{if(e.animationName==='introExit')finish()}
  intro.showModal()
  const fallback=setTimeout(finish,1500)
  intro.addEventListener('close',()=>{
    clearTimeout(fallback)
    intro.remove()
    post('intro:done')
  },{once:true})
}
playIntro()
initLauncher()
startWallpapers()
for(const dialog of document.querySelectorAll('dialog')){
  dialog.addEventListener('close',()=>{
    if(!reminderShown)showLoginReminder()
    if(!document.querySelector('dialog[open]')&&release&&!staged&&!checking&&state==='available'&&!authBusy){
      offer()
    }
  })
}
request({action:'init'})
