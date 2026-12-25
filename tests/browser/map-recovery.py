"""Browser recovery fixture: real Chromium, intentionally failed external map style.
Verifies truthful degraded UI, not real map rendering.
"""
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    style_requests=[]
    provider_available=False
    def style(route):
        style_requests.append(route.request.url)
        if not provider_available:
            route.fulfill(status=503,headers={'access-control-allow-origin':'*'})
        else:
            route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'})
    page.route('https://tiles.openfreemap.org/styles/liberty',style)
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.route('https://api.open-meteo.com/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.goto('http://127.0.0.1:4173/')
    expect(page.get_by_role('heading',name='Palawan, Philippines')).to_be_visible()
    expect(page.locator('#map-status')).to_contain_text('Map unavailable',timeout=30000)
    expect(page.get_by_role('button',name='Retry loading the geographic map')).to_be_visible()
    expect(page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True)).to_be_disabled()
    expect(page.locator('.pad button[data-key="w"]')).to_be_disabled()
    # Local/official source-backed panels remain usable independent of geography.
    area=page.get_by_label('Official statistical area')
    expect(area).to_be_visible(timeout=15000)
    area.select_option('puerto-princesa')
    expect(page.get_by_text('Population: 316,384',exact=False)).to_be_visible()
    count=len(style_requests)
    assert count==1, f'Expected exactly one explicit style startup request, got {count}'
    page.wait_for_timeout(1500)
    assert len(style_requests)==count, 'Failure triggered automatic style retry'
    page.screenshot(path='browser-map-recovery-fixture.png')
    # Restore only the style response; DEM remains intentionally unavailable. Retry is explicit.
    provider_available=True
    page.get_by_role('button',name='Retry loading the geographic map').click()
    expect(page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True)).to_be_enabled(timeout=30000)
    expect(page.get_by_role('heading',name='Palawan, Philippines')).to_be_visible()
    expect(page.locator('#elevation')).to_have_text('Unavailable',timeout=30000)
    assert len(style_requests)==count+1, f'Retry did not produce exactly one new style startup request: {style_requests}'
    assert not errors,errors
    browser.close()
