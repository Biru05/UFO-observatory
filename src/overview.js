/* Interactive Overview. Every comparison is recalculated from the active source.
   The two concentric arcs show proportions, never invented hourly observations. */
const ObservatoryOverview = (()=>{
  function create({el,btn,svg,fmt,pct}){
    function gauge(parent,value,den,reference,caption){
      const ring=el('div','finding-gauge',undefined,parent);
      ring.setAttribute('aria-hidden','true');
      const face=svg('svg',{viewBox:'0 0 168 168'},ring);
      const polar=(r,a)=>[84+r*Math.sin(a),84-r*Math.cos(a)];
      for(let i=0;i<60;i++){
        const a=i*Math.PI/30,[x1,y1]=polar(i%5?79:77,a),[x2,y2]=polar(82,a);
        svg('line',{x1,y1,x2,y2,stroke:i%5?'#9cdaca55':'#b7ead8ac'},face);
      }
      function arc(r,fraction,color){
        svg('circle',{cx:84,cy:84,r,fill:'none',stroke:'#8dccc424','stroke-width':6},face);
        if(!(fraction>0))return;
        svg('circle',{cx:84,cy:84,r,fill:'none',stroke:color,'stroke-width':6,
          pathLength:100,'stroke-dasharray':(100*fraction)+' 100',transform:'rotate(-90 84 84)'},face);
        const [cx,cy]=polar(r,fraction*2*Math.PI);
        svg('circle',{cx,cy,r:3.8,fill:color},face);
      }
      arc(69,den?value/den:0,'#90efd2');
      arc(57,reference,'#f1c689');
      const center=el('div','',undefined,ring);
      el('b','',pct(value,den),center);
      el('span',reference?'':'global-scope',caption,center);
    }
    function story(parent,s,d,reference,series,change){
      const coverage=s.story==='coverage';
      const card=el('section','glass finding',undefined,parent);
      card.setAttribute('aria-label','Explore a finding');
      const top=el('div','finding-top',undefined,card);
      const notes=el('span','tiny','Field notes',top);
      const guide=window.FieldGuide?.add(notes,coverage?'coverage':'evening');
      const items=el('div','finding-tabs',undefined,top);
      for(const [key,label] of [['time','Evening'],['coverage','Coverage']]){
        const pick=btn(label,()=>change('story',key,key),items,'pick-'+key);
        pick.setAttribute('aria-pressed',String((s.story||'time')===key));
      }
      const body=el('div','finding-body',undefined,card);
      const {base,late,n}=d;
      const total=coverage?reference.n:base;
      const count=coverage?reference.missing:late;
      const restore=coverage?s.country!=='All':s.band!=='All hours';
      gauge(body,count,total,coverage?0:4/24,coverage?'All countries':'Evening');
      const text=el('div','finding-copy',undefined,body);
      text.setAttribute('aria-live','polite');
      const h=el('h2','',undefined,text);
      const caption=el('p',coverage?'':'civil-night',undefined,text);
      if(coverage){
        h.textContent=s.country==='Unspecified'?'These reports stay off the globe.':'What does the globe leave out?';
        caption.textContent=total?fmt(count)+' of '+fmt(total)+' reports lack a mapped country. This comparison includes all countries for the selected hours.':'No reports for these hours and dates.';
      }else{
        const peak=peakChange(series);
        const question=peak.leader?'Would '+peak.leader+' still lead without evenings?':'Which reports fall in the evening?';
        const lateOnly=s.band==='20:00–23:59';
        h.textContent=!total?'No reports for these filters':lateOnly?'Only evening reports are selected.':restore?peak.title:question;
        caption.textContent=total?fmt(late)+' of '+fmt(base)+' reports fall between 20:00 and 23:59.'+
          (restore&&!lateOnly?' '+fmt(n)+' remain.':''):'Try another period or clear the filters.';
      }
      const action=el('div','finding-actions',undefined,text);
      const trigger=btn(coverage?(restore?'Show all countries':'Inspect unmapped'):(restore?'Restore all hours':'Exclude evenings'),
        ()=>coverage?change('country',restore?'All':'Unspecified'):change('band',restore?'All hours':'Other hours'),action,'finding-run');
      trigger.disabled=!restore&&(!total||!count);
      if(guide)guide.dataset.action=trigger.disabled?'empty':restore?'restore':'inspect';
      const rail=el('div','finding-foot',undefined,card);
      el('span','metric-key',coverage?'Unmapped reports':'Evening reports',rail);
      if(!coverage)el('span','metric-key second','4 hours · 16.7% of a day',rail);
      else el('span','',fmt(total-count)+' mapped',rail);
      if(restore)el('span','scope-tag',fmt(n)+' selected',rail);
    }
    function mini(parent,values,description,mode){
      const plot=svg('svg',{viewBox:'0 0 94 32',class:'micro-'+mode,role:'img','aria-label':description},parent);
      svg('title',{},plot).textContent=description;
      const max=Math.max(1,...values);
      if(mode==='ratio'){
        for(const [w,color] of [[90,'#a2dcd429'],[values[0]*90,'currentColor']])
          svg('rect',{x:2,y:13,width:w,height:6,rx:3,fill:color},plot);
      }else if(mode==='peak'){
        const step=90/values.length;
        values.forEach((v,i)=>{
          const h=26*v/max;
          svg('rect',{x:2+i*step,y:29-h,width:step*.76,height:h,rx:1,fill:'currentColor',opacity:v===max?1:.38},plot);
        });
      }else{
        const points=values.map((v,i)=>[3+88*i/Math.max(1,values.length-1),29-v/max*25]);
        if(points.length>1){
          svg('polygon',{points:[[3,29],...points,[91,29]].join(' '),fill:'currentColor',opacity:.11},plot);
          svg('polyline',{points:points.join(' '),fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linejoin':'round'},plot);
        }
        svg('circle',{cx:points.at(-1)[0],cy:points.at(-1)[1],r:2.5,fill:'currentColor'},plot);
      }
    }
    function decorate(tiles,d,s){
      const ordered=d3.range(s.from,s.to+1).map(y=>d.years.find(r=>r.year===y)?.count||0);
      if(!d.n)return;
      mini(tiles.children[0],ordered,'Yearly counts from '+s.from+' to '+s.to,'line');
      mini(tiles.children[1],[1-d.missing/d.n],pct(d.n-d.missing,d.n)+' mapped','ratio');
      mini(tiles.children[2],[d.missing/d.n],pct(d.missing,d.n)+' unmapped','ratio');
      if(!s.local)mini(tiles.children[3],ordered,'Yearly counts, peak highlighted','peak');
    }
    function peakChange(series){
      const before=d3.max(series,r=>r.All)||0;
      const after=d3.max(series,r=>r.Other)||0;
      if(!before)return {title:'No reports across any hour.'};
      const best=series.filter(r=>r.All===before),rest=series.filter(r=>r.Other===after);
      const leader=best.length===1?best[0].label:null;
      if(!after)return {leader,title:'No reports remain outside the evening.'};
      const next=rest[0].label;
      const title=rest.length>1?'The peak without evenings is tied.':!leader?next+' leads after an all-hours tie.':
        leader===next?leader+' still leads.':'The peak shifts from '+leader+' to '+next+'.';
      return {leader,title,detail:fmt(before)+' at the all-hours peak · '+fmt(after)+' at the peak without evenings.'};
    }
    function compare(parent,series){
      const peak=peakChange(series);
      const strip=el('div','peak-note',undefined,parent);
      el('b','',peak.title,strip);
      if(peak.detail)el('span','',peak.detail,strip);
    }
    function split(parent,parts,totals){
      const chart=el('div','period-shares',undefined,parent);
      const shares=parts.map((n,i)=>n/totals[i]);
      const delta=(shares[1]-shares[0])*100;
      for(const [i,value] of shares.entries()){
        const line=el('div','period-share',undefined,chart);
        el('span','',i?'07–13':'00–06',line);
        const rail=el('span','share-track',undefined,line);
        el('i','',undefined,rail).style.width=(value*100/.25)+'%';
        el('span','',pct(parts[i],totals[i]),line);
      }
      el('span','share-diff', (delta>0?'+':'')+delta.toFixed(2)+' pp',chart);
    }
    function shapeBaseline(p,current,all,n,total){
      el('p','compare-note','Share of filtered records compared with the entire sample. Differences are in percentage points.',p);
      if(!n){el('p','notice','No matching records.',p);return}
      for(const r of all){
        const row=el('div','baseline-row',undefined,p);
        const value=(current.find(a=>a.Shape===r.Shape)?.Reports||0)/n;
        const ref=r.Reports/total;
        const diff=100*(value-ref);
        el('span','',r.Shape,row);
        const rail=el('span','share-track',undefined,row);
        el('i','',undefined,rail).style.width=value*100+'%';
        el('b','',undefined,rail).style.left=ref*100+'%';
        el('span','',pct(value,1)+' vs '+pct(ref,1),row);
        el('span','share-diff',(diff>0?'+':'')+diff.toFixed(1)+' pp',row);
      }
    }
    return {story,decorate,compare,split,shapeBaseline};
  }
  return {create};
})();
