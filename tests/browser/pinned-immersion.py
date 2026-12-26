"""Representative local replay: actual source tiles and actual renderer, not full
live service, complete island terrain or synthetic scenery. Bounded two-vector
and six pinned DEM tile source coverage; other DEM requests remain real provider
and may fail. No generated geometry/elevation is substituted for missing data.
"""
import base64,hashlib,json,math,os,re,struct,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
DATA=Path(os.environ.get('HUXLEY_IMMERSION_DATA','/tmp/huxley-immersion-source'))
VECTORS={'13595-7746.pbf':'612d800d7fdf4ca119f5fd3b83a904aefe96bb266615ab2fcc75e94c41dc02d8','13596-7746.pbf':'6b4071f71791ce2b03bd6efb14e89cca9ff23315b792461d7d762c6481c644dd'}
DEM={'12-3398-1936.png':'04caa154337e3b518b53ca01e7861bebc663e9e9d10552e4b7c7216d463bc8dc','14-13595-7746.png':'dfdeefd4fba72014d369e9a29a0d9e2fefa0442cd96845f7f8e2e2a96a5ce6fe','15-27190-15492.png':'e535a785990ecd1bcbd58a9af6af32ee46055c5cfce386acd4d50405ac4cbb67','15-27190-15493.png':'d7f80e130297cb70661132a5695e32ede4e87a9f182d58c20d616f2458feaa5f','15-27191-15492.png':'d74400d7230e2db290d8355e17a89d5c8c469b52b411cb9a65f17379f3b0699b','15-27191-15493.png':'4b6c346d3d6308b85a36dac2b433f254213cc1e1845ae1a78632bac1b6640b86'}
for name,sha in {**VECTORS,**DEM}.items():assert hashlib.sha256((DATA/name).read_bytes()).hexdigest()==sha,name
# The exact vector coverage is two adjacent z14 tiles. The style is deliberately
# minimal (no network glyph/sprite dependency), but uses actual source geometry,
# app's normal extrusions/materials/terrain/shadows/imagery and travel controls.
def bounds(x,y,z):
 n=2**z;return [x/n*360-180,math.degrees(math.atan(math.sinh(math.pi*(1-2*(y+1)/n)))),(x+1)/n*360-180,math.degrees(math.atan(math.sinh(math.pi*(1-2*y/n))))]
a,b=bounds(13595,7746,14),bounds(13596,7746,14)
STYLE={'version':8,'sources':{'openmaptiles':{'type':'vector','tiles':['https://huxley-immersion-source.local/{z}/{x}/{y}.pbf'],'maxzoom':14,'bounds':[a[0],a[1],b[2],a[3]]}},'layers':[
 {'id':'background','type':'background','paint':{'background-color':'#777d6e'}},
 {'id':'landcover','source':'openmaptiles','source-layer':'landcover','type':'fill','paint':{'fill-color':'#6d835b'}},
 {'id':'water','source':'openmaptiles','source-layer':'water','type':'fill','paint':{'fill-color':'#9ebdff'}},
 {'id':'building','source':'openmaptiles','source-layer':'building','type':'fill','paint':{'fill-color':'#b2ab99'}},
 {'id':'road_minor','source':'openmaptiles','source-layer':'transportation','type':'line','paint':{'line-color':'#d9d4c8','line-width':3}}]}
served_vector=set();served_dem=set();other_dem=set();errors=[];stages=[];poses={};shots={};started=time.monotonic()
receipt={'kind':'bounded actual source replay / minimal style; pinned PPC vector and primary DEM snapshots; remaining DEM provider live, no generated scenery','source_vector_sha256':VECTORS,'source_dem_sha256':DEM,'poses':poses,'screenshots':shots,'stages':stages,'native_performance_claim':False}
def checkpoint(stage):
 stages.append({'name':stage,'elapsed_ms':round((time.monotonic()-started)*1000)})
 receipt.update(vector_tiles=sorted(served_vector),dem_tiles=sorted(served_dem),live_dem_paths=sorted(other_dem),errors=errors.copy())
 Path('pinned-immersion-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n');print(stage,stages[-1],flush=True)
def vector(r):
 z,x,y=map(int,re.search(r'/(\d+)/(\d+)/(\d+)\.pbf$',r.request.url).groups());name=f'{x}-{y}.pbf'
 if z==14 and name in VECTORS:served_vector.add(name);r.fulfill(body=(DATA/name).read_bytes(),content_type='application/x-protobuf',headers={'access-control-allow-origin':'*'})
 else:r.fulfill(status=404,headers={'access-control-allow-origin':'*'})
def terrain(r):
 z,x,y=map(int,re.search(r'/(\d+)/(\d+)/(\d+)\.png$',r.request.url).groups());name=f'{z}-{x}-{y}.png'
 if name in DEM:served_dem.add(name);r.fulfill(body=(DATA/name).read_bytes(),content_type='image/png',headers={'access-control-allow-origin':'*'})
 else:r.continue_()
def haversine(p,q):
 a,b,c,d=map(math.radians,[p['subjectLat'],p['subjectLng'],q['subjectLat'],q['subjectLng']]);h=math.sin((c-a)/2)**2+math.cos(a)*math.cos(c)*math.sin((d-b)/2)**2;return 6371008.8*2*math.asin(min(1,math.sqrt(h)))
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1024,'height':640},device_scale_factor=1)
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda entry:errors.append('console: '+entry.text) if entry.type=='error' and 'Uncaught' in entry.text else None)
 def response(r):
  m=re.search(r'/terrarium/(\d+)/(\d+)/(\d+)\.png',r.url)
  if m and r.status==200:
   name='-'.join(m.groups())+'.png'
   if name not in DEM:other_dem.add(name)
 page.on('response',response)
 page.route('https://tiles.openfreemap.org/styles/liberty',lambda r:r.fulfill(json=STYLE,headers={'access-control-allow-origin':'*'}))
 page.route('https://huxley-immersion-source.local/**',vector)
 page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',terrain)
 page.route('https://api.open-meteo.com/**',lambda r:r.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
 page.goto(os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/'),wait_until='domcontentloaded',timeout=45000)
 expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=60000);checkpoint('ready')
 clip=page.locator('canvas.maplibregl-canvas').bounding_box();assert clip
 clip={k:round(v) for k,v in clip.items()};assert clip['width']>500 and clip['height']>400
 page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).evaluate('(b)=>{b.dataset.place="118.7384,9.7392,17";b.click();}')
 page.locator('#sun-date').evaluate('(e)=>{e.value="2026-12-25T08:30";e.dispatchEvent(new Event("change"));}')
 expect(page.locator('#elevation')).to_have_text(re.compile(r'^≈ -?\d+ m$'),timeout=30000);checkpoint('local DEM probe')
 assert '12-3398-1936.png' in served_dem
 def mode(value):page.locator('[data-mode="'+value+'"]').evaluate('(b)=>b.click()')
 def snapshot(label,mode_value,person):
  try:
   page.wait_for_function('([m,p])=>{const e=document.querySelector("#travel-readout");return e?.textContent.includes(m)&&e.textContent.includes(p)&&Number.isFinite(Number(e.dataset.cameraAgl))}',arg=[mode_value,person],timeout=50000)
  except Exception:
   receipt['failure_details']=page.evaluate("""()=>Object.fromEntries(['travel-status','travel-readout','map-status','map-layer-warning','survey-status','elevation'].map(id=>[id,{text:document.getElementById(id)?.textContent,dataset:{...document.getElementById(id)?.dataset}}]))""")
   checkpoint(label+' pose failed');print(json.dumps(receipt['failure_details']),flush=True);raise
  r=page.locator('#travel-readout').evaluate('(e)=>Object.fromEntries(Object.entries(e.dataset).map(([k,v])=>[k,Number(v)]))');assert abs(r['actualPitch']-r['targetPitch'])<1,r
  assert a[0]<r['subjectLng']<b[2] and a[1]<r['subjectLat']<a[3],r
  poses[label]=r;checkpoint(label+' pose');return r
 def capture(name):
  cdp=page.context.new_cdp_session(page)
  # Browser screenshot helper waits for fonts/layout; CDP directly captures
  # actual visible framebuffer at already measured fixed bounds.
  raw=base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'png','clip':{**clip,'scale':1},'fromSurface':True,'captureBeyondViewport':False})['data'])
  assert raw[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',raw[16:24])==(clip['width'],clip['height']),name
  from importlib.machinery import SourceFileLoader
  helper=SourceFileLoader('visual_sampler','tests/browser/visual-qualification.py').load_module()
  _,pixels=helper.sampled_pixels(raw);assert len(set(pixels))>=20,(name,len(set(pixels)))
  shots[name]={'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest(),'central_distinct_colors':len(set(pixels))};Path('pinned-immersion-'+name+'.png').write_bytes(raw);checkpoint(name+' screenshot')
 mode('walk');walk=snapshot('walk','walk','First person');assert .5<walk['cameraAgl']<4,walk
 assert '13595-7746.pbf' in served_vector and '14-13595-7746.png' in served_dem
 checkpoint('source support verified');capture('street')
 # UI keyboard actions, no private map state. Programmatic dispatch avoids
 # actionability delays in software-rendered page; actual UI listeners execute.
 def perspective(v):page.locator('#travel-perspective').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("change"));}',v)
 perspective('third');third=snapshot('third','walk','Third person');assert 2.5<third['cameraAgl']<7,third
 perspective('first');first=snapshot('restored','walk','First person');assert .5<first['cameraAgl']<4,first
 mode('drive');drive=snapshot('drive','drive','First person');assert 1<drive['cameraAgl']<5,drive
 mode('fly');fly=snapshot('flight','fly','First person');assert 180<fly['cameraAgl']<350,fly
 # Key-driven virtual motion on the same actual loaded data; require a real
 # change in subject location, not a test-injected camera transform.
 page.locator('[data-key="w"]').evaluate('(e)=>e.focus()');page.keyboard.down('w')
 try:page.wait_for_function('(v)=>{const e=document.querySelector("#travel-readout");return Math.abs(Number(e.dataset.subjectLat)-v.subjectLat)+Math.abs(Number(e.dataset.subjectLng)-v.subjectLng)>.00001}',arg=fly,timeout=10000)
 finally:page.keyboard.up('w')
 moved=snapshot('flight_moved','fly','First person');assert haversine(fly,moved)>1,(fly,moved)
 capture('flight');assert len(served_vector)>=1 and served_dem and not errors,(served_vector,served_dem,errors)
 checkpoint('qualified');browser.close()
checkpoint('browser closed')
