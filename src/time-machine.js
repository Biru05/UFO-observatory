/* Aggregate-only playback. No witness positions, stories or individual dates. */
const mountTimeMachine=(()=>{
 const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
 const states=Object.keys(radarNames)
 // Approximate cartographic label positions. Never interpreted as event coordinates.
 const anchors={
  AL:[-86.8,32.8],AK:[-152,64],AZ:[-111.8,34],AR:[-92.4,34.8],CA:[-119.5,37],CO:[-105.6,39],
  CT:[-72.8,41.6],DE:[-75.5,39],FL:[-81.8,27.8],GA:[-83.5,32.7],HI:[-156.4,20.7],ID:[-114.4,44.2],
  IL:[-89.2,40],IN:[-86.1,40],IA:[-93.4,42.1],KS:[-98.5,38.5],KY:[-85,37.5],LA:[-92.3,31.1],
  ME:[-69,45.3],MD:[-76.8,39.2],MA:[-71.7,42.3],MI:[-84.6,43.7],MN:[-94.5,46],MS:[-89.7,32.7],
  MO:[-92.5,38.4],MT:[-109.6,47],NE:[-99.8,41.5],NV:[-116.7,39],NH:[-71.5,43.7],NJ:[-74.6,40.1],
  NM:[-106,34.4],NY:[-75.5,43],NC:[-79.5,35.5],ND:[-100.5,47.5],OH:[-82.8,40.3],OK:[-97.5,35.6],
  OR:[-120.5,44],PA:[-77.7,40.9],RI:[-71.5,41.6],SC:[-80.9,33.9],SD:[-100.2,44.4],TN:[-86,35.8],
  TX:[-99.3,31.3],UT:[-111.7,39.4],VT:[-72.7,44],VA:[-78.7,37.6],WA:[-120.5,47.5],WV:[-80.5,38.6],
  WI:[-89.9,44.7],WY:[-107.6,43]
 }
 const fmt=n=>n.toLocaleString('en-US')
 const sum=arr=>arr.reduce((n,v)=>n+v,0)
 const pad=n=>String(n).padStart(2,'0')
 const dateLabel=iso=>new Date(iso).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
 const clamp=(v,min,max)=>Math.max(min,Math.min(v,max))
 const limits={observed:168,posted:173,sameMonth:168,sameYear:14,observedRecent:168,observedLong:168,postedRecent:173,postedLong:173,shortFollowup:168,within60:168,within90:168,within120:168}
 function prepare(file,source){
  if(file.version!==2||file.source!==source||file.lastPosting!=='2014-05-08'||Object.keys(file.states).length!==50)throw Error()
  const data=file.states
  const national={}
  for(const [key,size] of Object.entries(limits)){
   national[key]=Array(size).fill(0)
   for(const code of states){
    const row=data[code][key]
    if(row.length!==size)throw Error()
    row.forEach((n,i)=>{
     if(!Number.isSafeInteger(n)||n<0)throw Error()
     national[key][i]+=n
    })
   }
  }
  if(sum(national.observed)!==50835||sum(national.sameMonth)!==19325||sum(national.sameYear)!==43297||sum(national.postedLong)!==3176)throw Error()
  data.US=national
  const yearly=v=>Array.from({length:Math.ceil(v.length/12)},(_,i)=>sum(v.slice(i*12,i*12+12)))
  for(const [code,row] of Object.entries(data)){
   const density=file.density[code]
   if(density.length!==173||density.some(([days,peak],i)=>{
    const n=row.posted[i]
    return !Number.isInteger(days)||!Number.isInteger(peak)||days<0||days>31||peak<0||
     (n===0?days!==0||peak!==0:days*peak<n||days+peak-1>n)
   }))throw Error()
   if(row.observed.some((n,i)=>row.observedRecent[i]>row.within60[i]||row.within60[i]>row.within90[i]||
      row.within90[i]>row.within120[i]||row.within120[i]>n||row.shortFollowup[i]>n))throw Error()
   if(sum(row.observed)!==sum(row.posted))throw Error()
   for(const key of ['observed','posted']){
    if(row[key].some((v,i)=>row[key+'Long'][i]+row[key+'Recent'][i]>v))throw Error()
   }
   row.year={observed:yearly(row.observed),posted:yearly(row.posted),same:row.sameYear}
   row.month={observed:row.observed,posted:row.posted,same:row.sameMonth}
   row.month.density=density
   row.year.density=row.year.posted.map((_,i)=>{
    const part=density.slice(i*12,i*12+12)
    return [sum(part.map(v=>v[0])),Math.max(...part.map(v=>v[1]))]
   })
   for(const g of [row.year,row.month]){
    if(g.same.some((n,i)=>n>g.observed[i]||n>g.posted[i]))throw Error()
   }
  }
  return data
 }

 function globe(host,choose){
  const canvas=host.querySelector('canvas'),box=canvas.parentElement
  const ctx=canvas.getContext('2d'),earth=document.createElement('canvas')
  const paint=ObservatoryEarth.surface(earth,true)
  const note=box.querySelector('#tm-map-note')
  let frame,texture,failed=false,points=[],selection='US',values={},scale=1,clock,drag
  let camera={lon:-99,lat:39,zoom:1}
  let last='',pointer=null
  const hover=box.querySelector('#tm-hover')
  function describe(){
   const p=pointer&&!drag&&hit(pointer)
   hover.hidden=!p
   if(!p)return
   hover.textContent=radarNames[p.code]+' · '+fmt(p.n)+(p.n===1?' report':' reports')
   hover.style.left=clamp(p.x-hover.offsetWidth/2,4,box.clientWidth-hover.offsetWidth-4)+'px'
   hover.style.top=(p.y<52?p.y+18:p.y-48)+'px'
  }
  function draw(){
   if(!box.clientWidth||!texture)return
   const w=box.clientWidth,h=box.clientHeight
   const d=Math.min(devicePixelRatio||1,2)
   const key=[w,h,camera.lon,camera.lat,camera.zoom,!!camera.fit,!!drag,d].join('/')
   if(key!==last){
    last=key
    canvas.width=w*d;canvas.height=h*d;ctx.scale(d,d)
    camera.radius=camera.fit?Math.min(w*.65,h*.63):camera.zoom*Math.min(w*1.02,h*1.56)
    paint(texture,camera,w,h,-1,-1,!!drag,drag?520:1150)
   }
   ctx.clearRect(0,0,w,h)
   ctx.drawImage(earth,0,0,w,h)
   points=[]
   const color=clock==='observed'?'138,255,222':'255,204,134'
   for(const code of states){
    const {x,y,depth}=ObservatoryEarth.project(camera,...anchors[code],w,h)
    if(depth<=0||x<0||x>w||y<0||y>h)continue
    const n=values[code]||0,r=Math.sqrt(n/scale)*Math.min(27,w*.043)
    if(n)points.push({code,x,y,r,n})
   }
   points.sort((a,b)=>b.r-a.r)
   for(const {code,x,y,r} of points){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
    ctx.fillStyle='rgba('+color+','+(selection==='US'||selection===code ? .66 : .27)+')'
    ctx.shadowColor='rgb('+color+')';ctx.shadowBlur=9
    ctx.fill();ctx.shadowBlur=0;ctx.lineWidth=1;ctx.strokeStyle='rgba('+color+',.85)';ctx.stroke()
   }
   if(selection!=='US'){
    const {x,y,depth}=ObservatoryEarth.project(camera,...anchors[selection],w,h)
    const r=points.find(p=>p.code===selection)?.r||5
    if(depth>0&&x>0&&x<w&&y>0&&y<h){
     ctx.strokeStyle='white';ctx.lineWidth=1.5
     ctx.beginPath();ctx.arc(x,y,r+5,0,Math.PI*2);ctx.stroke()
     ctx.font='bold 13px system-ui';ctx.textAlign='center'
     const label=selection+'  '+fmt(values[selection])
     const l=ctx.measureText(label).width+18,tx=clamp(x,l/2,w-l/2),ty=clamp(y-r-33,5,h-32)
     ctx.fillStyle='#061824ed';ctx.fillRect(tx-l/2,ty,l,24)
     ctx.fillStyle='#fff';ctx.fillText(label,tx,ty+17)
    }
   }
   describe()
  }
  function request(){cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}
  const orbit=box.querySelector('#tm-orbit')
  let spin
  function halt(){
   clearInterval(spin);spin=null
   orbit.setAttribute('aria-pressed','false')
   orbit.textContent='Orbit'
  }
  orbit.onclick=()=>{
   if(spin){halt();return}
   camera.fit=false;camera.zoom=.3
   camera.lat=27
   orbit.setAttribute('aria-pressed','true');orbit.textContent='Stop'
   request()
   spin=setInterval(()=>{
    if(!box.clientWidth||document.hidden){halt();return}
    camera.lon=(camera.lon+1)%360
    request()
   },75)
  }
  host.stopOrbit=halt
  function center(){
   halt()
   const [lon,lat]=anchors[selection]||[-99,39]
   camera={lon,lat,zoom:selection==='US'?1:1.4}
   request()
  }
  box.querySelector('#tm-home').onclick=center
  box.querySelector('#tm-fit').onclick=()=>{
   halt();camera={lon:-113,lat:46,zoom:.5,fit:true};last='';request()
  }
  for(const [id,factor] of [['in',1.4],['out',1/1.4]]){
   box.querySelector('#tm-'+id).onclick=()=>{halt()
   if(camera.fit)camera.zoom=camera.radius/Math.min(box.clientWidth*1.02,box.clientHeight*1.56)
   camera.fit=false;camera.zoom=clamp(camera.zoom*factor,.28,4);request()}
  }
  canvas.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||!texture)return
   pointer=null;describe();halt();canvas.setPointerCapture(e.pointerId)
   drag={x:e.clientX,y:e.clientY,lon:camera.lon,lat:camera.lat,moved:false}
  }
  function hit(e){
   const rect=canvas.getBoundingClientRect()
   let best=Infinity,found
   for(const p of points){
    const distance=Math.hypot(e.clientX-rect.left-p.x,e.clientY-rect.top-p.y)
    if(distance<=Math.max(p.r,9)&&distance<best){found=p;best=distance}
   }
   return found
  }
  canvas.onpointermove=e=>{
   if(!drag){
    pointer=e.pointerType==='touch'?null:{clientX:e.clientX,clientY:e.clientY}
    describe()
    return
   }
   if(!e.isPrimary)return
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(Math.hypot(dx,dy)<4&&!drag.moved)return
   drag.moved=true
   camera.lon=drag.lon-dx*57/camera.radius
   camera.lat=clamp(drag.lat+dy*57/camera.radius,-87,87)
   request()
  }
  canvas.onpointerleave=()=>{pointer=null;describe()}
  canvas.onpointerup=e=>{
   if(!drag||!e.isPrimary)return
   const point=!drag.moved&&hit(e)
   drag=null
   if(point)choose(point.code)
   request()
  }
  canvas.onlostpointercapture=()=>{drag=null;request()}
  new ResizeObserver(request).observe(box)
  ObservatoryEarth.maps().then(map=>{texture=map;request()}).catch(()=>{
   failed=true
   note.textContent='Map unavailable. Use the state selector or totals table.'
   box.querySelector('.tm-camera').hidden=true
  })
  return (place,counts,mode,maximum,recenter)=>{
   selection=place;values=counts;scale=maximum;clock=mode
   if(!failed)note.textContent='Drag to rotate · Circle area shows reports · Fit 50 includes AK and HI'
   if(recenter)center()
   else request()
  }
 }

 function install(panel,data,getReleases){
  let releases=getReleases(),pendingRelease=null
  const $=id=>panel.querySelector('#tm-'+id)
  const text=(id,value)=>$(id).textContent=value
  const clocks=[...panel.querySelectorAll('[data-clock]')]
  const formats={observed:'Observed',posted:'Posted',released:'Disclosed'}
  const scale={}
  for(const step of ['year','month']){
   scale[step]=Math.max(...states.map(s=>Math.max(...data[s][step].observed,...data[s][step].posted)))
  }
  let mode='observed',place='US',step='year',month=108,release=0,timer=null
  const isRelease=()=>mode==='released'
  const monthly=()=>step==='month'
  const index=()=>isRelease()?release:monthly()?month:Math.floor(month/12)
  const limit=()=>isRelease()?releases.length-1:data.US[step][mode].length-1
  const label=i=>isRelease()?'Release '+pad(releases[i][0]):monthly()?months[i%12]+' '+(2000+Math.floor(i/12)):String(2000+i)
  const buttons=(id,name)=>{const b=document.createElement('button');b.textContent=name;$(id).append(b);return b}
  $('place').add(new Option('All 50 states','US'))
  for(const code of states)$('place').add(new Option(radarNames[code],code))
  months.forEach((m,i)=>$('month').add(new Option(m,i)))
  for(let y=2000;y<=2014;y++)$('year').add(new Option(y,y))
  const map=globe(panel,selectState)
  const entries=states.map(code=>{
   const b=buttons('rows',radarNames[code])
   const count=document.createElement('strong');b.append(count)
   b.onclick=()=>selectState(code)
   return {b,code,count}
  })
  function selectState(code){
   place=code;stop();draw(true)
  }
  function stop(){
   clearInterval(timer);timer=null;text('play','Play');$('play').setAttribute('aria-pressed','false')
   $('period').setAttribute('aria-live','polite')
  }
  panel.pause=()=>{stop();panel.stopOrbit()}
  function seek(i){
   i=clamp(i,0,limit())
   if(isRelease())release=i
   else month=monthly()?i:i*12
   draw()
  }
  function play(){
   if(timer){stop();return}
   if(index()===limit())seek(0)
   text('play','Pause');$('play').setAttribute('aria-pressed','true')
   $('period').setAttribute('aria-live','off')
   timer=setInterval(()=>{
    if(panel.hidden||panel.closest('[hidden]')||document.hidden){stop();return}
    seek(index()+1)
    if(index()===limit())stop()
   },+$('speed').value)
  }
  const windows=['30','60','90','120']
  function updateHash(){
   const q=new URLSearchParams({clock:mode})
   if(isRelease())q.set('release',release+1)
   else{
    q.set('state',place);q.set('year',2000+Math.floor(month/12))
    if(monthly())q.set('month',month%12+1)
    if(mode==='observed'&&$('window').value!=='30')q.set('window',$('window').value)
   }
   panel.viewHash='#time-machine?'+q
   panel.requestedHash=panel.viewHash
   if(location.hash.split('?')[0]==='#time-machine'&&location.hash!==panel.viewHash)
    history.replaceState(history.state,'',panel.viewHash)
   $('link').hidden=true;text('notice','')
  }
  function load(){
   panel.pause()
   const q=new URLSearchParams((panel.requestedHash||location.hash).split('?')[1]||'')
   const requested=q.get('clock')
   mode=Object.hasOwn(formats,requested)?requested:'observed'
   let message=''
   if(mode==='observed'){
    const days=q.get('window')
    $('window').value=windows.includes(days)?days:'30'
    if(days!==null){
     $('age').open=true
     if(!windows.includes(days))message='Unknown posting window. Showing 30 days.'
    }
   }
   if(isRelease()&&releases){
    const r=Number(q.get('release'))
    const ok=Number.isInteger(r)&&r>=1&&r<=releases.length
    release=ok?r-1:0
    if(!ok&&q.has('release'))message='Release outside the catalogue. Showing Release 01.'
   }else{
    if(isRelease()){
     pendingRelease=panel.requestedHash
     mode='observed'
    }
    place=states.includes(q.get('state'))?q.get('state'):'US'
    const y=Number(q.get('year')),m=Number(q.get('month'))
    const validMonth=Number.isInteger(m)&&m>=1&&m<=12
    step=validMonth?'month':'year'
    const max=mode==='posted'?2014:2013
    const validYear=Number.isInteger(y)&&y>=2000&&y<=max
    const year=validYear?y:(y===2014&&mode==='observed'?2013:2009)
    const raw=(year-2000)*12+(validMonth?m-1:0)
    month=Math.min(raw,mode==='posted'?172:167)
    if((q.has('year')&&!validYear)||(q.has('month')&&!validMonth)||raw!==month){
     const wanted=(validMonth?months[m-1]+' ':'')+(Number.isInteger(y)&&y>0?y:'date')
     message=(q.has('month')&&!validMonth?'Invalid month. ':wanted+' is outside coverage. ')+
      formats[mode]+(mode==='posted'?' ends 8 May 2014. ':' ends in 2013. ')+'Showing '+label(index())+'.'
    }
   }
   draw(true)
   if(message)text('notice',message)
  }
  panel.recoverReleases=()=>{
   releases=getReleases()
   if(!pendingRelease||panel.hidden)return
   panel.requestedHash=pendingRelease;pendingRelease=null
   load()
  }
  // Any subsequent civilian interaction takes precedence over a failed release link.
  panel.addEventListener('click',e=>{if(!e.target.closest('#tm-retry'))pendingRelease=null})
  panel.addEventListener('input',()=>{pendingRelease=null})

  // A shared scale across all months prevents a change in chart height at New Year.
  let chartKey='',bars=[]
  function chart(row){
   const i=index(),disclosed=isRelease()
   const start=monthly()&&!disclosed?Math.floor(i/12)*12:0
   const size=disclosed?releases.length:monthly()?12:15
   const key=[mode,place,step,start].join('/')
   if(chartKey!==key){
    chartKey=key
    const max=disclosed?Math.max(...releases.map(r=>r[2])):Math.max(1,...row.observed,...row.posted)
    text('chart-label',disclosed?'Files per release · 2026':(monthly()?label(start).slice(-4)+' · ':'2000–14 · ')+'Reports · 0 to '+fmt(max))
    $('key').hidden=disclosed
    const host=$('bars')
    host.replaceChildren()
    host.style.setProperty('--periods',size)
    bars=Array.from({length:size},(_,j)=>{
     const k=j+start,b=buttons('bars','')
     const name=disclosed?'R'+pad(k+1):monthly()?months[j]:String(2000+j)
     const counts=disclosed?[releases[k][2]]:[row.observed[k],row.posted[k]]
     const scope=disclosed?label(k)+' · '+counts[0]+' files':label(k)+' · '+(counts[0]===undefined?'Outside observation window':fmt(counts[0])+' observed')+' · '+(counts[1]===undefined?'No posting coverage':fmt(counts[1])+' posted')
     b.title=scope;b.setAttribute('aria-label',scope)
     b.disabled=k>limit()
     const pair=document.createElement('span')
     counts.forEach(n=>{
      const bar=document.createElement('i')
      bar.style.height=(n||0)*100/max+'%'
      pair.append(bar)
     })
     const tick=document.createElement('b');tick.textContent=name
     b.append(pair,tick)
     b.onclick=()=>{stop();seek(k)}
     return b
    })
   }
   bars.forEach((b,j)=>{
    b.setAttribute('aria-pressed',j+start===i)
    b.tabIndex=i===j+start?0:-1
   })
  }
  $('bars').onkeydown=e=>{
   const next={ArrowLeft:index()-1,ArrowRight:index()+1,Home:0,End:limit()}[e.key]
   if(!Number.isInteger(next))return
   e.preventDefault();stop();seek(next)
   $('bars').querySelector('[aria-pressed=true]').focus({preventScroll:true})
  }
  function reports(recenter){
   const i=index(),y=Math.floor(month/12),row=data[place][step]
   const geography=place==='US'?'All 50 states':radarNames[place]
   const observed=row.observed[i],posted=row.posted[i],same=row.same[i]||0
   const current=row[mode][i],incoming=mode==='posted',outside=observed===undefined
   const remaining=current-same
   const counts=Object.fromEntries(states.map(code=>[code,data[code][step][mode][i]]))
   $('place').value=place;$('step').value=step;$('year').value=2000+y
   $('year').lastElementChild.disabled=!incoming
   $('month').hidden=!monthly();$('month').value=month%12
   Array.from($('month').options).forEach((o,j)=>o.disabled=y===14&&j>4)
   text('geo',formats[mode]+' · '+geography)
   text('date',label(i))
   text('scope','NUFORC · '+geography+' · '+label(i))
   text('headline',fmt(current)+' '+(current===1?'report':'reports')+(incoming?' posted':' by observation date'))
   $('metrics').innerHTML='<span>'+(incoming?'Observed earlier':'Posted later')+'<strong>'+fmt(remaining)+'</strong></span><span>Same '+step+'<strong>'+fmt(same)+'</strong></span>'
   $('meter').firstChild.style.width=(current?remaining*100/current:0)+'%'
   text('finding',current?
    (remaining*100/current).toFixed(1)+'% '+(incoming?'describe observations before this ':'were posted after this ')+step+'.':
    'No matching reports in this period.')
   const comparison=incoming?fmt(observed||0)+' observations are dated to this '+step+'.':fmt(posted)+' reports were posted this '+step+', including '+fmt(posted-same)+' from earlier periods.'
   text('context',outside?'Only postings of 2000–2013 observations appear here. The last posting was 8 May 2014.':comparison)
   const source=data[place]
   const bucket=suffix=>monthly()?source[mode+suffix][i]:sum(source[mode+suffix].slice(i*12,i*12+12))
   const recent=bucket('Recent'),long=bucket('Long')
   $('density').hidden=!incoming
   $('follow').hidden=incoming
   if(incoming){
    const [days,peak]=row.density[i]
    text('days',fmt(days)+(days===1?' posting day':' posting days'))
    const share=current?100*peak/current:0
    text('share-day',current?(peak===current?'100':share.toFixed(1))+'% on top day':'Share unavailable')
    $('density').querySelector('i').style.width=share+'%'
    text('peak',!current?'No postings for this period.':days===1?
     (current===1?'One report posted.':'All '+fmt(current)+' postings share one date.') :
     fmt(peak)+' on the busiest date · '+fmt(current-peak)+' on other dates.')
   }
   const totalFor=(key,j)=>monthly()?source[key][j]:sum(source[key].slice(12*j,12*j+12))
   const short=incoming?0:totalFor('shortFollowup',i)
   $('warning').hidden=!short
   if(short)text('warning','Partial follow-up · '+fmt(short)+' of '+fmt(current)+
    ' had less than a year before 8 May 2014. The 365+ day count is incomplete.')
   if(!incoming){
    const compare=()=>{
     const days=+$('window').value,key=days===30?'observedRecent':'within'+days
     const prev=i-(monthly()?12:1)
     text('comparison',label(i)+' · '+fmt(totalFor(key,i))+' reports'+
      (prev>=0?'  /  '+label(prev)+' · '+fmt(totalFor(key,prev)):'  /  No earlier year in the study'))
    }
    $('window').onchange=()=>{stop();compare();updateHash()}
    compare()
   }
   $('delays').innerHTML=[['0–30 days',recent],['31–364 days',current-recent-long],['365+ days',long]].map(([name,n])=>
    '<div><span>'+name+'</span><i><b style="width:'+(current?100*n/current:0)+'%"></b></i><strong>'+fmt(n)+'</strong></div>').join('')
   entries.forEach(({b,code,count})=>{
    count.textContent=fmt(counts[code]);b.setAttribute('aria-pressed',code===place)
   })
   text('table-title','All states · '+formats[mode]+' · '+label(i))
   map(place,counts,mode,scale[step],recenter)
   chart(row)
  }
  function disclosure(){
   const [n,date,count,url]=releases[release]
   const cumulative=sum(releases.slice(0,release+1).map(r=>r[2]))
   const total=sum(releases.map(r=>r[2]))
   text('batch','Release '+pad(n))
   text('release-date',dateLabel(date))
   text('files',fmt(count))
   text('scope','Disclosure Archives · '+dateLabel(date))
   text('headline',fmt(cumulative)+' files listed to date')
   $('metrics').innerHTML='<span>Releases so far<strong>'+n+' / '+releases.length+'</strong></span><span>Full series<strong>'+fmt(total)+'</strong></span>'
   $('meter').firstChild.style.width=100*cumulative/total+'%'
   text('finding',(100*count/total).toFixed(1)+'% of the nine releases’ listed files appeared in this batch.')
   text('context',n===1?'The separate PURSUE index lists 162 entries for this release. The two inventories use different counts.':'Release dates show when records became public. A file can cover several incidents or have no incident date.')
   $('source').href=url
   chart()
  }
  function draw(recenter=false){
   const disclosed=isRelease(),i=index()
   panel.dataset.timeline=mode
   panel.dataset.interval=step
   clocks.forEach(b=>b.setAttribute('aria-pressed',b.dataset.clock===mode))
   for(const id of ['stage','filters','table','age'])$(id).hidden=disclosed
   for(const id of ['paper','release-source','source'])$(id).hidden=!disclosed
   $('prev').disabled=i===0;$('next').disabled=i===limit()
   $('slider').max=limit();$('slider').value=i
   const period=disclosed?label(i)+' · '+dateLabel(releases[i][1]):label(i)+(month>=168?' · partial coverage':'')
   $('slider').setAttribute('aria-valuetext',period)
   text('period',period)
   if(disclosed){$('density').hidden=$('warning').hidden=true;panel.stopOrbit();disclosure()}
   else reports(recenter)
   updateHash()
  }
  clocks.forEach(b=>b.onclick=()=>{
   stop();mode=b.dataset.clock
   const shifted=mode==='observed'&&month>=168
   if(shifted)month=156+month%12
   draw()
   if(shifted)text('notice','Observations end in 2013. Showing the last available year.')
  })
  $('place').onchange=e=>selectState(e.target.value)
  $('step').onchange=e=>{stop();step=e.target.value;month-=month%12;draw()}
  $('year').onchange=e=>{
   stop()
   const requested=(+e.target.value-2000)*12+month%12
   month=Math.min(requested,172);draw()
   if(requested!==month)text('notice',months[requested%12]+' 2014 is outside coverage. Postings end 8 May 2014. Showing May 2014.')
  }
  $('month').onchange=e=>{stop();month+=+e.target.value-month%12;draw()}
  $('prev').onclick=()=>{stop();seek(index()-1)}
  $('next').onclick=()=>{stop();seek(index()+1)}
  $('play').onclick=play
  $('speed').onchange=()=>{if(timer){stop();play()}}
  $('slider').oninput=e=>{stop();seek(+e.target.value)}
  $('reset').onclick=()=>{stop();place='US';mode='observed';step='year';month=108;release=0;$('speed').value='1400';$('window').value='30';$('age').open=false;draw(true)}
  panel.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{
   stop();place='US';mode='posted';step='month'
   switch(b.dataset.jump){
    case 'dec':month=119;break
    case 'il':month=57;place='IL';mode='observed';break
    case 'tail':month=168;step='year';break
    case 'first':release=0;mode='released';break
   }
   draw(true);$('headline').scrollIntoView({block:'center'})
  })
  $('share').onclick=async()=>{
   stop()
   const offline=location.protocol==='file:'
   const url=(offline?'https://biru05.github.io/UFO-observatory/':location.origin+location.pathname)+panel.viewHash
   try{
    await navigator.clipboard.writeText(url)
    text('notice',offline?'Link copied for the published dashboard.':'View link copied.')
   }catch{
    $('link').hidden=false;$('link').value=url;$('link').select()
    text('notice',offline?'Copy this link for use after publication.':'Copy this view link.')
   }
  }
  if(typeof ReleaseAtlas==='undefined')$('archive').hidden=true
  else $('archive').onclick=()=>{
   panel.pause()
   ReleaseAtlas.open($('archive'),!document.body.classList.contains('motion-off'),null,0,true)
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)panel.pause()})
  window.addEventListener('pagehide',panel.pause)
  panel.restoreView=load
  load()
 }
 return async(panel,snapshot,getReleases)=>{
  if(panel.dataset.started)return
  panel.dataset.started='yes'
  const status=panel.querySelector('#tm-status')
  status.textContent='Preparing historical counts…'
  try{
   const response=await fetch('./data/time-machine.json',{integrity:'sha256-0nmFt85jlhiurWliqdKkGDQZzyNBPOOT/Md8BVIL5Fg='})
   if(!response.ok)throw Error()
   const data=prepare(await response.json(),snapshot.sources.nuforc.sha256)
   install(panel,data,getReleases)
   panel.querySelector('#tm-ready').hidden=false;status.hidden=true
  }catch{
   delete panel.dataset.started
   status.textContent='The historical snapshot could not be verified. '
   const b=document.createElement('button');b.textContent='Retry timeline'
   b.onclick=()=>mountTimeMachine(panel,snapshot,getReleases);status.append(b)
  }
 }
})()
