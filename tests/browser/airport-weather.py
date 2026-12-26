import json
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
fixture=json.loads((Path(__file__).parents[1]/'fixtures/rpvp-iem-2026-12-26.json').read_text())
endpoint='https://mesonet.agron.iastate.edu/json/current.py?station=RPVP&network=PH__ASOS'
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    page.clock.install(time=datetime(2026,12,26,13,7,tzinfo=timezone.utc))
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background'}]},headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    response={'data':fixture,'status':200}
    def route_station(route):
        route.fulfill(json=response['data'],status=response['status'],headers={'access-control-allow-origin':'*'})
    page.route(endpoint,route_station)
    page.goto('http://127.0.0.1:4173/')
    section=page.locator('[data-source="iem-rpvp"]')
    output=section.get_by_role('status')
    section.get_by_role('button',name='Refresh airport observation').click()
    expect(output).to_contain_text('Recent station observation',timeout=20000)
    expect(output).to_contain_text('Air temperature: 28.0 °C')
    expect(output).to_contain_text('Visibility: ≥10 km')
    expect(output).to_contain_text('Altimeter setting (QNH): 1012 hPa')
    expect(output).not_to_contain_text('Measured sea-level pressure')
    page.screenshot(path='browser-airport-weather.png')
    # Explicitly advance the wall clock independently of the interval scheduler.
    # Flush the one-minute cooldown and force a fresh real UI action.
    later=datetime(2026,12,26,14,10,tzinfo=timezone.utc)
    page.clock.set_fixed_time(later)
    assert page.evaluate('Date.now()')==int(later.timestamp()*1000)
    page.clock.run_for(61000)
    button=section.get_by_role('button',name='Refresh airport observation')
    expect(button).to_be_enabled()
    with page.expect_response(lambda r:r.url==endpoint):
        button.click()
    expect(output).to_contain_text('Stale station observation')
    response['status']=503
    later=datetime(2026,12,26,14,12,tzinfo=timezone.utc)
    page.clock.set_fixed_time(later)
    assert page.evaluate('Date.now()')==int(later.timestamp()*1000)
    page.clock.run_for(61000)
    expect(button).to_be_enabled()
    with page.expect_response(lambda r:r.url==endpoint):
        button.click()
    expect(output).to_contain_text('Refresh unavailable')
    expect(output).to_contain_text('Air temperature: 28.0 °C')
    response.update(status=200,data={**fixture,'id':'RPLL'})
    page.reload()
    section.get_by_role('button',name='Refresh airport observation').click()
    expect(output).to_contain_text('Unavailable station observation')
    expect(output).not_to_contain_text('28.0 °C')
    response.update(data={'malformed':True})
    page.reload()
    section.get_by_role('button',name='Refresh airport observation').click()
    expect(output).to_contain_text('Unavailable station observation')
    assert not errors, errors
    browser.close()
