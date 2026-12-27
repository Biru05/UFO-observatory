/* Phase 12. Public IDs are the only graph state written to location.hash. */
const EvidenceSky=(()=>{
 const paths={
  plane:'M12 2Q10 2 10 9L2 14V16L10 14V18L7 21V22L12 21L17 22V21L14 18V14L22 16V14L14 9Q14 2 12 2Z',
  paper:'M6 2H15L20 7V22H5V2ZM14 2V8H20M9 12H16M9 16H15',
  forest:'M12 2L6 10H9L4 17H20L15 10H18ZM12 17V22',
  user:'M7 8A5 5 0 1 0 17 8A5 5 0 1 0 7 8M3 21Q4 15 12 15T21 21',
  archive:'M2 9L12 3L22 9ZM5 12V18M10 12V18M14 12V18M19 12V18M2 21H22',
  pin:'M12 22Q4 14 4 9A8 8 0 0 1 20 9Q20 14 12 22ZM9 9A3 3 0 1 0 15 9A3 3 0 1 0 9 9',
  radar:'M21 12A9 9 0 1 1 12 3M17 12A5 5 0 1 1 12 7M12 12L20 4M12 12H12.1',
  play:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M10 8L16 12L10 16Z',
  calendar:'M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21M8 14H9M14 14H15M8 17H9',
  sketch:'M3 4H21V20H3ZM3 16L9 10L15 16L18 13L21 16M16 8H16.1',
  shape:'M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2Z',
  Triangle:'M12 3L22 20H2ZM12 10L15 16H9Z',
  Circle:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12',
  Disk:'M2 12Q12 4 22 12Q12 20 2 12ZM7 9Q12 1 17 9M2 12H22',
  Fireball:'M21 3L16 16A7 7 0 1 1 8 8ZM6 16Q8 20 12 16',
  search:'M16 16L22 22M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10',
  network:'M10 11L5 6M14 12L19 9M12 14L10 20M6 5A2 2 0 1 1 2 5A2 2 0 1 1 6 5M22 8A2 2 0 1 1 18 8A2 2 0 1 1 22 8M12 20A2 2 0 1 1 8 20A2 2 0 1 1 12 20M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
  expand:'M4 10V4H10M14 4H20V10M20 14V20H14M10 20H4V14',
  share:'M9 8V3H21V16H16M3 8H16V21H3Z'
 }
 function make(p,tag,cls='',text=''){
  const el=document.createElement(tag)
  if(cls)el.className=cls
  if(text)el.textContent=text
  p.append(el)
  return el
 }
 function icon(p,key){
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg'),line=document.createElementNS(ns,'path')
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
  line.setAttribute('d',Object.hasOwn(paths,key)?paths[key]:paths.shape)
  svg.append(line);p.prepend(svg)
 }
 function button(p,label,fn,cls='',key){
  const b=make(p,'button',cls,label)
  b.type='button';b.onclick=fn
  if(key)icon(b,key)
  return b
 }
 const press=(b,on)=>b.setAttribute('aria-pressed',String(on))
 const fmt=n=>n.toLocaleString('en-US')
 const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 function popup(host,title){
  const dialog=make(host,'dialog','ec-pop')
  dialog.setAttribute('aria-label',title)
  const row=make(dialog,'div','ec-row')
  make(row,'h3','',title)
  button(row,'Close ×',()=>dialog.close())
  dialog.addEventListener('close',()=>dialog.remove(),{once:true})
  return dialog
 }
 function route(graph,from,to,only){
  const queue=[from],prev=new Map([[from,null]])
  for(const id of queue){
   if(id===to)break
   for(const e of graph.neighbours(id)){
    if(only&&e.compare||prev.has(e.node.id))continue
    prev.set(e.node.id,{id,edge:e});queue.push(e.node.id)
   }
  }
  if(!prev.has(to))return null
  const steps=[]
  for(let n=to;n!==from;n=prev.get(n).id)steps.unshift(prev.get(n).edge)
  return steps
 }
 let catalogue
 function mount(host,openTimeline,personal){
  const isLocal=!!personal
  const graph=isLocal?EvidenceIndex.local(personal.rows):(catalogue??=EvidenceIndex.catalogue())
  const {nodes}=graph
  let anchor,selected,edges=[],filtered=[],page=0,only=false,list=false,trail=[],limit=8
  const start=isLocal?String(personal.row.id):'newfoundland'
  host.classList.add('ec')
  const header=make(host,'div','ec-row ec-header')
  const title=make(header,'div')
  make(title,'div','ec-kicker',isLocal?'Local CSV  /  This device only':'Signal Lab   /   06')
  const h=make(title,'h2','','Evidence ')
  make(h,'em','','Constellation')
  const tools=make(header,'div','ec-tools')
  if(!isLocal){
   button(tools,'Find a record',()=>search(false),'ec-main','search')
   button(tools,'Trace path',()=>search(true),'','network')
   if(location.protocol!=='file:')button(tools,'Copy link',share,'','share')
  }else button(tools,'Back to Archive',()=>host.close())
  const message=make(host,'div','ec-msg')
  message.setAttribute('role','status')
  const copied=make(host,'input','ec-copy');copied.readOnly=true;copied.hidden=true
  copied.setAttribute('aria-label','Public view link')
  const choices=make(host,'div','ec-presets')
  if(!isLocal){
   make(choices,'span','','Start with')
   for(const [id,label] of [['newfoundland','Five files, one flight'],['rendlesham','Rendlesham Forest'],['il-2004-10-31-light','Illinois lights'],['file-87','Syria · video & PDF'],['place-0','Tehran']]){
    const b=button(choices,label,()=>move(id,false))
    b.dataset.key=id
   }
  }else make(choices,'span','',fmt(personal.rows.length)+' filtered rows · Within 30 days and either the same shape or checked coordinates within 50 km')
  const workspace=make(host,'div','ec-work')
  const left=make(workspace,'div','ec-glass')
  const controls=make(left,'div','ec-row ec-controls')
  const back=button(controls,'← Back',()=>{
   const last=trail.pop()
   only=last.only;load(last.id,last.pick,last.page)
   if(back.disabled)focusCentre()
  },'ec-back')
  const modes=make(controls,'div','ec-modes')
  const all=button(modes,'All links',()=>filter(false))
  const sources=button(modes,'Sources only',()=>filter(true))
  modes.hidden=isLocal
  const switcher=button(controls,'List view',()=>{list=!list;render()})
  const field=make(left,'div','ec-field')
  const scene=make(field,'div','ec-scene')
  const count=make(left,'div','ec-row ec-counts')
  const legend=make(count,'div','ec-key')
  const sourceCount=make(legend,'span')
  const similarCount=make(legend,'span','ec-dashed')
  const pager=make(count,'div','ec-pager')
  const prev=button(pager,'‹',()=>flip(-1))
  prev.setAttribute('aria-label','Previous connections')
  const indicator=make(pager,'span')
  const next=button(pager,'›',()=>flip(1))
  next.setAttribute('aria-label','Next connections')
  const detail=make(workspace,'section','ec-card')
  detail.setAttribute('aria-label','Selected record')
  const hint=make(host,'div','ec-hint')
  make(hint,'span','',isLocal?'Private comparison. No row is sent to Signal Lab or saved to a link.':'Select a point to inspect it. Solid lines follow source records or fields. Dashed lines show similarities, never proof of a shared event.')
  const motion=button(hint,'Pause motion',()=>{
   const paused=host.classList.toggle('ec-paused')
   motion.textContent=paused?'Resume motion':'Pause motion'
  },'ec-motion')
  const methods=make(host,'details','ec-method')
  make(methods,'summary','','How connections are made')
  const paras=isLocal?[
   'This view uses only the rows currently matching your Archive filters. Each row is compared with the centre using recorded calendar dates. Unknown, other and unspecified shapes cannot match by shape.',
   'Distance uses the supplied coordinates only when both cities passed the reference checks. Matches on both shape and distance appear first, then the smallest date gaps. The points in this diagram have no geographic scale.'
  ]:[
   'Each point represents one catalogue entry, case, collection, or aggregate. The rings arrange them for reading. Distance and brightness do not measure confidence. A solid link can indicate the same PDF, membership in an index, a cited reference or a reporting group within a month. Several files can repeat one account.',
   'Dashed links compare shared topics identified in the archive descriptions, or matching agency and indexed location. Select a point to see the reason. Sources only removes comparisons. Trace path finds a route with the fewest links under the selected rule. A path through an agency or collection does not establish corroboration.',
   'NUFORC contributes 106 groups of at least four reports with the same recorded date, state and shape, from 50,835 reports across the 50 states in 2000–2013. Groups match on date, or on a specific shape plus the same state or a gap of at most seven days. Unknown, other and unspecified labels do not match by shape. The monthly context includes every shape and smaller groups.',
   'PURSUE Release 01 uses the 162-entry index. The Greer library, UK National Archives and university guides are separate sources. Open the references on individual records to review them online. The Kaggle demonstration sample is excluded.'
  ]
  paras.forEach(t=>make(methods,'p','',t))
  function status(text=''){message.textContent=text;copied.hidden=true}
  function save(){
   if(isLocal)return
   const q=new URLSearchParams({focus:anchor.id})
   if(selected)q.set('item',selected)
   if(only)q.set('links','sources')
   host.viewHash='#constellation?'+q
   if(location.hash.split('?')[0]==='#constellation'&&location.hash!==host.viewHash)
    history.replaceState(history.state,'',host.viewHash)
  }
  async function share(){
   const url=location.origin+location.pathname+host.viewHash
   try{await navigator.clipboard.writeText(url);status('Public view link copied.')}
   catch{status('Copy this view link.');copied.hidden=false;copied.value=url;copied.select()}
  }
  function load(id,pick=null,at=0){
   status()
   anchor=nodes.get(id)
   edges=graph.neighbours(id)
   filtered=only?edges.filter(e=>!e.compare):edges
   limit=field.clientWidth<520?4:8
   const k=pick?filtered.findIndex(e=>(e.node?.id||String(e.row?.id))===pick):-1
   selected=k<0?null:pick
   page=k<0?Math.min(at,Math.max(0,Math.ceil(filtered.length/limit)-1)):Math.floor(k/limit)
   render()
  }
  function move(id,rule=only){
   if(id!==anchor.id){
    trail.push({id:anchor.id,pick:selected,page,only})
    if(trail.length>50)trail.shift()
   }
   only=rule;load(id)
  }
  function focusCentre(){
   scene.querySelector('.ec-centre')?.focus({preventScroll:true})
   if(left.getBoundingClientRect().top<0)left.scrollIntoView({block:'start'})
  }
  function filter(v){only=v;load(anchor.id,selected)}
  function flip(n){
   page+=n;selected=null;status();render()
   if((n<0?prev:next).disabled)(n<0?next:prev).focus({preventScroll:true})
  }
  function current(){
   return filtered.slice(page*limit,page*limit+limit).map(e=>e.node?e:{...e,node:graph.entry(e.row)})
  }
  function select(id){
   selected=id===anchor.id?null:id
   status();inspect()
   if(workspace.clientWidth<850&&detail.getBoundingClientRect().top>innerHeight-150)
    detail.scrollIntoView({block:'nearest'})
  }
  function inspect(){
   const e=current().find(v=>v.node.id===selected)
   scene.querySelectorAll('button').forEach(b=>press(b,b.dataset.id===(selected||anchor.id)))
   scene.querySelectorAll('.ec-line').forEach(l=>l.classList.toggle('ec-lit',l.dataset.id===selected))
   detail.replaceChildren()
   const top=make(detail,'div','ec-row')
   const text=e?(e.compare?'Similarity':'Source link'):'In focus'
   const live=make(top,'span','ec-kicker',text)
   live.setAttribute('role','status')
   const expand=button(top,'',()=>{
    const dlg=popup(host,'Record details')
    card(dlg,e,true);dlg.showModal()
   },'ec-expand','expand')
   expand.setAttribute('aria-label','Expand record details')
   card(detail,e,false)
   save()
  }
  function card(parent,e,large){
   const n=e?e.node:anchor
   const tag=make(parent,'div','ec-meta',n.kind+'  /  '+n.meta)
   tag.dir='auto'
   make(parent,'h3','ec-title',n.title)
   if(e){
    const why=make(parent,'div','ec-why'+(e.compare?' ec-sim':''))
    make(why,'b','','Linked to '+anchor.short)
    make(why,'div','',e.why)
   }
   make(parent,'p','ec-body',n.body)
   if(n.question)make(parent,'div','ec-question',n.question)
   if(!e){
    const stats=make(parent,'div','ec-stats')
    if(!isLocal)stat(stats,'Source links',edges.filter(x=>!x.compare).length)
    stat(stats,'Similarities',edges.filter(x=>x.compare).length)
   }
   const actions=make(parent,'div','ec-actions')
   function leave(){if(large)parent.close()}
   if(e){
    button(actions,'Centre on this record',()=>{leave();move(n.id);focusCentre()},'ec-main','network')
    if(!large)button(actions,'Return to centre',()=>{select(anchor.id);focusCentre()})
   }
   if(n.month){
    button(actions,'Replay month →',()=>{
     leave()
     const {state,date}=n.month
     openTimeline('#time-machine?clock=observed&state='+state+'&year='+date.slice(0,4)+'&month='+Number(date.slice(5,7)))
    })
   }
   for(const [label,url] of n.links){
    const a=make(actions,'a','',label+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer'
   }
   if(isLocal&&!e&&!filtered.length)
    make(parent,'p','ec-body','No similar row in these filters. Broaden the Archive selection and try again.')
  }
  function stat(parent,label,n){
   const stat=make(parent,'div')
   make(stat,'strong','',fmt(n));make(stat,'span','',label)
  }
  function render(){
   const active=document.activeElement
   const refocus=scene.contains(active)
   choices.querySelectorAll('button').forEach(b=>press(b,b.dataset.key===anchor.id))
   back.disabled=!trail.length
   press(all,!only);press(sources,only);switcher.textContent=list?'Graph view':'List view'
   scene.replaceChildren();scene.scrollTop=0;scene.classList.toggle('ec-list',list)
   scene.classList.toggle('ec-small',!list&&limit===4)
   const visible=current()
   const total=Math.ceil(filtered.length/limit)
   pager.hidden=total<=1;indicator.textContent=(page+1)+' / '+total
   prev.disabled=page===0;next.disabled=page+1>=total
   const direct=edges.filter(e=>!e.compare).length
   sourceCount.hidden=isLocal
   sourceCount.textContent=direct+' source '+(direct===1?'link':'links')
   const comp=edges.length-direct
   similarCount.textContent=only?comp+' hidden':fmt(comp)+(comp===1?' similarity':' similarities')
   if(!list){
    make(scene,'div','ec-orbits').setAttribute('aria-hidden','true')
    const coords=layout(visible.length,limit===4)
    visible.forEach((edge,i)=>{
     const [x,y]=coords[i]
     const line=make(scene,'div','ec-line'+(edge.compare?' ec-sim':''))
     line.dataset.id=edge.node.id
     const dx=(x-50)*field.clientWidth/100,dy=(y-46)*field.clientHeight/100
     line.style.width=Math.hypot(dx,dy)+'px'
     line.style.transform='rotate('+Math.atan2(dy,dx)+'rad)'
     line.style.setProperty('--delay',(-.57*i)+'s')
    })
    point(anchor,50,46,null)
    visible.forEach((e,i)=>point(e.node,...coords[i],e))
   }else{
    point(anchor,0,0,null)
    visible.forEach(e=>point(e.node,0,0,e))
   }
   if(!visible.length)make(scene,'div','ec-empty',only?'No direct links here. Choose All links to see comparisons.':'No connections in this selection.')
   inspect()
   if(refocus){
    const buttons=[...scene.querySelectorAll('button')]
    const target=buttons.find(b=>b.dataset.id===active.dataset.id)||buttons[0]
    target.focus({preventScroll:true})
   }
  }
  function point(n,x,y,e){
   const b=button(scene,'',()=>select(n.id),'ec-point '+(!e?'ec-centre':e.compare?'ec-sim':''))
   b.dataset.id=n.id;b.style.left=x+'%';b.style.top=y+'%'
   const kind=!e?'Centre':e.compare?'Similarity':'Source link'
   b.setAttribute('aria-label',[kind,n.title,n.meta,n.id.startsWith('file-')?n.short:''].join(' '))
   const circle=make(b,'span','ec-dot')
   icon(circle,n.shape||n.icon)
   const label=make(b,'span','ec-label')
   make(label,'span','',list?n.title:n.short)
   make(label,'small','',list?kind+' · '+n.meta:n.tag||(n.id.startsWith('file-')?n.kind+' #'+(Number(n.id.slice(5))+1):n.kind))
   b.title=n.title+' · '+n.meta
  }
  function layout(n,small){
   if(n===1)return [[50,14]]
   if(n===2)return small?[[50,13],[50,79]]:[[16,46],[84,46]]
   if(small)return n===3?[[24,14],[76,14],[50,79]]:[[24,14],[76,14],[76,79],[24,79]]
   return Array.from({length:n},(_,i)=>{
    const a=i*2*Math.PI/n-Math.PI/2
    return [50+36*Math.cos(a),46+33*Math.sin(a)]
   })
  }
  function search(trace){
   const dlg=popup(host,trace?'Trace a path':'Find a record')
   const prompt=make(dlg,'p','ec-body',trace?'From '+anchor.title+' · '+(only?'Sources only':'All links'):'Search cases, records, places, shapes and dates.')
   const bar=make(dlg,'div','ec-search')
   const q=make(bar,'input')
   q.type='search';q.placeholder='Try Tehran, Triangle or 1980';q.setAttribute('aria-label','Search records')
   const group=make(bar,'select');group.setAttribute('aria-label','Record type')
   group.add(new Option('All types',''))
   const items=[...nodes.values()]
   for(const k of [...new Set(items.map(n=>n.kind))].sort())group.add(new Option(k,k))
   const info=make(dlg,'p','ec-meta');info.setAttribute('role','status')
   const results=make(dlg,'div','ec-results')
   function show(){
    const terms=fold(q.value).trim().split(/\s+/)
    const found=items.filter(n=>{
     if(trace&&n.id===anchor.id||group.value&&n.kind!==group.value)return false
     const hay=fold([n.title,n.id,n.meta,n.short,n.body].join(' '))
     return terms.every(t=>hay.includes(t))
    })
    info.textContent=found.length?fmt(found.length)+(found.length===1?' record':' records'):'No results. Try another name or clear the type filter.'
    results.replaceChildren()
    for(const n of found){
     const b=button(results,'',()=>{
      if(trace)showPath(n)
      else{dlg.close();move(n.id);focusCentre()}
     })
     make(b,'strong','',n.title);make(b,'small','',n.kind+' · '+n.meta)
    }
    results.scrollTop=0
   }
   function showPath(target){
    const path=route(graph,anchor.id,target.id,only)
    results.replaceChildren()
    const again=button(results,'← Search again',()=>{show();q.focus()})
    const changes=path?.filter(e=>e.compare).length
    info.textContent=path?path.length+(path.length===1?' link · ':' links · ')+changes+(changes===1?' similarity':' similarities'):
     'No path to '+target.title+' under this rule. This only describes the indexed records.'
    if(path){
     const chain=make(results,'div','ec-chain')
     make(chain,'strong','',anchor.title)
     path.forEach(e=>{
      const b=button(chain,'',()=>{dlg.close();move(e.node.id);focusCentre()},e.compare?'ec-sim':'')
      make(b,'small','',(e.compare?'Similarity':'Source link')+' · '+e.why)
      make(b,'strong','',e.node.title+' →')
     })
     make(chain,'p','ec-body',route(graph,anchor.id,target.id,true)?
      'A path exists using source links alone. It can still pass through a shared catalogue.':
      'Without comparisons this path disappears. Treat it as a research lead.')
    }
    results.scrollTop=0;again.focus({preventScroll:true})
   }
   q.oninput=group.onchange=show;show();dlg.showModal();q.focus()
  }
  host.restoreView=hash=>{
   if(isLocal){load(start);return}
   const q=new URLSearchParams(hash.split('?')[1]||'')
   const requested=q.get('focus')||start
   only=q.get('links')==='sources'
   load(nodes.has(requested)?requested:start,q.get('item'))
   if(!nodes.has(requested))status('Unrecognised record. Showing Newfoundland.')
   else if(q.has('item')&&!selected)status('This connection is unavailable in the selected view.')
  }
  let w=0,hgt=0
  const observer=new ResizeObserver(()=>{
   if(!field.clientWidth){w=hgt=0;return}
   if(!anchor)return
   const width=field.clientWidth,height=field.clientHeight
   if(width===w&&height===hgt)return
   w=width;hgt=height
   const offset=page*limit
   limit=w<520?4:8
   const k=selected?filtered.findIndex(e=>(e.node?.id||String(e.row?.id))===selected):offset
   page=Math.floor(Math.max(0,k)/limit)
   render()
  })
  observer.observe(field)
  return ()=>observer.disconnect()
 }
 function local(rows,row,trigger){
  const dlg=make(document.body,'dialog','ec-local')
  dlg.setAttribute('aria-label','Local Evidence Constellation')
  const cleanup=mount(dlg,null,{rows,row})
  dlg.addEventListener('close',()=>{cleanup();dlg.remove();trigger.focus({preventScroll:true})},{once:true})
  dlg.showModal();dlg.restoreView()
 }
 return {mount,local}
})()
