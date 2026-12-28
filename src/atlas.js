/* Earth Atlas. Keep city references, document locations and reporting
   populations disjoint. The only online map is opt-in for public places. */
const EarthAtlas=(()=>{
  const asset=name=>'assets/atlas/'+name;
  const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const regionNames=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['en'],{type:'region'}):null;
  const countryCodes={Canada:'CA',USA:'US',UK:'GB',Australia:'AU',Germany:'DE',Brazil:'BR',India:'IN',China:'CN'};
  const fmt=n=>Number(n).toLocaleString('en-US');
  let directory;
  async function loadDirectory(){
    if(!directory)directory=(async()=>{
      const path=asset('cities.bin');
      const bytes=await ObservatoryRuntime.read(path.startsWith('data:')?path:path+'?v=8.5','arrayBuffer');
      const stream=new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')));
      const rows=await stream.json();
      if(!Array.isArray(rows)||!rows.length||rows.some(row=>!Number.isInteger(row[5])))throw Error('Invalid city directory');
      const names=new Map();
      const repeats=new Map();
      const cities=[];
      let start=performance.now();
      for(const [name,code,state,lat,lon,id,admin] of rows){
        // Yield while preparing city labels so the first descent keeps moving.
        if(cities.length%512===0&&performance.now()-start>6){
          await new Promise(resolve=>setTimeout(resolve,0));
          start=performance.now();
        }
        if(!names.has(code))names.set(code,regionNames?.of(code)||code);
        const country=names.get(code);
        const label=admin||state||'';
        const title=fold(name);
        const group=title+'|'+code;
        repeats.set(group,(repeats.get(group)||0)+1);
        cities.push({name,country,code,state,lat,lon,id,admin:label,title,group,
          key:fold([name,country,state,code,label,id].join(' '))});
      }
      for(const p of cities)p.ambiguous=repeats.get(p.group)>1;
      return cities;
    })().catch(e=>{directory=null;throw e});
    return directory;
  }
  // Country-scoped aliases supplement GeoNames administrative names and codes.
  const aliases={
    CA:{on:'Ontario',qc:'Quebec',bc:'British Columbia',ab:'Alberta',mb:'Manitoba',sk:'Saskatchewan',ns:'Nova Scotia',nb:'New Brunswick',pe:'Prince Edward Island',nl:'Newfoundland and Labrador',yt:'Yukon',nt:'Northwest Territories',nu:'Nunavut'},
    AU:{nsw:'New South Wales',vic:'Victoria',wa:'Western Australia',qld:'Queensland',nt:'Northern Territory',sa:'South Australia',tas:'Tasmania',act:'Australian Capital Territory'},
    IN:{up:'Uttar Pradesh',dl:'Delhi',mh:'Maharashtra',ka:'Karnataka',hr:'Haryana',tn:'Tamil Nadu',wb:'West Bengal',ap:'Andhra Pradesh',mp:'Madhya Pradesh',gj:'Gujarat',rj:'Rajasthan',kl:'Kerala',pb:'Punjab',ts:'Telangana'}
  };
  const km=(a,b)=>6371*d3.geoDistance([a.lon,a.lat],[b.lon,b.lat]);
  async function screenLocations(rows){
    const candidates=[];
    for(const r of rows){
      if(!r.city)r.cityCheck='Missing city';
      else if(r.lat==null||r.lon==null)r.cityCheck='Missing or invalid coordinates';
      else if(!r.lat&&!r.lon)r.cityCheck='Zero pair held for review';
      else candidates.push(r);
    }
    if(!candidates.length)return;
    const library=new Map(),regions=new Set(),byName=new Map();
    try{
      for(const p of await loadDirectory()){
        if(!byName.has(p.title))byName.set(p.title,[]);
        byName.get(p.title).push(p);
        if(!library.has(p.group))library.set(p.group,[]);
        library.get(p.group).push(p);
        for(const name of [p.state,p.admin])if(name)regions.add(p.code+'|'+fold(name));
      }
    }catch{
      // An unavailable reference index must never confer confidence.
    }
    for(const r of candidates){
      const code=r.code.toUpperCase(),key=fold(r.city)+'|'+code;
      const raw=fold(r.state),alias=aliases[code];
      const area=alias&&Object.hasOwn(alias,raw)?fold(alias[raw]):raw;
      const places=library.get(key);
      // Hold close cross-country matches for review. City centres are not borders.
      const names=byName.get(fold(r.city));
      if(code&&names?.some(p=>p.code!==code&&km(r,p)<=15)&&
         !places?.some(p=>km(r,p)<=25)){
        r.countryConflict=true;
        r.cityCheck='Possible country conflict · review';
        continue;
      }
      let match;
      if(places){
        const near=places.map(p=>({p,d:km(r,p)})).filter(m=>m.d<=100).sort((a,b)=>a.d-b.d);
        if(!near.length){r.cityCheck='Location conflict · over 100 km';continue}
        const known=area&&regions.has(code+'|'+area);
        const eligible=known?near.filter(({p})=>[fold(p.admin),fold(p.state)].includes(area)):near;
        if(known&&(!eligible.length||eligible[0].d>near[0].d+5)){
          r.cityCheck='State or region conflict';continue;
        }
        if(!area||known){
          if(eligible.length>1&&eligible[1].d-eligible[0].d<2){
            r.cityCheck='Ambiguous city · review';continue;
          }
          match=eligible[0].p;
        }
      }
      r.cityEligible=true;
      if(match){
        r.cityId=match.id;r.region=match.admin;r.checked=true;
        r.cityCheck='Near '+(match.admin||match.name)+' · #'+match.id;
      }else r.cityCheck=!library.size?'Index unavailable':places?'Unverified region':'Unverified city';
    }
  }
  function citiesFromFile(rows){
    // Use one fixed reference per known place. For unknown names, bound the
    // distance to the first point of each group, avoiding chains of faraway rows.
    const groups=new Map();
    for(const r of rows){
      if(!r.cityEligible)continue;
      const key=r.cityId||JSON.stringify([r.code,fold(r.state),fold(r.city)]);
      if(!groups.has(key))groups.set(key,[]);
      const bucket=groups.get(key);
      let city=bucket.find(c=>km(c,r)<=20);
      if(!city){
        city={name:r.city,state:r.region||r.state.toUpperCase(),country:r.code.toUpperCase()||'No country',
          id:r.cityId,lon:r.lon,lat:r.lat,count:0,checked:0,x:[],y:[]};
        bucket.push(city);
      }
      city.count++;if(r.checked)city.checked++;
      city.x.push(r.lon);city.y.push(r.lat);
    }
    const out=[];
    for(const bucket of groups.values())for(const {x,y,...city} of bucket){
      const median=d3.median(d3.max(x)-d3.min(x)>180?x.map(n=>n<0?n+360:n):x);
      const lon=+(median>180?median-360:median).toFixed(2),lat=+d3.median(y).toFixed(2);
      out.push({...city,lon,lat,localHint:bucket.length>1?lat+'°, '+lon+'°':''});
    }
    return out.sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
  }
  function surrounding(center,points){
    if(center.tile!=null)return center.towns.map(([,name,east,north])=>({name,east,north}));
    const result=[];
    const project=d3.geoAzimuthalEquidistant().scale(6371).translate([0,0]).rotate([-center.lon,-center.lat]);
    for(const p of points){
      if(p===center||Math.abs(p.lat-center.lat)>1.5)continue;
      const [east,y]=project([p.lon,p.lat]),dist=Math.hypot(east,y);
      if(dist>0.3&&dist<160)result.push({name:p.name,east,north:-y,dist});
    }
    return result.sort((a,b)=>a.dist-b.dist).slice(0,180);
  }
  function open({trigger,motion,report,el,btn,done}){
    const dialog=el('dialog','atlas',undefined,document.body);
    dialog.setAttribute('aria-label','Earth Atlas');
    const head=el('header','at-head',undefined,dialog);
    el('h2','brand','Earth Atlas',head);
    const tabs=el('nav','at-tabs',undefined,head);
    tabs.setAttribute('aria-label','Atlas layers');
    const layers={cases:'Case places',reports:'Reports',cities:'World cities'};
    if(report.local)layers.local='My cities';
    const buttons={};
    for(const [key,name] of Object.entries(layers))buttons[key]=btn(name,()=>switchTo(key),tabs);
    const options=el('div','at-options',undefined,head);
    const quality=el('select','at-quality',undefined,options);
    quality.setAttribute('aria-label','Rendering quality');
    quality.title='Auto adjusts detail to your device. Saver reduces rendering work. Detail sharpens the globe after movement.';
    for(const [value,name] of [['auto','Auto'],['eco','Saver'],['detail','Detail']]){
      el('option','',name,quality).value=value;
    }
    quality.onchange=()=>camera.setQuality(quality.value);
    const close=btn('Close ×',()=>dialog.close(),options,'at-exit');
    close.setAttribute('aria-label','Close Atlas');
    const body=el('div','at-body',undefined,dialog);
    const main=el('section','at-main',undefined,body);
    const context=el('div','at-context',undefined,main);
    const title=el('span','eyebrow','',context);
    const meta=el('span','at-sub','',context);
    const dock=el('div','at-dock',undefined,main);
    const jump=btn('',()=>jumpTo(detail),dock,'at-summary');
    const placeName=el('strong','',undefined,jump);
    const placeDesc=el('span','',undefined,jump);
    const stage=el('div','at-stage',undefined,main);
    const canvas=el('canvas','at-canvas',undefined,stage);
    canvas.tabIndex=0;canvas.setAttribute('role','group');
    canvas.setAttribute('aria-label','Earth Atlas map. Drag or use arrows to move, plus or minus to zoom, Home to recenter. Select places in the list.');
    const pulse=el('div','at-pulse',undefined,stage);
    pulse.setAttribute('aria-hidden','true');
    const wave=el('div','at-wave',undefined,stage);
    wave.setAttribute('aria-hidden','true');
    const compass=el('span','at-compass','N',stage);
    const floating=el('div','at-floating',undefined,stage);
    const control=(name,label,fn,host=floating)=>{
      const button=btn(label,fn,host);button.title=name;button.setAttribute('aria-label',name);return button;
    };
    const plus=control('Zoom in','+',()=>camera.zoom(1.4));
    const minus=control('Zoom out','−',()=>camera.zoom(1/1.4));
    control('Recenter','',()=>camera.reset());
    const spin=control('Rotate globe','',()=>camera.toggle());
    const missing=el('span','at-error','',stage);
    window.FieldGuide?.add(stage,'atlas');
    const scale=el('div','at-scale',undefined,main);
    const band=el('span','at-band','Orbit',scale);
    const slider=el('input','at-slider',undefined,scale);
    slider.type='range';slider.min=0;slider.max=1000;slider.step=1;
    slider.setAttribute('aria-label','Atlas zoom');
    slider.title='Drag to zoom toward the selected place';
    const animate=btn('',()=>setMotion(!motion),scale,'at-animate');
    animate.setAttribute('aria-label','Atlas motion');
    function setMotion(value){
      motion=value;
      animate.textContent=value?'Motion on':'Motion off';
      animate.setAttribute('aria-pressed',String(value));
      camera.setMotion(value);
    }
    const view=el('div','at-controls',undefined,main);
    const levels=el('div','at-levels',undefined,view);
    const orbit=btn('Globe',()=>{clearStreet();camera.reset()},levels);
    const region=btn('Region',()=>focusLevel(50),levels);
    const city=btn('City',()=>focusLevel(15),levels);
    const streets=btn('Streets',openStreets,levels);
    const readout=el('div','at-readout','',view);
    const note=el('div','at-key','',main);
    const aside=el('aside','at-aside',undefined,body);
    const detail=el('div','at-detail glass',undefined,aside);
    const sequence=el('div','at-sequence',undefined,detail);
    const badge=el('span','at-badge','',sequence);
    const prev=control('Previous place','‹',()=>step(-1),sequence);
    const next=control('Next place','›',()=>step(1),sequence);
    const location=el('div','at-location',undefined,detail);
    location.setAttribute('aria-live','polite');
    const tools=el('div','at-tools',undefined,detail);
    const filter=el('div','at-filter',undefined,aside);
    const search=el('input','at-search',undefined,filter);
    search.type='search';search.autocomplete='off';search.maxLength=120;
    search.setAttribute('aria-label','Search atlas');
    const nation=el('select','',undefined,filter);
    nation.setAttribute('aria-label','Limit cities by country');
    const results=el('div','at-results',undefined,aside);
    const counter=el('span','',undefined,results);
    counter.setAttribute('role','status');
    const clear=btn('Clear',()=>{search.value=nation.value='';find();search.focus()},results);
    const list=el('div','at-list',undefined,aside);
    list.setAttribute('aria-label','Atlas results');
    btn('↑ Map',()=>{revealMap();canvas.focus({preventScroll:true})},sequence,'at-back');
    const earlier=control('Previous map selection','‹',()=>step(-1),dock);
    const later=control('Next map selection','›',()=>step(1),dock);
    const lookup=control('Find a place','',()=>jumpTo(search),dock);
    lookup.className='at-lookup';
    detail.tabIndex=-1;
    function jumpTo(node){
      node.focus({preventScroll:true});
      node.scrollIntoView({block:'start'});
    }
    const credits=btn('Map sources & precision',showCredits,aside,'at-credits');
    const cases=release01.places.map((p,tile)=>({...p,tile}));
    const countryPoints=()=>report.counts.map(({name,count})=>{
      const [lon,lat]=ObservatoryEarth.anchors[name];
      return {name,count,lon,lat,code:countryCodes[name]};
    }).sort((a,b)=>b.count-a.count);
    const conflicts=report.local?report.selected.filter(r=>r.countryConflict).length:0;
    const local=report.local?citiesFromFile(report.selected):[];
    let mode,points=[],matches=[],selected=null,dead=false,request=0,street=null,action=null;
    let page=0,loaded=false,loadError=false,coords='';
    const pageSize=40;
    const camera=createAtlasCamera({canvas,motion,asset,onSelect:select,onUpdate:update});
    const visibility=()=>camera.cover(!!street||!stageVisible);
    let stageVisible=true;
    const observer=window.IntersectionObserver&&new IntersectionObserver(entries=>{
      stageVisible=entries[entries.length-1].isIntersecting;visibility();
    },{root:dialog});
    observer?.observe(stage);
    setMotion(motion);
    let contextRequested=false;
    slider.oninput=()=>camera.scrub(.84*Math.pow(camera.ceiling()/.84,slider.valueAsNumber/1000));
    let countryRows=countryPoints();
    let scope=report.source+' · '+report.scope;
    let mapped=d3.sum(countryRows,p=>p.count);
    const mappedLocal=d3.sum(local,p=>p.count);
    const unchecked=mappedLocal-d3.sum(local,p=>p.checked);
    const waiting=()=>mode==='reports'&&report.state&&report.state!=='ready';
    function sync(nextReport){
      if(dead)return;
      report=nextReport;
      scope=report.source+' · '+report.scope;
      countryRows=countryPoints();
      mapped=d3.sum(countryRows,p=>p.count);
      if(mode==='reports')switchTo('reports');
    }
    function clearStreet(){
      if(!street)return;
      street.remove();street=null;stage.classList.remove('at-online');scale.hidden=false;visibility();
    }
    function revealMap(){
      if(matchMedia('(max-width:850px)').matches)dialog.scrollTop=0;
    }
    function focusLevel(value){
      if(!selected||mode==='reports')return;
      clearStreet();camera.setRange(value);revealMap();
    }
    function openStreets(){
      if(!selected||mode==='reports'||mode==='local'||street)return;
      const {lat,lon}=selected;
      const dy=.026,dx=Math.min(.38,dy/Math.cos(lat*Math.PI/180));
      const box=[lon-dx,lat-dy,lon+dx,lat+dy].map(n=>n.toFixed(5));
      street=el('iframe','at-streets',undefined,stage);
      stage.classList.add('at-online');scale.hidden=true;
      street.title='OpenStreetMap around '+selected.name;
      street.referrerPolicy='no-referrer';
      visibility();
      street.src='https://www.openstreetmap.org/export/embed.html?bbox='+box.join(',')+'&layer=mapnik';
      camera.stop();
    }
    function update({spin:turning,range,zoom,lon,lat,failed,ready,terrain,maxZoom,pin,moving,base}){
      if(dead)return;
      for(const [node,on] of [[orbit,!range],[region,range>25],[city,range>0&&range<=25],[streets,!!street]]){
        node.setAttribute('aria-pressed',String(street?node===streets:!!on));
      }
      if(!contextRequested&&zoom>1.4&&(mode==='cases'||mode==='cities')){
        contextRequested=true;
        loadDirectory().then(rows=>{if(!dead)camera.references(rows)})
          .catch(()=>{ /* A missing index leaves case terrain independent. */ });
      }
      const maxScale=maxZoom;
      plus.disabled=zoom>=maxZoom-.00001;
      minus.disabled=zoom<=.840001;
      const level=range?(range<=25?'City':'Region'):zoom>2.2?'Continent':'Orbit';
      if(dialog.dataset.scale!==level)dialog.dataset.scale=level;
      if(band.textContent!==level)band.textContent=level;
      const value=Math.round(1000*Math.log(zoom/.84)/Math.log(maxZoom/.84));
      if(slider.valueAsNumber!==value)slider.value=value;
      slider.style.setProperty('--at-progress',value/10+'%');
      slider.setAttribute('aria-valuetext',level+' · '+(range?+range.toFixed(1)+' km radius':zoom.toFixed(1)+'×'));
      const lit=motion&&!moving&&pin&&!street&&mode!=='reports';
      pulse.hidden=!lit;wave.hidden=!lit||!range;
      if(lit){
        for(const node of [pulse,wave])node.style.transform='translate('+pin.x+'px,'+pin.y+'px)';
        wave.style.setProperty('--radius',base+'px');
      }
      spin.hidden=!!range;compass.hidden=!range;
      spin.setAttribute('aria-pressed',String(turning));
      spin.title=turning?'Pause rotation':'Rotate globe';
      spin.setAttribute('aria-label',spin.title);
      const info=street?'Online map':range?'Outer ring · '+(+range.toFixed(1))+' km':
        Math.abs(lat).toFixed(1)+'°'+(lat<0?'S':'N')+'  '+Math.abs(lon).toFixed(1)+'°'+(lon<0?'W':'E')+'  /  '+zoom.toFixed(1)+'×';
      if(coords!==info){readout.textContent=info;coords=info}
      const warning=range?'':failed?'Base map unavailable · markers still work':ready?'':'Loading Earth…';
      if(missing.textContent!==warning)missing.textContent=warning;
      let text;
      if(waiting())text=loadError?'Check the sample file and retry.':'Waiting for the sample file…';
      else if(street)text='© OpenStreetMap contributors · Online only. If unavailable, choose City.';
      else if(!selected)text='Choose a layer or change your search to see places.';
      else if(range){
        const key=mode==='cases'&&terrain?'Terrain · Natural Earth + Mapzen. ':'Distance diagram · ';
        text=key+(mode==='local'?'Dots mark nearby city groups.':'Dots show nearby towns.')+' North up.';
      }else text=mode==='reports'?'Circle size shows report count. Points represent countries only.':
        mode==='local'?'Grouped CSV coordinates · circle size shows row count. No coordinates leave this page.':
        mode==='cities'?'Reference cities only. Zoom or search for more places. No sighting counts.':
        zoom>2.2?'Gold diamonds mark case references. Blue dots show cities for context only.':
        'Gold diamonds mark approximate town centres. Drag the globe or zoom toward the selected place.';
      if(note.textContent!==text)note.textContent=text;
    }
    function option(text,value){const o=el('option','',text,nation);o.value=value}
    async function switchTo(id,code=''){
      const token=++request;
      mode=id;clearStreet();camera.stop();
      for(const [key,b] of Object.entries(buttons))b.setAttribute('aria-pressed',String(key===mode));
      dialog.dataset.layer=mode;
      slider.title=mode==='reports'?'Zoom the country map':'Drag to zoom toward the selected place';
      for(const b of [region,city])b.hidden=mode==='reports';
      streets.hidden=mode==='local'||mode==='reports';
      nation.hidden=mode!=='cities';
      search.value='';search.disabled=false;
      search.placeholder=mode==='reports'?'Find a country':mode==='cases'?'Search cases or places':'Search cities';
      loadError=false;loaded=true;
      revealMap();
      if(mode==='cases'){
        title.textContent='PURSUE   /   Release 01';
        meta.textContent='8 reference places · Independent of dashboard filters';
        points=cases;
      }else if(mode==='reports'){
        title.textContent=scope;
        if(waiting()){
          loaded=false;loadError=report.state==='failed';
          meta.textContent=loadError?'Sample unavailable':'Loading sample reports…';
          points=[];search.disabled=true;
        }else{
          meta.textContent=fmt(mapped)+' mapped · '+fmt(report.n-mapped)+' without a country marker';
          if(report.local)meta.textContent+=' · Based on country codes only';
          points=countryRows;
        }
      }else if(mode==='local'){
        title.textContent=scope;
        meta.textContent=fmt(mappedLocal)+' of '+fmt(report.n)+' rows plotted · '+fmt(unchecked)+' unverified · '+fmt(report.n-mappedLocal)+' omitted'+(conflicts?' · '+fmt(conflicts)+' possible country conflict(s)':'');
        points=local;
      }else{
        title.textContent='GeoNames   /   City index';
        meta.textContent='Loading city index…';
        points=[];loaded=false;search.disabled=nation.disabled=true;
        find();
        try{
          const items=await loadDirectory();
          if(dead||request!==token)return;
          points=items;
          nation.replaceChildren();option('All countries','');
          const countries=new Map(items.map(p=>[p.code,p.country]));
          for(const [cc,name] of [...countries.entries()].sort((a,b)=>a[1].localeCompare(b[1])))option(name,cc);
          nation.value=code;search.disabled=nation.disabled=false;
          meta.textContent=fmt(points.length)+' places · Geographic context only';
        }catch(e){
          if(dead||request!==token)return;
          loadError=true;meta.textContent='City index unavailable';
        }
        loaded=true;
      }
      find(true);
    }
    function find(initial=false){
      const text=fold(search.value),words=text.split(/\s+/);
      // Stable relevance buckets preserve the original population order inside
      // each tier. The city strings are normalized once when the index loads.
      const country=mode==='cities'?nation.value:'';
      if(!country&&!text)matches=points;
      else{
        const exact=[],prefix=[],other=[];
        for(const p of points){
          if(country&&country!==p.code)continue;
          if(!text){other.push(p);continue}
          const key=p.key||fold([p.name,p.country,p.date,p.state,p.code,p.summary].join(' '));
          if(!words.every(w=>key.includes(w)))continue;
          const name=p.title||fold(p.name);
          (name===text?exact:name.startsWith(text)?prefix:other).push(p);
        }
        matches=exact.concat(prefix,other);
      }
      page=0;
      select(matches[0]||null,initial&&mode==='cases');
    }
    search.oninput=()=>find();
    search.onkeydown=e=>{
      if(e.key==='Enter'&&matches.length){select(matches[0]);search.blur();revealMap();canvas.focus({preventScroll:true})}
    };
    nation.onchange=()=>find();
    function step(offset){
      if(!matches.length)return;
      select(matches[(matches.indexOf(selected)+offset+matches.length)%matches.length]);
    }
    function describe(p){
      if(mode==='cases')return p.country;
      if(mode==='reports')return fmt(p.count);
      if(mode==='cities')return [p.admin,p.country].filter(Boolean).join(' · ');
      const area=p.state?p.state+' · ':'';
      return area+p.country+(p.count?' · '+fmt(p.count):'');
    }
    function turnPage(delta){
      page+=delta;listRows();list.scrollTop=0;
      list.querySelector('.at-entry')?.focus({preventScroll:true});
      counter.textContent+=' · Page '+(page+1)+' of '+Math.ceil(matches.length/pageSize);
    }
    function listRows(){
      list.replaceChildren();
      counter.textContent=loadError?'Unavailable':!loaded?'Loading…':fmt(matches.length)+(mode==='reports'?' countries':mode==='local'?' city groups':' places');
      clear.hidden=!search.value&&(mode!=='cities'||!nation.value);
      if(!matches.length)return;
      const first=page*pageSize;
      const fragment=document.createDocumentFragment();
      for(const p of matches.slice(first,first+pageSize)){
        const item=btn('',()=>{select(p);revealMap()},fragment,'at-entry');
        item.setAttribute('aria-pressed',String(p===selected));
        el('i','',undefined,item);
        const label=el('span','',p.name,item);
        if(p.ambiguous||p.localHint||mode==='local'&&p.id)el('span','at-id',p.localHint||'#'+p.id,label);
        el('small','',describe(p),item);
      }
      if(matches.length>pageSize){
        const pager=el('div','at-pager',undefined,fragment);
        btn('Previous',()=>turnPage(-1),pager).disabled=!page;
        el('span','',(page+1)+' / '+Math.ceil(matches.length/pageSize),pager);
        btn('Next',()=>turnPage(1),pager).disabled=first+pageSize>=matches.length;
      }
      list.append(fragment);
    }
    function select(p,home=false){
      const oldListFocus=list.contains(document.activeElement);
      const before=page;
      selected=p;page=p?Math.floor(matches.indexOf(p)/pageSize):0;
      clearStreet();
      const neighbors=p&&mode!=='reports'?surrounding(p,points):[];
      camera.choose(p,matches,mode,neighbors,home);
      const pos=list.scrollTop;
      listRows();
      list.scrollTop=before===page?pos:0;
      const current=list.querySelector('[aria-pressed=true]');
      if(current){
        const delta=current.getBoundingClientRect().top-list.getBoundingClientRect().top;
        if(delta<0||delta+current.offsetHeight>list.clientHeight)list.scrollTop+=delta;
        if(oldListFocus)current.focus({preventScroll:true});
      }
      location.replaceChildren();tools.replaceChildren();
      for(const b of [region,city,streets])b.disabled=!p;
      prev.disabled=next.disabled=earlier.disabled=later.disabled=matches.length<2;
      jump.disabled=!p;lookup.disabled=search.disabled;
      placeName.textContent=p?p.name:!loaded&&!loadError?'Loading…':'No selection';
      placeDesc.textContent=p?(mode==='reports'?fmt(p.count)+' reports':describe(p)):'';
      jump.setAttribute('aria-label',p?'Details for '+p.name:'No selection');
      badge.textContent=p?(matches.indexOf(p)+1)+' / '+fmt(matches.length):'Atlas';
      if(waiting()){
        el('h3','',loadError?'Could not load reports':'Loading reports…',location);
        if(loadError)btn('Retry sample',report.retry,tools,'at-primary');
        else el('p','at-copy','The map will update when the sample is ready.',location);
        return;
      }
      el('h3','',p?.name||(!loaded?'Loading…':loadError?'Index unavailable':'No matches'),location);
      if(!p){
        const reason=loadError?'Try reloading World cities or use Case places.':
          mode==='local'&&!points.length?'No usable city locations. Open Archive and review the City check column for each row.':
          mode==='reports'&&!points.length?'No mapped countries in this selection. Change the dashboard filters to include known countries.':'Try another name or clear your filters.';
        if(loaded)el('p','at-copy',reason,location);
        return;
      }
      const local=mode==='local';
      const places=mode==='cases';
      const tag=places?p.country+' · '+p.date:mode==='reports'?'Country total · '+fmt(p.count)+' reports':describe(p);
      el('p','at-subtitle',tag,location);
      const text=places?p.summary:mode==='reports'?
        (report.n?(100*p.count/report.n).toFixed(1)+'% of the filtered reports. ':'')+
        (report.local?'This layer counts country codes. My cities checks each row’s coordinates separately.':'This layer shows country totals. Nearby city names provide context only.'):
        local?'Approximate group centre, rounded to 0.01°. Open Archive to review the location checks.':
        'GeoNames reference point. This layer contains no sighting data.';
      el('p','at-copy',text,location);
      if(local)el('div','at-precision',(p.id?'GeoNames #'+p.id:'Unverified group')+' · '+p.lat+'°, '+p.lon+'°',location);
      if(mode==='cities'){
        const coord=(n,pos,neg)=>Math.abs(n).toFixed(4)+'°'+(n<0?neg:pos);
        el('div','at-precision',coord(p.lat,'N','S')+'   '+coord(p.lon,'E','W')+' · GeoNames #'+p.id,location);
      }
      if(places)el('div','at-precision','Town centre · Location approximate',location);
      if(mode==='reports'){
        btn('Browse cities',()=>switchTo('cities',p.code),tools,'at-primary');
        btn('Filter dashboard',()=>{action={filter:p.name};dialog.close()},tools);
      }else{
        btn('Zoom to city',()=>focusLevel(15),tools,'at-primary');
        if(places)btn('View source',event=>{
          camera.stop();
          ReleaseAtlas.open(event.currentTarget,motion,undefined,p.tile);
        },tools);
        if(!local){
          const link=el('a','','Street map →',tools);
          link.href='https://www.openstreetmap.org/#map=12/'+p.lat+'/'+p.lon;
          link.target='_blank';link.rel='noopener noreferrer';
        }
      }
    }
    function showCredits(){
      camera.stop();
      const sheet=el('dialog','at-sheet',undefined,dialog);
      sheet.setAttribute('aria-label','Map sources and precision');
      btn('Close ×',()=>sheet.close(),sheet,'at-exit');
      el('h3','','Map sources & precision',sheet);
      const para=t=>el('p','',t,sheet);
      para('Rendering quality applies while the Atlas is open. Auto adapts to drawing time and device capacity. Saver lowers the resolution and rotation rate. Detail requests a sharper globe after you stop. Browsers without background rendering use a smaller image.');
      para('Drag the zoom slider, pinch or scroll to approach the selected place. Globe, Region and City set the scale directly. Above the local view, the readout gives magnification. Below it, the outer ring gives approximate distance from the place. A 5 km ring is the closest offline view.');
      para('Lighting and pulses are visual guides. A pulse marks your selection. Rings measure distance and do not show an object’s movement or a confidence boundary. Country totals stay on the globe.');
      para('Reference points can describe a town, an observer or a tracking station. Incident positions may differ from the town centres. Country markers use fixed anchors. Road lines and settlement areas show approximate modern geography.');
      if(report.local)para('My cities checks coordinates against named places within 100 km. Possible country conflicts, region conflicts and ambiguous matches stay in Archive. Each group uses a place ID when available and a 20 km radius around its first row. Unknown names or regions are unverified. A nearby match cannot establish an incident location. The Reports layer counts supported country codes separately.');
      para('PURSUE centres and nearby offsets use GeoNames. The world index uses GeoNames cities15000, sorted by population and rounded to four decimals. The globe thins crowded markers. The full index is searchable. North-up plots use approximate distances, with rings measured from the selected centre.');
      para('Globe relief © NOAA ETOPO1. Natural Earth land, lakes, rivers, urban areas, boundaries and roads. Terrain shading derived from Mapzen Terrain Tiles. US 3DEP and global GMTED2010 and SRTM courtesy of the US Geological Survey. Europe terrain produced using Copernicus data and information funded by the European Union, EU-DEM layers. UK terrain © Environment Agency copyright and/or database right 2015. All rights reserved. Canada terrain data contains information licensed under the Open Government Licence – Canada.');
      para('Street maps © OpenStreetMap contributors. Choosing Streets loads the public area from OpenStreetMap. Street requests are disabled for local files.');
      for(const [name,url] of [['GeoNames','https://www.geonames.org/'],['CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'],['Natural Earth','https://www.naturalearthdata.com/'],['Terrain credits','https://github.com/tilezen/joerd/blob/master/docs/attribution.md'],['OpenStreetMap','https://www.openstreetmap.org/copyright']]){
        const link=el('a','',name+' ↗',sheet);link.href=url;link.target='_blank';link.rel='noopener noreferrer';
      }
      sheet.onclose=()=>{sheet.remove();credits.focus({preventScroll:true})};
      sheet.showModal();
    }
    dialog.onclose=()=>{
      dead=true;request++;observer?.disconnect();camera.destroy();dialog.remove();
      document.body.classList.remove('atlas-open');
      done(action);
      if(trigger.isConnected)trigger.focus({preventScroll:true});
    };
    document.body.classList.add('atlas-open');dialog.showModal();
    switchTo('cases');close.focus({preventScroll:true});
    return {sync,setMotion};
  }
  return {open,screenLocations};
})();
