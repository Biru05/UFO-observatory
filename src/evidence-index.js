// Public records have stable, allowlisted IDs. Private rows use a separate, ephemeral graph.
const EvidenceIndex=(()=>{
 const dates=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
 const day=d=>dates.format(new Date(d))
 const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-')
 const gap=(a,b)=>Math.abs(Date.parse(a)-Date.parse(b))/86400000
 const labels=Object.freeze({
  record:'Documented reference',membership:'Index membership',repeat:'Same PDF',
  month:'Monthly total',topic:'Shared topic',pattern:'Report pattern',context:'Agency and area'
 })
 const rules=Object.freeze({
  all:['All links','Includes broad matches on agency and indexed area.'],
  focused:['Focused','Hides broad agency and area matches. Keeps shared topics and report patterns.'],
  sources:['Sources only','Keeps references, shared files, totals and index membership. Hides all comparisons.']
 })
 function catalogue(){
  // Validate this edition before resolving its position-based references.
  const {files,places}=release01
  if(files.length!==162||places.length!==8||!files[18][1].includes('COMETA')||
     !files[30][1].includes('Serial 844')||!files[87][1].includes('PR31')||
     reportGroups.length!==106||reportGroups.reduce((n,r)=>n+r[3],0)!==594)
   throw Error('Unexpected evidence snapshot')
  const denominators=new Map()
  for(const [state,date,shape,n,total] of reportGroups){
   const period=state+date.slice(0,7)
   if(!Object.hasOwn(radarNames,state)||!/^20(?:0\d|1[0-3])-\d\d-\d\d$/.test(date)||
      new Date(date).toISOString().slice(0,10)!==date||!shape||!Number.isInteger(n)||n<4||
      !Number.isInteger(total)||total<n||denominators.has(period)&&denominators.get(period)!==total)
    throw Error('Invalid report group')
   denominators.set(period,total)
  }
  const nodes=new Map(),adj=new Map()
  function add(id,title,short,icon,kind,meta,body,links=[],question=''){
   if(nodes.has(id))throw Error('Duplicate catalogue key')
   const n={id,title,short,icon,kind,meta,body,links,question}
   nodes.set(id,n);adj.set(id,new Map())
   return n
  }
  function join(a,b,why,type='record'){
   if(!nodes.has(a)||!nodes.has(b)||!Object.hasOwn(labels,type)||!why)throw Error('Invalid edge')
   const compare=['topic','pattern','context'].includes(type)
   if(a===b||adj.get(a).has(b))return
   adj.get(a).set(b,{node:nodes.get(b),compare,why,type})
   adj.get(b).set(a,{node:nodes.get(a),compare,why,type})
  }
  function pairs(list,fn){list.forEach((a,i)=>list.slice(i+1).forEach(b=>fn(a,b)))}
  const {cases,records,library,groups,uk,guide}=archiveIndex
  const caseIds=['newfoundland','malmstrom','rendlesham','hottel']
  cases.forEach((c,i)=>{
   const id=caseIds[i]
   add(id,c.place,['Newfoundland','Malmstrom','Rendlesham','Hottel memo'][i],
    ['plane','radar','forest','paper'][i],'Case',c.date+' · Greer library',c.note,
    [[c.group?'Open case group':'Open library',c.group?groups[c.group][1]:library]],c.question)
   for(const [num,label,path] of c.entries){
    const key='doc-'+num
    const sub=label.split(' · ')[0]
    const witness=[18717,18602,18727].includes(num)
    add(key,label,sub.replace('Encounter sketch','Flight sketch').replace('Incident paperwork','Incident file'),
     witness?'user':num===18613?'sketch':'paper','Document','Greer library · #'+num,
     'Listed with '+c.place+' ('+c.date+'). '+(witness?'Compare what this person described with the other accounts.':'Check the document’s references before counting it as another observation.'),
     [[path?'Read document':'Find listing',path?'https://drstevengreer.com/document/'+path+'/':library+'#:~:text=Guy%20Hottel%201950']])
    join(id,key,c.group?'The Greer catalogue lists this item in its '+groups[c.group][0]+' group.':'The library lists the Hottel memo as entry 18651.')
   }
   if(c.context){
    add(id+'-review',c.context[0],i===2?'UK review':'FBI review','archive','Document',c.place,c.note,[c.context])
    join(id,id+'-review','The linked institutional review discusses this specific case.')
   }
  })
  records.forEach((r,i)=>{
   const id='trail-'+i,links=[[r.topic?'UK archive entry':'Collection guide',r.topic?uk+'#:~:text='+encodeURIComponent(r.topic):r.url]]
   if(r.extra)links.push(r.extra)
   add(id,r.name,i===0?'UK case file':i===9?'Hill papers':r.ref,'archive','Archive',r.ref+' · '+(r.date||r.years.join('–')+' · '+r.theme),r.note,links,r.question)
  })
  join('rendlesham','trail-0','The UK catalogue identifies Rendlesham correspondence under DEFE 24/1948/1. The digits 1948 belong to the file reference.')
  join('trail-0','rendlesham-review','The archive entry and review reference the same named incident.')
  join('trail-7','trail-8','Both finding aids name Richard F. Haines. The university collections are separately held.','topic')
  add('uk','UK National Archives','UK archives','archive','Index','Five selected references','Files may include later correspondence as well as contemporary records.',[['UK UFO reports',uk]])
  add('guide','Bemidji State University','Bemidji guide','archive','Index','Five selected collections','A research guide to collections held at several institutions.',[['Open research guide',guide]])
  records.forEach((r,i)=>join(r.topic?'uk':'guide','trail-'+i,r.topic?'This file is indexed in the UK National Archives guide.':'This collection is included in the Observatory’s selection from the Bemidji research guide.','membership'))
  const root='https://www.war.gov/medialink/ufo/release_1/'
  const portal='https://www.war.gov/UFO/release/01/'

  const indexed=[]
  files.forEach(([type,title,agency,area,path,media],i)=>{
   const key='file-'+i,agencyId='issuer-'+slug(agency),links=[]
   const audio=media==='1006119'
   if(media)links.push([audio?'Listen to audio':'Watch video','https://www.dvidshub.net/video/'+media])
   if(path)links.push([type==='IMG'?'View image':media?'Related PDF':'Open PDF',root+path])
   if(!links.length)links.push(['Release index',portal])
   const short=['COMETA','FBI serial 844'][[18,30].indexOf(i)]||title.match(/DOW-UAP-([A-Z]+\d+)/)?.[1]||title.slice(0,18)
   const kind=audio?'Audio':({VID:'Video',IMG:'Image',PDF:'Document'})[type]
   add(key,title,short,media?'play':type==='IMG'?'sketch':'paper',kind,
    'PURSUE 01 · #'+(i+1)+' · '+agency,
    (area==='N/A'?'No location is indexed.':'Indexed location · '+area+'.')+' The title and location fields may differ. Check the original before drawing a geographic conclusion.',links)
   indexed.push({key,type,title,agency,area,path})
   if(agency!=='Agency unlisted'&&!nodes.has(agencyId))add(agencyId,agency,agency.replace('Department of ','Dept. of '),'archive','Index','PURSUE 01 · 8 May 2026',
    'The release index assigns '+files.filter(x=>x[2]===agency).length+' entries to this agency. A file can be related to multiple records.',[['Open release',portal]])
  })
  places.forEach((p,i)=>{
   const fbi=p.section==='FBI',file=fbi?30:18
   const ref=fbi?'FBI · Serial 844':'COMETA § '+p.section
   add('place-'+i,p.name,i===1?'Bariloche':p.name,i<2?'plane':'pin','Case',p.country+' · '+p.date,p.summary,
    [[ref,root+files[file][4]]])
   join('place-'+i,'file-'+file,ref+' is the reference for this account. The marker locates the named town or station.')
  })
  const byPDF=new Map()
  for(const {key,path} of indexed){
   if(!path?.toLowerCase().endsWith('.pdf'))continue
   if(!byPDF.has(path))byPDF.set(path,[])
   byPDF.get(path).push(key)
  }
  for(const keys of byPDF.values()){
   if(keys.length<2)continue
   for(const id of keys)nodes.get(id).samePDF=keys
   pairs(keys,(a,b)=>join(a,b,'Both index entries point to the same PDF. Count that PDF only once.','repeat'))
  }
  // An absent issuer does not connect unrelated records. Keep each entry searchable.
  for(const f of indexed)if(f.agency!=='Agency unlisted')join(f.key,'issuer-'+slug(f.agency),'The release index assigns this entry to '+f.agency+'. Agency membership does not establish a common incident.','membership')
  pairs(indexed,(a,b)=>{
   if(a.area!=='N/A'&&a.area===b.area&&a.agency===b.agency)
    join(a.key,b.key,'Same indexed area ('+a.area+') and agency ('+a.agency+'). This field can refer to a region rather than an event location.','context')
  })
  // Explicit, inspectable editorial comparisons. No incident IDs inferred.
  function theme(ids,why){pairs(ids,(a,b)=>join(a,b,why,'topic'))}
  theme(['newfoundland','place-0','place-1'],'Both descriptions involve flight crews. The dates and locations differ.')
  theme(['place-0','place-1','place-3'],'Both summaries mention a light in the sky. The terms come from the summaries, not a common classification system.')
  theme(['place-4','trail-3'],'Both accounts discuss radar and what responding crews could see.')
  theme(['place-5','place-6','place-7'],'These accounts describe observations near fields or gardens in France.')
  theme(['place-2','hottel'],'Both accounts reached the FBI. Their records describe separate claims.')
  theme(['trail-2','place-1'],'Both records concern civil aviation. Only the reporting context is shared.')
  theme(['trail-4','doc-18613'],'Both collections include a drawing associated with a reported account.')
  theme(['trail-9','newfoundland'],'Both collections contain multiple items relating to a single reported encounter.')
  theme(['malmstrom','place-4'],'Both entries involve military records. This is a topic comparison only.')
  theme(['rendlesham','place-4'],'Both cases involve a UK military site, decades apart.')
  theme(['rendlesham','place-0'],'Both accounts describe lights and a military response.')
  const source='https://huggingface.co/datasets/jason1966/NUFORC_ufo-sightings/blob/main/scrubbed.csv'
  const clusters=reportGroups.map(([state,date,shape,n,monthTotal])=>{
   const period=state+'-'+date.slice(0,7)
   const key=slug(state+'-'+date+'-'+shape),parent='month-'+period.toLowerCase()
   const stamp=day(date)
   const title=radarNames[state]+' · '+shape
   const label=state+' · '+shape
   const info='NUFORC · '+stamp
   const m=date.slice(0,7)
   const node=add(key,title,label,'shape','Report group',info,
    n+' reports carry this state, date and shape. They account for '+(100*n/monthTotal).toFixed(1)+'% of the '+monthTotal+' reports in this state that month. Several people may have reported the same event.',[['Source snapshot',source]])
   node.tag=stamp;node.month={state,date};node.shape=shape
   if(!nodes.has(parent)){
    const month=add(parent,radarNames[state]+' · '+m,state+' · '+m,'calendar','Month','NUFORC · All shapes',
     monthTotal+' reports by observation date. Only groups with four or more reports for one shape on one day appear here.',[['Source snapshot',source]])
    month.month=node.month
   }
   join(key,parent,'The '+n+' reports are part of this state’s '+monthTotal+' reports for '+m+'. The month is the denominator, not an additional observation.','month')
   return {key,state,date,shape,n}
  })
  pairs(clusters,(a,b)=>{
   const same=a.shape===b.shape&&!['Unknown','Other','Unspecified'].includes(a.shape)
   const days=gap(a.date,b.date)
   const region=a.state===b.state
   if(!days||same&&(region||days<=7)){
    const shared=[!days&&'same recorded date',region&&'same state',same&&'same shape label'].filter(Boolean)
    join(a.key,b.key,'NUFORC comparison · '+shared.join(', ')+(days?' · '+days.toLocaleString('en-US')+(days===1?' day apart.':' days apart.'):'.')+' State totals do not identify an exact location.','pattern')
   }
  })
  // Materialise each filter once. Component size includes the selected entry.
  const views=new Map()
  function build(rule){
   if(views.has(rule))return views.get(rule)
   const table=new Map(),sizes=new Map()
   let links=0,components=0
   for(const [id,map] of adj){
    const edges=[...map.values()].filter(e=>{
     if(rule==='all')return true
     if(rule==='focused')return e.type!=='context'
     return !e.compare&&(rule!=='unindexed'||e.type!=='membership')
    })
    table.set(id,edges)
    links+=edges.length
   }
   for(const id of nodes.keys()){
    if(sizes.has(id))continue
    const queue=[id]
    sizes.set(id,0)
    for(const cur of queue){
     for(const {node} of table.get(cur)){
      if(sizes.has(node.id))continue
      sizes.set(node.id,0)
      queue.push(node.id)
     }
    }
    for(const member of queue)sizes.set(member,queue.length)
    components++
   }
   const view={table,sizes,links:links/2,components}
   views.set(rule,view)
   return view
  }
  const neighbours=(id,rule='all')=>build(rule).table.get(id)
  function stats(id,rule){
   const {table,sizes,components,links}=build(rule)
   const direct=table.get(id).length,reach=sizes.get(id)-1
   return {direct,indirect:reach-direct,reach,components,links}
  }
  if(nodes.size!==388||build('sources').links!==323||build('all').links!==1039||
     build('focused').links!==591)throw Error('Unexpected relationship totals')
  return {nodes,neighbours,stats}
 }

 // Linear scan only for the selected row. Never build an all-pairs private graph.
 function local(rows){
  const byId=new Map(rows.map(r=>[String(r.id),r]))
  function entry(r){
   return {id:String(r.id),short:'Row '+r.id,title:r.shape+' · Row '+r.id,icon:'shape',shape:r.shape,
    meta:day(r.date)+' · '+r.time,kind:'Local CSV',tag:r.shape,links:[],
    body:[r.city,r.state,r.code.toUpperCase()].filter(Boolean).join(', ')+' · '+r.cityCheck}
  }
  function neighbours(id){
   const r=byId.get(id),out=[]
   const known=!['Unknown','Other','Unspecified'].includes(r.shape)
   for(const x of rows){
    if(r===x)continue
    const days=gap(r.date,x.date)
    if(days>30)continue
    const shape=known&&x.shape===r.shape
    let km=null
    if(r.checked&&x.checked)km=6371*d3.geoDistance([r.lon,r.lat],[x.lon,x.lat])
    const near=km!==null&&km<=50
    if(!shape&&!near)continue
    const reasons=[days===0?'same date':days+(days===1?' day apart':' days apart'),shape&&'same shape label',near&&km.toFixed(1)+' km between checked coordinates'].filter(Boolean)
    out.push({row:x,compare:true,days,near,shape,why:'Local comparison · '+reasons.join(', ')+'. No event match is assumed.'})
   }
   return out.sort((a,b)=>(b.near+b.shape)-(a.near+a.shape)||a.days-b.days||a.row.id-b.row.id)
  }
  return {nodes:{get:id=>entry(byId.get(id))},neighbours,entry}
 }
 return {catalogue,local,labels,rules}
})()
