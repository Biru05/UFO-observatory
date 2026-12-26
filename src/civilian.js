/* The public adapter holds statistical results only. The local adapter reads an
   authorised CSV entirely in memory. Neither enters the Kaggle query cache. */
const CivilianExplorer = (()=>{
  const codeNames = new Map(Object.entries({us:'USA',ca:'Canada',gb:'UK',de:'Germany',in:'India',br:'Brazil',cn:'China',au:'Australia'}));
  const unplaced = 'Unspecified';
  const day = 'All hours', evening='20:00–23:59', other='Other hours';

  function parseCSV(text){
    const parsed=d3.csvParse(text.replace(/^\uFEFF/,''));
    const keys=parsed.columns.map(k=>k.trim().toLowerCase());
    const required=['datetime','country','shape','city','state','duration (seconds)'];
    if(!required.every(k=>keys.includes(k))||new Set(keys).size!==keys.length)
      throw Error('Use a scrubbed CSV with datetime, country, shape, city, state and duration (seconds).');
    const fields=Object.fromEntries(parsed.columns.map((key,i)=>[keys[i],key]));
    const rows=[];
    let invalid=0,midnight=0,otherCodes=0;
    for(const [i,item] of parsed.entries()){
      const get=k=>(item[fields[k]]||'').trim();
      const match=get('datetime').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})$/);
      if(!match){invalid++;continue}
      const [,m,d,y,h,min]=match.map(Number);
      const date=[y,String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
      if(y<1800||y>new Date().getFullYear()||m<1||m>12||d<1||d>31||
        new Date(Date.UTC(y,m-1,d)).toISOString().slice(0,10)!==date||
        h>24||min>59||(h===24&&min!==0)){invalid++;continue}
      if(h===24)midnight++;
      const code=get('country').toLowerCase();
      if(code&&!codeNames.has(code))otherCodes++;
      const raw=get('duration (seconds)');
      const duration=/^(?:\d+\.?\d*|\.\d+)$/.test(raw)&&Number.isFinite(+raw)&&+raw>0?+raw:null;
      const shape=get('shape').toLowerCase();
      // These optional fields are only for grouping locations on this device.
      const coord=(key,limit)=>{
        const raw=get(key);
        if(!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(raw)||Math.abs(+raw)>limit)return null;
        return +raw;
      };
      const lat=coord('latitude',90),lon=coord('longitude',180);
      rows.push({lat,lon,id:i+1,year:y,date,time:match[4].padStart(2,'0')+':'+match[5],
        location:codeNames.get(code)||unplaced,code,city:get('city'),state:get('state'),
        shape:shape?shape[0].toUpperCase()+shape.slice(1):unplaced,duration,
        count:1,late:+(h>=20&&h<24)});
    }
    if(!rows.length)throw Error('No valid reports. Expected M/D/YYYY HH:MM in the datetime column.');
    rows.sort((a,b)=>b.date.localeCompare(a.date)||b.time.localeCompare(a.time)||a.id-b.id);
    return {rows,invalid,midnight,otherCodes};
  }

  function publicData(summary){
    const rows=[];
    for(const [year,pairs] of Object.entries(summary.annual)){
      pairs.forEach(([count,late],i)=>{
        if(!Number.isInteger(count)||!Number.isInteger(late)||late<0||late>count)
          throw Error('Invalid annual summary');
        rows.push({year:+year,date:year,location:summary.countries[i],count,late});
      });
    }
    if(d3.sum(rows,r=>r.count)!==d3.sum(summary.totals))throw Error('Inconsistent annual totals');
    return {rows};
  }
  function source(data,local){
    const years=d3.extent(data.rows,r=>r.year);
    return {...data,local,years,from:years[0],to:years[1],country:'All',shape:'All',band:day,page:0};
  }
  function calculate(s){
    const selected=[],byYear=new Map(),byCountry=new Map();
    let n=0,base=0,late=0;
    for(const r of s.rows){
      if(r.year<s.from||r.year>s.to||(s.country!=='All'&&s.country!==r.location)||
         (s.shape!=='All'&&s.shape!==r.shape))continue;
      const count=s.band===day?r.count:s.band===evening?r.late:r.count-r.late;
      const year=byYear.get(r.year)||{year:r.year,all:0,late:0,count:0,missing:0};
      year.all+=r.count;year.late+=r.late;year.count+=count;
      if(r.location===unplaced)year.missing+=count;
      byYear.set(r.year,year);
      base+=r.count;late+=r.late;
      if(!count)continue;
      n+=count;
      selected.push(s.local?r:{...r,count});
      byCountry.set(r.location,(byCountry.get(r.location)||0)+count);
    }
    const years=[...byYear.values()].sort((a,b)=>b.year-a.year);
    const missing=byCountry.get(unplaced)||0;
    byCountry.delete(unplaced);
    const counts=Array.from(byCountry,([name,count])=>({name,count}));
    return {selected,years,n,base,late,counts,missing};
  }

  function create(ui){
    const {S,el,svg,btn,fmt,pct,icon,kpi,signature,modal,panel,line,expandable,releaseBanner,
      area,view,status,draw,scene,stamp,attribution}=ui;
    const baseline=source(publicData(CivilianSummary),false);
    let local=null,active=baseline,version=0;
    const row=el('div','origin-bar',undefined,area);
    const tabs=el('div','origin-tabs',undefined,row);
    tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Data source');
    const nu=btn('NUFORC',()=>choose('public'),tabs);
    const sample=btn('Kaggle sample',()=>choose('sample'),tabs);
    const own=btn('Local CSV',()=>choose('local'),tabs);
    const file=el('input','',undefined,row);file.type='file';file.accept='.csv,text/csv';file.hidden=true;
    file.setAttribute('aria-label','Authorised NUFORC CSV');
    const actions=el('div','origin-actions',undefined,row);
    const info=btn('About this data',about,actions,'origin-info');
    info.setAttribute('aria-label','About this data');
    const load=btn('Open CSV',()=>file.click(),actions,'origin-open');
    load.title='Open an authorised NUFORC-format file on this device';
    load.setAttribute('aria-describedby','csv-purpose');
    const purpose=el('span','',load.title,actions);purpose.id='csv-purpose';purpose.hidden=true;
    const remove=btn('Forget CSV',()=>{
      version++;local=null;file.value='';choose('public');
    },actions);
    const foldFilters=btn('',()=>{
      foldFilters.setAttribute('aria-expanded',String(foldFilters.getAttribute('aria-expanded')!=='true'));
    },area,'filter-summary');
    foldFilters.setAttribute('aria-expanded','false');
    foldFilters.setAttribute('aria-controls','civil-controls');
    const filters=el('section','glass civil-filters',undefined,area);
    filters.id='civil-controls';
    filters.setAttribute('aria-label','Reporting filters');
    let mounted=null;
    function choose(id){
      if(id==='local'&&!local)return;
      version++;
      S.source=id;
      active=id==='local'?local:baseline;
      ui.change();
    }
    file.onchange=async()=>{
      const f=file.files[0];if(!f)return;
      const request=++version;
      file.value='';
      try{
        if(f.size>40*1024*1024)throw Error('Choose a file under 40 MiB.');
        status.textContent='Reading a local file on this device…';
        const text=await f.text();
        if(request!==version)return;
        const next=source(parseCSV(text),true);
        await EarthAtlas.screenLocations(next.rows);
        if(request!==version)return;
        local=next;
        choose('local');
      }catch(error){
        if(request===version)status.textContent='File not applied. '+error.message;
      }
    };
    function about(){
      modal(active.local?'Local report file':'Where do the figures come from?',p=>{
        const note=t=>el('p','origin-copy',t,p);
        if(active.local){
          note(fmt(active.rows.length)+' valid rows from the selected file. '+fmt(active.invalid)+' excluded for invalid dates or times. Each row is counted independently.');
          note(fmt(active.otherCodes)+' unsupported country codes grouped with blanks. '+fmt(active.midnight)+' entries marked 24:00 stay on their recorded date and count outside the evening window.');
          note('Median duration uses only positive numeric seconds. Row numbers follow the original file, starting at 1. City and state are recorded labels. Optional latitude and longitude columns enable grouped city views in Atlas. Coordinates stay on this device. City mapping omits missing or invalid locations, zero pairs and coordinates over 100 km from every matching city in the same country. Unmatched names remain unverified. The archive lists each result.');
        }else{
          note('The National UFO Reporting Center collects civilian reports. A report does not establish the identity of an object. Reporting patterns can reflect population, awareness and access.');
          note('These statistical summaries cover 62,566 reports dated 2000–2013 from the same 80,332-row historical snapshot used by Signal Lab. This window excludes earlier sparse years and partial 2014. Signal Lab’s holiday comparison uses only the US subset.');
          note('We group by recorded year and country code. The globe shows five coded countries. The 7,156 reports without a country remain in totals and can be inspected separately. Evening means 20:00–23:59 as recorded. No time-zone conversion is applied. A 24:00 entry stays on its original date outside that window.');
          note('The Archive shows annual summaries here. Open an authorised CSV to browse individual rows. Kaggle, PURSUE and the Greer catalogue are separate collections.');
        }
        note('Open CSV accepts an authorised scrubbed-format file with datetime (M/D/YYYY HH:MM), country, city, state, shape and duration (seconds). Local country markers support US, CA, GB, AU, DE, IN, BR and CN. City markers use separate location checks. Data stays in this page until forgotten or reloaded. No report text is published.');
        for(const [label,url] of [['NUFORC reporting centre','https://nuforc.org/'],['Terms of use','https://nuforc.org/terms/']]){
          const a=el('a','civil-link',label+' ↗',p);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
        }
      });
    }
    function sync(){
      area.hidden=S.page==='Classifications';
      own.hidden=!local;
      remove.hidden=!local;
      info.hidden=S.source==='sample';
      load.textContent=local?'Replace CSV':'Open CSV';
      for(const [node,id] of [[nu,'public'],[sample,'sample'],[own,'local']])
        node.setAttribute('aria-pressed',String(S.source===id));
      filters.hidden=S.source==='sample';
      foldFilters.hidden=filters.hidden;
      if(filters.hidden){filters.replaceChildren();mounted=null}
      else if(mounted!==active){build();mounted=active}
    }
    function build(){
      filters.replaceChildren();
      const s=active;
      function update(){s.page=0;draw()}
      function select(name,values,initial,fn){
        const label=el('label','',name,filters);
        const input=el('select','',undefined,label);input.setAttribute('aria-label',name);
        for(const v of values)el('option','',String(v),input);
        input.value=initial;input.onchange=()=>{fn(input.value);update()};
        return input;
      }
      const unique=k=>Array.from(new Set(s.rows.map(r=>r[k]))).sort();
      select('Country',['All',...unique('location')],s.country,v=>s.country=v);
      if(s.local)select('Shape',['All',...unique('shape')],s.shape,v=>s.shape=v);
      select('Recorded time',[day,evening,other],s.band,v=>s.band=v);
      if(!s.local){
        const periods={'2000–2013':[2000,2013],'2000–2006':[2000,2006],'2007–2013':[2007,2013]};
        select('Period',Object.keys(periods),s.from+'–'+s.to,v=>[s.from,s.to]=periods[v]);
      }else{
        const years=d3.range(s.years[0],s.years[1]+1);
        const from=select('From',years,s.from,v=>{s.from=+v;if(s.to<s.from)to.value=s.to=s.from});
        const to=select('To',years,s.to,v=>{s.to=+v;if(s.to<s.from)from.value=s.from=s.to});
      }
      const reset=btn('Reset filters',()=>{
        Object.assign(s,{country:'All',shape:'All',band:day,from:s.years[0],to:s.years[1]});
        build();update();filters.querySelector('button').focus({preventScroll:true});
      },filters,'reset');
      icon(reset,'Reset');
    }
    function geo(p,s,d){
      const scope={from:s.from,to:s.to,shape:s.shape,evidence:'All',country:s.country,
        label:(s.local?'Local CSV':'NUFORC')+' · '+s.band,
        note:fmt(d.n-d.missing)+' mapped · '+fmt(d.missing)+' without a mapped country. Markers represent countries only.'};
      const controller=ObservatoryEarth.create({parent:p,counts:d.counts,scope,rows:d.selected,
        motion:S.motion,el,svg,btn,icon,onFilter:name=>{
          s.country=name;s.page=0;build();draw();
        },onExpand:open=>scene.setVisible(!open&&!ui.folded()&&S.page==='Overview')});
      S.globes.add(controller);
    }
    function periodsFor(s,years){
        // Build a full period spine, including zero-count months in local files.
        const monthly=s.from===s.to;
        const periods=monthly?d3.range(1,13):d3.range(s.from,s.to+1);
        const series=periods.map(Period=>({Period,Reports:0,All:0,Other:0,
          label:monthly?['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Period-1]:String(Period)}));
        if(monthly){
          for(const row of s.rows){
            if(row.year!==s.from||(s.country!=='All'&&s.country!==row.location)||(s.shape!=='All'&&s.shape!==row.shape))continue;
            const bin=series[+row.date.slice(5,7)-1];
            bin.All++;bin.Other+=1-row.late;
          }
        }else{
          for(const r of years){
            const bin=series[r.year-s.from];
            bin.All=r.all;bin.Other=r.all-r.late;
          }
        }
        series.forEach(bin=>bin.Reports=s.band===day?bin.All:s.band===other?bin.Other:bin.All-bin.Other);
        return series;
    }
    function render(){
      const s=active,d=calculate(s);
      const {n,late,base,years,missing,selected}=d;
      const range=s.from===s.to?String(s.from):s.from+'–'+s.to;
      const archive=S.page==='Archive';
      foldFilters.hidden=s.local||archive;
      foldFilters.replaceChildren();
      el('span','',[s.country==='All'?'All countries':s.country,s.band,range].join(' · '),foldFilters);
      el('b','','Filters',foldFilters);
      const title=s.local?'Local reports':'NUFORC';
      ui.kicker.textContent=title+'  /  '+range;
      if(archive){
        ui.heading.textContent=s.local?'Report ':'Annual ';
        el('em','','archive',ui.heading);
        ui.summary.textContent=s.local?'Local rows only · Newest first':'Annual counts by recorded year. Open a local CSV for individual rows.';
      }else ui.summary.textContent=s.local?'Exploring a private CSV on this device.':'Civilian reports by time and country. The objects remain unverified.';
      attribution.textContent=s.local?'Local file · '+fmt(s.rows.length)+' valid rows · '+fmt(s.invalid)+' excluded':'NUFORC · Historical summary · 2000–2013';
      stamp.textContent='Selected · '+range+' · '+s.band;
      const series=archive?null:periodsFor(s,years);
      const stage=archive?view:el('div','investigation',undefined,view);
      if(!archive){
        const reference=s.story==='coverage'&&s.country!=='All'?calculate({...s,country:'All'}):d;
        ui.overviewUI.story(stage,s,d,reference,series,(key,v,focus)=>{
          s[key]=v;
          if(key!=='story'){s.page=0;build()}
          draw();
          view.querySelector(focus?'.pick-'+focus:'.finding-run')?.focus({preventScroll:true});
        });
      }
      const ks=el('section','kpis',undefined,stage);
      kpi(ks,'REPORTS',fmt(n),s.band+' · '+range);
      kpi(ks,'MAPPED',fmt(n-missing),pct(n-missing,n)+' with a country marker');
      kpi(ks,'UNMAPPED',fmt(missing),'Missing or unsupported country');
      if(s.local){
        const durations=selected.filter(r=>r.duration!=null);
        const median=d3.median(durations,r=>r.duration);
        kpi(ks,'MEDIAN DURATION',median==null?'—':median<60?+median.toFixed(2)+' sec':+(median/60).toFixed(1)+' min',fmt(durations.length)+' usable durations');
      }else{
        const peak=d3.greatest(years,r=>r.count);
        const tied=n&&years.filter(r=>r.count===peak.count).length>1;
        kpi(ks,'PEAK YEAR',n?(tied?'Tie':String(peak.year)):'—',n?fmt(peak.count)+(tied?' reports each':' reports'):'No matching reports');
      }
      if(!archive)ui.overviewUI.decorate(ks,d,s);
      if(!n)el('p','notice','No matching reports. Reset filters to see the full selection.',view);
      const layout=el('div',archive?'archive-layout':'grid primary civil-grid',undefined,view);
      const left=panel(archive?(s.local?'Matching reports':'Reports by year'):'Reporting timeline',archive?(s.local?'Original row numbers · local file':'Evening share uses all hours'):(s.from===s.to?'Reports by month':'Reports by year'),layout);
      if(archive)table(left.p,s,d);
      else{
        const comparison={primary:s.band===other?'Without evenings':s.band,name:s.band===day?'Without evenings':'All hours',
          values:series.map(bin=>s.band===day?bin.Other:bin.All)};
        const renderLine=p=>{
          line(p,series,s,comparison);
          if(s.band===evening){
            const note=el('div','peak-note',undefined,p);
            el('b','',pct(late,base)+' in the evening',note);
            el('span','',fmt(late)+' out of '+fmt(base)+' across all hours',note);
          }else ui.overviewUI.compare(p,series);
        };
        const expand=btn('',()=>modal('Reporting timeline',renderLine),left.hdr,'expand');
        expand.setAttribute('aria-label','Expand reporting timeline');icon(expand,'Expand');
        renderLine(left.p);
      }
      if(d.counts.length)expandable('Country coverage','Drag to rotate · Select a country',p=>geo(p,s,d),[],layout);
      else{
        const gap=panel('Country coverage','No mapped reports',layout);
        el('p','origin-copy','Without a supported country code, a report stays in the timeline and archive. Choose another country or reset filters to restore Earth.',gap.p);
      }
      if(!archive){releaseBanner();if(!s.local)leaders();else localShapes(d)}
    }
    function table(parent,s,d){
      parent.classList.add('archive-records');
      const records=s.local?d.selected:d.years;
      const nav=el('div','archive-navigation',undefined,parent);
      nav.hidden=!s.local||records.length<=40;
      const prev=btn('← Previous',()=>{s.page--;fill();wrap.focus()},nav,'archive-page');
      const label=el('span','tiny','',nav);
      label.setAttribute('aria-live','polite');
      const next=btn('Next →',()=>{s.page++;fill();wrap.focus()},nav,'archive-page');
      const wrap=el('div','table-wrap',undefined,parent);
      wrap.tabIndex=0;wrap.setAttribute('role','region');
      wrap.setAttribute('aria-label',s.local?'Local records and city checks':'Annual totals by year');
      const table=el('table','',undefined,wrap);
      table.setAttribute('aria-label',s.local?'Local report archive':'Annual report totals');
      const cols=s.local?['Row','Date and time','City / region','Country','Shape','Seconds','City check']:
        ['Year','Selected','Mapped','Unmapped','All hours','Evening %'];
      const tr=el('tr','',undefined,el('thead','',undefined,table));
      cols.forEach(k=>el('th','',k,tr).scope='col');
      const tbody=el('tbody','',undefined,table);
      function fill(){
        const start=s.page*40;
        prev.disabled=!start;next.disabled=start+40>=records.length;
        label.textContent='Page '+(s.page+1)+' / '+Math.ceil(records.length/40);
        tbody.replaceChildren();wrap.scrollTop=0;
        for(const r of records.slice(start,start+40)){
          const cells=s.local?[r.id,r.date+' '+r.time,[r.city,r.state].filter(Boolean).join(', ')||'—',
            r.code.toUpperCase()||'—',r.shape,r.duration??'—',r.cityCheck]:[r.year,fmt(r.count),fmt(r.count-r.missing),
            fmt(r.missing),fmt(r.all),pct(r.late,r.all)];
          const tr=el('tr','',undefined,tbody);
          cells.forEach((v,i)=>el('td','',String(v),tr).dataset.label=cols[i]);
        }
      }
      fill();
      el('p','notice',s.local?'A dash indicates missing or unusable data. Each row is one report.':'Selected counts follow all filters. Evening % compares 20:00–23:59 with all hours for that country and year.',parent);
    }
    function leaders(){
      const {leaders,totals}=CivilianSummary;
      const {p}=panel('How did shape descriptions change?','Five leading labels · Fixed comparison across all countries and hours',view);
      p.classList.add('shape-story');
      el('p','compare-note','Compare shares in 2000–06 and 2007–13. Each bar uses a 0–25% scale. Changes are shown in percentage points (pp).',p);
      const cards=el('div','cards',undefined,p);
      for(const [name,pair] of Object.entries(leaders)){
        const count=d3.sum(pair),base=d3.sum(totals);
        const button=btn('',()=>modal(name+' · Change in share',body=>{
          signature(name,body);
          el('p','origin-copy','Share of all reports in each seven-year window, across every country and hour. The illustration represents a label, not a reconstruction.',body);
          pair.forEach((n,i)=>{
            el('strong','',(i?'2007–2013':'2000–2006')+' · '+pct(n,totals[i]),body);
            el('p','origin-copy',fmt(n)+' of '+fmt(totals[i])+' reports',body);
          });
          const diff=100*(pair[1]/totals[1]-pair[0]/totals[0]);
          el('p','ref',(diff>0?'+':'')+diff.toFixed(2)+' percentage points',body);
        }),cards,'glass shape-card');
        signature(name,button);el('h3','',name,button);el('strong','',fmt(count),button);
        el('p','',pct(count,base)+' of '+fmt(base),button);ui.overviewUI.split(button,pair,totals);el('span','tiny','Compare periods →',button);
      }
    }
    function localShapes(d){
      const {p}=panel('Reported shapes','Filter this local selection',view);
      const list=el('div','local-shapes',undefined,p);
      for(const [name,n] of d3.rollups(d.selected,v=>v.length,r=>r.shape).sort((a,b)=>b[1]-a[1])){
        const b=btn('',()=>{active.shape=active.shape===name?'All':name;active.page=0;build();draw()},list);
        b.setAttribute('aria-pressed',String(active.shape===name));
        el('span','',name,b);el('strong','',fmt(n),b);
        b.style.setProperty('--share',100*n/d.n+'%');
      }
    }
    function atlasScope(){
      const {country,shape,band,from,to}=active;
      const data=calculate(active);
      return {...data,local:active.local,source:active.local?'Local CSV':'NUFORC',
        scope:[from===to?from:from+'–'+to,country==='All'?'All countries':country,band,active.local&&shape!=='All'?shape:null].filter(Boolean).join(' · '),
        filter(name){active.country=name;active.page=0;build();draw()}
      };
    }
    return {sync,render,atlasScope};
  }
  return {create};
})();
