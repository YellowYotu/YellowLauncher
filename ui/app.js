'use strict'
const $ = selector => document.querySelector(selector)
const form = $('form'), button = $('#start'), statusLine = $('[role=status]')
const version = $('#version'), ram = $('#ram')
ram.oninput = () => {
  ram.style.setProperty('--fill',100*(ram.value-ram.min)/(ram.max-ram.min)+'%')
  $('output').value = Number(ram.value)/1024 + ' ' + t('gb')
}
ram.oninput()
let loading=false
const authBusy=false, restoring=false
const profileButton=$('#profileButton'), nicknameInput=$('#localNickname')
let localNickname=/^[a-zA-Z0-9_]{3,16}$/.test(prefs.localNickname||'')?prefs.localNickname:'Tester'
nicknameInput.value=localNickname
function refreshAccountLabels(){
  profileButton.textContent=localNickname
  button.classList.remove('login')
  button.textContent=t(!version.length?'retry':'playDemo')
}
function syncControls(){
  $('fieldset').disabled=loading||!version.length
  $('#create').disabled=loading||!version.length
  button.disabled=loading
  profileButton.disabled=loading
  nicknameInput.disabled=loading
  $('#saveNickname').disabled=loading
  refreshAccountLabels()
  render()
}
profileButton.onclick=()=>{
  go('settings')
  $('[data-sub="accounts"]').click()
}
$('#saveNickname').onclick=()=>{
  if(!nicknameInput.reportValidity())return
  localNickname=nicknameInput.value
  prefs.localNickname=localNickname
  savePrefs()
  refreshAccountLabels()
  notice(t('savedNickname'))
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
  if(data.content){showFiles(data.content);return}
  if(data.pinId){pins[data.pinId]=data.pin;fillVersions(version,gameVersion(),!!selected);render();return}
  if(data.update){receiveUpdate(data.update);return}
  if(data.installedId){downloaded.add(data.installedId);fillVersions(version,gameVersion(),!!selected);render()}
  if(data.versions){
    pins=data.pins||{}
    versionCatalog=data.versions
    versionTypes=data.versionTypes||Object.fromEntries(versionCatalog.map(id=>[id,'release']))
    loaderCatalog=data.loaders||{}
    loaderErrors=data.loaderErrors||[]
    updateLoaderOptions()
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
    syncControls()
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
  if((selected?.loader||'vanilla')!=='vanilla'||versionTypes[gameVersion()]!=='release'){
    statusLine.dataset.raw='demoOnly'
    statusLine.textContent=t('demoOnly')
    statusLine.className='error'
    return
  }
  request({action:'play',nickname:localNickname,version:gameVersion(),loader:selected?.loader||'vanilla',ram:+ram.value,instance:selected?.id||'',width:(selected||defaults[gameVersion()])?.width||0,height:(selected||defaults[gameVersion()])?.height||0})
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
  },{once:true})
}
playIntro()
initLauncher()
startWallpapers()
for(const dialog of document.querySelectorAll('dialog')){
  dialog.addEventListener('close',()=>{
    if(!document.querySelector('dialog[open]')&&release&&!staged&&!checking&&state==='available'&&!authBusy){
      offer()
    }
  })
}
request({action:'init'})
