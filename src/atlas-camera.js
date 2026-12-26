/* Orthographic orbit and a north-up local plotting surface. Nothing on this
   canvas requests a remote map. The owner supplies all visible points. */
function createAtlasCamera({canvas,motion,onSelect,onUpdate,asset}){
  const ctx=canvas.getContext('2d'),planet=document.createElement('canvas');
  const paint=ObservatoryEarth.surface(planet,true);
  const cam={lon:19,lat:22,radius:0,zoom:1};
  const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),wrap=x=>((x+540)%360+360)%360-180;
  const images=new Map(),pointers=new Map();
  let w=0,h=0,q=1,atlas=null,failed=false,dead=false,spin=false,frame=0,last=0;
  let points=[],selected=null,layer='cases',near=[],hits=[],flight=null;
  let range=0,offX=0,offY=0,base=0,needsDraw=true,drag=false;
  let tint='#ffcb83';
  // At one globe radius of zoom the reference circle spans 6,371 km
  // from its centre in the tangent plane. Local plots use this same scale.
  const earth=6371,minimum=.84,maximum=earth/5,lock=9;
  const smooth=t=>t*t*(3-2*t);
  const ramp=(a,b,x)=>smooth(clamp((x-a)/(b-a),0,1));
  const canDive=()=>!!selected&&layer!=='reports';
  const ceiling=()=>canDive()?maximum:6;
  let anchor=null,activePin=null,animating=false;
  let references=[];
  let detail=420,avgCost=16,settle=0;
  let quality='auto',suspended=false,pausedAt=0;
  const limited=(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4;
  const eco=()=>quality==='eco';
  let worker=null,workerFailed=false,pending='',wanted='',sharp=null,delay=0,refined='';
  function cancelRefinement(){
    clearTimeout(delay);delay=0;wanted='';
    if(sharp){sharp.bitmap.close();sharp=null}
  }
  function disposeWorker(){
    cancelRefinement();
    if(worker){
      worker.onerror=worker.onmessageerror=null;
      worker.onmessage=e=>e.data.bitmap?.close();
      worker.terminate();worker=null;
    }
    pending='';
  }
  function failWorker(event){
    event?.preventDefault?.();
    disposeWorker();workerFailed=true;invalidate();
  }
  function requestDetail(key,region,limit){
    // Never queue a second high resolution frame behind an obsolete one.
    if(eco()||workerFailed||pending||delay||dead||suspended||document.hidden)return;
    delay=setTimeout(()=>{
      delay=0;
      if(dead||suspended||document.hidden||wanted!==key||pending)return;
      try{
        if(!worker){
          if(!window.Worker||!window.OffscreenCanvas){failWorker();return}
          worker=ObservatoryEarth.detailWorker();
          worker.onerror=worker.onmessageerror=failWorker;
          worker.onmessage=({data})=>{
            pending='';
            if(!dead&&!suspended&&!document.hidden&&wanted===data.key){
              sharp?.bitmap.close();sharp=data;
            }else data.bitmap.close();
            if(wanted)invalidate();
          };
          worker.postMessage({map:atlas,density:devicePixelRatio||1});
        }
        pending=key;
        worker.postMessage({key,cam,w,h,region,limit});
      }catch{failWorker()}
    },110);
  }
  function relief(fast,region,cap){
    const key=[w,h,q,cam.zoom,cam.lat,cam.lon,region,quality].join('/');
    if(fast||wanted!==key)cancelRefinement();
    if(sharp&&key===sharp.key){
      ctx.drawImage(sharp.bitmap,0,0,w,h);
      canvas.dataset.render='refined';
      return;
    }
    const budget=eco()?340:quality==='detail'?560:detail;
    const max=eco()?520:workerFailed?680:quality==='detail'?1440:limited?832:1152;
    const target=Math.min(max,cap);
    const limit=Math.min(target,fast?budget:workerFailed||eco()?target:Math.max(440,budget));
    // Reuse the last projected frame if only the controls or labels changed.
    const signature=key+'/'+limit;
    if(refined!==signature){
      paint(atlas,cam,w,h,region,-1,fast,limit);
      refined=signature;
    }
    ctx.drawImage(planet,0,0,w,h);
    canvas.dataset.render=fast?'moving':eco()?'economy':workerFailed?'fallback':'preview';
    if(!fast&&limit<target){
      wanted=key;
      requestDetail(key,region,target);
    }
  }
  function setQuality(value){
    if(quality===value)return;
    quality=value;disposeWorker();detail=420;avgCost=16;
    size();
  }
  function suspend(value){
    if(suspended===value)return;
    suspended=value;
    canvas.dataset.paused=String(value);
    if(value){
      pausedAt=performance.now();
      cancelAnimationFrame(frame);frame=0;cancelRefinement();
      pointers.clear();drag=false;
    }else{
      if(flight)flight.start+=performance.now()-Math.max(flight.start,pausedAt);
      last=0;invalidate();
    }
  }
  const sky=document.createElement('canvas');
  function paintSky(){
    // Seeded stars stay put while the planet rotates.
    sky.width=canvas.width;sky.height=canvas.height;
    const g=sky.getContext('2d');
    g.scale(q,q);
    let seed=1009;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<w*h/820;i++){
      const x=rand()*w,y=rand()*h,size=.23+rand()**5*.96;
      g.globalAlpha=.18+.68*rand();
      g.fillStyle=i%8?'#bfeeff':'#ffe0b5';
      g.beginPath();g.arc(x,y,size,0,2*Math.PI);g.fill();
      if(size>1){
        g.globalAlpha=.18;g.fillRect(x-3,y-.35,6,.7);g.fillRect(x-.35,y-3,.7,6);
      }
    }
  }
  function schedule(){
    if(!frame&&!dead&&!suspended&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  function invalidate(){needsDraw=true;schedule()}
  function size(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    q=Math.min(eco()?1.25:2,devicePixelRatio||1,(eco()?1350:2200)/Math.max(1,w,h));
    if(canvas.width===Math.round(w*q)&&canvas.height===Math.round(h*q)&&base===.412*Math.min(w,h)){
      invalidate();return;
    }
    canvas.width=Math.round(w*q);canvas.height=Math.round(h*q);
    base=.412*Math.min(w,h);
    if(w&&h)paintSky();
    invalidate();
  }
  function imageFor(p){
    if(p?.tile==null)return null;
    if(!images.has(p.tile)){
      const im=new Image();
      im.onload=im.onerror=invalidate;
      im.src=asset(p.tile+'.webp');
      images.set(p.tile,im);
    }
    return images.get(p.tile);
  }
  function update(){
    onUpdate({spin,range,zoom:cam.zoom,maxZoom:ceiling(),pin:activePin,
      moving:animating,base,lon:cam.lon,lat:cam.lat,failed,ready:!!atlas,
      terrain:range&&range<110&&!!imageFor(anchor||selected)?.naturalWidth});
  }
  function line(x,y,a,b,stroke,width=1){
    ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
  }
  function circle(x,y,r,stroke,fill,width=1){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
  }
  function label(text,x,y,color,bold=false){
    ctx.font=(bold?'600 ':'500 ')+(w<480?11:12)+'px system-ui';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
    ctx.lineWidth=4;ctx.strokeStyle='#03151be6';ctx.strokeText(text,x,y);
    ctx.fillStyle=color;ctx.fillText(text,x,y);
  }
  const clip=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
  let boxes=[],labels=[],markers=[];
  function pin(p,x,y,primary,allowLabel,scale=1,interactive=true){
    const c=primary?tint:'#b1ffea',r=p.count?scale*3.2:primary?5.4:scale*3.2;
    if(primary){
      activePin={x,y};
      const halo=ctx.createRadialGradient(x,y,0,x,y,30);
      halo.addColorStop(0,tint+'72');halo.addColorStop(1,tint+'00');
      circle(x,y,30,null,halo);
      circle(x,y,15,tint+'90');circle(x,y,10,tint+'b3');
    }
    if(layer==='cases'&&interactive){
      ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);ctx.fillStyle=primary?c:'#ffce85';ctx.strokeStyle='#322715';ctx.lineWidth=1.4;
      ctx.fillRect(-r,-r,2*r,2*r);ctx.strokeRect(-r,-r,2*r,2*r);ctx.restore();
    }else circle(x,y,r,'#092632',interactive?c:'#89c4be',1.2);
    if(interactive)hits.push({p,x,y});
    markers.push([x,y,r]);
    if(allowLabel||primary)labels.push({p,x,y,primary,interactive});
  }
  function pinLabel({p,x,y,primary,interactive}){
    const limit=(w<500?6:12)+(cam.zoom>2?5:0)+(cam.zoom>5?4:0);
    if(!primary&&!range&&boxes.length>=limit)return;
    const str=clip(p.name,Math.floor(Math.min(w/9,32)));
    ctx.font='600 12px system-ui';
    const width=ctx.measureText(str).width+14;
    const a=clamp(x,width/2+2,w-width/2-2);
    for(const dy of primary?[-30,30]:[-19,19]){
      const b=y+dy;
      if(b<14||b>h-14)continue;
      if(!primary&&a+width/2>w-(w<500?48:64)&&Math.abs(b-h/2)<105)continue;
      if(!primary&&a-width/2<55&&b<68)continue;
      if(!primary&&markers.some(([xx,yy,r])=>Math.abs(xx-a)<width/2+r&&Math.abs(yy-b)<10+r))continue;
      if(!primary&&boxes.some(v=>Math.abs(v[0]-a)<(v[2]+width)/2&&Math.abs(v[1]-b)<23))continue;
      boxes.push([a,b,width]);
      if(primary){
        ctx.fillStyle='#081f28ee';ctx.strokeStyle=tint+'91';ctx.lineWidth=1;
        ctx.beginPath();ctx.roundRect(a-width/2,b-11,width,22,7);ctx.fill();ctx.stroke();
      }
      label(str,a,b,primary?'#ffdfad':'#d2eee6',primary);
      if(interactive)hits.push({p,x:a,y:b,half:width/2});
      break;
    }
  }
  function globe(fast){
    const x=w/2,y=h/2,R=base*cam.zoom;
    cam.radius=R;
    if(R<Math.hypot(w,h)/2)ctx.drawImage(sky,0,0,w,h);
    if(cam.zoom<1.23){
      ctx.save();
      ctx.globalAlpha=1-ramp(1.05,1.23,cam.zoom);
      const haze=ctx.createRadialGradient(x-R*.57,y-R*.76,0,x-R*.57,y-R*.76,R*.89);
      haze.addColorStop(0,'#47c6ff49');haze.addColorStop(1,'#368feb00');
      ctx.fillStyle=haze;ctx.fillRect(0,0,w,h);
      // Fade the halo into space at the stage boundary.
      const edge=ctx.createLinearGradient(0,0,0,h*.18);
      edge.addColorStop(0,'#04161f');edge.addColorStop(1,'#04161f00');
      ctx.fillStyle=edge;ctx.fillRect(0,0,w,h*.18);
      circle(x,y,R*1.14,'#81d5c423');
      circle(x,y,R*1.047,'#8bdace4c');
      for(let i=0;i<120;i++){
        const a=i*Math.PI/60,c=Math.cos(a),s=Math.sin(a);
        const d=R*1.048,end=d+(i%10?3:9);
        line(x+d*c,y+d*s,x+end*c,y+end*s,i%10?'#98e2d439':'#b6edd082');
      }
      ctx.restore();
    }
    if(atlas){
      const region=layer==='reports'&&selected?ObservatoryEarth.names.indexOf(selected.name)+2:-1;
      // Lower resolution during flight. Avoid magnifying individual
      // texels when the global relief approaches its native resolution.
      const cap=Math.max(340,3600/cam.zoom);
      relief(fast,region,cap);
    }else circle(x,y,R,'#91e4ca85','#0b344180');
    ctx.save();
    ctx.beginPath();ctx.arc(x,y,R,0,Math.PI*2);ctx.clip();
    if(cam.zoom<2.4){
      const rim=ctx.createLinearGradient(x-R*.68,y-R*.8,x+R*.6,y+R*.84);
      rim.addColorStop(0,'#ffffff');rim.addColorStop(.24,'#74edffbb');
      rim.addColorStop(.68,'#53bde94d');rim.addColorStop(1,'#1b617c4d');
      circle(x,y,R-1,rim,null,2.1);
    }
    const projection=d3.geoOrthographic().translate([x,y]).scale(R).rotate([-cam.lon,-cam.lat]).precision(1);
    ctx.lineWidth=.7;ctx.strokeStyle=atlas?'#b6eff626':'#91e4ca60';
    const grid=cam.zoom<3?coarse:medium;
    ctx.beginPath();d3.geoPath(projection,ctx)(grid);ctx.stroke();
    ctx.restore();
    circle(x,y,R,'#8bf4e699',null,1.1);
    if(range)return;
    const maxCount=points[0]?.count?d3.max(points,p=>p.count):1;
    // Prioritise the selected place and larger settlements. Thin dots in
    // screen space as well as text, never change list counts.
    const cells=new Set(),spacing=layer==='cases'?8:layer==='reports'?4:cam.zoom<2?19:cam.zoom<5?15:11;
    const drawPoint=(p,main)=>{
      if(!main&&cam.zoom>2&&Math.abs(p.lat-cam.lat)>Math.asin(Math.min(1,h/(2*R)))/rad+1)return;
      const m=ObservatoryEarth.project(cam,p.lon,p.lat,w,h);
      if(m.depth<0||m.x<3||m.x>w-3||m.y<3||m.y>h-3)return;
      const cell=Math.floor(m.x/spacing)*5000+Math.floor(m.y/spacing);
      if(!main&&(cells.has(cell)||hits.length>750))return;
      cells.add(cell);
      const scale=p.count?1+1.8*Math.sqrt(p.count/maxCount):layer==='cities'?.8:1.25;
      pin(p,m.x,m.y,main,labels.length<80,scale);
    };
    if(anchor)drawPoint(anchor,true);
    else if(selected)drawPoint(selected,true);
    const limit=cam.zoom<2?1800:cam.zoom<4?6000:points.length;
    for(let i=0;i<Math.min(limit,points.length);i++){
      if(hits.length>750)break;
      if(points[i]!==selected)drawPoint(points[i],false);
    }
    if(cam.zoom>2.2&&(layer==='cases'||(layer==='cities'&&points.length<150))){
      // Neutral context labels never add interactive hits or report totals.
      const span=Math.asin(Math.min(1,h/(2*R)))/rad+1;
      const gap=w<440?74:100;
      const count=w<440?6:15;
      const start=markers.length;
      for(const p of references){
        if(markers.length-start>=count)break;
        if(Math.abs(p.lat-cam.lat)>span||p.name===selected?.name)continue;
        const m=ObservatoryEarth.project(cam,p.lon,p.lat,w,h);
        if(m.depth<=0||m.x<38||m.x>w-48||m.y<33||m.y>h-33)continue;
        if(markers.some(([x,y])=>Math.hypot(x-m.x,y-m.y)<gap))continue;
        pin(p,m.x,m.y,false,true,.87,false);
      }
    }
  }
  const coarse=d3.geoGraticule().step([15,15])();
  const medium=d3.geoGraticule().step([5,5])();
  function plane(){
    const center=anchor||selected;
    const scale=base/range;
    const cx=w/2+offX*scale,cy=h/2+offY*scale;
    const im=imageFor(center);
    const mix=ramp(360,105,range);
    const fade=im?.naturalWidth?ramp(110,50,range):0;
    ctx.save();
    ctx.globalAlpha=mix;
    const bg=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.73);
    bg.addColorStop(0,'#15454b');bg.addColorStop(.62,'#072833');bg.addColorStop(1,'#03131d');
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    if(fade){
      // Each terrain tile spans 180 km. Never stretch it to fill a wider map.
      const r=90*scale;
      ctx.globalAlpha=fade;
      ctx.drawImage(im,cx-r,cy-r,2*r,2*r);
      const shade=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.min(r,Math.max(w,h)*.72));
      shade.addColorStop(0,'#031c2100');shade.addColorStop(.63,'#02131b21');shade.addColorStop(1,'#061f29');
      ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    }
    ctx.globalAlpha=.42+.58*mix;
    ctx.setLineDash([1,5]);
    const grid=base/4;
    for(let i=cx%grid;i<w;i+=grid)line(i,0,i,h,'#9be4e347');
    for(let j=cy%grid;j<h;j+=grid)line(0,j,w,j,'#9be4e347');
    ctx.setLineDash([]);
    line(0,cy,w,cy,'#a0e2dd4d');line(cx,0,cx,h,'#a0e2dd4d');
    for(const part of [.25,.5,.75,1]){
      circle(cx,cy,base*part,part===1?'#a9f1deab':'#b0eee356');
    }
    for(let i=0;i<72;i++){
      const a=i*Math.PI/36,c=Math.cos(a),s=Math.sin(a),r=base-(i%6?3:7);
      line(cx+base*c,cy+base*s,cx+r*c,cy+r*s,i%6?'#93e9e180':'#d2fff0ce');
    }
    line(cx,cy-base-6,cx,cy-base+7,'#ffce8b',2);
    ctx.globalAlpha=1;
    const ry=cy+base+13;
    if(ry<h-6&&cx>50&&cx<w-50){
      label(+range.toFixed(1)+' km',cx,ry,'#c3eee5');
      boxes.push([cx,ry,65]);
    }
    const length=range<=8?1:range<=20?5:range<=60?10:range<=160?25:50;
    const end=22+length*scale;
    boxes.push([30,30,40],[(22+end)/2,h-36,end+16]);
    line(22,h-24,end,h-24,'#cefbe7',2);
    for(const x of [22,end])line(x,h-28,x,h-22,'#cefbe7',1.3);
    label(length+' km',(22+end)/2,h-36,'#cefbe7');
    ctx.restore();
    pin(center,cx,cy,true,true);
    if(anchor)return;
    // Carry wider geographic context across the projection change.
    if(range>115&&(layer==='cases'||layer==='cities')){
      const project=d3.geoAzimuthalEquidistant().rotate([-center.lon,-center.lat]).scale(earth*scale).translate([cx,cy]);
      const span=h/(2*scale*110)+1;
      let count=0;
      for(const p of references){
        if(count>=12)break;
        if(Math.abs(p.lat-center.lat)>span||p.name===center.name)continue;
        const [x,y]=project([p.lon,p.lat]);
        if(x<36||x>w-48||y<28||y>h-32||Math.hypot(x-cx,y-cy)<160*scale)continue;
        if(markers.some(([a,b])=>Math.hypot(a-x,b-y)<90))continue;
        pin(p,x,y,false,true,.8,false);count++;
      }
    }
    if(range>330)return;
    const cells=new Set();
    for(const p of near){
      const x=cx+p.east*scale,y=cy-p.north*scale;
      if(x<3||x>w-3||y<3||y>h-3||Math.hypot(x-cx,y-cy)<19)continue;
      const cell=Math.floor(x/16)+1000*Math.floor(y/16);
      if(cells.has(cell))continue;
      cells.add(cell);
      pin(p,x,y,false,true,.8,false);
    }
  }
  function draw(fast){
    if(!w||!h||dead)return;
    ctx.setTransform(q,0,0,q,0,0);ctx.clearRect(0,0,w,h);
    boxes=[];hits=[];labels=[];markers=[];activePin=null;
    if(!range||range>105)globe(fast);
    else{cancelRefinement();canvas.dataset.render='local'}
    if(range)plane();
    for(const item of labels)pinLabel(item);
    update();
  }
  // A logarithmic scale keeps a fixed gesture proportional at every level.
  function scaleTo(value){
    cam.zoom=clamp(value,minimum,ceiling());
    range=canDive()&&cam.zoom>=earth/360?earth/cam.zoom:0;
    if(canDive()&&cam.zoom>earth/500)imageFor(selected);
    if(!range)offX=offY=0;
    else{
      const bound=range*.78*ramp(360,105,range);
      offX=clamp(offX,-bound,bound);offY=clamp(offY,-bound,bound);
    }
  }
  function advance(now){
    const f=flight;
    const t=clamp((now-f.start)/f.length,0,1),e=smooth(t);
    // A descent aligns the great-circle path first. On departure the
    // camera clears local detail before rotating away from the centre.
    const entering=f.z1>lock,leaving=f.z0>lock;
    const aim=entering&&!leaving?ramp(0,.44,t):leaving&&!entering?ramp(.58,1,t):e;
    [cam.lon,cam.lat]=f.path(aim);
    let z=f.z0*Math.pow(f.z1/f.z0,e);
    if(entering&&!leaving&&f.path.distance>.01){
      const u=ramp(0,.45,t),v=ramp(.35,1,t);
      const pivot=clamp(f.z0,1.1,2.2);
      z=f.z0*(pivot/f.z0)**u*(f.z1/pivot)**v;
    }
    offX=f.x*(1-e);offY=f.y*(1-e);
    scaleTo(t===1?f.z1:z);
    if(t===1){
      cam.lon=f.lon;cam.lat=f.lat;flight=null;
      if(f.next)f.next();
    }
  }
  function tick(now){
    frame=0;if(document.hidden||dead)return;
    if(suspended)return;
    if(!needsDraw&&last&&now-last<(eco()?45:30)){schedule();return}
    const dt=last?Math.min(100,now-last):0;last=now;
    if(flight)advance(now);
    else if(spin)cam.lon=wrap(cam.lon+dt*.004);
    const start=performance.now();
    animating=!!flight||spin||drag||!!settle;
    needsDraw=false;draw(animating);
    if(animating&&quality==='auto'&&!eco()&&!range){
      avgCost=.78*avgCost+.22*(performance.now()-start);
      if(avgCost>21&&detail>300)detail-=40;
      else if(avgCost<9&&detail<(limited?420:540))detail+=20;
    }
    if(flight||spin)schedule();
  }
  function stop(){
    spin=false;flight=null;
    if(anchor){anchor=null;scaleTo(Math.min(lock,cam.zoom))}
  }
  function fly(lon,lat,z1,next=null){
    spin=false;
    const path=d3.geoInterpolate([cam.lon,cam.lat],[lon,lat]);
    const delta=Math.abs(Math.log(z1/cam.zoom));
    flight={path,z0:cam.zoom,z1,lon,lat,x:offX,y:offY,next,start:performance.now(),
      length:Math.min(2100,400+path.distance*190+delta*218)};
    if(!motion)advance(Infinity);
    invalidate();
  }
  function choose(p,list,type,neighbors,home=false){
    const prev=selected,same=type===layer;
    const target=flight?.next?flight.destination:cam.zoom;
    const close=same&&prev&&target>lock&&p&&p!==prev&&type!=='reports';
    stop();
    selected=p;points=list;layer=type;near=neighbors;
    tint=type==='cases'?'#ffd08b':'#9bf5d4';
    if(!p||home||!same){
      offX=offY=0;
      Object.assign(cam,{lon:19,lat:22});scaleTo(1);
      if(!p||home){invalidate();return}
    }
    if(close){
      // Keep the previous terrain tied to its own coordinates on ascent.
      if(motion&&cam.zoom>lock){
        anchor=prev;
        fly(cam.lon,cam.lat,1.5,()=>{
          anchor=null;fly(p.lon,p.lat,target);
        });
        flight.destination=target;
      }else fly(p.lon,p.lat,target);
    }else if(p===prev&&cam.zoom>lock)fly(p.lon,p.lat,cam.zoom);
    else fly(p.lon,p.lat,1.05);
  }
  function setRange(km){
    if(!canDive())return;
    stop();
    imageFor(selected);
    fly(selected.lon,selected.lat,earth/km);
  }
  function pan(dx,dy){
    if(!base)size();
    if(!base)return;
    stop();
    if(range){
      offX+=dx*range/base;offY+=dy*range/base;
      scaleTo(cam.zoom);
    }else{
      const radius=base*cam.zoom;
      cam.lon=wrap(cam.lon-dx*75/radius);
      cam.lat=clamp(cam.lat+dy*75/radius,-89.99,89.99);
    }
    invalidate();
  }
  function scrub(z){
    stop();
    // Acquire the current selection progressively and lock it before
    // blending to north-up coordinates. Do not infer a city from a country.
    if(canDive()&&z>cam.zoom&&z>1.5){
      const t=clamp((z-Math.max(cam.zoom,1.5))/Math.max(.001,lock-Math.max(cam.zoom,1.5)),0,1);
      const path=d3.geoInterpolate([cam.lon,cam.lat],[selected.lon,selected.lat]);
      [cam.lon,cam.lat]=t>=1?[selected.lon,selected.lat]:path(t);
    }
    scaleTo(z);
    clearTimeout(settle);
    settle=setTimeout(()=>{settle=0;invalidate()},120);
    invalidate();
  }
  function zoom(f){scrub(cam.zoom*f)}
  function reset(){
    stop();
    fly(selected?.lon??19,selected?.lat??22,1);
  }
  function toggle(){
    if(range)return;
    const active=spin;stop();spin=!active;invalidate();
  }
  function setMotion(value){
    motion=value;
    if(!motion){
      spin=false;
      while(flight)advance(Infinity);
    }
    invalidate();
  }
  function point(e){
    const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];
  }
  function pick(e){
    const [x,y]=point(e);
    // Prefer the nearest pin when touch targets in Europe overlap.
    let best=null,distance=e.pointerType==='touch'?23:12;
    for(const v of hits){
      const d=v.half?Math.hypot(Math.max(0,Math.abs(v.x-x)-v.half),v.y-y):Math.hypot(v.x-x,v.y-y);
      if(d<distance){distance=d;best=v.p}
    }
    return best;
  }
  function pinch(){
    const [a,b]=pointers.values();
    return Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]));
  }
  let origin;
  canvas.onpointerdown=e=>{
    if(e.button!==0||pointers.size>=2)return;
    stop();origin=point(e);canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,origin);if(pointers.size>1)drag=true;invalidate();
  };
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);
    if(!prev){
      canvas.style.cursor=pick(e)?'pointer':'grab';return;
    }
    const next=point(e);
    if(!drag&&Math.hypot(next[0]-origin[0],next[1]-origin[1])<(e.pointerType==='touch'?8:4))return;
    drag=true;
    const distance=pointers.size===2?pinch():0;
    pointers.set(e.pointerId,next);
    if(distance)zoom(clamp(pinch()/distance,.5,2));
    else pan(next[0]-prev[0],next[1]-prev[1]);
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.delete(e.pointerId);
    if(!drag&&e.type==='pointerup'){
      const p=pick(e);
      if(p)onSelect(p);
    }
    if(!pointers.size){drag=false;invalidate()}
  };
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    const factor=e.deltaMode===1?16:e.deltaMode===2?h:1;
    zoom(Math.exp(clamp(-e.deltaY*factor*.002,-.5,.5)));
  },{passive:false});
  canvas.onkeydown=e=>{
    const keys={ArrowLeft:()=>pan(30,0),ArrowRight:()=>pan(-30,0),ArrowDown:()=>pan(0,-30),ArrowUp:()=>pan(0,30),
      '+':()=>zoom(1.35),'=':()=>zoom(1.35),'-':()=>zoom(1/1.35),Home:reset,' ':toggle};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();keys[e.key]()}
  };
  const observer=new ResizeObserver(size);
  observer.observe(canvas);size();
  ObservatoryEarth.maps().then(data=>{atlas=data;invalidate()}).catch(()=>{failed=true;invalidate()});
  let covered=false;
  const visibility=()=>suspend(document.hidden||covered);
  document.addEventListener('visibilitychange',visibility);
  visibility();
  return {choose,setRange,toggle,zoom,reset,scrub,setMotion,ceiling,setQuality,
    cover(value){
      covered=value;visibility();
      // A hidden map has no animation frame to refresh the Streets legend.
      if(covered)update();
    },
    references(rows){references=rows;invalidate()},
    stop(){stop();invalidate()},
    destroy(){
      dead=true;clearTimeout(settle);cancelAnimationFrame(frame);observer.disconnect();
      document.removeEventListener('visibilitychange',visibility);disposeWorker();
      for(const image of images.values())image.onload=image.onerror=null;
      images.clear();pointers.clear();
      planet.width=sky.width=0;
    }
  };
}
