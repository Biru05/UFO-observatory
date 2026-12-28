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
  return {read,ready,observeSize,get failed(){return failedBoot}};
})();
