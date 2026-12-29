// One projected basemap for Time Machine and the Counterfactual Observatory.
// Only comparison mode adds a reference ring and interpolates the filled area.
const createReportGlobe=(()=>{
 const states=Object.keys(radarNames)
 const fmt=n=>n.toLocaleString('en-US')
 const clamp=(v,min,max)=>Math.max(min,Math.min(v,max))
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
 return function(host,choose,prefix){
  const control=name=>host.querySelector('#'+prefix+'-'+name)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let baseline=null,tween=null,shown={}
  function moving(){
   return !reduced.matches&&!document.body.classList.contains('motion-off')&&!document.hidden
  }
  const canvas=host.querySelector('canvas'),box=canvas.parentElement
  const ctx=canvas.getContext('2d'),earth=document.createElement('canvas')
  const paint=ObservatoryEarth.surface(earth,true)
  const note=control('map-note')
  let frame,texture,failed=false,points=[],selection='US',values={},scale=1,clock,drag
  const home={lon:-99,lat:39,zoom:1}
  let camera={...home}
  const comparison=prefix==='cf'
  const controls=host.querySelector('.tm-camera')
  // This terrain-only plate uses the home projection at one radius per side.
  // Draw actual scenario markers independently, even before the globe decodes.
  const preview=comparison?new Image():null
  if(preview){
   preview.onload=()=>{if(!texture)request()}
   preview.src='assets/us-terrain.webp'
   controls.hidden=true
   canvas.style.touchAction='auto'
   canvas.style.cursor='default'
  }
  let last='',pointer=null
  const hover=control('hover')
  function describe(){
   const p=pointer&&!drag&&hit(pointer)
   hover.hidden=!p
   if(!p)return
   hover.textContent=radarNames[p.code]+' · '+(baseline?
    fmt(baseline[p.code])+' → '+fmt(values[p.code]):fmt(p.n)+(p.n===1?' report':' reports'))
   hover.style.left=clamp(p.x-hover.offsetWidth/2,4,box.clientWidth-hover.offsetWidth-4)+'px'
   hover.style.top=(p.y<52?p.y+18:p.y-48)+'px'
  }
  function draw(now){
   if(!box.clientWidth||!box.clientHeight||(!texture&&!comparison)||!scale)return
   if(tween){
    const t=clamp((now-tween.start)/tween.duration,0,1)
    if(t>=1||!moving())tween=null
    else{
     const fraction=1-Math.pow(1-t,3)
     shown=Object.fromEntries(states.map(code=>[code,tween.from[code]+fraction*(values[code]-tween.from[code])]))
    }
   }
   if(!tween)shown=values
   const w=box.clientWidth,h=box.clientHeight
   const d=Math.min(devicePixelRatio||1,2)
   if(!w||!h)return
   const view=texture?camera:home
   const key=[w,h,!!texture,camera.lon,camera.lat,camera.zoom,!!camera.fit,!!drag,d].join('/')
   if(key!==last){
    last=key
    canvas.width=w*d;canvas.height=h*d;ctx.scale(d,d)
    view.radius=view.fit?Math.min(w*.65,h*.63):view.zoom*Math.min(w*1.02,h*1.56)
    if(texture)paint(texture,camera,w,h,-1,-1,!!drag,drag?520:1150)
   }
   ctx.clearRect(0,0,w,h)
   if(texture)ctx.drawImage(earth,0,0,w,h)
   else if(preview.naturalWidth){
    const side=view.radius
    ctx.drawImage(preview,(w-side)/2,(h-side)/2,side,side)
   }
   points=[]
   const color=clock==='observed'?'138,255,222':'255,204,134'
   for(const code of states){
    const {x,y,depth}=ObservatoryEarth.project(view,...anchors[code],w,h)
    if(depth<=0||x<0||x>w||y<0||y>h)continue
    const n=values[code]||0,maxRadius=Math.min(27,w*.043)
    // Interpolate counts, then take square roots so that areas encode counts.
    const r=Math.sqrt((shown[code]||0)/scale)*maxRadius
    const outer=baseline?Math.sqrt(baseline[code]/scale)*maxRadius:r
    if(r||outer)points.push({code,x,y,r,n,outer})
   }
   points.sort((a,b)=>b.outer-a.outer)
   for(const {code,x,y,r,outer} of points){
    if(baseline){
     ctx.beginPath();ctx.arc(x,y,outer,0,Math.PI*2)
     ctx.fillStyle='#f8bd6826';ctx.fill()
     ctx.lineWidth=1.3;ctx.strokeStyle=selection==='US'||selection===code?'#ffda92':'#ffd494a3';ctx.stroke()
     if(!r)continue
    }
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
    ctx.fillStyle='rgba('+color+','+(selection==='US'||selection===code ? .66 : .27)+')'
    ctx.shadowColor='rgb('+color+')';ctx.shadowBlur=9
    ctx.fill();ctx.shadowBlur=0;ctx.lineWidth=1;ctx.strokeStyle='rgba('+color+',.85)';ctx.stroke()
   }
   if(selection!=='US'){
    const {x,y,depth}=ObservatoryEarth.project(view,...anchors[selection],w,h)
    const r=points.find(p=>p.code===selection)?.outer||5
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
   if(tween)request()
  }
  function request(){cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}
  const orbit=control('orbit')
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
  host.stopOrbit=()=>{halt();tween=null;shown=values}
  function center(){
   halt()
   const [lon,lat]=anchors[selection]||[-99,39]
   camera={lon,lat,zoom:selection==='US'?1:1.4}
   request()
  }
  control('home').onclick=center
  control('fit').onclick=()=>{
   halt();camera={lon:-113,lat:46,zoom:.5,fit:true};last='';request()
  }
  for(const [id,factor] of [['in',1.4],['out',1/1.4]]){
   control(id).onclick=()=>{halt()
   if(camera.fit)camera.zoom=Math.min(box.clientWidth*.65,box.clientHeight*.63)/Math.min(box.clientWidth*1.02,box.clientHeight*1.56)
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
    if(distance<=Math.max(p.outer,9)&&distance<best){found=p;best=distance}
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
  function hint(){
   if(!comparison)return 'Drag to rotate · Circle area shows reports · Fit 50 includes AK and HI'
   if(texture)return 'Drag to rotate · Select a state circle to inspect it'
   return failed?'Static US view · Use the state selector to inspect all 50 states.':'Loading interactive terrain…'
  }
  canvas.addEventListener('contextrestored',()=>{last='';request()})
  ObservatoryEarth.maps().then(map=>{
   texture=map
   if(comparison){
    controls.hidden=false
    canvas.style.removeProperty('touch-action')
    canvas.style.removeProperty('cursor')
    note.textContent=hint()
   }
   request()
  }).catch(()=>{
   failed=true
   if(comparison){
    note.textContent=hint()
    canvas.setAttribute('aria-label','US state reports. Use the state selector or table for all 50 states.')
    request()
    return
   }
   note.textContent='Map unavailable. Use the state selector or totals table.'
   halt()
   host.querySelector('.tm-camera').hidden=true
   canvas.hidden=true
   box.dataset.unavailable='true'
  })
  return (place,counts,mode,maximum,recenter,original=null)=>{
   const changed=original&&(!baseline||states.some(s=>counts[s]!==values[s]||original[s]!==baseline[s]))
   if(changed&&moving()&&box.clientWidth){
    // A new month has a different reference. Start from that month's original.
    const same=baseline&&states.every(s=>baseline[s]===original[s])
    tween={from:same&&Object.keys(shown).length?shown:original,start:performance.now(),duration:620}
   }else tween=null
   selection=place;values=counts;scale=maximum;clock=mode;baseline=original
   if(!failed)note.textContent=hint()
   if(recenter)center()
   else request()
  }
 }

})()
