import os
from playwright.sync_api import sync_playwright,expect
BASE=os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('HUXLEY_CHROMIUM_BINARY') or None,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1280,'height':850})
 errors=[];remote=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.on('request',lambda r:remote.append(r.url) if 'drive.google.com' in r.url or 'ppcwater.gov.ph' in r.url else None)
 page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
 page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
 page.goto(BASE)
 section=page.locator('#ppcwd-service-history');expect(section).to_be_visible();section.locator('summary').click()
 expected=[('2025-12-31','58,841 / 58,841','53 / 66 (80.3%)','18.88%'),('2026-06-30','59,268 / 59,268','54 / 66 (81.8%)','18.88%'),('2026-09-30','60,055 / 60,055','54 / 66 (81.8%)','18.83%')]
 for date,connections,barangays,nrw in expected:
  row=section.locator('[data-month="'+date+'"]')
  expect(row.locator('td')).to_have_text([connections,barangays,nrw,'Not quantified (source: Y)'])
  expect(row.get_by_role('link',name=date)).to_have_attribute('href',__import__('re').compile(r'^https://drive.google.com/file/d/'))
 expect(section).to_contain_text('continuity percentage is not reported numerically and cannot be inferred')
 expect(section).to_contain_text('not geographic or household coverage')
 expect(section).to_contain_text('not outage time or physical leakage alone')
 assert not errors,errors
 assert not remote,remote
 section.screenshot(path='browser-ppcwd-service.png')
 browser.close()
