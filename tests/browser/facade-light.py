"""Paired same-pose daytime illumination evidence: pinned actual PPC vector and
primary DEM, other DEM provider live, minimal style. Not surveyed façade colors,
photorealism, physical radiometry or native performance.
"""
import base64,hashlib,json,math,os,re,struct,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
DATA=Path(os.environ.get('HUXLEY_IMMERSION_DATA','/tmp/huxley-immersion-source'))
VECTORS={'13595-7746.pbf':'612d800d7fdf4ca119f5fd3b83a904aefe96bb266615ab2fcc75e94c41dc02d8','13596-7746.pbf':'6b4071f71791ce2b03bd6efb14e89cca9ff23315b792461d7d762c6481c644dd'}
DEM={'12-3398-1936.png':'04caa154337e3b518b53ca01e7861bebc663e9e9d10552e4b7c7216d463bc8dc','14-13595-7746.png':'dfdeefd4fba72014d369e9a29a0d9e2fefa0442cd96845f7f8e2e2a96a5ce6fe','15-27190-15492.png':'e535a785990ecd1bcbd58a9af6af32ee46055c5cfce386acd4d50405ac4cbb67','15-27190-15493.png':'d7f80e130297cb70661132a5695e32ede4e87a9f182d58c20d616f2458feaa5f','15-27191-15492.png':'d74400d7230e2db290d8355e17a89d5c8c469b52b411cb9a65f17379f3b0699b','15-27191-15493.png':'4b6c346d3d6308b85a36dac2b433f254213cc1e1845ae1a78632bac1b6640b86'}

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
served_vector=set(); served_dem=set(); other_dem=set(); errors=[]
def vector(r):
 z,x,y=map(int,re.search(r'/(\d+)/(\d+)/(\d+)\.pbf$',r.request.url).groups());name=f'{x}-{y}.pbf'
 if z==14 and name in VECTORS:served_vector.add(name);r.fulfill(body=(DATA/name).read_bytes(),content_type='application/x-protobuf',headers={'access-control-allow-origin':'*'})
 else:r.fulfill(status=404,headers={'access-control-allow-origin':'*'})
def terrain(r):
 z,x,y=map(int,re.search(r'/(\d+)/(\d+)/(\d+)\.png$',r.request.url).groups());name=f'{z}-{x}-{y}.png'
 if name in DEM:served_dem.add(name);r.fulfill(body=(DATA/name).read_bytes(),content_type='image/png',headers={'access-control-allow-origin':'*'})
 else:r.continue_()

from statistics import median
from importlib.machinery import SourceFileLoader
helper=SourceFileLoader('visual_sampler','tests/browser/visual-qualification.py').load_module()
OUT=Path(os.environ.get('HUXLEY_FACADE_OUT','facade-evidence'))
OUT.mkdir(exist_ok=True)
def luma(p):return .2126*p[0]+.7152*p[1]+.0722*p[2]
def region(blob,rect):
 w,h,bpp,rows=helper.read_png(blob)
 left,top,right,bottom=rect
 return [tuple(rows[y][x*bpp:x*bpp+3]) for y in range(round(h*top),round(h*bottom)) for x in range(round(w*left),round(w*right))]
def compare():
 a=json.loads((OUT/'baseline.json').read_text()); b=json.loads((OUT/'candidate.json').read_text())
 assert a['pose']==b['pose'] and a['solar']==b['solar'],(a,b)
 assert set(a['vector_tiles'])==set(b['vector_tiles']) and set(a['dem_tiles'])==set(b['dem_tiles']), (a,b)
 x,y=[(OUT/(v+'.png')).read_bytes() for v in ['baseline','candidate']]
 # Fixed region defined from the already archived independent 178868d street
 # image. Near-dark baseline pixels identify the unlit mapped façade band.
 wall=(.04,.13,.82,.26); sky=(.42,.02,.58,.07); road=(.46,.44,.54,.62); brightwall=(.93,.08,.98,.25)
 a1,b1=region(x,wall),region(y,wall);ids=[i for i,p in enumerate(a1) if luma(p)<32]
 assert len(ids)>len(a1)*.65,len(ids)/len(a1)
 before=median(luma(a1[i]) for i in ids); after=median(luma(b1[i]) for i in ids)
 dark_before=sum(luma(a1[i])<32 for i in ids)/len(ids);dark_after=sum(luma(b1[i])<32 for i in ids)/len(ids)
 def control(rect):
  j,k=region(x,rect),region(y,rect)
  return median(max(abs(c-d) for c,d in zip(u,v)) for u,v in zip(j,k))
 highlight=median(map(luma,region(y,brightwall)))
 receipt={'pose':a['pose'],'solar':a['solar'],'same_source':True,'baseline_dark_region_median':before,'candidate_dark_region_median':after,'baseline_dark_fraction':dark_before,'candidate_dark_fraction':dark_after,'candidate_sunlit_wall_median':highlight,'sky_median_channel_delta':control(sky),'road_median_channel_delta':control(road)}
 (OUT/'comparison.json').write_text(json.dumps(receipt,indent=2)+'\n');print(receipt,flush=True)
 assert after-before>20 and dark_after<.2,receipt
 assert highlight-after>20 and receipt['sky_median_channel_delta']<3 and receipt['road_median_channel_delta']<3,receipt

if os.getenv('HUXLEY_FACADE_VARIANT')=='compare':
 compare();raise SystemExit(0)
variant=os.environ['HUXLEY_FACADE_VARIANT']
assert variant in ['baseline','candidate']
for name,sha in {**VECTORS,**DEM}.items():assert hashlib.sha256((DATA/name).read_bytes()).hexdigest()==sha,name
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1024,'height':640},device_scale_factor=1)
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('https://tiles.openfreemap.org/styles/liberty',lambda r:r.fulfill(json=STYLE,headers={'access-control-allow-origin':'*'}))
 page.route('https://huxley-immersion-source.local/**',vector)
 page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',terrain)
 page.route('https://api.open-meteo.com/**',lambda r:r.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
 page.goto(os.environ['HUXLEY_BROWSER_URL'],wait_until='domcontentloaded',timeout=45000)
 expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=60000)
 clip=page.locator('canvas.maplibregl-canvas').bounding_box();assert clip
 clip={k:round(v) for k,v in clip.items()};assert clip['width']==684 and clip['height']==576,clip
 page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).evaluate('(b)=>{b.dataset.place="118.7384,9.7392,17";b.click();}')
 page.locator('#sun-date').evaluate('(e)=>{e.value="2026-12-25T08:30";e.dispatchEvent(new Event("change"));}')
 expect(page.locator('#elevation')).to_have_text(re.compile(r'^≈ -?\d+ m$'),timeout=30000)
 page.locator('[data-mode="walk"]').evaluate('(b)=>b.click()')
 page.wait_for_function('()=>{const e=document.querySelector("#travel-readout");return e?.textContent.includes("walk")&&e.textContent.includes("First person")&&Number.isFinite(Number(e.dataset.cameraAgl))}',timeout=50000)
 pose=page.locator('#travel-readout').evaluate('(e)=>Object.fromEntries(Object.entries(e.dataset).map(([k,v])=>[k,Number(v)]))')
 assert abs(pose['cameraAgl']-1.7)<.01 and abs(pose['actualPitch']-82)<.01,pose
 assert abs(pose['subjectLat']-9.739050090113196)<.0000001 and abs(pose['subjectLng']-118.73833343242805)<.0000001,pose
 # Round below one millimeter to compare repeatable numeric camera poses.
 pose={k:round(v,8) for k,v in pose.items()}
 solar={k:page.locator('#'+k).text_content() for k in ['sun-elev','sun-az']}
 assert '13595-7746.pbf' in served_vector and '14-13595-7746.png' in served_dem
 cdp=page.context.new_cdp_session(page)
 raw=base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'png','clip':{**clip,'scale':1},'fromSurface':True,'captureBeyondViewport':False})['data'])
 assert struct.unpack('>II',raw[16:24])==(clip['width'],clip['height'])
 (OUT/(variant+'.png')).write_bytes(raw)
 (OUT/(variant+'.json')).write_text(json.dumps({'pose':pose,'solar':solar,'vector_tiles':sorted(served_vector),'dem_tiles':sorted(served_dem),'sha256':hashlib.sha256(raw).hexdigest(),'errors':errors},indent=2)+'\n')
 assert not errors,errors
 browser.close()
