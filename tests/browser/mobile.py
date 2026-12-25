"""Real Chromium UI/GL regression with deliberately unavailable external providers.
No claim of live map content: core smoke tests that separately.
Run against built dist at http://127.0.0.1:4173/.
"""
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':390,'height':844}, has_touch=True)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(
      json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},
      headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.route('https://api.open-meteo.com/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.goto('http://127.0.0.1:4173/')
    expect(page.locator('canvas.maplibregl-canvas')).to_have_count(1,timeout=30000)
    expect(page.get_by_role('heading',name='Palawan, Philippines')).to_be_visible()
    dock=page.locator('.mobile-movement-dock')
    expect(dock).to_be_visible()
    controls=dock.locator('button[data-key]:visible')
    expect(dock.locator('button[data-key]')).to_have_count(8)
    expect(controls).to_have_count(6)
    expect(dock.get_by_role('button',name='Ascend',exact=True)).not_to_be_visible()
    expect(dock.get_by_role('button',name='Descend',exact=True)).not_to_be_visible()
    for button in controls.all():
        bounds=button.bounding_box()
        assert bounds and min(bounds['width'],bounds['height'])>=44, bounds
        assert button.get_attribute('aria-label'), 'Unlabeled movement button'
    map_bounds=page.locator('#map').bounding_box()
    dock_bounds=dock.bounding_box()
    assert map_bounds and dock_bounds
    assert dock_bounds['y']>=map_bounds['y'] and dock_bounds['y']+dock_bounds['height']<=map_bounds['y']+map_bounds['height']+1
    page.get_by_role('button',name='Walk',exact=True).click()
    expect(page.get_by_role('button',name='Walk',exact=True)).to_have_attribute('aria-pressed','true')
    page.get_by_role('button',name='Move forward',exact=True).focus()
    page.keyboard.press('w')
    expect(page.locator('#elevation')).to_have_text('Unavailable',timeout=30000)
    attribution=page.locator('.maplibregl-ctrl-bottom-right').bounding_box()
    scale=page.locator('.maplibregl-ctrl-bottom-left').bounding_box()
    for control in [attribution,scale]:
        if control and control['width']>0 and control['height']>0:
            assert dock_bounds['y']+dock_bounds['height']<=control['y'] or dock_bounds['x']+dock_bounds['width']<=control['x'] or dock_bounds['x']>=control['x']+control['width'], (dock_bounds,control)
    page.get_by_role('button',name='Fly',exact=True).click()
    expect(controls).to_have_count(8)
    for label in ['Ascend','Descend']:
        control=dock.get_by_role('button',name=label,exact=True)
        expect(control).to_be_visible()
        bounds=control.bounding_box()
        assert bounds and min(bounds['width'],bounds['height'])>=44, bounds
    page.screenshot(path='browser-mobile-fixture.png')
    page.set_viewport_size({'width':1280,'height':850})
    expect(dock).not_to_be_visible()
    expect(page.locator('aside .pad button[data-key]')).to_have_count(8)
    page.set_viewport_size({'width':390,'height':844})
    expect(dock).to_be_visible()
    expect(dock.locator('button[data-key]')).to_have_count(8)
    assert not errors, errors
    browser.close()
