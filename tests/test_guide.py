"""Browser regressions for contextual help. Run from test_production.py or directly."""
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

    guide.hover()
    expect(tip).to_contain_text('Each report')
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
    page.get_by_role('button',name='Kaggle sample').click()
    expect(page.locator('.baseline-row')).to_have_count(5,timeout=20000)
    filters = page.locator('.filters select')
    filters.nth(0).select_option('India')
    filters.nth(1).select_option('Disc')
    expect(page.locator('.kpi strong').first).to_have_text('2,491')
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
    print('PASS both Lab entry points and all seven experiments')


if __name__ == '__main__':
    from test_observatory import dashboard, expect
    with dashboard(False) as page:
        run(page, expect)
