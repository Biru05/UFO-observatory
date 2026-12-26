/* Orthographic orbit and a north-up local plotting surface. Nothing on this
   canvas requests a remote map. The owner supplies all visible points. */
function createAtlasCamera({canvas,motion,onSelect,onUpdate,asset}){
  const ctx=canvas.getContext('2d'),planet=document.createElement('canvas');
  const paint=ObservatoryEarth.surface(planet);
  const cam={lon:19,lat:22,radius:0,zoom:1};
  const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),wrap=x=>((x+540)%360+360)%360-180;
  const images=new Map(),pointers=new Map();
  let w=0,h=0,q=1,atlas=null,failed=false,dead=false,spin=false,frame=0,last=0;
  let points=[],selected=null,layer='cases',near=[],hits=[],flight=null;
  let range=0,offX=0,offY=0,base=0,needsDraw=true,drag=false;
  let tint='#ffcb83';
  function schedule(){
    if(!frame&&!dead&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  function invalidate(){needsDraw=true;schedule()}
  function size(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    q=Math.min(2,devicePixelRatio||1,2200/Math.max(1,w,h));
    canvas.width=Math.round(w*q);canvas.height=Math.round(h*q);
    base=.404*Math.min(w,h);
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
    onUpdate({spin,range,zoom:cam.zoom,lon:cam.lon,lat:cam.lat,failed,ready:!!atlas,
      terrain:range&&!!imageFor(selected)?.naturalWidth});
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
    const limit=w<500?8:17;
    if(!primary&&!range&&boxes.length>=limit)return;
    const str=clip(p.name,Math.floor(Math.min(w/9,32)));
    ctx.font='600 12px system-ui';
    const width=ctx.measureText(str).width+14;
    const a=clamp(x,width/2+2,w-width/2-2);
    for(const dy of primary?[-30,30]:[-19,19]){
      const b=y+dy;
      if(b<14||b>h-14)continue;
      if(!primary&&a+width/2>w-(w<500?48:64)&&Math.abs(b-h/2)<105)continue;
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
    if(cam.zoom<1.23){
      circle(x,y,R*1.14,'#81d5c422');
      circle(x,y,R*1.047,'#8bdace4c');
      for(let i=0;i<120;i++){
        const a=i*Math.PI/60,c=Math.cos(a),s=Math.sin(a);
        const d=R*1.048,end=d+(i%10?3:9);
        line(x+d*c,y+d*s,x+end*c,y+end*s,i%10?'#98e2d439':'#b6edd082');
      }
    }
    if(atlas){
      const region=layer==='reports'&&selected?ObservatoryEarth.names.indexOf(selected.name)+2:-1;
      paint(atlas,cam,w,h,region,-1,fast);
      ctx.drawImage(planet,0,0,w,h);
    }else circle(x,y,R,'#91e4ca85','#0b344180');
    ctx.save();
    ctx.beginPath();ctx.arc(x,y,R,0,Math.PI*2);ctx.clip();
    const projection=d3.geoOrthographic().translate([x,y]).scale(R).rotate([-cam.lon,-cam.lat]).precision(1);
    ctx.lineWidth=.7;ctx.strokeStyle=atlas?'#b6eff626':'#91e4ca60';
    ctx.beginPath();d3.geoPath(projection,ctx)(graticule);ctx.stroke();
    ctx.restore();
    circle(x,y,R,'#8bf4e699',null,1.1);
    const maxCount=points[0]?.count?d3.max(points,p=>p.count):1;
    // Prioritise the selected place and larger settlements. Thin dots in
    // screen space as well as text, never change list counts.
    const cells=new Set(),spacing=layer==='cases'?8:layer==='reports'?4:14;
    const drawPoint=(p,main)=>{
      const m=ObservatoryEarth.project(cam,p.lon,p.lat,w,h);
      if(m.depth<0||m.x<3||m.x>w-3||m.y<3||m.y>h-3)return;
      const cell=Math.floor(m.x/spacing)*5000+Math.floor(m.y/spacing);
      if(!main&&(cells.has(cell)||hits.length>750))return;
      cells.add(cell);
      const scale=p.count?1+1.8*Math.sqrt(p.count/maxCount):layer==='cities'?.8:1.25;
      pin(p,m.x,m.y,main,labels.length<80,scale);
    };
    if(selected)drawPoint(selected,true);
    const limit=cam.zoom<2?1800:cam.zoom<4?6000:points.length;
    for(let i=0;i<Math.min(limit,points.length);i++)if(points[i]!==selected)drawPoint(points[i],false);
  }
  const graticule=d3.geoGraticule().step([15,15])();
  function plane(){
    const scale=base/range;
    const cx=w/2+offX*scale,cy=h/2+offY*scale;
    const im=imageFor(selected);
    if(im?.naturalWidth){
      const r=90*scale;
      ctx.drawImage(im,cx-r,cy-r,2*r,2*r);
      const shade=ctx.createRadialGradient(w/2,h/2,base*.55,w/2,h/2,Math.max(w,h)*.57);
      shade.addColorStop(0,'#031c2100');shade.addColorStop(1,'#02131bdf');
      ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    }
    ctx.setLineDash([2,5]);
    const grid=range/4*scale;
    for(let i=cx%grid;i<w;i+=grid)line(i,0,i,h,'#9be4e32b');
    for(let j=cy%grid;j<h;j+=grid)line(0,j,w,j,'#9be4e32b');
    ctx.setLineDash([]);
    line(0,cy,w,cy,'#a0e2dd55');line(cx,0,cx,h,'#a0e2dd55');
    for(const part of [.25,.5,.75,1])circle(cx,cy,base*part,'#b0eee377');
    line(cx,cy-base-6,cx,cy-base+7,'#ffce8b',2);
    label(+range.toFixed(1)+' km',cx,cy+base+13,'#c3eee5');
    boxes.push([cx,cy+base+13,65],[30,30,40],[22+5*scale,h-36,40+10*scale]);
    pin(selected,cx,cy,true,true);
    for(const p of near){
      const x=cx+p.east*scale,y=cy-p.north*scale;
      if(x<3||x>w-3||y<3||y>h-3||Math.hypot(x-cx,y-cy)<19)continue;
      pin(p,x,y,false,true,1,false);
    }
    const length=range<=8?1:range<=20?5:10;
    line(22,h-24,22+length*scale,h-24,'#cefbe7',2);
    label(length+' km',22+length*scale/2,h-36,'#cefbe7');
  }
  function draw(fast){
    if(!w||!h||dead)return;
    ctx.setTransform(q,0,0,q,0,0);ctx.clearRect(0,0,w,h);
    boxes=[];hits=[];labels=[];markers=[];
    if(range&&selected)plane();else globe(fast);
    // Draw text last, reserving space for pins and the right-hand controls.
    for(const item of labels)pinLabel(item);
    update();
  }
  function tick(now){
    frame=0;if(document.hidden||dead)return;
    if(!needsDraw&&last&&now-last<32){schedule();return}
    const dt=last?Math.min(100,now-last):0;last=now;
    if(flight){
      const t=clamp((now-flight.start)/flight.length,0,1);
      const e=t*t*(3-2*t);
      [cam.lon,cam.lat]=flight.path(e);
      cam.zoom=flight.z0+(flight.z1-flight.z0)*e;
      if(t===1){
        range=flight.end;
        flight=null;
      }
    }else if(spin)cam.lon=wrap(cam.lon+dt*.004);
    needsDraw=false;draw(!!flight||spin||drag);
    if(flight||spin)schedule();
  }
  function stop(){spin=false;flight=null}
  function fly(lon,lat,zoom,end=0){
    stop();range=0;offX=offY=0;
    if(end)imageFor(selected);
    const path=d3.geoInterpolate([cam.lon,cam.lat],[lon,lat]);
    if(!motion){Object.assign(cam,{lon,lat,zoom});range=end}
    else flight={path,z0:cam.zoom,z1:zoom,end,start:performance.now(),length:550+path.distance*190};
    invalidate();
  }
  function choose(p,list,type,neighbors,home=false){
    selected=p;points=list;layer=type;near=neighbors;
    tint=type==='cases'?'#ffd08b':'#9bf5d4';
    if(!p||home){stop();range=0;Object.assign(cam,{lon:19,lat:22,zoom:1});invalidate();return}
    if(range&&type!=='reports'){
      offX=offY=0;imageFor(p);invalidate();
    }else fly(p.lon,p.lat,1.05);
  }
  function setRange(km){
    if(!selected||layer==='reports')return;
    if(km===0){fly(selected.lon,selected.lat,1);return}
    if(range){
      stop();range=km;offX=offY=0;invalidate();
    }else fly(selected.lon,selected.lat,2.65,km);
  }
  function pan(dx,dy){
    // Keyboard and drag input can arrive before the first animation frame.
    // Measure the newly opened dialog before applying screen-space deltas.
    if(!base)size();
    if(!base)return;
    const radius=base*cam.zoom;
    stop();
    if(range){
      offX=clamp(offX+dx*range/base,-range*.78,range*.78);
      offY=clamp(offY+dy*range/base,-range*.78,range*.78);
    }else{
      cam.lon=wrap(cam.lon-dx*75/radius);
      cam.lat=clamp(cam.lat+dy*75/radius,-89.99,89.99);
    }
    invalidate();
  }
  function zoom(f){
    stop();
    if(range){
      range=clamp(range/f,5,50);
      offX=clamp(offX,-range*.78,range*.78);offY=clamp(offY,-range*.78,range*.78);
    }else cam.zoom=clamp(cam.zoom*f,.84,6);
    invalidate();
  }
  function reset(){
    if(selected)fly(selected.lon,selected.lat,1);
    else fly(19,22,1);
  }
  function toggle(){if(range)return;flight=null;spin=!spin;invalidate()}
  function point(e){
    const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];
  }
  function pick(e){
    const [x,y]=point(e);
    return hits.find(v=>v.half?Math.abs(v.x-x)<v.half&&Math.abs(v.y-y)<12:Math.hypot(v.x-x,v.y-y)<12)?.p;
  }
  function pinch(){
    const [a,b]=pointers.values();
    return Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]));
  }
  let origin;
  canvas.onpointerdown=e=>{
    if(e.button!==0)return;
    stop();origin=point(e);canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,origin);if(pointers.size>1)drag=true;invalidate();
  };
  canvas.onpointermove=e=>{
    const prev=pointers.get(e.pointerId);
    if(!prev){
      canvas.style.cursor=pick(e)?'pointer':'grab';return;
    }
    const next=point(e);
    if(!drag&&Math.hypot(next[0]-origin[0],next[1]-origin[1])<4)return;
    drag=true;
    const distance=pointers.size===2?pinch():0;
    pointers.set(e.pointerId,next);
    if(distance)zoom(pinch()/distance);
    else pan(next[0]-prev[0],next[1]-prev[1]);
  };
  canvas.onpointerup=canvas.onpointercancel=e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.delete(e.pointerId);
    if(!drag&&e.type==='pointerup'){const p=pick(e);if(p)onSelect(p)}
    if(!pointers.size){drag=false;invalidate()}
  };
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(clamp(-e.deltaY*.002,-.5,.5)))},{passive:false});
  canvas.onkeydown=e=>{
    const keys={ArrowLeft:()=>pan(30,0),ArrowRight:()=>pan(-30,0),ArrowDown:()=>pan(0,-30),ArrowUp:()=>pan(0,30),
      '+':()=>zoom(1.35),'=':()=>zoom(1.35),'-':()=>zoom(1/1.35),Home:reset,' ':toggle};
    if(Object.hasOwn(keys,e.key)){e.preventDefault();keys[e.key]()}
  };
  const observer=new ResizeObserver(size);
  observer.observe(canvas);size();
  ObservatoryEarth.maps().then(data=>{atlas=data;invalidate()}).catch(()=>{failed=true;invalidate()});
  document.addEventListener('visibilitychange',invalidate);
  return {choose,setRange,toggle,zoom,reset,stop(){
    stop();invalidate();
  },destroy(){
    dead=true;cancelAnimationFrame(frame);observer.disconnect();
    document.removeEventListener('visibilitychange',invalidate);images.clear();
  }};
}
