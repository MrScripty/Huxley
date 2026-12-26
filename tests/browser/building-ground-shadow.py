"""Real cached-source footprint volumes + controlled flat DEM, authentic bundled
imagery, identical camera/time. Tests visible local mask and lifecycle, not surveyed
cast shadows or real-terrain ray tracing. Network is limited to two pinned OSM
vector tiles provided by the test runner; defaults unavailable only outside fixture.
"""
import hashlib,json,os,re,struct,zlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

TILES=Path(os.getenv('HUXLEY_SHADOW_FIXTURE','/tmp/huxley-shadow-fixture'))
TILE_DIGESTS={'13595-7746.pbf':'612d800d7fdf4ca119f5fd3b83a904aefe96bb266615ab2fcc75e94c41dc02d8','13596-7746.pbf':'6b4071f71791ce2b03bd6efb14e89cca9ff23315b792461d7d762c6481c644dd'}
for name,digest in TILE_DIGESTS.items(): assert hashlib.sha256((TILES/name).read_bytes()).hexdigest()==digest,name
style={'version':8,'sources':{'openmaptiles':{'type':'vector','tiles':['https://huxley-ground-shadow-fixture.local/{z}/{x}/{y}.pbf'],'maxzoom':14}},'layers':[
{'id':'background','type':'background','paint':{'background-color':'#777d6e'}},
{'id':'building','source':'openmaptiles','source-layer':'building','type':'fill','paint':{'fill-color':'#b2ab99'}},
{'id':'road_minor','source':'openmaptiles','source-layer':'transportation','type':'line','paint':{'line-color':'#d9d4c8','line-width':3}},
{'id':'water','source':'openmaptiles','source-layer':'water','type':'fill','paint':{'fill-color':'#9ebdff'}}]}
served=set()
def route_vec(r):
 m=re.search(r'/(\d+)/(\d+)/(\d+)\.pbf$',r.request.url);z,x,y=map(int,m.groups());name=f'{x}-{y}.pbf'
 available=z==14 and name in TILE_DIGESTS
 if available:served.add(name)
 r.fulfill(body=(TILES/name).read_bytes() if available else b'',content_type='application/x-protobuf',headers={'access-control-allow-origin':'*'})
def png():
 def chunk(k,v):return struct.pack('>I',len(v))+k+v+struct.pack('>I',zlib.crc32(k+v)&0xffffffff)
 raw=(b'\x00'+bytes((128,25,0,255))*256)*256
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
def sampled(blob):
 # Decode pure 8-bit RGB(A) screenshot using stdlib only.
 from io import BytesIO
 at=8;data=b''
 while at+12<=len(blob):
  n=struct.unpack('>I',blob[at:at+4])[0];kind=blob[at+4:at+8];v=blob[at+8:at+8+n];at+=n+12
  if kind==b'IHDR':w,h,depth,color,*_=struct.unpack('>IIBBBBB',v)
  if kind==b'IDAT':data+=v
 assert depth==8 and color in (2,6)
 channels=3 if color==2 else 4;stride=w*channels;data=zlib.decompress(data);previous=bytearray(stride);out=[]
 for y in range(h):
  start=y*(stride+1);mode=data[start];row=bytearray(data[start+1:start+1+stride]);assert mode<=4
  for i,v in enumerate(row):
   a=row[i-channels] if i>=channels else 0;b=previous[i];c=previous[i-channels] if i>=channels else 0;p=a+b-c;da,db,dc=abs(p-a),abs(p-b),abs(p-c)
   predictor=[0,a,b,(a+b)//2,a if da<=db and da<=dc else b if db<=dc else c][mode]
   row[i]=(v+predictor)&255
  if y%3==0 and h//8<y<7*h//8:out.extend(tuple(row[x*channels:x*channels+3]) for x in range(w//8,7*w//8,3))
  previous=row
 return out
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('HUXLEY_CHROMIUM') or None,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1024,'height':720},device_scale_factor=1)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('https://tiles.openfreemap.org/styles/liberty',lambda r:r.fulfill(json=style,headers={'access-control-allow-origin':'*'}))
 page.route('https://huxley-ground-shadow-fixture.local/**',route_vec)
 page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda r:r.fulfill(body=png(),content_type='image/png',headers={'access-control-allow-origin':'*'}))
 page.route('https://api.open-meteo.com/**',lambda r:r.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
 page.goto(os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/'),wait_until='domcontentloaded',timeout=45000)
 expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=60000)
 can=page.locator('canvas.maplibregl-canvas');bounds=can.bounding_box(timeout=15000);assert bounds
 clip={k:round(v) for k,v in bounds.items()};assert clip['width']>=300 and clip['height']>=240
 # Select exact geographic point and time; synthetic terrain avoids per-run DEM variability. Keep true-color imagery enabled.
 page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
 # Use programmatic checkbox/inputs to avoid postrender scrolling changing the camera.
 page.locator('#canopy').evaluate('(x)=>{x.checked=false;x.dispatchEvent(new Event("change"));}')
 page.locator('#sun-date').evaluate('(x)=>{x.value="2026-12-25T08:30";x.dispatchEvent(new Event("change"));}')
 btn=page.locator('button.maplibregl-ctrl-zoom-in')
 for _ in range(3):btn.evaluate('(x)=>x.click()');page.wait_for_timeout(450)
 expect(can).to_have_attribute('data-shadow-state','active',timeout=60000)
 page.wait_for_timeout(1000)
 def state():return can.evaluate('(x)=>({...x.dataset})')
 status=state();print('active',status,'tile snapshots',sorted(served),flush=True)
 assert int(status['shadowPolygons'])>=10 and float(status['shadowMilliseconds'])<5000,status
 assert len(served)>0
 cdp=page.context.new_cdp_session(page)
 import base64
 def capture(name):
  image=cdp.send('Page.captureScreenshot',{'format':'png','clip':{**clip,'scale':1},'fromSurface':True,'captureBeyondViewport':False})
  raw=base64.b64decode(image['data']);Path('browser-ground-shadow-'+name+'.png').write_bytes(raw);return sampled(raw)
 before=capture('enabled')
 box=page.locator('#building-ground-shadows')
 box.evaluate('(x)=>{x.checked=false;x.dispatchEvent(new Event("change"));}')
 expect(can).to_have_attribute('data-shadow-state','disabled',timeout=10000);page.wait_for_timeout(700)
 after=capture('disabled');assert len(before)==len(after)
 changed=sum(sum(a)-sum(b)>18 for a,b in zip(after,before))/len(before)
 print('same-camera shadow darker fraction',changed,flush=True)
 receipt={'fixture':'pinned real OpenFreeMap Puerto Princesa ODbL footprint tiles, synthetic constant DEM, authentic bundled Sentinel image in both cases','tile_sha256':{k:TILE_DIGESTS[k] for k in sorted(served)},'solar_date':'2026-12-25T08:30 Philippine time','shadow_state':status,'pixel_count':len(before),'darkened_fraction':changed}
 Path('browser-ground-shadow-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
 assert changed>.003,receipt
 box.evaluate('(x)=>{x.checked=true;x.dispatchEvent(new Event("change"));}')
 expect(can).to_have_attribute('data-shadow-state','active',timeout=10000)
 # Default building toggle is independently authoritative; alternate pilot uses the same visibility transition.
 page.locator('#buildings').evaluate('(x)=>{x.checked=false;x.dispatchEvent(new Event("change"));}')
 expect(can).to_have_attribute('data-shadow-state','default-buildings-hidden',timeout=10000)
 expect(can).to_have_attribute('data-shadow-polygons','0',timeout=10000)
 page.locator('#buildings').evaluate('(x)=>{x.checked=true;x.dispatchEvent(new Event("change"));}')
 expect(can).to_have_attribute('data-shadow-state','active',timeout=10000)
 # Historical alternate and canopy-height guide are independent controls; provider-only shadows must be hidden in alternate mode.
 historical=page.locator('#historical-building-height')
 historical.evaluate('(x)=>{x.checked=true;x.dispatchEvent(new Event("change"));}')
 expect(page.locator('#historical-building-height-status')).to_contain_text('342 of 1380 candidate footprints qualified',timeout=30000)
 expect(can).to_have_attribute('data-shadow-state','default-buildings-hidden',timeout=10000)
 expect(can).to_have_attribute('data-shadow-polygons','0',timeout=10000)
 canopyguide=page.locator('#canopy-guide')
 expect(canopyguide).to_be_checked()
 canopyguide.evaluate('(x)=>{x.checked=false;x.dispatchEvent(new Event("change"));}')
 expect(historical).to_be_checked()
 expect(can).to_have_attribute('data-shadow-polygons','0',timeout=10000)
 canopyguide.evaluate('(x)=>{x.checked=true;x.dispatchEvent(new Event("change"));}')
 expect(canopyguide).to_be_checked()
 expect(historical).to_be_checked()
 page.locator('#historical-building-height-restore').evaluate('(x)=>x.click()')
 expect(historical).not_to_be_checked()
 expect(page.locator('#historical-building-height-status')).to_contain_text('Provider rendering heights (default)')
 expect(can).to_have_attribute('data-shadow-state','active',timeout=10000)
 page.locator('#sun-date').evaluate('(x)=>{x.value="2026-12-25T01:00";x.dispatchEvent(new Event("change"));}')
 expect(can).to_have_attribute('data-shadow-state','outside-default-daylight-view',timeout=10000)
 assert not errors,errors
 browser.close()
