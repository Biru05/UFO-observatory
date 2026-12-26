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
      const r=await fetch(asset('cities.bin'));
      if(!r.ok)throw Error('City directory unavailable');
      const stream=new Response(new Blob([await r.arrayBuffer()]).stream().pipeThrough(new DecompressionStream('gzip')));
      const rows=await stream.json();
      const names=new Map();
      return rows.map(([name,code,state,lat,lon])=>{
        if(!names.has(code))names.set(code,regionNames?.of(code)||code);
        const country=names.get(code);
        return {name,country,code,state,lat,lon,key:fold([name,country,state,code].join(' '))};
      });
    })().catch(e=>{directory=null;throw e});
    return directory;
  }
  function citiesFromFile(rows){
    const groups=new Map();
    for(const r of rows){
      if(!r.city||r.lat==null||r.lon==null)continue;
      const key=JSON.stringify([r.code,r.state.toLowerCase(),r.city.toLowerCase()]);
      const city=groups.get(key)||{name:r.city,state:r.state.toUpperCase(),country:r.code.toUpperCase()||'No country',x:[],y:[],count:0};
      city.x.push(r.lon);city.y.push(r.lat);city.count++;
      groups.set(key,city);
    }
    return Array.from(groups.values(),({x,y,...city})=>{
      const sorted=x.map(lon=>lon<0?lon+360:lon);
      const adjusted=d3.max(x)-d3.min(x)>180;
      const median=d3.median(adjusted?sorted:x);
      return {...city,lon:+(median>180?median-360:median).toFixed(2),lat:+d3.median(y).toFixed(2)};
    }).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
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
    const close=btn('Close ×',()=>dialog.close(),head,'at-exit');
    close.setAttribute('aria-label','Close Atlas');
    const body=el('div','at-body',undefined,dialog);
    const main=el('section','at-main',undefined,body);
    const context=el('div','at-context',undefined,main);
    const title=el('span','eyebrow','',context);
    const meta=el('span','at-sub','',context);
    const stage=el('div','at-stage',undefined,main);
    const canvas=el('canvas','at-canvas',undefined,stage);
    canvas.tabIndex=0;canvas.setAttribute('role','group');
    canvas.setAttribute('aria-label','Earth Atlas map. Drag or use arrows to move, plus or minus to zoom, Home to recenter. Select places in the list.');
    const compass=el('span','at-compass','N',stage);
    const floating=el('div','at-floating',undefined,stage);
    const control=(name,label,fn,host=floating)=>{
      const button=btn(label,fn,host);button.title=name;button.setAttribute('aria-label',name);return button;
    };
    const plus=control('Zoom in','+',()=>camera.zoom(1.4));
    const minus=control('Zoom out','−',()=>camera.zoom(1/1.4));
    control('Recenter','◎',()=>camera.reset());
    const spin=control('Rotate globe','▷',()=>camera.toggle());
    const missing=el('span','at-error','',stage);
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
    const credits=btn('Map sources & precision',showCredits,aside,'at-credits');
    const cases=release01.places.map((p,tile)=>({...p,tile}));
    const countryRows=report.counts.map(({name,count})=>{
      const [lon,lat]=ObservatoryEarth.anchors[name];
      return {name,count,lon,lat,code:countryCodes[name]};
    }).sort((a,b)=>b.count-a.count);
    const local=report.local?citiesFromFile(report.selected):[];
    let mode,points=[],matches=[],selected=null,dead=false,request=0,street=null,action=null;
    let page=0,loaded=false,loadError=false,coords='';
    const pageSize=40;
    const camera=createAtlasCamera({canvas,motion,asset,onSelect:select,onUpdate:update});
    const scope=report.source+' · '+report.scope;
    const mapped=d3.sum(countryRows,p=>p.count);
    const mappedLocal=d3.sum(local,p=>p.count);
    function clearStreet(){
      if(!street)return;
      street.remove();street=null;stage.classList.remove('at-online');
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
      stage.classList.add('at-online');
      street.title='OpenStreetMap around '+selected.name;
      street.referrerPolicy='no-referrer';
      street.src='https://www.openstreetmap.org/export/embed.html?bbox='+box.join(',')+'&layer=mapnik';
      camera.stop();
    }
    function update({spin:turning,range,zoom,lon,lat,failed,ready,terrain}){
      if(dead)return;
      for(const [node,on] of [[orbit,!range],[region,range>25],[city,range>0&&range<=25],[streets,!!street]]){
        node.setAttribute('aria-pressed',String(street?node===streets:!!on));
      }
      plus.disabled=range?range<=5:zoom>=6;
      minus.disabled=range?range>=50:zoom<=.84;
      spin.hidden=!!range;compass.hidden=!range;
      spin.setAttribute('aria-pressed',String(turning));
      const glyph=turning?'Ⅱ':'▷';
      if(spin.textContent!==glyph)spin.textContent=glyph;
      spin.title=turning?'Pause rotation':'Rotate globe';
      spin.setAttribute('aria-label',spin.title);
      const info=street?'Online map':range?'Outer ring · '+(+range.toFixed(1))+' km':
        Math.abs(lat).toFixed(1)+'°'+(lat<0?'S':'N')+'  '+Math.abs(lon).toFixed(1)+'°'+(lon<0?'W':'E')+'  /  '+zoom.toFixed(1)+'×';
      if(coords!==info){readout.textContent=info;coords=info}
      const warning=range?'':failed?'Base map unavailable · markers still work':ready?'':'Loading Earth…';
      if(missing.textContent!==warning)missing.textContent=warning;
      let text;
      if(street)text='© OpenStreetMap contributors · Online only. If unavailable, choose City.';
      else if(!selected)text='Choose a layer or change your search to see places.';
      else if(range){
        const key=mode==='cases'&&terrain?'Terrain · Natural Earth + Mapzen. ':'Distance diagram · ';
        text=key+(mode==='local'?'Dots mark nearby city groups.':'Dots show nearby towns.')+' North up.';
      }else text=mode==='reports'?'Circle size shows report count. Points represent countries only.':
        mode==='local'?'Grouped CSV coordinates · circle size shows row count. No coordinates leave this page.':
        mode==='cities'?'Reference cities only. Zoom or search for more places. No sighting counts.':
        'Gold diamonds mark approximate town centres. Drag to turn the globe.';
      if(note.textContent!==text)note.textContent=text;
    }
    function option(text,value){const o=el('option','',text,nation);o.value=value}
    async function switchTo(id,code=''){
      const token=++request;
      mode=id;clearStreet();camera.stop();
      for(const [key,b] of Object.entries(buttons))b.setAttribute('aria-pressed',String(key===mode));
      dialog.dataset.layer=mode;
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
        meta.textContent=fmt(mapped)+' mapped · '+fmt(report.n-mapped)+' without a country marker';
        points=countryRows;
      }else if(mode==='local'){
        title.textContent=scope;
        meta.textContent=fmt(mappedLocal)+' of '+fmt(report.n)+' rows with a city and usable coordinates';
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
      matches=points.filter(p=>{
        if(mode==='cities'&&nation.value&&nation.value!==p.code)return false;
        if(!text)return true;
        const key=p.key||fold([p.name,p.country,p.date,p.state,p.code,p.summary].join(' '));
        return words.every(w=>key.includes(w));
      });
      if(text){
        const rank=p=>fold(p.name)===text?0:fold(p.name).startsWith(text)?1:2;
        matches.sort((a,b)=>rank(a)-rank(b));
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
      const area=p.state&&/^[A-Z]{2,3}$/.test(p.state)?p.state+' · ':'';
      return area+p.country+(p.count?' · '+fmt(p.count):'');
    }
    function listRows(){
      list.replaceChildren();
      counter.textContent=!loaded?'Loading…':fmt(matches.length)+(mode==='reports'?' countries':mode==='local'?' city groups':' places');
      clear.hidden=!search.value&&(mode!=='cities'||!nation.value);
      if(!matches.length)return;
      const first=page*pageSize;
      const fragment=document.createDocumentFragment();
      for(const p of matches.slice(first,first+pageSize)){
        const item=btn('',()=>{select(p);revealMap()},fragment,'at-entry');
        item.setAttribute('aria-pressed',String(p===selected));
        el('i','',undefined,item);
        el('span','',p.name,item);el('small','',describe(p),item);
      }
      if(matches.length>pageSize){
        const pager=el('div','at-pager',undefined,fragment);
        btn('Previous',()=>{page--;listRows();list.scrollTop=0},pager).disabled=!page;
        el('span','',(page+1)+' / '+Math.ceil(matches.length/pageSize),pager);
        btn('Next',()=>{page++;listRows();list.scrollTop=0},pager).disabled=first+pageSize>=matches.length;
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
      prev.disabled=next.disabled=matches.length<2;
      badge.textContent=p?(matches.indexOf(p)+1)+' / '+fmt(matches.length):'Atlas';
      el('h3','',p?.name||(!loaded?'Loading…':loadError?'Index unavailable':'No matches'),location);
      if(!p){
        const reason=loadError?'Try reloading World cities or use Case places.':
          mode==='local'&&!points.length?'A city, latitude and longitude are required. Check your local file or change the dashboard filters.':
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
        'The source supports country totals here. Nearby city names provide context only.':
        local?'Approximate centre from the median of usable coordinates, rounded to 0.01°. Rows with missing locations are omitted.':
        'GeoNames reference point. This layer contains no sighting data.';
      el('p','at-copy',text,location);
      if(places)el('div','at-precision','Town centre · Location approximate',location);
      if(mode==='reports'){
        btn('Browse cities',()=>switchTo('cities',p.code),tools,'at-primary');
        btn('Filter dashboard',()=>{action={filter:p.name};dialog.close()},tools);
      }else{
        btn('Zoom to city',()=>focusLevel(15),tools,'at-primary');
        if(places)btn('View source',()=>{action={place:p.tile};dialog.close()},tools);
        if(!local){
          const link=el('a','','Street map ↗',tools);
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
      para('Reference points can describe a town, an observer or a tracking station. Incident positions may differ from the town centres. Country markers use fixed anchors. Road lines and settlement areas show approximate modern geography.');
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
      dead=true;request++;camera.destroy();dialog.remove();
      document.body.classList.remove('atlas-open');
      done(action);
      if(trigger.isConnected)trigger.focus({preventScroll:true});
    };
    document.body.classList.add('atlas-open');dialog.showModal();
    switchTo('cases');close.focus({preventScroll:true});
  }
  return {open};
})();
