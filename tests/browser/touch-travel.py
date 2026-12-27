"""Touch-only controlled browser gameplay; real UI and renderer, synthetic map/DEM.
No claim of physical Android or surveyed scene.
"""
import math,os,re,struct,zlib,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
source=Path(__file__).with_name('immersive-camera.py').read_text()
exec(source[source.index('def flat_png'):source.index('with sync_playwright() as p:')])
def intersect(a,b):return min(a['x']+a['width'],b['x']+b['width'])>max(a['x'],b['x']) and min(a['y']+a['height'],b['y']+b['height'])>max(a['y'],b['y'])
def center(b):return (round(b['x']+b['width']/2),round(b['y']+b['height']/2))
def subject(h):return (float(h.get_attribute('data-subject-lng')),float(h.get_attribute('data-subject-lat')))
def distance(a,b):return math.hypot((a[0]-b[0])*109500,(a[1]-b[1])*111195)
def probe(page):return (float(page.locator('#lng').inner_text()[:-1]),float(page.locator('#lat').inner_text()[:-1]))
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,device_scale_factor=1)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('https://tiles.openfreemap.org/styles/liberty',lambda r:r.fulfill(json=fixture_style,headers={'access-control-allow-origin':'*'}))
 page.route('https://huxley-fixture.local/**',lambda r:r.fulfill(body=fixture_tile(r.request.url),content_type='application/x-protobuf',headers={'access-control-allow-origin':'*'}))
 page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda r:r.fulfill(body=flat_png(),content_type='image/png',headers={'access-control-allow-origin':'*'}))
 page.goto(os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/'))
 expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=60000)
 for id in ['canopy','sentinel-regional','sentinel-detail']:
  box=page.locator('#'+id)
  if box.count() and box.is_checked():box.tap()
 # Actual touch place selection from the normal sidebar.
 page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).tap()
 page.evaluate('window.scrollTo(0,0)')
 dock=page.locator('.mobile-movement-dock');start=page.locator('#travel-start-here');hud=page.locator('#travel-readout')
 expect(start).not_to_be_visible()
 page.get_by_role('button',name='Fly',exact=True).tap();expect(hud).to_contain_text('fly',timeout=60000)
 expect(dock.locator('#travel-start-here')).to_have_text('Start flight here')
 assert page.locator('#travel-start-here').count()==1
 db=dock.bounding_box();sb=start.bounding_box();hr=hud.bounding_box();mb=page.locator('#map').bounding_box()
 assert min(sb['width'],sb['height'])>=44 and not intersect(db,hr),(db,hr,sb)
 assert mb['x']<=sb['x'] and sb['x']+sb['width']<=mb['x']+mb['width'] and mb['y']<=sb['y'] and sb['y']+sb['height']<=mb['y']+mb['height'],(mb,sb)
 assert sb['y']>=0 and sb['y']+sb['height']<=844
 for selector in ['.maplibregl-ctrl-bottom-right','.maplibregl-ctrl-bottom-left']:
  cb=page.locator(selector).bounding_box()
  if cb and cb['width'] and cb['height']:assert not intersect(db,cb) and not intersect(hr,cb),(db,hr,cb)
 # A real touch point in unobstructed canvas, before explicit start.
 before=subject(hud);page.touchscreen.tap(round(mb['x']+mb['width']*.73),round(mb['y']+mb['height']*.25))
 selected=probe(page);assert distance(before,selected)>1,(before,selected)
 assert distance(subject(hud),before)<.1
 start.tap();expect(hud).to_contain_text('fly',timeout=60000)
 moved=subject(hud);assert distance(moved,selected)<1.2,(moved,selected)
 assert probe(page)==selected
 # CDP real touchscreen hold (not JS event synthesis) and release.
 cdp=page.context.new_cdp_session(page)
 forward=dock.get_by_role('button',name='Move forward',exact=True)
 x,y=center(forward.bounding_box());cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':0}]})
 try:page.wait_for_function('(old)=>{let d=document.querySelector("#travel-readout").dataset;return Math.abs(Number(d.subjectLng)-old[0])+Math.abs(Number(d.subjectLat)-old[1])>.00001}',arg=list(moved),timeout=30000)
 finally:cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
 held=subject(hud);page.wait_for_timeout(500);settled=subject(hud);page.wait_for_timeout(400)
 assert distance(held,moved)>1 and distance(settled,subject(hud))<.1
 assert probe(page)==selected
 page.screenshot(path='browser-touch-travel.png')
 # Change viewport and ensure exact same action and pad recover desktop anchors.
 page.set_viewport_size({'width':1280,'height':850})
 expect(dock).not_to_be_visible();expect(page.locator('aside #travel-start-here')).to_have_count(1);expect(page.locator('aside .pad')).to_have_count(1)
 page.set_viewport_size({'width':390,'height':844});expect(dock.locator('#travel-start-here')).to_have_count(1);expect(dock.locator('.pad')).to_have_count(1)
 page.get_by_role('button',name='Overview',exact=True).tap();expect(start).not_to_be_visible()
 assert not errors,errors
 out={'kind':'portrait emulated browser touch, controlled terrain','dock':db,'start':sb,'readout':hr,'map':mb,'prior':before,'selected':selected,'restarted':moved,'afterHeld':held,'settled':settled,'desktopRestored':True}
 print(out,flush=True);Path('browser-touch-travel-evidence.json').write_text(json.dumps(out,indent=2))
 browser.close()
