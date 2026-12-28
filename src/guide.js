// Each entry answers one question, suggests a small experiment and gives a limit.
window.FieldGuide=(()=>{
 const notes={
  start:['Where should I start?','Each report records what someone described. Several people can describe the same event.','Pick a source and change one filter at a time. Use the small i buttons for help with individual charts.','NUFORC collects public reports. The separate Kaggle sample is for practice. Adding the two totals would mix different collections.'],
  gallery:['What did people describe?','These illustrations explain words people use for shapes.','Open a card and compare its outline with another description.','A similar outline alone cannot identify an object.'],
  lab:['How do I test an idea?','Each tab asks a different question and uses the records named above it.','Choose an experiment. Change one setting and watch which numbers move.','Night Shift needs usable times. Other tabs can count reports without a usable hour, so totals can differ.'],
  evening:['Do reports cluster at night?','The mint ring shows the share of reports between 8 pm and midnight. Gold shows how much of a day those four hours occupy.','Exclude evenings and see whether the busiest year changes. Restore all hours to compare again.','Four of 24 hours make up about 17% of a day. A larger share of reports in that window could reflect when people are outside.'],
  coverage:['Who is missing from the map?','The ring counts reports without a usable country among all countries for these dates and hours.','Inspect unmapped reports, then show all countries again.','A report can have a date even when its location is missing. That explains why a timeline can include more records than a map.'],
  counts:['What do the cards count?','Reports includes both mapped and unmapped rows. A peak is the highest count in the selected years.','Compare the first total with the next two added together. Change the period and check again.','For local files, median duration is the middle of the usable times when sorted from shortest to longest. A dash means no usable value.'],
  sample:['What does the sample measure?','Each row is a practice record. Mean means average. One very long report can raise the average duration.','Check the Yes count and the total beneath it before changing the evidence filter.','The Yes share uses the group before that filter. A Yes flag or a high supplied score cannot verify a sighting.'],
  timeline:['When were reports most frequent?','Read left to right through time. Higher points mean more reports. Use the legend to tell any comparison lines apart.','Move the slider to read a point. Select a single year in the filters to see months instead.','Compare the peak with its neighbours. One tall point can make a quiet period look like a long rise.'],
  globe:['Where were reports recorded?','Markers group records by country. A marker represents a whole country, even when it appears over one city.','Drag to rotate, then choose a country. Check the count alongside the map.','More reports can reflect population or access to reporting. Counts alone cannot tell you the chance of a sighting.'],
  atlas:['What does a pin mean?','The active layer decides whether a point represents a case place, a report group or a city.','Choose a layer, search for a place and select a result to inspect its details.','A city marker can represent many records. Check the precision notes before interpreting two nearby pins.'],
  shapes:['Which descriptions are common?','The number is a count. The percentage tells you how many in every hundred selected reports use that label.','Choose a shape to explore it. Compare the share as well as the count when changing filters.','A shape can account for a larger share even if its count falls, when the total falls faster.'],
  changes:['Did descriptions change?','Each pair of bars compares the same label in 2000–06 and 2007–13. Both bars use the same scale.','Open a card to see the counts behind both percentages. This comparison always includes every country and hour.','A rise from 10% to 12% is 2 percentage points, shown as +2 pp. The words people use can change over time.'],
  share:['Is a shape more common here?','Compare each label in your selection with its share of the whole sample.','Choose a country and compare the two marks for the same shape.','12 out of 100 and 120 out of 1,000 are both 12%. Shares let you compare groups of different sizes.'],
  scores:['Where do scores cluster?','Each bar counts records in a one-point score range. Taller bars mean more records in that range.','Change the country and see whether the tallest bar moves to a different range.','A score is a value supplied with the sample. A score of 8 does not mean an 80% chance of being real.'],
  archive:['What does each row represent?','The public summary groups reports by year. Local files and the sample show individual records.','Narrow the date range and compare matching rows. Check the column headings before comparing values.','The evening share in the annual table uses all hours. A year with fewer reports can still have a larger evening share.'],
  release:['When did this become public?','This collection tracks places mentioned in released files. Several files can concern the same event.','Select a location and read the linked source. Compare the event date with the release date.','A new release can describe an event decades earlier. Counting files is different from counting events.'],
  night:['Was this date unusual?','Gold bars count reports by hour. Mint marks the average for the same weekday one week earlier and later.','Select an hour, then exclude evenings. Does the gap shrink?','A value of 2× means twice the nearby average. Even a large gap cannot tell us what caused it.'],
  repeat:['Does the pattern repeat?','Each button is one year. An up arrow means the selected date had more reports than its two comparison days averaged together.','Choose a year. Read its count and nearby average, then change the date or exclusions.','If the nearby days had 2 and 5 reports, their average is 3.5. That is why the comparison can have a decimal.'],
  vault:['How old are these records?','The number counts dated rows at least as old as the slider setting when the files were released.','Raise the age limit. Watch how many records still qualify.','Missing dates create a range. The low end assumes none qualify and the high end assumes all qualify.'],
  closed:['What did investigators conclude?','Each bar shows how many out of every 100 closed cases fell into one explanation.','Set your estimate and reveal the results. Compare the longest bar with your guess.','Cases with clear explanations may be easier to close. Applying these percentages to open cases could mislead.'],
  radar:['Which months stand out?','Compare reported counts with the expected pattern you chose. A ratio above 1 means more than expected.','Select a state and month. Switch from equal reports per day to the other states and check if the gap remains.','Look across years and try omitting July 4. A single busy day can change an entire month’s result.'],
  test:['Could the gap be a coincidence?','A diamond flags a difference that passed a stricter check because many comparisons were made.','Open Inspect test and compare the actual count with the expected count. Check the size of the gap too.','A small p-value means a result this extreme would be unusual under the assumed pattern. It cannot identify a cause.'],
  time:['What changes over time?','Each frame shows one period. On the globe, compare state totals for that period. The release view follows publication dates.','Move the time slider one step at a time. Track the same state across periods or compare release batches.','A sudden jump in published files can reflect a batch release. Check which date the view is using.'],
  graph:['How are the records linked?','Each point stands for an item. Follow the key to distinguish a source link from a similarity between items.','Choose a neighbour, read why it is connected and follow the trail back to your starting point.','Two accounts can share details or repeat one source. A connection alone cannot confirm that two events are the same.'],
  what:['Would the result change?','Original counts include the full group. Adjusted counts leave out records that meet your exclusions. Rank 1 means the highest count.','Try July across the US. Exclude July 4, then evenings. Compare the rank and count after each change.','The breakdown removes each report once, even if it matches two rules. This tests how much the result depends on your choices.'],
  map:['Where did the change happen?','Read the map key and compare the original and adjusted numbers for the same place.','Select a state and compare its drop with another state. Use the breakdown to see which rule removed records.','Removing 10 of 20 records halves the group. Removing 10 of 100 changes it by only a tenth.']
 }
 const panels={'Reporting timeline':'timeline','Sample records over time':'timeline','Country coverage':'globe','Archive around the world':'globe','Sample records by country':'globe','Reported shapes':'shapes','How did shape descriptions change?':'changes','Matching reports':'archive','Matching sample records':'archive','Reports by year':'archive','Shape share':'share','Scores in the dataset':'scores'}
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
 function open(origin){
  const root=origin.closest('dialog,.modal')||origin.closest('main')
  const steps=[...(root||document).querySelectorAll('.fg-button')].filter(b=>b.getClientRects().length)
  let index=steps.indexOf(origin)
  if(index<0)return
  const box=make('dialog',document.body)
  box.className='fg-sheet'
  box.setAttribute('aria-labelledby','fg-title')
  box.setAttribute('aria-describedby','fg-read')
  function exit(){
   window.removeEventListener('hashchange',exit)
   box.close()
   box.remove()
   steps[index].classList.remove('fg-current')
   steps[index].focus({preventScroll:true})
  }
  window.addEventListener('hashchange',exit,{once:true})
  box.oncancel=e=>{e.preventDefault();exit()}
  box.onclick=e=>{
   const r=box.getBoundingClientRect()
   if(e.target===box&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))exit()
  }
  function show(i){
   index=i
   const b=steps[i]
   const [title,read,tryIt,limit]=notes[b.dataset.topic]
   box.replaceChildren()
   const top=make('div',box)
   make('span',top,'Field guide  /  '+(i+1)+' of '+steps.length)
   action(top,'Close ×',exit)
   const h=make('h2',box,title)
   h.setAttribute('aria-describedby','fg-read')
   h.id='fg-title'
   h.tabIndex=-1
   make('p',box,read).id='fg-read'
   const p=make('p',box)
   make('b',p,'Try this  ')
   p.append(tryIt)
   const more=make('details',box)
   make('summary',more,'What to keep in mind')
   make('p',more,limit)
   if(steps.length>1){
    const row=make('div',box)
    if(i)action(row,'← Back',()=>show(i-1))
    action(row,i===steps.length-1?'Finish':i?'Next →':'Start tour →',()=>i===steps.length-1?exit():show(i+1)).className='fg-next'
   }
   if(box.open){
    b.scrollIntoView({block:'center',behavior:'instant'})
    if(!b.closest('dialog,.modal'))window.scrollBy({top:innerHeight*.27,behavior:'instant'})
   }
   for(const item of steps)item.classList.toggle('fg-current',item===b)
   box.classList.toggle('fg-above',b.getBoundingClientRect().top>innerHeight*.55)
   if(!box.open)box.showModal()
   h.focus({preventScroll:true})
   box.scrollTop=0
  }
  show(index)
 }
 function add(parent,key,guide=false){
  if(!parent||!notes[key])return
  const b=action(parent,guide?'Guide':'',()=>open(b))
  b.className='fg-button'+(guide?' fg-guide':'')
  topic(b,key)
  b.setAttribute('aria-label',guide?'Guide to this view':'Help · '+notes[key][0])
  b.setAttribute('aria-haspopup','dialog')

  return b
 }
 function lab(host){
  add(host.querySelector('.lab-heading .eyebrow'),'lab',true)
  const topics=['night','vault','closed','radar','time','graph','what']
  host.querySelectorAll(':scope > section.panel').forEach((section,i)=>add(section.querySelector('h2'),topics[i]))
  add(host.querySelector('.ns-copy h3'),'repeat')
  add(host.querySelector('#rad-details')?.previousElementSibling,'test')
  add(host.querySelector('.cf-map-title'),'map')
 }
 function topic(b,key){
  b.dataset.topic=key
  b.title=notes[key][1]
  b.setAttribute('aria-description',b.title)
 }
 return {add,topic,lab,panel:(hdr,title)=>add(hdr.firstChild.firstChild,panels[title])}
})()
