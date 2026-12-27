"""Actual source pixels, fixed mainland camera. Baseline ignores display mask by serving
the same source WebP and forcing mask fetch failure. Candidate uses exact mask.
No live third-party provider is needed for this source-based comparison.
"""
import base64,hashlib,json,os,re,gzip,struct,zlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
source=Path(__file__).with_name('sentinel-regional-live.py').read_text()
exec(source[source.index('def png_rgb_rows'):source.index('def expected_receipt')])
repo=Path(__file__).resolve().parents[2]
receipt=json.loads((repo/'docs/regional-water-edge-receipt.json').read_text())
expect_meta={r['id']:r for r in receipt['rows'] if r['changed']}
assets=repo/'src/sentinel-regional-assets'
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1280,'height':850})
 page.add_init_script("""(()=>{const original=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);window.edgeBlobSizes={};window.edgeBlobRevoked=[];URL.createObjectURL=b=>{const url=original(b);if(b.type==='image/webp')window.edgeBlobSizes[url]=b.size;return url};URL.revokeObjectURL=url=>{if(url in window.edgeBlobSizes)window.edgeBlobRevoked.push(url);revoke(url)}})()""")
 errors=[];seen={}
 page.on('pageerror',lambda e:errors.append(str(e)))
 style={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#678fa8'}}]}
 page.route('https://tiles.openfreemap.org/styles/liberty',lambda r:r.fulfill(json=style,headers={'access-control-allow-origin':'*'}))
 page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda r:r.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
 def record(r):
  if '/data/regional-water-edge/' in r.url and r.status==200:seen[Path(r.url).name.split('.')[0]]=r
 page.on('response',record)
 page.route('**/data/regional-water-edge/*.alpha',lambda r:r.fulfill(status=503))
 page.goto(os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/'))
 expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=60000)
 for id in ['terrain','canopy','drone-texture','sentinel-detail','landcover','buildings','worldcover']:
  box=page.locator('#'+id)
  if box.count() and box.is_enabled() and box.is_checked():box.uncheck()
 page.locator('#sun-date').fill('2026-12-26T12:00')
 page.locator('.places').get_by_role('button',name='Island extent',exact=True).click()
 regional=page.locator('#sentinel-regional')
 layout=get_fixed_canvas_layout(page,page.locator('canvas.maplibregl-canvas'))
 page.wait_for_timeout(2500)
 # Fixed source-backed imagery, original alpha. Then all-source fixed comparison.
 baseline=capture_canvas(page,layout);Path('regional-water-edge-before.png').write_bytes(baseline)
 regional.uncheck();page.wait_for_timeout(300)
 page.unroute('**/data/regional-water-edge/*.alpha');regional.check()
 expect(page.locator('#sentinel-regional-note')).to_contain_text('2021')
 page.wait_for_function(f'Object.keys(window.edgeBlobSizes).length=={len(expect_meta)}',timeout=60000)
 page.wait_for_timeout(1200)
 assert set(seen)==set(expect_meta),(set(seen),set(expect_meta))
 # Decode the actual Blob displayed by the runtime, not a duplicate of its parser.
 for id,r in seen.items():
  meta=expect_meta[id];original=re.search(r'base64,([A-Za-z0-9+/=]+)',(assets/(id+'.ts')).read_text())[1]
  packed=base64.b64encode((repo/'public/data/regional-water-edge'/f'{id}.bin.gz').read_bytes()).decode()
  result=page.evaluate("""async ([image,packed,width,height,expected])=>{
    const source=await(await fetch('data:image/webp;base64,'+image)).blob();
    const compressed=await(await fetch('data:application/gzip;base64,'+packed)).blob();
    const mask=new Uint8Array(await new Response(compressed.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(x=>x.toString(16).padStart(2,'0')).join('');
    let display;
    for(const u of Object.keys(window.edgeBlobSizes)){const blob=await(await fetch(u)).blob();if(await hex(await blob.arrayBuffer())===expected){display=blob;break}}
    if(!display)throw Error('Actual displayed image digest missing');
    const decode=async blob=>{const bitmap=await createImageBitmap(blob),canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
      const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);const a=ctx.getImageData(0,0,width,height).data;bitmap.close();return a};
    const a=await decode(source),b=await decode(display);
    let changed=0,protectedChanged=0,wrongAlpha=0;
    for(let i=0;i<mask.length;i++){
      const j=4*i;const adjusted=Math.round(a[j+3]*mask[i]/255);
      if(adjusted!==a[j+3])changed++;
      if(b[j+3]!==adjusted)wrongAlpha++;
      if(mask[i]===255&&[0,1,2,3].some(k=>a[j+k]!==b[j+k]))protectedChanged++;
    }
    return {maskSHA:await hex(mask),changed,protectedChanged,wrongAlpha};
  }""",[original,packed,meta['width'],meta['height'],meta['displaySHA256']])
  assert result=={'maskSHA':meta['maskSHA256'],'changed':meta['changed'],'protectedChanged':0,'wrongAlpha':0},(id,result)
 after=capture_canvas(page,layout);Path('regional-water-edge-after.png').write_bytes(after)
 w,h,bpp,a=png_rgb_rows(baseline);w2,h2,bpp2,b=png_rgb_rows(after);assert (w,h,bpp)==(w2,h2,bpp2)
 # The hard-edge mask is a small offshore subset, so compare full viewport, not a
 # global blur/detail metric. Confirm a visible nonzero but bounded change.
 changes=0
 for y in range(h):
  for x in range(w):
   if max(abs(a[y][x*bpp+k]-b[y][x*bpp+k]) for k in range(3))>=15:changes+=1
 assert changes>40 and changes/(w*h)<.05,(changes,w,h)
 assert not errors,errors
 report={'camera':'Island extent fixed without navigation between images','changedPixelsRGB15':changes,'totalPixels':w*h,'replacementAlphaBytes':sum(len(r.body()) for r in seen.values()),'sourceQualifiedBoundaryAlphaReduction':1-receipt['totals']['cutoffAlphaSum']/(255*receipt['totals']['cutoffSamples'])}
 sizes=page.evaluate('Object.values(window.edgeBlobSizes)');assert len(sizes)==len(expect_meta),(sizes,len(expect_meta))
 report['visibleWebpBytes']=sum(sizes);report['largestWebpBytes']=max(sizes)
 report['largestDecodedImageBytes']=max(t['width']*t['height']*4 for t in expect_meta.values())
 regional.uncheck();page.wait_for_timeout(500)
 assert page.evaluate('window.edgeBlobRevoked.length')==len(sizes)
 # Replay one same-size tampered mask; only exact intact masks may produce URLs.
 target='N09E118'
 def tampered(route):
  raw=bytearray((repo/'public/data/regional-water-edge'/f'{target}.alpha').read_bytes());raw[0]^=255
  route.fulfill(body=bytes(raw),content_type='application/octet-stream')
 page.route('**/data/regional-water-edge/N09E118.alpha',tampered)
 regional.check();page.wait_for_function(f'Object.keys(window.edgeBlobSizes).length=={2*len(expect_meta)-1}',timeout=60000)
 now=page.evaluate('Object.values(window.edgeBlobSizes)');assert len(now)-len(sizes)==len(expect_meta)-1,(len(now),len(sizes))
 report['tamperedSameLengthFallback']=True
 regional.uncheck();page.wait_for_timeout(500)
 assert page.evaluate('window.edgeBlobRevoked.length')==len(now)
 assert not errors,errors
 print(report,flush=True);Path('regional-water-edge-evidence.json').write_text(json.dumps(report,indent=2))
 browser.close()
