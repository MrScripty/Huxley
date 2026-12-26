"""Actual NASA POWER source bytes and date / map cell selection in Chromium."""
import hashlib,os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE=os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/')
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    errors=[];assets=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('response',lambda r:assets.append(r) if r.url.endswith('/data/nasa-power-palawan-2001-2025.json') else None)
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.goto(BASE)
    expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=30000)
    page.locator('#terrain').uncheck()
    for ident in ['sentinel-regional','sentinel-detail']:
        page.locator('#'+ident).uncheck()
    page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
    page.locator('#sun-date').fill('2026-04-01T00:00')
    assert not assets
    page.locator('#solar-resource-load').click()
    expect(page.locator('#solar-resource-status')).to_contain_text('9.5° N, 118.5° E',timeout=20000)
    assert len(assets)==1 and assets[0].status==200
    assert hashlib.sha256(assets[0].body()).hexdigest()=='f9c18b22d2ec40f84a18cd25c1ca696c796ed9a4433e37999c00007e8ede4a3d'
    expect(page.locator('#solar-resource-selected')).to_have_text('6.1198 kWh/m²/day')
    expect(page.locator('#solar-resource-annual')).to_have_text('5.0028 kWh/m²/day')
    expect(page.locator('#solar-resource-months tr')).to_have_count(12)
    expect(page.locator('#solar-resource-months tr[aria-current=true]')).to_contain_text('April')
    page.locator('#sun-date').fill('2030-07-15T23:00')
    expect(page.locator('#solar-resource-selected')).to_have_text('4.5991 kWh/m²/day')
    expect(page.locator('#solar-resource-annual')).to_have_text('5.0028 kWh/m²/day')
    page.locator('.places').get_by_role('button',name='El Nido',exact=True).click()
    expect(page.locator('#solar-resource-status')).to_contain_text('11.5° N, 119.5° E')
    expect(page.locator('#solar-resource-selected')).to_have_text('4.4676 kWh/m²/day')
    expect(page.locator('#solar-resource-annual')).to_have_text('5.2255 kWh/m²/day')
    assert len(assets)==1
    page.locator('#solar-resource').screenshot(path='browser-nasa-power-resource.png')
    assert not errors,errors
    print('NASA POWER exact source SHA, native cell movement, April/July, and retained annual mean daily verified.')
    browser.close()
