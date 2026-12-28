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
 function route(graph,from,to,rule){
  const queue=[from],prev=new Map([[from,null]])
  for(const id of queue){
   if(id===to)break
   for(const e of graph.neighbours(id,rule)){
    if(prev.has(e.node.id))continue
    prev.set(e.node.id,{id,edge:e});queue.push(e.node.id)
   }
  }
  if(!prev.has(to))return null
  const steps=[]
  for(let n=to;n!==from;n=prev.get(n).id)steps.unshift(prev.get(n).edge)
  return steps
 }
 const guides={
  newfoundland:['Five files, one flight','Do five files describe five sightings?','Trace the pilot account','doc-18717'],
  rendlesham:['Rendlesham Forest','Does the UK review count as a second sighting?','Follow the UK review','rendlesham-review'],
  'il-2004-10-31-light':['Illinois lights','How much of October came from lights on this night?','Check the monthly total','month-il-2004-10'],
  'file-87':['Syria · video & PDF','How many entries use this mission report?','Follow the shared PDF','file-47'],
  'place-0':['Tehran','What links two flights on different continents?','Trace to Newfoundland','newfoundland']
 }
 let catalogue
 function mount(host,openTimeline,personal){
  const isLocal=!!personal
  const graph=isLocal?EvidenceIndex.local(personal.rows):(catalogue??=EvidenceIndex.catalogue())
  const {nodes}=graph
  const {rules,labels}=EvidenceIndex
  const relationLabel=e=>labels[e.type]||'Local comparison'
  const key=e=>e.node?.id??String(e.row.id)
  let anchor,selected,edges=[],filtered=[],matches=[],page=0,rule='focused',list=false,trail=[],limit=8,termsById
  const start=isLocal?String(personal.row.id):'newfoundland'
  host.classList.add('ec')
  const header=make(host,'div','ec-row ec-header')
  const title=make(header,'div')
  make(title,'div','ec-kicker',isLocal?'Local CSV  /  This device only':'Signal Lab   /   06')
  const h=make(title,'h2','','Evidence ')
  make(h,'em','','Constellation')
  window.FieldGuide?.add(h,'graph')
  const tools=make(header,'div','ec-tools')
  if(!isLocal){
   button(tools,'Find a record',()=>search(false),'ec-main','search')
   button(tools,'Trace path',()=>search(true),'','network')
   if(location.protocol!=='file:')button(tools,'Copy link',share,'','share')
  }else button(tools,'Back to Archive',()=>host.close())
  const message=make(host,'div','ec-msg')
  message.setAttribute('role','status')
  const announce=make(host,'div','ec-sr')
  announce.setAttribute('role','status')
  announce.setAttribute('aria-atomic','true')
  const copied=make(host,'input','ec-copy');copied.readOnly=true;copied.hidden=true
  copied.setAttribute('aria-label','Public view link')
  const choices=make(host,'div','ec-presets')
  const guide=make(choices,'select','ec-guide')
  if(!isLocal){
   make(choices,'span','','Investigations')
   guide.setAttribute('aria-label','Choose an investigation')
   guide.add(new Option('Choose an investigation…',''))
   for(const [id,[name,question]] of Object.entries(guides)){
    const b=button(choices,name,()=>move(id))
    b.dataset.key=id;b.title=question
    guide.add(new Option(name,id))
   }
   guide.onchange=()=>{if(guide.value)move(guide.value)}
  }else{
   guide.remove()
   make(choices,'span','',fmt(personal.rows.length)+' filtered rows · Within 30 days and either the same shape or checked coordinates within 50 km')
  }
  const crumbs=make(host,'div','ec-trail')
  crumbs.setAttribute('role','group')
  crumbs.setAttribute('aria-label','Investigation history')
  const workspace=make(host,'div','ec-work')
  const left=make(workspace,'div','ec-glass')
  const controls=make(left,'div','ec-row ec-controls')
  const back=button(controls,'← Back',()=>goBack(trail.length-1),'ec-back')
  back.title='Return to the previous record with the current evidence rule'
  const modes=make(controls,'div','ec-modes')
  modes.setAttribute('role','group')
  modes.setAttribute('aria-label','Connection rules')
  const filters={}
  if(!isLocal)for(const [id,[name,description]] of Object.entries(rules)){
   const b=filters[id]=button(modes,name,()=>filter(id))
   b.title=description
   b.setAttribute('aria-description',description)
  }
  modes.hidden=isLocal
  const switcher=button(controls,'List view',()=>{
   const offset=firstOffset()
   list=!list
   load(anchor.id,selected,Math.floor(offset/pageSize()))
   switcher.focus({preventScroll:true})
  })
  const explanation=make(left,'div','ec-definition')
  explanation.hidden=isLocal
  const searchBar=make(left,'div','ec-search ec-neighbours')
  const query=make(searchBar,'input')
  query.type='search'
  query.placeholder='Search connections'
  query.setAttribute('aria-label','Search connections')
  query.autocomplete='off'
  const clear=button(searchBar,'Clear',()=>{query.value='';narrow();query.focus()})
  const range=make(searchBar,'span','ec-range')
  const field=make(left,'div','ec-field')
  const scene=make(field,'div','ec-scene')
  const count=make(left,'div','ec-row ec-counts')
  const legend=make(count,'div','ec-key')
  const sourceCount=make(legend,'span')
  const similarCount=make(legend,'span','ec-dashed')
  const omitted=make(legend,'small','ec-omitted')
  const pager=make(count,'div','ec-pager')
  const prev=button(pager,'‹',()=>flip(-1))
  prev.setAttribute('aria-label','Previous connections')
  const indicator=make(pager,'span')
  const next=button(pager,'›',()=>flip(1))
  next.setAttribute('aria-label','Next connections')
  const compare=button(left,'',compareRules,'ec-compare')
  compare.hidden=isLocal
  const detail=make(workspace,'section','ec-card')
  detail.setAttribute('aria-label','Selected record')
  detail.tabIndex=-1
  const hint=make(host,'div','ec-hint')
  make(hint,'span','',isLocal?'Private comparison. No row is sent to Signal Lab or saved to a link.':'Select a point to inspect it. Solid lines follow source records or fields. Dashed lines compare topics or patterns. Dotted lines show agency and area matches. None establishes independent testimony.')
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
   'Each point represents one catalogue entry, case, collection, or aggregate. The rings arrange them for reading. Distance and brightness do not measure confidence. A solid link can indicate an explicit index pairing, the same PDF, membership in an index, a cited reference or a reporting group within a month. Several files can repeat one account.',
   'Focused keeps shared topics from the archive descriptions and report patterns. All links adds 447 agency and area comparisons. Sources only removes all similarities. Trace path uses the fewest links under the selected rule. An agency or collection can connect unrelated records. The four entries with no listed agency remain searchable without linking them by the missing value.',
   'The historical archive contributes 106 groups of at least four reports with the same recorded date, state and shape, from 50,835 reports across the 50 states in 2000–2013. Groups match on date, or on a specific shape plus the same state or a gap of at most seven days. Unknown, other and unspecified labels do not match by shape. The monthly context includes every shape and smaller groups.',
   'PURSUE Release 01 uses the 162-entry index. The Greer library, UK National Archives and university guides are separate sources. Open the references on individual records to review them online. The local practice sample is excluded.'
  ]
  paras.forEach(t=>make(methods,'p','',t))
  function status(text=''){message.textContent=text;copied.hidden=true}
  // A list search narrows the visible rows only. Rule totals always refer to the full graph.
  const pageSize=()=>list&&!isLocal?20:field.clientWidth<520?4:8
  function firstOffset(){
   return matches===filtered?page*limit:Math.max(0,filtered.indexOf(matches[page*limit]))
  }
  function narrow(){
   const words=fold(query.value).trim().split(/\s+/).filter(Boolean)
   matches=words.length?filtered.filter(({node,why,type})=>{
    const text=fold([node.title,node.id,node.short,node.kind,node.meta,labels[type],why].join(' '))
    return words.every(word=>text.includes(word))
   }):filtered
   page=0;selected=null;status();render()
  }
  query.oninput=narrow
  function goBack(i){
   if(i<0)return
   const last=trail[i]
   trail.length=i
   load(last.id,last.pick,Math.floor(last.offset/limit))
   focusCentre()
  }
  function historyRow(){
   crumbs.replaceChildren()
   crumbs.hidden=!trail.length&&anchor.id===start&&rule==='focused'&&!selected&&!page&&!list
   if(crumbs.hidden)return
   if(trail.length>2)make(crumbs,'span','','…')
   for(let i=Math.max(0,trail.length-2);i<trail.length;i++){
    const n=nodes.get(trail[i].id)
    const b=button(crumbs,n.short,()=>goBack(i))
    b.title='Return to '+n.title
    make(crumbs,'span','','›')
   }
   make(crumbs,'strong','',anchor.short)
   button(crumbs,'Reset view',()=>{
    trail=[];list=false;rule='focused';load(start);focusCentre()
   },'ec-reset').title='Clear the trail and restore the opening view'
  }
  function save(){
   if(isLocal)return
   const q=new URLSearchParams({focus:anchor.id})
   if(selected)q.set('item',selected)
   q.set('links',rule)
   if(list)q.set('view','list')
   // Never put search text in a link. A selection takes priority over a page offset.
   const offset=firstOffset()
   if(!selected&&offset)q.set('offset',offset)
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
   filtered=isLocal?edges:graph.neighbours(id,rule)
   matches=filtered
   query.value=''
   limit=pageSize()
   const k=pick?filtered.findIndex(e=>key(e)===pick):-1
   selected=k<0?null:pick
   page=k<0?Math.min(at,Math.max(0,Math.ceil(filtered.length/limit)-1)):Math.floor(k/limit)
   render()
  }
  function move(id){
   if(id!==anchor.id){
    trail.push({id:anchor.id,pick:selected,offset:firstOffset()})
    if(trail.length>50)trail.shift()
   }
   load(id)
  }
  function focusCentre(){
   scene.querySelector('.ec-centre')?.focus({preventScroll:true})
   if(left.getBoundingClientRect().top<0)left.scrollIntoView({block:'start'})
  }
  function filter(v){
   if(rule===v)return
   rule=v
   const previous=selected
   load(anchor.id,selected)
   if(previous&&!selected)status('The selected connection is hidden under this rule.')
  }
  function flip(n){
   page+=n;selected=null;status();render()
   if(list)scene.querySelector('button:not(.ec-centre)')?.focus()
   else if((n<0?prev:next).disabled)(n<0?next:prev).focus({preventScroll:true})
  }
  function current(){
   return matches.slice(page*limit,page*limit+limit).map(e=>e.node?e:{...e,node:graph.entry(e.row)})
  }
  function select(id){
   selected=id===anchor.id?null:id
   status();inspect()
   if(selected&&workspace.clientWidth<850){
    detail.focus({preventScroll:true})
    detail.scrollIntoView({block:'nearest'})
   }
  }
  function inspect(){
   historyRow()
   const e=current().find(v=>v.node.id===selected)
   scene.querySelectorAll('button').forEach(b=>press(b,b.dataset.id===(selected||anchor.id)))
   scene.querySelectorAll('.ec-line').forEach(l=>l.classList.toggle('ec-lit',l.dataset.id===selected))
   detail.replaceChildren()
   const top=make(detail,'div','ec-row')
   const text=e?relationLabel(e):'In focus'
   make(top,'span','ec-kicker',text)
   announce.textContent=e?e.node.title+'. '+text+'. '+e.why:
    !searchBar.hidden?anchor.title+'. '+range.textContent:
    anchor.title+'. '+(isLocal?'':rules[rule][0]+'. ')+filtered.length+' connections. Page '+(page+1)+' of '+Math.max(1,Math.ceil(filtered.length/limit))+'.'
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
    const why=make(parent,'div','ec-why'+(e.type==='context'?' ec-area':e.compare?' ec-sim':''))
    make(why,'b','','Linked to '+anchor.short)
    make(why,'div','',e.why)
   }
   if(n.warning)make(parent,'p','ec-body serial-review',n.warning)
   make(parent,'p','ec-body',n.body)
   if(n.samePDF){
    const badge=make(parent,'div','ec-repeat')
    make(badge,'strong','',n.samePDF.length+' entries · 1 shared PDF')
    make(badge,'span','','Count the PDF once. Linked videos may differ.')
    if(large)make(badge,'small','','Release 01 · '+n.samePDF.map(id=>'#'+(Number(id.slice(5))+1)).join(', '))
   }
   if(['doc-18717','doc-18602','doc-18727','doc-18613','doc-18568'].includes(n.id))
    make(parent,'p','ec-note','These files belong to one case. Independence of the accounts is unverified.')
   const investigation=!e&&!isLocal?guides[n.id]:null
   if(investigation||n.question)make(parent,'div','ec-question',investigation?.[1]||n.question)
   if(!e){
    const stats=make(parent,'div','ec-stats')
    if(!isLocal)stat(stats,'Source links',filtered.filter(x=>!x.compare).length)
    stat(stats,'Similarities shown',isLocal?filtered.length:filtered.filter(x=>x.compare).length)
    if(n.meta.includes('Agency unlisted'))make(parent,'p','ec-note','The agency field is blank. A missing value cannot establish an agency link.')
   }
   const actions=make(parent,'div','ec-actions')
   function leave(){if(large)parent.close()}
   if(investigation){
    const [, ,cta,target]=investigation
    button(actions,cta,()=>{leave();search(true,nodes.get(target))},'ec-main','network')
   }
   if(e){
    button(actions,'Centre on this record',()=>{leave();move(n.id);focusCentre()},'ec-main','network')
    if(!large&&list)button(actions,'Back to selected row',()=>scene.querySelector('[aria-pressed=true]')?.focus())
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
    const a=make(actions,'a','',label+' ↗︎');a.href=url;a.target='_blank';a.rel='noopener noreferrer'
   }
   if(isLocal&&!e&&!filtered.length)
    make(parent,'p','ec-body','No similar row in these filters. Broaden the Archive selection and try again.')
  }
  function stat(parent,label,n){
   const stat=make(parent,'div')
   make(stat,'strong','',fmt(n));make(stat,'span','',label)
  }
  function compareRules(){
   const dlg=popup(host,'Compare connection rules')
   make(dlg,'p','ec-body','From '+anchor.title+' · Direct means one step. Indirect counts other records reachable in two or more steps. Each entry counts once.')
   const table=make(dlg,'table','ec-matrix')
   make(table,'caption','','Other records reachable from here')
   const head=make(make(table,'thead'),'tr')
   for(const t of ['Rule','Direct','Indirect','Total'])make(head,'th','',t).scope='col'
   const body=make(table,'tbody')
   for(const id of [...Object.keys(rules),'unindexed']){
    const row=make(body,'tr',id===rule?'ec-active':'')
    const cell=make(row,'th');cell.scope='row'
    if(id==='unindexed')cell.textContent='Sources without indexes'
    else{
     const b=button(cell,rules[id][0],()=>{dlg.close();filter(id);filters[id].focus()})
     press(b,rule===id)
    }
    const {direct,indirect,reach}=graph.stats(anchor.id,id)
    for(const n of [direct,indirect,reach])make(row,'td','',fmt(n))
   }
   const src=graph.stats(anchor.id,'sources'),strict=graph.stats(anchor.id,'unindexed')
   const loss=src.reach-strict.reach
   make(dlg,'div','ec-question',loss?
    fmt(loss)+' reachable '+(loss===1?'entry depends':'entries depend')+' on a shared agency or catalogue in Sources only.':
    'Removing agency and catalogue links leaves the same set of reachable source records.')
   make(dlg,'p','ec-body','The last row tests what happens if all 168 index memberships are removed as well. These counts measure connectivity. They cannot establish independent observations.')
   const scope=graph.stats(anchor.id,rule)
   make(dlg,'div','ec-kicker','Whole catalogue · '+rules[rule][0])
   const totals=make(dlg,'div','ec-stats')
   stat(totals,'Links',scope.links);stat(totals,'Separate groups',scope.components)
   make(dlg,'p','ec-body',nodes.size+' entries, including single records with no links. A separate group has no path to the rest of the catalogue under this rule.')
   dlg.showModal()
  }
  function render(){
   const active=document.activeElement
   const refocus=scene.contains(active)
   choices.querySelectorAll('button').forEach(b=>press(b,b.dataset.key===anchor.id))
   back.disabled=!trail.length
   if(!isLocal){
    guide.value=Object.hasOwn(guides,anchor.id)?anchor.id:''
    for(const [id,b] of Object.entries(filters))press(b,rule===id)
    explanation.textContent=rules[rule][1]
    const {direct,indirect}=graph.stats(anchor.id,rule)
    compare.replaceChildren()
    make(compare,'span','',direct+' direct · '+indirect+' indirect')
    make(compare,'strong','','Compare rules →')
    compare.title='See which paths survive when similarities and index memberships are removed'
   }
   switcher.textContent=list?'Graph view':'List view'
   scene.replaceChildren();scene.scrollTop=0;scene.classList.toggle('ec-list',list)
   scene.classList.toggle('ec-small',!list&&limit===4)
   const visible=current()
   searchBar.hidden=isLocal||!list||!filtered.length
   clear.disabled=!query.value
   const span=visible.length?(page*limit+1)+'–'+(page*limit+visible.length)+' of '+matches.length:'0'
   const count=filtered.length===1?' connection':' connections'
   const results=matches.length===1?' match':' matches'
   range.textContent=span+(matches===filtered?count:results+' · '+filtered.length+count)
   const total=Math.ceil(matches.length/limit)
   pager.hidden=total<=1;indicator.textContent=(page+1)+' / '+total
   prev.disabled=page===0;next.disabled=page+1>=total
   const direct=isLocal?0:filtered.filter(e=>!e.compare).length
   sourceCount.hidden=isLocal
   sourceCount.textContent=direct+' source '+(direct===1?'link':'links')
   const broad=isLocal?0:filtered.filter(e=>e.type==='context').length
   const comp=filtered.length-direct-broad
   similarCount.textContent=fmt(comp)+(comp===1?' similarity':' similarities')
   const hidden=edges.length-filtered.length
   omitted.hidden=!broad&&!hidden
   omitted.textContent=broad?broad+' area matches':hidden+' hidden'
   omitted.classList.toggle('ec-broad',!!broad)
   w=field.clientWidth;hgt=field.clientHeight
   if(!list){
    make(scene,'div','ec-orbits').setAttribute('aria-hidden','true')
    const coords=layout(visible.length,limit===4)
    visible.forEach((edge,i)=>{
     const [x,y]=coords[i]
     const line=make(scene,'div','ec-line'+(edge.compare?' ec-sim':''))
     line.dataset.id=edge.node.id;line.classList.toggle('ec-context',edge.type==='context')
     const dx=(x-50)*w/100,dy=(y-46)*hgt/100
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
   if(!visible.length)make(scene,'div','ec-empty',filtered.length?'No matching connections. Try another search or clear the filter.':edges.length?'No connections under this rule. Try All links.':'No other record is linked here.')
   inspect()
   if(list&&selected){
    const row=scene.querySelector('[aria-pressed=true]')
    scene.scrollTop=Math.max(0,row.offsetTop-(scene.clientHeight-row.offsetHeight)/2)
   }
   if(refocus){
    const buttons=[...scene.querySelectorAll('button')]
    const target=buttons.find(b=>b.dataset.id===active.dataset.id)||buttons[0]
    target.focus({preventScroll:true})
   }
  }
  function point(n,x,y,e){
   const b=button(scene,'',()=>select(n.id),'ec-point '+(!e?'ec-centre':e.compare?'ec-sim':''))
   b.dataset.id=n.id;b.style.left=x+'%';b.style.top=y+'%'
   const kind=!e?'Centre':relationLabel(e)
   if(e?.type==='context')b.classList.add('ec-context')
   b.setAttribute('aria-label',[kind,n.title,n.meta,n.id.startsWith('file-')?n.short:''].join(' '))
   const circle=make(b,'span','ec-dot')
   icon(circle,n.shape||n.icon)
   const label=make(b,'span','ec-label')
   make(label,'span','',list?n.title:n.short)
   make(label,'small','',list?kind+' · '+n.meta:n.tag||(n.id.startsWith('file-')?n.kind+' #'+(Number(n.id.slice(5))+1):n.kind))
   b.title=n.title+' · '+n.meta+(e?' · '+kind+' · '+e.why:'')
   if(e)b.setAttribute('aria-description',e.why)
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
  function search(trace,destination){
   const dlg=popup(host,trace?'Trace a path':'Find a record')
   make(dlg,'p','ec-body',trace?'From '+anchor.title+' · '+rules[rule][0]:'Search cases, records, places, shapes and dates.')
   const bar=make(dlg,'div','ec-search')
   const q=make(bar,'input')
   q.type='search';q.placeholder='Try Tehran, Triangle or 1980';q.setAttribute('aria-label','Search records')
   const group=make(bar,'select');group.setAttribute('aria-label','Record type')
   group.add(new Option('All types',''))
   const items=[...nodes.values()]
   termsById??=new Map(items.map(n=>[n.id,fold([n.title,n.id,n.meta,n.short,n.body].join(' '))]))
   for(const k of [...new Set(items.map(n=>n.kind))].sort())group.add(new Option(k,k))
   const info=make(dlg,'p','ec-meta');info.setAttribute('role','status')
   const results=make(dlg,'div','ec-results')
   function show(){
    const terms=fold(q.value).trim().split(/\s+/)
    const found=items.filter(n=>{
     if(trace&&n.id===anchor.id||group.value&&n.kind!==group.value)return false
     const hay=termsById.get(n.id)
     return terms.every(t=>hay.includes(t))
    })
    info.textContent=found.length?fmt(found.length)+(found.length===1?' record':' records'):'No results. Try another name or clear the type filter.'
    results.replaceChildren()
    const more=button(results,'',()=>batch(true))
    let offset=0
    function batch(advance=false){
     const part=found.slice(offset,offset+24)
     for(const n of part){
      const b=button(results,'',()=>{
       if(trace)showPath(n)
       else{dlg.close();move(n.id);focusCentre()}
      })
      make(b,'strong','',n.title);make(b,'small','',n.kind+' · '+n.meta)
     }
     offset+=part.length
     more.hidden=offset>=found.length
     more.textContent='Show more · '+offset+' of '+found.length
     results.append(more)
     if(advance)results.children[offset-part.length].focus()
    }
    batch()
    results.scrollTop=0
   }
   function showPath(target){
    const path=route(graph,anchor.id,target.id,rule)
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
      make(b,'small','',relationLabel(e)+' · '+e.why)
      make(b,'strong','',e.node.title+' →')
     })
     const sourcePath=route(graph,anchor.id,target.id,'sources')
     make(chain,'p','ec-body',!sourcePath?
      'Without comparisons this path disappears. Treat it as a research lead.':
      !route(graph,anchor.id,target.id,'unindexed')?
      'Every source-only path here needs a shared index. A catalogue can contain unrelated events.':
      'A source path survives without index membership. This does not establish independent testimony.')
    }else{
     const alternative=route(graph,anchor.id,target.id,'all')
     make(results,'p','ec-body',alternative?
      'A route exists under All links. It requires a comparison excluded by your current rule.':
      'These records are in separate groups even under All links. No link has been inferred to bridge the gap.')
    }
    results.scrollTop=0;again.focus({preventScroll:true})
   }
   q.oninput=group.onchange=show
   if(destination)showPath(destination)
   else show()
   dlg.showModal()
   if(destination)results.querySelector('button').focus()
   else q.focus()
  }
  host.restoreView=hash=>{
   if(isLocal){load(start);return}
   const q=new URLSearchParams(hash.split('?')[1]||'')
   const requested=q.get('focus')||start
   const id=nodes.has(requested)?requested:start
   const item=q.get('item')
   const mode=q.get('links')
   const legacy=!mode&&item&&graph.neighbours(id).some(e=>e.type==='context'&&e.node.id===item)
   rule=Object.hasOwn(rules,mode)?mode:legacy?'all':'focused'
   list=q.get('view')==='list'
   const offset=Number(q.get('offset'))
   const at=Number.isSafeInteger(offset)&&offset>0?Math.floor(offset/pageSize()):0
   load(id,item,at)
   if(!nodes.has(requested))status(requested==='issuer-agency-unlisted'?
    'Unlisted agencies no longer form a group. Search for “Agency unlisted” to see the four separate files.':'Unrecognised record. Showing Newfoundland.')
   else if(item&&!selected)status('This connection is unavailable in the selected view.')
   else if(legacy)status('All links restored for this older agency and area comparison.')
  }
  let w=0,hgt=0
  const observer=new ResizeObserver(()=>{
   if(!field.clientWidth){w=hgt=0;return}
   if(!anchor)return
   const width=field.clientWidth,height=field.clientHeight
   if(width===w&&height===hgt)return
   w=width;hgt=height
   const offset=page*limit
   limit=pageSize()
   const k=selected?matches.findIndex(e=>key(e)===selected):offset
   page=Math.floor(Math.max(0,k)/limit)
   render()
  })
  observer.observe(field)
  const visibility=new IntersectionObserver(([entry])=>host.classList.toggle('ec-away',!entry.isIntersecting))
  visibility.observe(field)
  return ()=>{observer.disconnect();visibility.disconnect()}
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
