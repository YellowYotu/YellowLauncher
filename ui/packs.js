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
