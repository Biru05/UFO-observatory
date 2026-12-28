const radarNames = Object.freeze({
  AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',
  CT:'Connecticut',DE:'Delaware',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',
  IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',
  ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',
  MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',
  NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',
  ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',
  RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',
  UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'
})
/* The radar consumes only the aggregate snapshot built by scripts/patterns.py. */
const PatternRadar = (() => {
 const names={...radarNames}
 const states=Object.keys(names)
 names.US='All 50 states'
 const rows=[
  '.. .. .. .. .. .. .. .. .. .. .. ME',
  '.. .. .. .. .. WI .. .. .. VT NH ..',
  'WA ID MT ND MN IL MI .. NY MA .. ..',
  'OR NV WY SD IA IN OH PA NJ CT RI ..',
  'CA UT CO NE MO KY WV VA MD DE .. ..',
  '.. AZ NM KS AR TN NC SC .. .. .. ..',
  '.. .. .. OK LA MS AL GA .. .. .. ..',
  'AK HI .. TX .. .. .. .. FL .. .. ..'
 ]
 const months='January February March April May June July August September October November December'.split(' ')
 const times={all:'All hours',other:'Exclude evenings',evening:'Evenings only'}
 const sum=a=>a.reduce((s,n)=>s+n,0)
 const count=a=>sum(a.map(x=>x[0]))
 const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:1})
 const pct=n=>(n*100).toFixed(2)+'%'
 const ratio=n=>n.toFixed(2)+'×'
 const prob=n=>n<.0001?n.toExponential(2):n.toFixed(4)
 function interval(x,n){
  const z=1.95996398454,p=x/n,den=1+z*z/n
  const centre=(p+z*z/(2*n))/den
  const half=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/den
  return pct(Math.max(0,centre-half))+' – '+pct(Math.min(1,centre+half))
 }
 function validate(file,hash){
  const check=value=>{if(!value)throw Error('Inconsistent monthly data')}
  check(file.version===1 && file.sha256===hash && file.tests===7272)
  for(const skip of [0,1]){
   const groups=Object.keys(times).map(t=>file.data[t+skip])
   for(const [index,{days,series}] of groups.entries()){
    check(days.join() === [434,396,434,420,434,420,434-14*skip,434,420,434,420,434].join())
    for(const s of Object.keys(names)){
     const cells=series[s]
     check(cells.length===12 && count(cells)>0)
     cells.forEach(([x,...tests],m)=>{
      check(Number.isSafeInteger(x)&&x>=0&&tests.length===(s==='US'?1:2))
      check(tests.every(pair=>pair.length===2&&pair.every(Number.isFinite)&&
        pair[0]>=0&&pair[0]<=pair[1]&&pair[1]<=1))
      check(groups[0].series[s][m][0]===groups[1].series[s][m][0]+groups[2].series[s][m][0])
      if(skip){
       const original=file.data[Object.keys(times)[index]+'0'].series[s][m][0]
       check(m===6?x<=original:x===original)
      }
      if(s==='US')check(x===sum(states.map(k=>series[k][m][0])))
     })
    }
   }
   check(count(groups[0].series.US)===(skip?49887:50835))
  }
  return file.data
 }
 function measure(group,state,m,model){
  const {series,days}=group
  const local=series[state],cell=local[m],x=cell[0],n=count(local)
  const [raw,adjusted]=cell[model]
  const a=model===1?days[m]:series.US[m][0]-x
  const b=model===1?sum(days):count(series.US)-n
  const expected=n*a/b
  return {x,n,a,b,expected,rate:x/expected,raw,adjusted,flag:adjusted<.05}
 }
 // Monthly totals stay immutable. The annual and omitted-date views are descriptive.
 function diagnostics(band,s,m,k,omit,target){
  const index=month=>omit&&month===6?12:month
  const row=(state,month)=>band[state][index(month)]
  const peak=row(s,m)[1]
  const annual=Array.from({length:14},(_,y)=>{
   const total=state=>sum(months.map((_,i)=>row(state,i)[0][y]))
   const n=total(s),x=row(s,m)[0][y]
   const days=new Date(Date.UTC(2000+y,m+1,0)).getUTCDate()
   const a=k===1?days-Number(omit&&m===6):row('US',m)[0][y]-x
   const b=k===1?365+Number(y%4===0)-omit:total('US')-n
   return {x,n,a,b}
  })
  function pool(rows){
   const total=key=>sum(rows.map(r=>r[key]))
   const x=total('x'),n=total('n'),a=total('a'),b=total('b')
   const expected=b?n*a/b:0
   return {x,expected,rate:expected?x/expected:null,above:expected>0&&x*b>n*a}
  }
  let reduced=null
  if(peak){
   const [,local,,national]=peak
   const removed=k===1?1:national-local
   reduced=pool([{x:target.x-local,n:target.n-local,a:target.a-removed,b:target.b-removed}])
  }
  return {annual:annual.map(d=>pool([d])),early:pool(annual.slice(0,7)),late:pool(annual.slice(7)),peak,reduced}
 }
 function validateHistory(file,groups,hash){
  if(file.version!==1||file.sha256!==hash)throw Error()
  for(const [h,band] of Object.entries(file.bands)){
   for(const s of Object.keys(names)){
    if(band[s].length!==13)throw Error()
    band[s].forEach(([years,peak],i)=>{
     const total=groups[h+Number(i===12)].series[s][i===12?6:i][0]
     if(years.length!==14||years.some(v=>!Number.isSafeInteger(v)||v<0)||sum(years)!==total)throw Error()
     if(peak){
      const [date,x,ties,us]=peak,year=+date.slice(0,4)-2000
      if(!/^200[0-9]-|^201[0-3]-/.test(date)||date.slice(5,7)!==String(i===12?7:i+1).padStart(2,'0')||
         (i===12&&date.endsWith('-04'))||x<2||x>years[year]||ties<1||x*ties>total||us<x)throw Error()
     }
    })
   }
  }
  for(const h of Object.keys(times))if(!file.bands[h])throw Error()
  return file.bands
 }
 function install(panel,groups,historyBands){
  const el=id=>panel.querySelector('#rad-'+id)
  const write=(id,text)=>el(id).textContent=text
  const place=el('place'),month=el('month'),model=el('model'),time=el('time'),skip=el('skip')
  const modal=el('inspector')
  modal.setAttribute('aria-labelledby','rad-test-name')
  for(const s of ['US',...states])place.add(new Option(names[s],s))
  months.forEach((name,i)=>month.add(new Option(name,i)))
  const button=(parent,label,fn)=>{
   const b=document.createElement('button')
   b.textContent=label;b.onclick=fn;el(parent).append(b);return b
  }
  const bars=months.map((name,m)=>{
   const b=button('bars','',()=>{month.value=m;draw()})
   b.innerHTML='<span><i></i><b></b></span><small></small>'
   b.lastChild.textContent=name.slice(0,3)
   return b
  })
  const tiles={}
  rows.forEach((row,r)=>row.split(' ').forEach((s,c)=>{
   if(s==='..')return
   const b=button('map',s,()=>{place.value=s;draw()})
   b.style.gridArea=(r+1)+' / '+(c+1)
   tiles[s]=b
  }))
  // The selects offer the same actions on small screens. Keep each chart to one tab stop.
  function navigate(target,buttons){
   el(target).onkeydown=event=>{
    const i=buttons.indexOf(event.target)
    if(i<0)return
    const next={ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:buttons.length-1}[event.key]
    if(!Number.isInteger(next))return
    event.preventDefault()
    const item=buttons[(next+buttons.length)%buttons.length]
    item.click()
    item.focus({preventScroll:true})
   }
  }
  navigate('bars',bars)
  navigate('map',Object.values(tiles))
  const variants=Object.keys(times).map(t=>button('compare','',()=>{time.value=t;draw()}))
  const viewRate=v=>v.rate===null?'—':ratio(v.rate)
  const annualBars=Array.from({length:14},(_,y)=>{
   const bar=document.createElement('span')
   bar.innerHTML='<i></i><b>'+String(y).padStart(2,'0')+'</b>'
   el('annual').append(bar)
   return bar
  })
  let compare=false
  function historyPanel(target,s,m,k,h,omit){
   const {annual,early,late,peak,reduced}=diagnostics(historyBands[h],s,m,k,omit,target)
   const above=annual.filter(v=>v.above).length,usable=annual.filter(v=>v.rate!==null).length
   const high=Math.max(1.5,Math.ceil(2*Math.max(...annual.map(v=>v.rate||0)))/2)
   const repeat=above+' of '+usable+' years above expected'
   write('repeat',repeat)
   write('scale','0 – '+high+'×')
   el('annual').style.setProperty('--base',100/high+'%')
   annualBars.forEach((bar,i)=>{
    const v=annual[i]
    bar.title=(2000+i)+' · '+fmt(v.x)+' reports · '+viewRate(v)
    bar.firstChild.style.height=100*(v.rate||0)/high+'%'
    bar.classList.toggle('above',v.above)
    bar.classList.toggle('missing',v.rate===null)
   })
   el('year-data').innerHTML=annual.map((v,i)=>'<tr><th scope="row">'+(2000+i)+'</th><td>'+fmt(v.x)+'</td><td>'+v.expected.toFixed(2)+'</td><td>'+viewRate(v)+'</td></tr>').join('')
   el('halves').innerHTML='<span>2000–06 <strong>'+viewRate(early)+'</strong></span><span>2007–13 <strong>'+viewRate(late)+'</strong></span>'
   el('omit').hidden=!peak
   el('fill').parentElement.hidden=!peak
   if(!peak){
    compare=false
    write('summary',repeat)
    write('peak-date',target.x?'No date has multiple reports':'No reports')
    write('peak-share','Single-report dates are withheld.')
   }else{
    const [iso,x,ties]=peak
    const date=new Date(iso).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
    const share=(100*x/target.x).toFixed(1)+'%'
    write('summary',repeat+' · '+fmt(x)+' of '+fmt(target.x)+' on '+date+(ties>1?' (tie)':''))
    write('peak-date',date)
    write('peak-share',fmt(x)+' of '+fmt(target.x)+' reports · '+share+(ties>1?' · Earliest of '+fmt(ties)+' tied dates':''))
    el('fill').style.width=share
    write('omit',compare?'Hide comparison':'Compare without this date')
    if(compare){
     el('sensitivity').innerHTML='<div>Original <strong>'+ratio(target.rate)+'</strong></div><div>Without '+date+' <strong>'+viewRate(reduced)+'</strong></div><span>'+fmt(reduced.x)+' reports / '+fmt(reduced.expected)+' expected · '+(k===1?'One calendar day removed':'Date removed from both groups')+'</span>'
    }
   }
   el('omit').setAttribute('aria-expanded',String(compare))
   el('sensitivity').hidden=!compare
  }
  function saveView(s,m,k,h,omit){
   const params=new URLSearchParams({state:s,month:m+1,model:k===2?'peers':'calendar',time:h,july4:omit?'omit':'keep'})
   if(compare)params.set('compare','peak')
   panel.viewHash='#pattern-radar?'+params
   panel.requestedHash=panel.viewHash
   if(location.hash.split('?')[0]==='#pattern-radar'&&location.hash!==panel.viewHash)
    history.replaceState(history.state,'',panel.viewHash)
   write('share-note','')
   el('url').hidden=true
  }
  panel.restoreView=()=>{
   const params=new URLSearchParams((panel.requestedHash||location.hash).split('?')[1]||'')
   const state=params.get('state'),m=Number(params.get('month'))
   place.value=states.includes(state)?state:'US'
   month.value=Number.isInteger(m)&&m>=1&&m<=12?m-1:6
   model.value=place.value!=='US'&&params.get('model')==='peers'?2:1
   time.value=Object.keys(times).includes(params.get('time'))?params.get('time'):'all'
   skip.checked=params.get('july4')==='omit'
   compare=params.get('compare')==='peak'
   draw()
  }
  el('share').disabled=false
  el('share').onclick=async()=>{
   const url=(location.protocol==='file:'?'https://biru05.github.io/UFO-observatory/':location.origin+location.pathname)+panel.viewHash
   const offline=location.protocol==='file:'
   try{
    await navigator.clipboard.writeText(url)
    write('share-note',offline?'Public link copied. This view requires the Phase 10.5 deployment.':'View link copied.')
   }catch{
    el('url').value=url;el('url').hidden=false;el('url').select()
    write('share-note',offline?'Copy the link for use after deployment.':'Select and copy this link.')
   }
  }
  el('omit').onclick=()=>{compare=!compare;draw()}
  function draw(){
   const s=place.value,m=+month.value,k=+model.value,h=time.value,omit=+skip.checked
   const group=groups[h+omit]
   const target=measure(group,s,m,k)
   const {x,n,a,b,rate,expected,raw,adjusted,flag}=target
   const monthName=months[m],name=names[s]
   const baseline=k===1?'calendar days':'reports in the other 49 states'
   model.options[1].disabled=s==='US'
   write('guide',s==='US'?'Choose a state to compare it with the other 49.':'Choose All 50 states to return to the calendar benchmark.')
   const context=name+' · '+monthName+' · '+(k===1?'Equal daily rate':'Other 49 states')+' · '+times[h]+' · '+(omit?'July 4 omitted':'All dates')
   panel.querySelectorAll('.rad-context').forEach(node=>node.textContent=context)
   write('announce',context)
   historyPanel(target,s,m,k,h,omit)
   saveView(s,m,k,h,omit)
   const ci=interval(x,n)
   write('area',name+' · '+monthName)
   write('flag',flag?'◆ Flagged':'No flag')
   el('flag').classList.toggle('hit',flag)
   write('ratio',ratio(rate))
   write('counts',fmt(x)+' reports  /  '+fmt(expected)+' expected')
   const profile=months.map((_,i)=>measure(group,s,i,k))
   el('months').innerHTML=profile.map((v,i)=>'<tr><th scope="row">'+months[i]+'</th><td>'+fmt(v.x)+'</td><td>'+fmt(v.expected)+'</td></tr>').join('')
   const high=Math.max(...profile.flatMap(t=>[t.x,t.expected]))
   bars.forEach((bar,i)=>{
    const value=profile[i]
    bar.setAttribute('aria-pressed',i===m)
    bar.classList.toggle('hit',value.flag)
    bar.tabIndex=i===m?0:-1
    bar.title=months[i]+' · '+fmt(value.x)+' reported, '+fmt(value.expected)+' expected'+(value.flag?' · flagged':'')
    bar.setAttribute('aria-label',bar.title)
    bar.style.setProperty('--obs',value.x/high*100+'%')
    bar.style.setProperty('--exp',value.expected/high*100+'%')
   })
   write('explain',pct(x/n)+' of '+fmt(n)+' reports fell in '+monthName+'. The model expects '+pct(a/b)+' based on '+baseline+'.')
   const flagged=[]
   for(const code of states){
    const value=measure(group,code,m,k),tile=tiles[code]
    const delta=Math.max(-1,Math.min(1,(value.rate-1)/.6))
    tile.style.backgroundColor='rgba('+(delta<0?'174,141,242':'67,218,181')+','+(.09+.58*Math.abs(delta))+')'
    tile.classList.toggle('hit',value.flag)
    tile.tabIndex=code===(s==='US'?'WA':s)?0:-1
    tile.setAttribute('aria-pressed',code===s)
    tile.title=names[code]+' · '+fmt(value.x)+' reports · '+ratio(value.rate)+' expected'+(value.flag?' · flagged':'')
    tile.setAttribute('aria-label',tile.title)
    if(value.flag)flagged.push({code,...value})
   }
   write('grid-title',monthName+' by state')
   write('grid-count',flagged.length+' of 50 flagged')
   write('map-note',s==='US'?'Select a state to see its monthly count. Diamonds mark adjusted results.':name+' · '+fmt(x)+' reports vs '+fmt(expected)+' expected · '+ratio(rate)+(flag?' · Flagged':' · No flag'))
   const list=el('discover')
   list.replaceChildren()
   const description=document.createElement('span')
   description.textContent=flagged.length?'Smallest adjusted p-values · '+monthName:'No states pass the adjusted threshold in '+monthName+'.'
   list.append(description)
   flagged.sort((a,b)=>a.adjusted-b.adjusted)
   for(const item of flagged.slice(0,3)){
    const link=button('discover',names[item.code]+' · '+ratio(item.rate),()=>{
     place.value=item.code
     draw()
     place.focus({preventScroll:true})
     place.scrollIntoView({block:'center'})
    })
    link.title=fmt(item.x)+' reports · adjusted p = '+prob(item.adjusted)
   }
   variants.forEach((btn,i)=>{
    const t=Object.keys(times)[i],v=measure(groups[t+omit],s,m,k)
    btn.setAttribute('aria-pressed',h===t)
    btn.innerHTML='<span>'+times[t]+'</span><span>'+fmt(v.x)+'</span><strong>'+ratio(v.rate)+'</strong>'
    btn.setAttribute('aria-label',times[t]+', '+fmt(v.x)+' reports, '+ratio(v.rate)+' expected')
   })
   const full=measure(groups[h+'0'],s,m,k),cut=measure(groups[h+'1'],s,m,k)
   const leader=key=>{
    const values=groups[h+key].series[s].map(cell=>cell[0])
    const best=Math.max(...values)
    return values.filter(v=>v===best).length===1?months[values.indexOf(best)]:null
   }
   const first=leader(0),second=leader(1)
   const shift=first&&second&&first!==second?' The busiest month changes from '+first+' to '+second+'.':''
   write('impact','Omitting July 4 removes '+fmt(full.n-cut.n)+' reports. '+monthName+' goes from '+ratio(full.rate)+' to '+ratio(cut.rate)+' expected.'+shift)
   el('stats').innerHTML='<span>95% interval for month share</span><strong>'+ci+'</strong><span>Adjusted p</span><strong>'+prob(adjusted)+'</strong>'
   write('caution',(flag?'The difference passes the adjusted 5% threshold.':'The difference does not pass the adjusted 5% threshold.')+' This measures reporting patterns. Shared events can affect many reports.')
   write('test-name',name+' · '+monthName)
   el('proof').replaceChildren()
   const proof=text=>{const p=document.createElement('p');p.textContent=text;el('proof').append(p)}
   proof((k===1?'Equal daily rate':'Other 49 states')+' · '+times[h]+' · '+(omit?'July 4 omitted':'All dates')+' · 2000–2013')
   proof('Observed share = '+fmt(x)+' ÷ '+fmt(n)+' = '+pct(x/n)+'. The 95% Wilson interval is '+ci+' for this single share.')
   proof('Expected count = '+fmt(n)+' × '+fmt(a)+' ÷ '+fmt(b)+' = '+fmt(expected)+' reports. The fraction uses '+baseline+'.')
   proof(k===1?'The exact binomial test assumes a constant daily reporting rate.':'Fisher’s exact test compares month and remaining counts. '+name+' has '+fmt(x)+' and '+fmt(n-x)+'. Other states have '+fmt(a)+' and '+fmt(b-a)+'.')
   proof('Two-sided p = '+prob(raw)+'. Holm-adjusted p = '+prob(adjusted)+' across 7,272 comparisons. A small p-value describes evidence against the selected model. It cannot identify an object.')
  }
  function preset(s){
   compare=false;place.value=s;month.value=s==='FL'?11:s==='IL'?9:6;model.value=s==='US'||s==='IL'?1:2
   time.value='all';skip.checked=false;draw()
  }
  for(const input of [place,month,model,time,skip])input.onchange=()=>{
   if(place.value==='US')model.value=1
   draw()
  }
  el('details').onclick=()=>modal.showModal()
  el('reset').disabled=false
  el('reset').onclick=()=>preset('US')
  panel.querySelectorAll('[data-example]').forEach(btn=>btn.onclick=()=>{
   preset(btn.dataset.example)
   place.focus({preventScroll:true})
   place.scrollIntoView({block:'center'})
  })
  panel.restoreView()
 }
 // Both monthly experiments use the same pinned counts and peak-date rules.
 async function readSnapshot(hash){
   // Fetch checks the published bytes before any values reach the charts.
   async function read(name,digest){
    const response=await fetch('./data/'+name+'.json',{integrity:'sha256-'+digest})
    if(!response.ok)throw Error()
    return response.json()
   }
   const [snapshot,historyFile]=await Promise.all([
    read('patterns','9Gc2c1vFWdoKoopoO5JkQ/p7IL4c5t7Zx3xd2klcyj8='),
    read('persistence','JUH6O221LIlxzvgFupjQnVIl2yIfxSxeSSJ4JosBftA=')
   ])
   const data=validate(snapshot,hash)
   return {groups:data,bands:validateHistory(historyFile,data,hash)}
 }
 async function mount(panel,hash){
  if(panel.dataset.started)return
  panel.dataset.started='yes'
  const status=panel.querySelector('#rad-load')
  status.textContent='Preparing monthly counts…'
  try{
   const {groups,bands}=await readSnapshot(hash)
   install(panel,groups,bands)
   panel.querySelector('#rad-ready').hidden=false
   status.hidden=true
  }catch{
   delete panel.dataset.started
   status.textContent='The monthly data could not be verified. '
   const retry=document.createElement('button')
   retry.textContent='Retry radar'
   retry.onclick=()=>mount(panel,hash)
   status.append(retry)
  }
 }
 return {mount,readSnapshot}
})()
