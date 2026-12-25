// Metadata snapshot of the public document table. IDs refer to library entries.
function readingRoom(parent,{node,button,link}){
  const groups=[["Related research","https://drstevengreer.com/document-category/related-papers/",[18578,18705,18693,18564,18774,18747,18580]],["Greer’s essays","https://drstevengreer.com/document-category/dr-greer-papers/",[16837,18566,23872,23875,18606,23876,23877,18615,23878,18769,18637,18633,18645,17402,23879,23880,18685,25802,25804,27944,25806,18610,25808,25815,25813,18751,25811,18757,18759,25929,25771]],["Disclosure materials","https://drstevengreer.com/document-category/disclosure-documents/",[26485,18635,18665,17403,26489,18617]],["Presidential briefing material","https://drstevengreer.com/document-category/presidential-briefings/",[17398,17384,28272,18703]],["Press and newsletters","https://drstevengreer.com/document-category/press-releases-and-newsletters/",[18775]],["Correspondence and briefings","https://drstevengreer.com/document-category/letters-and-briefings/",[17387,18619,17391,17400,17397,17385,17393,17395]],["Interviews","https://drstevengreer.com/document-category/interviews-with-dr-greer/",[18647,18663,17404]],["Energy","https://drstevengreer.com/document-category/new-energy/",[22800]],["Reconnaissance records","https://drstevengreer.com/document-category/nro-documents/",[18771]],["Newfoundland","https://drstevengreer.com/document-category/unidentified-incidents/sighting-of-ufo-off-the-newfoundland-coast-february-10-1951/",[18568,18602,18613,18717,18727]],["Malmstrom","https://drstevengreer.com/document-category/unidentified-incidents/malmstrom-air-force-base-incident-march-16-1967/",[18669,18671]],["Rendlesham Forest","https://drstevengreer.com/document-category/unidentified-incidents/rendlesham-forest-incident-december-27-1980/",[18721]],["No category shown","https://drstevengreer.com/document-library/",[18556,18558,18560,18562,18554,18572,23874,18574,18576,18582,18584,18586,18588,18592,18590,18594,18596,18598,18600,18604,18608,18621,18623,18627,18625,18629,18631,18639,18641,18643,18649,18651,18653,18655,29363,23888,18657,18659,18661,18667,18683,18673,18675,18677,18679,18681,18687,18689,18691,18695,18697,18699,18701,18707,18709,18711,18713,18715,18719,23883,18723,18725,18729,18731,18733,18735,18737,18739,18741,18743,18745,23887,18749,18753,18755,29690,18761,18763,18765,18767]]];
  const library='https://drstevengreer.com/document-library/';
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
