"""Actual bundled historical model footprints rendered over a controlled map provider.
The provider background/DEM are fixtures, not live map qualification.
"""
import os, re, struct, zlib
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
# Reuse standard-library PNG rows without executing the other browser script.
source=Path(__file__).with_name('building-material.py').read_text()
exec(source[source.index('def png_rgb_rows('):source.index('with sync_playwright()')])
STYLE={'version':8,'sources':{'openmaptiles':{'type':'vector','tiles':['https://huxley-height-fixture.local/{z}/{x}/{y}.pbf'],'maxzoom':16}},'layers':[{'id':'background','type':'background','paint':{'background-color':'#536652'}},{'id':'building','type':'fill','source':'openmaptiles','source-layer':'building','paint':{'fill-color':'#b2ab99'}}]}
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    errors=[];loaded=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:loaded.append(r) if r.url.endswith('/data/ppc-building-height-alternatives.geojson') else None)
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json=STYLE,headers={'access-control-allow-origin':'*'}))
    page.route('https://huxley-height-fixture.local/**',lambda route:route.fulfill(body=b'',content_type='application/x-protobuf',headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.goto(os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/'))
    expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=45000)
    page.locator('#terrain').uncheck()
    page.locator('#sun-date').fill('2026-12-26T11:00')
    page.locator('#sun-date').dispatch_event('change')
    page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
    for _ in range(3):page.get_by_role('button',name='Zoom in').click();page.wait_for_timeout(400)
    toggle=page.locator('#historical-building-height')
    expect(toggle).not_to_be_checked()
    page.wait_for_timeout(2000)
    assert not loaded,'historical footprint file unexpectedly fetched without opt-in'
    box=page.locator('canvas.maplibregl-canvas').bounding_box();assert box
    before=page.screenshot(clip=box)
    toggle.check()
    expect(page.locator('#historical-building-height-status')).to_contain_text('342 of 1380 candidate footprints qualified',timeout=30000)
    expect(page.locator('#historical-building-height-banner')).to_be_visible()
    assert len(loaded)==1 and loaded[0].status==200
    assert len(loaded[0].json()['features'])==342
    page.wait_for_timeout(2000)
    after=page.screenshot(clip=box)
    Path('browser-historical-building-height.png').write_bytes(after)
    change=changed(before,after);assert change>.015,change
    page.locator('#buildings').uncheck();page.wait_for_timeout(600)
    hidden=page.screenshot(clip=box)
    assert changed(after,hidden)>.015
    page.locator('#buildings').check()
    page.locator('.places').get_by_role('button',name='El Nido',exact=True).click()
    expect(toggle).not_to_be_checked()
    expect(page.locator('#historical-building-height-banner')).not_to_be_visible()
    expect(page.locator('#historical-building-height-status')).to_contain_text('provider rendering heights restored')
    assert not errors,errors
    print('historical source footprint comparison changed {:.2%} of sampled pixels'.format(change))
    browser.close()
