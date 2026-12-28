/* A separate collection. No release entry is joined to a dashboard row. */
const ReleaseAtlas=(()=>{
  const portal='https://www.war.gov/UFO/release/01/';
  const root='https://www.war.gov/medialink/ufo/release_1/';
  const {places,files}=release01;
  const book=files[18][4];
  const display={PDF:'PDF',IMG:'Image',VID:'Video'};
  function node(tag,cls,body,parent){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(body)n.textContent=body;
    parent.append(n);
    return n;
  }
  function button(parent,label,fn,cls=''){
    const b=node('button',cls,label,parent);
    b.type='button';b.onclick=fn;
    return b;
  }
  function link(parent,label,url){
    const a=node('a','',label+' ↗',parent);
    a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    return a;
  }
  function select(parent,label,choices,fn){
    const s=node('select','','',parent);
    s.setAttribute('aria-label',label);
    for(const [value,name] of choices)node('option','',name,s).value=value;
    s.onchange=fn;
    return s;
  }

  function open(trigger,motion,onClose,startIndex=0,startTrails=false){
    const dlg=node('dialog','pursue','',document.body);
    dlg.setAttribute('aria-label','PURSUE Release 01');
    const header=node('header','pr-header','',dlg);
    const title=node('div','','',header);
    node('div','eyebrow','PURSUE   /   RELEASE 01    ·    8 MAY 2026',title);
    const placesHeading=node('h2','','Places in the files',title);
    const close=button(header,trigger.closest('.atlas')?'← Back to Atlas':'Close ×',()=>dlg.close(),'pr-close');
    const nav=node('div','pr-tabs','',dlg);
    const caseBtn=button(nav,'8 places',()=>tab(false));
    const fileBtn=button(nav,'162 files',()=>tab(true));
    const greer=button(nav,'Greer library',()=>tab(false,true));
    const trailsBtn=button(nav,'Archive trails',()=>tab(false,false,true));
    const gov=link(nav,'War.gov',portal);
    const cases=node('div','pr-cases','',dlg);
    const panel=node('section','pr-visual','',cases);
    const stage=node('div','pr-map','',panel);
    const canvas=node('canvas','','',stage);
    const ctx=canvas.getContext('2d');
    const ball=document.createElement('canvas');
    const paint=ObservatoryEarth.surface(ball);
    let map=null,index=startIndex,level=0,frame=0,rotation=null,closed=false;
    const viewbar=node('div','pr-zoom','',panel);
    const zooms=['Globe','50 km','15 km','Streets'].map((l,i)=>button(viewbar,l,()=>{level=i;show()}));
    zooms[3].title='Load OpenStreetMap online';
    const legend=node('p','pr-note','',panel);
    const detail=node('section','pr-detail','',cases);
    const carousel=node('div','pr-carousel','',detail);
    const prev=button(carousel,'‹',()=>go(-1));
    prev.setAttribute('aria-label','Previous place');
    const picker=select(carousel,'Place in release',places.map((p,i)=>[i,p.name]),()=>{index=+picker.value;show()});
    const next=button(carousel,'›',()=>go(1));
    next.setAttribute('aria-label','Next place');
    const badge=node('p','pr-stamp','',detail);
    const placeTitle=node('h3','','',detail);
    const story=node('p','pr-story','',detail);
    const ref=node('div','pr-ref','',detail);
    const related=node('div','pr-links','',detail);
    const zoomCity=button(detail,'Zoom to town',()=>{level=level>=2?0:2;show();panel.scrollIntoView({block:'nearest'})},'pr-city');
    node('p','pr-note','These are reported accounts. A place may identify an observer, a tracking station or a nearby town. No exact encounter location is implied.',detail);

    function go(step){
      index=(index+places.length+step)%places.length;
      show();
    }
    function show(){
      const p=places[index];
      stage.querySelector('iframe')?.remove();
      canvas.hidden=level===3;
      if(level===3){
        // Only request external tiles after explicit selection of Streets.
        const streets=node('iframe','pr-streets','',stage);
        streets.title='OpenStreetMap around '+p.name;
        streets.referrerPolicy='no-referrer';
        const dy=.026,dx=dy/Math.cos(p.lat*Math.PI/180);
        const box=[p.lon-dx,p.lat-dy,p.lon+dx,p.lat+dy].map(n=>n.toFixed(5));
        streets.src='https://www.openstreetmap.org/export/embed.html?bbox='+box.join(',')+'&layer=mapnik';
      }
      picker.value=String(index);
      badge.textContent=(index+1)+' / '+places.length+'    ·    '+p.country+'    ·    '+p.date;
      placeTitle.textContent=p.name;
      story.textContent=p.summary;
      const fbi=p.section==='FBI';
      ref.textContent=fbi?'FBI memorandum · Serial 844 · location from the index':
        'COMETA · section '+p.section+' · Independent report in the NASA collection';
      related.replaceChildren();
      link(related,fbi?'FBI memo':'Read the report',root+(fbi?files[30][4]:book));
      if(level===3)link(related,'© OpenStreetMap contributors · ODbL','https://www.openstreetmap.org/copyright');
      link(related,'Street map','https://www.openstreetmap.org/#map=12/'+p.lat+'/'+p.lon);
      zoomCity.textContent=level>=2?'Back to globe':'Zoom to town';
      zooms.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===level)));
      legend.textContent=level===3?'© OpenStreetMap contributors · Online only. If unavailable, choose 15 km or open the street map link.':level?'North up · Rings show distance from the town centre. Small dots are nearby places, not sightings.':'Gold marks the named town. Choose a distance for the local map.';
      canvas.setAttribute('aria-label',p.name+', '+p.country+', '+zooms[level].textContent+' view. Town centre only.');
      cancelAnimationFrame(frame);
      const finish={lon:p.lon,lat:p.lat};
      if(level||!motion||!rotation||!map){rotation=finish;draw();return}
      const source=rotation,interpolate=d3.geoInterpolate([source.lon,source.lat],[p.lon,p.lat]);
      const start=performance.now();
      function turn(now){
        const t=Math.min(1,Math.max(0,(now-start)/760));
        const [lon,lat]=interpolate(t*t*(3-2*t));
        rotation={lon,lat};draw(t<1);
        if(t<1)frame=requestAnimationFrame(turn);
      }
      frame=requestAnimationFrame(turn);
    }
    function draw(fast=false){
      if(closed||level===3||!rotation||!dlg.open||cases.hidden)return;
      const w=stage.clientWidth,h=stage.clientHeight,p=places[index];
      if(!w||!h)return;
      const q=Math.min(2,devicePixelRatio||1);
      if(canvas.width!==Math.round(q*w)||canvas.height!==Math.round(q*h)){
        canvas.width=Math.round(q*w);canvas.height=Math.round(q*h);
      }
      ctx.setTransform(q,0,0,q,0,0);ctx.clearRect(0,0,w,h);
      const x=w/2,y=h/2,R=Math.min(w,h)*.412;
      function dot(cx,cy,r,stroke,fill){
        ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);
        if(fill){ctx.fillStyle=fill;ctx.fill()}
        if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}
      }
      function label(str,cx,cy,color,weight=500){
        ctx.font=weight+' 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.lineWidth=3;ctx.strokeStyle='#061a20';ctx.strokeText(str,cx,cy);
        ctx.fillStyle=color;ctx.fillText(str,cx,cy);ctx.lineWidth=1;
      }
      if(!level){
        if(!map){label('Loading globe…',x,y,'#bdebe1');return}
        paint(map,{...rotation,radius:R,zoom:1},w,h,-1,-1,fast);
        ctx.drawImage(ball,0,0,w,h);
        dot(x,y,R+9,'#98e5de46');
        if(fast)return;
        dot(x,y,15,'#ffd08c94','#fcb55b18');
      }else{
        const range=level===1?50:15;
        ctx.strokeStyle='#83d8cb24';
        ctx.beginPath();ctx.moveTo(x,y-R);ctx.lineTo(x,y+R);ctx.moveTo(x-R,y);ctx.lineTo(x+R,y);ctx.stroke();
        for(const r of [.33,.66,1])dot(x,y,R*r,'#94ded04d');
        label('N',x,y-R-12,'#bce4db');
        label(range+' km',x,y+R+12,'#a2dfd4');
        const occupied=[[x-82,y-30,x+82,y+12],[x-28,y-R-20,x+28,y-R+6],[x-30,y+R-6,x+30,y+R+20]];
        for(const [dist,name,east,north] of p.towns){
          if(dist>range)continue;
          const a=x+east*R/range,b=y-north*R/range;
          dot(a,b,2.6,null,'#8be0cc');
          const hw=ctx.measureText(name).width/2+5;
          if(a-hw<0||a+hw>w||occupied.some(([l,t,r,d])=>a+hw>l&&a-hw<r&&b-21<d&&b>t))continue;
          label(name,a,b-12,'#c1dfdc');
          occupied.push([a-hw,b-21,a+hw,b]);
        }
      }
      dot(x,y,6,'#fff0d8','#ffc277');
      label(p.name,x,y-22,'#ffe0ab',650);
    }
    const resizer=new ResizeObserver(()=>draw());
    resizer.observe(stage);
    ObservatoryEarth.maps().then(m=>{map=m;draw()}).catch(()=>{
      if(!closed){zooms[0].disabled=true;if(!level){level=1;show();legend.textContent='Globe unavailable. Showing nearby towns.'}}
    });

    const archive=node('section','pr-archive','',dlg);
    const filters=node('div','pr-filters','',archive);
    const query=node('input','','',filters);
    query.type='search';query.placeholder='Search a title, place or agency';
    query.setAttribute('aria-label','Find a release file');
    query.oninput=search;
    const kind=select(filters,'File type',[['','All types'],['PDF','120 PDFs'],['VID','28 media'],['IMG','14 images']],search);
    const agency=select(filters,'Release agency',[['','Agencies'],...Array.from(new Set(files.map(f=>f[2]))).sort().map(a=>[a,a])],search);
    button(filters,'Reset',()=>{query.value=kind.value=agency.value='';search()});
    const found=node('p','pr-note','',archive);
    found.setAttribute('role','status');
    const results=node('div','pr-results','',archive);
    function search(){
      const term=query.value.trim().toLowerCase();
      const rows=files.filter(([k,t,a,l])=>(!kind.value||kind.value===k)&&(!agency.value||agency.value===a)&&
        [t,a,l].join(' ').toLowerCase().includes(term));
      found.textContent=rows.length+' of 162 files · File counts include related material about the same event. Source links require internet access.';
      results.replaceChildren();
      if(!rows.length)node('p','pr-note','No matches. Try a different place or clear the filters.',results);
      for(const [type,name,agencyName,area,path,id] of rows){
        const row=node('article','pr-record','',results);
        node('span','pr-kind',id==='1006119'?'Audio':display[type],row);
        const info=node('div','','',row);
        node('strong','',name,info);
        node('p','pr-note',agencyName+(area==='N/A'?'':' · '+area),info);
        const actions=node('div','pr-links','',row);
        const review=releaseSerialReview(name,path);
        if(review){
          node('p','pr-note serial-review',review,info);
          link(actions,'Release index',portal);
          continue;
        }
        if(id)link(actions,id==='1006119'?'Listen':'Watch','https://www.dvidshub.net/video/'+id);
        if(path)link(actions,type==='IMG'?'View image':id?'Related PDF':'Read PDF',root+path);
        if(!path&&!id)link(actions,'Find in index',portal);
      }
      results.scrollTop=0;
    }
    const room=readingRoom(dlg,{node,button,link});
    const footer=node('div','pr-sources','',dlg);
    node('span','','Release 01 index · Separate from Kaggle',footer);
    link(footer,'First release article',releaseArticles[0]);
    link(footer,'Follow-up article',releaseArticles[1]);
    link(footer,'Index mirror','https://github.com/DenisSergeevitch/UFO-USA/blob/main/metadata/uap-csv.csv');
    link(footer,'GeoNames','https://www.geonames.org/');
    link(footer,'CC BY 4.0','https://creativecommons.org/licenses/by/4.0/');
    const trails=archiveTrails(dlg,{node,button,link,select});
    function tab(filesOpen,reading=false,explore=false){
      trails.hidden=!explore;
      trailsBtn.setAttribute('aria-pressed',String(explore));
      room.hidden=!reading;
      footer.hidden=gov.hidden=reading||explore;
      greer.setAttribute('aria-pressed',String(reading));
      title.firstElementChild.textContent=explore?'UK records  /  University collections':reading?'Independent archive  /  Steven Greer':'PURSUE   /   RELEASE 01    ·    8 MAY 2026';
      placesHeading.textContent=explore?'Archive trails':reading?'Reading room':filesOpen?'Release index':'Places in the files';
      window.FieldGuide?.add(placesHeading,explore?'trails':reading?'library':filesOpen?'files':'release');
      dlg.setAttribute('aria-label',explore?'Archive trails':reading?'Greer reading room':'PURSUE Release 01');
      cases.hidden=explore||reading||filesOpen;archive.hidden=explore||reading||!filesOpen;
      fileBtn.setAttribute('aria-pressed',String(filesOpen));
      caseBtn.setAttribute('aria-pressed',String(!explore&&!reading&&!filesOpen));
      dlg.scrollTop=0;
      if(filesOpen)search();else if(!reading&&!explore)draw();
    }
    dlg.addEventListener('close',()=>{
      closed=true;cancelAnimationFrame(frame);resizer.disconnect();dlg.remove();
      document.body.classList.remove('pr-open');
      onClose?.();trigger.focus({preventScroll:true});
    });
    document.body.classList.add('pr-open');
    tab(false,false,startTrails);dlg.showModal();show();close.focus({preventScroll:true});
  }
  return {open};
})();
