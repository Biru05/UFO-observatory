"""Run with Python 3 and pandas in a folder with hf.csv, d.csv and p.csv.
See the three linked CSV sources in Signal-Lab.html. Replace the JSON in
the lab-data element using this script. No individual civilian rows exported.
"""
from pathlib import Path
import pandas as pd,json,re
df=pd.read_csv('hf.csv',low_memory=False)
x=df.datetime.str.split(expand=True)
d=pd.to_datetime(x[0],format='%m/%d/%Y',errors='coerce')
h=x[1].str.split(':').str[0].astype(int)
use=(df.country=='us')&d.dt.year.between(2000,2013)&(h<24)
out={}
for month,day in [(7,4),(10,31),(6,6),(8,8)]:
 delta=(d-pd.to_datetime(d.dt.year.astype(str)+f'-{month}-{day}',errors='coerce')).dt.days
 series=[]
 for offset in [-7,0,7]:
  ix=use&(delta==offset)
  series.append([h[ix&mask].value_counts().reindex(range(24),fill_value=0).tolist() for mask in (use,~x[1].str.endswith(':00'))])
 out[f'{month}/{day}']=series
p=pd.read_csv('p.csv')
assert set(p['Release Date'])=={'5/8/26'}
def age(v):
 years=set(re.findall(r"\b(?:19|20)\d{2}\b",str(v)))
 if len(years)==1:return 2026-int(years.pop())
 m=re.fullmatch(r'\d+/\d+/(\d\d)',str(v).strip())
 if not m:return None
 n=int(m[1])
 return 2026-(1900+n if n>26 else 2000+n)
a=p['Incident Date'].apply(age)
print(a.value_counts().sort_index(),a.isna().sum(),len(p))
da=pd.read_csv('d.csv')
releases=da[da.title.str.match('PURSUE Release [0-9]{2}:')].sort_values('event_date')
events=[[i.event_date,int(re.search(r'(\d+) (?:more )?UAP files',i.title)[1]),i.canonical_url] for i in releases.itertuples()]
print(events[:1])
data=dict(days=out,dates=[int(v) for v in a.dropna()],rows=len(p),events=events)
path=Path('Signal-Lab.html')
if path.exists():
 s=path.read_text()
 path.write_text(re.sub(r'(<script id="lab-data" type="application/json">).*?(</script>)',lambda m:m[1]+json.dumps(data,separators=(',',':')).replace('<','\\u003c')+m[2],s,flags=re.S))
