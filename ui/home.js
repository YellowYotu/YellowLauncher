'use strict'
function activeInstall(){
  return selected||{name:'Minecraft '+gameVersion(),version:gameVersion(),...defaults[gameVersion()],ram:+ram.value}
}
function refreshHome(){
  const id=gameVersion(),current=activeInstall()
  el('#addons').hidden=!packKinds(current).length
  const disabled=loading||authBusy||restoring||!id
  el('#chosen').textContent=id?'Minecraft '+id+'  /  '+loaderLabel(current):''
  for(const [selector,key] of [['#quickCreate','create'],['#openDir','folder'],['#tune','settings'],['#addons','packs']]){
    const b=el(selector)
    b.disabled=disabled
    b.title=t(key)
    b.setAttribute('aria-label',b.title)
  }
  const list=el('#picks'),prev=list.scrollTop,focused=list.contains(document.activeElement)
  list.replaceChildren()
  if(!id)return
  const vanilla=[...new Set([latestRelease(),...downloaded,...(!selected?[id]:[])])]
  const entries=installs.filter(x=>versionCatalog.includes(x.version)).concat(vanilla.map(version=>({version})))
  for(const x of entries){
    const b=document.createElement('button'),label=document.createElement('span'),sub=document.createElement('small')
    b.type='button';b.disabled=disabled
    const key=x.id?'instance:'+x.id:x.version
    const loader=x.loader||'vanilla'
    b.dataset.loader=loader
    b.setAttribute('aria-pressed',String(version.value===key))
    const title=loaderNames[loader]||loader
    label.textContent=x.name&&x.name!==title+' '+x.version?x.name:title
    sub.textContent=(label.textContent===title?'Minecraft':title)+' '+x.version
    label.append(sub);b.append(label)
    b.title=(x.name?x.name+' / ':'')+x.version+' '+loaderLabel(x)
    b.onclick=()=>{
      version.value=key
      version.onchange()
    }
    list.append(b)
  }
  list.scrollTop=prev
  const active=list.querySelector('[aria-pressed=true]')
  if(focused)active?.focus({preventScroll:true})
  if(active&&!el('.content').hidden){
    if(active.offsetTop<list.scrollTop)list.scrollTop=active.offsetTop
    else if(active.offsetTop+active.offsetHeight>list.scrollTop+list.clientHeight)
      list.scrollTop=active.offsetTop+active.offsetHeight-list.clientHeight
  }
}
el('#quickCreate').onclick=()=>edit(null)
el('#addons').onclick=()=>openPacks(activeInstall())
el('#tune').onclick=()=>edit(activeInstall())
el('#openDir').onclick=()=>post(JSON.stringify({action:'folder',version:gameVersion(),instance:selected?.id||''}))
