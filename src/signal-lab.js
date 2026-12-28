function mountSignalLab(host){

const $=id=>host.querySelector('#'+id)
const total=values=>values.reduce((sum,value)=>sum+value,0)

async function loadSnapshot(retry=false){
 const response=await fetch('./data/signal-lab.json',retry?{cache:'reload'}:{})
 if(!response.ok)throw Error('Snapshot request failed (HTTP '+response.status+').')
 const data=await response.json()
 if(data.schemaVersion!==1)throw Error('Unsupported snapshot version.')
 const validCounts=values=>Array.isArray(values)&&values.length===24&&
  values.every(value=>Number.isInteger(value)&&value>=0)
 const days=Array.from($('day').options,option=>data.civilian.days[option.value])
 if(!days.every(day=>day?.length===3&&day.every(pair=>pair.length===2&&pair.every(validCounts)))||
   total(data.aaro.outcomes.map(row=>row[1]))!==100){
  throw Error('Snapshot totals or required series are invalid.')
 }
 return data
}

// Verify each public batch separately from the civilian aggregates.
function verifiedReleases(data){
 const dates=['05-08','05-22','06-12','07-10','08-07','09-18','10-23','11-20','12-11']
 const counts=[158,64,72,40,41,75,28,43,81]
 const rows=data.disclosure?.releases
 if(!Array.isArray(rows)||rows.length!==dates.length)return null
 for(const [i,day] of dates.entries()){
  const id=i+1,date='2026-'+day
  const month=new Date(date).toLocaleString('en-US',{month:'long',timeZone:'UTC'}).toLowerCase()
  const url='https://disclosurearchives.com/events/pursue-release-'+String(id).padStart(2,'0')+'-'+month+'-2026'
  if(JSON.stringify(rows[i])!==JSON.stringify([id,date,counts[i],url]))return null
 }
 return rows
}
function start(data){
let releases=verifiedReleases(data)
const machinePanel=$('machine')
function displayReleases(){
 $('vault-error').hidden=$('tm-release-error').hidden=!!releases
 $('vault-content').hidden=!releases
 machinePanel.querySelector('[data-clock=released]').disabled=!releases
 machinePanel.querySelector('[data-jump=first]').disabled=!releases
 if(releases)setupVault(releases)
}
async function retryReleases(){
 const retry=[$('vault-retry'),$('tm-retry')]
 retry.forEach(btn=>{btn.disabled=true;btn.textContent='Checking…'})
 try{
  const next=verifiedReleases(await loadSnapshot(true))
  if(!next)throw Error()
  releases=next
  displayReleases()
  machinePanel.recoverReleases?.()
  if(!machinePanel.hidden)machinePanel.querySelector('[data-clock=released]').focus()
  else $('release').focus()
 }catch{
  retry.forEach(btn=>{btn.disabled=false;btn.textContent='Still unavailable · Retry releases'})
 }
}
$('vault-retry').onclick=$('tm-retry').onclick=retryReleases
displayReleases()
const nav=host.querySelector('nav')
const sourceNames={nuforc:'NUFORC snapshot',pursue:'PURSUE Release 01 CSV mirror',disclosure:'Disclosure Archives'}
Object.entries(sourceNames).forEach(([key,name])=>{
 const source=data.sources[key],item=document.createElement('li'),link=document.createElement('a')
 link.href=source.url;link.target='_blank';link.rel='noopener noreferrer'
 link.textContent=name
 item.append(link,' · '+source.inputRows.toLocaleString()+' source rows · retrieved '+source.retrieved)
 $('source-list').append(item)
})
const civilian=document.createElement('li')
civilian.textContent=data.civilian.usableRows.toLocaleString()+' US reports had usable times in 2000–2013. '+data.civilian.excludedRows+' US rows were excluded for invalid dates or times during preprocessing.'
$('source-list').append(civilian)
nav.hidden=false
$('source-panel').hidden=false
const tabs=[...host.querySelectorAll('nav button')]
const routes=['#signal-lab','#signal-lab?tab=time-vault','#signal-lab?tab=closed-cases','#pattern-radar','#time-machine','#constellation','#counterfactual']
function openTab(i,restore=false){
 const radar=$('radar'),machine=$('machine'),sky=$('constellation'),scenario=$('counterfactual')
 machine.pause?.()
 scenario.stopOrbit?.()
 if(!restore){
  const route=(i===3&&radar.requestedHash)||(i===4&&machine.requestedHash)||(i===5&&(sky.requestedHash||sky.viewHash))||(i===6&&scenario.requestedHash)||routes[i]
  history.replaceState(history.state,'',route)
 }
 tabs.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
 host.querySelectorAll(':scope > section.panel').forEach((s,j)=>s.hidden=i!==j)
 const isRadar=tabs[i].id==='radar-tab'
 host.classList.toggle('rad-open',isRadar||i===4||i===5||i===6)
 if(i===6){
  scenario.requestedHash=location.hash
  if(scenario.restoreView)scenario.restoreView()
  else Counterfactual.mount(scenario,data.sources.nuforc.sha256)
 }
 if(i===5){
  sky.requestedHash=location.hash
  EvidenceBundle.open(sky,hash=>{machine.requestedHash=hash;openTab(4);$('tm-tab').focus()})
 }
 if(i===4){
  machine.requestedHash=location.hash
  if(machine.restoreView)machine.restoreView()
  else mountTimeMachine(machine,data,()=>releases)
 }
 if(isRadar){
  radar.requestedHash=location.hash
  if(radar.restoreView)radar.restoreView()
  else PatternRadar.mount(radar,data.sources.nuforc.sha256)
 }
}
tabs.forEach((b,i)=>b.onclick=()=>openTab(i))
host.restoreTab=()=>{
 const hash=location.hash.split('?')[0]
 const i=hash==='#pattern-radar'?3:hash==='#time-machine'?4:hash==='#constellation'?5:hash==='#counterfactual'?6:routes.indexOf(location.hash)
 openTab(Math.max(i,0),true)
}
if(!document.getElementById('app'))window.addEventListener('hashchange',host.restoreTab)
host.restoreTab()
let selected=21
const pick=$('hour-select')
for(let i=0;i<24;i++)pick.add(new Option(String(i).padStart(2,'0')+':00',i))
let chosenYear=13
function repeat(){
 const mask=Number($('evening').checked)+2*Number($('round').checked)
 const rows=data.civilian.annual?.[$('day').value]?.[mask]
 $('ns-repeat').hidden=!rows
 if(!rows)return
 const host=$('ns-years')
 const above=rows.filter(([a,b,c])=>2*b>a+c).length
 $('ns-count').textContent=above+' of 14 years'
 function inspect(i){
  chosenYear=i
  const [a,b,c]=rows[i]
  $('ns-detail').textContent=(2000+i)+' · '+b+' reports vs '+((a+c)/2)+' nearby mean'
  Array.from(host.children).forEach((bar,j)=>bar.setAttribute('aria-pressed',i===j))
 }
 if(!host.childElementCount)rows.forEach((_,i)=>{
  const b=document.createElement('button')
  b.textContent=String(i).padStart(2,'0')
  b.onclick=()=>inspect(i)
  host.append(b)
 })
 rows.forEach(([a,b,c],i)=>{
  const button=host.children[i],mean=(a+c)/2
  button.dataset.trend=b>mean?'above':b<mean?'below':'tie'
  button.setAttribute('aria-label',(2000+i)+' · '+b+' reports vs '+mean+' nearby mean')
  button.title=button.getAttribute('aria-label')
 })
 inspect(chosenYear)
}
function sky(){
 repeat()
 const stop=$('evening').checked?20:24
 const [before,test,after]=data.civilian.days[$('day').value].map(pair=>pair[+$('round').checked].map((v,i)=>i<stop?v:0))
 const ref=test.map((_,i)=>(before[i]+after[i])/2)
 const sum=total
 const peak=Math.max(...test,...ref,1)
 $('ratio').textContent=sum(ref)?(sum(test)/sum(ref)).toFixed(2)+'×':'—'
 $('totals').textContent=sum(test)+' reports vs '+sum(ref)+' on average'
 $('breakdown').textContent='Week before · '+sum(before)+' reports. Week after · '+sum(after)+'.'
 const plot=$('plot')
 plot.replaceChildren()
 function choose(i){
  selected=i
  pick.value=String(i)
  Array.from(plot.children).forEach((b,k)=>{
   b.classList.toggle('chosen',k===i)
   b.tabIndex=k===i?0:-1
  })
  $('hour').textContent=plot.children[i].ariaLabel
 }
 pick.onchange=()=>choose(+pick.value)
 $('earlier').onclick=()=>choose((selected+23)%24)
 $('later').onclick=()=>choose((selected+1)%24)
 plot.onkeydown=e=>{
  const next={ArrowLeft:(selected+23)%24,ArrowRight:(selected+1)%24,Home:0,End:23}[e.key]
  if(Number.isInteger(next)){e.preventDefault();plot.children[next].focus()}
 }
 test.forEach((v,i)=>{
  let b=document.createElement('button')
  b.ariaLabel=String(i).padStart(2,'0')+':00–'+String(i).padStart(2,'0')+':59 · '+(i<stop?v+' reports vs '+ref[i]+' nearby mean':'excluded')
  if(i<stop)b.innerHTML='<i style="height:'+v*94/peak+'%"></i><span style="bottom:'+ref[i]*94/peak+'%"></span>'
  b.onclick=b.onfocus=()=>choose(i)
  b.onpointerenter=e=>{if(e.pointerType==='mouse'&&!plot.contains(document.activeElement))choose(i)}
  plot.append(b)
 })
 choose(selected<stop?selected:19)
}
for(const id of ['day','evening','round'])$(id).onchange=sky
sky()
function setupVault(releases){
const releaseOne=releases.find(([number])=>number===1)
const releaseYear=new Date(releaseOne[1]).getUTCFullYear()
const {rows,gapCounts}=data.pursue||{}
const valid=Number.isSafeInteger(rows)&&rows>0&&rows===data.sources.pursue.inputRows&&
 Array.isArray(gapCounts)&&gapCounts.every(pair=>Array.isArray(pair)&&pair.length===2&&
 pair.every(n=>Number.isSafeInteger(n)&&n>=0)&&pair[0]<=releaseYear)&&
 new Set(gapCounts.map(pair=>pair[0])).size===gapCounts.length
const known=valid?total(gapCounts.map(pair=>pair[1])):0
const missing=rows-known
$('source-totals').textContent='The PURSUE CSV mirror has '+data.sources.pursue.inputRows+' rows. Disclosure Archives lists '+releaseOne[2]+' files in Release 01.'
if(!valid||known>rows||!known){
 $('gaps').hidden=true
 $('limits').textContent=!valid||known>rows?'Incident totals are inconsistent. Date comparison unavailable.':'No dated rows. All '+rows+' incident years are unknown.'
}else{
const maxAge=Math.max(...gapCounts.filter(pair=>pair[1]).map(pair=>pair[0]))
$('age').max=maxAge
$('age').value=Math.min(50,maxAge)
$('oldest').textContent=maxAge+' years'
function vault(){
 const age=+$('age').value
 const found=total(gapCounts.filter(([gap])=>gap>=age).map(([,count])=>count))
 $('threshold').textContent='At least '+age+' years · '+(releaseYear-age)+' or earlier'
 $('count').textContent=found
 $('known').textContent='of '+known+' dated rows'
 $('unknown').textContent=missing+' of '+rows+' rows lack an incident year.'
 $('limits').textContent='Among dated rows, '+(100*found/known).toFixed(1)+'% meet this threshold. Across all rows, the possible range is '+(100*found/rows).toFixed(1)+'% to '+(100*(found+missing)/rows).toFixed(1)+'% depending on the missing dates.'
}
$('age').oninput=vault
vault()
}
releases.forEach(([number,date],i)=>$('release').add(new Option('Release '+number+' · '+date,i)))
function batch(){
 const [,,n,url]=releases[+$('release').value]
 $('batch').textContent=n+' files reported by Disclosure Archives. Incident dates are scoped to Release 01.'
 $('event').href=url
}
$('release').onchange=batch
batch()
}
$('guess').oninput=()=>$('estimate').textContent=$('guess').value+'%'
const balloonShare=data.aaro.outcomes.find(([label])=>label==='Balloons')[1]
data.aaro.outcomes.forEach(([label,percent])=>{
 const row=document.createElement('div'), bar=document.createElement('b')
 bar.style.width=percent+'%'
 row.append(label,bar,percent+'%')
 $('bars').append(row)
})
$('reveal').onclick=()=>{
 const v=+$('guess').value
 $('guessbox').hidden=true
 $('answer').hidden=false
 $('difference').textContent='You estimated '+v+'%. AARO reported '+balloonShare+'%. '+(v===balloonShare?'Exact match.':'Gap of '+Math.abs(balloonShare-v)+' percentage point'+(Math.abs(balloonShare-v)===1?'':'s')+'.')
 $('again').focus()
}
$('again').onclick=()=>{$('answer').hidden=true;$('guessbox').hidden=false;$('guess').focus()}
}
function load(){
$('load-status').textContent='Loading Signal Lab…'
loadSnapshot().then(data=>{
 start(data)
 $('load-status').hidden=true
}).catch(error=>{
 const status=$('load-status')
 status.textContent=error instanceof SyntaxError?'The Signal Lab snapshot could not be read.':error.message
 const retry=document.createElement('button')
 retry.type='button'
 retry.textContent='Reload Signal Lab'
 retry.onclick=load
 status.append(' ',retry)
})

}
load()
}
if(document.querySelector('main.lab'))mountSignalLab(document.querySelector('main.lab'));
