"""Browser regressions for contextual help. Run from test_production.py or directly."""
import practice_fixture as practice

def run(page, expect):
    base = page.url
    stage = 'start'
    def report(error):
        print('Browser error during', stage, page.url, error, flush=True)
    page.on('pageerror', report)
    sheet = page.locator('.fg-sheet')
    tip = page.get_by_role('tooltip')
    key = page.keyboard.press
    guide = page.locator('.masthead .fg-guide')
    def topic(name):
        return page.locator('[data-topic="'+name+'"]:visible')

    def suggestion(name, expected):
        topic(name).click()
        expect(sheet).to_contain_text(expected)
        fits()
        key('Escape')
        expect(topic(name)).to_be_focused()

    def fits():
        assert sheet.evaluate("""e=>{
            const r=e.getBoundingClientRect()
            return e.scrollWidth<=e.clientWidth+1 && r.x>=0 && r.right<=innerWidth+1 &&
              r.top>=0 && r.bottom<=innerHeight+1
        }""")
        assert page.evaluate('document.body.scrollWidth<=innerWidth')

    def check(name):
        nonlocal stage
        stage = name
        button = topic(name)
        expect(button).to_have_count(1, timeout=15000)
        expect(button).to_have_attribute('aria-haspopup', 'dialog')
        assert button.get_attribute('aria-description')
        assert button.evaluate('b=>b.offsetWidth>=24 && b.offsetHeight>=24')
        button.click()
        expect(sheet.locator('h2')).to_be_focused()
        expect(sheet.locator('summary')).to_be_visible()
        fits()
        key('Escape')
        expect(sheet).to_have_count(0)
        expect(button).to_be_focused()

    for width, height in [(320,740),(390,844),(844,390),(1280,900)]:
        stage = f'tour {width} x {height}'
        page.set_viewport_size({'width':width,'height':height})
        expect(page.locator('.kpi strong').first).to_have_text('62,566')
        guide.focus()
        key('Enter')
        expect(sheet).to_contain_text('Where should I start')
        expect(tip).to_have_count(0)
        sheet.locator('summary').click()
        expect(sheet.locator('details p')).to_be_visible()
        fits()
        sheet.locator('.fg-next').click()
        expect(sheet).to_contain_text('mint ring')
        expect(sheet.locator('.fg-example')).to_contain_text('62,566')
        fits()
        sheet.get_by_text('← Back').click()
        key('Escape')
        expect(sheet).to_have_count(0)
        expect(guide).to_be_focused()
        check('timeline')
        expect(page.locator('.kpi strong').first).to_have_text('62,566')

    # Reflow during a tour must preserve the guide step and keyboard focus.
    stage = 'large text reflow'
    scale = page.add_style_tag(content='html{font-size:200%!important}')
    for width in (320,360,390,412,768,1280):
        page.set_viewport_size({'width':width,'height':800})
        page.evaluate('() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')
        bounds = page.evaluate("""() => {
            const d = document.documentElement
            const outside = [...document.querySelectorAll('.masthead button,.masthead a,.globe-country strong')]
              .filter(b=>{const r=b.getBoundingClientRect()
                return !r.width || r.left < -1 || r.right > innerWidth+1})
              .map(b=>b.textContent)
            return {width:d.scrollWidth, viewport:innerWidth, outside}
        }""")
        assert bounds['width'] <= bounds['viewport'] + 1 and not bounds['outside'], (stage, width, bounds)
    scale.evaluate("s=>s.remove()")
    for width in (390,1280):
        stage = f'open tour resize to {width}'
        guide.click()
        sheet.locator('.fg-next').click()
        page.set_viewport_size({'width':width,'height':900})
        expect(sheet).to_contain_text('mint ring')
        fits()
        key('Escape')
        expect(topic('evening')).to_be_focused()
    print('PASS navigation with enlarged text and tour resizing')

    guide.hover()
    expect(tip).to_contain_text('Each report')
    # A late scroll notification with an unchanged anchor must leave help visible.
    page.evaluate("window.dispatchEvent(new Event('scroll'))")
    expect(tip).to_be_visible()
    key('Escape')
    expect(tip).to_have_count(0)
    page.mouse.move(0,0)
    guide.focus()
    key('Tab')
    key('Shift+Tab')
    expect(tip).to_be_visible()
    key('Escape')
    expect(guide).to_be_focused()
    key('Enter')
    for _ in range(6):
        key('Tab')
        assert sheet.evaluate("e=>e.contains(document.activeElement)")
    key('Escape')

    page.get_by_role('button',name='Explore Earth').click()
    earth = page.locator('.earth-dialog[open]')
    earth.get_by_label('First country').select_option('Canada')
    earth.locator('.earth-track').press('End')
    check('pair')
    check('earthTime')
    expect(earth.locator('.earth-period')).to_have_text('2013')
    expect(earth.get_by_label('First country')).to_have_value('Canada')
    key('Escape')
    page.locator('.civil-filters select').first.select_option('Unspecified')
    check('gap')
    page.locator('.pick-coverage').click()
    expect(page.locator('.finding-gauge')).to_contain_text('All countries')
    suggestion('coverage', 'Choose Show all countries')
    page.locator('.finding-run').click()
    suggestion('coverage', 'Inspect unmapped')
    page.locator('.civil-filters select').first.select_option('UK')
    suggestion('coverage', 'Choose Show all countries')
    expect(page.locator('.kpi strong').first).to_have_text('1,607')
    page.locator('.pick-time').click()
    page.locator('.finding-run').click()
    suggestion('evening', 'Choose Restore all hours')
    expect(page.locator('.kpi strong').first).to_have_text('861')
    page.locator('.finding-run').click()
    page.locator('.civil-filters select').first.select_option('Canada')
    page.get_by_role('button',name='Explore Earth').click()
    check('country')
    key('Escape')
    expect(page.locator('.kpi strong').first).to_have_text('2,456')
    for name in ('counts','globe','changes'):
        check(name)
    guide.click()
    for _ in range(12):
        sheet.locator('.fg-next').click()
        if not sheet.count():
            break
    expect(sheet).to_have_count(0)
    expect(page.locator('.civil-filters select').first).to_have_value('Canada')
    expect(page.locator('.kpi strong').first).to_have_text('2,456')
    page.get_by_role('button',name='Expand reporting timeline').click()
    page.locator('.modal .fg-button').click()
    expect(sheet.locator('.fg-example')).to_contain_text('reports')
    key('Escape')
    expect(page.locator('.modal')).to_be_visible()
    key('Escape')

    page.get_by_role('button',name='Atlas',exact=True).click()
    check('atlas')
    expect(page.locator('.atlas')).to_be_visible()
    key('Escape')
    page.locator('.pr-banner').click()
    for i, name in enumerate(('release','files','library','trails')):
        page.locator('.pr-tabs button').nth(i).click()
        check(name)
    key('Escape')
    expect(page.locator('.kpi strong').first).to_have_text('2,456')
    page.get_by_role('button',name='Archive',exact=True).click()
    check('archive')
    page.locator('.signal-link').click()
    check('night')
    page.locator('#home').click()
    expect(page.locator('.civil-filters select').first).to_have_value('Canada')
    page.get_by_role('button',name='Overview',exact=True).click()
    practice.submit(page)
    expect(page.locator('.baseline-row')).to_have_count(5,timeout=20000)
    filters = page.locator('.filters select')
    # A tour inside a detail dialog should never navigate the dashboard underneath.
    page.set_viewport_size({'width': 360, 'height': 800})
    for card in page.locator('.shape-card').all():
        shape = card.locator('h3').text_content()
        card.focus()
        key('Enter')
        suggestion('shapeTime', shape+' records for one year')
        # Scroll the inner dialog like a visitor, then check that the hover
        # hint leaves its trigger clickable, even after returning from help.
        country_help = topic('shapeMap')
        country_help.evaluate("b=>b.scrollIntoView({block:'center',behavior:'instant'})")
        country_help.hover()
        expect(tip).to_contain_text(shape+' records for a whole country')
        assert country_help.evaluate('''b=>{
            const r=b.getBoundingClientRect()
            return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===b
        }''')
        suggestion('shapeMap', shape+' records for a whole country')
        key('Escape')
        expect(card).to_be_focused()
    page.set_viewport_size({'width': 1280, 'height': 900})
    start = page.locator('.filters input[aria-label="Start year"]')
    start.fill('2024')
    start.press('Tab')
    expect(page.locator('.kpi small').first).to_contain_text('2024')
    disc = page.locator('.shape-card').filter(has=page.get_by_role('heading',name='Disc',exact=True))
    disc.click()
    suggestion('shapeTime', 'Disc records for one month')
    key('Escape')
    start.fill('1900')
    start.press('Tab')
    expect(page.locator('.kpi strong').first).to_have_text('100,000')
    filters.nth(0).select_option('India')
    filters.nth(1).select_option('Disc')
    expect(page.locator('.kpi strong').first).to_have_text('2,534')
    for name in ('sample','shapes','share','scores'):
        check(name)
    page.get_by_role('button',name='Archive',exact=True).click()
    page.get_by_role('button',name='Next →',exact=True).click()
    check('rows')
    expect(page.locator('.archive-records .status')).to_contain_text('41–80')
    expect(filters.nth(0)).to_have_value('India')
    expect(filters.nth(1)).to_have_value('Disc')
    page.get_by_role('button',name='Classifications',exact=True).click()
    check('gallery')
    page.get_by_role('button',name='Overview',exact=True).click()
    local = ('datetime,city,state,country,shape,duration (seconds)\n'
             '1/1/2010 21:00,Alpha,TX,us,light,60\n'
             '1/2/2010 19:00,Beta,BC,ca,circle,120\n')
    page.locator('input[type=file]').set_input_files(
        {'name':'example.csv','mimeType':'text/csv','buffer':local.encode()})
    expect(page.locator('.kpi strong').first).to_have_text('2')
    topic('localCounts').click()
    expect(sheet).to_contain_text('Median duration')
    expect(sheet).not_to_contain_text('Peak year')
    expect(sheet.locator('.fg-example')).to_contain_text('1.5 min median')
    sheet.locator('summary').click()
    expect(sheet).to_contain_text('non-positive')
    key('Escape')
    page.get_by_role('button',name='Historical reports',exact=True).click()
    suggestion('counts','Peak year')
    page.get_by_role('button',name='Local CSV',exact=True).click()
    check('localCounts')
    page.locator('.civil-filters select').first.select_option('Canada')
    check('timeline')
    check('shapes')
    expect(page.locator('.kpi strong').first).to_have_text('1')
    expect(page.locator('.civil-filters select').first).to_have_value('Canada')
    print('PASS guide keyboard, dialogs, tour, filters, archive position and mobile layouts')

    for route,width in (('#signal-lab',360),('Signal-Lab.html',1280)):
        page.set_viewport_size({'width':width,'height':800})
        page.goto(base+route)
        page.locator('#evening').check()
        expect(page.locator('.lab-heading h1')).to_have_accessible_name('Signal Lab')
        expect(page.locator('#rad-title')).to_have_text('Which months stand out?')
        assert page.evaluate('''() => {
            const fixture = document.createElement('div')
            fixture.innerHTML = '<section><h2 data-guide="vault">Renamed</h2></section><section><h2 data-guide="night">Another title</h2></section>'
            FieldGuide.lab(fixture)
            return [...fixture.querySelectorAll('button')].map(b=>b.dataset.topic).join() === 'vault,night'
        }''')
        topic('night').click()
        expect(sheet).to_contain_text('Gold bars')
        sheet.locator('.fg-next').click()
        expect(sheet).to_contain_text('Each button is one year')
        key('Escape')
        expect(page.locator('#evening')).to_be_checked()
        for i, names in enumerate(('night repeat','vault','closed','radar states annual hours test',
                                    'time replay','graph','what monthly map removed')):
            page.locator('.lab > nav button').nth(i).click()
            for name in names.split():
                check(name)
            check('lab')
            if i == 3:
                expect(page.locator('#radar')).to_have_accessible_name('Which months stand out?')
                expect(page.locator('#rad-title')).to_have_accessible_name('Which months stand out?')
            if i == 4:
                page.locator('[data-clock=released]').click()
                page.locator('#tm-speed').select_option('700')
                play = page.locator('#tm-play')
                play.click()
                expect(play).to_have_text('Pause')
                topic('time').click()
                expect(play).to_have_text('Play')
                url, period = page.url, page.locator('#tm-slider').input_value()
                sheet.locator('summary').click()
                expect(sheet).to_contain_text('158 files')
                expect(sheet).not_to_contain_text('Fit 50')
                page.wait_for_timeout(2200)  # More than three playback intervals.
                assert page.url == url and page.locator('#tm-slider').input_value() == period
                sheet.locator('button').first.click()
                expect(play).to_have_text('Play')
                suggestion('replay', 'Each bar represents one release')
                play.click()
                expect(page.locator('#tm-slider')).not_to_have_value(period)
                topic('lab').click()
                key('Escape')
                expect(play).to_have_text('Play')
                page.locator('[data-clock=posted]').click()
                suggestion('time', 'Posted groups reports')
            if i == 6:
                expect(page.locator('#cf-adjusted')).to_have_text('6,014',timeout=15000)
                suggestion('what', 'Turn on Exclude July 4')
                page.locator('#cf-july').click()
                expect(page.locator('#cf-adjusted')).to_have_text('2,099',timeout=15000)
                suggestion('what', 'Clear exclusions first')
                for control, count, rank, hint in [
                    ('reset','6,014','1st','Turn on Exclude July 4'),
                    ('holiday','5,066','3rd','Turn on Exclude evenings'),
                    ('evening','2,099','7th','Clear exclusions first'),
                    ('holiday','2,231','7th','Turn on Exclude July 4'),
                    ('illinois',None,None,'For a national example')]:
                    page.locator('#cf-'+control).click()
                    url = page.url
                    suggestion('what', hint)
                    assert page.url == url
                    if count:
                        expect(page.locator('#cf-adjusted')).to_have_text(count)
                        expect(page.locator('#cf-rank-after')).to_contain_text(rank)
        page.goto(base+route.split('#')[0]+'#counterfactual?state=US&month=7&omit=holiday')
        expect(page.locator('#cf-adjusted')).to_have_text('5,066',timeout=15000)
        suggestion('what', 'Turn on Exclude evenings')
        expect(page.locator('#cf-holiday')).to_have_attribute('aria-pressed','true')
    print('PASS contextual suggestions, shared links, accessible names, shape detail and paused playback')
    print('PASS both Lab entry points and all seven experiments')


if __name__ == '__main__':
    from test_observatory import dashboard, expect
    with dashboard(False,fixture=True) as page:
        run(page, expect)
