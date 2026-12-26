"""Actual source orthophoto bytes rendered over controlled pitched DEM; no terrain-accuracy claim."""
import ast,base64,hashlib,json,os,re,struct,zlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
src=Path(__file__).with_name('worldcover-100m.py'); definitions=ast.parse(src.read_text())
exec(compile(ast.Module(body=[n for n in definitions.body if isinstance(n,ast.FunctionDef) and n.name in ('rgb_samples','difference')],type_ignores=[]),str(src),'exec'))
def terrain():
 def chunk(n,v):return struct.pack('>I',len(v))+n+v+struct.pack('>I',zlib.crc32(n+v)&0xffffffff)
 raw=(b'\0'+bytes((128,25,0,255))*256)*256
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
SHA={'ppc': '2984eb0090c427513d8630553fb2ec4f1fcb92b931a7b464796dbf42fb72dd6a', 'corong-corong': '114c249e0fc3ffd16a7ad3d69a69efb3b0d569b5087e1b9855108f02b4158aaf', 'sabang': '86a9f3cbbd9f883f27209d4220f3fa9a8638ec1e62ad12d0a7b9772b57ce64d6', 'barotuan': 'b513a2b69b0382acc8a321fbcbfb7cc6b7c2c4053d8af5ac85d166276a8bb653', 'skatepark': '0f516ccc0ac62ca92c441be28ccb31d153d45fab331999bbae8c7f0ac7f2fe4c', 'san-miguel': '01ce2a8c72cd9251e5d83eb129ea05dc10ffa9b4a2bf8b82f193b05c50a14cc3'}
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1180,'height':820},device_scale_factor=1)
 errors=[];images={};dem=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 def response(r):
  if '/data/aerial/' in r.url and r.status==200:images[Path(r.url).stem]=r
  if '/terrarium/' in r.url and r.status==200:dem.append(r.url)
 page.on('response',response)
 style={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#65765b'}}]}
 page.route('https://tiles.openfreemap.org/styles/liberty',lambda r:r.fulfill(json=style,headers={'access-control-allow-origin':'*'}))
 page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda r:r.fulfill(body=terrain(),content_type='image/png',headers={'access-control-allow-origin':'*'}))
 page.goto(os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/'),wait_until='domcontentloaded')
 expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=60000)
 expect(page.locator('#drone-texture')).to_be_checked();expect(page.locator('#drone-texture-status')).to_contain_text('No local')
 assert not images,images
 canvas=page.locator('canvas.maplibregl-canvas');box=canvas.bounding_box(timeout=15000);assert box
 clip={k:round(v) for k,v in box.items()};cdp=page.context.new_cdp_session(page)
 def cap(name):
  r=cdp.send('Page.captureScreenshot',{'format':'png','clip':{**clip,'scale':1},'fromSurface':True,'captureBeyondViewport':False});b=base64.b64decode(r['data']);Path('drone-'+name+'.png').write_bytes(b);return b
 def toggle(on):page.locator('#drone-texture').evaluate('(x,v)=>{x.checked=v;x.dispatchEvent(new Event("change"));}',on)
 page.locator('#canopy').evaluate('(x)=>{x.checked=false;x.dispatchEvent(new Event("change"));}')
 page.locator('#sun-date').evaluate('(x)=>{x.value="2026-12-25T12:00";x.dispatchEvent(new Event("change"));}')
 evidence={}
 for id,label in [('ppc','Puerto Princesa drone sample'),('corong-corong','Corong Corong'),('sabang','Sabang wharf'),('barotuan','Barotuan'),('skatepark','Puerto Princesa skatepark'),('san-miguel','San Miguel, Linapacan')]:
  page.locator('#drone-place-'+id).evaluate('(x)=>x.click()');expect(page.locator('#drone-texture-status')).to_contain_text(re.compile(r'Photo texture available in view: .*'+re.escape(label)),timeout=60000)
  assert id in images and hashlib.sha256(images[id].body()).hexdigest()==SHA[id],images.keys()
  expect(page.locator('#terrain')).to_be_checked();page.wait_for_timeout(700);before=cap(id+'-source')
  toggle(False);expect(page.locator('#drone-texture-status')).to_contain_text('disabled');page.wait_for_timeout(500);after=cap(id+'-fallback')
  delta=difference(rgb_samples(before),rgb_samples(after));print(id,'actual-photo same-camera changed fraction',delta,flush=True);assert delta>=.03,delta
  evidence[id]={'assetSha256':SHA[id],'changedSampleFraction':delta}
  toggle(True);expect(page.locator('#drone-texture-status')).to_contain_text(re.compile(r'Photo texture available in view: .*'+re.escape(label)),timeout=30000)
 assert dem and not errors,(dem,errors)
 Path('drone-evidence.json').write_text(json.dumps({'controlledDemAndMap':True,'realBundledOamSource':evidence,'demResponses':len(dem),'errors':errors},indent=2)+'\n')
 browser.close()
