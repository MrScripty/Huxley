"""Actual biodiversity-panel aggregate, date, scope and missing-year rendering."""
import os
from playwright.sync_api import sync_playwright,expect
BASE=os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('HUXLEY_CHROMIUM_BINARY') or None,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    errors=[];gbif=[];coastal_requests=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('request',lambda r:gbif.append(r.url) if 'api.gbif.org' in r.url else None)
    page.on('request',lambda r:coastal_requests.append(r.url) if 'pcsd-geonode.org' in r.url or 'pkp-new.pcsd.gov.ph' in r.url else None)
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.goto(BASE)
    panel=page.locator('#bird-observation-effort')
    expect(panel.get_by_role('heading')).to_have_text('Bird observation coverage')
    expect(panel).to_contain_text('60,001 indexed bird occurrence records (2020–25)')
    expect(panel).to_contain_text('not boundary-filtered')
    expect(panel).to_contain_text('not unique birds, census abundance')
    expect(panel).to_contain_text('does not mean zero sightings')
    expect(panel).to_contain_text('2026-12-26')
    expect(panel.get_by_role('row').filter(has_text='2025')).to_contain_text('17,607')
    expect(panel.get_by_role('row').filter(has_text='2026')).to_contain_text('Not indexed')
    expect(panel.locator('tbody tr')).to_have_count(7)
    expect(panel.get_by_role('link',name='Dataset DOI')).to_have_attribute('href','https://doi.org/10.15468/aomfnb')
    expect(panel.get_by_role('link',name='CC BY 4.0')).to_have_attribute('href','https://creativecommons.org/licenses/by/4.0/')
    assert not gbif,gbif
    assert not errors,errors
    panel.screenshot(path='browser-bird-observations.png')
    coastal=page.locator('#ppc-nearshore-model')
    expect(coastal).not_to_have_attribute('open','')
    coastal.locator('summary').click()
    expect(coastal).to_contain_text('23,360.6 ha in the published mapped analysis')
    expect(coastal).to_contain_text('−4.8 m relative to mean sea level')
    expect(coastal.locator('tbody tr td')).to_have_text(['8,283.1','5,392.5','1.5','9,683.5'])
    expect(coastal).to_contain_text('not surveyed depth or navigation advice')
    expect(coastal).to_contain_text('no raster or habitat geometry is included')
    expect(coastal.get_by_role('link',name='Published table 64 · page 96')).to_have_attribute('href','https://pkp-new.pcsd.gov.ph/wp-content/uploads/2025/02/Palawan_SDB_report_2024_FINAL-3.pdf#page=96')
    assert not errors,errors
    assert not coastal_requests,coastal_requests
    coastal.screenshot(path='browser-nearshore-summary.png')
    browser.close()
