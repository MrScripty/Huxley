import datetime
import os
from playwright.sync_api import sync_playwright, expect

# Deterministic provider fixture; validates actual browser timer and no automatic fetch.
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('HUXLEY_CHROMIUM_PATH'),args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 850})
    initial = datetime.datetime(2026, 12, 25, 22, 15, tzinfo=datetime.timezone.utc)
    page.clock.install(time=initial)
    requests = []
    def weather(route):
        requests.append(route.request.url)
        route.fulfill(json={'latitude':9.75,'longitude':118.75,'utc_offset_seconds':0,'current':{'time':'2026-12-25T22:15','interval':900,'temperature_2m':26},'current_units':{'temperature_2m':'°C'}},headers={'access-control-allow-origin':'*'})
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.route('https://api.open-meteo.com/**',weather)
    page.goto(os.getenv('HUXLEY_TEST_URL','http://127.0.0.1:4173/'))
    button=page.get_by_role('button',name='Refresh land weather')
    button.click()
    expect(page.locator('#live-feeds')).to_contain_text('current interval')
    count = len(requests)
    page.clock.fast_forward(7201000)
    expect(page.locator('#live-feeds')).to_contain_text('stale interval')
    assert len(requests)==count, requests
    browser.close()
