(function(){'use strict';
const root=document.getElementById('app'),NS='http://www.w3.org/2000/svg';
const S={page:'Overview',shape:'All',country:'All',evidence:'All',from:1900,to:2024,ds:null,version:0,cache:{},modal:null};
S.globes=new Set();S.motion=!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);document.body.classList.toggle('motion-off',!S.motion);
const shapes=['Triangle','Disc','Orb','Cylinder','Unknown'];
const countries=['Australia','Brazil','Canada','China','Germany','India','UK','USA'];
const refs=[['Tetra','CLASS I','Triangular silhouette. Visual reference from the classification overview.','2VN3omlVqxk'],['Tic Tac','CLASS II','Cylindrical silhouette. A visual reference; the CSV does not assign Skywatcher classes.','3IBIJk2Pirk'],['Blob','CLASS III','Irregular outline shown in the classification overview.','2VN3omlVqxk'],['Beam','CLASS IV','Circular outline shown in the classification overview.','2VN3omlVqxk'],['Manta Ray','CLASS V','Swept, non-linear silhouette from the linked reference.','735HfB84O54'],['Bright Star','CLASS VI','Nested geometric outline shown in the classification overview.','2VN3omlVqxk'],['Jellyfish','CLASS VII','Dome and trailing strands from the linked reference.','aPYUrXe8kzk']];
function el(tag,cls,txt,parent){let n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;if(parent)parent.append(n);return n}
function svg(tag,attrs,parent){let n=document.createElementNS(NS,tag);Object.entries(attrs||{}).forEach(([k,v])=>n.setAttribute(k,v));if(parent)parent.append(n);return n}
function txt(g,x,y,t,attrs={}){let n=svg('text',{x,y,...attrs},g);n.textContent=t;return n}
function btn(t,fn,p,cls=''){let n=el('button',cls,t,p);n.type='button';n.onclick=fn;return n}
function fmt(n){return Number(n||0).toLocaleString('en-US',{maximumFractionDigits:0})}
function pct(n,d){return d?((n/d)*100).toFixed(1)+'%':'—'}
function extractData(r){if(!r||!Array.isArray(r.data))throw Error('Tableau did not return a data array.');return r.data}
function value(r,k){let v=r[k];return v&&typeof v==='object'&&'value'in v?v.value:v}
function num(r,k){return Number(value(r,k)||0)}
function signature(kind,p){let outer=svg('svg',{viewBox:'0 0 180 120',class:'sig sig-'+kind.toLowerCase().replace(/ /g,'-'),'aria-hidden':'true'},p);let g=svg('g',{class:'craft'},outer);let a={fill:'none',stroke:'currentColor','stroke-width':2,'stroke-linejoin':'round','stroke-linecap':'round'};
let path=d=>svg('path',{d,...a},g);
if(['Triangle','Tetra'].includes(kind)){path('M90 18 L142 101 L38 101 Z M90 18 L90 77 L142 101 M90 77 L38 101')}
else if(kind==='Cylinder'||kind==='Tic Tac'){svg('rect',{x:32,y:40,width:116,height:43,rx:22,transform:'rotate(-24 90 60)',...a},g);path('M49 63 Q70 73 61 92')}
else if(kind==='Disc'){svg('ellipse',{cx:90,cy:67,rx:66,ry:20,...a},g);path('M59 51 Q90 5 121 51 M25 67 Q90 97 155 67');svg('ellipse',{cx:90,cy:67,rx:34,ry:8,...a,opacity:.4},g)}
else if(kind==='Orb'||kind==='Beam'){svg('circle',{cx:90,cy:60,r:36,...a},g);svg('circle',{cx:90,cy:60,r:46,...a,opacity:.3},g);path('M53 60 Q65 30 90 24')}
else if(kind==='Jellyfish'){path('M53 48 A37 34 0 0 1 127 48 M60 48 L60 85 Q65 92 69 85 L69 50 M79 50 L79 106 Q84 113 88 106 L88 50 M98 50 L98 95 Q103 102 107 95 L107 50 M117 48 L117 77')}
else if(kind==='Manta Ray'){path('M24 60 Q58 38 82 31 Q98 56 151 49 Q155 67 113 70 Q99 100 85 82 Q50 83 24 60 Z')}
else if(kind==='Blob'||kind==='Bright Star'){path('M90 18 Q112 8 125 35 Q148 42 133 69 Q141 91 111 96 Q92 116 72 96 Q42 99 43 73 Q23 54 49 34 Q63 12 90 18 Z');if(kind==='Bright Star')path('M58 40 L120 42 L91 89 Z M58 40 L91 59 L120 42 M91 59 L91 89')}
else {path('M62 39 Q64 14 93 17 Q129 18 126 46 Q125 62 95 69 L95 80');svg('circle',{cx:95,cy:99,r:2,...a},g)}return outer}
const shell=el('main','shell',undefined,root);
const head=el('header','masthead',undefined,shell);
el('div','brand','UFO Observatory',head);
const icons={
 Overview:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 Classifications:'M12 2l5 8H7z M3 14h7v7H3z M21 17.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 Archive:'M3 4h18v4H3z M5 8v12h14V8 M10 12h4',
 Lab:'M9 3h6 M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3 M8 14h8',
 Reports:'M2 12h5l3-8 4 16 3-8h5',
 Evidence:'M12 2l8 3v7q0 6-8 10-8-4-8-10V5z M8 12l3 3 5-6',
 Score:'M4 18a10 10 0 1 1 16 0 M12 14l5-5 M11 14a1 1 0 1 0 2 0 1 1 0 1 0-2 0',
 Duration:'M12 2a10 10 0 1 0 .01 0 M12 6v6l4 2',
 Expand:'M4 10V4h6 M14 4h6v6 M20 14v6h-6 M10 20H4v-6',
 Reset:'M3 5v6h6 M3 11a9 9 0 1 1 2 7'
};
function icon(target,kind){
 const node=svg('svg',{viewBox:'0 0 24 24',class:'icon','aria-hidden':'true'},target);
 svg('path',{d:icons[kind]},node);
 target.prepend(node);
}
let motionButton=btn(S.motion?'Motion: On':'Motion: Off',()=>{S.motion=!S.motion;document.body.classList.toggle('motion-off',!S.motion);motionButton.textContent=S.motion?'Motion: On':'Motion: Off';motionButton.setAttribute('aria-pressed',String(S.motion));S.globes.forEach(g=>g.setMotion(S.motion))},head,'motion-toggle');motionButton.setAttribute('aria-pressed',String(S.motion));motionButton.setAttribute('aria-label','Animate UFO shapes and globes');
let nav=el('nav','nav',undefined,head);nav.setAttribute('aria-label','Main sections');['Overview','Classifications','Archive'].forEach(page=>{
 const tab=btn(page,()=>{S.page=page;draw()},nav);
 icon(tab,page);
});
const labLink=el('a','signal-link','Signal Lab',nav);
labLink.href='./Signal-Lab.html';
icon(labLink,'Lab');
const hero=el('section','hero',undefined,shell);
const intro=el('div','intro',undefined,hero);
const kicker=el('div','eyebrow',undefined,intro);
const heading=el('h1','',undefined,intro);
const summary=el('p','sub',undefined,intro);
const art=el('div','hero-art',undefined,hero);
art.setAttribute('aria-hidden','true');
drawDisc(art);

function drawDisc(parent){
 const canvas=el('canvas','sky-disc',undefined,parent);
 canvas.width=1440;
 canvas.height=480;
 const ctx=canvas.getContext('2d');
 ctx.scale(2,2);
 ctx.translate(373,121);
 const tau=Math.PI*2;
 function oval(x,y,w,h,stroke,fill,width=1){
  ctx.beginPath();
  ctx.ellipse(x,y,w,h,0,0,tau);
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
 }
 function glow(x,y,r,color){
  const light=ctx.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,color);
  light.addColorStop(1,'transparent');
  oval(x,y,r,r,null,light);
 }
 glow(0,-8,200,'#86ffdd65');
 for(const angle of [-.19,.14]){
  ctx.save();
  ctx.rotate(angle);
  oval(0,0,305,77,'#c4ffed38');
  oval(0,0,256,67,'#afffe429');
  for(const t of [.42,2.9,4.66]){
   const x=305*Math.cos(t),y=77*Math.sin(t);
   glow(x,y,12,'#b4ffe6a0');
   oval(x,y,2,2,null,'#f6e3b6');
  }
  ctx.restore();
 }
 for(let i=0;i<200;i++){
  const angle=i*tau/200;
  const length=i%10?3:9;
  ctx.strokeStyle=i%10?'#ccfcea40':'#c3ffead0';
  ctx.beginPath();
  ctx.moveTo(194*Math.cos(angle),107*Math.sin(angle));
  ctx.lineTo((194+length)*Math.cos(angle),(107+length)*Math.sin(angle));
  ctx.stroke();
 }
 ctx.rotate(-.115);
 // Reflect the sky and warm rim lights across the curved hull.
 const metal=ctx.createLinearGradient(-144,0,144,0);
 ['#81c4b5','#d7fff4','#62988c','#184140','#498978','#b4f9dc'].forEach((c,i)=>metal.addColorStop(i/5,c));
 const dome=ctx.createRadialGradient(-28,-43,2,0,-22,74);
 dome.addColorStop(0,'#a4e8da');
 dome.addColorStop(.42,'#376f6a');
 dome.addColorStop(1,'#0c222b');
 oval(0,6,148,39,'#cefdee',metal,1.4);
 oval(0,8,144,35,'#093230','#12333a',2);
 oval(0,8,133,30,'#d5fff8',null,1.1);
 oval(0,13,103,27,'#8ae1c7','#1c3c3d');
 for(let i=0;i<52;i++){
  const a=i*tau/52;
  oval(121*Math.cos(a),9+29*Math.sin(a),2.3,1.2,null,i%3?'#92cec4':'#fff0c1');
 }
 oval(0,16,74,24,'#c6fae8',dome);
 oval(0,23,57,18,'#619794','#0c2d31');
 for(let i=0;i<5;i++)oval(0,26,48-i*6,13-i*1.6,'#96e9d288');
 oval(0,29,24,6,'#c3fbe7','#b5fbe0');
 ctx.save();
 ctx.scale(1,.35);
 glow(0,85,78,'#a1ffde');
 ctx.restore();
 ctx.beginPath();
 ctx.moveTo(-148,5);
 ctx.bezierCurveTo(-140,-7,-86,-24,-68,-26);
 ctx.bezierCurveTo(-38,-77,34,-77,68,-26);
 ctx.bezierCurveTo(105,-18,143,-6,148,5);
 ctx.bezierCurveTo(115,36,-115,36,-148,5);
 ctx.fillStyle=dome;
 ctx.fill();
 ctx.strokeStyle=metal;
 ctx.lineWidth=1.7;
 ctx.stroke();
 for(let i=-6;i<=6;i++){
  ctx.beginPath();
  ctx.moveTo(11*i,-26);
  ctx.quadraticCurveTo(7*i,-57,2*i,-58);
  ctx.strokeStyle='#c1ffec61';
  ctx.lineWidth=.7;
  ctx.stroke();
 }
 for(let i=0;i<8;i++){
  const radius=69+i*10;
  ctx.beginPath();
  ctx.ellipse(0,-26+i*4,radius,11+i*1.6,0,0,Math.PI);
  ctx.strokeStyle=i===0?'#e1fff0':'#b2fbe6a0';
  ctx.stroke();
 }
 for(let i=-7;i<=7;i++){
  const x=18*i,y=14-x*x*.0008;
  glow(x,y,10,'#ffe8ac88');
  oval(x,y,3,1.4,null,'#fff0c3');
 }
}
function pageHeading(){
 const overview=S.page==='Overview',gallery=S.page==='Classifications';
 hero.classList.toggle('compact',!overview);
 filters.hidden=gallery;
 art.hidden=!overview;
 kicker.textContent=gallery?'Skywatcher reference gallery':'Sightings explorer  /  '+(S.from===S.to?S.from:S.from+'–'+S.to);
 heading.textContent=overview?'Patterns in the ':gallery?'Visual ':'Sighting ';
 el('em','',overview?'unexplained.':gallery?'classifications':'archive',heading);
 summary.textContent=overview?'Explore reported sightings by time, place and shape.':
  gallery?'These seven video references use a different classification system from the five shapes in the dataset.':
  'Use the filters or choose a country on the globe to narrow the list.';
}
let filters=el('section','glass filters',undefined,shell);filters.setAttribute('aria-label','Filter sightings');
function select(label,prop,opts){let l=el('label','',label,filters),s=el('select','',undefined,l);opts.forEach(v=>{let o=el('option','',v,s);o.value=v});s.value=S[prop];s.onchange=()=>{S[prop]=s.value;refresh()};return s}
const controls={};controls.country=select('Country','country',['All',...countries]);controls.shape=select('Shape','shape',['All',...shapes]);controls.evidence=select('Evidence','evidence',['All','Yes','No']);
['from','to'].forEach((k,i)=>{let l=el('label','',i?'To':'From',filters),n=el('input','',undefined,l);n.type='number';n.min='1900';n.max='2024';n.value=S[k];n.setAttribute('aria-label',i?'End year':'Start year');controls[k]=n;n.onchange=()=>{let v=Number(n.value);if(!Number.isInteger(v)||v<1900||v>2024||(k==='from'&&v>S.to)||(k==='to'&&v<S.from)){n.value=S[k];status.textContent='Choose years between 1900 and 2024, with start before end.';return}S[k]=v;refresh()}});
icon(btn('Reset filters',()=>{S.archivePosition=null;Object.assign(S,{country:'All',shape:'All',evidence:'All',from:1900,to:2024});Object.keys(controls).forEach(k=>controls[k].value=S[k]);refresh()},filters,'reset'),'Reset');
let status=el('div','status','Loading the dataset…',shell);status.setAttribute('role','status');status.setAttribute('aria-live','polite');let view=el('div','',undefined,shell);let foot=el('footer','',undefined,shell);el('span','','SOURCE / Kaggle · supplied UFO Sightings CSV · 100,000 records\nReported observations; no independent verification supplied.',foot);let stamp=el('span','','',foot);
function field(k,fn,alias){return {fieldCaption:k,...(fn?{function:fn}:{}),...(alias?{fieldAlias:alias}:{})}}
const count=()=>field('sighting_id','COUNT','Reports');
function queryFilters(shape=S.shape){let a=[];[['shape',shape],['location',S.country],['evidence',S.evidence]].forEach(([k,v])=>{if(v!=='All')a.push({field:{fieldCaption:k},filterType:'SET',values:[v],context:true})});a.push({field:{fieldCaption:'date',function:'YEAR'},filterType:'QUANTITATIVE_NUMERICAL',quantitativeFilterType:'RANGE',min:S.from,max:S.to,context:true});return a}
let readerPromise=null;
function rowYear(v){if(v instanceof Date)return v.getUTCFullYear();if(typeof v==='number'){if(v>=1900&&v<=2024)return v;return new Date(v).getUTCFullYear()}return Number(String(v).slice(0,4))}
async function readWorkbookRows(){
 if(S.rows)return S.rows;
 if(readerPromise)return readerPromise;
 readerPromise=(async()=>{
  status.textContent='Loading the sightings dataset…';
  const response=await fetch(new URL('./data/ufo_sightings_1900_2024.csv',document.baseURI));
  if(!response.ok)throw Error('Dataset request failed (HTTP '+response.status+'). Check that the data folder was uploaded beside index.html.');
  const rows=d3.csvParse(await response.text());
  const required=['sighting_id','date','location','shape','evidence','duration_seconds','credibility_score'];
  const missing=required.filter(k=>!rows.columns.includes(k));
  if(missing.length)throw Error('Dataset is missing columns: '+missing.join(', '));
  if(!rows.length)throw Error('The sightings CSV is empty.');
   const ids=new Set();
   for(const [index,row] of rows.entries()){
    const score=Number(row.credibility_score),duration=Number(row.duration_seconds);
    const date=archiveDate(row.date);
    if(!row.sighting_id.trim()||ids.has(row.sighting_id)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||
      !Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||
      rowYear(date)<1900||rowYear(date)>2024||!countries.includes(row.location)||
      !shapes.includes(row.shape)||!['Yes','No'].includes(row.evidence)||
      !row.credibility_score.trim()||!Number.isFinite(score)||score<1||score>10||
      !row.duration_seconds.trim()||!Number.isFinite(duration)||duration<0){
     throw Error('Invalid record at CSV row '+(index+2)+'. Check its ID, date, categories and numeric fields.');
    }
    ids.add(row.sighting_id);
    row.date=date;
   }
  S.rows=rows;S.dataMode='CSV snapshot';return rows;
 })().catch(e=>{readerPromise=null;throw e});
 return readerPromise;
}
function localQuery(rows,q){
 const filtered=rows.filter(r=>q.filters.every(f=>{
  if(f.filterType==='TOP')return true;
  let v=r[f.field.fieldCaption];if(f.field.function==='YEAR')v=rowYear(v);
  if(f.filterType==='SET')return f.values.includes(v);
  if(f.filterType==='QUANTITATIVE_NUMERICAL')return v!==null&&Number(v)>=f.min&&Number(v)<=f.max;
  throw Error('Unsupported workbook filter: '+f.filterType);
 }));
 const dimensions=q.fields.filter(f=>!['SUM','COUNT','AVG','MIN','MAX'].includes(f.function));
 const measures=q.fields.filter(f=>!dimensions.includes(f));
 function dimValue(r,f){if(f.fieldAlias==='Band')return Math.min(9,Math.floor(Number(r.credibility_score)));if(f.function==='MONTH')return Number(String(r.date).slice(5,7));if(f.function==='YEAR')return rowYear(r[f.fieldCaption]);return r[f.fieldCaption]}
 const groups=new Map();
 for(const r of filtered){let vals=dimensions.map(f=>dimValue(r,f)),key=JSON.stringify(vals),g=groups.get(key);
  if(!g){g={row:{},states:measures.map(()=>({n:0,sum:0,min:null,max:null})),source:r};dimensions.forEach((f,i)=>g.row[f.fieldAlias||f.fieldCaption]=vals[i]);groups.set(key,g)}
  measures.forEach((f,i)=>{let v=r[f.fieldCaption],a=g.states[i];if(v===null||v===undefined||v==='%null%')return;a.n++;if(f.function==='SUM'||f.function==='AVG')a.sum+=Number(v);if(a.min===null||v<a.min)a.min=v;if(a.max===null||v>a.max)a.max=v})
 }
 let result=Array.from(groups.values()).map(g=>{measures.forEach((f,i)=>{let a=g.states[i];g.row[f.fieldAlias||f.fieldCaption]=f.function==='COUNT'?a.n:f.function==='SUM'?a.sum:f.function==='AVG'?(a.n?a.sum/a.n:null):f.function==='MIN'?a.min:a.max});return g.row});
 const top=q.filters.find(f=>f.filterType==='TOP');if(top){const k=top.fieldToMeasure.fieldCaption;result.sort((a,b)=>String(b[k]).localeCompare(String(a[k])));result=result.slice(0,top.howMany)}
 return result;
}
async function query(fields,shape,includeEvidence=true){
 const filters=queryFilters(shape).filter(f=>includeEvidence||f.field.fieldCaption!=='evidence');
 return localQuery(await readWorkbookRows(),{fields,filters});
}
function timelineField(){return field('date',S.from===S.to?'MONTH':'YEAR','Period')}
async function refresh(){if(!S.ds)return;let v=++S.version;status.textContent='Reading the archive…';view.classList.add('loading');try{
let [totals,byShape,years,locations,scores]=await Promise.all([
query([count(),field('duration_seconds','SUM','Duration'),field('credibility_score','SUM','Score')]),
query([field('shape',null,'Shape'),count()]),query([timelineField(),count()]),query([field('location',null,'Location'),count()]),
query([{fieldCaption:'credibility_score',fieldAlias:'Band'},count()])]);
if(v!==S.version)return;
let evid=await query([field('evidence',null,'Evidence'),count()],S.shape,false);if(v!==S.version)return;S.cache={totals:totals[0]||{},byShape,years,locations,scores,evid};stamp.textContent=(S.dataMode||'CSV snapshot')+' · Loaded '+new Date().toLocaleString()+' · '+S.from+'–'+S.to;status.textContent='';draw();
}catch(e){if(v===S.version){status.textContent='Unable to query the archive: '+(e.message||e);view.textContent='';btn('Retry',refresh,view)}}finally{if(v===S.version)view.classList.remove('loading')}}
function panel(title,subtitle,parent){let p=el('section','glass panel',undefined,parent),hdr=el('div','panel-head',undefined,p),t=el('div','',undefined,hdr);el('h2','',title,t);el('div','tiny',subtitle,t);return {p,hdr}}
function chartBase(p){let box=el('div','chart',undefined,p);let g=svg('svg',{viewBox:'0 0 640 230',role:'img'},box);return g}
function accessible(g,label){g.setAttribute('aria-label',label);let t=svg('title',{},g);t.textContent=label}
function titleMark(n,t){let s=svg('title',{},n);s.textContent=t}
let chartId=0;
function line(p,rows){
 const monthly=S.from===S.to;
 const first=monthly?1:S.from,last=monthly?12:S.to;
 const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const label=i=>monthly?months[i-1]:String(i);
 const counts=new Map(rows.map(r=>[num(r,'Period'),num(r,'Reports')]));
 const values=Array.from({length:last-first+1},(_,i)=>counts.get(i+first)||0);
 const g=chartBase(p);
 accessible(g,(monthly?'Monthly reports in '+S.from:'Annual reports from '+S.from+' to '+S.to)+'. '+values.map((v,i)=>label(i+first)+' '+fmt(v)).join(', '));
 const peak=Math.max(...values);
 const high=Math.max(1,peak);
 const floor=0;
 const step=d3.tickStep(0,high*1.06,4)||1;
 const ceiling=Math.ceil(high*1.05/step)*step;
 const left=60,right=605,top=22,bottom=191;
 const x=i=>left+i/(values.length-1)*(right-left);
 const y=v=>bottom-(v-floor)/(ceiling-floor)*(bottom-top);
 const fillId='series-'+(++chartId);
 const defs=svg('defs',{},g);
 const gradient=svg('linearGradient',{id:fillId,x2:'0%',y2:'100%'},defs);
 svg('stop',{offset:'0%','stop-color':'#77f2d0','stop-opacity':.35},gradient);
 svg('stop',{offset:'100%','stop-color':'#77f2d0','stop-opacity':0},gradient);
 const ticks=Math.min(5,Math.round(ceiling/step));
 const marks=Array.from({length:ticks+1},(_,i)=>Math.round(floor+(ceiling-floor)*i/ticks));
 for(const v of new Set(marks)){
  svg('line',{x1:left,x2:right,y1:y(v),y2:y(v),stroke:'#c1f8eb30','stroke-dasharray':'3 4'},g);
  txt(g,left-10,y(v)+4,fmt(v),{'text-anchor':'end'});
 }
 const points=values.map((v,i)=>x(i)+','+y(v)).join(' ');
 svg('polygon',{points:left+','+bottom+' '+points+' '+right+','+bottom,fill:'url(#'+fillId+')'},g);
 svg('polyline',{points,stroke:'#9ef5d8','stroke-width':2,'stroke-linejoin':'round',fill:'none'},g);
 const columns=Math.min(innerWidth<650?4:6,values.length);
 for(let i=0;i<columns;i++){
  const index=Math.round(i*(values.length-1)/(columns-1));
  txt(g,x(index),219,label(index+first),{'text-anchor':'middle'});
 }
 const guide=svg('line',{stroke:'#f5ce96',y2:bottom,'stroke-dasharray':'3 3'},g);
 const halo=svg('circle',{r:10,fill:'#ffda9e35'},g);
 const dot=svg('circle',{r:5,fill:'#f4ca8b',stroke:'#193638','stroke-width':2},g);
 const readout=el('div','series-readout',undefined,p);
 const value=el('strong','',undefined,readout);
 el('span','','Drag the slider to inspect',readout);
 const period=el('input','scrubber',undefined,p);
 period.type='range';
 period.setAttribute('aria-label',monthly?'Inspect month':'Inspect year');
 period.min=0;
 period.max=values.length-1;
 function inspect(index){
  const px=x(index),py=y(values[index]);
  for(const marker of [halo,dot]){
   marker.setAttribute('cx',px);
   marker.setAttribute('cy',py);
  }
  guide.setAttribute('x1',px);
  guide.setAttribute('x2',px);
  guide.setAttribute('y1',py);
  period.value=index;
  value.textContent=label(first+index)+' · '+fmt(values[index])+' reports'+(values[index]===peak?' · Peak':'');
  period.setAttribute('aria-valuetext',value.textContent);
 }
 period.oninput=()=>inspect(+period.value);
 g.onpointermove=g.onpointerdown=e=>{
  const pos=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.getScreenCTM().inverse());
  const ratio=Math.max(0,Math.min(1,(pos.x-left)/(right-left)));
  inspect(Math.round(ratio*(values.length-1)));
 };
 inspect(values.indexOf(peak));
}
function bars(p,rows,key,click){let data=rows.map(r=>({label:String(value(r,key)),v:num(r,'Reports')})).sort((a,b)=>b.v-a.v);let g=chartBase(p);accessible(g,data.map(d=>d.label+': '+fmt(d.v)).join('; '));if(!data.length){txt(g,230,100,'No reports in this selection');return}let max=Math.max(...data.map(d=>d.v),1),L=112,R=540,step=190/data.length;[0,.5,1].forEach(f=>{let x=L+(R-L)*f;svg('line',{x1:x,x2:x,y1:3,y2:200,stroke:'#ffffff12'},g);txt(g,x,218,fmt(max*f),{'text-anchor':'middle'})});data.forEach((d,i)=>{let y=10+i*step;txt(g,L-12,y+step*.36,d.label,{'text-anchor':'end'});let n=svg('rect',{x:L,y,width:(R-L)*d.v/max,height:Math.min(18,step*.55),rx:3,class:'mark',opacity:i?'.62':'1'},g);titleMark(n,d.label+': '+fmt(d.v));txt(g,L+(R-L)*d.v/max+8,y+step*.36,fmt(d.v));if(click){n.setAttribute('tabindex','0');n.setAttribute('role','button');n.setAttribute('aria-label','Filter '+d.label);n.onclick=()=>click(d.label);n.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click(d.label)}}}})}

const COUNTRY_ANCHORS={Australia:[134,-25],Brazil:[-52,-14],Canada:[-106,57],China:[104,35],Germany:[10,51],India:[79,21],UK:[-2,54],USA:[-99,39]};
let globeNumber=0;
function disposeGlobesWithin(parent){S.globes.forEach(c=>{if(parent.contains(c.host)){c.destroy();S.globes.delete(c)}})}
function selectCountry(v){S.country=v;controls.country.value=v;closeModal();refresh()}
function globe(parent,rows,onFilter=selectCountry){
 const host=el('div','globe-world',undefined,parent);parent.classList.add('globe-panel');
 const points=rows.map(r=>({name:String(value(r,'Location')),count:num(r,'Reports')})).filter(r=>COUNTRY_ANCHORS[r.name]).sort((a,b)=>b.count-a.count);
 const total=points.reduce((a,r)=>a+r.count,0),max=Math.max(1,...points.map(r=>r.count));
 const top=el('div','globe-toolbar',undefined,host),motion=btn('',()=>{running=!running;updateMotion();last=0},top,'globe-control');
 btn('Reset',()=>{lon=20;lat=15;selected=null;running=S.motion;updateMotion();render();readout.textContent='Drag the globe or choose a country.';filterButton.disabled=true;filterButton.textContent='Filter selected country';controls.forEach(c=>c.button.classList.remove('selected'))},top,'globe-control');
 const layout=el('div','globe-layout',undefined,host),stage=el('div','globe-stage',undefined,layout);
 const g=svg('svg',{viewBox:'0 0 340 340',class:'world-sphere',role:'img',tabindex:'0','aria-label':'Rotating country globe. Drag to rotate, use arrow keys to turn, or select a country from the list.'},stage);
 const defs=svg('defs',{},g),gradientId='ocean-'+(++globeNumber),grad=svg('radialGradient',{id:gradientId,cx:'32%',cy:'26%',r:'80%'},defs);
 svg('stop',{offset:'0%','stop-color':'#476d70'},grad);svg('stop',{offset:'60%','stop-color':'#1b393f'},grad);svg('stop',{offset:'100%','stop-color':'#10252d'},grad);
 svg('circle',{cx:170,cy:170,r:154,fill:'none',stroke:'#c4e2d71a','stroke-width':'12'},g);
 const sphere=svg('path',{fill:'url(#'+gradientId+')',stroke:'#b8ddd560','stroke-width':1},g);
 const grid=svg('path',{fill:'none',stroke:'#c4e2d726','stroke-width':.55},g);
 const landPath=svg('path',{fill:'#87c8b585',stroke:'#c0f3e0a8','stroke-width':.55},g);
 const markers=svg('g',{},g);
 const list=el('div','globe-countries',undefined,layout);list.setAttribute('aria-label','Countries and report counts');
 const readout=el('div','globe-readout','Drag the globe or choose a country.',host);readout.setAttribute('aria-live','polite');
 const bottom=el('div','globe-bottom',undefined,host),filterButton=btn('Filter selected country',()=>{if(selected)onFilter(selected)},bottom,'globe-filter');filterButton.disabled=true;
 el('span','tiny','Markers represent countries. Exact locations are unavailable.',host);
 if(!window.d3||!window.topojson||!window.UFO_LAND){el('p','error','The bundled globe renderer could not load.',host);return}
 const projection=d3.geoOrthographic().translate([170,170]).scale(148).clipAngle(90),path=d3.geoPath(projection),graticule=d3.geoGraticule10(),land=topojson.feature(window.UFO_LAND,window.UFO_LAND.objects.land);
 let lon=20,lat=15,running=S.motion,selected=null,drag=null,travel=0,raf=0,last=0,paintTime=0,dead=false;
 const controls=[];
 const reveal=name=>{selected=name;running=false;updateMotion();const point=COUNTRY_ANCHORS[name];lon=point[0];lat=point[1];render();const r=points.find(d=>d.name===name);readout.textContent=name+' · '+fmt(r.count)+' reports · '+pct(r.count,total)+' of selection';filterButton.disabled=false;filterButton.textContent='Filter to '+name;controls.forEach(c=>c.button.classList.toggle('selected',c.name===name))};
 for(const point of points){
  const item=btn('',()=>reveal(point.name),list,'globe-country');el('span','',point.name,item);el('strong','',fmt(point.count),item);item.setAttribute('aria-label',point.name+', '+fmt(point.count)+' reports. Centre globe on country.');
  const group=svg('g',{class:'country-marker',tabindex:'-1',role:'button','aria-label':'Select '+point.name},markers);
  svg('circle',{r:7+Math.sqrt(point.count/max)*5,class:'marker-halo',fill:'none',stroke:'#d5b994',opacity:.45},group);
  svg('circle',{r:3+Math.sqrt(point.count/max)*4,fill:'#ffcc86',stroke:'#f7ead4','stroke-width':1},group);
  titleMark(group,point.name+': '+fmt(point.count)+' reports');
  group.onclick=e=>{if(travel>5)return;e.stopPropagation();reveal(point.name)};
  group.onpointerenter=()=>{if(!drag)readout.textContent=point.name+' · '+fmt(point.count)+' reports · '+pct(point.count,total)+' of selection'};
  controls.push({name:point.name,button:item,group,point:COUNTRY_ANCHORS[point.name]});
 }
 function updateMotion(){motion.textContent=running?'Pause rotation':'Auto-rotate';motion.setAttribute('aria-pressed',String(running))}
 function render(){
  projection.rotate([-lon,-lat,0]);sphere.setAttribute('d',path({type:'Sphere'}));grid.setAttribute('d',path(graticule));landPath.setAttribute('d',path(land));
  const centre=[lon,lat];
  controls.forEach(c=>{const visible=d3.geoDistance(c.point,centre)<Math.PI/2-.015;c.group.style.display=visible?'':'none';if(visible){const xy=projection(c.point);c.group.setAttribute('transform','translate('+xy[0].toFixed(2)+','+xy[1].toFixed(2)+')')}c.group.classList.toggle('is-selected',selected===c.name)})
 }
 stage.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  running=false;
  updateMotion();
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,lon,lat};
  travel=0;
 };
 stage.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  travel=Math.max(travel,Math.hypot(dx,dy));
  if(travel<=5)return;
  if(!stage.hasPointerCapture(e.pointerId))stage.setPointerCapture(e.pointerId);
  stage.classList.add('dragging');
  const width=stage.getBoundingClientRect().width||340;
  lon=drag.lon-dx*200/width;
  lat=Math.max(-80,Math.min(80,drag.lat+dy*140/width));
  render();
 };
 const endDrag=e=>{
  if(drag?.id!==e.pointerId)return;
  drag=null;
  stage.classList.remove('dragging');
  if(stage.hasPointerCapture(e.pointerId))stage.releasePointerCapture(e.pointerId);
 };
 stage.onpointerup=endDrag;
 stage.onpointercancel=endDrag;
 stage.onlostpointercapture=e=>{if(e.target===stage)endDrag(e)};
 stage.onpointerleave=e=>{if(!stage.hasPointerCapture(e.pointerId))endDrag(e)};
 g.onkeydown=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home',' '].includes(e.key)){e.preventDefault();if(e.key===' '){running=!running;updateMotion();return}running=false;updateMotion();if(e.key==='ArrowLeft')lon-=12;if(e.key==='ArrowRight')lon+=12;if(e.key==='ArrowUp')lat=Math.min(80,lat+10);if(e.key==='ArrowDown')lat=Math.max(-80,lat-10);if(e.key==='Home'){lon=20;lat=15}render()}};
 const controller={host,destroy(){dead=true;cancelAnimationFrame(raf)},setMotion(v){running=v;last=0;updateMotion()}};S.globes.add(controller);
 function frame(t){if(dead)return;if(!host.isConnected){controller.destroy();S.globes.delete(controller);return}if(document.hidden){last=0;raf=requestAnimationFrame(frame);return}if(last===0)last=t;const dt=Math.min((t-last)/1000,.1);last=t;if(running&&!drag){lon=(lon+dt*7)%360;if(t-paintTime>40){render();paintTime=t}}raf=requestAnimationFrame(frame)}
 updateMotion();render();raf=requestAnimationFrame(frame);
 if(points.length===0)readout.textContent='No country reports in this selection.';
}
function histogram(p,rows){const counts=new Map(rows.map(r=>[num(r,'Band'),num(r,'Reports')]));
const data=Array.from({length:9},(_,i)=>({x:i+1,y:counts.get(i+1)||0}));
const g=chartBase(p);
g.classList.add('score-chart');
const bandLabel=x=>x===9?'9–10':x+'–<'+(x+1);
accessible(g,'Supplied score intervals. '+data.map(d=>bandLabel(d.x)+': '+fmt(d.y)+' reports').join(', '));
const max=Math.max(...data.map(d=>d.y),1);
const left=82,step=60;
for(const fraction of [0,.5,1]){
 const yy=188-fraction*165;
 svg('line',{x1:left,x2:622,y1:yy,y2:yy,stroke:'#ffffff24'},g);
 txt(g,left-10,yy+5,fmt(max*fraction),{'text-anchor':'end'});
}
for(const d of data){
 const x=left+(d.x-1)*step+5;
 const height=d.y/max*165;
 const bar=svg('rect',{x,y:188-height,width:50,height,rx:4,fill:'#e6be88',opacity:.86},g);
 titleMark(bar,'Score '+bandLabel(d.x)+': '+fmt(d.y));
 txt(g,x+25,215,d.x+'–'+(d.x+1),{'text-anchor':'middle'});
}
el('p','band-note','Each band includes its lower limit. The final band also includes 10.',p);
}
function expandable(title,sub,renderer,rows,parent){
 const {p,hdr}=panel(title,sub,parent);
 const expand=btn('',()=>modal(title,body=>renderer(body,rows)),hdr,'expand');
 icon(expand,'Expand');
 expand.setAttribute('aria-label','Expand '+title);
 renderer(p,rows);
}
function kpi(parent,label,value,note){
 const tile=el('div','glass kpi',undefined,parent);
 const title=el('div','tiny',label,tile);
 const kind=label.includes('SCORE')?'Score':label.includes('DURATION')?'Duration':label.includes('EVIDENCE')?'Evidence':'Reports';
 icon(title,kind);
 const amount=el('strong','',value,tile);
 const match=value.match(/^([0-9.,]+) (.+)$/);
 if(match){
  amount.textContent=match[1];
  el('span','unit',' '+match[2],amount);
 }
 el('small','',note,tile);
}
function draw(){pageHeading();disposeGlobesWithin(view);[...nav.children].forEach(n=>{n.classList.toggle('active',n.textContent===S.page);n.setAttribute('aria-current',n.textContent===S.page?'page':'false')});view.textContent='';if(S.page==='Classifications'){drawLibrary();return}if(S.page==='Archive'){drawArchive();return}if(!S.cache.totals)return;let c=S.cache,n=num(c.totals,'Reports');
if(!n)el('p','notice','No reports match these filters. Try Reset filters.',view);
let ks=el('section','kpis',undefined,view);kpi(ks,'SIGHTINGS',fmt(n),S.from===S.to?'Selected year · '+S.from:S.from+'–'+S.to);let yes=c.evid.filter(r=>String(value(r,'Evidence')).toLowerCase()==='yes').reduce((a,r)=>a+num(r,'Reports'),0);const base=c.evid.reduce((sum,r)=>sum+num(r,'Reports'),0);kpi(ks,'EVIDENCE FLAG',pct(yes,base),fmt(yes)+' of '+fmt(base)+' marked Yes'+(S.evidence==='All'?'':' before evidence filter'));kpi(ks,'MEAN SCORE',n?(num(c.totals,'Score')/n).toFixed(2)+' / 10':'—','Supplied credibility score');kpi(ks,'MEAN DURATION',n?(num(c.totals,'Duration')/n/60).toFixed(1)+' min':'—','Average reported duration');
let grid=el('div','grid primary',undefined,view);expandable('Sightings over time',S.from===S.to?'REPORTS BY MONTH':'REPORTS BY YEAR',line,c.years,grid);expandable('Sightings by country','DRAG TO ROTATE · SELECT A COUNTRY',globe,c.locations,grid);
let section=panel('Reported shapes','Select a shape to inspect its reports',view);let cards=el('div','cards',undefined,section.p);shapes.forEach((s,i)=>{let r=c.byShape.find(r=>value(r,'Shape')===s),v=r?num(r,'Reports'):0;let b=btn('',()=>focusShape(s),cards,'glass shape-card');signature(s,b);el('h3','',s,b);el('strong','',fmt(v),b);let track=el('div','mini-track',undefined,b);el('span','',undefined,track).style.width=(n?v/n*100:0)+'%';el('p','',pct(v,n)+' of filtered reports',b);b.disabled=S.shape!=='All'&&S.shape!==s;el('span','tiny',b.disabled?'EXCLUDED BY SHAPE FILTER':'Inspect shape',b)});
let lower=el('div','grid',undefined,view);lower.style.marginTop='16px';expandable('Shape frequency','COUNTS · COMMON ZERO BASELINE',(p,r)=>bars(p,r,'Shape',focusShape),c.byShape,lower);expandable('Scores in the dataset','REPORT COUNTS · ONE-POINT BANDS',histogram,c.scores,lower);
el('p','notice','Interpretation note: “evidence” is a Yes/No field and “credibility_score” is a supplied score, not a verified assessment. All records share the same description. Treat this Kaggle-sourced file as exploratory. The exact listing and author are unverified.',view)}
function modal(title,render){closeModal();let previous=document.activeElement,back=el('div','modal-backdrop',undefined,document.body),body=el('section','modal',undefined,back);body.setAttribute('role','dialog');body.setAttribute('aria-modal','true');body.setAttribute('aria-label',title);let close=btn('Close',closeModal,body,'close');el('div','eyebrow','Focus',body);el('h2','',title,body);S.modal={back,previous};back.onclick=e=>{if(e.target===back)closeModal()};body.onkeydown=e=>{if(e.key==='Escape')closeModal();if(e.key==='Tab'){let ns=Array.from(body.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex="0"]')).filter(node=>node.getClientRects().length);let first=ns[0],last=ns[ns.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}};document.body.style.overflow='hidden';close.focus();render(body);return body}
function closeModal(){if(S.modal){disposeGlobesWithin(S.modal.back);S.modal.back.remove();S.modal.previous?.focus();S.modal=null;document.body.style.overflow=''}}
async function focusShape(s){let body=modal(s+' / signature focus',p=>{signature(s,p);el('p','notice','Loading the selected shape within your country, evidence and year filters…',p)});try{let [t,y,loc]=await Promise.all([query([count(),field('credibility_score','AVG','Mean score'),field('duration_seconds','AVG','Mean duration')],s),query([timelineField(),count()],s),query([field('location',null,'Location'),count()],s)]);if(!body.isConnected)return;body.querySelector('.notice').remove();let r=t[0]||{},ks=el('div','kpis',undefined,body);kpi(ks,'REPORTS',fmt(num(r,'Reports')),s+' · '+S.from+'–'+S.to);kpi(ks,'MEAN SCORE',num(r,'Reports')?num(r,'Mean score').toFixed(2):'—','Supplied score / 10');kpi(ks,'MEAN DURATION',num(r,'Reports')?(num(r,'Mean duration')/60).toFixed(1)+' min':'—','Reported duration');btn('Filter dashboard to '+s,()=>{S.shape=s;controls.shape.value=s;S.page='Overview';closeModal();refresh()},body);el('h3','',S.from===S.to?'Monthly reports':'Annual reports',body);line(body,y);el('h3','','Sightings by country',body);globe(body,loc,v=>{S.shape=s;controls.shape.value=s;S.page='Overview';selectCountry(v)});}catch(e){el('p','error',e.message||String(e),body)}}
function drawLibrary(){let library=el('div','library',undefined,view);refs.forEach(([name,cl,description,id])=>{let b=btn('',()=>modal(name+' / '+cl,p=>{signature(name,p);el('p','sub',description,p);el('p','notice','Reference only. This classification is not a category in the uploaded dataset.',p);let a=el('a','','Open Skywatcher reference ↗',p);a.href='https://www.youtube.com/watch?v='+id;a.target='_blank';a.rel='noopener noreferrer'}),library,'glass shape-card');el('div','ref',cl,b);signature(name,b);el('h3','',name,b);el('p','',description,b);el('span','tiny','View classification',b)})}
function archiveDate(v){
 if(v instanceof Date)return Number.isNaN(v.getTime())?'':v.toISOString().slice(0,10);
 if(typeof v==='number'){let date=new Date(v);return Number.isNaN(date.getTime())?'':date.toISOString().slice(0,10)}
 let raw=String(v??'');let iso=raw.match(/^\d{4}-\d{2}-\d{2}/);if(iso)return iso[0];
 let date=new Date(raw);return Number.isNaN(date.getTime())?raw:date.toISOString().slice(0,10);
}
async function drawArchive(){
 const key=(S.archiveVersion||0)+1;S.archiveVersion=key;
 const scope={country:S.country,shape:S.shape,evidence:S.evidence,from:S.from,to:S.to};
 const layout=el('div','archive-layout',undefined,view);
 const {p}=panel('Matching reports','Newest first',layout);
 p.classList.add('archive-records');
 const msg=el('p','status','Loading sighting records…',p);msg.setAttribute('role','status');
 const navigation=el('div','archive-navigation',undefined,p);
 const host=el('div','table-wrap',undefined,p);host.setAttribute('aria-label','Sighting records');
 const mapPanel=panel('Archive around the world','DRAG TO ROTATE · SELECT A COUNTRY',layout);
 const current=()=>host.isConnected&&S.archiveVersion===key&&S.page==='Archive';
 if(!S.ds){msg.textContent='The sightings dataset is still loading.';btn('Retry records',()=>{if(S.ds)draw();else boot()},p);return}
 try{
  const all=S.rows||await readWorkbookRows();if(!current())return;
  const rows=all.filter(r=>{
   const year=rowYear(r.date);
   return (scope.country==='All'||r.location===scope.country)&&(scope.shape==='All'||r.shape===scope.shape)&&(scope.evidence==='All'||r.evidence===scope.evidence)&&year>=scope.from&&year<=scope.to;
  }).map(r=>({record:r,date:archiveDate(r.date)})).sort((a,b)=>b.date.localeCompare(a.date)||Number(b.record.sighting_id)-Number(a.record.sighting_id));
  status.textContent='';stamp.textContent='CSV snapshot · Loaded '+new Date().toLocaleString()+' · '+scope.from+'–'+scope.to;
  const counts=new Map();rows.forEach(({record:r})=>counts.set(r.location,(counts.get(r.location)||0)+1));
  try{globe(mapPanel.p,Array.from(counts,([Location,Reports])=>({Location,Reports})))}catch(e){el('p','notice','Country globe unavailable: '+(e.message||e),mapPanel.p)}
  const scopeKey=JSON.stringify(scope);
  let page=S.archivePosition?.scopeKey===scopeKey?S.archivePosition.page:0;
  const pageSize=40;
  function renderRecords(){
   navigation.textContent='';host.textContent='';
   const pages=Math.max(1,Math.ceil(rows.length/pageSize));page=Math.max(0,Math.min(page,pages-1));
   S.archivePosition={scopeKey,page};
   const begin=page*pageSize,end=Math.min(begin+pageSize,rows.length);
   msg.textContent=rows.length?'Showing '+fmt(begin+1)+'–'+fmt(end)+' of '+fmt(rows.length)+' matching records.':'No records match these filters. Try Reset filters.';
   let previous=btn('← Previous',()=>{page--;renderRecords()},navigation,'archive-page');previous.disabled=page===0;
   el('span','tiny','PAGE '+fmt(page+1)+' / '+fmt(pages),navigation);
   let next=btn('Next →',()=>{page++;renderRecords()},navigation,'archive-page');next.disabled=end>=rows.length;
   if(!rows.length){el('p','empty','No matching sightings.',host);return}
   const table=el('table','',undefined,host);table.setAttribute('aria-label','Sighting archive');
   const head=el('thead','',undefined,table),tr=el('tr','',undefined,head);
   ['ID','Date','Location','Shape','Evidence','Score / 10','Minutes'].forEach(k=>{let th=el('th','',k,tr);th.setAttribute('scope','col')});
   const tbody=el('tbody','',undefined,table);
   rows.slice(begin,end).forEach(({record:r,date})=>{const line=el('tr','',undefined,tbody);
    const cells=[r.sighting_id,date,r.location,r.shape,r.evidence,Number(r.credibility_score).toFixed(2),(Number(r.duration_seconds)/60).toFixed(1)];
    cells.forEach((v,i)=>{
     const cell=el('td','',String(v??'—'),line);
     cell.dataset.label=tr.cells[i].textContent;
    })});
   host.scrollTop=0;
  }
  renderRecords();el('p','notice','Descriptions repeat across this dataset. Country markers are reference points, not exact sighting locations.',p);
 }catch(e){if(!current())return;msg.textContent='Cannot load archive records: '+(e.message||e);btn('Retry records',()=>draw(),p)}
}

window.addEventListener('error',e=>{status.textContent='App error: '+e.message});window.addEventListener('unhandledrejection',e=>{status.textContent='App error: '+(e.reason?.message||e.reason)});
async function boot(){try{await readWorkbookRows();S.ds={name:'UFO Sightings CSV'};await refresh()}catch(e){status.textContent='Cannot load the dataset: '+(e.message||e);btn('Retry loading',boot,view)}}
boot();
})();
