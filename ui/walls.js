'use strict'
Object.assign(words,{
  autoWall:'По версии игры|За версією гри|Match game version',
  wallGallery:'Официальные обои|Офіційні шпалери|Official wallpapers',
  myWall:'Мой фон|Моє тло|My wallpaper'
})
const artwork=[
  [3,'26.4','Deep Freeze'],[4,'26.3','Wilderness Bound'],[5,'26.2','Chaos Cubed'],
  [6,'26.1','Tiny Takeover'],[7,'1.21.11','Mounts of Mayhem'],[8,'1.21.9','The Copper Age'],
  [9,'1.21.6','Chase the Skies'],[10,'1.21.5','Spring to Life'],[11,'1.21.4','The Garden Awakens'],
  [12,'1.21.2','Bundles of Bravery'],[13,'1.21','Tricky Trials'],[14,'1.20','Trails & Tales'],
  [15,'1.19','The Wild Update'],[16,'1.18','Caves & Cliffs II'],[17,'1.17','Caves & Cliffs I'],
  [18,'1.16','Nether Update'],[19,'1.15','Buzzy Bees'],[20,'1.14','Village & Pillage'],
  [21,'1.13','Update Aquatic'],[23,'1.12','World of Color']
]
function wallFor(version){
  const match=/^(\d+\.\d+)(?:\.(\d+))?(?:-(?:pre|rc)\d+)?$/.exec(version)
  if(!match)return 3
  return artwork.find(([,v])=>{
    const [major,minor,patch=0]=v.split('.')
    return major+'.'+minor===match[1]&&Number(patch)<=Number(match[2]||0)
  })?.[0]||3
}
let wallMode=null,wallNumber=3,wallFile=null,wallRequest=0,requestedWall=null
function syncWallpaper(){
  if(wallMode==='auto')chooseWall('auto',wallFor(gameVersion()),false)
}
async function chooseWall(mode,number,save=true,file=wallFile){
  const key=mode==='custom'?file:number
  if(mode===wallMode&&requestedWall===key)return
  const token=++wallRequest
  const previousMode=wallMode
  wallMode=mode
  requestedWall=key
  const src=mode==='custom'?URL.createObjectURL(file):'walls/'+number+'.png'
  const next=new Image()
  next.alt=''
  next.draggable=false
  next.src=src
  try{
    await next.decode()
    if(token!==wallRequest)return
    const old=$('#wall')
    next.id='wall'
    const hasTitle=mode!=='custom'&&[12,14].includes(number)
    $('h1').hidden=hasTitle
    if(hasTitle)next.className='withTitle'
    old.replaceWith(next)
    if(old.src.startsWith('blob:'))URL.revokeObjectURL(old.src)
    if(document.body.classList.contains('animate')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
      next.animate([{opacity:.35},{opacity:1}],{duration:250,easing:'ease-out'})
    wallFile=file
    wallNumber=number
    $('#savedWall').hidden=!wallFile
    for(const [selector,value] of [['#autoWall','auto'],['#official','official'],['#savedWall','custom']])
      $(selector).setAttribute('aria-pressed',String(mode===value))
    if(save){
      try{
        if(mode==='custom')await storage(true,{mode,number,file})
        if(token===wallRequest)localStorage.wallChoice=JSON.stringify({mode,number})
      }catch{notice('Фон не удалось сохранить')}
    }
  }catch{
    if(token!==wallRequest)return
    requestedWall=null
    wallMode=previousMode
    if(!previousMode&&key!==3)chooseWall('auto',3,false)
    notice('Не удалось открыть изображение')
  }finally{
    if(mode==='custom'&&!next.isConnected)URL.revokeObjectURL(src)
  }
}
function showGallery(){
  const grid=$('#wallGrid')
  grid.replaceChildren()
  for(const [n,v,title] of artwork){
    const b=document.createElement('button'),img=new Image(),label=document.createElement('span'),ver=document.createElement('small')
    b.type='button'
    img.loading='lazy'
    img.alt=''
    img.src='walls/'+n+'.png'
    label.textContent=title
    ver.textContent=v
    b.append(img,label,ver)
    b.setAttribute('aria-pressed',String(wallMode!=='custom'&&n===wallNumber))
    b.onclick=()=>{$('#gallery').close();chooseWall('official',n)}
    grid.append(b)
  }
  $('#gallery').showModal()
  grid.scrollTop=0
}
function startWallpapers(){
  menu.onclick=e=>{if(e.target.matches('button'))menu.open=false}
  document.addEventListener('click',e=>{if(!menu.contains(e.target))menu.open=false})
  document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.open=false})
  $('#official').onclick=showGallery
  $('#autoWall').onclick=()=>chooseWall('auto',wallFor(gameVersion()))
  $('#savedWall').onclick=()=>chooseWall('custom',3)
  $('#custom').onclick=()=>picker.click()
  picker.onchange=()=>{
    const file=picker.files[0]
    picker.value=''
    if(!file)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))return notice('Выберите JPG, PNG или WebP')
    chooseWall('custom',3,true,file)
  }
  storage(false).catch(()=>null).then(saved=>{
    if(wallRequest)return
    wallFile=saved?.file||null
    let choice=saved
    try{choice=JSON.parse(localStorage.wallChoice||'null')||saved}catch{}
    if(choice?.mode==='custom'&&wallFile)chooseWall('custom',3,false)
    else if(choice?.mode==='official'&&artwork.some(([n])=>n===choice.number))chooseWall('official',choice.number,false)
    else chooseWall('auto',wallFor(gameVersion()),false)
  })
}
