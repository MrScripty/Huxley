import os
from playwright.sync_api import sync_playwright, expect
BASE=os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('HUXLEY_CHROMIUM_BINARY') or None,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    errors=[]; source=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('request',lambda r:source.append(r.url) if any(domain in r.url for domain in ['palawan-news.com','tourlista.dostmimaropa.ph','pia.gov.ph','rssomimaropa.psa.gov.ph']) else None)
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.goto(BASE)
    panel=page.locator('#tourlista-history');expect(panel).to_be_visible()
    expect(panel.locator('[data-period="annual"]')).to_have_text('2024: 1,973,306 • 2025: 2,126,434 • annual change: +7.76%')
    expect(panel.locator('[data-period="partial"]')).to_have_text('January–June 2026: 1,084,648 arrivals (partial year)')
    expect(panel).to_contain_text('including Puerto Princesa City')
    expect(panel).to_contain_text('not a unique-person count')
    expect(panel).to_contain_text('not independently downloaded from TourLISTA')
    expect(panel).to_contain_text('not annualized')
    expect(panel).to_contain_text('uncertain city coverage')
    panel.get_by_text('Selected destinations and arrival mix',exact=True).click()
    table=panel.get_by_role('table')
    expect(table.get_by_role('row').filter(has_text='Puerto Princesa City').locator('td')).to_have_text(['821,504','403,306'])
    expect(table.get_by_role('row').filter(has_text='Narra').locator('td')).to_have_text(['30,177','14,341'])
    expect(table.locator('tbody tr')).to_have_count(6)
    panel.get_by_text('Recent tourism data sources',exact=True).click()
    expect(panel.get_by_role('link')).to_have_count(6)
    expect(panel.get_by_role('link',name='Rounded 2025 total corroboration • PIA, Oct 19 2026')).to_have_attribute('href','https://pia.gov.ph/news/luzon/mimaropa/palawan-travel-trade-expo-to-turn-tourism-growth-into-local-business-opportunities/')
    old=page.get_by_role('combobox',name='Tourism year');expect(old).to_have_value('2023');old.select_option('2021')
    expect(panel.locator('[data-period="annual"]')).to_contain_text('2,126,434')
    assert not errors,errors
    assert not source,source
    panel.screenshot(path='browser-tourlista-history.png')
    browser.close()
