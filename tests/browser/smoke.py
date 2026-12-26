import os
from playwright.sync_api import sync_playwright, expect

# The deterministic smoke isolates actual browser/WebGL and UI wiring from
# external provider availability. Optional real mode exercises live data.
live = os.getenv('HUXLEY_LIVE_BROWSER') == '1'
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 850})
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    if not live:
        # Same MapLibre engine with empty legitimate style. No synthetic map evidence.
        page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
        page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
        page.route('https://api.open-meteo.com/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.goto('http://127.0.0.1:4173/')
    expect(page.get_by_role('heading',name='Palawan, Philippines')).to_be_visible()
    expect(page.locator('canvas.maplibregl-canvas')).to_have_count(1,timeout=30000)
    expect(page.get_by_label('Official statistical area')).to_be_visible(timeout=15000)
    page.get_by_label('Official statistical area').select_option('puerto-princesa')
    expect(page.get_by_text('Population: 316,384',exact=False)).to_be_visible()
    if live:
        expect(page.locator('#map-status')).to_contain_text('Map connected',timeout=90000)
        expect(page.locator('#elevation')).not_to_have_text('Unavailable',timeout=45000)
    else:
        expect(page.locator('#elevation')).to_have_text('Unavailable',timeout=30000)
    page.get_by_role('button',name='Fly',exact=True).click()
    page.get_by_role('button',name='Refresh land weather').click()
    if not live:
        expect(page.get_by_text('Model unavailable:',exact=False)).to_be_visible(timeout=30000)
    # Provider-reported historical interruption indices; fixture does not prove live uptime.
    resources=page.locator('#resources')
    resources.get_by_text('Farmgate prices · livestock and eggs · 2025–26',exact=True).click()
    farm=resources.locator('[data-source="psa-farmgate"]')
    expect(farm.get_by_label('Farmgate month')).to_have_value('2026-09')
    expect(farm.get_by_role('cell')).to_have_text(['220.05 PHP/kg liveweight','200.00 PHP/kg liveweight'])
    farm.get_by_label('Farmgate commodity').select_option('Hog for Slaughter')
    expect(farm.get_by_role('cell')).to_have_text(['121.01 PHP/kg liveweight','135.14 PHP/kg liveweight'])
    farm.get_by_label('Farmgate commodity').select_option('Chicken egg, Layer')
    expect(farm.get_by_role('cell')).to_have_text(['8.29 PHP/piece','8.00 PHP/piece'])
    farm.get_by_label('Farmgate month').select_option('2026-10')
    expect(farm.get_by_role('cell')).to_have_text(['Unavailable','Unavailable'])
    farm.get_by_label('Farmgate month').select_option('2026-09')
    resources.get_by_text('Farmgate prices · livestock and eggs · 2025–26',exact=True).click()
    utilities=page.locator('#utilities')
    utilities.get_by_text('Internet test performance · Puerto Princesa City · October 2026',exact=True).click()
    mlab=utilities.locator('details').filter(has_text='Internet test performance · Puerto Princesa City · October 2026')
    expect(mlab.get_by_role('row').filter(has_text='Download').get_by_role('cell')).to_have_text(['4,601','8.51','39.91','92.52'])
    expect(mlab.get_by_role('row').filter(has_text='Upload').get_by_role('cell')).to_have_text(['3,163','2.60','24.11','78.43'])
    expect(mlab.get_by_text('Median minimum round-trip time: 36.2 ms',exact=False)).to_be_visible()
    expect(mlab.get_by_text('Fixed/mobile mix unknown',exact=False)).to_be_visible()
    expect(mlab.get_by_role('link',name='M-Lab NDT Monthly Stats · October 2026')).to_have_attribute('href','https://www.measurementlab.net/kb/monthly-stats-dataset/')
    page.screenshot(path='browser-mlab-city.png')
    utilities.get_by_text('Internet test performance · Puerto Princesa City · October 2026',exact=True).click()
    utilities.get_by_text('PALECO electricity interruption indices · 2025',exact=True).click()
    reliability=utilities.locator('details').filter(has_text='PALECO electricity interruption indices · 2025')
    expect(reliability.get_by_text('The area table omits the SAIDI unit',exact=False)).to_be_visible()
    expect(reliability.get_by_text('Unlisted places (e.g. Coron) are unknown',exact=False)).to_be_visible()
    table=reliability.get_by_role('table')
    expect(table.get_by_role('row')).to_have_count(6)
    city=table.get_by_role('row').filter(has_text='Puerto Princesa City')
    expect(city.get_by_role('cell')).to_have_text(['3.71','290.76','16.04'])
    reliability.get_by_label('PALECO reported interruption category').select_option('2')
    expect(city.get_by_role('cell')).to_have_text(['18.87','2078.68','0.62'])
    expect(table.get_by_role('row').filter(has_text='Aborlan – Narra – Quezon')).to_have_count(1)
    expect(table.get_by_role('row').filter(has_text='Coron')).to_have_count(0)
    expect(table.get_by_role('row').filter(has_text='Total')).to_have_count(0)
    expect(reliability.get_by_role('link',name='PALECO 44th AGMA · Annual Reliability Report (printed p24)')).to_have_attribute('href','https://paleco.net/paleco/wp-content/uploads/2026/05/PALECOs-44th-AGMA-Souvenir-Program.pdf#page=26')
    page.screenshot(path='browser-smoke.png')
    assert not errors, errors
    browser.close()
