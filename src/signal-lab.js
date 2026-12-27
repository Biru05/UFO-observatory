function mountSignalLab(host){

const $=id=>host.querySelector('#'+id)
const total=values=>values.reduce((sum,value)=>sum+value,0)

async function loadSnapshot(){
 const response=await fetch('./data/signal-lab.json')
 if(!response.ok)throw Error('Snapshot request failed (HTTP '+response.status+').')
 const data=await response.json()
 if(data.schemaVersion!==1)throw Error('Unsupported snapshot version.')
 const validCounts=values=>Array.isArray(values)&&values.length===24&&
  values.every(value=>Number.isInteger(value)&&value>=0)
 const days=Array.from($('day').options,option=>data.civilian.days[option.value])
 if(!days.every(day=>day?.length===3&&day.every(pair=>pair.length===2&&pair.every(validCounts)))||
   !data.disclosure.releases.some(row=>row[0]===1)||
   total(data.aaro.outcomes.map(row=>row[1]))!==100){
  throw Error('Snapshot totals or required series are invalid.')
 }
 return data
}

function start(data){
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
const routes=['#signal-lab','#signal-lab?tab=time-vault','#signal-lab?tab=closed-cases','#pattern-radar','#time-machine']
function openTab(i,restore=false){
 const radar=$('radar'),machine=$('machine')
 machine.pause?.()
 if(!restore){
  const route=(i===3&&radar.viewHash)||(i===4&&machine.viewHash)||routes[i]
  history.replaceState(history.state,'',route)
 }
 tabs.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
 host.querySelectorAll(':scope > section.panel').forEach((s,j)=>s.hidden=i!==j)
 const isRadar=tabs[i].id==='radar-tab'
 host.classList.toggle('rad-open',isRadar||i===4)
 if(i===4){
  if(machine.restoreView)machine.restoreView()
  else mountTimeMachine(machine,data)
 }
 if(isRadar){
  if(radar.restoreView)radar.restoreView()
  else mountPatterns(radar,data.sources.nuforc.sha256)
 }
}
tabs.forEach((b,i)=>b.onclick=()=>openTab(i))
host.restoreTab=()=>{
 const hash=location.hash.split('?')[0]
 const i=hash==='#pattern-radar'?3:hash==='#time-machine'?4:routes.indexOf(location.hash)
 openTab(Math.max(i,0),true)
}
if(!document.getElementById('app'))window.addEventListener('hashchange',host.restoreTab)
host.restoreTab()
let selected=21
const pick=$('hour-select')
for(let i=0;i<24;i++)pick.add(new Option(String(i).padStart(2,'0')+':00',i))
function sky(){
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
const releases=data.disclosure.releases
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
