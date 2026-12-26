import json,os
from playwright.sync_api import sync_playwright,expect
endpoint='https://mesonet.agron.iastate.edu/json/current.py?station=RPVP&network=PH__ASOS'
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    # The station is a real direct browser GET. Isolate unrelated map/weather providers.
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background'}]},headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.route('https://api.open-meteo.com/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.goto('http://127.0.0.1:4173/')
    with page.expect_response(lambda r:r.url==endpoint,timeout=45000) as receipt:
        page.locator('[data-source="iem-rpvp"]').get_by_role('button',name='Refresh airport observation').click()
    response=receipt.value
    assert response.ok,(response.status,response.status_text)
    obj=response.json()
    assert obj['id']=='RPVP' and obj['network']=='PH__ASOS'
    section=page.locator('[data-source="iem-rpvp"]')
    expect(section.get_by_role('status')).to_contain_text('Observed '+obj['last_ob']['utc_valid'],timeout=30000)
    note=section.get_by_role('status').inner_text()
    assert 'Unavailable' not in note and 'Time uncertain' not in note,note
    section.screenshot(path='browser-airport-weather-live.png')
    with open('airport-weather-live-evidence.json','w') as f:json.dump({'response':obj,'rendered':note,'status':response.status,'cors':response.headers.get('access-control-allow-origin')},f,indent=2)
    browser.close()
