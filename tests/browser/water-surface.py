"""Actual OpenFreeMap coastal geometry, pinned source tile; controlled constant DEM
and genuine bundled Sentinel imagery. Same-camera ripple-only comparison verifies
that masked local water shading exists and never changes outside known ocean.
Not a live water/terrain accuracy or hydrodynamic validation.
"""
import base64,hashlib,json,os,re,struct,zlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
TILES=Path(os.getenv('HUXLEY_WATER_FIXTURE','/tmp/huxley-water-fixture'))
DIGESTS={'13595-7746.pbf':'612d800d7fdf4ca119f5fd3b83a904aefe96bb266615ab2fcc75e94c41dc02d8','13596-7746.pbf':'6b4071f71791ce2b03bd6efb14e89cca9ff23315b792461d7d762c6481c644dd'}
for x,h in DIGESTS.items():assert hashlib.sha256((TILES/x).read_bytes()).hexdigest()==h,x
style={'version':8,'sources':{'openmaptiles':{'type':'vector','tiles':['https://huxley-water-fixture.local/{z}/{x}/{y}.pbf'],'maxzoom':14}},'layers':[
 {'id':'background','type':'background','paint':{'background-color':'#e2dfc8'}},
 {'id':'water','type':'fill','source':'openmaptiles','source-layer':'water','paint':{'fill-color':'#9ebdff'}}]}
served=set()
def vect(r):
 z,x,y=map(int,re.search(r'/(\d+)/(\d+)/(\d+)\.pbf$',r.request.url).groups());name=f'{x}-{y}.pbf';valid=z==14 and name in DIGESTS
 if valid:served.add(name)
 r.fulfill(body=(TILES/name).read_bytes() if valid else b'',content_type='application/x-protobuf',headers={'access-control-allow-origin':'*'})
def flat_png():
 def chunk(k,v):return struct.pack('>I',len(v))+k+v+struct.pack('>I',zlib.crc32(k+v)&0xffffffff)
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,6,0,0,0))+chunk(b'IDAT',zlib.compress((b'\x00'+bytes((128,0,0,255))*256)*256))+chunk(b'IEND',b'')
def samples(data):
 pos=8;raw=b''
 while pos+12<=len(data):
  n=struct.unpack('>I',data[pos:pos+4])[0];k=data[pos+4:pos+8];b=data[pos+8:pos+8+n];pos+=n+12
  if k==b'IHDR':w,h,d,c,*_=struct.unpack('>IIBBBBB',b)
  if k==b'IDAT':raw+=b
 assert d==8 and c in (2,6);channels=3 if c==2 else 4;stride=w*channels;raw=zlib.decompress(raw);prior=bytearray(stride);out=[]
 for y in range(h):
  at=y*(stride+1);mode=raw[at];row=bytearray(raw[at+1:at+1+stride]);assert mode<=4
  for i,v in enumerate(row):
   a=row[i-channels] if i>=channels else 0;b=prior[i];c=prior[i-channels] if i>=channels else 0;p=a+b-c;da,db,dc=abs(p-a),abs(p-b),abs(p-c)
   row[i]=(v+[0,a,b,(a+b)//2,a if da<=db and da<=dc else b if db<=dc else c][mode])&255
  if y%3==0 and h//5<y<4*h//5:
   out.extend(tuple(row[x*channels:x*channels+3]) for x in range(w//8,7*w//8,3))
  prior=row
 return out
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('HUXLEY_CHROMIUM') or None,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1024,'height':760},device_scale_factor=1)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('https://tiles.openfreemap.org/styles/liberty',lambda r:r.fulfill(json=style,headers={'access-control-allow-origin':'*'}))
 page.route('https://huxley-water-fixture.local/**',vect)
 page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda r:r.fulfill(body=flat_png(),content_type='image/png',headers={'access-control-allow-origin':'*'}))
 page.route('https://api.open-meteo.com/**',lambda r:r.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
 page.goto(os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/'),wait_until='domcontentloaded',timeout=45000)
 expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=60000)
 can=page.locator('canvas.maplibregl-canvas');bounds=can.bounding_box(timeout=15000);assert bounds
 clip={k:round(v) for k,v in bounds.items()};assert clip['width']>=300 and clip['height']>=240
 # Reuse ordinary place button mechanism with a test-only coastal coordinate
 # on the actual source tile, not a new asserted settlement location.
 page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).evaluate('(b)=>{b.dataset.place="118.732,9.735,16.5";b.click();}')
 def toggle(name,yes):page.locator('#'+name).evaluate('(e,v)=>{e.checked=v;e.dispatchEvent(new Event("change"));}',yes)
 toggle('canopy',False);toggle('building-ground-shadows',False)
 page.locator('#sun-date').evaluate('(e)=>{e.value="2026-12-25T08:30";e.dispatchEvent(new Event("change"));}')
 box=page.locator('#water-ripples');expect(box).to_be_checked()
 expect(can).to_have_attribute('data-water-surface-state','active',timeout=60000);page.wait_for_timeout(1000)
 status=can.evaluate('(e)=>({...e.dataset})');assert 1<=int(status['waterSurfacePolygons'])<=512,status
 assert float(status['waterSurfaceMilliseconds'])<1500,status
 assert '13595-7746.pbf' in served,served
 cdp=page.context.new_cdp_session(page)
 def capture(name):
  raw=base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'png','clip':{**clip,'scale':1},'fromSurface':True,'captureBeyondViewport':False})['data']);Path('browser-water-ripples-'+name+'.png').write_bytes(raw);return samples(raw)
 with_photo=capture('photo-enabled');toggle('water-ripples',False);expect(can).to_have_attribute('data-water-surface-state','disabled',timeout=10000);page.wait_for_timeout(500);without_photo=capture('photo-disabled')
 assert len(with_photo)==len(without_photo)
 photo_fraction=sum(max(abs(a-b) for a,b in zip(x,y))>10 for x,y in zip(with_photo,without_photo))/len(with_photo)
 # The untextured fixture uses native water fill and background with distinct
 # RGB. Both are known geometry; exclude antialiased coast and UI pixels.
 for name in ('sentinel-detail','sentinel-regional'):toggle(name,False)
 page.wait_for_timeout(700);plain=capture('mask-disabled');toggle('water-ripples',True);expect(can).to_have_attribute('data-water-surface-state','active',timeout=10000);page.wait_for_timeout(500);ripple=capture('mask-enabled')
 assert len(plain)==len(ripple)
 water=[i for i,p in enumerate(plain) if p[2]-p[0]>40 and p[1]<140 and p[0]<50]
 land=[i for i,p in enumerate(plain) if p[0]>180 and p[1]>180 and p[2]>150]
 delta=[max(abs(a-b) for a,b in zip(x,y)) for x,y in zip(ripple,plain)]
 wet=sum(delta[i]>10 for i in water)/max(1,len(water));dry=sum(delta[i]>10 for i in land)/max(1,len(land))
 receipt={'source':'OpenFreeMap 20261220_080001_pt ODbL; same two source tiles as building-height pilot; no synthetic water','tile_sha256':{k:DIGESTS[k] for k in sorted(served)},'controlled_surface':'constant zero DEM; historical Sentinel source photo separate from native-color mask proof','solar_date':'2026-12-25T08:30 Philippine time','center':[118.732,9.735],'status':status,'photo_changed_fraction':photo_fraction,'native_water_samples':len(water),'native_land_samples':len(land),'native_water_changed_fraction':wet,'native_land_changed_fraction':dry}
 print(receipt,flush=True);Path('browser-water-ripples-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
 assert len(water)>100 and len(land)>100,receipt
 assert photo_fraction>.012 and wet>.05 and dry<.025,receipt
 # Terrain and night are semantic guards, not water/terrain simulation.
 toggle('terrain',False);expect(can).to_have_attribute('data-water-surface-state','outside-local-daylight-view',timeout=10000)
 toggle('terrain',True);expect(can).to_have_attribute('data-water-surface-state','active',timeout=10000)
 page.locator('#sun-date').evaluate('(e)=>{e.value="2026-12-25T01:00";e.dispatchEvent(new Event("change"));}')
 expect(can).to_have_attribute('data-water-surface-state','outside-local-daylight-view',timeout=10000)
 assert not errors,errors;browser.close()
