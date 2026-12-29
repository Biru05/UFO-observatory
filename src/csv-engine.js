/* CSV parsing and validation run in a disposable worker. Only validated rows
   return in small batches. A browser that blocks workers uses the same parser. */
const CsvEngine=(()=>{
 // Identify the original practice file locally. A matching digest does not confer reuse rights.
 const sample=Object.freeze({rows:100000,integrity:'sha256-1ydcAwb0h2DcFrIseYbItgEETjzxbIjX5pHtmfFJqTQ='});
 function parse(text,options,progress){
  const {countries,shapes}=options;
  function parseCSV(text,progress){
    const codeNames=new Map(options.codes),unplaced=options.unplaced;
    const parsed=d3.csvParseRows(text.replace(/^\uFEFF/,''));
    const keys=(parsed.shift()||[]).map(k=>k.trim().toLowerCase());
    const required=['datetime','country','shape','city','state','duration (seconds)'];
    if(!required.every(k=>keys.includes(k))||new Set(keys).size!==keys.length)
      throw Error('Use a scrubbed CSV with datetime, country, shape, city, state and duration (seconds).');
    const fields=Object.fromEntries(keys.map((key,i)=>[key,i]));
    const malformed=[];
    const rows=[];
    let invalid=0,midnight=0,otherCodes=0;
    for(const [i,item] of parsed.entries()){
      if(!(i%10000))progress('Checking local rows',i,parsed.length);
      if(item.length!==keys.length){malformed.push(i+1);continue}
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
    if(!rows.length&&malformed.length)throw Error('No valid reports. Check column counts in data rows '+malformed.slice(0,20).join(', ')+'.');
    if(!rows.length)throw Error('No valid reports. Expected M/D/YYYY HH:MM in the datetime column.');
    rows.sort((a,b)=>b.date.localeCompare(a.date)||b.time.localeCompare(a.time)||a.id-b.id);
    return {rows,malformed,invalid,midnight,otherCodes};
  }

  if(options.local)return parseCSV(text,progress);
  const rows=d3.csvParse(text.replace(/^\uFEFF/,''));
  const required=['description','sighting_id','date','location','shape','evidence','duration_seconds','credibility_score'];
  const missing=required.filter(k=>!rows.columns.includes(k));
  if(missing.length)throw Error('Dataset is missing columns: '+missing.join(', '));
  if(rows.length!==options.expectedRows)throw Error('The sample row count does not match this release. Check the file and try again.');
   const ids=new Set(),descriptions=new Set(),places=new Map(),shapeCounts=new Map(),dates=new Map();
   let first=null,last=null,lateDays=0;
   for(const [index,row] of rows.entries()){
    if(!(index%10000))progress('Checking sample rows',index,rows.length);
    const score=Number(row.credibility_score),duration=Number(row.duration_seconds);
    const date=row.date?.trim()||"";
    let year=dates.get(date);
    if(year===undefined && /^\d{4}-\d{2}-\d{2}$/.test(date)){
      const stamp=Date.parse(date);
      if(Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===date){
        year=Number(date.slice(0,4));
        dates.set(date,year);
      }
    }
    if(!row.sighting_id?.trim()||ids.has(row.sighting_id.trim())||!row.description?.trim()||
      !year||year<1900||year>2024||!countries.includes(row.location)||
      !shapes.includes(row.shape)||!['Yes','No'].includes(row.evidence)||
      !row.credibility_score?.trim()||!Number.isFinite(score)||score<1||score>10||
      !row.duration_seconds?.trim()||!Number.isFinite(duration)||duration<0){
     throw Error('Invalid record at CSV row '+(index+2)+'. Check its ID, date, categories and numeric fields.');
    }
    row.sighting_id=row.sighting_id.trim();
    ids.add(row.sighting_id);
    descriptions.add(row.description.trim());
    places.set(row.location,(places.get(row.location)||0)+1);
    if(Number(date.slice(-2))>28)lateDays++;
    if(!first||date<first)first=date;
    if(!last||date>last)last=date;
    shapeCounts.set(row.shape,(shapeCounts.get(row.shape)||0)+1);
    // Only transfer fields the dashboard uses, in a consistent order.
    rows[index]={sighting_id:row.sighting_id,date,year,location:row.location,shape:row.shape,
      duration_seconds:duration,evidence:row.evidence,credibility_score:score};
   }
  const fileShapes=Array.from(shapeCounts,([Shape,Reports])=>({Shape,Reports})).sort((a,b)=>b.Reports-a.Reports);
  progress('Ordering the archive');
  rows.sort((a,b)=>a.date===b.date?Number(b.sighting_id)-Number(a.sighting_id):a.date<b.date?1:-1);
  return {rows,fileShapes,profile:[{size:ids.size},{size:descriptions.size},lateDays,places,first,last]};
 }
 async function job({data:{file,options}}){
   try{
     const progress=(label,n,total)=>postMessage({label,n,total});
     progress('Reading CSV');
     const {rows,...meta}=parse(await file.text(),options,progress);
     for(let i=0;i<rows.length;i+=2000){
       postMessage({part:rows.slice(i,i+2000),total:rows.length});
     }
     postMessage({meta});
   }catch(e){postMessage({error:e.message||String(e)})}
 }
 const format=(label,n,total)=>label+(total?' · '+Math.floor(n*100/total)+'%':'…');
 async function read(file,options,notify){
   if(!options.local){
     notify('Checking the practice file on this device…');
     if(!globalThis.crypto?.subtle)throw Error('Use HTTPS or localhost to verify the practice file.');
     const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
     const actual='sha256-'+btoa(String.fromCharCode(...new Uint8Array(digest)));
     if(actual!==sample.integrity)throw Error('This is not the original practice CSV. Select the complete, unchanged file.');
   }
   if(!options.local)options={...options,expectedRows:sample.rows};
   const fallback=async()=>parse(await file.text(),options,(...args)=>notify(format(...args)));
   if(!window.Worker)return fallback();
   const vendor=document.getElementById('d3-source');
   const loader=vendor.src?'importScripts('+JSON.stringify(vendor.src)+');':vendor.textContent;
   const script=new Blob([loader,'\n;',parse.toString(),'\nself.onmessage=',job.toString(),';'],{type:'text/javascript'});
   const url=URL.createObjectURL(script);
   let worker;
   try{
     try{worker=new Worker(url)}catch{return fallback()}
     return await new Promise((resolve,reject)=>{
       const rows=[];
       worker.onerror=event=>{event.preventDefault();worker.terminate();resolve(fallback())};
       worker.onmessageerror=()=>reject(Error('Cannot read processed rows.'));
       worker.onmessage=({data})=>{
         if(data.error)return reject(Error(data.error));
         if(data.part){
           rows.push(...data.part);
           notify(format('Preparing dashboard',rows.length,data.total));
         }else if(data.meta)resolve({...data.meta,rows});
         else notify(format(data.label,data.n,data.total));
       };
       worker.postMessage({file,options});
     });
   }finally{worker?.terminate();URL.revokeObjectURL(url)}
 }
 // Seven bytes per original row. See tools/prepare_practice.py for the layout.
 async function snapshot(){
   const bytes=await ObservatoryRuntime.read('./data/practice.bin','arrayBuffer');
   const digest=await crypto.subtle.digest('SHA-256',bytes);
   const hex=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
   if(bytes.byteLength!==sample.rows*7||hex!=='597e6125ee40a7a7b91a82d04b3a5fcfa82c509adef447224f00b823f141037d')
     throw Error('Incomplete sample');
   const countries=['Australia','Brazil','Canada','China','Germany','India','UK','USA'];
   const shapes=['Cylinder','Disc','Orb','Triangle','Unknown'];
   const view=new DataView(bytes),dates=[],rows=[],places=new Map(),counts=new Map();
   const epoch=Date.UTC(1900,0,1);
   for(let i=0;i<sample.rows;i++){
     if(i&&i%20000===0)await new Promise(resolve=>setTimeout(resolve,0));
     const offset=i*7,day=view.getUint16(offset,true),flags=view.getUint8(offset+6);
     const date=dates[day]??=new Date(epoch+day*86400000).toISOString().slice(0,10);
     const location=countries[flags&7],shape=shapes[(flags>>3)&7];
     places.set(location,(places.get(location)||0)+1);
     counts.set(shape,(counts.get(shape)||0)+1);
     rows.push({sighting_id:String(i+1),date,year:+date.slice(0,4),location,shape,
       duration_seconds:view.getUint16(offset+2,true),evidence:flags&64?'Yes':'No',
       credibility_score:view.getUint16(offset+4,true)/100});
   }
   rows.sort((a,b)=>a.date===b.date?b.sighting_id-a.sighting_id:a.date<b.date?1:-1);
   const fileShapes=Array.from(counts,([Shape,Reports])=>({Shape,Reports})).sort((a,b)=>b.Reports-a.Reports);
   // The pinned original has one distinct description and no dates after day 28.
   return {rows,fileShapes,profile:[{size:rows.length},{size:1},0,places,rows[rows.length-1].date,rows[0].date]};
 }
 return {read,sample,snapshot};
})();
