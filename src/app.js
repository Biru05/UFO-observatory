(function(){'use strict';
if(typeof ObservatoryRuntime==='undefined'||ObservatoryRuntime.failed)return;
const root=document.getElementById('app'),NS='http://www.w3.org/2000/svg';
const S={source:'public',page:'Overview',shape:'All',country:'All',evidence:'All',from:1900,to:2024,ds:null,version:0,cache:{},modal:null};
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
else if(kind==='Light'){
 for(const r of [10,20,31])svg('circle',{cx:90,cy:60,r,...a,opacity:10/r},g);
 path('M90 10 V38 M90 82 V110 M40 60 H68 M112 60 H140')
}
else if(kind==='Circle'){svg('circle',{cx:90,cy:60,r:42,...a},g);svg('circle',{cx:90,cy:60,r:35,...a,opacity:.4},g)}
else if(kind==='Fireball'){path('M43 67 Q49 51 70 47 L147 13 L112 50 L132 48 L91 95 A30 30 0 0 1 43 67 Z');svg('circle',{cx:70,cy:74,r:16,...a},g)}
else if(kind==='Disc'){svg('ellipse',{cx:90,cy:67,rx:66,ry:20,...a},g);path('M59 51 Q90 5 121 51 M25 67 Q90 97 155 67');svg('ellipse',{cx:90,cy:67,rx:34,ry:8,...a,opacity:.4},g)}
else if(kind==='Orb'||kind==='Beam'){svg('circle',{cx:90,cy:60,r:36,...a},g);svg('circle',{cx:90,cy:60,r:46,...a,opacity:.3},g);path('M53 60 Q65 30 90 24')}
else if(kind==='Jellyfish'){path('M53 48 A37 34 0 0 1 127 48 M60 48 L60 85 Q65 92 69 85 L69 50 M79 50 L79 106 Q84 113 88 106 L88 50 M98 50 L98 95 Q103 102 107 95 L107 50 M117 48 L117 77')}
else if(kind==='Manta Ray'){path('M24 60 Q58 38 82 31 Q98 56 151 49 Q155 67 113 70 Q99 100 85 82 Q50 83 24 60 Z')}
else if(kind==='Blob'||kind==='Bright Star'){path('M90 18 Q112 8 125 35 Q148 42 133 69 Q141 91 111 96 Q92 116 72 96 Q42 99 43 73 Q23 54 49 34 Q63 12 90 18 Z');if(kind==='Bright Star')path('M58 40 L120 42 L91 89 Z M58 40 L91 59 L120 42 M91 59 L91 89')}
else {path('M62 39 Q64 14 93 17 Q129 18 126 46 Q125 62 95 69 L95 80');svg('circle',{cx:95,cy:99,r:2,...a},g)}return outer}
const shell=el('main','shell overlook',undefined,root);
const head=el('header','masthead',undefined,shell);
const brand=el('div','brand','UFO Observatory',head);
const guideButton=window.FieldGuide?.add(brand,'start',true);
const icons={
 Map:'M12 21C10 19 5 13 5 9a7 7 0 1 1 14 0c0 4-5 10-7 12z M12 6.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 1 1 0-5',
 Gap:'M9 3a9 9 0 0 0-6 6 M3 15a9 9 0 0 0 6 6 M15 21a9 9 0 0 0 6-6 M21 9a9 9 0 0 0-6-6 M10 10a2.2 2.2 0 1 1 3 2l-1 2 M12 17v.2',
 Peak:'M2 19L9 8l3 5 4-9 6 15H2z',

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
const motionButton=btn('',toggleMotion,head,'motion-toggle');
function toggleMotion(){
 setMotion(!S.motion);
}
function setMotion(enabled){
 S.motion=enabled;
 S.atlas?.setMotion(enabled);
 document.body.classList.toggle('motion-off',!enabled);
 for(const control of [motionButton,sceneMotion]){
  control.textContent=enabled?'Motion: On':'Motion: Off';
  control.setAttribute('aria-pressed',String(enabled));
 }
 S.globes.forEach(globe=>globe.setMotion(enabled));
 scene.setMotion(enabled);
}
let nav=el('nav','nav',undefined,head);nav.setAttribute('aria-label','Main sections');['Overview','Classifications','Archive'].forEach(page=>{
 const tab=btn(page,()=>{S.page=page;draw()},nav);
 icon(tab,page);
});
const atlasLaunch=btn('Atlas',openAtlas,nav,'atlas-launch');
atlasLaunch.setAttribute('aria-haspopup','dialog');
icon(atlasLaunch,'Map');
nav.children[0].after(atlasLaunch);
// A cancelled request may leave a valid result for a different set of controls.
function sampleKey({country,shape,evidence,from,to}){
 return JSON.stringify([country,shape,evidence,from,to]);
}
function sampleReady(){
 return S.sampleState==='ready' && S.cache.key===sampleKey(S);
}
function sampleScope(){
 const current=sampleReady()?S.cache:{};
 return {
   state:S.sampleState||'loading',retry:boot,
   source:'Kaggle sample',scope:[S.from+'–'+S.to,S.country==='All'?'All countries':S.country,S.shape==='All'?'All shapes':S.shape,S.evidence==='All'?'All flags':'Evidence '+S.evidence].join(' · '),
   counts:(current.locations||[]).map(r=>({name:r.Location,count:r.Reports})),
   n:current.totals?.Reports||0,filter:selectCountry
 };
}
function sampleState(state){
 S.sampleState=state;
 // Redraw before suspending the new background globe under an already open Atlas.
 if(state==='ready')draw();
 if(S.atlas&&S.source==='sample'){
   S.atlas.sync(sampleScope());
   scene.setVisible(false);
   S.globes.forEach(g=>g.suspend?.(true));
 }
}
function openAtlas(){
 const report=S.source==='sample'?sampleScope():civil.atlasScope();
 scene.setVisible(false);
 S.globes.forEach(g=>g.suspend?.(true));
 const resume=()=>{
   scene.setVisible(!folded&&S.page==='Overview');
   S.globes.forEach(g=>g.suspend?.(false));
 };
 S.atlas=EarthAtlas.open({trigger:atlasLaunch,motion:S.motion,report,el,btn,done(action){
   S.atlas=null;
   resume();
   if(action?.filter){
     if(S.page==='Classifications')S.page='Overview';
     report.filter(action.filter);
   }
 }});
}
const labLink=el('a','signal-link','Signal Lab',nav);
labLink.href='#signal-lab';
icon(labLink,'Lab');
let lab=null,labY=0,labRequest=0,labOrigin=labLink,overviewPending=false;
function leaveLab(event){
 event.preventDefault();
 if(history.state?.labVisit)history.back();
 else{history.replaceState(null,'',location.pathname+location.search);routeLab()}
}
const labRoutes=['#signal-lab','#pattern-radar','#time-machine','#constellation','#counterfactual'];
async function routeLab(retry=false){
 const token=++labRequest;
 const visible=labRoutes.includes(location.hash.split('?')[0]);
 if(!visible){
   if(!root.hidden)return;
   if(lab){lab.querySelector('#machine')?.pause?.();lab.querySelector('#counterfactual')?.stopOrbit?.();lab.hidden=true;}
   root.hidden=false;
   if(overviewPending){overviewPending=false;draw()}
   scene.setVisible(!folded&&S.page==='Overview');
   S.globes.forEach(g=>g.suspend?.(false));
   document.title='UFO Observatory';
   (labOrigin.isConnected?labOrigin:labLink).focus({preventScroll:true});
   window.scrollTo(0,labY);
   return;
 }
 if(!root.hidden)labY=scrollY;
 root.hidden=true;
 scene.setVisible(false);
 S.globes.forEach(g=>g.suspend?.(true));
 document.title='Signal Lab · UFO Observatory';
 window.scrollTo(0,0);
 if(!lab){
   lab=el('main','lab',undefined,document.body);
   const back=el('a','','Back to Observatory',lab);
   back.href='#';back.onclick=leaveLab;
   el('p','status','Opening Signal Lab…',lab);
   back.focus();
   try{
     const html=await ObservatoryRuntime.read('./Signal-Lab.html','text',retry===true?{cache:'reload'}:{});
     const doc=new DOMParser().parseFromString(html,'text/html');
     const content=doc.querySelector('main.lab');
     const required=['home','load-status','day','radar','machine','constellation','counterfactual','cf-tab'];
     if(!content||required.some(id=>!content.querySelector('#'+id))||
        content.querySelectorAll(':scope > section.panel').length!==7)throw Error();
     lab.replaceChildren(...content.childNodes);
     lab.querySelector('#home').onclick=leaveLab;
     for(const link of lab.querySelectorAll('a:not(#home)')){
       link.target='_blank';link.rel='noopener noreferrer';
     }
     mountSignalLab(lab);
   }catch{
     lab.replaceChildren(back);
     const error=el('p','status','Signal Lab could not be loaded. Your selection is still in the link.',lab);
     error.setAttribute('role','status');
     btn('Retry',()=>{lab.remove();lab=null;routeLab(true)},lab);
   }
 }
 if(token===labRequest){
   lab.hidden=false;
   lab.restoreTab?.();
   lab.querySelector('a')?.focus({preventScroll:true});
 }
}
labLink.addEventListener('click',event=>{
 if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 event.preventDefault();
 labOrigin=labLink;
 history.pushState({labVisit:true},'','#signal-lab');
 routeLab();
});
root.addEventListener('click',event=>{
 const link=event.target.closest('a[href="#pattern-radar"],a[href="#time-machine"],a[href^="#constellation"],a[href="#counterfactual"]');
 if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 event.preventDefault();
 labOrigin=link;
 const panel=['#constellation','#counterfactual'].includes(link.hash)&&lab?.querySelector(link.hash);
 const resume=panel&&(panel.requestedHash||panel.viewHash);
 history.pushState({labVisit:true},'',resume||link.hash);
 routeLab();
});
window.addEventListener('hashchange',routeLab);
const overviewUI=ObservatoryOverview.create({el,btn,svg,fmt,pct});
const hero=el('section','hero',undefined,shell);
const intro=el('div','intro',undefined,hero);
const kicker=el('div','eyebrow',undefined,intro);
const heading=el('h1','',undefined,intro);
const summary=el('p','sub',undefined,intro);
const art=el('div','hero-art',undefined,hero);
art.setAttribute('aria-hidden','true');
const scene=createNightScene(art,S.motion);
const expandScene=btn('View scene',openScene,hero,'open-scene');
icon(expandScene,'Expand');
let folded=false;
const fold=btn('Compact view',()=>{
 folded=!folded;
 shell.classList.toggle('fold-scene',folded);
 fold.textContent=folded?'Show scene':'Compact view';
 fold.setAttribute('aria-expanded',String(!folded));
 scene.setVisible(!folded);
},hero,'fold-toggle');
fold.setAttribute('aria-expanded','true');
expandScene.setAttribute('aria-haspopup','dialog');
const theatre=el('dialog','theatre',undefined,document.body);
theatre.setAttribute('aria-label','An illustrated craft above a mountain lake');
const toolbar=el('div','scene-toolbar',undefined,theatre);
const sceneMotion=btn('',toggleMotion,toolbar,'motion-toggle');
// Lighting is a presentation choice. Keep it on the same canvas while the
// scene moves between the dashboard and its full-screen dialog.
const auroraButton=btn('Aurora',()=>{
 const enabled=auroraButton.getAttribute('aria-pressed')!=='true';
 auroraButton.setAttribute('aria-pressed',String(enabled));
 scene.setAurora(enabled);
},toolbar,'aurora-toggle');
auroraButton.setAttribute('aria-pressed','true');
const exitScene=btn('Close',()=>theatre.close(),toolbar,'exit-scene');
setMotion(S.motion);
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',event=>{
 if(event.matches)setMotion(false);
});

function openScene(){
 theatre.prepend(art);
 document.body.classList.add('scene-open');
 theatre.showModal();
 scene.expand(true);
 exitScene.focus();
}
theatre.addEventListener('close',()=>{
 hero.insertBefore(art,expandScene);
 document.body.classList.remove('scene-open');
 scene.expand(false);
 expandScene.focus({preventScroll:true});
});

function pageHeading(){
 const overview=S.page==='Overview',gallery=S.page==='Classifications';
 // Compact view belongs to Overview. It must never hide another page's title.
 shell.classList.toggle('fold-scene',overview&&folded);
 hero.dataset.page=S.page;
 if(guideButton)window.FieldGuide.topic(guideButton,gallery?'gallery':overview?'start':'records');
 hero.classList.toggle('compact',!overview);
 filters.hidden=gallery||S.source!=='sample';
 sourceBox.hidden=filters.hidden;
 art.hidden=!overview;
 expandScene.hidden=!overview;
 fold.hidden=!overview;
 scene.setVisible(!root.hidden&&!S.atlas&&overview&&!folded);
 shell.classList.toggle('overlook',overview);
 kicker.textContent=gallery?'Skywatcher reference gallery':'Sample explorer  /  '+(S.from===S.to?S.from:S.from+'–'+S.to);
 heading.textContent=overview?'Patterns in the ':gallery?'Visual ':'Sighting ';
 el('em','',overview?'unexplained.':gallery?'classifications':'archive',heading);
 summary.textContent=overview?'Explore the sample by time, country and shape.':
  gallery?'These seven video references use their own classification system, separate from the reporting datasets.':
  'Use the filters or choose a country on the globe to narrow the list.';
}
const area=el('section','source-area',undefined,shell);
area.setAttribute('aria-label','Source and reporting controls');
const sourceBox=el('details','source-check',undefined,shell);
const sourceToggle=el('summary','',undefined,sourceBox);
el('strong','','Kaggle sample',sourceToggle);
const sourceWarning=el('span','','Unverified records',sourceToggle);
el('span','source-more','Data checks',sourceToggle);
const profile=el('div','source-profile',undefined,sourceBox);

function showProfile(rows,ids,descriptions,lateDays,places,first,last){
 const suspect=descriptions.size===1 && !lateDays && rows.length>=1000;
 sourceWarning.textContent=suspect?'Likely synthetic · For exploration only':'Unverified · For exploration only';
 profile.replaceChildren();
 el('h2','','Full file · Independent of filters',profile);
 const list=el('dl','',undefined,profile);
 const counts=[...places.values()];
 for(const [name,value] of [
  ['Unique record IDs',fmt(ids.size)+' of '+fmt(rows.length)],
  ['Distinct descriptions',fmt(descriptions.size)],
  ['Dates on days 29–31',fmt(lateDays)+' records'],
  ['Records per country',fmt(Math.min(...counts))+'–'+fmt(Math.max(...counts))]
 ]){
  const cell=el('div','',undefined,list);
  el('dt','',name,cell);
  el('dd','',value,cell);
 }
 el('p','',places.size+' countries · '+first+' to '+last+'. '+(suspect?
 'One repeated description and no dates after the 28th suggest generated data. The origin remains unconfirmed.':''),profile);
 el('p','','The uploader identified Kaggle as the source. The listing, creator and collection method remain unverified. Counts describe rows in this file. They cannot establish real-world sighting rates.',profile);
 el('p','','“Yes” is a supplied flag. No supporting media or scoring method accompanies these rows. The score cannot establish whether a report is true.',profile);
 el('p','','Signal Lab, PURSUE and the Greer catalogue use separate sources. Their records are excluded from these totals.',profile);
 el('p','','Redistribution rights are unverified. Please check the original licence before sharing this sample.',profile);
 creditLink(profile,'Review sample provenance ↗','#practice');
}
let filters=el('section','glass filters',undefined,shell);filters.setAttribute('aria-label','Filter sightings');
pageHeading();
function select(label,prop,opts){let l=el('label','',label,filters),s=el('select','',undefined,l);opts.forEach(v=>{let o=el('option','',v,s);o.value=v});s.value=S[prop];s.onchange=()=>{S[prop]=s.value;refresh()};return s}
const controls={};controls.country=select('Country','country',['All',...countries]);controls.shape=select('Shape','shape',['All',...shapes]);controls.evidence=select('Evidence','evidence',['All','Yes','No']);
['from','to'].forEach((k,i)=>{let l=el('label','',i?'To':'From',filters),n=el('input','',undefined,l);n.type='number';n.min='1900';n.max='2024';n.value=S[k];n.setAttribute('aria-label',i?'End year':'Start year');controls[k]=n;n.onchange=()=>{let v=Number(n.value);if(!Number.isInteger(v)||v<1900||v>2024||(k==='from'&&v>S.to)||(k==='to'&&v<S.from)){n.value=S[k];status.textContent='Choose years between 1900 and 2024, with start before end.';return}S[k]=v;refresh()}});
icon(btn('Reset filters',()=>{S.archivePosition=null;Object.assign(S,{country:'All',shape:'All',evidence:'All',from:1900,to:2024});Object.keys(controls).forEach(k=>controls[k].value=S[k]);refresh()},filters,'reset'),'Reset');
let status=el('div','status','',shell);status.setAttribute('role','status');status.setAttribute('aria-live','polite');let view=el('div','',undefined,shell);let foot=el('footer','',undefined,shell);const attribution=el('span','','Kaggle sample · Unverified origin',foot);let stamp=el('span','','',foot);
function creditLink(parent,label,fragment=''){
 const a=el('a','credits-link',label,parent);
 a.href='./credits.html'+fragment;
 a.target='_blank';
 a.rel='noopener noreferrer';
 a.setAttribute('aria-label',label.replace(' ↗','')+' (opens in a new tab)');
}
const creditBar=el('div','credits-bar',undefined,shell);
el('span','','Independent educational project · Non-commercial',creditBar);
creditLink(creditBar,'Credits, resources & acknowledgements ↗');
let readerPromise=null;
function rowYear(v){if(v instanceof Date)return v.getUTCFullYear();if(typeof v==='number'){if(v>=1900&&v<=2024)return v;return new Date(v).getUTCFullYear()}return Number(String(v).slice(0,4))}
async function readWorkbookRows(){
 if(S.rows)return S.rows;
 if(readerPromise)return readerPromise;
 readerPromise=(async()=>{
  status.textContent='Loading the sightings dataset…';
  const path=new URL('./data/ufo_sightings_1900_2024.csv',document.baseURI);
  const file=await ObservatoryRuntime.read(path,'blob',{integrity:CsvEngine.sample.integrity},90000)
    .catch(error=>{
      if(error instanceof TypeError)throw Error('The full sample could not be downloaded and verified. Please retry.');
      throw error;
    });
  const {rows,fileShapes,profile}=await CsvEngine.read(file,{countries,shapes},message=>{
    if(S.source==='sample')status.textContent=message;
  });
  S.fileShapes=fileShapes;
  showProfile(rows,...profile);
  S.loadedAt=new Date().toLocaleString();
  if(S.source==='sample')attribution.textContent='Kaggle sample · '+fmt(rows.length)+' rows · Unverified origin';
  S.rows=rows;S.dataMode='CSV snapshot';return rows;
 })().catch(e=>{readerPromise=null;throw e});
 return readerPromise;
}
// Count the evidence baseline before the evidence filter. All other measures
// share one pass over the same selection, with a yield on slower devices.
async function aggregate({country,shape,evidence,from,to},version){
 const byShape=new Map(),years=new Map(),locations=new Map(),scores=new Map(),evid=new Map();
 const totals={Reports:0,Duration:0,Score:0};
 const count=(map,key)=>map.set(key,(map.get(key)||0)+1);
 const series=(map,key)=>Array.from(map,([value,Reports])=>({[key]:value,Reports}));
 let start=performance.now();
 for(let i=0;i<S.rows.length;i++){
   if(!(i%4096)&&performance.now()-start>12){
     await new Promise(r=>setTimeout(r,0));
     if(version!==S.version)return null;
     start=performance.now();
   }
   const r=S.rows[i];
   if(r.year<from||r.year>to||(country!=='All'&&country!==r.location)||(shape!=='All'&&shape!==r.shape))continue;
   count(evid,r.evidence);
   if(evidence!=='All'&&evidence!==r.evidence)continue;
   totals.Reports++;totals.Duration+=+r.duration_seconds;totals.Score+=+r.credibility_score;
   count(byShape,r.shape);count(locations,r.location);
   count(years,from===to?Number(r.date.slice(5,7)):r.year);
   count(scores,Math.min(9,Math.floor(+r.credibility_score)));
 }
 return {totals,byShape:series(byShape,'Shape'),locations:series(locations,'Location'),
   years:series(years,'Period'),scores:series(scores,'Band'),evid:series(evid,'Evidence')};
}
async function refresh(){
 if(!S.ds||S.source!=='sample')return;
 const v=++S.version,key=sampleKey(S);
 sampleState('loading');
 status.textContent='Reading the archive…';
 // Never present a previous filter's numbers as the pending selection.
 view.setAttribute('aria-busy','true');
 view.classList.add('loading');
 if(key!==S.cache.key){disposeVisualsWithin(view);view.replaceChildren();stamp.textContent=''}
 try{
  const result=await aggregate(S,v);
  if(v!==S.version||S.source!=='sample'||key!==sampleKey(S))return;
  S.cache={...result,key};
  stamp.textContent=(S.dataMode||'CSV snapshot')+' · Opened '+S.loadedAt+' · '+S.from+'–'+S.to;
  status.textContent='';
  sampleState('ready');
 }catch(e){
  if(v!==S.version)return;
  sampleState('failed');
  status.textContent='Unable to query the archive: '+(e.message||e);
  view.textContent='';
  btn('Retry',refresh,view);
 }finally{
  if(v===S.version){view.classList.remove('loading');view.removeAttribute('aria-busy')}
 }
}
function panel(title,subtitle,parent,topic){let p=el('section','glass panel',undefined,parent),hdr=el('div','panel-head',undefined,p),t=el('div','',undefined,hdr);const heading=el('h2','',title,t);el('div','tiny',subtitle,t);window.FieldGuide?.add(heading,topic);return {p,hdr}}
function chartBase(p){let box=el('div','chart',undefined,p);let g=svg('svg',{viewBox:'0 0 640 230',role:'img'},box);return g}
function accessible(g,label){g.setAttribute('aria-label',label);let t=svg('title',{},g);t.textContent=label}
function titleMark(n,t){let s=svg('title',{},n);s.textContent=t}
let chartId=0;
// Replot in CSS pixels so a narrow panel never scales down a desktop axis.
const plotSizes=new ResizeObserver(entries=>{
 // Redrawing a narrow chart can also change its height. Leave the observer
 // delivery cycle before writing layout, especially when a dialog resizes.
 requestAnimationFrame(()=>{
  for(const {target} of entries)if(target.isConnected)target.replot(target.clientWidth);
 });
});
function responsivePlot(parent,drawPlot){
 const host=el('div','responsive-plot',undefined,parent);
 let previous=0;
 host.replot=available=>{
  const width=Math.min(700,Math.floor(available));
  if(!width||width===previous)return;
  const slider=host.querySelector('.scrubber');
  const focused=slider===document.activeElement;
  previous=width;
  host.replaceChildren();
  drawPlot(host,width,slider?.valueAsNumber);
  if(focused)host.querySelector('.scrubber')?.focus({preventScroll:true});
 };
 plotSizes.observe(host);
 host.replot(host.clientWidth);
}
function line(p,rows,SCOPE=S,comparison=null){
 const {from,to}=SCOPE;
 responsivePlot(p,(host,width,index)=>linePlot(host,rows,{from,to},comparison,width,index));
}
function linePlot(p,rows,SCOPE,comparison,width,index){
 const monthly=SCOPE.from===SCOPE.to;
 const first=monthly?1:SCOPE.from,last=monthly?12:SCOPE.to;
 const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
 const label=i=>monthly?months[i-1]:String(i);
 const counts=new Map(rows.map(r=>[num(r,'Period'),num(r,'Reports')]));
 const values=Array.from({length:last-first+1},(_,i)=>counts.get(i+first)||0);
 if(comparison){
  const legend=el('div','trend-legend',undefined,p);
  el('span','metric-key',comparison.primary,legend);
  el('span','metric-key second',comparison.name,legend);
 }
 const g=chartBase(p);
 g.setAttribute('viewBox','0 0 '+width+' 230');
 accessible(g,(monthly?'Monthly reports in '+SCOPE.from:'Annual reports from '+SCOPE.from+' to '+SCOPE.to)+'. '+values.map((v,i)=>label(i+first)+' '+fmt(v)+(comparison?' '+comparison.primary+', '+fmt(comparison.values[i])+' '+comparison.name:'')).join(', '));
 const peak=Math.max(...values);
 const high=Math.max(1,peak,...(comparison?.values||[]));
 const floor=0;
 const step=Math.max(1,d3.tickStep(0,high*1.06,4)||1);
 const ceiling=Math.ceil(high*1.05/step)*step;
 const left=width<420?55:65,right=width-24,top=22,bottom=191;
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
 if(comparison){
  const path=comparison.values.map((v,i)=>x(i)+','+y(v)).join(' ');
  svg('polyline',{points:path,stroke:'#ffd297','stroke-width':2,'stroke-dasharray':'6 4','stroke-linejoin':'round',fill:'none'},g);
 }
 const columns=Math.min(Math.max(2,Math.floor((right-left)/55)+1),6,values.length);
 for(let i=0;i<columns;i++){
  const index=Math.round(i*(values.length-1)/(columns-1));
  txt(g,x(index),219,label(index+first),{'text-anchor':'middle'});
 }
 const guide=svg('line',{stroke:'#f5ce96',y2:bottom,'stroke-dasharray':'3 3'},g);
 const halo=svg('circle',{r:10,fill:'#ffda9e35'},g);
 const dot=svg('circle',{r:5,fill:'#f4ca8b',stroke:'#193638','stroke-width':2},g);
 const readout=el('div','series-readout',undefined,p);
 const value=el('strong','',undefined,readout);
 const contrast=el('span','',comparison?'':'Drag the slider to inspect',readout);
 const altDot=comparison&&svg('circle',{r:4,fill:'#ffce89',stroke:'#153530'},g);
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
  value.textContent=label(first+index)+' · '+fmt(values[index])+' reports'+(peak>0&&values[index]===peak?' · Peak':'');
  if(comparison){
   altDot.setAttribute('cx',px);altDot.setAttribute('cy',y(comparison.values[index]));
   contrast.textContent=fmt(comparison.values[index])+' · '+comparison.name;
  }
  period.setAttribute('aria-valuetext',value.textContent+(comparison?', '+comparison.primary+', '+contrast.textContent:''));
 }
 period.oninput=()=>inspect(+period.value);
 g.onpointermove=g.onpointerdown=e=>{
  const pos=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.getScreenCTM().inverse());
  const ratio=Math.max(0,Math.min(1,(pos.x-left)/(right-left)));
  inspect(Math.round(ratio*(values.length-1)));
 };
 inspect(index??values.indexOf(peak));
}
function bars(p,rows,key,click){let data=rows.map(r=>({label:String(value(r,key)),v:num(r,'Reports')})).sort((a,b)=>b.v-a.v);let g=chartBase(p);accessible(g,data.map(d=>d.label+': '+fmt(d.v)).join('; '));if(!data.length){txt(g,230,100,'No reports in this selection');return}let max=Math.max(...data.map(d=>d.v),1),L=112,R=540,step=190/data.length;[0,.5,1].forEach(f=>{let x=L+(R-L)*f;svg('line',{x1:x,x2:x,y1:3,y2:200,stroke:'#ffffff12'},g);txt(g,x,218,fmt(max*f),{'text-anchor':'middle'})});data.forEach((d,i)=>{let y=10+i*step;txt(g,L-12,y+step*.36,d.label,{'text-anchor':'end'});let n=svg('rect',{x:L,y,width:(R-L)*d.v/max,height:Math.min(18,step*.55),rx:3,class:'mark',opacity:i?'.62':'1'},g);titleMark(n,d.label+': '+fmt(d.v));txt(g,L+(R-L)*d.v/max+8,y+step*.36,fmt(d.v));if(click){n.setAttribute('tabindex','0');n.setAttribute('role','button');n.setAttribute('aria-label','Filter '+d.label);n.onclick=()=>click(d.label);n.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click(d.label)}}}})}

function disposeVisualsWithin(parent){
 parent.querySelectorAll('.responsive-plot').forEach(host=>plotSizes.unobserve(host));
 S.globes.forEach(c=>{if(parent.contains(c.host)){c.destroy();S.globes.delete(c)}});
}
function selectCountry(v){S.country=v;controls.country.value=v;closeModal();refresh()}
function globe(parent,rows,onFilter=selectCountry,shape=S.shape){
 const counts=rows.map(r=>({name:String(value(r,'Location')),count:num(r,'Reports')}));
 const scope={shape,country:S.country,evidence:S.evidence,from:S.from,to:S.to};
 const controller=ObservatoryEarth.create({
  parent,counts,scope,rows:S.rows,onFilter,motion:S.motion,el,svg,btn,icon,
  onExpand:open=>scene.setVisible(!folded&&!open&&S.page==='Overview')
 });
 S.globes.add(controller);
}
function histogram(p,rows){
 responsivePlot(p,(host,width)=>scorePlot(host,rows,width));
}
function scorePlot(p,rows,width){
const counts=new Map(rows.map(r=>[num(r,'Band'),num(r,'Reports')]));
const data=Array.from({length:9},(_,i)=>({x:i+1,y:counts.get(i+1)||0}));
const g=chartBase(p);
g.classList.add('score-chart');
g.setAttribute('viewBox','0 0 '+width+' 230');
const bandLabel=x=>x===9?'9–10':x+'–<'+(x+1);
accessible(g,'Supplied score intervals. '+data.map(d=>bandLabel(d.x)+': '+fmt(d.y)+' reports').join(', '));
const max=Math.max(...data.map(d=>d.y),1);
const compact=width<455;
const left=compact?62:78,right=width-14,step=(right-left)/9;
for(const fraction of [0,.5,1]){
 const yy=188-fraction*165;
 svg('line',{x1:left,x2:right,y1:yy,y2:yy,stroke:'#ffffff24'},g);
 txt(g,left-10,yy+5,fmt(max*fraction),{'text-anchor':'end'});
}
for(const d of data){
 const x=left+(d.x-1)*step;
 const height=d.y/max*165;
 const bar=svg('rect',{x:x+step*.08,y:188-height,width:step*.84,height,rx:4,fill:'#e6be88',opacity:.86},g);
 titleMark(bar,'Score '+bandLabel(d.x)+': '+fmt(d.y));
 if(!compact)txt(g,x+step/2,215,d.x+'–'+(d.x+1),{'text-anchor':'middle'});
}
// On phones, label each shared boundary once instead of squeezing two digits under each bar.
if(compact)for(let i=0;i<=9;i++)txt(g,left+step*i,215,String(i+1),{'text-anchor':'middle'});
el('p','band-note','Each band includes its lower limit. The final band also includes 10.',p);
}
function expandable(title,sub,renderer,rows,parent,topic){
 const {p,hdr}=panel(title,sub,parent,topic);
 const expand=btn('',()=>modal(title,body=>renderer(body,rows),topic),hdr,'expand');
 icon(expand,'Expand');
 expand.setAttribute('aria-label','Expand '+title);
 renderer(p,rows);
}
function kpi(parent,label,value,note,topic){
 const tile=el('div','glass kpi',undefined,parent);
 const title=el('div','tiny',label,tile);
 const kind=label==='MAPPED'?'Map':label==='UNMAPPED'?'Gap':label==='PEAK YEAR'?'Peak':label.includes('SCORE')?'Score':label.includes('DURATION')?'Duration':label.includes('FLAGGED')?'Evidence':'Reports';
 icon(title,kind);
 if(topic)window.FieldGuide?.add(title,topic);
 const amount=el('strong','',value,tile);
 const match=value.match(/^([0-9.,]+) (.+)$/);
 if(match){
  amount.textContent=match[1];
  el('span','unit',' '+match[2],amount);
 }
 el('small','',note,tile);
}
function releaseBanner(trails=false){
if(S.source==='public'){
 const sky=el('a','ec-launch',undefined,view);
 sky.href='#constellation';
 el('span','ec-symbol','✧',sky);
 const words=el('span','',undefined,sky);
 el('strong','','Evidence Constellation',words);
 el('span','','Trace a report to its sources and compare similar accounts.',words);
 el('span','ec-arrow','Explore →',sky);
}
const release=btn('',()=>{
 scene.setVisible(false);
 ReleaseAtlas.open(release,S.motion,()=>scene.setVisible(!folded&&S.page==='Overview'),0,trails);
},view,'pr-banner');
el('span','pr-kicker','Source library',release);
el('strong','',trails?'Archive trails':'PURSUE 01 · Greer · Archive trails',release);
el('span','pr-count',trails?'UK National Archives · Bemidji guide':'8 mapped places · 10 archival references',release);
el('span','pr-link','Explore →',release);
}
function draw(){
 art.classList.add('illustrated');
 pageHeading();civil.sync();disposeVisualsWithin(view);[...nav.children].forEach(n=>{n.classList.toggle('active',n.textContent===S.page);n.setAttribute('aria-current',n.textContent===S.page?'page':'false')});view.textContent='';foot.hidden=S.page==='Classifications';
if(S.page==='Classifications'){drawLibrary();return}
if(S.source!=='sample'){civil.render();return}
attribution.textContent='Kaggle sample · '+(S.rows?fmt(S.rows.length)+' rows · ':'')+'Unverified origin';
if(!sampleReady()){
 if(S.sampleState==='failed')btn('Retry loading',boot,view,'sample-retry');
 return;
}
if(S.page==='Archive'&&S.ds){drawArchive();return}let c=S.cache,n=num(c.totals,'Reports');
if(!n)el('p','notice','No reports match these filters. Try Reset filters.',view);
let ks=el('section','kpis',undefined,view);kpi(ks,'SAMPLE RECORDS',fmt(n),S.from===S.to?'Selected year · '+S.from:S.from+'–'+S.to,'sample');let yes=c.evid.filter(r=>String(value(r,'Evidence')).toLowerCase()==='yes').reduce((a,r)=>a+num(r,'Reports'),0);const base=c.evid.reduce((sum,r)=>sum+num(r,'Reports'),0);kpi(ks,'FLAGGED YES',pct(yes,base),fmt(yes)+' of '+fmt(base)+' marked Yes'+(S.evidence==='All'?'':' before evidence filter'));kpi(ks,'MEAN SCORE',n?(num(c.totals,'Score')/n).toFixed(2)+' / 10':'—','Supplied · Unverified');kpi(ks,'MEAN DURATION',n?(num(c.totals,'Duration')/n/60).toFixed(1)+' min':'—','Mean of selected rows');
releaseBanner();
let grid=el('div','grid primary',undefined,view);expandable('Sample records over time',S.from===S.to?'REPORTS BY MONTH':'REPORTS BY YEAR',line,c.years,grid,'timeline');expandable('Sample records by country','DRAG TO ROTATE · SELECT A COUNTRY',globe,c.locations,grid,'globe');
let section=panel('Reported shapes','Select a shape to inspect its reports',view,'shapes');let cards=el('div','cards',undefined,section.p);shapes.forEach((s,i)=>{let r=c.byShape.find(r=>value(r,'Shape')===s),v=r?num(r,'Reports'):0;let b=btn('',()=>focusShape(s),cards,'glass shape-card');signature(s,b);el('h3','',s,b);el('strong','',fmt(v),b);let track=el('div','mini-track',undefined,b);el('span','',undefined,track).style.width=(n?v/n*100:0)+'%';el('p','',pct(v,n)+' of filtered reports',b);b.disabled=S.shape!=='All'&&S.shape!==s;el('span','tiny',b.disabled?'EXCLUDED BY SHAPE FILTER':'Inspect shape',b)});
let lower=el('div','grid',undefined,view);lower.style.marginTop='16px';expandable('Shape share','Selection vs full sample',(p,r)=>overviewUI.shapeBaseline(p,r,S.fileShapes,n,S.rows.length),c.byShape,lower,'share');expandable('Scores in the dataset','REPORT COUNTS · ONE-POINT BANDS',histogram,c.scores,lower,'scores');
el('p','notice','The sample covers country-level records only. Compare the independent sources in Signal Lab to explore reporting patterns.',view)}
function modal(title,render,topic){closeModal();let previous=document.activeElement,back=el('div','modal-backdrop',undefined,document.body),body=el('section','modal',undefined,back);body.setAttribute('role','dialog');body.setAttribute('aria-modal','true');body.setAttribute('aria-label',title);let close=btn('Close',closeModal,body,'close');el('div','eyebrow',S.page==='Classifications'?'Skywatcher reference':S.source==='sample'?'Unverified sample':S.source==='local'?'Local CSV':'NUFORC · Civilian reports',body);const heading=el('h2','',title,body);window.FieldGuide?.add(heading,topic);S.modal={back,previous};back.onclick=e=>{if(e.target===back)closeModal()};body.onkeydown=e=>{if(e.key==='Escape')closeModal();if(e.key==='Tab'){let ns=Array.from(body.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex="0"]')).filter(node=>node.getClientRects().length);let first=ns[0],last=ns[ns.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}};document.body.style.overflow='hidden';close.focus();render(body);return body}
function closeModal(){if(S.modal){disposeVisualsWithin(S.modal.back);S.modal.back.remove();S.modal.previous?.focus();S.modal=null;document.body.style.overflow=''}}
async function focusShape(s){
 const version=S.version;
 const body=modal(s+' / signature focus',p=>{
   signature(s,p);
   el('p','notice','Loading the selected shape within your country, evidence and year filters…',p);
 });
 try{
   const result=await aggregate({...S,shape:s},version);
   if(!body.isConnected)return;
   const notice=body.querySelector('.notice');
   if(!result||version!==S.version){
     notice.textContent='The selection changed. Close this view and select the shape again.';
     return;
   }
   notice.remove();
   const {totals:r,years,locations}=result;
   const ks=el('div','kpis',undefined,body);
   kpi(ks,'REPORTS',fmt(r.Reports),s+' · '+S.from+'–'+S.to);
   kpi(ks,'MEAN SCORE',r.Reports?(r.Score/r.Reports).toFixed(2):'—','Supplied score / 10');
   kpi(ks,'MEAN DURATION',r.Reports?(r.Duration/r.Reports/60).toFixed(1)+' min':'—','Reported duration');
   btn('Filter dashboard to '+s,()=>{
     S.shape=s;controls.shape.value=s;S.page='Overview';closeModal();refresh();
   },body);
   body.dataset.shape=s;
   body.dataset.period=S.from===S.to?'month':'year';
   const timeline=el('h3','',S.from===S.to?'Monthly reports':'Annual reports',body);
   window.FieldGuide?.add(timeline,'shapeTime');
   line(body,years);
   const countries=el('h3','','Sample records by country',body);
   window.FieldGuide?.add(countries,'shapeMap');
   globe(body,locations,v=>{
     S.shape=s;controls.shape.value=s;S.page='Overview';selectCountry(v);
   },s);
 }catch{
   if(!body.isConnected)return;
   body.querySelector('.notice')?.remove();
   el('p','error','This shape could not be loaded. Close this view and try again.',body);
 }
}
function drawLibrary(){let library=el('div','library',undefined,view);refs.forEach(([name,cl,description,id])=>{let b=btn('',()=>modal(name+' / '+cl,p=>{signature(name,p);el('p','sub',description,p);el('p','notice','Illustrative video reference. The source classifications are independent of the Observatory filters.',p);let a=el('a','','Open Skywatcher reference ↗',p);a.href='https://www.youtube.com/watch?v='+id;a.target='_blank';a.rel='noopener noreferrer'}),library,'glass shape-card');el('div','ref',cl,b);signature(name,b);el('h3','',name,b);el('p','',description,b);el('span','tiny','View classification',b)})}
async function drawArchive(){
 const key=(S.archiveVersion||0)+1;S.archiveVersion=key;
 const scope={country:S.country,shape:S.shape,evidence:S.evidence,from:S.from,to:S.to};
 const layout=el('div','archive-layout',undefined,view);
 const {p}=panel('Matching sample records','Newest first',layout,'rows');
 p.classList.add('archive-records');
 const msg=el('p','status','Loading sighting records…',p);msg.setAttribute('role','status');
 const navigation=el('div','archive-navigation',undefined,p);
 const host=el('div','table-wrap',undefined,p);host.setAttribute('aria-label','Sighting records');host.tabIndex=0;host.setAttribute('role','region');
 const mapPanel=panel('Archive around the world','DRAG TO ROTATE · SELECT A COUNTRY',layout,'globe');
 const current=()=>host.isConnected&&S.archiveVersion===key&&S.page==='Archive';
 if(!S.ds){msg.textContent='The sightings dataset is still loading.';btn('Retry records',()=>{if(S.ds)draw();else boot()},p);return}
 try{
  const all=S.rows||await readWorkbookRows();if(!current())return;
  const rows=all.filter(r=>{
   const year=rowYear(r.date);
   return (scope.country==='All'||r.location===scope.country)&&(scope.shape==='All'||r.shape===scope.shape)&&(scope.evidence==='All'||r.evidence===scope.evidence)&&year>=scope.from&&year<=scope.to;
  });
  status.textContent='';stamp.textContent='CSV snapshot · Opened '+S.loadedAt+' · '+scope.from+'–'+scope.to;
  const counts=new Map();rows.forEach(r=>counts.set(r.location,(counts.get(r.location)||0)+1));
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
   let previous=btn('← Previous',()=>{page--;renderRecords();host.focus()},navigation,'archive-page');previous.disabled=page===0;
   el('span','tiny','PAGE '+fmt(page+1)+' / '+fmt(pages),navigation);
   let next=btn('Next →',()=>{page++;renderRecords();host.focus()},navigation,'archive-page');next.disabled=end>=rows.length;
   if(!rows.length){el('p','empty','No matching sightings.',host);return}
   const table=el('table','',undefined,host);table.setAttribute('aria-label','Sighting archive');
   const head=el('thead','',undefined,table),tr=el('tr','',undefined,head);
   ['ID','Date','Location','Shape','Evidence flag','Supplied score / 10','Minutes'].forEach(k=>{let th=el('th','',k,tr);th.setAttribute('scope','col')});
   const tbody=el('tbody','',undefined,table);
   rows.slice(begin,end).forEach(r=>{const line=el('tr','',undefined,tbody);
    const cells=[r.sighting_id,r.date,r.location,r.shape,r.evidence,Number(r.credibility_score).toFixed(2),(Number(r.duration_seconds)/60).toFixed(1)];
    cells.forEach((v,i)=>{
     const cell=el('td','',String(v??'—'),line);
     cell.dataset.label=tr.cells[i].textContent;
    })});
   host.scrollTop=0;
  }
  renderRecords();el('p','notice','Country markers show approximate reference points. Evidence flags and scores are unverified.',p);
 }catch(e){if(!current())return;msg.textContent='Cannot load archive records: '+(e.message||e);btn('Retry records',()=>draw(),p)}
}

window.addEventListener('error',e=>{status.textContent='App error: '+e.message});window.addEventListener('unhandledrejection',e=>{status.textContent='App error: '+(e.reason?.message||e.reason)});
const civil=CivilianExplorer.create({S,el,svg,btn,fmt,pct,icon,kpi,signature,modal,panel,line,expandable,
 releaseBanner,area,view,status,draw,scene,stamp,attribution,heading,kicker,summary,overviewUI,folded:()=>folded,
 change(){
  S.version++;S.archiveVersion=(S.archiveVersion||0)+1;
  status.textContent='';stamp.textContent='';view.classList.remove('loading');view.removeAttribute('aria-busy');
  if(S.source==='sample'&&!sampleReady()){
    draw();
    if(S.ds)refresh();else boot();
    return;
  }
  if(S.source==='sample')stamp.textContent='CSV snapshot · Opened '+S.loadedAt+' · '+S.from+'–'+S.to;
  draw();
 }
});
async function boot(){
 const v=++S.version;
 sampleState('loading');
 view.querySelector('.sample-retry')?.remove();
 try{
  await readWorkbookRows();
  if(v!==S.version||S.source!=='sample')return;
  S.ds={name:'UFO Sightings CSV'};
  await refresh();
 }catch(e){
  if(v!==S.version||S.source!=='sample')return;
  sampleState('failed');
  status.textContent='Cannot load the dataset: '+(e.message||e);
  if(S.page!=='Classifications')btn('Retry loading',boot,view,'sample-retry');
 }
}
// A cold shared link must not construct an invisible globe, decode its maps
// or start background animation. Build Overview once on the first return.
overviewPending=labRoutes.includes(location.hash.split('?')[0]);
if(overviewPending)routeLab();
else draw();
ObservatoryRuntime.ready();
})();
