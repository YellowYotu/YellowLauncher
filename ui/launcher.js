'use strict'
const words={
  currentSkin:'Текущий скин|Поточний скін|Current skin',previewSkin:'Предпросмотр|Перегляд|Preview',
  skinLoading:'Загрузка скинов Minecraft|Завантаження скінів Minecraft|Loading Minecraft skins',
  skinUnavailable:'Не удалось загрузить скины Minecraft|Не вдалося завантажити скіни Minecraft|Could not load Minecraft skins',
  newSkin:'Новый скин|Новий скін|New skin',skinTitle:'Название|Назва|Name',
  saveWear:'Сохранить и применить|Зберегти й застосувати|Save and use',
  skins:'Скины|Скіни|Skins',getVersion:'Скачать версию|Завантажити версію|Download version',
  versionReady:'Версия скачана|Версію завантажено|Version downloaded',
  pickSkin:'Выбрать PNG|Вибрати PNG|Choose PNG',skinList:'Мои скины|Мої скіни|My skins',
  keepSkin:'В библиотеку|До бібліотеки|Save to library',wearSkin:'Применить|Застосувати|Apply',
  skinDone:'Скин изменён|Скін змінено|Skin changed',skinFailed:'Не удалось сменить скин. Проверь вход в Minecraft.|Не вдалося змінити скін. Перевір вхід у Minecraft.|Could not change skin. Check your Minecraft login.',
  skinInvalid:'Нужен PNG 64x64 или 64x32|Потрібен PNG 64x64 або 64x32|Choose a 64x64 or 64x32 PNG',
  skinFull:'Не удалось сохранить скин|Не вдалося зберегти скін|Cannot save skin',

  activeInstall:'Установка|Інсталяція|Installation',
  catalogTitle:'Другие версии|Інші версії|Other versions',
  packs:'Дополнения|Доповнення|Add-ons',
  legacyGame:'Старая папка игры|Стара тека гри|Previous game folder',
  more:'Ещё|Ще|More',
  accounts:'Аккаунты|Облікові записи|Accounts',
  signedOut:'Вы не вошли в аккаунт|Ви не ввійшли в обліковий запис|Not signed in',
  loginTitle:'Войдите в аккаунт Microsoft|Увійдіть в обліковий запис Microsoft|Sign in to Microsoft',
  loginHint:'Для игры нужен аккаунт с Minecraft Java Edition. Настройки доступны без входа.|Підключіть обліковий запис із ліцензією Minecraft Java Edition, щоб грати. Можна продовжити налаштування без входу.|Connect an account that owns Minecraft Java Edition to play. You can continue configuring the launcher without signing in.',
  remindLoginLater:'Напомнить позже|Нагадати пізніше|Remind me later',
  neverRemindLogin:'Больше не напоминать|Більше не нагадувати|Do not remind again',
  loginReminder:'Напоминать о входе при запуске|Нагадувати про вхід під час запуску|Remind me to sign in on startup',
  authRequired:'Для игры войдите через Microsoft.|Для гри потрібно ввійти через Microsoft.|Microsoft sign-in is required to play.',
  online:'Вход выполнен|Вхід виконано|Signed in',
  signIn:'Войти через Microsoft|Увійти через Microsoft|Sign in with Microsoft',
  signOut:'Выйти|Вийти|Sign out',
  authConfig:'Вход недоступен. Проверьте настройки Microsoft Entra.|Не вдалося почати вхід. Перевірте Client ID і дозволи застосунку.|Unable to start sign-in. Check the Client ID and application permissions.',
  authFailed:'Не удалось войти. Повторите вход и проверьте профиль Xbox.|Не вдалося увійти. Спробуйте знову й перевірте профіль Xbox.|Sign-in failed. Try again and check your Xbox profile.',
  authNetwork:'Нет связи с сервисами входа|Немає зв’язку із сервісами входу|Cannot reach sign-in services',
  denied:'Нет доступа. Проверьте разрешения приложения.|Сервіс відхилив доступ. Перевірте дозволи застосунку.|Access denied. Check application permissions.',
  noGame:'У этого аккаунта нет лицензии или профиля Java Edition.|Ліцензію або профіль Java Edition не знайдено.|Java Edition license or profile not found.',
  storage:'Ошибка хранилища Windows|Помилка сховища Windows|Windows credential storage error',
  deviceHint:'Введите этот код на странице Microsoft. Никому его не сообщайте.|Введіть цей код на сторінці Microsoft. Нікому його не повідомляйте.|Enter this code on the Microsoft page. Do not share it.',
  openLogin:'Открыть Microsoft|Відкрити Microsoft|Open Microsoft',
  authWait:'Подключение|Підключення|Connecting',
  customTime:'Свой интервал|Власний інтервал|Custom interval',hours:'Через сколько часов|Через скільки годин|Hours until reminder',
  play:'Играть|Грати|Play',installs:'Установки|Встановлення|Installations',settings:'Настройки|Налаштування|Settings',
  loader:'Загрузчик|Завантажувач|Mod loader',
  incompatibleLoader:'Выберите другой загрузчик для этой версии Minecraft.|Завантажувач несумісний із цією версією Minecraft. Змініть встановлення.|This loader is incompatible with the Minecraft version. Edit the installation.',
  catalogOnly:'Только каталог|Лише каталог|Catalog only',
  loaderCatalogUnavailable:'Часть загрузчиков недоступна|Не вдалося завантажити деякі каталоги завантажувачів|Some loader catalogs could not be loaded',
  versionVisibility:'Отображение версий|Відображення версій|Version visibility',
  showSnapshots:'Показывать снапшоты|Показувати снапшоти|Show snapshots',
  showBetas:'Показывать бета-версии|Показувати бета-версії|Show beta versions',
  showAlphas:'Показывать альфа-версии|Показувати альфа-версії|Show alpha versions',
  snapshot:'Снапшот|Снапшот|Snapshot',old_beta:'Бета|Бета|Beta',old_alpha:'Альфа|Альфа|Alpha',
  legacyUnsupported:'Эту версию пока нельзя запустить.|Запуск цієї старої версії поки не підтримується.|Launching this legacy version is not yet supported.',
  version:'Версия игры|Версія гри|Game version',memory:'Память|Пам’ять|Memory',
  background:'Фон|Тло|Background',custom:'Выбрать фото|Вибрати фото|Choose image',
  general:'Общие|Загальні|General',about:'О программе|Про програму|About',language:'Язык|Мова|Language',
  large:'Увеличить текст|Збільшити текст|Larger text',animate:'Плавные переходы|Плавні переходи|Page transitions',
  updates:'Обновления|Оновлення|Updates',automatic:'Скачивать в фоне и устанавливать при выходе|Завантажувати у фоні й встановлювати при виході|Download in background and install on exit',
  delay:'Когда напомнить|Нагадувати пізніше|Remind me later',next:'При следующем запуске|При наступному запуску|Next launch',
  hour:'Через час|Через годину|In one hour',day:'Через сутки|Через добу|In 24 hours',week:'Через неделю|Через тиждень|In one week',
  check:'Проверить обновления|Перевірити оновлення|Check for updates',rollback:'Откатить сборку|Повернути збірку|Roll back',
  components:'Компоненты|Компоненти|Components',downloaded:'Скачано|Завантажено|Downloaded',

  releases:'Релизы|Випуски|Releases',bug:'Сообщить об ошибке|Повідомити про помилку|Report a bug',
  search:'Поиск|Пошук|Search',sort:'Сортировка|Сортування|Sort by',name:'Название|Назва|Name',create:'Новая установка|Нове встановлення|New installation',
  edit:'Изменить|Змінити|Edit',duplicate:'Дублировать|Дублювати|Duplicate',remove:'Удалить|Видалити|Delete',folder:'Открыть папку|Відкрити теку|Open folder',
  isolated:'У каждой установки свои миры. При дублировании они не копируются.|Окрема тека світів. Копіюються лише налаштування.|Separate saves folder. Duplicating copies settings only.',
  keep:'Миры и файлы останутся на диске.|Світи й файли залишаться на диску.|Worlds and files will stay on disk.',
  cancel:'Отмена|Скасувати|Cancel',save:'Сохранить|Зберегти|Save',resolution:'Разрешение окна|Роздільність вікна|Window size',
  latest:'Последний релиз|Останній випуск|Latest release',empty:'Ничего не найдено|Нічого не знайдено|No results',
  available:'Доступно обновление|Доступне оновлення|Update available',later:'Обновить позже|Оновити пізніше|Update later',now:'Обновить сейчас|Оновити зараз|Update now',
  checking:'Проверка GitHub|Перевірка GitHub|Checking GitHub',loading:'Загрузка и проверка|Завантаження та перевірка|Downloading and verifying',
  current:'Новых сборок нет|Нових збірок немає|Up to date',build:'Сборка|Збірка|Build',dawn:'Рассвет|Світанок|Dawn',
  access:'GitHub отклонил запрос. Попробуйте позже.|Немає доступу до GitHub. Перевірте права та запис YellowLauncher:GitHub у Windows.|GitHub access denied. Check repository permissions and the YellowLauncher:GitHub Windows credential.',
  network:'GitHub недоступен|GitHub недоступний|GitHub unavailable',invalid:'Не удалось проверить или сохранить сборку|Не вдалося перевірити або зберегти збірку|Could not verify or save the build',
  staged:'Обновление установится при выходе|Встановлення при виході|Will install on exit',
  revert:'Лаунчер перезапустится. Автообновление отключится.|Лаунчер перезапуститься. Автооновлення вимкнеться.|The launcher will restart. Automatic updates will be disabled.',
  retry:'Повторить|Повторити|Retry',gb:'ГБ|ГБ|GB',
  'Готов к игре':'Готов к игре|Готово до гри|Ready to play','Игра закрыта':'Игра закрыта|Гру закрито|Game closed',
  'Загрузка версий':'Загрузка версий|Завантаження версій|Loading versions','Подготовка игры':'Подготовка игры|Підготовка гри|Preparing game',
  'Проверка версии':'Проверка версии|Перевірка версії|Checking version','Клиент и библиотеки':'Клиент и библиотеки|Клієнт і бібліотеки|Client and libraries',
  'Ресурсы':'Ресурсы|Ресурси|Assets','Minecraft запущен':'Minecraft запущен|Minecraft запущено|Minecraft running',
  'Загрузка Deep Freeze':'Загрузка Deep Freeze|Завантаження Deep Freeze|Loading Deep Freeze',
  'Не удалось открыть изображение':'Не удалось открыть изображение|Не вдалося відкрити зображення|Cannot open image',
  'Выберите JPG, PNG или WebP':'Выберите JPG, PNG или WebP|Виберіть JPG, PNG або WebP|Choose JPG, PNG or WebP',
  'Фон не удалось сохранить':'Фон не удалось сохранить|Не вдалося зберегти тло|Unable to save wallpaper',
  'Deep Freeze недоступен. Попробуйте позже.':'Deep Freeze недоступен. Попробуйте позже.|Deep Freeze недоступний. Спробуйте пізніше.|Deep Freeze unavailable. Try again later.'
}
const el=s=>document.querySelector(s)
const all=s=>document.querySelectorAll(s)
const post=s=>window.chrome.webview.postMessage(s)
const prefs=JSON.parse(localStorage.preferences||'{}')
const savePrefs=()=>localStorage.preferences=JSON.stringify(prefs)
const t=key=>words[key]?.split('|')[['ru','uk','en'].indexOf(prefs.lang||'ru')]||key
function translate(text){
  for(const key of Object.keys(words))if(text===key||text.startsWith(key+' '))return t(key)+text.slice(key.length)
  return text
}
let downloaded=new Set(),versionCatalog=[],versionTypes={},loaderCatalog={},loaderErrors=[]
const loaderNames={vanilla:'Vanilla',fabric:'Fabric',quilt:'Quilt',forge:'Forge',neoforge:'NeoForge',liteloader:'LiteLoader'}
function compatible(loader,id){return loader==='vanilla'||(loaderCatalog[loader]||[]).includes(id)}
function launchableLoader(item){return (item.loader||'vanilla')!=='liteloader'&&compatible(item.loader||'vanilla',item.version)}
const versionFlags={snapshot:'showSnapshots',old_beta:'showBetas',old_alpha:'showAlphas'}
function latestRelease(){return versionCatalog.find(id=>versionTypes[id]==='release')||versionCatalog[0]||''}
function visibleVersions(){return versionCatalog.filter(id=>versionTypes[id]==='release'||prefs[versionFlags[versionTypes[id]]]===true)}
function fillVersions(select,current='',keepCurrent=false,loader='vanilla'){
  const ids=visibleVersions().filter(id=>compatible(loader,id))
  if(keepCurrent&&versionCatalog.includes(current)&&compatible(loader,current)&&!ids.includes(current)){
    ids.push(current)
  }
  if(select===version){
    const group=(key,options)=>{
      if(!options.length)return
      const node=document.createElement('optgroup')
      node.label=t(key)
      node.append(...options)
      select.append(node)
    }
    select.replaceChildren()
    const local=installs.filter(x=>versionCatalog.includes(x.version))
    group('installs',local.map(x=>{
      const type=loaderNames[x.loader||'vanilla']
      const extra=x.name&&x.name!==type&&x.name!==type+' '+x.version?' ('+x.name+')':''
      const opt=new Option(x.version+' '+loaderLabel(x)+extra,'instance:'+x.id)
      opt.dataset.mc=x.version
      opt.dataset.instance=x.id
      return opt
    }))
    const vanilla=id=>new Option(id+' Vanilla'+(versionTypes[id]&&versionTypes[id]!=='release'?', '+t(versionTypes[id]):''),id)
    group('downloaded',[...downloaded].filter(id=>versionCatalog.includes(id)).map(vanilla))
    group('catalogTitle',ids.filter(id=>!downloaded.has(id)).map(vanilla))
    if(!local.includes(selected))selected=null
    select.value=selected?'instance:'+selected.id:ids.includes(current)||downloaded.has(current)?current:latestRelease()
    return
  }
  select.replaceChildren(...ids.map(id=>new Option(id+(versionTypes[id]&&versionTypes[id]!=='release'?', '+t(versionTypes[id]):''),id)))
  select.value=ids.includes(current)?current:(ids.find(id=>versionTypes[id]==='release')||ids[0]||'')
}
function filterEditorVersions(current,keepCurrent=false){
  const loader=el('#il').value
  fillVersions(el('#iv'),current,keepCurrent,loader)
  el('#editForm button[type=submit]').disabled=!el('#iv').value
}
function updateLoaderOptions(){
  for(const option of el('#il').options){
    const loader=option.value
    option.textContent=loaderNames[loader]+(loader==='liteloader'?', '+t('catalogOnly'):'')
    option.disabled=loader!=='vanilla'&&!(loaderCatalog[loader]||[]).length
  }
}
function refreshVersionFilter(){
  const current=gameVersion()
  fillVersions(version,current,!!selected)
  if(gameVersion()!==current){
    selected=null
    ram.value=defaults[gameVersion()]?.ram||4096
    ram.oninput()
  }
  render()
}
const defaults=JSON.parse(localStorage.versionSettings||'{}')
let installs=JSON.parse(localStorage.installs||'[]'),selected=null,editing=null
let release,previous,meta,state='',checking=false,staged=false
const releaseKey=x=>x.version+"-b"+x.build
const desc=x=>x.version+', '+t('build')+' '+x.build
let pins={}
const removedIds=new Set(JSON.parse(localStorage.removedIds||'[]'))
function recoverInstalls(profile){
  for(const [id,pin] of Object.entries(pins)){
    if(!/^[a-f0-9-]{36}$/.test(id)||removedIds.has(id)||installs.some(x=>x.id===id))continue
    if(!Object.hasOwn(loaderNames,pin.type)||!versionCatalog.includes(pin.minecraft))continue
    const saved=profile.instance===id&&profile.version===pin.minecraft?profile:{}
    installs.push({id,loader:pin.type,version:pin.minecraft,name:loaderNames[pin.type]+' '+pin.minecraft,
      ram:saved.ram||4096,width:saved.width||0,height:saved.height||0})
  }
}
function gameVersion(){return version.selectedOptions[0]?.dataset.mc||version.value}
function loaderLabel(x){
  const type=x?.loader||'vanilla',pin=pins[x?.id]
  const number=pin&&pin.type===type&&pin.minecraft===x.version?pin.version:''
  return (loaderNames[type]||type)+(number?' '+number:'')
}
function showChosen(){
  refreshHome()
  syncWallpaper()
}
function go(page){
  showChosen()
  menu.open=false
  for(const b of all('[data-page]'))b.setAttribute('aria-current',page===b.dataset.page?'page':'false')
  el('.content').hidden=page!=='play'
  for(const node of all('.panel'))node.hidden=node.id!==page
  if(page==='installs')render()
  if(page==='skins')window.loadDefaults()
  if(page==='modBrowser')modBrowser.show()
}
function confirmAction(label,msg,fn){
  el('#question').textContent=label+'?'
  el('#explain').textContent=msg
  el('#yes').textContent=label
  el('#yes').onclick=()=>{el('#confirm').close();fn()}
  el('#confirm').showModal()
}
function edit(item){
  editing=item
  const fixed=!!item&&!item.id
  el('#iname').readOnly=fixed
  el('#iv').disabled=fixed
  el('#editTitle').textContent=t(item?'edit':'create')
  el('#iname').value=item?.name||''
  updateLoaderOptions()
  el('#il').value=item?.loader||'vanilla'
  el('#il').disabled=fixed||item?.id==='legacy'
  filterEditorVersions(item?.version||gameVersion(),!!item)
  el('#ir').value=item?.ram||ram.value
  el('#iw').value=item?.width||''
  el('#ih').value=item?.height||''
  el('#iw').oninput();el('#ih').oninput()
  el('#editor').showModal()
}
function persist(){
  fillVersions(version,gameVersion(),!!selected)
  localStorage.installs=JSON.stringify(installs)
  render()
}
function render(){
  showChosen()
  const rows=el('#rows')
  rows.replaceChildren()
  if(!version.length)return
  const latest=latestRelease()
  const list=[...new Set([latest,...downloaded])].map(id=>({
    name:id===latest?t('latest'):'Minecraft '+id,version:id,
    ram:gameVersion()===id&&!selected?+ram.value:4096,...defaults[id]
  })).concat(installs)
  const sort=el('#sort').value
  list.sort((a,b)=>a[sort].localeCompare(b[sort],undefined,{numeric:true}))
  for(const x of list){
    if(!(x.name+' '+x.version+' '+(loaderNames[x.loader]||'')).toLowerCase().includes(el('#search').value.toLowerCase()))continue
    const row=document.createElement('div')
    row.className='row'
    row.dataset.loader=x.loader||'vanilla'
    const label=document.createElement('div')
    label.textContent=x.name
    const sub=document.createElement('small')
    sub.textContent=x.version+', '+loaderLabel(x)+', '+x.ram/1024+' '+t('gb')
    if((!x.loader||x.loader==='vanilla')&&downloaded.has(x.version))sub.textContent+=', '+t('downloaded')
    if(x.loader==='liteloader')sub.textContent+=', '+t('catalogOnly')
    label.append(sub);row.append(label)
    function action(key,fn,group=row){
      const b=document.createElement('button')
      b.textContent=t(key);b.onclick=fn;b.disabled=loading||authBusy||restoring
      group.append(b);return b
    }
    const playButton=action(onlineName?'play':'signIn',()=>{
      if(button.disabled||!launchableLoader(x))return
      selected=x.id?x:null
      fillVersions(version,x.version,true);ram.value=x.ram;ram.oninput()
      go('play');form.requestSubmit()
    })
    playButton.className='gold';playButton.disabled=button.disabled
    if(!launchableLoader(x)){
      playButton.disabled=true
      playButton.title=t(x.loader==='liteloader'?'legacyUnsupported':'incompatibleLoader')
    }
    action('settings',()=>edit(x))
    if(packKinds(x).length)action('packs',()=>openPacks(x))
    action('folder',()=>post(JSON.stringify({action:'folder',version:x.version,instance:x.id||''})))
    if(x.id&&x.id!=='legacy'){
      const more=document.createElement('div')
      more.className='more';more.hidden=true
      action('more',()=>{const open=more.hidden;all('.more').forEach(m=>m.hidden=true);more.hidden=!open})
      action('edit',()=>edit(x),more)
      if(packKinds(x).includes('mods'))action('sharePack',()=>sharing.share(x),more)
      action('duplicate',()=>{installs.push({...x,id:crypto.randomUUID(),name:x.name+' (2)'});persist()},more)
      action('remove',()=>confirmAction(t('remove'),x.name+', '+t('keep'),()=>{
        if(selected?.id===x.id)selected=null
        removedIds.add(x.id)
        localStorage.removedIds=JSON.stringify([...removedIds])
        installs=installs.filter(i=>i.id!==x.id);persist()
      }),more)
      row.append(more)
    }
    rows.append(row)
  }
  if(!rows.childElementCount)rows.textContent=t('empty')
}
function updateStatus(){
  el('#updateStatus').textContent=t(state)+(release&&['available','staged'].includes(state)?', '+desc(release):'')
  el('#check').disabled=checking||staged
  el('#back').disabled=!previous||checking||staged
  el('#back').textContent=t('rollback')+(previous?', '+desc(previous):'')
  if(meta){
    el('#buildInfo').textContent=desc(meta)+', '+(meta.name==='Dawn'?t('dawn'):meta.name)
    el('#date').textContent=new Date(meta.date).toLocaleString(document.documentElement.lang)
  }
}
function setLanguage(){
  document.documentElement.lang=prefs.lang||'ru'
  all('[data-t]').forEach(n=>n.textContent=t(n.dataset.t))
  refreshAccountLabels()
  statusLine.textContent=translate(statusLine.dataset.raw||'Загрузка версий')
  fillVersions(version,gameVersion(),!!selected)
  updateLoaderOptions()
  ram.oninput();updateStatus();render()
}
let manual=false,snoozed=0
function command(action){
  checking=true;state=action==='check'?'checking':'loading'
  updateStatus();post('update:'+action)
}
function check(forced=false){
  if(checking||staged)return
  manual=forced;command('check')
}
function offer(){
  if(!release||staged||checking||document.querySelector('dialog[open]')||authBusy||restoring)return
  if(!manual&&(prefs.skip===releaseKey(release)||snoozed===releaseKey(release)||
      (prefs.defer===releaseKey(release)&&prefs.until>Date.now())))return
  if(!manual&&prefs.automatic){command('stage');return}
  el('#target').textContent='YellowLauncher '+desc(release)
  el('#notes').textContent=release.notes
  el('#when').textContent=t('delay')+', '+el('#delay').selectedOptions[0].text
  el('#upgrade').showModal()
}
function receiveUpdate(data){
  if(data.state==='info'){
    meta=data.meta;previous=data.previous;updateStatus();check();return
  }
  state=data.state;checking=false
  if(state==='available'){release=data.release;offer()}
  else if(state==='staged')staged=true
  else if(state==='current')release=null
  updateStatus()
  if(['invalid','access','network'].includes(state)&&manual&&!el('.content').hidden)notice(t(state))
  manual=false
}
function later(){
  const hours=+el('#delay').value===-1?+el('#hours').value:+el('#delay').value
  snoozed=hours?0:releaseKey(release)
  prefs.defer=releaseKey(release);prefs.until=hours?Date.now()+hours*3600000:0
  savePrefs();el('#upgrade').close()
}
function smoothMotion(){
  return document.body.classList.contains('animate')&&!matchMedia('(prefers-reduced-motion: reduce)').matches
}
function navigateTab(button,change){
  if(button.getAttribute('aria-current')==='page'||!smoothMotion()||!document.startViewTransition){
    change()
    return
  }
  document.startViewTransition(change)
}

function initLauncher(){
  for(const b of all('[data-page]'))b.onclick=()=>navigateTab(b,()=>go(b.dataset.page))
  for(const b of all('[data-sub]'))b.onclick=()=>navigateTab(b,()=>{
    for(const tab of all('[data-sub]')){
      el('#'+tab.dataset.sub).hidden=tab!==b
      tab.setAttribute('aria-current',tab===b?'page':'false')
    }
  })
  for(const b of all('[data-close]'))b.onclick=()=>b.closest('dialog').close()
  for(const b of all('[data-link]'))b.onclick=()=>post('link:'+b.dataset.link)
  for(const key of ['lang','large','animate','automatic','delay']){
    const input=el('#'+key),prop=input.type==='checkbox'?'checked':'value'
    input[prop]=prefs[key]??(key==='animate'?true:input[prop])
    input.onchange=()=>{
      prefs[key]=input[prop];savePrefs()
      if(key==='lang')setLanguage()
      if(key==='large'||key==='animate')document.body.classList.toggle(key,input.checked)
      if(key==='automatic'&&input.checked){delete prefs.skip;savePrefs();check()}
    }
    if(input.checked&&key!=='automatic')document.body.classList.add(key)
  }
  el('#create').onclick=()=>edit(null)
  el('#il').onchange=()=>filterEditorVersions(el('#iv').value)
  for(const key of ['showSnapshots','showBetas','showAlphas']){
    const input=el('#'+key)
    input.checked=prefs[key]===true
    input.onchange=()=>{prefs[key]=input.checked;savePrefs();refreshVersionFilter()}
  }
  el('#search').oninput=el('#sort').onchange=render
  document.addEventListener('click',e=>{if(!e.target.closest('.row'))all('.more').forEach(m=>m.hidden=true)})
  el('#iw').oninput=()=>el('#ih').required=!!el('#iw').value
  el('#ih').oninput=()=>el('#iw').required=!!el('#ih').value
  el('#editForm').onsubmit=e=>{
    e.preventDefault()
    const item={id:editing?.id||crypto.randomUUID(),name:el('#iname').value.trim(),version:el('#iv').value,loader:el('#il').value,
      ram:+el('#ir').value,width:+el('#iw').value,height:+el('#ih').value}
    if(!item.version||!compatible(item.loader,item.version)){
      return
    }
    if(editing&&!editing.id){
      defaults[item.version]={ram:item.ram,width:item.width,height:item.height}
      localStorage.versionSettings=JSON.stringify(defaults)
      selected=null;fillVersions(version,item.version,true);ram.value=item.ram;ram.oninput()
    }else if(editing){Object.assign(editing,item);if(selected===editing){fillVersions(version,item.version,true);ram.value=item.ram;ram.oninput()}}else installs.push(item)
    el('#editor').close();persist()
    if(!el('#modBrowser').hidden)modBrowser.show(item.id)
  }
  el('#check').onclick=()=>check(true)
  el('#later').onclick=later
  el('#upgrade').oncancel=e=>{e.preventDefault();later()}
  el('#now').onclick=()=>{el('#upgrade').close();manual=true;command('install');notice(t('loading'))}
  el('#back').onclick=()=>confirmAction(t('rollback'),t('revert'),()=>{
    prefs.automatic=false;prefs.skip=releaseKey(meta);savePrefs()
    el('#automatic').checked=false;command('rollback')
  })
  el('#hours').value=prefs.hours||3
  el('#hours').onchange=()=>{
    prefs.hours=Math.max(1,Math.min(8760,Math.round(+el('#hours').value)))
    el('#hours').value=prefs.hours;savePrefs()
  }
  el('#hoursField').hidden=el('#delay').value!=='-1'
  el('#delay').addEventListener('change',()=>el('#hoursField').hidden=el('#delay').value!=='-1')
  version.onchange=()=>{selected=installs.find(x=>x.id===version.selectedOptions[0]?.dataset.instance)||null;ram.value=selected?.ram||defaults[gameVersion()]?.ram||4096;ram.oninput();showChosen()}
  setLanguage()
  post('update:info')
  setInterval(()=>{if(release&&prefs.until&&Date.now()>=prefs.until&&prefs.defer===releaseKey(release)){
    prefs.until=0;savePrefs();check()
  }},15000)
  setInterval(()=>{if(!el('#upgrade').open)check()},3600000)
}
