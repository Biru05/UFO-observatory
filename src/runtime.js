/* Only public, versioned assets use this reader. Never send local files or
   selections to a server. The timeout covers both headers and response body. */
const ObservatoryRuntime=(()=>{
  const failed=new Set();
  async function read(path,format='json',options={},limit=30000){
    const key=String(path);
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),limit);
    try{
      const response=await fetch(path,{
        ...(failed.has(key)?{cache:'reload'}:{}),
        ...options,signal:controller.signal
      });
      if(!response.ok)throw Error('Snapshot request failed (HTTP '+response.status+').');
      const data=await response[format]();
      failed.delete(key);
      return data;
    }catch(error){
      failed.add(key);
      if(controller.signal.aborted)throw Error('The download took too long. Check your connection and retry.');
      throw error;
    }finally{
      clearTimeout(timer);
    }
  }

  // A failed static script cannot be recovered by the application it prevented
  // from starting. Keep the plain HTML fallback until that entry point is ready.
  const note=document.querySelector('#launch');
  let failedBoot=false;
  function fail(){
    if(!note?.isConnected)return;
    failedBoot=true;
    note.querySelector('strong').textContent='The dashboard could not start.';
    note.querySelector('span').textContent='Check your connection and reload to try again. Your link will be preserved.';
    note.dataset.failed='true';
    const page=document.querySelector('#app,main.lab');
    if(page)page.hidden=true;
  }
  function onError(event){
    if(event.target?.tagName==='SCRIPT'||event.error)fail();
  }
  if(note){
    note.querySelector('a').onclick=event=>{event.preventDefault();location.reload()};
    window.addEventListener('error',onError,true);
    document.addEventListener('DOMContentLoaded',fail,{once:true});
  }
  function ready(){
    window.removeEventListener('error',onError,true);
    document.removeEventListener('DOMContentLoaded',fail);
    if(!failedBoot)note?.remove();
  }
  // Coalesce geometry changes. A write during observer delivery can enqueue
  // another resize in the same rendering cycle, especially in a WebKit dialog.
  function observeSize(node,render){
    let frame=0;
    const observer=new ResizeObserver(()=>{
      if(frame)return;
      frame=requestAnimationFrame(()=>{
        frame=0;
        if(node.isConnected)render();
      });
    });
    observer.observe(node);
    return {disconnect(){
      observer.disconnect();
      cancelAnimationFrame(frame);
      frame=0;
    }};
  }
  const kaggle='https://www.kaggle.com/datasets';
  function resourceLink(parent,label,href,style=''){
    const link=document.createElement('a');
    link.className=style;
    link.textContent=label;
    link.href=href;
    link.target='_blank';
    link.rel='noopener noreferrer';
    link.setAttribute('aria-label',label.replace(' ↗','')+' (opens in a new tab)');
    parent.append(link);
  }

  // One footer for the dashboard and both ways of opening Signal Lab.
  function credits(parent){
    const bar=document.createElement('div');
    bar.className='credits-bar';
    bar.setAttribute('role','group');
    bar.setAttribute('aria-label','Credits and acknowledgements');
    const heading=document.createElement('strong');
    heading.textContent='Credits & acknowledgements';
    const note=document.createElement('span');
    note.textContent='Independent, non-commercial educational project';
    const links=document.createElement('div');
    links.className='credit-sources';
    for(const [name,url] of [
      ['Kaggle datasets',kaggle],
      ['National UFO Reporting Center','https://nuforc.org/'],
      ['PURSUE','https://www.war.gov/UFO/release/01/'],
      ['Disclosure Archives','https://disclosurearchives.com/data'],
      ['Dr. Steven Greer','https://drstevengreer.com/document-library/'],
      ['Skywatcher','https://skywatcher.ai/research/tetra'],
      ['D3.js','https://d3js.org/']
    ])resourceLink(links,name,url);
    resourceLink(links,'All sources & licences ↗','./credits.html','credits-link');
    bar.append(heading,note,links);
    parent.append(bar);
  }

  return {read,ready,observeSize,credits,resourceLink,kaggle,get failed(){return failedBoot}};
})();
