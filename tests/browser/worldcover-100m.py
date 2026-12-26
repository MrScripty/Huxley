"""Render actual source-derived classification tiles with a controlled blank basemap; no live provider claim."""
import os
from pathlib import Path
import hashlib,base64,re
from playwright.sync_api import sync_playwright, expect

BASE=os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/')
EXPECTED={'0-1':'5600b2a5a51fa1cc32f7aa9054b417784b0214d0ad36a69609bc00a1589408cc','0-0':'8ee1004dee84826518347de8892340c873a219f75322657b58ed5faa34ec5261','1-0':'3d46ac6790f5a200679626203860e548f80a213616d3985e3a3f761c10007bc2','1-1':'f83abd71f81f47291e992cf81fb935f724d457aeaef2ce286cd52c50583aa958'}
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    errors=[];assets={}
    page.on('pageerror',lambda error:errors.append(str(error)))
    def capture(response):
        match=re.search(r'/assets/worldcover-100m-([01]-[01])-[^/]+\.js$',response.url)
        if match:assets[match.group(1)]=response
    page.on('response',capture)
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.goto(BASE)
    expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=30000)
    page.locator('#terrain').uncheck()
    expect(page.locator('#buildings')).to_be_disabled() # controlled basemap contains no building source
    page.locator('.places').get_by_role('button',name='Island extent',exact=True).click()
    page.wait_for_timeout(1500)
    canvas=page.locator('canvas.maplibregl-canvas');box=canvas.bounding_box();assert box
    before=page.screenshot(clip=box)
    assert not assets,'lazy classification tiles loaded with toggle off'
    page.locator('#worldcover').check()
    expect(page.locator('#worldcover-legend')).to_contain_text('native 10 m source aggregated')
    expect(page.locator('#worldcover-legend')).to_contain_text('100 m Web Mercator')
    expect(page.locator('#worldcover-legend')).to_contain_text('not all outlying islands')
    for _ in range(40):
        if len(assets)==4:break
        page.wait_for_timeout(250)
    assert set(assets)==set(EXPECTED),assets
    for ident,r in assets.items():
        assert r.status==200
        encoded=re.search(rb'data:image/png;base64,([A-Za-z0-9+/=]+)',r.body());assert encoded
        assert hashlib.sha256(base64.b64decode(encoded.group(1))).hexdigest()==EXPECTED[ident]
    page.wait_for_timeout(1600)
    after=page.screenshot(clip=box);assert before!=after
    Path('browser-worldcover-source.png').write_bytes(after)
    page.locator('#worldcover').uncheck()
    page.wait_for_timeout(500)
    restored=page.screenshot(clip=box);assert restored!=after
    assert not errors,errors
    browser.close()
