/* Orthographic Earth. The basemap and the data points share one camera.
   The map encodes water, other land, then the eight named regions below. */
const ObservatoryEarth = (() => {
  const names = ['Australia','Brazil','Canada','China','Germany','India','UK','USA'];
  const anchors = {
    Australia:[134,-25], Brazil:[-52,-14], Canada:[-106,57], China:[104,35],
    Germany:[10,51], India:[79,21], UK:[-2,54], USA:[-99,39]
  };
  const W=2560, H=1280, rad=Math.PI/180;
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const wrap=n=>((n+180)%360+360)%360-180;
  const fmt=n=>n.toLocaleString('en-US');
  const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  let mapPromise;

  async function channel(url) {
    const image=new Image();
    image.src=url;
    await image.decode();
    if(image.width!==W || image.height!==H)throw Error('Invalid Earth map dimensions');
    const plate=document.createElement('canvas');
    plate.width=W;
    plate.height=H;
    const ctx=plate.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0);
    const data=ctx.getImageData(0,0,W,H).data, result=new Uint8Array(W*H);
    for(let i=0;i<result.length;i++)result[i]=data[i*4];
    return result;
  }

  function maps() {
    if(!mapPromise)mapPromise=Promise.all([
      channel('assets/regions.png'),channel('assets/relief.webp')
    ]).then(([id,light])=>{
      // A narrow coastal shelf, inland borders and enhanced terrain contrast.
      const texture=new Uint8Array(W*H);
      for(let i=W+1;i<id.length-W-1;i++){
        const z=id[i], east=id[i+1], south=id[i+W];
        const shore=!z && (east||south||id[i-1]||id[i-W]);
        const edge=z && (!east||!south||!id[i-W]||!id[i-1]);
        const relief=.72*light[i]+.14*(light[i+1]+light[i+W]);
        texture[i]=z ? clamp((relief-104)*.88+68+(edge?78:east!==z||south!==z?36:0),24,235)
          :clamp((relief-55)*1.12+24+(shore?95:0),5,193);
      }
      return {id,texture};
    }).catch(e=>{mapPromise=null;throw e});
    return mapPromise;
  }

  // For each visible pixel, intersect a parallel camera ray with the unit
  // sphere. Cache longitude, latitude and light until pitch or scale changes.
  // Spin only shifts the sampled longitude, without recomputing trigonometry.
  function surface(canvas,cinematic=false,density=globalThis.devicePixelRatio||1) {
    const g=canvas.getContext('2d');
    let buffer,u,v,shade,fog,fracX,fracY,previous='',width,height;
    function prepare(camera,w,h,q) {
      const key=[w,h,q,camera.zoom,camera.lat].join('/');
      if(key===previous)return;
      previous=key;
      width=Math.round(w*q);height=Math.round(h*q);
      if(!buffer||canvas.width!==width||canvas.height!==height) {
        canvas.width=width;canvas.height=height;
        buffer=g.createImageData(width,height);
        const n=width*height;
        u=new Int16Array(n);
        v=new Int32Array(n);
        shade=new Float32Array(n);
        fog=new Float32Array(n);
        if(cinematic){fracX=new Float32Array(n);fracY=new Float32Array(n)}
      }
      const r=camera.radius*q;
      const sin=Math.sin(camera.lat*rad),cos=Math.cos(camera.lat*rad);
      const data=buffer.data;
      for(let py=0,k=0;py<height;py++){
        const y=(height/2-py-.5)/r;
        for(let px=0;px<width;px++,k++){
          const x=(px+.5-width/2)/r, d2=x*x+y*y;
          if(d2>1){
            v[k]=-1;
            const haze=d2>1.65?0:Math.exp((1-d2)*12)*(.48+.29*y-.18*x);
            if(cinematic){
              // Directional, thin limb glow. This is illustration lighting.
              const glow=Math.max(0,.45+.37*y-.26*x);
              data[4*k]=74;data[4*k+1]=213;data[4*k+2]=255;
              data[4*k+3]=255*glow*(.78*Math.exp((1-d2)*38)+.29*Math.exp((1-d2)*7));
              continue;
            }
            data[4*k]=97;data[4*k+1]=226;data[4*k+2]=234;data[4*k+3]=haze*235;
            continue;
          }
          const z=Math.sqrt(1-d2);
          const pxMap=W*(.5+Math.atan2(x,z*cos-y*sin)/(2*Math.PI));
          const pyMap=clamp(H*(.5-Math.asin(clamp(y*cos+z*sin,-1,1))/Math.PI),0,H-1);
          u[k]=Math.floor(pxMap);
          v[k]=W*Math.floor(pyMap);
          if(cinematic){
            fracX[k]=pxMap-u[k];fracY[k]=pyMap-Math.floor(pyMap);
          }
          const sun=clamp(-.52*x+.67*y+.49*z,0,1);
          shade[k]=cinematic ? .16+1.07*sun : .29+.84*sun;
          // Optical depth rises near the limb. Tint the sunlit edge most.
          if(cinematic){
            // Approximate optical depth along the view ray and bias the
            // scattered light toward shorter wavelengths on the bright rim.
            const air=1-Math.exp(-.12*(1/(z+.05)-1/1.05));
            fog[k]=air*(.48+1.55*sun)+.36*Math.exp(-z*18);
          }else fog[k]=Math.pow(1-z,3)*(.34+.78*sun)+Math.exp(-z*15)*.55;
          data[4*k+3]=255;
        }
      }
    }
    function draw(map,cam,w,h,selected,other,fast,limit=fast?490:1100){
      const ratio=Math.min(Math.max(1.35,density),2,limit/Math.max(w,h));
      prepare(cam,w,h,ratio);
      const shift=wrap(cam.lon)*W/360+W;
      const offset=cinematic?Math.floor(shift):Math.round(shift);
      const fraction=shift-offset;
      const {id,texture}=map, pixels=buffer.data;
      for(let i=0;i<u.length;i++){
        if(v[i]<0) continue;
        let tx=(u[i]+offset)%W;
        let intensity,coast=0;
        if(cinematic){
          // Interpolate relief across the date line without interpolating
          // country IDs. Smooth the coast separately from category fills.
          let dx=fracX[i]+fraction;
          if(dx>=1){dx--;tx=(tx+1)%W}
          const dy=fracY[i],top=v[i],down=Math.min(top+W,(H-1)*W);
          const right=(tx+1)%W,a=top+tx,b=top+right,c=down+tx,d=down+right;
          const wa=(1-dx)*(1-dy),wb=dx*(1-dy),wc=(1-dx)*dy,wd=dx*dy;
          intensity=wa*texture[a]+wb*texture[b]+wc*texture[c]+wd*texture[d];
          coast=(id[a]?wa:0)+(id[b]?wb:0)+(id[c]?wc:0)+(id[d]?wd:0);
        }else intensity=texture[v[i]+tx];
        const code=id[v[i]+tx];
        const s=shade[i], a=fog[i], t=intensity*s;
        const idx=i*4;
        if(cinematic&&code!==selected&&code!==other){
          pixels[idx]=3+t*.105+coast*(10+t*.435+11*s)+91*a;
          pixels[idx+1]=19+t*.48+14*s+coast*(21+t*.39+10*s)+192*a;
          pixels[idx+2]=32+t*.58+23*s+coast*(13+t*.24-19*s)+250*a;
          continue;
        }
        let red,green,blue;
        if(!code){
          red=3+t*.105;
          green=19+t*.48+14*s;
          blue=32+t*.58+17*s;
        }else if(code===selected){
          red=145+t*.84;green=83+t*.77;blue=33+t*.51;
        }else if(code===other){
          red=19+t*.43;green=131+t*.88;blue=120+t*.83;
        }else{
          red=13+t*.54;green=40+t*.87+12*s;blue=45+t*.82+10*s;
        }
        pixels[idx]=red+112*a;
        pixels[idx+1]=green+200*a;
        pixels[idx+2]=blue+207*a;
      }
      g.putImageData(buffer,0,0);
    }
    return draw;
  }

  function project(cam,lon,lat,w,h) {
    const lambda=(lon-cam.lon)*rad, phi=lat*rad, tilt=cam.lat*rad;
    const x=Math.cos(phi)*Math.sin(lambda), z=Math.cos(phi)*Math.cos(lambda);
    const y=Math.sin(phi)*Math.cos(tilt)-z*Math.sin(tilt);
    const depth=Math.sin(phi)*Math.sin(tilt)+z*Math.cos(tilt);
    return {x:w/2+cam.radius*x,y:h/2-cam.radius*y,depth};
  }

  // Count each row once per explorer. A single selected year uses months.
  function seriesFor(rows,points,scope) {
    const monthly=scope.from===scope.to;
    const n=monthly?12:scope.to-scope.from+1;
    const ticks=Array.from({length:n},(_,i)=>monthly?months[i]+' '+scope.from:String(scope.from+i));
    const byName=new Map(points.map(p=>[p.name,new Uint32Array(n)]));
    const totals=new Uint32Array(n);
    for(const r of rows){
      const values=byName.get(r.location);
      if(!values || (scope.shape!=='All'&&scope.shape!==r.shape) ||
          (scope.evidence!=='All'&&scope.evidence!==r.evidence))continue;
      const year=Number(r.date.slice(0,4));
      if(year<scope.from||year>scope.to)continue;
      const i=monthly?Number(r.date.slice(5,7))-1:year-scope.from;
      const weight=r.count??1;
      values[i]+=weight;totals[i]+=weight;
    }
    return {ticks,byName,totals,monthly};
  }

  function create({parent,counts,scope,rows,onFilter,onExpand,motion,el,svg,btn,icon}) {
    const host=el('div','globe-world',undefined,parent);
    parent.classList.add('globe-panel');
    const points=counts.filter(p=>anchors[p.name]).sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name));
    if(!points.length) {
      el('p','notice','No countries match these filters.',host);
      return {host,destroy(){},setMotion(){}};
    }
    const total=points.reduce((s,p)=>s+p.count,0);
    const fullRange=scope.from===scope.to?String(scope.from):scope.from+'–'+scope.to;
    const selectedOnly=points.length===1;
    // Start with a nearby partner when possible so the first view shows both.
    const partner=name=>(points.find(p=>p.name!==name &&
      d3.geoDistance(anchors[p.name],anchors[name])<1.08)||
      points.find(p=>p.name!==name))?.name;
    const cam={lon:scope.label?-66:44,lat:scope.label?37:22,zoom:1,radius:1};
    let w=0,h=0,enabled=motion,running=motion,visible=true,dead=false,raf=0,previous=0;
    let selected=selectedOnly?points[0].name:null, other=null, savedView=null;
    let atlas=null,expanded=false,playing=false,series=null,period=-1,periodClock=0;
    let inertia=0,destination=null,dirty=true,highRes=true;
    const touch=new Map();
    const region=name=>name?names.indexOf(name)+2:-1;
    const pointFor=name=>points.find(p=>p.name===name);
    const countFor=p=>period<0?p.count:series.byName.get(p.name)[period];
    const currentTotal=()=>period<0?total:series.totals[period];
    const title=(node,label)=>{
      node.title=label;node.setAttribute('aria-label',label);return node;
    };
    const action=(text,label,fn,container,css='earth-action')=>title(btn(text,fn,container,css),label);
    const top=el('div','earth-heading',undefined,host);
    const heading=el('div','',undefined,top);
    el('div','eyebrow','UFO Observatory  /  Geography',heading);
    const earthTitle=el('h2','','Earth explorer',heading);
    window.FieldGuide?.add(earthTitle,selectedOnly?'country':'pair');
    const status=el('p','earth-scope',undefined,heading);
    status.textContent=[fullRange,scope.country==='All'?'All countries':scope.country,
      scope.shape==='All'?'All shapes':scope.shape,
      scope.label||(scope.evidence==='All'?'All evidence flags':'Evidence marked '+scope.evidence)].join('  ·  ');
    const exit=action('Close ×','Close Earth explorer',()=>dialog.close(),top,'earth-exit');
    const well=el('div','earth-well',undefined,host);
    const scene=el('div','earth-view',undefined,well);
    const stage=el('div','globe-stage',undefined,scene);
    const canvas=el('canvas','earth-raster',undefined,stage);
    canvas.setAttribute('aria-hidden','true');
    const renderTexture=surface(canvas);
    const overlay=svg('svg',{class:'world-sphere',role:'group',tabindex:'0',
      'aria-label':'Interactive Earth. Drag or use arrow keys to turn. Plus and minus zoom. Space toggles rotation. Home resets the view.'},stage);
    const orbit=svg('g',{'aria-hidden':'true',class:'earth-orbit'},overlay);
    const ring=svg('circle',{fill:'none',stroke:'#9be8df54','stroke-width':.8},orbit);
    const ticks=svg('circle',{fill:'none',stroke:'#98dacf7a','stroke-width':3,'stroke-dasharray':'1 7'},orbit);
    const glow=svg('circle',{fill:'none',stroke:'#c5fff4a8','stroke-width':1.15},orbit);
    const targets=svg('g',{},overlay),captions=svg('g',{'aria-hidden':'true'},overlay);
    const loading=el('div','earth-loading','Mapping Earth…',stage);
    const zoomBar=el('div','earth-zoom',undefined,scene);
    const plus=action('+','Zoom in',()=>zoom(cam.zoom*1.32),zoomBar);
    const minus=action('−','Zoom out',()=>zoom(cam.zoom/1.32),zoomBar);
    const toolbar=el('div','earth-toolbar',undefined,scene);
    const spin=btn('',toggleSpin,toolbar,'earth-action earth-spin');
    const reset=action('','Reset globe view',home,toolbar);
    icon(reset,'Reset');
    const launch=btn('Explore Earth',open,toolbar,'earth-launch');
    icon(launch,'Expand');
    launch.setAttribute('aria-haspopup','dialog');
    const sourceButton=btn('Sources',()=>{
      const resume=running;
      stopSpin();
      if(playing){playing=false;updatePlayback()}
      ReleaseAtlas.open(sourceButton,enabled,()=>{running=resume;updateSpin();invalidate()});
    },toolbar,'earth-action pr-earth');
    const coordinates=el('span','earth-coordinates',undefined,toolbar);
    const side=el('div','earth-side',undefined,well);
    const sideTitle=el('div','earth-side-title',undefined,side);
    el('span','','Country',sideTitle);
    el('span','','Reports',sideTitle);
    const list=el('div','globe-countries',undefined,side);
    list.setAttribute('aria-label','Country report counts');
    const selection=el('div','earth-selection',undefined,side);
    const readout=el('span','globe-readout',undefined,selection);
    readout.setAttribute('aria-live','polite');
    const apply=btn('',()=>{if(selected){const name=selected;if(expanded){dialog.close();restore()}onFilter(name)}},selection,'globe-filter');
    el('div','earth-note',scope.note||'Unverified sample · Markers represent countries. Exact sighting locations are unavailable.',host);
    const spacer=document.createElement('div');
    const anchor=document.createComment('Earth explorer');
    parent.insertBefore(anchor,host);
    const dialog=el('dialog','earth-dialog',undefined,document.body);
    dialog.setAttribute('aria-label','Earth explorer');
    const buttons=new Map();

    for(const point of points){
      const name=point.name;
      const button=btn('',()=>choose(name),list,'globe-country');
      el('span','',name,button);
      const count=el('strong','',undefined,button);
      const marker=svg('g',{class:'country-marker',role:'button',tabindex:'-1','aria-label':'Select '+name},targets);
      svg('circle',{class:'marker-halo',fill:'#ffd6931a',stroke:'#ffd691a6','stroke-width':1.1},marker);
      svg('circle',{class:'marker-dot',fill:'#ffd188',stroke:'#fff4d5','stroke-width':1.2},marker);
      svg('circle',{r:12,fill:'transparent','pointer-events':'none'},marker);
      const label=svg('g',{class:'earth-label'},captions);
      const line=svg('path',{stroke:'#cee8dfaa',fill:'none','stroke-width':.8},label);
      const bg=svg('rect',{height:19,rx:5,fill:'#071d23df',stroke:'#bce7dc44'},label);
      const text=svg('text',{'font-size':11,'font-weight':520,fill:'#e9fff7'},label);
      text.textContent=name;
      const width=14+name.length*6.45;
      bg.setAttribute('width',width);
      const entry={name,point,button,count,marker,label,line,bg,text,width};
      buttons.set(name,entry);
      marker.onclick=e=>{e.stopPropagation();if(!moved)choose(name)};
      marker.onpointerenter=()=>{if(!touch.size&&!playing)describe(point)};
      marker.onpointerleave=()=>describe(pointFor(selected));
      marker.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();choose(name)}
      };
    }

    function placeMarkers(){
      const occupied=[];
      const visibleMarkers=[];
      for(const item of buttons.values()){
        const {marker,label,name}=item;
        const p=project(cam,...anchors[name],w,h);
        item.p=p;
        const show=p.depth>.045&&p.x>6&&p.x<w-6&&p.y>6&&p.y<h-6;
        marker.style.display=show?'':'none';
        label.style.display='none';
        if(!show)continue;
        marker.setAttribute('transform','translate('+p.x.toFixed(2)+','+p.y.toFixed(2)+')');
        visibleMarkers.push(item);
        occupied.push([p.x-9,p.y-9,p.x+9,p.y+9]);
      }
      const priority=i=>i.name===selected?4:i.name===other?3:i.p.depth;
      visibleMarkers.sort((a,b)=>priority(b)-priority(a));
      for(const item of visibleMarkers){
        const {p,width,label,text,bg,line}=item;
        if(p.depth<.18&&item.name!==selected)continue;
        const right=p.x>w/2?1:-1;
        for(const [dx,dy] of [[right,-1],[-right,-1],[right,1],[-right,1]]){
          const x=p.x+dx*19-(dx<0?width:0), y=p.y+dy*21-9.5;
          if(x<3||y<5||x+width>w-3||y+19>h-4)continue;
          if(x+width>w-46&&y<95)continue;
          if(occupied.some(([l,t,r,b])=>x<r+2&&x+width>l-2&&y<b+2&&y+19>t-2))continue;
          occupied.push([x,y,x+width,y+19]);
          label.style.display='';
          line.setAttribute('d','M'+(p.x+dx*5)+','+(p.y+dy*5)+'L'+(x+(dx<0?width:0))+','+(y+9.5));
          bg.setAttribute('x',x);bg.setAttribute('y',y);
          text.setAttribute('x',x+7);text.setAttribute('y',y+13.5);
          break;
        }
      }
    }

    function describe(p){
      if(!p){readout.textContent='Choose a country to filter the dashboard.';return}
      const n=countFor(p),d=currentTotal();
      readout.textContent=p.name+' · '+fmt(n)+' reports'+(d?' · '+(100*n/d).toFixed(1)+'%'+(scope.label?' of mapped':''):'');
    }
    function updateCounts(){
      const max=Math.max(1,...points.map(countFor));
      for(const item of buttons.values()){
        const {marker,point,button,name,count}=item;
        const value=countFor(point);
        count.textContent=fmt(value);
        const isA=name===selected, isB=expanded&&name===other;
        button.classList.toggle('selected',isA);
        button.classList.toggle('is-other',isB);
        button.setAttribute('aria-pressed',String(isA));
        button.setAttribute('aria-label',name+', '+fmt(value)+' reports. Centre globe on country.');
        button.style.setProperty('--share',(value/max*100).toFixed(2)+'%');
        item.bg.setAttribute('stroke',isA?'#ffd397':isB?'#73ecda':'#bce7dc44');
        item.text.setAttribute('fill',isA?'#ffd397':isB?'#85f6d9':'#e9fff7');
        marker.classList.toggle('is-selected',isA);
        marker.classList.toggle('is-other',isB);
        marker.classList.toggle('is-empty',!value);
        const radius=value?2.7+Math.sqrt(value/max)*(expanded?4.2:2.25):2.5;
        marker.children[0].setAttribute('r',radius+4);
        marker.children[1].setAttribute('r',radius);
      }
      describe(pointFor(selected));
      apply.hidden=!selected || selected===scope.country;
      apply.textContent=selected?'Filter to '+selected:'Select country';
      if(expanded)updateComparison();
    }

    function home(){
      running=enabled;selected=selectedOnly?points[0].name:expanded?points[0].name:null;
      other=expanded?partner(selected):null;
      cam.zoom=1;cam.lon=44;cam.lat=22;destination=null;inertia=0;
      if(selectedOnly){[cam.lon,cam.lat]=anchors[selected];running=false}
      if(expanded){playing=false;period=-1;updatePlayback();drawComparison();framePair()}
      updateCounts();updateSpin();invalidate();
    }
    function choose(name) {
      if(!buttons.has(name))return;
      if(name===other)other=selected;
      selected=name;
      if(expanded&&!other)other=partner(selected);
      stopSpin();
      const [lon,lat]=anchors[name];
      if(enabled)destination={lon,lat};
      else {cam.lon=lon;cam.lat=lat}
      if(expanded)drawComparison();
      updateCounts();invalidate();
    }
    function updateSpin(){
      spin.textContent=running?'Pause rotation':'Auto-rotate';
      spin.setAttribute('aria-pressed',String(running));
      host.classList.toggle('earth-still',!enabled);
    }
    function stopSpin(){running=false;inertia=0;destination=null;updateSpin()}
    function toggleSpin(){
      running=!running;destination=null;inertia=0;updateSpin();invalidate();
    }
    function zoom(value){
      stopSpin();
      cam.zoom=clamp(value,1,4);
      invalidate();
    }

    const time=el('section','earth-time',undefined,host);
    const timeHead=el('div','earth-time-head',undefined,time);
    const periodLabel=el('strong','earth-period',undefined,timeHead);
    const timeCount=el('span','',undefined,timeHead);
    const play=btn('Play',()=>{
      if(playing)playing=false;
      else{
        if(period<0||period===series.ticks.length-1)period=0;
        playing=true;periodClock=0;
      }
      updatePlayback();updateCounts();invalidate();
    },timeHead,'earth-play');
    const all=btn('All years',()=>{
      period=-1;playing=false;updatePlayback();updateCounts();invalidate();
    },timeHead,'earth-all');
    window.FieldGuide?.add(timeHead,'earthTime');
    const graph=svg('svg',{class:'earth-graph',role:'img',viewBox:'0 0 700 108',preserveAspectRatio:'none'},time);
    const track=el('input','earth-track',undefined,time);
    track.type='range';track.min='0';track.step='1';
    track.setAttribute('aria-label','Explore period');
    const ends=el('div','earth-ends',undefined,time);
    const start=el('span','',undefined,ends),end=el('span','',undefined,ends);
    const compare=el('section','earth-compare',undefined,side);
    side.prepend(compare);
    const compareTitle=el('div','earth-compare-title',undefined,compare);
    el('h3','',selectedOnly?'Selected country':'Compare countries',compareTitle);
    const fit=btn('View pair',framePair,compareTitle,'earth-fit');
    fit.hidden=selectedOnly;
    const pair=el('div','earth-pair',undefined,compare);
    function selector(label){
      const tile=el('label','earth-tile',undefined,pair);
      const select=el('select','',undefined,tile);
      select.setAttribute('aria-label',label);
      for(const name of names.filter(n=>pointFor(n)))el('option','',name,select);
      const num=el('strong','',undefined,tile);
      return {tile,select,num};
    }
    const a=selector('First country'),b=selector('Second country');
    b.tile.hidden=selectedOnly;
    if(selectedOnly){pair.classList.add('solo');a.select.disabled=true}
    const delta=el('p','earth-delta',undefined,compare);
    const chartLegend=el('p','earth-legend',undefined,time);
    a.select.onchange=()=>choose(a.select.value);
    b.select.onchange=()=>{
      if(b.select.value===selected)selected=other;
      other=b.select.value;
      drawComparison();updateCounts();framePair();
    };
    function framePair(){
      if(!selected||!other)return;
      stopSpin();
      const [lon,lat]=d3.geoInterpolate(anchors[selected],anchors[other])(.5);
      cam.zoom=1;
      if(enabled)destination={lon,lat};
      else {cam.lon=lon;cam.lat=lat}
      invalidate();
    }
    let cursor,peak;
    function drawComparison(){
      a.select.value=selected;
      if(other)b.select.value=other;
      graph.replaceChildren();
      const n=series.ticks.length, columns=[selected,other].filter(Boolean);
      const lines=columns.map(name=>series.byName.get(name));
      peak=Math.max(1,...lines.flatMap(s=>Array.from(s)));
      for(const y of [6,54,102])svg('line',{x1:0,y1:y,x2:700,y2:y,stroke:'#bddeda35','stroke-dasharray':y===54?'4 5':'none'},graph);
      lines.forEach((values,k)=>{
        const d=Array.from(values,(v,i)=>(i?'L':'M')+(700*i/(n-1)).toFixed(2)+','+(102-96*v/peak).toFixed(2)).join('');
        const color=k?'#73ecda':'#ffd397';
        svg('path',{d:d+'L700,102L0,102Z',fill:color,opacity:.055},graph);
        svg('path',{d,fill:'none',stroke:color,'stroke-width':1.7,'stroke-linejoin':'round','stroke-dasharray':k?'5 3':'none','vector-effect':'non-scaling-stroke'},graph);
      });
      cursor=svg('line',{x1:0,x2:0,y1:0,y2:108,stroke:'#f0fff9','stroke-width':1.4},graph);
      const namesText=columns.join(' and ');
      graph.setAttribute('aria-label',namesText+' reports by '+(series.monthly?'month':'year')+'. Use the slider to read each period.');

    }
    function updateComparison(){
      const na=countFor(pointFor(selected));
      a.num.textContent=fmt(na);
      if(other){
        const nb=countFor(pointFor(other));
        b.num.textContent=fmt(nb);
        delta.textContent=na===nb?'Both countries have the same report count.':
          (na>nb?selected:other)+' has '+fmt(Math.abs(na-nb))+' more report'+(Math.abs(na-nb)===1?'':'s')+' than '+(na>nb?other:selected)+'.';
      }else delta.textContent=scope.country!=='All'?'Clear the dashboard country filter to compare countries.':'Only one country has matching reports.';
      chartLegend.replaceChildren();
      el('span','legend-first',selected+'  '+fmt(na),chartLegend);
      if(other)el('span','legend-second',other+'  '+b.num.textContent,chartLegend);
      el('span','','Scale 0–'+fmt(peak)+' reports',chartLegend);
      timeCount.textContent=fmt(currentTotal())+' reports · '+(selectedOnly?selected:'all '+points.length+' countries');
      const x=700*period/(series.ticks.length-1);
      cursor.style.display=period<0?'none':'';
      cursor.setAttribute('x1',x);cursor.setAttribute('x2',x);
      track.setAttribute('aria-valuetext',periodLabel.textContent+', '+selected+' '+fmt(na)+(other?', '+other+' '+b.num.textContent:''));
    }
    function updatePlayback(){
      const index=period<0?series.ticks.length-1:period;
      periodLabel.textContent=period<0?fullRange:series.ticks[period];
      track.value=index;
      track.classList.toggle('aggregate',period<0);
      play.textContent=playing?'Pause':'Play';
      play.setAttribute('aria-label',playing?'Pause timeline':'Play timeline');
      play.setAttribute('aria-pressed',String(playing));
      all.setAttribute('aria-pressed',String(period<0));
      readout.setAttribute('aria-live',playing?'off':'polite');
    }
    function scrub(index){
      period=clamp(index,0,series.ticks.length-1);
      playing=false;updatePlayback();updateCounts();invalidate();
    }
    track.oninput=()=>scrub(+track.value);
    track.onchange=()=>scrub(+track.value);
    track.onpointerup=e=>{
      if(period>=0)return;
      const r=track.getBoundingClientRect();
      scrub(Math.round((e.clientX-r.left)/r.width*(series.ticks.length-1)));
    };
    track.onkeydown=e=>{
      if(period<0 && ['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','End','Home'].includes(e.key)){
        e.preventDefault();
        scrub(['ArrowLeft','ArrowDown','End'].includes(e.key)?series.ticks.length-1:0);
      }
    };
    graph.onclick=e=>{
      const bounds=graph.getBoundingClientRect();
      scrub(Math.round((e.clientX-bounds.left)/bounds.width*(series.ticks.length-1)));
    };

    function open(){
      if(expanded||dead)return;
      expanded=true;
      if(!series)series=seriesFor(rows,points,scope);
      const n=series.ticks.length;
      track.max=n-1;
      start.textContent=series.ticks[0];end.textContent=series.ticks[n-1];
      all.textContent=series.monthly?'All months':'All years';
      savedView={running,selected,cam:{...cam}};
      selected=selected||points[0].name;
      other=partner(selected);
      period=-1;playing=false;
      drawComparison();updatePlayback();updateCounts();
      // Reserve the inline panel so the underlying page keeps its position.
      anchor.after(spacer);
      spacer.style.height=host.offsetHeight+'px';
      dialog.append(host);
      document.body.classList.add('earth-open');
      onExpand(true);
      dialog.showModal();dialog.scrollTop=0;
      exit.focus({preventScroll:true});
      reconnect();framePair();invalidate();
    }
    function restore(){
      if(!expanded||dead)return;
      expanded=false;
      document.body.classList.remove('earth-open');
      spacer.replaceWith(host);
      other=null;playing=false;period=-1;inertia=0;destination=null;
      Object.assign(cam,savedView.cam);
      selected=savedView.selected;running=savedView.running&&enabled;updateSpin();
      onExpand(false);
      readout.setAttribute('aria-live','polite');
      updateCounts();reconnect();
      if(opener?.isConnected)opener.focus({preventScroll:true});
    }
    let opener;
    launch.onclick=()=>{opener=launch;open()};
    const expandButton=parent.querySelector('.panel-head .expand');
    if(expandButton){
      expandButton.onclick=()=>{opener=expandButton;open()};
      expandButton.setAttribute('aria-haspopup','dialog');
    }
    dialog.addEventListener('close',restore);

    // Use pointer capture only after the drag threshold. A tap can still
    // select either the projected marker or a point inside a country.
    let moved=false,lastPoint=null,initial=null,span=0,scaleAtStart=1,velocity=0;
    function distance(){
      const [a,b]=Array.from(touch.values());
      return Math.hypot(a.x-b.x,a.y-b.y);
    }
    function inputPoint(e){return {x:e.clientX,y:e.clientY,t:e.timeStamp}}
    stage.onpointerdown=e=>{
      if(e.button!==0||touch.size>=2)return;
      stopSpin();
      const p=inputPoint(e);
      touch.set(e.pointerId,p);
      lastPoint=p;velocity=0;
      if(touch.size===1){initial=p;moved=false}
      else{
        moved=true;
        span=Math.max(1,distance());scaleAtStart=cam.zoom;
        for(const id of touch.keys())stage.setPointerCapture(id);
      }
    };
    stage.onpointermove=e=>{
      if(!touch.has(e.pointerId))return;
      const p=inputPoint(e);
      touch.set(e.pointerId,p);
      if(touch.size===2){zoom(scaleAtStart*distance()/span);return}
      if(!moved&&Math.hypot(p.x-initial.x,p.y-initial.y)<4)return;
      moved=true;
      if(!stage.hasPointerCapture(e.pointerId))stage.setPointerCapture(e.pointerId);
      stage.classList.add('dragging');
      const speed=57.3/cam.radius,dx=(lastPoint.x-p.x)*speed,dy=(p.y-lastPoint.y)*speed;
      cam.lon=wrap(cam.lon+dx);cam.lat=clamp(cam.lat+dy,-89.9,89.9);
      velocity=.38*velocity+.62*clamp(dx*1000/Math.max(10,p.t-lastPoint.t),-170,170);
      lastPoint=p;
      invalidate();
    };
    function endDrag(e){
      if(!touch.delete(e.pointerId))return;
      if(touch.size){lastPoint=touch.values().next().value;velocity=0;return}
      stage.classList.remove('dragging');
      inertia=enabled&&moved&&e.type==='pointerup'&&e.timeStamp-lastPoint.t<95?velocity:0;
      invalidate();
    }
    stage.onpointerup=stage.onpointercancel=endDrag;
    stage.onlostpointercapture=e=>{if(e.target===stage)endDrag(e)};
    stage.onpointerleave=e=>{if(!stage.hasPointerCapture(e.pointerId))endDrag(e)};
    stage.onclick=e=>{
      if(moved||!atlas||e.target.closest('.country-marker'))return;
      const bounds=stage.getBoundingClientRect();
      const x=(e.clientX-bounds.left-w/2)/cam.radius,y=(h/2-e.clientY+bounds.top)/cam.radius;
      if(x*x+y*y>1)return;
      const ll=d3.geoOrthographic().rotate([-cam.lon,-cam.lat]).scale(cam.radius).translate([w/2,h/2])
        .invert([e.clientX-bounds.left,e.clientY-bounds.top]);
      const row=clamp(Math.floor((90-ll[1])*H/180),0,H-1),col=Math.floor((ll[0]+180)*W/360)%W;
      const country=names[atlas.id[row*W+col]-2];
      if(country)choose(country);
    };
    stage.addEventListener('wheel',e=>{
      if(!expanded&&document.activeElement!==overlay)return;
      if(e.ctrlKey||e.metaKey)return;
      e.preventDefault();zoom(cam.zoom*Math.exp(-clamp(e.deltaY,-120,120)*.003));
    },{passive:false});
    overlay.onkeydown=e=>{
      if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home',' ','+','=','-'].includes(e.key))return;
      e.preventDefault();
      if(e.key==='Home'){home();return}
      if(e.key===' '){toggleSpin();return}
      if(e.key==='+'||e.key==='='){plus.click();return}
      if(e.key==='-'){minus.click();return}
      stopSpin();
      const step=12/cam.zoom;
      cam.lon=wrap(cam.lon+({'ArrowRight':step,'ArrowLeft':-step}[e.key]||0));
      cam.lat=clamp(cam.lat+({'ArrowUp':step,'ArrowDown':-step}[e.key]||0),-89.9,89.9);
      invalidate();
    };

    function render(fast){
      if(!w||!h)return;
      cam.radius=Math.min(w,h)*(expanded ? .415 : .409)*cam.zoom;
      if(atlas)renderTexture(atlas,cam,w,h,region(selected),region(other),fast);
      for(const [node,offset] of [[ring,12],[ticks,16],[glow,0]]){
        node.setAttribute('cx',w/2);node.setAttribute('cy',h/2);node.setAttribute('r',cam.radius+offset);
      }
      plus.disabled=cam.zoom>=4;minus.disabled=cam.zoom<=1;
      coordinates.textContent=Math.abs(cam.lat).toFixed(1)+'° '+(cam.lat<0?'S':'N')+'   '+
        Math.abs(cam.lon).toFixed(1)+'° '+(cam.lon<0?'W':'E')+'  ·  '+cam.zoom.toFixed(1)+'×';
      placeMarkers();
    }
    function size(){
      w=stage.clientWidth;h=stage.clientHeight;
      overlay.setAttribute('viewBox','0 0 '+w+' '+h);
      invalidate();
    }
    // Reparenting through a native dialog can enqueue both a hidden and
    // a visible observation in the same batch. Only the last one is current.
    function reconnect(){
      observer.disconnect();
      visible=true;
      size();
      resync();
      observer.observe(stage);
    }
    let suspended=false;
    function schedule(){
      if(!suspended&&!raf&&!dead&&(visible||expanded)&&!document.hidden)raf=requestAnimationFrame(frame);
    }
    function invalidate(){dirty=true;schedule()}
    function frame(now){
      raf=0;
      if(dead||!host.isConnected||document.hidden||(!visible&&!expanded))return;
      if(previous&&now-previous<32&&!dirty){schedule();return}
      const dt=previous?Math.min(.12,(now-previous)/1000):0;
      previous=now;
      if(destination){
        const dx=wrap(destination.lon-cam.lon),dy=destination.lat-cam.lat,f=1-Math.exp(-dt*7);
        if(Math.hypot(dx,dy)<.35){
          cam.lon=destination.lon;cam.lat=destination.lat;destination=null;
        }else{cam.lon=wrap(cam.lon+dx*f);cam.lat+=dy*f}
        dirty=true;
      }else if(running||inertia){
        cam.lon=wrap(cam.lon+(running?6:inertia)*dt);
        inertia*=Math.exp(-dt*4);
        if(Math.abs(inertia)<.5)inertia=0;
        dirty=true;
      }
      if(playing){
        periodClock+=dt;
        if(periodClock>=(series.monthly ? .95 : .6)){
          periodClock=0;
          period++;
          if(period>=series.ticks.length-1){playing=false;period=series.ticks.length-1}
          updatePlayback();updateCounts();
        }
      }
      const fast=!!(running||inertia||destination||touch.size);
      if(dirty||(!fast&&!highRes)){render(fast);highRes=!fast;dirty=false}
      if(fast||playing)schedule();
      else previous=0;
    }
    function resync(){
      cancelAnimationFrame(raf);raf=0;previous=0;invalidate();
    }
    const resize=new ResizeObserver(size);
    resize.observe(stage);
    const observer=new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].isIntersecting;resync();
    });
    observer.observe(stage);
    document.addEventListener('visibilitychange',resync);
    if(selectedOnly){[cam.lon,cam.lat]=anchors[selected];running=false}
    updateCounts();updateSpin();size();
    maps().then(map=>{
      if(dead)return;
      atlas=map;loading.remove();invalidate();
    }).catch(()=>{
      if(dead)return;
      loading.textContent='Map unavailable. Use the country list.';
      stage.classList.add('is-unavailable');
    });
    return {
      host,
      suspend(value){suspended=value;resync()},
      setMotion(value){
        enabled=value;running=value;destination=null;inertia=0;
        if(!value&&playing){playing=false;updatePlayback()}
        updateSpin();resync();
      },
      destroy(){
        dead=true;
        cancelAnimationFrame(raf);observer.disconnect();resize.disconnect();
        document.removeEventListener('visibilitychange',resync);
        if(expanded){document.body.classList.remove('earth-open');onExpand(false)}
        dialog.remove();anchor.remove();spacer.remove();
      }
    };
  }
  // Share the exact same projection and colour rules with the idle renderer.
  // Only public texture channels, camera geometry and a region ID cross threads.
  function detailWorker(){
    function start(){
      let map,canvas,paint;
      self.onmessage=({data})=>{
        if(data.map){
          map=data.map;
          canvas=new OffscreenCanvas(1,1);
          paint=surface(canvas,true,data.density);
          return;
        }
        const {key,cam,w,h,region,limit}=data;
        paint(map,cam,w,h,region,-1,false,limit);
        const bitmap=canvas.transferToImageBitmap();
        self.postMessage({key,bitmap},[bitmap]);
      };
    }
    const script=[
      'const W='+W+',H='+H+',rad=Math.PI/180,clamp='+clamp+',wrap='+wrap+';',
      surface.toString(),'('+start.toString()+')();'
    ].join('\n');
    const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
    try{return new Worker(url,{name:'Atlas relief'})}
    finally{URL.revokeObjectURL(url)}
  }
  return {create,surface,detailWorker,maps,project,names,anchors};
})();
