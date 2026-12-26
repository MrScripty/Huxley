import gzip,json,os,hashlib,struct,zlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
source=Path(__file__).with_name('building-material.py').read_text()
exec(source[source.index('def png_rgb_rows('):source.index('with sync_playwright()')])
STYLE={'version':8,'transition':{'duration':0,'delay':0},'sources':{'openmaptiles':{'type':'vector','tiles':['https://huxley-supplement-fixture.local/{z}/{x}/{y}.pbf'],'maxzoom':14}},'layers':[{'id':'background','type':'background','paint':{'background-color':'#536652'}},{'id':'building','type':'fill','source':'openmaptiles','source-layer':'building','paint':{'fill-color':'#b2ab99'}}]}
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1280,'height':850})
 errors=[];loaded=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('response',lambda r:loaded.append(r) if r.url.endswith('/data/ppc-supplemental-footprints.geojson.gz') else None)
 page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json=STYLE,headers={'access-control-allow-origin':'*'}))
 fixtures=Path(__file__).parents[1]/'fixtures'
 tile_hashes={'13595-7746':'50ee389740ee25e0c745dda9a04a60e2285ddfe284e37b33068ddc5d0b46f33f','13596-7746':'92b703ee399d89fb50a0c4e7a2d84c56e95afb9aabb3cc60f8bff83015bd5c03'}
 served=[]
 def tile(route):
  parts=route.request.url.split('/')
  coords=parts[-2]+'-'+parts[-1].split('.')[0]
  payload=b''
  if parts[-3]=='14' and coords in tile_hashes:
   payload=(fixtures/('ppc-building-only-'+coords+'.pbf')).read_bytes()
   assert hashlib.sha256(payload).hexdigest()==tile_hashes[coords]
   served.append(coords)
  route.fulfill(body=payload,content_type='application/x-protobuf',headers={'access-control-allow-origin':'*'})
 page.route('https://huxley-supplement-fixture.local/**',tile)
 page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
 page.goto(os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/'))
 expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=45000)
 # Isolate building geometry, not unrelated async raster/vegetation sources.
 for layer in ['terrain','canopy','landcover','sentinel-regional','sentinel-detail','drone-texture','building-ground-shadows']:
  page.locator('#'+layer).uncheck()
 page.locator('#sun-date').fill('2026-12-26T11:00');page.locator('#sun-date').dispatch_event('change')
 page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
 for _ in range(3):page.get_by_role('button',name='Zoom in').click();page.wait_for_timeout(400)
 toggle=page.locator('#supplemental-footprints'); volume=page.locator('#supplemental-volumes')
 expect(toggle).not_to_be_checked();expect(volume).to_be_disabled()
 page.wait_for_timeout(1200);assert not loaded
 assert served,'Actual pinned OSM building fixture not requested'
 box=page.locator('canvas.maplibregl-canvas').bounding_box();assert box
 # Require a stable render, not a single frame after a guessed upload delay.
 # Each phase uses the same actual pinned vector tile source and camera.
 def stable_frame(label):
  previous=None;steady=0
  page.wait_for_timeout(800)
  for _ in range(30):
   frame=page.screenshot(clip=box,animations='disabled')
   steady=steady+1 if previous is not None and changed(previous,frame)<.001 else 0
   if steady>=3:return frame
   previous=frame;page.wait_for_timeout(300)
  raise AssertionError(label+' did not settle')
 before=stable_frame('provider')
 # Verify the pinned provider fixture actually renders native 3D buildings.
 # Turning only provider volumes off must alter the same camera's building scene.
 page.locator('#buildings').uncheck()
 no_provider_volumes=stable_frame('native buildings off')
 assert changed(before,no_provider_volumes)>.001,'Provider volume fixture did not render'
 page.locator('#buildings').check()
 baseline=stable_frame('native buildings restored')
 assert changed(before,baseline)<.01,changed(before,baseline)
 before=baseline
 toggle.check()
 expect(page.locator('#supplemental-status')).to_contain_text('1,857 source candidate footprints',timeout=30000)
 assert len(loaded)==1 and loaded[0].status==200
 assert hashlib.sha256(loaded[0].body()).hexdigest()=='b77d3a032bdf0b762818fccc8ffdfb33c3600addb989447b3efe79cc462aefc4'
 assert len(json.loads(gzip.decompress(loaded[0].body()))['features'])==1857
 expect(page.locator('#buildings')).to_be_checked()
 outline=stable_frame('outline');Path('browser-supplemental-outline.png').write_bytes(outline)
 delta=changed(before,outline);assert delta>.005,delta
 volume.check()
 expect(page.locator('#supplemental-status')).to_contain_text('uniform 4 m volumes (not measured heights)')
 volumes=stable_frame('volumes');Path('browser-supplemental-volume.png').write_bytes(volumes)
 difference=changed(outline,volumes);assert difference>.005,difference
 toggle.uncheck()
 expect(page.locator('#supplemental-status')).to_contain_text('off (default)')
 expect(page.locator('#buildings')).to_be_checked();assert len(loaded)==1
 off=stable_frame('restored provider');assert changed(volumes,off)>.005
 # Restore the same actual OSM source rendering; no baseline geometry mutation.
 Path('browser-supplemental-provider.png').write_bytes(before)
 Path('browser-supplemental-restored.png').write_bytes(off)
 assert changed(before,off)<.01,changed(before,off)
 Path('supplemental-footprints-evidence.json').write_text(json.dumps({'actualPinnedOsmTilesServed':sorted(set(served)),'outlineChangedFraction':delta,'volumeChangedFraction':difference,'providerRestoredDifference':changed(before,off),'candidateCount':1857,'assetSha256':'b77d3a032bdf0b762818fccc8ffdfb33c3600addb989447b3efe79cc462aefc4'},indent=2))
 assert not errors,errors
 print('actual 1857 packaged footprints, outline delta',delta,'volume delta',difference)
 browser.close()
