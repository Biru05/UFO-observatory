// Each entry answers one question, suggests a small experiment and gives a limit.
window.FieldGuide=(()=>{
 const notes={
  start:['Where should I start?','Each report records what someone described. Several people can describe the same event.','Pick a source and change one filter at a time. Select a chart’s ⓘ for help. Close the guide at any time to try a step.','Historical reports come from the public. Practice data opens a separate sample of 100,000 records. Adding the two totals would mix different collections.'],
  gallery:['What did people describe?','These illustrations explain words people use for shapes.','Open a card and compare its outline with another description.','A similar outline alone cannot identify an object.'],
  lab:['How do I test an idea?','Each tab asks a different question and uses the records named above it.','Choose an experiment. Change one setting and watch which numbers move.','Night Shift needs usable times. Other tabs can count reports without a usable hour, so totals can differ.'],
  evening:['Do reports cluster at night?','The outer mint ring shows how many reports fell between 8 pm and midnight as a share of all hours. The gold ring shows how much of a day those four hours take up.','Exclude evenings and see whether the busiest year changes. Restore all hours to compare again.','Four of 24 hours make up about 17% of a day. A larger share of reports in that window could reflect when people are outside.'],
  coverage:['Who is missing from the map?','The ring shows the percentage of reports without a usable country. It includes all countries for the selected dates and hours.','Inspect unmapped reports, then show all countries again.','A report can have a date even when its location is missing. That explains why a timeline can include more records than a map.'],
  counts:['What do the cards count?','The total includes reports with and without a country marker. Peak year means the year with the most reports.','Compare the first total with the next two added together. Change the period and check again.','A tie means several years have the same highest count. The totals describe reports, which can include more than one account of an event.'],
  localCounts:['What do the cards count?','The report total includes mapped and unmapped rows. Median duration is the middle time when you sort the usable durations from shortest to longest. With two middle times, it is their average.','Check the number of usable durations under the median. Compare it with the report count, then try a different shape.','Missing, invalid and non-positive durations are left out of the median. Those reports still count. A dash means no usable duration.'],
  sample:['What does the sample measure?','Each row is a practice record. Mean means average. One very long report can raise the average duration.','Check the Yes count and the total beneath it before changing the evidence filter.','The Yes share uses the group before that filter. A Yes flag or a high supplied score cannot verify a sighting.'],
  shapeTime:['When did this shape appear?','Each point counts records for one period.','Drag the slider or press an arrow key. Compare the selected point with its neighbour.','The sample is for practice. A peak describes these records and cannot establish a real change in sightings.'],
  shapeMap:['Where was this shape recorded?','Markers group the selected shape by country.','Choose a country in the list to see its count. Use Filter to apply that country and shape to the dashboard.','A marker represents the whole country. Its position cannot tell you where an individual report came from.'],
  releaseClock:['When were files made public?','Disclosed counts files by release date. The large file count is for one batch. The running total includes earlier batches.','Move the slider to another release and compare the batch sizes. Choose Play to resume.','Release 01 lists 158 files in Disclosure Archives. The separate PURSUE index has 162 entries. They use different inventories.'],
  releaseBars:['Which release had the most files?','Each bar represents one release. Taller bars mean more files in that batch.','Select the tallest bar and compare its file count with another release.','One file can describe several events. Its release date tells you when it became public.'],
  timeline:['When were reports most frequent?','Read left to right through time. Higher points mean more reports. Use the legend to tell any comparison lines apart.','Drag the slider or press its arrow keys. Compare the highlighted point with the one just before it.','Compare the peak with its neighbours. One tall point can make a quiet period look like a long rise.'],
  globe:['Where were reports recorded?','Markers group records by country. A marker represents a whole country, even when it appears over one city.','Drag to rotate, then choose a country. Check the count alongside the map.','More reports can reflect population or access to reporting. Counts alone cannot tell you the chance of a sighting.'],
  gap:['Why is there no globe?','None of the matching reports has a country the globe can place. Check the total and the unmapped count together.','Try All countries or widen the date range to look for mapped reports.','A missing marker can mean a missing or unsupported country code. You may still find the report in the archive.'],
  pair:['Which country reported more?','Each country has its own line on the same scale. The total above the chart includes every mapped country in the selection.','Choose two countries and select View pair. Move the slider to see whether the gap changes over time.','A larger count may reflect more people or easier access to reporting. A country marker cannot locate a particular sighting.'],
  country:['Why is there only one line?','Only one country has mapped reports in this selection. The line shows how its count changed over time.','Use the slider to inspect a period. To compare countries, close Earth explorer and choose All countries in the dashboard.','Rows with no mapped country remain in the main total. This can make it higher than the total on Earth.'],
  earthTime:['What changed in this period?','Read the chart from left to right. A higher point means more reports for that country. The legend gives the exact counts.','Move the slider one step or use Play and Pause. Choose All months or All years to see the full period.','An empty period means there are no matching reports in this collection. It cannot tell us what people saw but never reported.'],
  atlas:['What does a pin mean?','Case places are locations mentioned in files. The Reports layer groups records by country. World cities includes places even if nobody filed a report.','Choose a layer, search for a place and select a result to inspect its details.','A city marker can represent many records. Check the precision notes before interpreting two nearby pins.'],
  shapes:['Which descriptions are common?','Each number counts reports using that label. A longer bar means a larger share of the selected reports.','Choose a shape to explore it. Compare the share as well as the count when changing filters.','A shape can account for a larger share even if its count falls, when the total falls faster.'],
  changes:['Did descriptions change?','Each pair of bars compares the same label in 2000–06 and 2007–13. Both bars use the same scale.','Open a card to see the counts behind both percentages. This comparison always includes every country and hour.','A rise from 10% to 12% is 2 percentage points, shown as +2 pp. The words people use can change over time.'],
  share:['Is a shape more common here?','The bar shows your selection. The thin mark shows the whole sample. The difference is measured in percentage points (pp).','Choose a country and compare the two marks for the same shape.','12 out of 100 and 120 out of 1,000 are both 12%. Shares let you compare groups of different sizes.'],
  scores:['Where do scores cluster?','Each bar counts records in a one-point score range. Taller bars mean more records in that range.','Change the country and see whether the tallest bar moves to a different range.','A score is a value supplied with the sample. A score of 8 does not mean an 80% chance of being real.'],
  archive:['What does each row represent?','Each row groups one year of reports. The evening share compares evening reports with all hours for that year.','Compare the busiest year with the year that has the largest evening share. Are they the same?','A year with fewer reports can still have a larger evening share. For instance, 4 of 10 is a larger share than 6 of 20.'],
  records:['How do I explore the archive?','The public summary groups reports by year. The sample and local files show individual records.','Pick a country and narrow the period. Look at how the table and the globe change together.','Several reports can describe a single event. The number of rows alone cannot tell you how many events occurred.'],
  rows:['How do I read the records?','Each row is one report. The newest appear first. When there are several pages, use Next to see older reports.','Compare two rows from the same period. Check whether their places and descriptions also match.','Similar details can come from independent witnesses or repeated accounts. Check the source before counting distinct events.'],
  files:['What does the index count?','Each entry describes a file in the first release. One incident can have a video, a report and several other files.','Search for a place. Open two matches and compare dates and file descriptions.','Different indexes can count attachments differently. Compare totals only when both indexes count the same thing.'],
  library:['How do I check an account?','The reading room groups material from an independent collection. One case can link to several documents.','Open a case and compare the accounts. Look for details that came from different witnesses.','A later summary may repeat the original report. Look for the earliest account and check who wrote it.'],
  trails:['What does a trail show?','Each trail points to an archive or collection. Its dates can describe a span of paperwork about one event.','Choose a record. Compare its description with the source and check what the dates refer to.','Some files have been lost or withheld. A gap in the archive cannot tell us that nobody reported anything.'],
  states:['Which states stand out?','The colour key compares reports with the expected count for this month. A state above expectations can still have few reports.','Choose a state and read both counts. Use the arrow keys to compare another state.','Two reports against one expected give the same ratio as 200 against 100. The smaller group can change much more with one extra report.'],
  annual:['Was it just one busy year?','Each bar compares one year with its own expected count. The 1× line means the two counts match.','Check how many years are above the line. Then compare without the busiest date.','The combined ratio can be large because of one unusual year. Check the yearly counts before describing a recurring pattern.'],
  hours:['Does the time window matter?','Each comparison uses a different set of hours. Look for a change in the ratio when evenings are removed.','Compare all hours with the other hours. Does the month still stand out?','A smaller gap suggests that evening reports contributed to the pattern. It does not explain what people saw.'],
  replay:['Why are the bars different?','Each bar counts records for a period. With civilian reports, the two series count observations and postings. Disclosed counts files per release.','Select a bar or move the slider. Compare the period with the one before it.','A report can appear in two different periods depending on which date you use. Adding the two series would count reports twice.'],
  monthly:['Did the busiest month change?','Each pair compares one month before and after your exclusions. The tallest bar in each series marks its busiest month.','Select a month and compare its rank before and after excluding the peak dates.','A month can rise in rank while losing reports if other months lose more.'],
  removed:['Where did the reports go?','Read the steps in order. Each step subtracts only reports that survived the previous rules.','Turn on two exclusions. Compare the final total with the adjusted count above.','A July 4 evening report can match two rules. It leaves the count only once.'],
  release:['When did this become public?','This collection tracks places mentioned in released files. Several files can concern the same event.','Select a location and read the linked source. Compare the event date with the release date.','A new release can describe an event decades earlier. Counting files is different from counting events.'],
  night:['Was this date unusual?','Gold bars count reports by hour. Mint marks the average for the same weekday one week earlier and later.','Select an hour, then exclude evenings. Does the gap shrink?','A value of 2× means twice the nearby average. Even a large gap cannot tell us what caused it.'],
  repeat:['Does the pattern repeat?','Each button is one year. An upward triangle means the count on your date exceeded the average of the two nearby days.','Choose a year. Read its count and nearby average, then change the date or exclusions.','If the nearby days had 2 and 5 reports, their average is 3.5. That is why the comparison can have a decimal.'],
  vault:['How old are these records?','The number counts entries where the gap between the incident year and release year reached the slider setting.','Raise the age limit. Watch how many records still qualify.','Missing dates create a range. The low end assumes none qualify and the high end assumes all qualify.'],
  closed:['What did investigators conclude?','Each bar shows how many out of every 100 closed cases fell into one explanation.','Set your estimate and reveal the results. Compare the longest bar with your guess.','Cases with clear explanations may be easier to close. Applying these percentages to open cases could mislead.'],
  radar:['Which months stand out?','Compare reported counts with the expected pattern you chose. A ratio above 1 means more than expected.','Choose a state and month. Switch from equal reports per day to matching the other states. Does the gap remain?','Look across years and try omitting July 4. A single busy day can change an entire month’s result.'],
  test:['Could the gap be a coincidence?','A diamond flags a difference that passed a stricter check because many comparisons were made.','Open Inspect test and compare the actual count with the expected count. Check the size of the gap too.','A small p-value means a gap this large or larger would be unusual if the expected pattern held. It cannot identify a cause.'],
  time:['What changes over time?','Observed uses the date someone saw something. Posted uses the date it entered the archive. Disclosed counts released files.','Move the time slider one step at a time. Track the same state across periods or compare release batches.','Larger circles mean more reports. Use Fit 50 to see all states. A jump in the Posted view can reflect a batch of late entries.'],
  graph:['How are the records linked?','Each point stands for an item. Follow the key to distinguish a source link from a similarity between items.','Choose a neighbour, read why it is connected and follow the trail back to your starting point.','Two accounts can share details or repeat one source. A connection alone cannot confirm that two events are the same.'],
  what:['Would the result change?','Original counts include the full group. Adjusted counts leave out records that meet your exclusions. Rank 1 means the highest count.','Change one rule at a time and compare the ranks.','The breakdown removes each report once, even if it matches two rules. This tests how much the result depends on your choices.'],
  map:['Where did the change happen?','Read the map key and compare the original and adjusted numbers for the same place.','Use the location menu to compare two states. Use the breakdown to see which rule removed records.','Removing 10 of 20 records halves the group. Removing 10 of 100 changes it by only a tenth.']
 }
 // Resolve instructions when help opens, including after a shared link or a tab change.
 function content(button){
  const key=button.dataset.topic
  const entry=notes[key]
  const suggest=action=>[entry[0],entry[1],action,entry[3]]
  if(key==='coverage'||key==='evening'){
   if(button.dataset.action==='empty')return suggest('Try a wider date range or change your filters to find reports for this comparison.')
   if(button.dataset.action==='restore')return suggest(key==='coverage'
    ?'Choose Show all countries to compare the map with the full group for these dates and hours.'
    :'Choose Restore all hours. Check whether the busiest year changes.')
  }
  if(key==='shapeTime'||key==='shapeMap'){
   const {shape,period}=button.closest('.modal').dataset
   const read=key==='shapeTime'
    ?'Each point counts '+shape+' records for one '+period+' in the filtered sample. Higher points mean more records.'
    :'Each marker counts '+shape+' records for a whole country in the filtered sample.'
   return [entry[0],read,entry[2],entry[3]]
  }
  if(key==='time'||key==='replay'){
   const mode=button.closest('#machine').dataset.timeline
   if(mode==='released')return notes[key==='time'?'releaseClock':'releaseBars']
   if(key==='time'&&mode){
    const posted=mode==='posted'
    return [entry[0],posted?'Posted groups reports by when they entered the archive. Larger circles mean more postings.':'Observed groups reports by when someone saw something. Larger circles mean more reports.',
     'Move the slider one period. Compare the same state in Observed and Posted. Use Fit 50 to see every state.',
     'A batch of late entries can cause a jump in Posted. The same report can appear in different months in these two views.']
   }
  }
  if(['what','monthly','removed'].includes(key)){
   const panel=button.closest('#counterfactual')
   const get=id=>panel.querySelector('#cf-'+id)
   if(get('ready').hidden)return suggest('Wait for the historical counts to load before comparing months.')
   const on=id=>get(id).getAttribute('aria-pressed')==='true'
   const holiday=on('holiday'),evening=on('evening'),peaks=on('peaks')
   if(key==='monthly')return suggest('Choose a month, then turn '+(peaks?'off':'on')+' Exclude peak dates. Compare its rank before and after the change.')
   if(key==='removed')return suggest(get('reset').disabled
    ?'Turn on Exclude evenings. Follow the subtraction from Original to Adjusted.'
    :'Compare the last number with Adjusted. Then clear exclusions to see the original count.')
   if(get('place').value!=='US'||get('month').value!=='6')return suggest('Compare the two ranks for this month. For a national example, choose July across the US. It applies both July 4 and evening exclusions.')
   if(peaks||holiday&&evening)return suggest('Choose Clear exclusions first. Turn on Exclude July 4, then Exclude evenings. Watch July’s rank after each step.')
   if(holiday||evening)return suggest('Keep the current rule on. Turn on '+(holiday?'Exclude evenings':'Exclude July 4')+' and compare July’s count and rank.')
   return suggest('Turn on Exclude July 4, then Exclude evenings. Watch July’s rank after each step.')
  }
  return entry
 }
 function make(tag,parent,content){
  const el=document.createElement(tag)
  if(content)el.textContent=content
  parent.append(el)
  return el
 }
 function action(parent,text,fn){
  const b=make('button',parent,text)
  b.type='button'
  b.onclick=fn
  return b
 }
 // Read existing labels only. No copies of the data, filter changes or URL writes.
 function example(button){
  const root=button.closest('dialog,.modal,main')
  const text=selector=>root?.querySelector(selector)?.textContent.trim()
  const topic=button.dataset.topic
  if(topic==='earthTime')return root.querySelector('.earth-track')?.getAttribute('aria-valuetext')
  if(topic==='pair')return text('.earth-delta')
  if(topic==='time'||topic==='replay')return text('#tm-period')
  if(topic==='timeline'||topic==='shapeTime')return button.closest('.panel,.modal')?.querySelector('.scrubber')?.getAttribute('aria-valuetext')
  if(topic==='localCounts'){
   const median=text('.kpi:nth-child(4) strong')
   const usable=text('.kpi:nth-child(4) small')
   return median==='—'?usable:median+' median · '+usable
  }
  if(topic==='counts'){
   const [total,mapped,missing]=Array.from(root.querySelectorAll('.kpi strong'),n=>n.textContent)
   if(missing)return mapped+' mapped + '+missing+' unmapped = '+total+' reports'
  }
  if(topic==='sample')return text('.kpi:nth-child(2) small')
  if(topic==='evening'||topic==='coverage')return text('.finding-copy p')
  if(topic==='night')return text('#totals')
  if(topic==='repeat')return text('#ns-detail')
  if(topic==='vault')return text('#threshold')
  if(topic==='annual')return text('#rad-repeat')
  if(topic==='radar')return text('#rad-counts')
  if(topic==='what'&&text('#cf-original'))return text('#cf-scope')+' · '+text('#cf-original')+' ('+text('#cf-rank-before')+') → '+text('#cf-adjusted')+' ('+text('#cf-rank-after')+')'
  if(topic==='monthly')return text('#cf-year')
 }

 let tip,owner,timer,anchor,restoring=false
 function onScroll(event){
  // A pending scroll event can arrive after a new tooltip is already positioned.
  const box=owner?.getBoundingClientRect()
  if(event.target instanceof Element||!box||!owner.isConnected||box.top!==anchor.top||box.left!==anchor.left)hideTip()
 }
 function hideTip(){
  clearTimeout(timer)
  if(!tip)return
  owner.removeAttribute('aria-describedby')
  tip.remove()
  tip=owner=null
  window.removeEventListener('scroll',onScroll,true)
  window.removeEventListener('resize',hideTip)
  window.removeEventListener('keydown',dismissTip,true)
 }
 function dismissTip(e){
  if(e.key!=='Escape')return
  e.preventDefault()
  e.stopPropagation()
  hideTip()
 }
 function scheduleHide(){
  clearTimeout(timer)
  timer=setTimeout(hideTip,160)
 }
 function preview(b){
  if(restoring)return
  clearTimeout(timer)
  if(owner===b)return
  hideTip()
  owner=b
  tip=make('div',b.closest('dialog')||document.body,content(b)[1])
  tip.className='fg-tip'
  tip.setAttribute('role','tooltip')
  tip.id='fg-hint'
  b.setAttribute('aria-describedby',tip.id)
  tip.onpointerenter=()=>clearTimeout(timer)
  tip.onpointerleave=scheduleHide
  const r=b.getBoundingClientRect()
  anchor=r
  const {width,height}=tip.getBoundingClientRect()
  const x=Math.min(innerWidth-width-10,Math.max(10,r.left+(r.width-width)/2))
  const y=r.top>=height+12?r.top-height-7:r.bottom+7
  tip.style.left=x+'px'
  tip.style.top=Math.max(6,Math.min(innerHeight-height-6,y))+'px'
  window.addEventListener('scroll',onScroll,true)
  window.addEventListener('resize',hideTip)
  window.addEventListener('keydown',dismissTip,true)
 }

 function open(origin){
  hideTip()
  const root=origin.closest('dialog,.modal')||origin.closest('main')
  if(!root)return
  const steps=[...root.querySelectorAll('.fg-button')].filter(b=>b.getClientRects().length)
  let index=steps.indexOf(origin)
  if(index<0)return
  root.dispatchEvent(new Event('guideopen'))
  const box=make('dialog',document.body)
  box.className='fg-sheet'
  box.setAttribute('aria-labelledby','fg-title')
  box.setAttribute('aria-describedby','fg-read')
  function exit(){
   window.removeEventListener('hashchange',exit)
   steps[index].classList.remove('fg-current')
   restoring=true
   box.close()
   box.remove()
   const target=steps[index].isConnected?steps[index]:root.querySelector('.fg-guide')
   target?.focus({preventScroll:true})
   restoring=false
  }
  window.addEventListener('hashchange',exit,{once:true})
  box.onkeydown=e=>{
   if(e.key!=='Tab')return
   const controls=box.querySelectorAll('button,summary')
   const first=controls[0],last=controls[controls.length-1]
   if(e.shiftKey&&(e.target===first||e.target.id==='fg-title')){
    e.preventDefault()
    last.focus()
   }else if(!e.shiftKey&&e.target===last){
    e.preventDefault()
    first.focus()
   }
  }
  box.oncancel=e=>{e.preventDefault();exit()}
  box.onclick=e=>{
   const r=box.getBoundingClientRect()
   if(e.target===box&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))exit()
  }
  function show(i){
   steps[index].classList.remove('fg-current')
   index=i
   const b=steps[i]
   const [title,read,tryIt,limit]=content(b)
   box.replaceChildren()
   const top=make('div',box)
   make('span',top,steps.length===1?'Field guide':'Field guide  /  '+(i+1)+' of '+steps.length)
   action(top,'Close ×',exit)
   const h=make('h2',box,title)
   h.id='fg-title'
   h.tabIndex=-1
   h.setAttribute('aria-describedby','fg-read')
   make('p',box,read).id='fg-read'
   const value=example(b)
   if(value)make('p',box,value).className='fg-example'
   const p=make('p',box)
   make('b',p,'Try this  ')
   p.append(tryIt)
   const more=make('details',box)
   make('summary',more,'What to keep in mind')
   make('p',more,limit)
   if(steps.length>1){
    const row=make('div',box)
    if(i)action(row,'← Back',()=>show(i-1))
    const last=i===steps.length-1
    action(row,last?'Finish':i?'Next →':'Start tour →',()=>last?exit():show(i+1)).className='fg-next'
   }
   if(box.open){
    b.scrollIntoView({block:'center',behavior:'instant'})
    if(!b.closest('dialog,.modal'))window.scrollBy({top:innerHeight*.29,behavior:'instant'})
   }
   b.classList.add('fg-current')
   const rect=b.getBoundingClientRect()
   box.classList.toggle('fg-above',rect.top>innerHeight*.5)
   box.classList.toggle('fg-left',rect.left>innerWidth*.5)
   if(!box.open)box.showModal()
   h.focus({preventScroll:true})
   box.scrollTop=0
  }
  show(index)
 }
 function topic(b,key){
  b.dataset.topic=key
  if(owner===b)hideTip()
  const [title,read]=content(b)
  b.setAttribute('aria-description',read)
  b.setAttribute('aria-label',b.classList.contains('fg-guide')?'Guide to this view':'Help · '+title)
 }
 function add(parent,key,guide=false){
  if(!parent||!notes[key])return
  // Keep button labels out of heading names and the regions they label.
  if(parent.matches('h1,h2,h3')){
   const heading=parent
   if(heading.parentElement.classList.contains('fg-heading')){
    parent=heading.parentElement
    parent.querySelector('.fg-button')?.remove()
   }else{
    parent=document.createElement('div')
    parent.className='fg-heading'
    heading.replaceWith(parent)
    parent.append(heading)
   }
  }
  const b=action(parent,guide?'Guide':'',()=>open(b))
  b.className='fg-button'+(guide?' fg-guide':'')
  topic(b,key)
  b.setAttribute('aria-haspopup','dialog')
  // A dialog closing under a stationary cursor also fires pointerenter.
  // Wait for real pointer movement so the hint cannot cover the next control.
  // Let a click or a scroll finish before showing a pointer hint. Keyboard
  // focus still shows the hint immediately, with no delay for touch activation.
  let hoverTimer
  const cancelHover=()=>clearTimeout(hoverTimer)
  b.onpointermove=e=>{
   if(e.pointerType!=='mouse'||e.buttons)return
   cancelHover()
   if(owner===b){clearTimeout(timer);return}
   hoverTimer=setTimeout(()=>{
    if(b.isConnected&&b.matches(':hover')&&document.elementFromPoint(e.clientX,e.clientY)===b)preview(b)
   },180)
  }
  b.onpointerdown=cancelHover
  b.onpointerleave=()=>{cancelHover();if(owner===b)scheduleHide()}
  b.onfocus=()=>{
   if(!restoring&&b.matches(':focus-visible'))requestAnimationFrame(()=>{
    if(document.activeElement===b)preview(b)
   })
  }
  b.onblur=()=>{cancelHover();if(owner===b)hideTip()}
  return b
 }
 function lab(host){
  for(const anchor of host.querySelectorAll('[data-guide]')){
   const key=anchor.dataset.guide
   add(anchor,key,key==='lab')
  }
 }
 function refresh(panel){
  for(const button of panel.querySelectorAll('.fg-button'))topic(button,button.dataset.topic)
 }
 return {add,topic,lab,refresh}
})()
