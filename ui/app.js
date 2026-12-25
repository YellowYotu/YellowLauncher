'use strict'
const $ = selector => document.querySelector(selector)
const form = $('form'), button = $('#start'), statusLine = $('[role=status]')
const version = $('#version'), ram = $('#ram')
ram.oninput = () => {
  ram.style.setProperty('--fill',100*(ram.value-ram.min)/(ram.max-ram.min)+'%')
  $('output').value = Number(ram.value)/1024 + ' ' + t('gb')
}
ram.oninput()
let gameRunning=false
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
  button.disabled=busy||gameRunning
  $('#getVersion').disabled=busy||gameRunning||!version.length
  loginButton.disabled=logoutButton.disabled=profileButton.disabled=busy
  loginButton.hidden=!!onlineName
  logoutButton.hidden=!onlineName
  refreshAccountLabels()
  render()
}
function refreshAccountLabels(){
  profileButton.textContent=onlineName||t('accounts')
  button.classList.toggle('login',!onlineName&&!!version.length)
  button.textContent=t(gameRunning?'Minecraft запущен':!version.length?'retry':onlineName?'play':'signIn')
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
  window.showSkinProfile(data)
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
  if('defaultSkins' in data){window.receiveDefaults(data.defaultSkins);return}
  if(data.skinResult!==undefined){skinReply(data.skinResult);return}
  if(data.running){gameRunning=true;loading=false;syncControls()}
  if(data.gameClosed){
    gameRunning=false;syncControls()
    if(loading)return
  }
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
  request({action:'play',downloadOnly:event.submitter===$('#getVersion'),version:gameVersion(),loader:selected?.loader||'vanilla',ram:+ram.value,instance:selected?.id||'',width:(selected||defaults[gameVersion()])?.width||0,height:(selected||defaults[gameVersion()])?.height||0})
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

function skinReply(ok){
  loading=false
  syncControls()
  if(ok)window.skinApplied()
  $('#skinMsg').textContent=t(ok?'skinDone':'skinFailed')
}

;(()=>{
 const file=$('#skinFile'),name=$('#skinName'),msg=$('#skinMsg')
 let chosen,items=[]
 try{items=JSON.parse(localStorage.skinLibrary||'[]')}catch{}
 function model(item,canvas=$('#avatar')){
  const ctx=canvas.getContext('2d')
  canvas.width=240;canvas.height=360;ctx.imageSmoothingEnabled=false
  const tex=item.img,w=item.slim?3:4,legacy=tex.height===32
  function block(x,y,width,h,d,u,v,over){
   const X=120+9*x-d*2,Y=24+10*y-x+d
   function face(a,b,c,e,f,g,i,j,m,n,shade,du,dv){
    ctx.setTransform(a,b,c,e,f,g)
    ctx.drawImage(tex,i,j,m,n,0,0,m,n)
    if(over)ctx.drawImage(tex,i+du,j+dv,m,n,0,0,m,n)
    if(shade){ctx.fillStyle=shade;ctx.fillRect(0,0,m,n)}
   }
   const du=over?over[0]-u:0,dv=over?over[1]-v:0
   face(9,-1,4,2,X,Y-2*d,u,v-d,width,d,'#fff1',du,dv)
   face(4,2,0,10,X,Y-2*d,u-d,v,d,h,'#0004',du,dv)
   face(9,-1,0,10,X+4*d,Y,u,v,width,h,null,du,dv)
  }
  block(0,20,4,12,4,legacy?4:20,legacy?20:52,legacy?null:[4,52])
  block(-4,20,4,12,4,4,20,legacy?null:[4,36])
  block(4,8,w,12,4,legacy?44:36,legacy?20:52,legacy?null:[52,52])
  block(-4,8,8,12,4,20,20,legacy?null:[20,36])
  block(-4-w,8,w,12,4,44,20,legacy?null:[44,36])
  block(-4,0,8,8,8,8,8,[40,8])
 }
 const defaults=new Map()
 let current=null, loadingDefaults=false
 function sample(){return defaults.get('steve')}
 function preview(){
  const item=chosen||($('#skinEditor').hidden?current:null)||sample()
  const heading=$('#skinHeading')
  heading.dataset.t=$('#skinEditor').hidden&&current?'currentSkin':'previewSkin'
  heading.textContent=t(heading.dataset.t)
  $('#avatar').hidden=!item
  if(item)model(item)
 }
 function library(){
  chosen=null
  $('#skinEditor').hidden=true;$('#skinLibrary').hidden=false
  msg.textContent='';preview()
 }
 window.showSkinProfile=data=>{
  current=null;library()
  if(!onlineName||!/^https?:\/\/textures\.minecraft\.net\/texture\/[a-f0-9]+$/i.test(data.skin))return
  const player=onlineName,img=new Image()
  img.onload=()=>{
   if(player!==onlineName)return
   current={img,slim:data.slim};preview()
  }
  img.src=data.skin.replace('http:','https:')
 }
 window.loadDefaults=()=>{
  if(loadingDefaults||defaults.size)return
  loadingDefaults=true;$('#skinLoad').textContent=t('skinLoading');post('defaultSkins')
 }
 window.receiveDefaults=async data=>{
  try{
   const list=await Promise.all(['steve','alex','zuri','sunny','noor','makena','kai','efe','ari'].map(async key=>{
    const variants={}
    for(const kind of ['wide','slim']){
     const png='data:image/png;base64,'+btoa(String.fromCharCode(...data[key][kind]))
     variants[kind]={png,img:await fetchSkin(png),slim:kind==='slim',name:key[0].toUpperCase()+key.slice(1)}
    }
    const item=variants[['alex','zuri','sunny','ari'].includes(key)?'slim':'wide']
    return [key,{...item,variants}]
   }))
   for(const [key,item] of list)defaults.set(key,item)
   $('#skinLoad').textContent='';renderLibrary();preview()
  }catch{$('#skinLoad').textContent=t('skinUnavailable')}
  finally{loadingDefaults=false}
 }
 $('#newSkin').onclick=()=>{
  chosen=null;name.value=''
  $('#skinEditor').hidden=false;$('#skinLibrary').hidden=true
  $('#keepSkin').disabled=$('#wearSkin').disabled=true
  preview();msg.textContent='';name.focus()
 }
 $('#cancelSkin').onclick=library
 window.skinApplied=()=>{if(chosen){current=chosen;library()}}
 library()
 function select(item){
  chosen={...item};name.value=item.name
  $('#skinEditor').hidden=false;$('#skinLibrary').hidden=true;preview();msg.textContent=''
  $('#keepSkin').disabled=$('#wearSkin').disabled=false
 }
 $('#keepSkin').disabled=$('#wearSkin').disabled=true
 $('#browseSkin').onclick=()=>file.click()
 file.onchange=async()=>{
  const f=file.files[0];file.value=''
  if(!f)return
  try{
   if(f.type!=='image/png'||f.size>65536)throw Error()
   const img=await createImageBitmap(f)
   if(img.width!==64||![32,64].includes(img.height))throw Error()
   const c=document.createElement('canvas');c.width=64;c.height=img.height
   c.getContext('2d').drawImage(img,0,0)
   const pixels=c.getContext('2d').getImageData(0,0,64,img.height).data
   const transparent=(x,y)=>pixels[4*(64*y+x)+3]===0
   const slim=img.height===64 && [20,24,28,31].every(y=>
    transparent(54,y)&&transparent(55,y)&&!transparent(45,y))
   select({name:f.name.slice(0,-4),png:c.toDataURL(),img,slim})
  }catch{msg.textContent=t('skinInvalid')}
 }
 function save(next){
  try{localStorage.skinLibrary=JSON.stringify(next);items=next;renderLibrary()}
  catch{msg.textContent=t('skinFull')}
 }
 function renderLibrary(){
  const box=$('#wardrobe')
  box.replaceChildren($('#newSkin'))
  for(const item of [...items,...defaults.values()]){
   const tile=document.createElement('div'),b=document.createElement('button'),c=document.createElement('canvas')
   b.append(c,item.name);tile.append(b);box.append(tile)
   b.disabled=true
   Promise.resolve(item.img||fetchSkin(item.png)).then(img=>{
    const skin={...item,img}
    model(skin,c);b.disabled=false;b.onclick=()=>select(skin)
   }).catch(()=>tile.remove())
   if(!item.variants){
    const del=document.createElement('button')
    del.textContent='×';del.title=t('remove')
    del.onclick=()=>save(items.filter(x=>x!==item))
    tile.append(del)
   }
  }
 }
 function bytes(png){return Uint8Array.from(atob(png.split(',')[1]),c=>c.charCodeAt(0))}
 function fetchSkin(png){return createImageBitmap(new Blob([bytes(png)],{type:'image/png'}))}
 function remember(){
  const {png,slim}=chosen
  save([{png,slim,name:name.value.trim()||'Skin'},...items.filter(x=>x.png!==png||x.slim!==slim)])
 }
 $('#keepSkin').onclick=()=>{remember();if(items.some(x=>x.png===chosen.png))library()}
 $('#wearSkin').onclick=()=>{
  if(!onlineName)return showAccounts()
  if(loading||authBusy||restoring||packBusy){msg.textContent=t('mrWait');return}
  msg.textContent='';remember();if(msg.textContent)return
  loading=true;syncControls();msg.textContent=onlineName+'...'
  post(JSON.stringify({action:'skin',png:Array.from(bytes(chosen.png)),slim:chosen.slim,player:onlineName}))
 }
 renderLibrary()
})()
