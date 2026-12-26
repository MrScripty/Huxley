"""One actual-source visual capture. No fixtures, generated images or retries.

Both revisions run the same public UI inputs in isolated Chromium processes.
Use direct CDP PNG capture to avoid Playwright locator/font waits after the
expensive terrain pose; parent workflow bounds each attempt independently.
This is a visual comparison, not survey or realism certification.
"""
import argparse
import asyncio
import base64
import hashlib
import json
import re
import struct
import time
import zlib
from pathlib import Path
from urllib.parse import urlparse


SCENES = {
    'terrain': ('Puerto Princesa', 9.73920, 118.73840, 'overview', '2026-12-25T08:30'),
    'street': ('Puerto Princesa', 9.73920, 118.73840, 'walk', '2026-12-25T08:30'),
    'forest': ('El Nido', 11.17950, 119.39130, 'fly', '2026-12-25T15:00'),
}


def read_png(blob):
    """Decode actual RGB/RGBA PNG bytes to compare the map interior, stdlib only."""
    if blob[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('Capture is not PNG')
    parts, pos = [], 8
    while pos + 12 <= len(blob):
        size, = struct.unpack('>I', blob[pos:pos + 4])
        tag, data = blob[pos + 4:pos + 8], blob[pos + 8:pos + 8 + size]
        if tag == b'IHDR':
            width, height, depth, color, _, _, interlace = struct.unpack('>IIBBBBB', data)
        elif tag == b'IDAT':
            parts.append(data)
        pos += size + 12
    if depth != 8 or color not in (2, 6) or interlace:
        raise ValueError('Unexpected CDP PNG pixel format')
    bpp = 3 if color == 2 else 4
    stride = width * bpp
    scans = zlib.decompress(b''.join(parts))
    assert len(scans) == height * (stride + 1), 'Wrong PNG scan length'
    previous = bytearray(stride)
    rows = []
    for y in range(height):
        at = y * (stride + 1)
        kind = scans[at]
        row = bytearray(scans[at + 1:at + stride + 1])
        for j, value in enumerate(row):
            a = row[j - bpp] if j >= bpp else 0
            b = previous[j]
            c = previous[j - bpp] if j >= bpp else 0
            if kind == 0: predictor = 0
            elif kind == 1: predictor = a
            elif kind == 2: predictor = b
            elif kind == 3: predictor = (a + b) // 2
            elif kind == 4:
                p = a + b - c
                da, db, dc = abs(p - a), abs(p - b), abs(p - c)
                predictor = a if da <= db and da <= dc else b if db <= dc else c
            else: raise ValueError('Invalid PNG filter')
            row[j] = (value + predictor) & 255
        rows.append(row)
        previous = row
    return width, height, bpp, rows


def sampled_pixels(blob):
    width, height, bpp, rows = read_png(blob)
    pixels = [tuple(rows[y][x*bpp:x*bpp+3])
              for y in range(height//5, 4*height//5, 5)
              for x in range(width//5, 4*width//5, 5)]
    return (width, height), pixels


def compare(directory):
    """Quantify a difference, not whether the new rendering is better."""
    before = directory / 'baseline.png'
    after = directory / 'candidate.png'
    def load_receipt(variant):
        path=directory/(variant+'.json')
        return json.loads(path.read_text()) if path.exists() else {'status':'missing','scene':'unknown'}
    a, b = load_receipt('baseline'), load_receipt('candidate')
    receipt = {'scene': a['scene'], 'baseline': a.get('revision'), 'candidate': b.get('revision'),
               'same_probe': a.get('probe') == b.get('probe'),
               'same_solar_input': a.get('solar') == b.get('solar'),
               'capture_statuses': [a['status'], b['status']]}
    exact = bool(a.get('probe') and a.get('solar') and receipt['same_probe'] and receipt['same_solar_input'])
    if a['scene'] != 'terrain':
        # Public DOM receipt contains true camera coordinates/horizon pitch. This
        # ignores one metre of altitude/position numerical tolerance, not large
        # camera changes mistaken for a material upgrade.
        pa, pb = a.get('pose', {}), b.get('pose', {})
        receipt['pose_matches'] = bool(pa and pb) and all(
            abs(float(pa.get(k, float('inf')))-float(pb.get(k, -float('inf')))) <= eps
            for k, eps in [('cameraLat', 0.00001),('cameraLng', 0.00001),
                           ('cameraAgl',1.),('actualPitch',0.1),('subjectLat',0.00001),('subjectLng',0.00001)])
        exact = exact and receipt['pose_matches']
    # Check overlap of the actual delivered provider tile paths; distinct
    # dynamic network results are never represented as a fixed source replay.
    def sources(r):
        return {x['host']+x['path'] for x in r.get('providers', []) if x.get('status') == 200 and x.get('kind') in ('vector','dem')}
    sa, sb = sources(a), sources(b)
    receipt['shared_successful_provider_paths'] = len(sa & sb)
    receipt['shared_dem_paths'] = len({x['host']+x['path'] for x in a.get('providers',[]) if x['kind']=='dem' and x['status']==200} & {x['host']+x['path'] for x in b.get('providers',[]) if x['kind']=='dem' and x['status']==200})
    receipt['shared_vector_paths'] = len({x['host']+x['path'] for x in a.get('providers',[]) if x['kind']=='vector' and x['status']==200} & {x['host']+x['path'] for x in b.get('providers',[]) if x['kind']=='vector' and x['status']==200})
    receipt['baseline_only_provider_paths'] = len(sa - sb)
    receipt['candidate_only_provider_paths'] = len(sb - sa)
    receipt['source_bytes_identical_not_established'] = True
    def asset_hashes(r):
        return {x['name']:x.get('sha256') for x in r.get('imagery_assets',[])}
    receipt['baseline_imagery_assets']=asset_hashes(a)
    receipt['candidate_imagery_assets']=asset_hashes(b)
    if before.exists() and after.exists():
        da, xa = sampled_pixels(before.read_bytes())
        db, xb = sampled_pixels(after.read_bytes())
        receipt['same_dimensions'] = da == db
        if da == db:
            receipt['changed_sample_percent'] = round(100*sum(max(abs(x-y) for x,y in zip(p,q))>12 for p,q in zip(xa,xb))/len(xa),3)
            receipt['mean_rgb_absolute_delta'] = round(sum(sum(abs(x-y) for x,y in zip(p,q)) for p,q in zip(xa,xb))/(3*len(xa)),3)
        exact = exact and receipt['same_dimensions']
    else:
        exact = False
    receipt['matched_capture'] = bool(exact and receipt['shared_dem_paths'] and receipt['shared_vector_paths'] and a['status']=='captured' and b['status']=='captured')
    receipt['interpretation'] = 'Review the actual paired images; pixel change is not a realism or accuracy metric. Providers are live, not byte-replayed.'
    (directory/'comparison.json').write_text(json.dumps(receipt, indent=2)+'\n')
    print(json.dumps(receipt))
    if not receipt['matched_capture']:
        raise RuntimeError('No comparable actual-source capture pair; inspect staged receipts')


def provider_response(response):
    url = urlparse(response.url)
    host = url.hostname or ''
    content = response.headers.get('content-type','')
    if host.endswith('openfreemap.org'):
        kind = 'vector' if re.search(r'/\d+/\d+/\d+\.(pbf|mvt)$',url.path) or 'protobuf' in content or 'vector-tile' in content else 'style_or_glyph'
    elif host=='s3.amazonaws.com' and '/elevation-tiles-prod/terrarium/' in url.path:
        kind='dem'
    else:
        return None
    return {'kind':kind, 'host':host,'path':url.path,'status':response.status,
            'content_type':content,'etag':response.headers.get('etag'),'modified':response.headers.get('last-modified')}


async def capture(args):
    from playwright.async_api import async_playwright
    place, lat, lng, mode, solar = SCENES[args.scene]
    output = args.out
    output.mkdir(parents=True,exist_ok=True)
    receipt_file = output / (args.variant+'.json')
    screenshot_file = output / (args.variant+'.png')
    result = {'status':'incomplete','scene':args.scene,'variant':args.variant,
              'revision':args.revision,'providers':[],'errors':[],'imagery_assets':[],
              'viewport':{'width':1024,'height':640},
              'capture_method':'actual Chromium CDP Page.captureScreenshot, CSS map bounds, no DOM/font wait'}
    start=time.monotonic()
    def stage(message):
        result['stage']=message
        result['elapsed_seconds']=round(time.monotonic()-start,2)
        receipt_file.write_text(json.dumps(result,indent=2)+'\n')
        print(args.variant,args.scene,message,flush=True)
    def response(event):
        source=provider_response(event)
        if source and source not in result['providers']:
            result['providers'].append(source)
    stage('initializing')
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        page = await browser.new_page(viewport=result['viewport'],device_scale_factor=1)
        image_tasks=[]
        async def record_image(response):
            # Exact served source-derived module bytes, not external provider responses.
            # Existing regional image chunks are named by the originating tile.
            name=Path(urlparse(response.url).path).name
            if not re.match(r'(?:N\d{2}E\d{3}|sentinel-detail)[-\w]*\.js$',name):
                return
            try:
                body=await asyncio.wait_for(response.body(),timeout=6)
                result['imagery_assets'].append({'name':name,'status':response.status,'bytes':len(body),'sha256':hashlib.sha256(body).hexdigest()})
            except Exception as e:
                result['imagery_assets'].append({'name':name,'status':response.status,'error':str(e)})
        def on_response(event):
            response(event)
            if urlparse(event.url).netloc==urlparse(args.url).netloc:
                image_tasks.append(asyncio.create_task(record_image(event)))
        page.on('response',on_response)
        page.on('pageerror',lambda err:result['errors'].append(str(err)))
        try:
            await page.goto(args.url,wait_until='domcontentloaded',timeout=25000)
            await page.wait_for_function("document.querySelector('#map-status')?.textContent.includes('Map connected')",timeout=45000)
            stage('map connected')
            # DOM control dispatch uses the same public event handlers as clicking;
            # no private map mutation and no actionability protocol waits at a heavy pose.
            await page.locator('.places').get_by_role('button',name=place,exact=True).click(timeout=12000)
            await page.wait_for_function("""([lat,lng])=>{
               return document.querySelector('#lat')?.textContent===lat &&
                      document.querySelector('#lng')?.textContent===lng &&
                      /^≈ -?\\d+(?:\\.\\d+)? m$/.test(document.querySelector('#elevation')?.textContent||'');
            }""",arg=[f'{lat:.5f}°',f'{lng:.5f}°'],timeout=40000)
            await page.eval_on_selector('#sun-date',"""(element, value)=>{
               element.value=value; element.dispatchEvent(new Event('change',{bubbles:true}));
            }""",solar)
            result['probe'] = await page.evaluate("""()=>Object.fromEntries(['lat','lng','elevation'].map(k=>[k,document.querySelector('#'+k).textContent]))""")
            result['solar'] = await page.evaluate("""()=>({input:document.querySelector('#sun-date').value,elevation:document.querySelector('#sun-elev').textContent,azimuth:document.querySelector('#sun-az').textContent})""")
            assert result['solar']['input']==solar
            layout = await page.locator('canvas.maplibregl-canvas').evaluate("""canvas=>{
               const r=canvas.getBoundingClientRect();
               return {x:r.x,y:r.y,width:r.width,height:r.height};
            }""")
            assert layout['width']>500 and layout['height']>400,layout
            result['clip']=layout
            stage('fixed destination and solar geometry')
            if mode!='overview':
                await page.eval_on_selector('[data-mode="'+mode+'"]','button=>button.click()')
                await page.wait_for_function("""mode=>{
                   const el=document.querySelector('#travel-readout');return el?.textContent.includes(mode)&&Number.isFinite(Number(el.dataset.cameraAgl))&&Number(el.dataset.cameraAgl)>0;
                }""",arg=mode,timeout=50000)
                result['pose']=await page.locator('#travel-readout').evaluate('el=>({...el.dataset})')
                assert abs(float(result['pose']['actualPitch'])-float(result['pose']['targetPitch']))<1
                stage('actual terrain-relative pose received')
            def has_source(kind):
                return any(r['kind']==kind and r['status']==200 for r in result['providers'])
            until=time.monotonic()+12
            while time.monotonic()<until and not (has_source('vector') and has_source('dem')):
                await asyncio.sleep(.25)
            assert has_source('vector') and has_source('dem'),'Actual vector and DEM successful responses required'
            # Candidate renderer receipts can be asynchronous. The forest
            # qualification requires positive actual generated geometry, not
            # merely a checked checkbox or a historic panel sample.
            if args.variant=='candidate' and args.scene=='forest':
                stage('actual providers confirmed; waiting for positive vegetation geometry')
                try:
                    await page.wait_for_function("""()=>{
                      const n=document.querySelector('#tree-note');
                      return Number(n?.dataset.treeCount)>0 && Number(n?.dataset.treeVertices)>0;
                    }""",timeout=18000)
                    result['positive_vegetation_geometry']=True
                except Exception as error:
                    result['positive_vegetation_geometry']=False
                    result['vegetation_geometry_failure']=str(error)
                    stage('vegetation geometry not proven; retaining actual screenshot if possible')
            result['scene_controls']=await page.evaluate("""()=>{
               const controls=['terrain','buildings','canopy','landcover','sentinel-regional','sentinel-detail'];
               const notes=['sun-note','tree-note','sentinel-regional-note','sentinel-detail-note'];
               return {controls:Object.fromEntries(controls.map(k=>[k,!!document.querySelector('#'+k)?.checked])),
                 notes:Object.fromEntries(notes.map(k=>{const e=document.querySelector('#'+k);return [k,{text:e?.textContent||'',dataset:e?{...e.dataset}:{}}]}))};
            }""")
            assert result['scene_controls']['controls']['terrain'],'Terrain must remain enabled'
            if args.variant=='candidate':
                c=result['scene_controls']['controls']
                assert c['buildings'] and c['landcover'] and c['canopy'] and c['sentinel-regional'] and c['sentinel-detail'],c
                assert '2021' in result['scene_controls']['notes']['sentinel-regional-note']['text']
                assert '2021' in result['scene_controls']['notes']['sentinel-detail-note']['text']
            await asyncio.sleep(1.5)
            stage('source and scene controls received; capturing map')
            cdp=await page.context.new_cdp_session(page)
            payload=await asyncio.wait_for(cdp.send('Page.captureScreenshot',{
                'format':'png','fromSurface':True,'captureBeyondViewport':False,
                'clip':{**layout,'scale':1},
            }),timeout=25)
            blob=base64.b64decode(payload['data'],validate=True)
            dimensions,pixels=sampled_pixels(blob)
            assert abs(dimensions[0]-layout['width'])<=1 and abs(dimensions[1]-layout['height'])<=1
            distinct=len(set(pixels))
            assert distinct>=20, f'Actual map frame contains only {distinct} distinct central sampled colors'
            screenshot_file.write_bytes(blob)
            result.update(screenshot={'sha256':hashlib.sha256(blob).hexdigest(),'width':dimensions[0],'height':dimensions[1],
                                      'central_distinct_colors':distinct},status='captured')
            stage('actual screenshot written')
            if result.get('positive_vegetation_geometry') is False:
                raise RuntimeError('Positive vegetation geometry did not qualify in this actual view')
            if result['errors']:
                result['status']='page-errors'
                raise RuntimeError('Page errors during capture')
        except Exception as e:
            # Partial evidence remains durable, before Playwright/browser shutdown.
            result['failure']=str(e)
            result['status']='failed'
            stage('capture failed')
            raise
        finally:
            await asyncio.wait_for(browser.close(),timeout=10)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--scene',choices=SCENES)
    parser.add_argument('--variant',choices=['baseline','candidate'])
    parser.add_argument('--revision')
    parser.add_argument('--url',default='http://127.0.0.1:4173/')
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--compare',action='store_true')
    args=parser.parse_args()
    if args.compare:
        compare(args.out)
    else:
        assert args.scene and args.variant and args.revision,'Capture requires scene, variant and exact revision'
        asyncio.run(capture(args))
