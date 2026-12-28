"""Public sources, link semantics, responsive graph and the local CSV boundary."""
import json
from pathlib import Path
from test_observatory import dashboard, expect

ROOT = Path(__file__).resolve().parents[1]


def check_index(page):
    groups = page.evaluate("reportGroups")
    history = json.loads((ROOT / 'data/time-machine.json').read_text())
    assert len(groups) == 106 and sum(g[3] for g in groups) == 594
    for state, date, shape, size, total in groups:
        i = (int(date[:4]) - 2000) * 12 + int(date[5:7]) - 1
        assert 4 <= size <= total == history['states'][state]['observed'][i]
    counts = page.evaluate("""() => {
        const g=EvidenceIndex.catalogue()
        let sources=0, comparisons=0
        for (const [id,n] of g.nodes){
            if(!n.title || !n.kind || !n.meta || n.title.includes('undefined')) throw Error(id)
            const edges=g.neighbours(id)
            if(!edges.length && !n.meta.includes('Agency unlisted'))throw Error('Unlinked '+id)
            if(n.meta.includes('Agency unlisted') && edges.length)throw Error('Assumed agency '+id)
            for(const {node,compare,why} of edges){
                if(!why || node===n || !g.neighbours(node.id).some(e=>e.node===n &&
                    e.compare===compare && e.why===why)) throw Error(id)
                if(compare)comparisons++
                else sources++
            }
        }
        return [g.nodes.size,sources/2,comparisons/2]
    }""")
    print('Catalogue / source links / similarities', counts)
    assert counts == [388, 324, 715]
    # Cross-check every displayed reach count against an independent traversal.
    assert page.evaluate("""() => {
        const g=EvidenceIndex.catalogue(), summary={}
        for(const [id] of g.nodes)for(const e of g.neighbours(id))
            summary[e.type]=(summary[e.type]||0)+0.5
        for(const mode of ['all','focused','sources','unindexed']){
            const visible=e=>mode==='all'||(mode==='focused'?e.type!=='context':
                !e.compare&&(mode==='sources'||e.type!=='membership'))
            const remaining=new Set(g.nodes.keys())
            let groups=0
            while(remaining.size){
                const root=remaining.values().next().value
                const reached=new Set([root])
                for(const id of reached){
                    remaining.delete(id)
                    for(const e of g.neighbours(id))if(visible(e))reached.add(e.node.id)
                }
                groups++
                for(const id of reached){
                    const stat=g.stats(id,mode)
                    const direct=g.neighbours(id).filter(visible).length
                    if(stat.direct!==direct||stat.indirect!==reached.size-direct-1)throw Error(id)
                }
            }
            if(groups!==g.stats('newfoundland',mode).components)throw Error(mode)
        }
        return summary
    }""")==dict(context=447,pairing=1,pattern=251,topic=17,record=21,month=106,membership=168,repeat=28)


def public(page):
    url = page.url
    assert page.evaluate("typeof EvidenceIndex") == 'undefined'
    page.locator('.ec-launch').first.click()
    expect(page.locator('.ec-card')).to_contain_text('Off Newfoundland')
    check_index(page)
    expect(page.locator('.ec-line')).to_have_count(8)
    expect(page.locator('.ec-line.ec-sim')).to_have_count(3)
    doc = page.locator('.ec-point[data-id=doc-18717]')
    doc.focus()
    page.keyboard.press('Enter')
    expect(page.locator('.ec-why')).to_contain_text('Greer')
    page.get_by_label('Expand record details').click()
    expect(page.locator('.ec-pop')).to_contain_text('Graham Bethune')
    page.keyboard.press('Escape')
    page.locator('.ec-card .ec-main').click()
    expect(page.locator('.ec-centre')).to_be_focused()
    expect(page.locator('.ec-card')).to_contain_text('Graham Bethune')
    page.locator('.ec-back').click()
    expect(doc).to_have_attribute('aria-pressed', 'true')
    for sources in (False, True):
        if sources:
            page.get_by_text('Sources only', exact=True).click()
            expect(page.locator('.ec-line')).to_have_count(5)
        page.get_by_text('Trace path', exact=True).click()
        page.get_by_label('Search records').fill('Tehran')
        page.locator('.ec-results button').first.click()
        expect(page.locator('.ec-pop')).to_contain_text(
            'No path to Tehran' if sources else 'Without comparisons this path disappears')
        page.keyboard.press('Escape')
    assert 'item=doc-18717' in page.url and 'links=sources' in page.url
    page.reload()
    expect(doc).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('.ec-line.ec-sim')).to_have_count(0)
    page.get_by_text('Find a record', exact=True).click()
    page.get_by_label('Search records').fill('0706')
    page.locator('.ec-results button').first.click()
    expect(page.locator('.ec-card')).to_contain_text('Richard F. Haines')
    page.locator('.ec-presets [data-key=file-87]').click()
    expect(page.locator('.ec-modes [aria-pressed=true]')).to_have_text('Sources only')
    expect(page.locator('.ec-card .ec-repeat')).to_contain_text('6 entries · 1 shared PDF')
    expect(page.locator('.ec-compare')).to_contain_text('6 direct · 76 indirect')
    page.locator('.ec-compare').click()
    expect(page.locator('.ec-matrix tbody tr').last.locator('td')).to_have_text(['5','0','5'])
    expect(page.locator('.ec-pop')).to_contain_text('77 reachable entries')
    page.keyboard.press('Escape')
    page.locator('#home').click()
    page.locator('.ec-launch').first.click()
    expect(page.locator('.ec-card')).to_contain_text('Syria')
    expect(page.locator('.ec-modes [aria-pressed=true]')).to_have_text('Sources only')
    page.get_by_text('Follow the shared PDF').click()
    expect(page.locator('.ec-chain')).to_contain_text('same PDF')
    page.keyboard.press('Escape')
    expect(page.locator('.ec-card a')).to_have_count(2)
    page.locator('.ec-point:not(.ec-centre)').first.click()
    expect(page.locator('.ec-why')).to_contain_text('same PDF')
    page.locator('.ec-presets [data-key=il-2004-10-31-light]').click()
    expect(page.locator('.ec-card')).to_contain_text('33 reports')
    page.get_by_text('Replay month →').click()
    expect(page.locator('#tm-year')).to_have_value('2004')
    assert 'state=IL' in page.url and 'month=10' in page.url
    page.locator('#ec-tab').click()
    expect(page.locator('.ec-card')).to_contain_text('Illinois')
    expect(page.locator('.ec-modes [aria-pressed=true]')).to_have_text('Sources only')
    page.locator('.ec-trail button:not(.ec-reset)').last.click()
    expect(page.locator('.ec-card')).to_contain_text('Syria')
    page.locator('.ec-reset').click()
    expect(page.locator('.ec-modes [aria-pressed=true]')).to_have_text('Focused')
    expect(page.locator('.ec-trail')).to_be_hidden()
    page.get_by_text('Find a record',exact=True).click()
    expect(page.locator('.ec-results strong')).to_have_count(24)
    page.get_by_text('Show more',exact=False).last.click()
    expect(page.locator('.ec-results strong')).to_have_count(48)
    page.get_by_label('Search records').fill('Agency unlisted')
    expect(page.locator('.ec-results strong')).to_have_count(4)
    page.locator('.ec-results button').first.click()
    expect(page.locator('.ec-line')).to_have_count(0)
    expect(page.locator('.ec-card')).to_contain_text('missing value')
    page.goto(url+'Signal-Lab.html#constellation?focus=invalid')
    expect(page.locator('.ec-msg')).to_contain_text('Unrecognised')
    expect(page.locator('.ec-line')).to_have_count(8)


def layout(page):
    page.goto(page.url+'#constellation')
    for width in [320, 390, 768, 1024, 1280]:
        page.set_viewport_size({'width':width, 'height':900})
        expect(page.locator('.ec-point')).to_have_count(5 if width<500 else 9)
        page.locator('.ec-field').scroll_into_view_if_needed()
        assert page.evaluate("""() => document.documentElement.scrollWidth<=innerWidth &&
            [...document.querySelectorAll('.ec-dot')].every(el=>{
                const r=el.getBoundingClientRect()
                return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
            })"""), width
        assert page.locator('.ec-presets').evaluate('e=>e.clientWidth>=e.scrollWidth')
        if width == 320:
            page.locator('.ec-guide').select_option('file-87')
            page.locator('.ec-compare').click()
            for font in ('', '18px', '24px', ''):
                page.evaluate('s=>document.documentElement.style.fontSize=s',font)
                assert page.locator('.ec-pop').evaluate('e=>e.clientWidth>=e.scrollWidth'), font
            assert page.locator('.ec-matrix caption').evaluate("e=>getComputedStyle(e).whiteSpace!=='nowrap'")
            page.keyboard.press('Escape')
            page.locator('.ec-reset').click()
        if width == 390:
            page.get_by_label('Next connections').click()
            expect(page.locator('.ec-line.ec-sim')).to_have_count(3)
            page.get_by_text('List view', exact=True).click()
            page.locator('.ec-list [data-id=place-0]').click()
            expect(page.locator('.ec-card')).to_contain_text('Tehran')
            page.get_by_text('Graph view', exact=True).click()
    expect(page.locator('.ec-point[data-id=place-0]')).to_have_attribute('aria-pressed','true')
    page.emulate_media(reduced_motion='no-preference')
    page.reload()
    page.locator('.ec-motion').click()
    assert page.locator('.ec-line').first.evaluate(
        "e=>getComputedStyle(e,'::after').animationPlayState") == 'paused'


def local(page):
    rows = ('datetime,city,state,country,shape,duration (seconds)\n'
            '1/1/2007 10:00,FieldA,tx,us,disk,5\n'
            '1/31/2007 10:00,FieldB,tx,us,disk,3\n'
            '2/1/2007 10:00,FieldC,tx,us,disk,10\n'
            '1/1/2007 10:00,FieldD,tx,us,other,3\n')
    page.locator('input[type=file]').set_input_files(
        {'name':'local.csv','mimeType':'text/csv','buffer':rows.encode()})
    expect(page.locator('.kpi strong').first).to_have_text('4')
    page.get_by_role('button',name='Archive',exact=True).click()
    original=page.url
    trigger=page.get_by_label('Connect row 1')
    trigger.click()
    expect(page.locator('.ec-local .ec-line')).to_have_count(1)
    # A date and two unchecked positions cannot manufacture a proximity match.
    assert page.evaluate("""() => {
        const row={shape:'Unknown',lat:12,lon:70,date:'2007-01-01'}
        const graph=EvidenceIndex.local([{...row,id:1,checked:true},
            {...row,id:2,checked:true,lat:12.1},{...row,id:3,checked:false},
            {...row,id:4,checked:true,lat:13}])
        return graph.neighbours('1').map(e=>e.row.id)
    }""") == [2]
    assert page.evaluate("typeof reportGroups") == 'undefined'
    page.locator('.ec-point[data-id="2"]').click()
    expect(page.locator('.ec-local')).to_contain_text('30 days apart')
    expect(page.locator('.ec-local')).not_to_contain_text('Copy link')
    assert page.url == original
    page.keyboard.press('Escape')
    expect(trigger).to_be_focused()
    expect(page.locator('.ec-local')).to_have_count(0)
    page.get_by_role('button',name='Forget CSV').click()
    expect(page.locator('#app')).not_to_contain_text('FieldA')


def recovery(page):
    base = page.url
    page.route('**/report-groups.js',lambda route:route.fulfill(
        content_type='text/javascript',body='var reportGroups = []'))
    page.goto(base+'#constellation?focus=file-87')
    expect(page.locator('#constellation')).to_contain_text('could not be loaded or verified')
    page.unroute('**/report-groups.js')
    page.get_by_text('Retry catalogue').click()
    expect(page.locator('.ec-card')).to_contain_text('Syria')
    expect(page.locator('.ec-line')).to_have_count(6)
    page.get_by_text('All links',exact=True).click()
    expect(page.locator('.ec-line.ec-context')).to_have_count(2)
    page.locator('.ec-point.ec-context').first.click()
    expect(page.locator('.ec-card')).to_contain_text('Same indexed area')
    page.goto(page.url.replace('&links=all',''))
    expect(page.locator('.ec-msg')).to_contain_text('older agency')
    page.locator('.ec-modes').get_by_text('Focused').click()
    expect(page.locator('.ec-line.ec-context')).to_have_count(0)
    expect(page.locator('.ec-msg')).to_contain_text('hidden under this rule')
    page.goto(base+'#constellation?focus=issuer-fbi&view=list&offset=8&links=sources')
    # Older list links point into the new 20-row page.
    expect(page.locator('.ec-range')).to_contain_text('1–20 of 56')
    page.get_by_label('Next connections').click()
    expect(page.locator('.ec-pager span')).to_contain_text('2 /')
    assert 'offset=20' in page.url
    page.reload()
    expect(page.locator('.ec-list')).to_be_visible()
    expect(page.locator('.ec-pager span')).to_contain_text('2 /')
    page.route('**/constellation.js',lambda route:route.abort())
    page.reload()
    expect(page.get_by_text('Retry catalogue')).to_be_visible()
    page.unroute('**/constellation.js')
    page.get_by_text('Retry catalogue').click()
    expect(page.locator('.ec-card')).to_contain_text('FBI')
    expect(page.locator('.ec-range')).to_contain_text('21–40 of 56')
    expect(page.locator('.ec-modes [aria-pressed=true]')).to_have_text('Sources only')


def provenance(page):
    base = page.url
    for i, serial, linked in [(158,3,5),(159,4,3),(160,5,4)]:
        page.goto(base+f'#constellation?focus=file-{i}&links=sources')
        card = page.locator('.ec-card')
        expect(card.locator('.serial-review')).to_contain_text(
            f'title says Serial {serial} but the filename says Serial {linked}')
        expect(card.locator('a[href$=".pdf"]')).to_have_count(0)
        expect(card.locator('a')).to_contain_text('Release index')
    page.goto(base+'#constellation?focus=file-79&links=sources')
    expect(page.locator('.ec-card')).to_contain_text('Kuwait')
    expect(page.locator('.ec-card')).to_contain_text('Indexed location · Iraq')
    page.locator('.ec-point[data-id=file-35]').click()
    expect(card).to_contain_text('Index pairing')
    expect(card).to_contain_text('separate PDFs')
    expect(card.locator('.ec-repeat')).to_have_count(0)
    # Same groups, sizes and graph totals, wrong denominator.
    endpoint = '**/report-groups.js'
    script = (ROOT/'src/report-groups.js').read_text()
    groups = json.JSONDecoder().raw_decode(script.split('var reportGroups = ')[1])[0]
    for row in groups:
        if row[0]=='IL' and row[1].startswith('2004-10'):
            row[4] = 178
    page.route(endpoint, lambda route:route.fulfill(
        content_type='text/javascript',body='var reportGroups = '+json.dumps(groups)))
    page.goto(base+'?test=drift#constellation?focus=il-2004-10-31-light')
    expect(page.get_by_text('Retry catalogue')).to_be_visible()
    page.unroute(endpoint)
    page.get_by_text('Retry catalogue').click()
    expect(card).to_contain_text('42.3% of the 78')


def pending_investigation(page):
    base = page.url
    for asset in ['report-groups','evidence-index','constellation']:
        routes = []
        endpoint = '**/'+asset+'.js'
        page.route(endpoint,lambda route: routes.append(route))
        with page.expect_request(endpoint):
            page.goto(base+'?test='+asset+'#constellation?focus=file-87&links=sources&view=list',
                      wait_until='domcontentloaded')
        page.locator('.lab nav button').first.click()
        routes[0].continue_()
        page.wait_for_function("typeof document.querySelector('#constellation').restoreView==='function'")
        page.locator('#ec-tab').click()
        expect(page.locator('.ec-list')).to_be_visible()
        expect(page.locator('.ec-card')).to_contain_text('Syria')
        expect(page.locator('.ec-modes [aria-pressed=true]')).to_have_text('Sources only')
        page.unroute(endpoint)


def connection_search(page):
    page.set_viewport_size({'width':320,'height':800})
    page.goto(page.url+'#constellation?focus=issuer-department-of-war&links=sources')
    expect(page.locator('.ec-line')).to_have_count(4)
    switch = page.get_by_text('List view',exact=True)
    switch.focus()
    page.keyboard.press('Enter')
    expect(page.get_by_text('Graph view',exact=True)).to_be_focused()
    query = page.get_by_label('Search connections')
    expect(page.locator('.ec-range')).to_contain_text('1–20 of 82')
    query.fill('nothing-matches')
    expect(page.locator('.ec-empty')).to_contain_text('No matching connections')
    expect(query).to_be_focused()
    query.fill('pr31')
    assert 'pr31' not in page.url
    expect(page.locator('.ec-range')).to_contain_text('1–1 of 1')
    item = page.locator('.ec-point[data-id=file-87]')
    item.focus()
    page.keyboard.press('Enter')
    expect(page.locator('.ec-card')).to_contain_text('Syria')
    page.get_by_text('Back to selected row',exact=True).click()
    expect(item).to_be_focused()
    page.get_by_text('Graph view',exact=True).click()
    expect(item).to_have_attribute('aria-pressed','true')
    expect(switch).to_be_focused()
    switch.click()
    expect(item).to_be_in_viewport()
    expect(query).to_have_value('')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')


def run_constellation_checks():
    for check in (public, layout, local, recovery, provenance, pending_investigation, connection_search):
        with dashboard(False) as page:
            page.set_default_timeout(7000)
            check(page)
        print('PASS constellation', check.__name__)


if __name__ == '__main__':
    run_constellation_checks()
