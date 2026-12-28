// A deterministic sensitivity check on published aggregates. No estimates of missing rows.
const Counterfactual=(()=>{
 const states=Object.keys(radarNames)
 const months='January February March April May June July August September October November December'.split(' ')
 const flags=['holiday','evening','peaks']
 const names={...radarNames,US:'All 50 states'}
 const first=['holiday','evening']
 const examples=[
  ['Original',[]],
  ['July 4',['holiday']],
  ['Evenings',['evening']],
  ['Peak dates',['peaks']],
  ['July 4 + evenings',first],
  ['July 4 + peak dates',['holiday','peaks']],
  ['Evenings + peak dates',['evening','peaks']],
  ['All three',flags]
 ]
 const fmt=n=>n.toLocaleString('en-US')
 const dated=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
 const date=s=>dated.format(new Date(s))
 const ordinal=n=>n+({1:'st',2:'nd',3:'rd'}[n]||'th')
 const sum=items=>items.reduce((a,b)=>a+b,0)

 // Always start from the original series. Each difference uses the population left
 // by the previous step. The thirteenth history bin is July excluding every July 4.
 function model({groups,bands},omit){
  const skip=omit.includes('holiday')
  const band=omit.includes('evening')?'other':'all'
  const peaks=omit.includes('peaks')
  const rows={}
  for(const state of states){
   rows[state]=months.map((_,m)=>{
    const idx=skip&&m===6?12:m
    const original=groups.all0.series[state][m][0]
    const afterHoliday=groups[skip?'all1':'all0'].series[state][m][0]
    const [years,peak]=bands[band][state][idx]
    const afterHours=sum(years)
    const holiday=original-afterHoliday,evening=afterHoliday-afterHours
    const removed=peaks&&peak?peak[1]:0
    const adjusted=afterHours-removed
    if(holiday<0||evening<0||adjusted<0)throw Error('Invalid exclusion totals')
    return {original,holiday,evening,peaks:removed,adjusted,peak}
   })
  }
  // There is no single national peak-date subtraction. Sum the actual state choices.
  rows.US=months.map((_,m)=>{
   const total={}
   for(const key of ['original',...flags,'adjusted'])total[key]=sum(states.map(s=>rows[s][m][key]))
   return total
  })
  for(const row of Object.values(rows)){
   for(const item of row){
    for(const key of ['original','adjusted']){
     item[key+'Rank']=1+row.filter(r=>r[key]>item[key]).length
     item[key+'Tied']=row.some(r=>r!==item&&r[key]===item[key])
    }
   }
  }
  return rows
 }

 function readView(hash){
  const q=new URLSearchParams(hash.split('?')[1]||'')
  const state=q.get('state')||'US',month=q.get('month')||'7'
  const raw=q.get('omit')
  const omit=raw===null?first:raw==='none'?[]:raw.split(',')
  const validState=Object.hasOwn(names,state),validMonth=/^([1-9]|1[0-2])$/.test(month)
  const validRules=omit.every(key=>flags.includes(key))
  return {
   state:validState?state:'US',m:validMonth?Number(month)-1:6,
   omit:validRules?flags.filter(key=>omit.includes(key)):first,
   warning:!validState||!validMonth||!validRules
  }
 }
 function viewHash({state,m,omit}){
  return '#counterfactual?'+new URLSearchParams({state,month:m+1,omit:omit.join(',')||'none'})
 }
 function element(tag,parent,text,cls){
  const el=document.createElement(tag)
  if(text!==undefined)el.textContent=text
  if(cls)el.className=cls
  parent.append(el)
  return el
 }
 function leaders(row){
  return months.filter((_,i)=>row[i].adjustedRank===1)
 }
 function describe(row,m){
  const item=row[m],name=months[m]
  const best=leaders(row)
  const winner=best.length===1?best[0]+' leads':best.slice(0,2).join(' and ')+(best.length>2?' and '+(best.length-2)+' more':'')+' tie for first'
  const high=row.find(x=>x.adjustedRank===1).adjusted
  if(!high)return 'No reports remain in this location.'
  if(item.adjustedRank===1&&!item.adjustedTied)
   return name+(item.originalRank===1&&!item.originalTied?' still leads.':' takes the lead.')
  return winner+' with '+fmt(high)+(best.length>1?' each.':high===1?' report.':' reports.')
 }
 function install(panel,source){
  const $=id=>panel.querySelector('#cf-'+id)
  const write=(id,value)=>$(id).textContent=value
  const choices=examples.map(([label,omit])=>({label,omit,rows:model(source,omit)}))
  const maximum=Math.max(...states.flatMap(s=>choices[0].rows[s].map(r=>r.original)))
  const place=$('place'),month=$('month')
  for(const s of ['US',...states])place.add(new Option(names[s],s))
  months.forEach((name,i)=>month.add(new Option(name,i)))
  let view
  const map=createReportGlobe(panel,state=>select({state},true),'cf')
  const bars=months.map((name,i)=>{
   const b=element('button',$('bars'))
   const plot=element('span',b,undefined,'cf-bar')
   plot.setAttribute('aria-hidden','true')
   const original=element('i',plot),adjusted=element('i',plot)
   element('span',b,name.slice(0,3))
   b.onclick=()=>select({m:i})
   b.onkeydown=e=>{
    const target={ArrowLeft:(i+11)%12,ArrowRight:(i+1)%12,Home:0,End:11}[e.key]
    if(!Number.isInteger(target))return
    e.preventDefault()
    select({m:target})
    bars[target].b.focus()
   }
   return {b,original,adjusted}
  })
  const options=choices.map(({label,omit})=>{
   const b=element('button',$('options'))
   element('span',b,label)
   const count=element('strong',b)
   const shift=element('small',b)
   b.onclick=()=>select({omit})
   return {b,count,shift}
  })
  const steps=['Original','July 4 removed','Evenings removed','Peak dates removed','Adjusted'].map(label=>{
   const li=element('li',$('flow'))
   element('span',li,label)
   return element('strong',li)
  })
  const stateRows=states.map(code=>{
   const tr=element('tr',$('rows'))
   const th=element('th',tr)
   th.scope='row'
   const button=element('button',th,names[code])
   button.onclick=()=>{select({state:code},true);place.focus();place.scrollIntoView({block:'center'})}
   return {code,button,cells:Array.from({length:5},()=>element('td',tr))}
  })
  function refreshTable(){
   if(!$('states').open)return
   const {state,m,omit}=view
   const {rows}=active()
   for(const {code,button,cells} of stateRows){
    const {original,adjusted,peak}=rows[code][m]
    button.setAttribute('aria-pressed',String(code===state))
    const fields=[fmt(original),fmt(adjusted),fmt(original-adjusted),peak?date(peak[0])+(peak[2]>1?' *':''):'—',peak?fmt(peak[1]):'—']
    fields.forEach((x,i)=>cells[i].textContent=x)
   }
   write('table-note',months[m]+' across 2000–2013. '+(omit.includes('peaks')?'The listed dates were removed.':'The listed dates would be removed by the peak rule.')+' An asterisk marks the earliest of tied dates. A dash means no remaining date has two or more reports.')
  }
  $('states').ontoggle=refreshTable
  function active(){return choices.find(choice=>choice.omit.join()===view.omit.join())}
  function select(change,recenter=false){
   view={...view,...change,warning:false}
   render(recenter)
  }
  function render(recenter){
   const {state,m,omit,warning}=view
   const choice=active()
   const row=choice.rows[state],item=row[m],name=months[m]
   const {original,adjusted}=item
   const removed=original-adjusted
   place.value=state
   month.value=m
   for(const key of flags)$(key).setAttribute('aria-pressed',String(omit.includes(key)))
   $('reset').disabled=!omit.length
   $('july').setAttribute('aria-pressed',String(state==='US'&&m===6&&omit.join()===first.join()))
   $('illinois').setAttribute('aria-pressed',String(state==='IL'&&m===9&&omit.join()==='peaks'))
   write('scope',names[state]+' · '+name+' reports')
   write('original',fmt(original))
   write('adjusted',fmt(adjusted))
   for(const [key,label] of [['original','before'],['adjusted','after']]){
    const position=(item[key+'Tied']?'Joint ':'')+ordinal(item[key+'Rank'])+' of 12'
    write('rank-'+label,position)
   }
   write('outcome',describe(row,m))
   const delta=original?(100*removed/original).toFixed(1)+'%':'—'
   write('result',!original?'No original reports for '+name+'.':removed?
    fmt(removed)+' fewer '+name+' reports ('+delta+' removed).':
    omit.length?'The exclusions leave '+name+' unchanged.':'Select an exclusion to test how the ranking changes.')
   const scale=Math.max(1,...row.map(x=>x.original))
   write('scale','0 – '+fmt(scale))
   bars.forEach(({b,original,adjusted},i)=>{
    const r=row[i]
    b.setAttribute('aria-pressed',String(i===m))
    b.classList.toggle('cf-leader',r.adjustedRank===1&&r.adjusted>0)
    b.tabIndex=i===m?0:-1
    b.title=months[i]+' · '+fmt(r.original)+' original, '+fmt(r.adjusted)+' adjusted · Rank '+r.adjustedRank
    b.setAttribute('aria-label',b.title)
    original.style.height=(100*r.original/scale)+'%'
    adjusted.style.height=(100*r.adjusted/scale)+'%'
   })
   write('year','All months · '+fmt(sum(row.map(r=>r.original)))+' original → '+fmt(sum(row.map(r=>r.adjusted)))+' adjusted')
   write('map-title',name+' · 50 states')
   const byState=key=>Object.fromEntries(states.map(s=>[s,choice.rows[s][m][key]]))
   map(state,byState('adjusted'),'observed',maximum,recenter,byState('original'))
   write('step-title',name+' · '+names[state])
   const stages=['original',...flags,'adjusted']
   stages.forEach((key,i)=>{
    const exclusion=flags.includes(key)
    steps[i].textContent=exclusion&&!omit.includes(key)?'Off':(exclusion&&item[key]?'−':'')+fmt(item[key])
   })
   let note=''
   if(omit.includes('peaks')){
    if(state==='US'){
     const n=states.filter(s=>choice.rows[s][m].peak).length
     note=n+' states had a qualifying '+name+' date. Each state loses only its own busiest remaining date.'
    }else if(item.peak){
     const [day,n,ties]=item.peak
     note=fmt(n)+' reports on '+date(day)+' were removed.'+(ties>1?' This was the earliest of '+ties+' tied dates.':'')
    }else note='No remaining '+name+' date in '+names[state]+' had two or more reports.'
   }else if(omit.includes('holiday')&&omit.includes('evening')&&m===6){
    const overlap=choices[2].rows[state][m].evening-item.evening
    note=fmt(overlap)+' July 4 evening '+(overlap===1?'report is':'reports are')+' already counted in the July 4 step.'
   }else if(omit.includes('holiday')&&m!==6){
    note='Excluding July 4 can change the ranking even when the '+name+' count stays the same.'
   }
   write('peak-info',note)
   write('caption',name+' · '+names[state]+'. Choose a set of exclusions to apply it to the whole comparison.')
   options.forEach(({b,count,shift},i)=>{
    const alternative=choices[i].rows[state],r=alternative[m],best=leaders(alternative)
    b.setAttribute('aria-pressed',String(choices[i]===choice))
    count.textContent=fmt(r.adjusted)+' · '+(r.adjustedTied?'joint ':'')+ordinal(r.adjustedRank)
    shift.textContent=best.length===1?best[0]+' leads':best.length+' months tied for first'
   })
   refreshTable()
   write('announce',names[state]+', '+name+'. '+fmt(original)+' originally, '+fmt(adjusted)+' adjusted. '+$('outcome').textContent+' '+$('result').textContent)
   $('link').hidden=true
   write('status',warning?'Unknown settings were replaced with defaults. Review the selected exclusions.':'')
   panel.requestedHash=viewHash(view)
   if(location.hash.split('?')[0]==='#counterfactual'&&location.hash!==panel.requestedHash)
    history.replaceState(history.state,'',panel.requestedHash)
  }
  place.onchange=()=>select({state:place.value},true)
  month.onchange=()=>select({m:Number(month.value)})
  for(const key of flags)$(key).onclick=()=>{
   const enabled=new Set(view.omit)
   if(enabled.has(key))enabled.delete(key)
   else enabled.add(key)
   select({omit:flags.filter(k=>enabled.has(k))})
  }
  $('july').onclick=()=>select({state:'US',m:6,omit:first},true)
  $('illinois').onclick=()=>select({state:'IL',m:9,omit:['peaks']},true)
  $('reset').onclick=()=>select({omit:[]})
  $('share').disabled=false
  $('share').onclick=async()=>{
   const hash=panel.requestedHash,offline=location.protocol==='file:'
   const url=(offline?'https://biru05.github.io/UFO-observatory/':location.origin+location.pathname)+hash
   const notice=offline?' The published site needs Phase 13 for this link.':''
   try{
    await navigator.clipboard.writeText(url)
    if(panel.requestedHash===hash)write('status','Scenario link copied.'+notice)
   }catch{
    if(panel.requestedHash!==hash)return
    $('link').value=url;$('link').hidden=false;$('link').select()
    write('status','Copy the scenario link below.'+notice)
   }
  }
  panel.restoreView=()=>{
   view=readView(panel.requestedHash||location.hash)
   render(true)
  }
  $('ready').hidden=false
  panel.restoreView()
 }
 async function mount(panel,hash){
  if(panel.dataset.loading)return
  panel.dataset.loading='yes'
  const status=panel.querySelector('#cf-status')
  status.textContent='Checking historical counts…'
  try{
   const snapshot=await PatternRadar.readSnapshot(hash)
   install(panel,snapshot)
  }catch{
   status.textContent='Unable to verify the monthly comparison. '
   const retry=element('button',status,'Retry comparison')
   retry.onclick=()=>mount(panel,hash)
  }finally{delete panel.dataset.loading}
 }
 return {mount,model,readView,viewHash}
})()
