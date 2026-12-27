// Public assets only. No row, search term or URL fragment goes to the loader.
const EvidenceBundle=(()=>{
 const assets=new Map()
 function read(name,ready){
  if(ready())return Promise.resolve()
  if(!assets.has(name)){
   const task=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='./src/'+name+'.js'
    script.onload=()=>ready()?resolve():reject(Error(name))
    script.onerror=()=>reject(Error(name))
    document.head.append(script)
   }).finally(()=>assets.delete(name))
   assets.set(name,task)
  }
  return assets.get(name)
 }
 function load(local){
  const jobs=[
   read('evidence-index',()=>typeof EvidenceIndex!=='undefined'),
   read('constellation',()=>typeof EvidenceSky!=='undefined')
  ]
  if(!local)jobs.push(read('report-groups',()=>typeof reportGroups!=='undefined'&&Array.isArray(reportGroups)))
  return Promise.all(jobs)
 }
 async function open(panel,replay){
  // Keep the requested public location across slow downloads and retries.
  const restore=()=>{
   if(panel.hidden||panel.closest('[hidden]'))return
   panel.restoreView(panel.requestedHash||location.hash)
   delete panel.requestedHash
  }
  if(panel.restoreView){restore();return}
  if(panel.dataset.loading)return
  panel.dataset.loading='yes'
  const msg=document.createElement('p')
  msg.setAttribute('role','status')
  msg.textContent='Opening the evidence catalogue…'
  panel.replaceChildren(msg)
  let cleanup
  try{
   await load(false)
   panel.replaceChildren()
   cleanup=EvidenceSky.mount(panel,replay)
   restore()
  }catch{
   cleanup?.()
   delete panel.restoreView
   // An interrupted download or mismatched aggregate snapshot can be retried.
   if(typeof reportGroups!=='undefined')reportGroups=undefined
   msg.textContent='The evidence catalogue could not be loaded or verified. '
   const retry=document.createElement('button')
   retry.textContent='Retry catalogue'
   retry.onclick=async()=>{
    await open(panel,replay)
    if(!panel.hidden&&panel.isConnected)panel.querySelector('button')?.focus()
   }
   msg.append(retry)
   panel.replaceChildren(msg)
  }finally{delete panel.dataset.loading}
 }
 async function local(rows,row,button){
  if(button.getAttribute('aria-busy')==='true')return
  button.setAttribute('aria-busy','true')
  button.textContent='Opening…'
  try{
   await load(true)
   if(button.isConnected&&button.getClientRects().length&&!document.querySelector('dialog[open]'))
    EvidenceSky.local(rows,row,button)
   button.textContent='Connect'
   button.setAttribute('aria-label','Connect row '+row.id)
  }catch{
   button.textContent='Retry'
   button.setAttribute('aria-label','Retry connection for row '+row.id)
  }finally{button.removeAttribute('aria-busy')}
 }
 return {open,local}
})()
