'use strict'
Object.assign(words,{
  mods:'Моды|Моди|Mods',
  shaderpacks:'Шейдеры|Шейдери|Shaders',
  texturepacks:'Текстурпаки|Текстурпаки|Texture packs',
  resourcepacks:'Ресурспаки|Ресурспаки|Resource packs',
  datapacks:'Датапаки|Датапаки|Data packs',
  modsHint:'JAR. Добавляйте только проверенные моды для своего загрузчика.|JAR. Додавайте лише перевірені моди для свого завантажувача.|JAR. Only add trusted mods for your loader.',
  shaderpacksHint:'ZIP. Нужна поддержка шейдеров в игре. Выберите шейдер в настройках игры.|ZIP. Потрібна підтримка шейдерів. Виберіть шейдер у грі.|ZIP. Requires shader support. Select the shader in game.',
  texturepacksHint:'Добавьте ZIP и выберите текстурпак в игре.|Додайте ZIP і виберіть текстурпак у грі.|Add a ZIP and select the texture pack in game.',
  resourcepacksHint:'ZIP. Выберите доступный пакет в настройках игры.|ZIP. Виберіть доступний пакет у налаштуваннях гри.|ZIP. Select the available pack in game settings.',
  datapacksHint:'ZIP. Изменения касаются только выбранного мира.|ZIP. Зміни лише для вибраного світу.|ZIP. Changes apply only to the selected world.',
  addFile:'Добавить файл|Додати файл|Add file',
  reloadFiles:'Обновить|Оновити|Refresh',
  closePacks:'Закрыть|Закрити|Close',
  noFiles:'Здесь пока нет файлов|Файлів ще немає|No files yet',
  noWorlds:'Сначала создайте мир в этой установке.|Спочатку створіть світ у цій інсталяції.|Create a world in this installation first.',
  fileError:'Проверьте файл и доступ к папке.|Перевірте файл і доступ до теки.|Check the file and folder permissions.',
  fileExists:'Файл с таким именем уже есть.|Файл з такою назвою вже існує.|A file with this name already exists.',
  fileOn:'Включить|Увімкнути|Enable',
  fileOff:'Отключить|Вимкнути|Disable',
  fileDelete:'Удалить файл с диска|Видалити файл з диска|Delete file from disk'
})
let packTarget,packKind,packBusy=false
function packKinds(x){
  const id=x.version||''
  const release=/^(\d+)\.(\d+)/.exec(id)
  const snapshot=/^(\d\d)w(\d\d)/.exec(id)
  function supports(minor,first){
    if(release)return +release[1]>1||(+release[1]===1&&+release[2]>=minor)
    if(snapshot)return id>=first
    const index=versionCatalog.indexOf(id)
    return index>=0&&index<=versionCatalog.indexOf(first)
  }
  const kinds=[]
  const modded=['forge','neoforge','fabric','quilt'].includes(x.loader)
  if(modded)kinds.push('mods','shaderpacks')
  if(supports(6,'13w24a'))kinds.push('resourcepacks')
  else if(release||snapshot||/^b\d/.test(id)||/^a1\.2\.[2-6]/.test(id))kinds.push('texturepacks')
  if(supports(13,'17w43a'))kinds.push('datapacks')
  return kinds
}
function openPacks(x){
  const kinds=packKinds(x)
  if(!kinds.length)return
  packTarget=x
  $('#packTitle').textContent=x.name+' / '+x.version+' '+loaderLabel(x)
  $('#packTabs').replaceChildren()
  for(const kind of kinds){
    const b=document.createElement('button')
    b.textContent=t(kind)
    b.onclick=()=>loadCategory(kind)
    b.dataset.kind=kind
    $('#packTabs').append(b)
  }
  $('#packs').showModal()
  $('#packs').oncancel=e=>{if(packBusy)e.preventDefault()}
  $('#packClose').onclick=()=>$('#packs').close()
  $('#packWorld').onchange=()=>fileRequest('list')
  $('#packAdd').onclick=()=>fileRequest('add')
  $('#packOpen').onclick=()=>fileRequest('open')
  $('#packReload').onclick=()=>fileRequest('list')
  loadCategory(kinds[0])
}
function loadCategory(kind){
  packKind=kind
  $('#packWorld').replaceChildren()
  $('#packWorld').hidden=true
  $('#packHint').textContent=t(kind+'Hint')
  for(const b of all('#packTabs button'))b.classList.toggle('gold',b.dataset.kind===kind)
  fileRequest('list')
}
function fileRequest(op,item={}){
  if(packBusy)return
  packBusy=true
  $('#packError').textContent=''
  if(op==='list')$('#packItems').replaceChildren()
  for(const b of all('#packs button,#packWorld'))b.disabled=true
  post(JSON.stringify({action:'content',op,kind:packKind,world:$('#packWorld').value,
    instance:packTarget.id||'',version:packTarget.version,...item}))
}
function showFiles(data){
  packBusy=false
  for(const b of all('#packs button,#packWorld'))b.disabled=false
  if(data.error){
    $('#packError').textContent=t(data.error)
    return
  }
  const world=$('#packWorld'),list=$('#packItems')
  world.replaceChildren(...data.worlds.map(w=>new Option(w,w)))
  world.hidden=!data.worlds.length
  world.value=data.world||''
  const empty=packKind==='datapacks'&&!world.value
  $('#packAdd').disabled=$('#packOpen').disabled=empty
  list.textContent=empty?t('noWorlds'):data.items.length?'':t('noFiles')
  for(const item of data.items.sort((a,b)=>a.name.localeCompare(b.name))){
    const line=document.createElement('div'),name=document.createElement('span')
    name.textContent=item.name
    if(!item.enabled)name.className='inactive'
    line.append(name)
    function buttonFor(key,click){
      const b=document.createElement('button')
      b.textContent=t(key);b.onclick=click;line.append(b)
    }
    buttonFor(item.enabled?'fileOff':'fileOn',()=>fileRequest('toggle',item))
    buttonFor('remove',()=>confirmAction(t('fileDelete'),item.name,()=>fileRequest('remove',item)))
    list.append(line)
  }
}

Object.assign(words,{
 mrTarget:'Сборка|Збірка|Instance',mrCreate:'Создать сборку|Створити збірку|Create instance',
 mrPick:'Выберите сборку|Виберіть збірку|Choose an instance',
 mrHelp:'Выберите или создайте сборку с Fabric, Forge, NeoForge или Quilt.|Виберіть або створіть збірку з Fabric, Forge, NeoForge або Quilt.|Choose or create a Fabric, Forge, NeoForge or Quilt instance.',
 mrInstalled:'Установленные моды|Встановлені моди|Installed mods',mrAdd:'Добавить мод|Додати мод|Add mod',
 mrVersion:'Версия мода|Версія мода|Mod version',mrMore:'Показать ещё|Показати ще|Show more',
 mrAll:'Все категории|Усі категорії|All categories',mrHits:'Найдено|Знайдено|Results',
 mrFetching:'Загрузка…|Завантаження…|Loading…',mrError:'Не удалось загрузить данные Modrinth. Повторите поиск.|Не вдалося завантажити дані Modrinth. Повторіть пошук.|Could not load Modrinth. Try again.',
 mrNone:'Нет совместимых версий|Немає сумісних версій|No compatible versions',
 mrDeps:'Обязательные зависимости|Обов’язкові залежності|Required dependencies',
 mrConflict:'Другая версия уже есть. Проверьте установленные моды.|Інша версія вже є. Перевірте встановлені моди.|Another version exists. Check installed mods.',
 mrFail:'Не удалось установить мод. Проверьте подключение и папку сборки.|Не вдалося встановити мод. Перевірте з’єднання й теку збірки.|Installation failed. Check the connection and instance directory.',
 mrDone:'Установлено|Встановлено|Installed',mrWait:'Дождитесь завершения текущей операции.|Зачекайте завершення операції.|Wait for the current operation to finish.',
 mrBadDeps:'Не удалось подобрать совместимые зависимости.|Не вдалося підібрати сумісні залежності.|Could not resolve compatible dependencies.',
 mrCategory:'Категория|Категорія|Category',mrDownloads:'Загрузки|Завантаження|Downloads'
})
Object.assign(words,{
 favList:'Избранное|Обране|Favorites',favAdd:'В избранное|До обраного|Add to favorites',
 favRemove:'Убрать из избранного|Вилучити з обраного|Remove from favorites',
 favEmpty:'Нажмите на звезду рядом с модом в каталоге.|Натисніть на зірку біля мода в каталозі.|Select the star next to a mod in the catalog.',
 favSearch:'Поиск в избранном|Пошук в обраному|Search favorites',
 favFail:'Не удалось сохранить избранное|Не вдалося зберегти обране|Could not save favorites'
})
const modBrowser=(()=>{
  const node=id=>document.getElementById('mr'+id)
  const target=node('Instance'),query=node('Query'),category=node('Category'),sort=node('Sort')
  const dialog=node('Dialog'),versions=node('Versions'),add=node('Install'),plan=node('Plan')
  let active,searchAbort,planAbort,files=[],busy=false,timer
  function options(select,entries){
    const value=select.value,lang=['ru','uk','en'].indexOf(prefs.lang||'ru')
    select.replaceChildren(...Object.entries(entries).map(([k,v])=>new Option(v.split('|')[lang]||v,k)))
    if(Object.hasOwn(entries,value))select.value=value
  }
  function show(id=target.value){
    target.replaceChildren(new Option(t('mrPick'),''))
    for(const x of installs)if(x.id&&packKinds(x).includes('mods'))
      target.add(new Option(x.name+' / '+x.version+' '+loaderLabel(x),x.id))
    target.value=id
    if(!target.value)target.value=''
    node('Create').disabled=!['fabric','forge','neoforge','quilt'].some(l=>loaderCatalog[l]?.length)
    query.placeholder=t('search')
    category.setAttribute('aria-label',t('mrCategory'))
    sort.setAttribute('aria-label',t('sort'))
    options(category,{'':t('mrAll'),optimization:'Оптимизация|Оптимізація|Optimization',adventure:'Приключения|Пригоди|Adventure',decoration:'Декор|Декор|Decoration',equipment:'Снаряжение|Спорядження|Equipment',food:'Еда|Їжа|Food',magic:'Магия|Магія|Magic',mobs:'Мобы|Моби|Mobs',technology:'Техника|Техніка|Technology',utility:'Утилиты|Утиліти|Utility',worldgen:'Генерация мира|Генерація світу|World generation',library:'Библиотеки|Бібліотеки|Libraries'})
    options(sort,{relevance:'По релевантности|За релевантністю|Relevance',downloads:t('mrDownloads'),updated:'Недавно обновлены|Нещодавно оновлені|Recently updated',newest:'Новые|Нові|Newest',follows:'Популярные|Популярні|Most followed'})
    select()
  }
  let favorites=false
  const saved=new Map()
  try{
    for(const h of JSON.parse(localStorage.modFavorites||'[]'))
      if(h?.title&&/^[a-zA-Z0-9]+$/.test(h.project_id))saved.set(h.project_id,h)
  }catch{}
  function showSaved(){
    const input=node('SavedQuery')
    input.placeholder=t('favSearch')
    const term=input.value.trim().toLowerCase()
    const hits=Array.from(saved.values()).reverse().filter(h=>(h.title+' '+h.author).toLowerCase().includes(term))
    node('SavedStatus').textContent=saved.size?t('mrHits')+' '+hits.length:t('favEmpty')
    node('SavedList').replaceChildren(...hits.map(card))
  }
  node('SavedQuery').oninput=showSaved
  node('Favorites').onclick=()=>{favorites=true;select()}
  node('Browse').onclick=()=>{favorites=false;select()}
  function starFor(hit){
    const star=make('button','','mrStar')
    function sync(){
      const on=saved.has(hit.project_id)
      star.setAttribute('aria-pressed',String(on))
      star.title=t(on?'favRemove':'favAdd')
      star.setAttribute('aria-label',star.title+' '+hit.title)
    }
    sync()
    star.onclick=()=>{
      const {project_id,title,author,description,icon_url,downloads}=hit
      const next=new Map(saved)
      if(next.has(project_id))next.delete(project_id)
      else next.set(project_id,{project_id,title,author,description,icon_url,downloads})
      try{localStorage.modFavorites=JSON.stringify([...next.values()])}
      catch{node(favorites?'SavedStatus':'Message').textContent=t('favFail');return}
      saved.clear()
      next.forEach((v,k)=>saved.set(k,v))
      sync()
      if(favorites)showSaved()
    }
    return star
  }
  function select(){
    searchAbort?.abort()
    clearTimeout(timer)
    active=installs.find(x=>x.id===target.value&&packKinds(x).includes('mods'))
    node('Catalog').hidden=node('Installed').hidden=node('Share').hidden=node('Updates').hidden=!active
    node('Help').hidden=!!active
    if(!active)node('Results').replaceChildren()
    node('Favorites').setAttribute('aria-pressed',String(favorites))
    node('Browse').setAttribute('aria-pressed',String(!favorites))
    node('Saved').hidden=!favorites
    node('Catalog').hidden=favorites||!active
    if(favorites)showSaved()
    else if(active)search()
  }
  node('Share').onclick=()=>sharing.share(active)
  node('Enter').onclick=()=>sharing.enter()
  node('Updates').onclick=()=>sharing.updates(active)
  target.onchange=select
  node('Installed').onclick=()=>{if(loading||authBusy||restoring)node(favorites?'SavedStatus':'Message').textContent=t('mrWait');else openPacks(active)}
  node('Create').onclick=()=>{
    edit(null)
    const loader=el('#il')
    loader.querySelector('[value=vanilla]').disabled=true
    loader.querySelector('[value=liteloader]').disabled=true
    loader.value=['fabric','neoforge','forge','quilt'].find(l=>loaderCatalog[l]?.length)
    filterEditorVersions(gameVersion())
    el('#editor').addEventListener('close',updateLoaderOptions,{once:true})
  }
  async function api(path,params,signal){
    const res=await fetch('https://api.modrinth.com/v2/'+path+'?'+new URLSearchParams(params),{
      signal:AbortSignal.any([signal,AbortSignal.timeout(20000)]),credentials:'omit',referrerPolicy:'no-referrer'})
    if(!res.ok)throw Error('Modrinth '+res.status)
    return res.json()
  }
  function make(tag,text,cls=''){
    const n=document.createElement(tag)
    n.className=cls
    if(text)n.textContent=text
    return n
  }
  function card(hit){
    const row=make('article','','mrCard'),body=make('div','','mrBody'),buttons=make('div','','mrButtons')
    const icon=make('img'),fallback=make('span',hit.title[0],'mrIcon')
    icon.alt='';icon.loading='lazy';icon.onerror=()=>icon.replaceWith(fallback)
    if(hit.icon_url?.startsWith('https://cdn.modrinth.com/')){icon.src=hit.icon_url;row.append(icon)}
    else row.append(fallback)
    body.append(make('strong',hit.title),make('small',hit.author+' / '+t('mrDownloads')+' '+hit.downloads.toLocaleString()),make('p',hit.description))
    const choose=make('button',t('mrAdd'),'gold'),link=make('button','Modrinth','mrLink')
    choose.disabled=!active
    choose.onclick=()=>chooseVersion(hit)
    const title=body.querySelector('strong')
    const details=make('button',hit.title,'mrDetails')
    details.onclick=()=>active?chooseVersion(hit):link.click()
    title.replaceWith(details)
    link.onclick=()=>post('rinthLink:'+hit.project_id)
    buttons.append(choose,link);row.append(body,starFor(hit),buttons)
    return row
  }
  async function search(offset=0){
    clearTimeout(timer)
    searchAbort?.abort()
    if(!active)return
    searchAbort=new AbortController()
    const {signal}=searchAbort,results=node('Results'),message=node('Message'),more=node('More')
    const facets=[['project_type:mod'],['versions:'+active.version],['categories:'+active.loader]]
    if(category.value)facets.push(['categories:'+category.value])
    if(!offset)results.replaceChildren()
    more.hidden=true
    message.textContent=t('mrFetching')
    try{
      const data=await api('search',{query:query.value.trim(),facets:JSON.stringify(facets),index:sort.value,limit:12,offset},signal)
      if(signal.aborted)return
      results.append(...data.hits.map(card))
      message.textContent=t('mrHits')+' '+data.total_hits
      const next=offset+data.hits.length
      more.hidden=!data.hits.length||next>=data.total_hits
      more.onclick=()=>search(next)
    }catch{if(!signal.aborted)message.textContent=t('mrError')}
  }
  node('Filters').onsubmit=e=>{e.preventDefault();search()}
  category.onchange=sort.onchange=()=>search()
  query.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>search(),400)}
  function compatibleVersions(project,signal){
    return api('project/'+encodeURIComponent(project)+'/version',{
      loaders:JSON.stringify([active.loader]),game_versions:JSON.stringify([active.version])},signal)
  }
  function matches(v){
    return v?.loaders.includes(active.loader)&&v.game_versions.includes(active.version)&&
      (v.files.find(f=>f.primary)||v.files[0])?.filename.toLowerCase().endsWith('.jar')
  }
  const latest=list=>list.find(v=>v.version_type==='release')||list[0]
  async function prepare(root){
    planAbort?.abort()
    planAbort=new AbortController()
    const {signal}=planAbort,found=new Map()
    add.disabled=true;plan.textContent=t('mrFetching')
    async function resolve(v){
      if(!matches(v)||found.size>=32)throw Error()
      found.set(v.project_id,v)
      for(const dep of v.dependencies.filter(x=>x.dependency_type==='required')){
        if(signal.aborted)throw Error()
        if(dep.project_id&&found.has(dep.project_id)){
          if(dep.version_id&&found.get(dep.project_id).id!==dep.version_id)throw Error()
          continue
        }
        if(!dep.project_id&&!dep.version_id)throw Error()
        const child=dep.version_id?await api('version/'+encodeURIComponent(dep.version_id),{},signal):
          latest((await compatibleVersions(dep.project_id,signal)).filter(matches))
        if(found.has(child.project_id)){
          if(child.id!==found.get(child.project_id).id)throw Error()
        }else await resolve(child)
      }
    }
    try{
      await resolve(root)
      if(signal.aborted)return
      files=Array.from(found.values(),v=>({project:v.project_id,id:v.id}))
      const names=Array.from(found.values(),v=>(v.files.find(f=>f.primary)||v.files[0]).filename)
      plan.textContent=names.shift()+(names.length?'\n'+t('mrDeps')+'\n'+names.join('\n'):'')
      add.disabled=false
    }catch{if(!signal.aborted)plan.textContent=t('mrBadDeps')}
  }
  async function chooseVersion(hit){
    node('Title').textContent=hit.title
    node('Destination').textContent=target.selectedOptions[0].textContent
    versions.replaceChildren();versions.disabled=add.disabled=true;plan.textContent=t('mrFetching')
    dialog.showModal()
    planAbort=new AbortController()
    const {signal}=planAbort
    try{
      const list=(await compatibleVersions(hit.project_id,signal)).filter(matches)
      if(signal.aborted)return
      if(!list.length){plan.textContent=t('mrNone');return}
      versions.replaceChildren(...list.map(v=>new Option(v.version_number+' / '+v.version_type+' / '+v.date_published.slice(0,10),v.id)))
      versions.value=latest(list).id;versions.disabled=false
      versions.onchange=()=>prepare(list[versions.selectedIndex])
      versions.onchange()
    }catch{if(!signal.aborted)plan.textContent=t('mrError')}
  }
  node('Cancel').onclick=()=>dialog.close()
  dialog.oncancel=e=>{if(busy)e.preventDefault()}
  dialog.onclose=()=>planAbort?.abort()
  add.onclick=()=>{
    if(loading||authBusy||restoring||packBusy){plan.textContent=t('mrWait');return}
    busy=add.disabled=versions.disabled=node('Cancel').disabled=true
    plan.textContent=t('loading')
    post(JSON.stringify({action:'modrinth',instance:active.id,version:active.version,loader:active.loader,files}))
  }
  function reply(data){
    if(data.rinthProgress){plan.textContent=t('loading')+' '+data.rinthProgress+' / '+files.length;return}
    busy=node('Cancel').disabled=versions.disabled=false
    plan.textContent=t(data.rinth)
    add.disabled=data.rinth==='mrDone'
    if(add.disabled)plan.textContent+=' / '+versions.selectedOptions[0].textContent
  }
  return {show,reply}
})()

Object.assign(words,{
 sharePack:'Поделиться|Поділитися|Share',
 importPack:'Ввести код|Ввести код|Enter code',
 exportPack:'Экспорт .mrpack|Експорт .mrpack|Export .mrpack',
 checkMods:'Обновления модов|Оновлення модів|Mod updates',
 updateMod:'Обновить|Оновити|Update',updateMods:'Обновить все|Оновити всі|Update all',
 copyPack:'Скопировать код|Скопіювати код|Copy code',copiedPack:'Код скопирован|Код скопійовано|Code copied',
 packSummary:'В коде только включённые моды. Миры и настройки останутся у вас.|У коді лише увімкнені моди. Світи та налаштування залишаться у вас.|Only enabled mods are shared. Worlds and settings stay private.',
 enterPack:'Вставьте код YellowLauncher. Сначала покажем список модов.|Вставте код YellowLauncher, щоб побачити список модів.|Paste a YellowLauncher code to preview the mods.',
 reviewPack:'Проверить код|Перевірити код|Preview',
 importNow:'Создать и скачать|Створити й завантажити|Create and download',
 shareUnknown:'Не найдены на Modrinth|Не знайдено на Modrinth|Not found on Modrinth',
 shareBlocked:'Нельзя точно перенести эти файлы|Неможливо точно перенести ці файли|Cannot transfer these files exactly',
 shareError:'Операция не удалась. Проверьте сеть и доступ к файлам.|Перевірте мережу та доступ до файлів.|Operation failed. Check network and file access.',
 invalidPack:'Код повреждён или сборка несовместима.|Код пошкоджено або збірка несумісна.|Invalid code or incompatible instance.',
 packSaved:'Файл сохранён|Файл збережено|File saved',
 modsCurrent:'Нет обновлений для распознанных включённых модов.|Немає оновлень для розпізнаних увімкнених модів.|No updates for recognized enabled mods.',
 modsFound:'Доступно обновлений|Доступно оновлень|Updates available',
 backupMods:'Старые файлы останутся в .yellow-backups внутри сборки.|Старі файли залишаться в .yellow-backups у збірці.|Old files are kept under .yellow-backups in the instance.',
 shareEmpty:'Нет включённых модов.|Немає увімкнених модів.|No enabled mods.',
 shareInstall:'Установятся в новую сборку. Используйте только проверенные моды.|Буде створено нову збірку. Використовуйте лише перевірені моди.|A new instance will be created. Only install trusted mods.'
})
const sharing=(()=>{
  const ui=id=>el('#share'+id)
  const dialog=ui('Dialog'),info=ui('Info'),list=ui('Files'),code=ui('Code'),action=ui('Action'),save=ui('Export')
  let pending,locked=false,total=0
  function native(op,x,extra={}){
    return new Promise((resolve,reject)=>{
      if(pending||loading||restoring||authBusy||packBusy)return reject(Error('mrWait'))
      pending={resolve,reject}
      total=extra.files?.length||0
      post(JSON.stringify({action:'share',op,instance:x.id,loader:x.loader,version:x.version,...extra}))
    })
  }
  function reply(data){
    if(data.shareProgress){info.textContent=t('loading')+' '+data.shareProgress+' / '+total;return}
    if(!pending)return
    const job=pending;pending=null
    if(data.share.error)job.reject(Error('shareError'))
    else job.resolve(data.share)
  }
  async function run(fn){
    if(locked)return
    locked=true
    ui('Close').disabled=true
    info.textContent=t('mrFetching')
    try{await fn()}catch(e){info.textContent=t(['mrWait','invalidPack','mrBadDeps'].includes(e.message)?e.message:'shareError')}
    finally{locked=false;ui('Close').disabled=false}
  }
  function start(title,x){
    ui('Title').textContent=t(title)
    ui('Target').textContent=x?x.name+' / '+x.version+' '+loaderLabel(x):''
    code.hidden=action.hidden=save.hidden=true
    code.value='';list.replaceChildren();info.textContent=''
    dialog.showModal()
  }
  ui('Close').onclick=()=>dialog.close()
  dialog.oncancel=e=>{if(locked)e.preventDefault()}
  function primary(label,fn){
    action.hidden=false;action.textContent=t(label);action.onclick=()=>run(fn)
  }
  function line(text){
    const div=document.createElement('div'),span=document.createElement('span')
    span.textContent=text;div.append(span);list.append(div);return div
  }
  const assert=ok=>{if(!ok)throw Error('invalidPack')}
  const jar=v=>v.files.find(f=>f.primary)||v.files[0]
  const file=(v,hash)=>v.files.find(f=>f.hashes.sha1===hash)
  const fits=(v,x)=>v?.game_versions.includes(x.version)&&v.loaders.includes(x.loader)
  async function lookup(hashes,x,updates=false){
    const found={}
    for(let i=0;i<hashes.length;i+=80){
      const body={hashes:hashes.slice(i,i+80),algorithm:'sha1'}
      if(updates)Object.assign(body,{loaders:[x.loader],game_versions:[x.version]})
      const res=await fetch('https://api.modrinth.com/v2/version_files'+(updates?'/update':''),{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)})
      if(!res.ok)throw Error()
      Object.assign(found,await res.json())
    }
    return found
  }
  // Compact, self-contained code. Each SHA-1 occupies 20 bytes.
  function encode(x,pin,hashes){
    const bytes=hashes.join('').match(/../g).map(pair=>parseInt(pair,16))
    const base64=btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
    return ['YL1',x.version,x.loader,pin,base64].join(':')
  }
  function decode(text){
    const parts=text.replace(/\s/g,'').split(':')
    const [prefix,version,loader,pin,payload]=parts
    assert(prefix==='YL1'&&parts.length===5&&['fabric','forge','neoforge','quilt'].includes(loader))
    assert(versionCatalog.includes(version)&&compatible(loader,version)&&/^[a-zA-Z0-9][a-zA-Z0-9+_.-]{0,99}$/.test(pin))
    assert(/^[a-zA-Z0-9_-]+$/.test(payload)&&payload.length<=26667&&payload.length%4!==1)
    const bytes=atob(payload.replaceAll('-','+').replaceAll('_','/'))
    assert(bytes.length%20===0)
    const hashes=Array.from(bytes,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('').match(/.{40}/g)
    assert(new Set(hashes).size===hashes.length)
    return {version,loader,pin,hashes}
  }
  function indexFor(x,pin,files){
    const loader={fabric:'fabric-loader',quilt:'quilt-loader',forge:'forge',neoforge:'neoforge'}[x.loader]
    return {formatVersion:1,game:'minecraft',versionId:'1.0.0',name:x.name||x.version,
      dependencies:{minecraft:x.version,[loader]:pin},
      files:files.map(f=>({path:'mods/'+f.filename,hashes:{sha1:f.hashes.sha1,sha512:f.hashes.sha512},
        downloads:[f.url],fileSize:f.size}))}
  }
  function share(x){
    start('sharePack',x)
    run(async()=>{
      const {files,pin}=await native('scan',x,{pinNeeded:true})
      if(!files.length){info.textContent=t('shareEmpty');return}
      pins[x.id]={minecraft:x.version,type:x.loader,version:pin}
      ui('Target').textContent=x.name+' / '+x.version+' '+loaderLabel(x)
      assert(files.length<=1000)
      const hashes=files.map(f=>f.hash),map=await lookup(hashes,x),seen=new Set(),bad=[],entries=[]
      for(const f of files){
        const v=map[f.hash],asset=v&&file(v,f.hash)
        if(!fits(v,x)||!asset||seen.has(v.project_id)||!asset.filename.toLowerCase().endsWith('.jar')||
          /[\\/:]/.test(asset.filename)||!asset.url.startsWith('https://cdn.modrinth.com/data/'+v.project_id+'/')){
          bad.push(f.name);continue
        }
        seen.add(v.project_id);entries.push(asset)
      }
      if(bad.length){info.textContent=t('shareBlocked');bad.forEach(line);return}
      code.value=encode(x,pin,hashes);code.readOnly=true;code.hidden=false
      info.textContent=t('packSummary')+' '+t('mods')+' '+files.length
      entries.forEach(f=>line(f.filename))
      primary('copyPack',async()=>{
        code.select()
        try{await navigator.clipboard.writeText(code.value)}
        catch{if(!document.execCommand('copy')){info.textContent='Ctrl + C';return}}
        info.textContent=t('copiedPack')
      })
      save.hidden=false
      save.onclick=()=>run(async()=>{
        const result=await native('save',x,{index:indexFor(x,pin,entries)})
        info.textContent=result.saved?t('packSaved'):t('packSummary')
      })
    })
  }
  function enter(){
    start('importPack')
    info.textContent=t('enterPack')
    code.hidden=code.readOnly=false;code.focus()
    primary('reviewPack',async()=>{
      const text=code.value,x=decode(text)
      const map=await lookup(x.hashes,x)
      if(text!==code.value){info.textContent=t('enterPack');return}
      const seen=new Set()
      const files=x.hashes.map(hash=>{
        const v=map[hash],asset=v&&file(v,hash)
        assert(fits(v,x)&&asset?.filename.toLowerCase().endsWith('.jar')&&!seen.has(v.project_id))
        seen.add(v.project_id)
        return {hash,id:v.id}
      })
      code.hidden=true
      const name=loaderNames[x.loader]+' '+x.version
      ui('Target').textContent=x.version+' / '+loaderNames[x.loader]+' '+x.pin+' / '+t('mods')+' '+files.length
      info.textContent=t('shareInstall')
      x.hashes.forEach(h=>line(file(map[h],h).filename))
      primary('importNow',async()=>{
        const item={id:crypto.randomUUID(),version:x.version,loader:x.loader,name,ram:+ram.value}
        await native('import',item,{pin:x.pin,files})
        pins[item.id]={minecraft:x.version,type:x.loader,version:x.pin}
        installs.push(item);persist()
        dialog.close();modBrowser.show(item.id)
        el('#mrMessage').textContent=t('mrDone')
      })
    })
  }
  async function updatePlan(x,local,changes){
    const chosen=new Map(changes.map(c=>[c.v.project_id,c.v]))
    const queue=[...chosen.values()]
    for(const v of queue){
      if(queue.length>1000)throw Error('mrBadDeps')
      for(const d of v.dependencies.filter(d=>d.dependency_type==='required')){
        const existing=chosen.get(d.project_id)||local.get(d.project_id)?.v
        if(existing&&(!d.version_id||d.version_id===existing.id))continue
        const path=d.version_id?'version/'+encodeURIComponent(d.version_id):
          'project/'+encodeURIComponent(d.project_id)+'/version?'+new URLSearchParams({game_versions:JSON.stringify([x.version]),loaders:JSON.stringify([x.loader])})
        const response=await fetch('https://api.modrinth.com/v2/'+path,{signal:AbortSignal.timeout(20000)})
        if(!response.ok)throw Error('mrBadDeps')
        const data=await response.json()
        const dep=d.version_id?data:data.find(v=>v.version_type==='release')||data[0]
        if(!fits(dep,x))throw Error('mrBadDeps')
        const prior=chosen.get(dep.project_id)
        if(prior&&prior.id!==dep.id)throw Error('mrBadDeps')
        if(!prior&&local.get(dep.project_id)?.v.id!==dep.id){chosen.set(dep.project_id,dep);queue.push(dep)}
      }
    }
    for(const {v} of local.values()){
      const next=chosen.get(v.project_id)||v
      for(const d of next.dependencies){
        const target=chosen.get(d.project_id)||local.get(d.project_id)?.v
        if(!target)continue
        if(d.dependency_type==='required'&&d.version_id&&target.id!==d.version_id)throw Error('mrBadDeps')
        if(d.dependency_type==='incompatible'&&(!d.version_id||target.id===d.version_id))throw Error('mrBadDeps')
      }
    }
    return queue.map(v=>{
      const old=local.get(v.project_id)?.f
      return {id:v.id,hash:jar(v).hashes.sha1,old,name:jar(v).filename}
    })
  }
  function updates(x){
    start('checkMods',x)
    run(async()=>{
      const {files}=await native('scan',x)
      if(!files.length){info.textContent=t('shareEmpty');return}
      const hashes=files.map(f=>f.hash),current=await lookup(hashes,x)
      const next=await lookup(hashes.filter(h=>current[h]),x,true)
      const local=new Map(),changes=[],unknown=[]
      for(const f of files){
        const v=current[f.hash],newer=next[f.hash]
        if(!v){unknown.push(f.name);continue}
        if(local.has(v.project_id))throw Error('mrBadDeps')
        local.set(v.project_id,{v,f})
        if(fits(newer,x)&&v.project_id===newer.project_id&&v.id!==newer.id&&
          Date.parse(newer.date_published)>Date.parse(v.date_published)&&jar(newer)?.filename.toLowerCase().endsWith('.jar'))
          changes.push({v:newer,f})
      }
      function prepare(chosen){
        run(async()=>{
          const plan=await updatePlan(x,local,chosen)
          list.replaceChildren()
          for(const row of plan)line((row.old?row.old.name+' → ':'+ ')+row.name)
          info.textContent=t('backupMods')
          primary(chosen.length===1?'updateMod':'updateMods',async()=>{
            await native('update',x,{files:plan.map(({name,...row})=>row)})
            action.hidden=true
            info.textContent=t('mrDone')+'. '+t('backupMods')
          })
        })
      }
      info.textContent=changes.length?t('modsFound')+' '+changes.length:t('modsCurrent')
      for(const change of changes){
        const b=document.createElement('button')
        b.textContent=t('updateMod');b.onclick=()=>prepare([change])
        line(change.f.name+' → '+jar(change.v).filename).append(b)
      }
      if(unknown.length){line(t('shareUnknown'));unknown.forEach(line)}
      if(changes.length){
        action.hidden=false;action.textContent=t('updateMods')
        action.onclick=()=>prepare(changes)
      }
    })
  }
  return {share,enter,updates,reply}
})()
