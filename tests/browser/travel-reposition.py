"""Virtual start and rotation recovery via actual mounted UI in a controlled map.
Synthetic road, water, DEM and building geometry; no geographic/physical claim.
"""
import math,os,re,struct,zlib,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
source=Path(__file__).with_name('immersive-camera.py').read_text()
helpers=source[source.index('def flat_png'):source.index('with sync_playwright() as p:')]
# Short isolated synthetic road makes endpoint recovery deterministic.
helpers=helpers.replace('(118.7387,9.7381),(118.7387,9.7403)','(118.7387,9.73915),(118.7387,9.73925)')
exec(helpers)
def subject(h):return (float(h.get_attribute('data-subject-lng')),float(h.get_attribute('data-subject-lat')))
def bearing(h):return float(h.get_attribute('data-travel-bearing'))
def distance(a,b):return math.hypot((a[0]-b[0])*109500,(a[1]-b[1])*111195)
def delta(a,b):return abs((a-b+180)%360-180)
def point_probe(page):return (float(page.locator('#lng').inner_text()[:-1]),float(page.locator('#lat').inner_text()[:-1]))
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1280,'height':850});errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('https://tiles.openfreemap.org/styles/liberty',lambda r:r.fulfill(json=fixture_style,headers={'access-control-allow-origin':'*'}))
 page.route('https://huxley-fixture.local/**',lambda r:r.fulfill(body=fixture_tile(r.request.url),content_type='application/x-protobuf',headers={'access-control-allow-origin':'*'}))
 page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda r:r.fulfill(body=flat_png(),content_type='image/png',headers={'access-control-allow-origin':'*'}))
 page.goto(os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/'))
 expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=60000)
 # Reduce unrelated visual workload, retain synthetic vectors and flat DEM.
 for id in ['canopy','sentinel-regional','sentinel-detail']:
  box=page.locator('#'+id)
  if box.count() and box.is_checked():box.uncheck()
 page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
 hud=page.locator('#travel-readout');status=page.locator('#travel-status');start=page.locator('#travel-start-here')
 expect(start).not_to_be_visible()
 page.get_by_role('button',name='Walk',exact=True).click()
 expect(hud).to_contain_text('walk',timeout=60000)
 initial=subject(hud);assert distance(initial,point_probe(page))>20
 canvas=page.locator('canvas.maplibregl-canvas');box=canvas.bounding_box();assert box
 # Click an actual map framebuffer point, rather than private map or probe mutation.
 canvas.click(position={'x':box['width']*.52,'y':box['height']*.60})
 probe=point_probe(page);assert distance(probe,initial)>1
 assert distance(subject(hud),initial)<.1,(probe,initial,subject(hud))
 expect(start).to_have_text('Start walk here');start.click()
 expect(hud).to_contain_text('walk',timeout=60000);walk=subject(hud)
 assert abs(walk[0]-118.7387)<.00002 and distance(walk,probe)<120
 assert point_probe(page)==probe
 page.get_by_role('button',name='Drive',exact=True).click()
 expect(start).to_have_text('Start drive here');expect(hud).to_contain_text('drive',timeout=60000)
 start.click();expect(hud).to_contain_text('drive',timeout=60000)
 drive=subject(hud);assert abs(drive[0]-118.7387)<.00002 and distance(drive,probe)<60
 assert point_probe(page)==probe
 # Explicit reposition far from the finite mapped road must refuse; ordinary
 # probing leaves the existing virtual driver stationary. Zoom out manually,
 # then sample visible map points (not private map state) until one qualifies.
 # Switch to overview to inspect broadly; then use a known far mapped viewport.
 page.get_by_role('button',name='Overview',exact=True).click()
 page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
 def road_distance(probe):
  return distance(probe,(118.7387,max(9.73915,min(9.73925,probe[1]))))
 def click_probe(predicate):
  for x,y in [(.15,.65),(.8,.6),(.10,.35),(.8,.35),(.25,.5),(.70,.5),(.50,.7),(.50,.2)]:
   page.mouse.click(box['x']+box['width']*x,box['y']+box['height']*y)
   q=point_probe(page)
   if predicate(q):return q
  raise AssertionError('No visible qualifying controlled probe')
 far=click_probe(lambda q:road_distance(q)>80)
 # Overview selection doesn't move the map; drive defaults to camera target,
 # then explicit start uses the separate far probe.
 page.get_by_role('button',name='Drive',exact=True).click();expect(hud).to_contain_text('drive',timeout=60000)
 start.click();expect(status).to_contain_text('No eligible mapped road within 60 m',timeout=60000)
 expect(hud).not_to_have_attribute('data-subject-lng',re.compile('.+'))
 assert point_probe(page)==far
 # Return the visible map toward the known fixture road using the existing
 # map place navigation, then select and explicitly resume from a qualifying
 # probe. The failed old anchor is not resurrected.
 page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
 expect(hud).to_contain_text('drive',timeout=60000)
 recovery_probe=point_probe(page)
 assert road_distance(recovery_probe)<60
 start.click();expect(hud).to_contain_text('drive',timeout=60000)
 drive=subject(hud);assert road_distance(drive)<3
 assert point_probe(page)==recovery_probe
 probe=recovery_probe
 # Turn while continually holding forward, including the perpendicular/no-road
 # heading. The old code can stop turning when graph translation refuses.
 page.locator('#travel-start-here').evaluate('(e)=>e.blur()')
 # Hold W alone until the finite road is exhausted. At the actual blocked
 # endpoint the previous implementation drops both translation and rotation.
 page.keyboard.down('w')
 try:expect(status).to_contain_text('road network edge',timeout=45000)
 finally:page.keyboard.up('w')
 old=bearing(hud);edge=subject(hud)
 page.keyboard.down('e');page.keyboard.down('w')
 try:
  page.wait_for_function('(old)=>{const v=Number(document.querySelector("#travel-readout").dataset.travelBearing);return Math.abs(((v-old+540)%360)-180)>30}',arg=old,timeout=45000)
 finally:page.keyboard.up('w');page.keyboard.up('e')
 new=bearing(hud);turned=subject(hud);assert delta(old,new)>30,(old,new)
 assert distance(edge,turned)<1.5,(edge,turned)
 assert abs(turned[0]-118.7387)<.000025
 page.get_by_role('button',name='Fly',exact=True).click();expect(hud).to_contain_text('fly',timeout=60000)
 # Flight is not snapped to roads; existing probe remains the requested start.
 expect(start).to_have_text('Start flight here');start.click();expect(hud).to_contain_text('fly',timeout=60000)
 flew=subject(hud);assert distance(flew,probe)<1.1,(flew,probe)
 assert point_probe(page)==probe
 page.get_by_role('button',name='Overview',exact=True).click();expect(start).not_to_be_visible()
 assert not errors,errors
 report={'kind':'controlled map/DEM; actual browser and keyboard','initialWalk':initial,'inspectedProbe':probe,'walkReposition':walk,'driveReposition':drive,'farRefusedProbe':far,'recoveryProbe':recovery_probe,'driveEdge':edge,'driveTurned':turned,'turnDegrees':delta(old,new),'flightReposition':flew,'probeUnchanged':True}
 print(report,flush=True);Path('browser-travel-reposition-evidence.json').write_text(json.dumps(report,indent=2))
 page.screenshot(path='browser-travel-reposition.png')
 browser.close()
