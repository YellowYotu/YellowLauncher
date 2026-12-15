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
    const discard=()=>{
      old.remove()
      if(old.src.startsWith('blob:'))URL.revokeObjectURL(old.src)
    }
    old.removeAttribute('id')
    old.classList.add('previousWall')
    old.after(next)
    if(smoothMotion()&&!old.hidden&&next.getClientRects().length){
      const blend=next.animate([{opacity:0},{opacity:1}],{duration:480,easing:'ease-in-out'})
      blend.onfinish=blend.oncancel=discard
    }else discard()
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
  startHolidays()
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

// Seasonal artwork stays inside the launcher UI so updates need no extra files.
Object.assign(words,{
  season:'Тема|Тема|Theme',
  calendar:'По календарю|За календарем|Automatic',
  decorOn:'Сезонные украшения|Сезонні прикраси|Seasonal decorations',
  autumn:'Осень|Осінь|Autumn',summer:'Лето|Літо|Summer',winter:'Зима|Зима|Winter',
  newyear:'Новый год|Новий рік|New Year',
  spooky:'Хэллоуин|Гелловін|Halloween',
  spring:'Пасха|Великдень|Easter',
  noSeason:'Выключено|Вимкнено|Off'
})

function holidayAt(date){
  const y=date.getFullYear(),m=date.getMonth()+1,d=date.getDate()
  if((m===12&&d>=12)||(m===1&&d<=21))return 'newyear'
  if(m===12||m<=2)return 'winter'
  if((m===10&&d>=24)||(m===11&&d===1))return 'spooky'
  if(m>=9)return 'autumn'
  if(m>=6)return 'summer'
  // Orthodox Easter, Julian calendar converted to the local Gregorian date.
  const div=Math.floor,a=y%19,b=div(y/100)
  const j=(19*a+15)%30
  const east=j+(2*(y%4)+4*(y%7)-j+34)%7+114
  return Date.UTC(y,m-1,d)===Date.UTC(y,div(east/31)-1,east%31+1+b-div(b/4)-2)?'spring':'off'
}

function holidayArt(theme){
  const svg=(view,body)=>'<svg viewBox="'+view+'" shape-rendering="crispEdges" focusable="false">'+body+'</svg>'
  const box=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>'
  const group=(x,y,k,body)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+body+'</g>'
  const ink='#181728',white='#fffef5',blue='#b9e5ff',ice='#72bcec',snow='#e3f6ff'
  let corner='',scene=''
  const fest=theme==='newyear'
  if(theme==='autumn'||theme==='summer')return ['','']
  if(theme==='winter'||fest){
    for(let i=0;i<32;i++){
      const x=i*3,len=[18,10,13,22,8,11,7,16,8,5,12,7][i%12]*Math.pow(1-i/32,.62)
      const h=Math.max(2,Math.round(len))
      corner+=box(x,0,3,h,ice)+box(x,0,2,h,blue)+box(x,0,1,h-1,white)
      if(h>6)corner+=box(x+1,h,1,3,blue)
      corner+=box(x,0,3,Math.min(h,2+i%3),white)
    }
    function snowman(red,dark){
      const hat=fest?box(4,2,10,4,red)+box(6,0,10,3,red)+box(14,1,3,3,dark)+box(15,3,3,3,white)+box(3,5,12,2,snow):
        box(5,0,8,5,ink)+box(5,3,8,2,red)+box(3,5,12,2,ink)
      return hat+
        box(4,7,10,8,white)+box(12,7,2,8,blue)+box(4,7,10,1,snow)+
        box(5,9,1,2,ink)+box(10,9,1,2,ink)+box(3,11,5,1,'#ff8720')+box(6,12,2,1,'#da5210')+
        box(6,13,1,1,ink)+box(8,13,1,1,ink)+box(10,12,1,1,ink)+
        box(0,16,2,3,'#7b4429')+box(1,18,4,2,'#7b4429')+box(14,18,4,2,'#7b4429')+box(17,15,2,4,'#7b4429')+
        box(3,16,12,10,white)+box(12,16,3,10,blue)+box(3,24,12,2,snow)+
        box(3,14,12,3,dark)+box(3,14,10,2,red)+box(10,16,2,5,red)+box(10,19,2,1,white)+
        box(7,18,2,2,ink)+box(7,22,2,2,ink)
    }
    function pine(){
      let tree=box(9,21,4,7,'#7d422b')
      for(let i=0;i<9;i++){
        const r=2+i-i%3+2*(i%3),y=4+i*2
        tree+=box(11-r,y,r*2,4,i%3===2?'#126052':'#18986b')+box(11-r,y,2,2,snow)
      }
      return tree+'<g class="twinkle">'+box(10,0,2,6,'#fff392')+box(8,2,6,2,'#ffcb22')+
        box(7,12,2,2,'#ff4252')+box(13,9,2,2,'#ffff88')+box(5,20,2,2,'#ffcb22')+
        box(14,16,2,2,'#7bfbff')+box(16,21,2,2,'#ff4252')+'</g>'
    }
    scene=(fest?group(3,1,1,pine())+group(0,14,.5,pine())+group(36,15,.5,pine()):
      group(7,10,.7,snowman('#25b7b4','#166e88')))+group(22,2,1,snowman('#ff3849','#ad1b35'))+
      box(2,28,44,2,blue)+box(5,27,39,2,white)+box(29,26,11,2,white)
  }else if(theme==='spooky'){
    corner='<g stroke="#f6f3ff" stroke-width="1" fill="none" opacity=".85"><path d="M0 0L60 13M0 0L36 36M0 0L13 60"/>'
    for(const n of [12,25,43,62])corner+='<path transform="scale('+n/62+')" d="M62 0L54 5L52 12L39 15L31 31L15 39L12 52L5 54L0 62"/>'
    corner+='</g>'
    function pumpkin(){
      let p=box(7,0,3,5,'#536928')+box(9,0,3,2,'#95b349')+box(0,5,17,12,'#b64612')+box(2,3,13,15,'#e36110')
      for(const x of [2,7,12])p+=box(x,4,3,12,'#ff9022')+box(x,4,3,2,'#ffbd3b')
      p+='<g class="twinkle">'
      for(const x of [3,10])p+=box(x,8,4,3,ink)+box(x,9,3,2,'#ffeb65')
      return p+box(2,12,13,3,ink)+box(3,13,11,1,'#ffdc40')+'</g>'+box(5,12,2,2,'#ed6915')+box(10,13,2,2,'#ed6915')
    }
    scene=box(4,27,40,2,ink)+group(16,2,1.45,pumpkin())+group(3,11,1,pumpkin())+group(32,16,.75,pumpkin())
  }else{
    function flower(c){
      return box(2,3,1,7,'#58af35')+box(0,6,2,2,'#95d744')+box(3,5,2,2,'#72c43c')+
       box(1,0,3,5,c)+box(0,1,5,3,c)+box(2,2,1,1,'#ffae27')
    }
    function egg(c,dark){
      return box(4,0,5,17,c)+box(2,2,9,14,c)+box(1,5,11,10,c)+box(0,8,13,5,c)+
       box(9,3,2,12,dark)+box(6,14,4,2,dark)+box(3,4,2,3,white)+
       box(1,8,11,2,white)+box(2,10,2,2,white)+box(6,10,2,2,white)+box(10,10,2,2,white)
    }
    scene=box(1,26,45,3,'#529535')+group(1,11,1.7,flower(white))+group(36,5,2.3,flower('#ffd735'))+
      group(15,3,1.45,egg('#ff8bc5','#cc4690'))+group(5,11,1,egg('#ffd33c','#f58921'))+
      group(27,10,1.1,egg('#52dfda','#1589bd'))+box(5,27,38,2,'#a8e642')+group(36,20,.9,flower(white))
  }
  if(fest){
    const sock=box(3,0,1,9,'#ffc740')+box(1,8,6,10,'#dc2239')+box(1,15,10,4,'#f73c45')+box(0,7,8,3,white)+box(9,15,2,4,white)+box(2,12,4,1,white)
    corner+=group(66,0,1,'<g class="sway">'+sock+'</g>')+group(80,0,.8,'<g class="sway">'+sock+'</g>')
  }
  return [corner?svg(theme==='spooky'?'0 0 64 64':'0 0 96 26',corner):'',svg('0 0 48 29',scene)]
}

function canopy(){
  let leaves=''
  for(let x=0;x<105;x+=3){
    const depth=Math.round((15+4*Math.sin(x*.3)+x%5)*(1-x/110))
    for(let y=0;y<depth;y+=3){
      const color=['#913518','#bc4412','#ed6816','#ffa522','#ffcb46'][Math.min(4,Math.floor(y/depth*3)+(x*y+x+y)%2)]
      leaves+='<rect x="'+x+'" y="'+y+'" width="3" height="3" fill="'+color+'"/>'
    }
  }
  return '<svg class="bough" viewBox="0 0 108 25" shape-rendering="crispEdges">'+leaves+'</svg>'
}

function startHolidays(){
  const input=document.querySelector('#season')
  const edges=document.querySelector('#seasonEdges'),figures=document.querySelector('#seasonFigures')
  const enabled=document.querySelector('#decorOn')
  enabled.checked=prefs.season!=='off'&&prefs.decorOn!==false
  input.value=prefs.season||'auto'
  if(!input.value)input.value='auto'
  function refresh(){
    input.disabled=!enabled.checked
    const theme=!enabled.checked?'off':input.value==='auto'?holidayAt(new Date()):input.value
    if(edges.dataset.theme===theme)return
    edges.dataset.theme=theme
    edges.replaceChildren();figures.replaceChildren()
    if(theme==='off')return
    const [left,art]=holidayArt(theme)
    const cold=theme==='winter'||theme==='newyear',fall=theme==='spooky'||theme==='autumn'
    const sand=theme==='summer'
    const branch=fall?canopy():''
    edges.innerHTML=branch+branch+left+(cold?left:'')
    figures.innerHTML=art
    const count=cold?36:sand?32:fall?20:10
    for(let i=0;i<count;i++){
      const particle=document.createElement('i')
      const x=fall?(i%2?99-i*7%24:1+i*7%24):i*37%100
      particle.className=cold?'flake':sand?'grain':fall?'leaf':'petal'
      particle.style.left=x+'%'
      particle.style.animationDuration=((sand?2:6)+i%7*(sand?.31:1))+'s'
      particle.style.animationDelay=-(i*2.73)+'s'
      particle.style.setProperty('--drift',(x>50?-1:1)*(2+i%6)+'cqw')
      edges.append(particle)
    }
  }
  enabled.onchange=()=>{prefs.decorOn=enabled.checked;prefs.season=input.value;savePrefs();refresh()}
  input.onchange=()=>{prefs.season=input.value;savePrefs();refresh()}
  refresh()
  setInterval(refresh,60000)
  document.addEventListener('visibilitychange',refresh)
}
