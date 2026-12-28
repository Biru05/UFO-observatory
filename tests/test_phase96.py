"""Run with python tests/test_phase96.py from the project root."""
import json
from test_observatory import dashboard, expect, test_atlas_pending_local_totals

def public_grid(p):
 s=json.JSONDecoder().raw_decode(open('src/civilian-summary.js').read().split(' = ',1)[1])[0]
 got=p.evaluate("""()=>{let a=[];function set(i,v){let f=document.querySelectorAll('.civil-filters select')[i];if(f.value!==v){f.value=v;f.dispatchEvent(new Event('change'))}}
 let [c,t,y]=Array.from(document.querySelectorAll('.civil-filters select'),x=>Array.from(x.options,o=>o.value))
 for(let k of c)for(let l of t)for(let m of y){set(0,k);set(1,l);set(2,m);a.push([k,l,m,...Array.from(document.querySelectorAll('.kpi strong'),e=>e.innerText.replaceAll(',',''))])}return a}""")
 assert len(got)==63
 for c,t,y,*v in got:
  years=range(int(y[:4]),int(y[-4:])+1)
  grid=[[n if t=='All hours' else n-e if t=='Other hours' else e for name,(n,e) in zip(s['countries'],s['annual'][str(year)]) if c in ['All',name]] for year in years]
  totals=list(map(sum,grid));n=sum(totals);un=sum(r[-1] for r in grid) if c in ['All','Unspecified'] else 0
  xp=[str(n),str(n-un),str(un),'Tie' if totals.count(max(totals))>1 else str(years[totals.index(max(totals))])]
  assert v==xp,(c,t,y,v,xp)

def imports(p):
 b=lambda name:p.get_by_role("button",name=name,exact=True)
 test='''datetime,city,state,country,shape,duration (seconds),latitude,longitude
1/1/2010 21:00,Noida,UP,us,light,300,28.5355,77.3910
1/1/2010 22:00,Noida,UP,in,light,300,28.5355,77.3910
1/1/2010 20:00,Washington, DC,DC,us,disk,300,38.90,-77.03
1/1/2010 19:00,"Washington, DC",DC,us,disk,300,38.90,-77.03
1/1/2010 18:00,Noida,UP,in,all,30,28.5355,77.3910
1/1/2010 16:00,Berlin,BE,de'''
 p.locator('input[type=file]').set_input_files({'name':'test.csv','mimeType':'text/csv','buffer':test.encode()})
 expect(b('Forget CSV')).to_be_visible()
 expect(p.locator('.kpi strong').first).to_have_text('4')
 expect(p.locator('footer')).to_contain_text('2 excluded')
 b('About this data').click()
 p.locator('dialog summary,.modal summary').first.click()
 expect(p.locator('.modal')).to_contain_text('3, 6')
 p.keyboard.press('Escape')
 p.locator('.civil-filters select').nth(1).select_option('All')
 expect(p.locator('.kpi strong').first).to_have_text('1')
 b('Reset filters').click()
 b('Archive').click()
 expect(p.locator('tbody')).to_contain_text('Possible country conflict')
 expect(p.locator('tbody')).to_contain_text('Washington, DC')
 b('Atlas').click()
 b('My cities').click()
 expect(p.locator('.at-sub')).to_contain_text('3 of 4 rows plotted')
 expect(p.locator('.at-sub')).to_contain_text('1 possible country conflict')

def landscape(p):
 p.get_by_role('button',name='Atlas',exact=True).click()
 for w,h in [(844,390),(915,412),(640,360)]:
  p.set_viewport_size({'width':w,'height':h})
  for selector in ['.at-canvas','.at-levels','.at-search','.at-scale']:
   expect(p.locator(selector)).to_be_in_viewport(ratio=1)
  assert p.locator('.atlas').evaluate('e=>e.scrollWidth<=innerWidth')

def lab(p):
 p.set_viewport_size({'width':390,'height':844})
 url=p.url+'Signal-Lab.html'
 p.goto(url)
 expect(p.locator('#ratio')).to_have_text('6.87×')
 p.locator('#later').click()
 expect(p.locator('#hour')).to_contain_text('22:00')
 p.locator('#hour-select').select_option('0')
 p.locator('#plot button').first.press('ArrowLeft')
 expect(p.locator('#hour-select')).to_have_value('23')
 expect(p.locator('#plot button[tabindex="0"]')).to_have_count(1)
 snapshot=json.load(open('data/signal-lab.json'))
 p.route('**/data/signal-lab.json',lambda route:route.fulfill(json=snapshot))
 for counts in [[[80,163]],[[1,1],[1,1]],[[1,-1]],[[0,0]],[]]:
  snapshot['pursue']['gapCounts']=counts
  p.reload()
  p.get_by_text('Time vault',exact=True).click()
  expect(p.locator('#limits')).to_contain_text('inconsistent' if counts and counts[0][0] else 'No dated rows')
  expect(p.locator('#age')).to_be_hidden()
  expect(p.locator('#batch')).to_contain_text('158 files')

if __name__=='__main__':
 for check in (imports,landscape,lab,public_grid):
  with dashboard(False) as page:
   check(page)
  print('PASS',check.__name__)
 for i in range(10):
  with dashboard(False,fixture=True) as page:
   test_atlas_pending_local_totals(page)
  print('PASS local calculation',i+1)
