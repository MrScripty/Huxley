"""Actual source-backed agricultural summaries rendered in the built app."""
import os
from playwright.sync_api import sync_playwright, expect
BASE=os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('HUXLEY_CHROMIUM_BINARY') or None,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    errors=[]; source=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('request',lambda r:source.append(r.url) if 'bswm.da.gov.ph' in r.url else None)
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.goto(BASE)
    panel=page.locator('#agricultural-planning-context')
    expect(panel).to_be_visible()
    expect(panel).not_to_have_attribute('open','')
    panel.locator('summary').click()
    expect(panel.get_by_role('table')).to_be_visible()
    expect(panel.get_by_role('columnheader',name='Aborlan')).to_be_visible()
    expect(panel.get_by_role('columnheader',name='Narra')).to_be_visible()
    expect(panel.locator('[data-category=irrigated] td')).to_have_text(['5,402.45','14,112.66'])
    expect(panel.locator('[data-category=nonIrrigatedAlluvial] td')).to_have_text(['11,825.91','11,426.20'])
    expect(panel.locator('[data-category=forest] td')).to_have_text(['Not quantified','Not quantified'])
    expect(panel.locator('[data-category=fragile] td')).to_have_text(['0.00','0.00'])
    expect(panel.locator('tfoot td')).to_have_text(['23,802.14','29,824.04'])
    expect(panel).to_contain_text('not total municipal land area')
    expect(panel).to_contain_text('not measured current irrigation')
    expect(panel).to_contain_text('2022')
    expect(panel.get_by_role('link',name='Aborlan')).to_have_attribute('href','https://www.bswm.da.gov.ph/npaaad%26safdz/wp-content/uploads/2025/05/PALAWAN-NPAAAD_Aborlan-2.pdf#page=1')
    expect(panel.get_by_role('link',name='Narra')).to_have_attribute('href','https://www.bswm.da.gov.ph/npaaad%26safdz/wp-content/uploads/2025/05/PALAWAN-NPAAAD_Narra-2.pdf#page=1')
    assert not errors,errors
    assert not source,source
    panel.screenshot(path='browser-agricultural-planning.png')
    browser.close()
