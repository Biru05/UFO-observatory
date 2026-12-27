const archiveIndex=(()=>{
  const cases=[
    {group:9,date:'10 Feb 1951',place:'Off Newfoundland',question:'Do five files describe five sightings?',
     note:'The library groups three witness accounts, a diagram and a summary under one encounter. Start with the accounts. Which details could the diagram or summary have inherited?',
     entries:[[18717,'Graham Bethune · pilot account','pilot-graham-bethune-statement'],[18602,'A. L. Jones · account','commander-a-l-jones-witness-report'],[18727,'Fred Kingdon · account','second-commander-fred-kingdon-report'],[18613,'Encounter sketch','diagram-of-encounter'],[18568,'Air Force overview','air-force-summary']]},
    {group:10,date:'16 Mar 1967',place:'Malmstrom',question:'What would connect a log to an incident?',
     note:'The catalog pairs a log with incident reports. Check whether the time zones, dates and locations match before treating the entries as accounts of the same event.',
     entries:[[18669,'NORAD · log entry','maelstrom-norad-log'],[18671,'Incident paperwork','maelstrom-report']]},
    {group:11,date:'27 Dec 1980',place:'Rendlesham Forest',question:'Does an unexplained report imply a threat?',
     note:'The UK National Archives describes a distinction in the Ministry of Defence review. The lights remained unexplained, yet officials found no defence significance. Compare the review with the account in the memo.',
     entries:[[18721,'Charles Halt · memorandum','rendlesham-forest-halt-memo']],
     context:['UK National Archives · review','https://cdn.nationalarchives.gov.uk/documents/ufo-transcript-aug-09.pdf']},
    {date:'22 Mar 1950',place:'Guy Hottel memo',question:'What does an FBI memo establish?',
     note:'The FBI says it recorded an indirect account and did not investigate the claim. The document establishes that the claim reached the Bureau. The underlying story remains unverified.',
     entries:[[18651,'Hottel · 1950 listing',null]],
     context:['FBI · explanation','https://www.fbi.gov/news/stories/ufos-and-the-guy-hottel-memo']}
  ];
  const uk='https://www.nationalarchives.gov.uk/explore-the-collection/explore-by-time-period/postwar/ufo-reports/';
  const guide='https://libguides.bemidjistate.edu/ufoarchives';
  const records=[
    {name:'Rendlesham Forest',years:[1980,1980],date:'December 1980 · Reported event',ref:'DEFE 24/1948/1',
      theme:'Suffolk · RAF Woodbridge',topic:'Correspondence on the Rendlesham Forest incident',
      note:'The archive identifies a single page as its direct record of the event. Much of the other paperwork follows questions from journalists and the public.',
      question:'How many original observations would you count if the same report appeared in ten replies?',
      extra:['Read the UK review','https://cdn.nationalarchives.gov.uk/documents/ufo-transcript-aug-09.pdf']},
    {name:'Air Ministry letters',years:[1963,1963],date:'1963 · Illustrated letter',ref:'AIR 2/17318',
      theme:'Retention policy',topic:'Early letters regarding UFO sightings',
      note:'The Ministry once discarded this material after five years. A later decision to retain reports changed what researchers can count today.',
      question:'Could a rise in surviving files come from a change in record keeping?'},
    {name:'Civil aviation report',years:[1982,1982],date:'21 February 1982 · Report form',ref:'DEFE 31/172/1',
      theme:'Civil Aviation Authority',topic:'UFO observation reports',
      note:'The aviation authority forwarded this form to the Ministry of Defence. The reporting format captured movement, estimated distance and weather. Personal details were removed.',
      question:'Which details would help you distinguish a distant light from a nearby object?'},
    {name:'Belgian triangle reports',years:[1985,1995],date:'1985–1995 · File coverage',ref:'DEFE 24/1958/1',
      theme:'Belgium · 30–31 March 1990',topic:'Documents on UFO policy and communications',
      note:'The UK file discusses reports from Belgium. Radar tracking was reported, but the two responding fighter crews did not see the object. Britain received enquiries.',
      question:'Should this record appear on a map of reported events in Belgium or a map of British correspondence?'},
    {name:'Letters and sketches',years:[1985,1992],date:'1985–1992 · File coverage',ref:'DEFE 24/1943/1',
      theme:'Personal accounts',topic:'Reports of alien encounters',
      note:'A correspondent included drawings with an account of a wartime crash. The file preserves the claim and its illustrations.',
      question:'What could independently corroborate the story beyond the letter itself?'},
    {name:'James E. McDonald papers',years:[1904,1997],ref:'MS 412',theme:'University of Arizona',
      url:'https://lib.arizona.edu/special-collections/collections/james-e-mcdonald-papers',
      note:'Most material dates to 1958–1971. Individual case files cover 1945–1970 and include enquiries involving pilots, scientists and air traffic personnel in several countries.',
      question:'Would you index a case by its reported date, its interview date or the year of the investigation?'},
    {name:'William E. Jones collection',years:[1940,2013],ref:'SPEC.RARE.0018',theme:'Ohio State University',
      url:'https://library.osu.edu/collections/SPEC.RARE.0018/inventory',
      note:'Newsletters, group minutes and correspondence document how reports circulated among researchers. The inventory lists access restrictions for box 11.',
      question:'Can you trace a newsletter account back to the first version of the report?'},
    {name:'Richard F. Haines · Wyoming',years:[1945,2017],ref:'Collection 12722',theme:'University of Wyoming',
      url:'https://archiveswest.orbiscascade.org/ark:/80444/xv847688',
      extra:['View Box 1 examples','https://wyominghistoryday.org/index.php/theme-topics/collections/richard-f-haines'],
      note:'Box 1 includes material concerning 1945 reports. The American Heritage Center holds this collection separately from Rice University.',
      question:'If a letter also appears in the Rice collection, how would you identify a duplicate?'},
    {name:'Richard F. Haines · Rice',years:[1947,2015],ref:'MS 0706',theme:'Rice University',
      url:'https://archives.library.rice.edu/repositories/2/resources/1404',
      note:'The finding aid describes annotated photographs, interviews and research drafts. Rice requests advance notice for retrieval from off-site storage.',
      question:'Which parts of an interview would be lost if only a researcher’s summary survived?'},
    {name:'Betty and Barney Hill papers',years:[1961,2006],ref:'Milne Special Collections',theme:'University of New Hampshire',
      url:'https://library.unh.edu/find/archives/collections/betty-barney-hill-papers-1961-2006',
      extra:['Plan a visit','https://library.unh.edu/find/archives/collections/using-materials/using-betty-barney-hill-collection'],
      note:'The collection spans decades of personal writing, correspondence, images and media around the Hills’ account. Viewing is by appointment.',
      question:'Which items were made close to the reported event and which were created after publicity?'}
  ];
  const groups=[["Related research","https://drstevengreer.com/document-category/related-papers/",[18578,18705,18693,18564,18774,18747,18580]],["Greer’s essays","https://drstevengreer.com/document-category/dr-greer-papers/",[16837,18566,23872,23875,18606,23876,23877,18615,23878,18769,18637,18633,18645,17402,23879,23880,18685,25802,25804,27944,25806,18610,25808,25815,25813,18751,25811,18757,18759,25929,25771]],["Disclosure materials","https://drstevengreer.com/document-category/disclosure-documents/",[26485,18635,18665,17403,26489,18617]],["Presidential briefing material","https://drstevengreer.com/document-category/presidential-briefings/",[17398,17384,28272,18703]],["Press and newsletters","https://drstevengreer.com/document-category/press-releases-and-newsletters/",[18775]],["Correspondence and briefings","https://drstevengreer.com/document-category/letters-and-briefings/",[17387,18619,17391,17400,17397,17385,17393,17395]],["Interviews","https://drstevengreer.com/document-category/interviews-with-dr-greer/",[18647,18663,17404]],["Energy","https://drstevengreer.com/document-category/new-energy/",[22800]],["Reconnaissance records","https://drstevengreer.com/document-category/nro-documents/",[18771]],["Newfoundland","https://drstevengreer.com/document-category/unidentified-incidents/sighting-of-ufo-off-the-newfoundland-coast-february-10-1951/",[18568,18602,18613,18717,18727]],["Malmstrom","https://drstevengreer.com/document-category/unidentified-incidents/malmstrom-air-force-base-incident-march-16-1967/",[18669,18671]],["Rendlesham Forest","https://drstevengreer.com/document-category/unidentified-incidents/rendlesham-forest-incident-december-27-1980/",[18721]],["No category shown","https://drstevengreer.com/document-library/",[18556,18558,18560,18562,18554,18572,23874,18574,18576,18582,18584,18586,18588,18592,18590,18594,18596,18598,18600,18604,18608,18621,18623,18627,18625,18629,18631,18639,18641,18643,18649,18651,18653,18655,29363,23888,18657,18659,18661,18667,18683,18673,18675,18677,18679,18681,18687,18689,18691,18695,18697,18699,18701,18707,18709,18711,18713,18715,18719,23883,18723,18725,18729,18731,18733,18735,18737,18739,18741,18743,18745,23887,18749,18753,18755,29690,18761,18763,18765,18767]]];
  const library='https://drstevengreer.com/document-library/';
  return {cases,uk,guide,records,groups,library};
})();

// Metadata snapshot of the public document table. IDs refer to library entries.
function readingRoom(parent,{node,button,link}){
  const {cases,groups,library}=archiveIndex;
  const host=node('section','reading-room','',parent);
  const total=groups.reduce((n,g)=>n+g[2].length,0);
  const tagged=cases.filter(c=>c.group).reduce((n,c)=>n+c.entries.length,0);
  const summary=node('div','rr-summary','',host);
  for(const [n,label] of [[total,'public listings'],[tagged,'files in three incident groups'],[groups.at(-1)[2].length,'without a category']]){
    const card=node('div','','',summary);
    node('strong','',String(n),card);node('span','pr-note',label,card);
  }
  const grid=node('div','rr-grid','',host);
  const menu=node('div','rr-menu','',grid);
  const detail=node('div','rr-body','',grid);
  const choices=cases.map((c,i)=>{
    const b=button(menu,'',()=>choose(i));
    node('span','pr-kind',c.date,b);
    node('strong','',c.place,b);
    return b;
  });
  const catalogue=button(menu,'Browse all '+total+' IDs',browse,'rr-all');
  function activate(i){
    [...choices,catalogue].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    detail.replaceChildren();
  }
  function choose(i){
    activate(i);
    const c=cases[i];
    node('h3','',c.question,detail);
    node('p','rr-note',c.note,detail);
    const rows=node('div','rr-items','',detail);
    for(const [id,label,slug] of c.entries){
      const row=node('div','rr-item','',rows);
      node('span','rr-id','#'+id,row);
      link(row,label,slug?'https://drstevengreer.com/document/'+slug+'/':library+'#:~:text=Guy%20Hottel%201950');
    }
    const refs=node('div','pr-links','',detail);
    if(c.group)link(refs,'View group',groups[c.group][1]);
    if(c.context)link(refs,...c.context);
  }
  function browse(){
    activate(choices.length);
    node('h3','','Public catalog by category',detail);
    const input=node('input','rr-search','',detail);
    input.type='search';input.placeholder='Find a category or document ID';
    input.setAttribute('aria-label',input.placeholder);
    const results=node('div','rr-groups','',detail);
    function filter(){
      results.replaceChildren();
      const q=input.value.toLowerCase().trim().replace(/^#/,'');
      for(const [label,url,ids] of groups){
        const matches=ids.filter(id=>label.toLowerCase().includes(q)||String(id).includes(q));
        if(!matches.length)continue;
        const row=node('div','rr-group','',results);
        link(row,label+' · '+matches.length,url);
        node('p','rr-numbers',matches.map(id=>'#'+id).join('  '),row);
      }
      if(!results.childElementCount)node('p','pr-note','No matching category or ID.',results);
    }
    input.oninput=filter;filter();
  }
  choose(0);
  node('p','pr-note rr-caveat','Private collection curated by Steven Greer. Dates on the three incident groups follow the catalog. The Hottel memo is a separate reading example. Listings are excluded from all sighting totals.',host);
  const sources=node('div','pr-sources','',host);
  link(sources,'Public library',library);
  link(sources,'Witness collection','https://drstevengreer.com/evidence-docs/witness-testimony/');
  link(sources,'Photo collection','https://drstevengreer.com/photos/');
  link(sources,'Full archive','https://www.dpiarchive.com/');
  return host;
}

// Each entry describes one archival reference, never a sighting observation.
function archiveTrails(parent,{node,button,link,select}){
  const {uk,guide,records}=archiveIndex;
  const host=node('section','trails','',parent);
  const controls=node('div','trail-controls','',host);
  const query=node('input','','',controls);
  query.type='search';query.placeholder='Find a place, name, file or year';
  query.setAttribute('aria-label',query.placeholder);
  const source=select(controls,'Archive source',[['all','Both sources'],['uk','UK National Archives'],['guide','Bemidji guide']],refresh);
  button(controls,'Compare Haines',()=>{query.value='Haines';source.value='guide';refresh()});
  button(controls,'Reset search',()=>{query.value='';source.value='all';refresh();query.focus()});
  const count=node('p','pr-note','',host);
  count.setAttribute('role','status');
  const grid=node('div','trail-grid','',host);
  const list=node('div','trail-list','',grid);
  const detail=node('div','trail-detail','',grid);
  detail.setAttribute('aria-live','polite');
  function show(record){
    for(const b of list.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.ref===record.ref));
    detail.replaceChildren();
    node('span','pr-kind',record.topic?'UK National Archives':'Via Bemidji State University',detail);
    node('h3','',record.name,detail);
    node('p','trail-ref',record.ref,detail);
    node('p','',record.theme,detail);
    node('p','',record.date||record.years.join('–')+' · Collection coverage',detail);
    node('p','rr-note',record.note,detail);
    node('p','trail-question',record.question,detail);
    const links=node('div','pr-links','',detail);
    if(record.topic)link(links,'View UK archive entry',uk+'#:~:text='+encodeURIComponent(record.topic));
    else link(links,'Open collection guide',record.url);
    if(record.extra)link(links,...record.extra);
    if(record.name.includes('Haines')){
      const pair=records.filter(r=>r.name.includes('Haines'));
      const box=node('div','trail-pair','',detail);
      node('strong','','One researcher, two collections',box);
      for(const r of pair)link(box,r.theme+' · '+r.years.join('–'),r.url);
      node('p','pr-note','Overlapping dates alone cannot establish independent accounts.',box);
    }
  }
  function refresh(){
    const term=query.value.trim().toLowerCase();
    const numeric=/^\d{4}$/.test(term);
    const idMatch=r=>numeric&&r.ref.includes(term);
    const items=records.filter(r=>{
      if(source.value!=='all'&&source.value!==(r.topic?'uk':'guide'))return false;
      if(numeric)return idMatch(r)||r.years[0]<=+term&&+term<=r.years[1];
      return [r.name,r.theme,r.ref,r.note,r.topic,r.date].join(' ').toLowerCase().includes(term);
    });
    if(numeric)items.sort((a,b)=>Number(idMatch(b))-Number(idMatch(a)));
    const refs=items.filter(idMatch).length;
    count.textContent=items.length+' of '+records.length+' selected references · '+(numeric?refs+' identifier matches · '+(items.length-refs)+' year matches. ':'Year searches include date ranges. ')+'These entries never change report totals.';
    list.scrollTop=0;
    list.replaceChildren();detail.replaceChildren();grid.hidden=!items.length;
    if(!items.length){count.textContent='No matches. Try a year, Haines or a reference such as DEFE 31/172/1.';return}
    for(const item of items){
      if(numeric && item===items[0] && refs)node('strong','pr-kind','Catalogue number',list);
      if(numeric && item===items[refs])node('strong','pr-kind','Year or collection span',list);
      const b=button(list,'',()=>{
        show(item);
        if(matchMedia('(max-width:760px)').matches)detail.scrollIntoView({block:'start'});
      });
      b.dataset.ref=item.ref;
      node('span','',item.name+(idMatch(item)?' · '+item.ref:''),b);
      const [lo,hi]=item.years;
      node('small','',(item.topic?'UK':'Guide')+' · '+(lo===hi?lo:item.years.join('–')),b);
      const track=node('i','','',b);
      const bar=node('i','','',track);
      bar.style.left=100*(lo-1904)/114+'%';
      bar.style.width=100*(hi-lo+1)/114+'%';
    }
    show(items[0]);
  }
  query.oninput=refresh;refresh();
  node('p','pr-note','Bars show the listed dates on a common 1904–2017 scale. A collection can span many years without records in every year. Some holdings require an appointment.',host);
  const links=node('div','pr-sources','',host);
  link(links,'Bemidji State University · UFOArchives',guide);
  link(links,'The National Archives · UFO reports',uk);
  return host;
}
