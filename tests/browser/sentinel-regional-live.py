"""Actual Huxley regional imagery render qualification; no routes are mocked.
Image payloads are locally hosted, source-derived 2021 Sentinel-2; underlying
OpenFreeMap vector geography is requested from the real public provider.
Test 2D imagery distinctly from the separate 3D DEM qualification.
"""
import base64
import hashlib
import json
import os
import re
import struct
import time
import zlib
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

def png_rgb_rows(blob):
    """Read screenshot PNG scans (RGB/RGBA 8-bit); no extra package."""
    assert blob[:8] == b'\x89PNG\r\n\x1a\n'
    chunks=[];cursor=8
    while cursor+12<=len(blob):
        size=struct.unpack('>I',blob[cursor:cursor+4])[0]
        kind=blob[cursor+4:cursor+8];body=blob[cursor+8:cursor+8+size]
        if kind==b'IHDR':w,h,depth,color,*_=struct.unpack('>IIBBBBB',body)
        if kind==b'IDAT':chunks.append(body)
        cursor+=12+size
    assert depth==8 and color in (2,6)
    bpp=3 if color==2 else 4
    data=zlib.decompress(b''.join(chunks));stride=w*bpp;previous=bytearray(stride)
    rows=[]
    for y in range(h):
        i=y*(stride+1);kind=data[i];row=bytearray(data[i+1:i+stride+1])
        for j,v in enumerate(row):
            a=row[j-bpp] if j>=bpp else 0;b=previous[j];c=previous[j-bpp] if j>=bpp else 0
            if kind==1:q=a
            elif kind==2:q=b
            elif kind==3:q=(a+b)//2
            elif kind==4:
                p=a+b-c;pa,pb,pc=abs(p-a),abs(p-b),abs(p-c)
                q=a if pa<=pb and pa<=pc else b if pb<=pc else c
            else:
                assert kind==0;q=0
            row[j]=(v+q)&255
        rows.append(row);previous=row
    return w,h,bpp,rows

def get_fixed_canvas_layout(page,canvas):
    # Capture the real DOM layout once, while the overview has connected and
    # before switching into the expensive high-detail perspective.
    layout=canvas.evaluate("""canvas => {
      const r=canvas.getBoundingClientRect(), map=document.querySelector('#map');
      const m=map?.getBoundingClientRect();
      return {count:document.querySelectorAll('canvas.maplibregl-canvas').length,
        clip:{x:r.x,y:r.y,width:r.width,height:r.height},
        map:m&&{x:m.x,y:m.y,width:m.width,height:m.height},
        viewport:{width:window.innerWidth,height:window.innerHeight},
        backing:{width:canvas.width,height:canvas.height},
        state:document.querySelector('#map-status')?.textContent};
    }""",timeout=15000)
    bounds=layout['clip']
    assert layout['count']==1 and layout['map'] is not None, layout
    assert bounds['width']>=320 and bounds['height']>=240, layout
    assert all(abs(bounds[k]-layout['map'][k])<=1 for k in ('x','y','width','height')),layout
    assert page.viewport_size==layout['viewport'],layout
    assert bounds['x']>=0 and bounds['y']>=0,layout
    assert bounds['x']+bounds['width']<=layout['viewport']['width']+0.01,layout
    assert bounds['y']+bounds['height']<=layout['viewport']['height']+0.01,layout
    return layout

def capture_canvas(page,layout):
    """Use the verified fixed desktop canvas rectangle for actual page pixels.
    No second locator/element protocol round trip during 3D tile rendering.
    """
    assert page.viewport_size==layout['viewport'],'Viewport changed during test'
    bounds=layout['clip']
    blob=page.screenshot(clip=bounds,timeout=30000,scale='css')
    assert blob[:8] == b'\x89PNG\r\n\x1a\n' and blob[12:16] == b'IHDR'
    width,height=struct.unpack('>II',blob[16:24])
    assert abs(width-bounds['width'])<=1 and abs(height-bounds['height'])<=1,(bounds,width,height)
    return blob

def central_pixels(blob):
    w,h,bpp,rows=png_rgb_rows(blob)
    return [tuple(rows[y][x*bpp:x*bpp+3]) for y in range(h//4,3*h//4,9) for x in range(w//4,3*w//4,9)]

def changed_fraction(a,b):
    assert len(a)==len(b)
    # Ignore tiny antialias differences; require RGB changes large enough to see.
    return sum(max(abs(x-y) for x,y in zip(p,q))>=20 for p,q in zip(a,b))/len(a)

def expected_receipt(asset_id):
    # The exact bytes are pinned by the committed data receipt, not by a
    # freshly computed checksum of an arbitrary downloaded payload.
    path=Path(__file__).resolve().parents[2]/'src/sentinel-regional-images.ts'
    line=next(l for l in path.read_text().splitlines() if l.startswith('{"id":"'+asset_id+'"'))
    return json.loads(line.split(',"image":')[0]+'}')

TOWNS=[
 ('Brooke’s Point',"Brooke's Point",8.7737,117.8361,'N08E117'),
 ('Puerto Princesa','Puerto Princesa',9.7392,118.7384,'N09E118'),
 ('El Nido','El Nido',11.1795,119.3913,'N11E119')
]
report={'kind':'actual-regional-sentinel-browser','image_dataset':'ESA WorldCover RGBNIR 2021 v200',
        'render_mode':'Terrain and buildings disabled deliberately for 2D imagery; not 3D proof.',
        'towns':[],'provider_responses':[],'local_asset_receipts':[],'page_errors':[]}
out=Path('sentinel-regional-live-evidence.json')
def checkpoint(stage):
    report['stage']=stage
    out.write_text(json.dumps(report,indent=2)+'\n')

os.environ['PW_TEST_SCREENSHOT_NO_FONTS_READY']='1'
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    page.set_default_timeout(30000)
    responses={}
    preview=os.getenv('HUXLEY_PREVIEW_URL','http://127.0.0.1:4173/')
    preview_host=urlparse(preview).netloc
    page.on('pageerror',lambda err:report['page_errors'].append(str(err)))
    def on_response(r):
        u=urlparse(r.url)
        if u.hostname and u.hostname.endswith('openfreemap.org'):
            report['provider_responses'].append({'host':u.hostname,'path':u.path,'status':r.status,'type':r.headers.get('content-type','')})
        match=re.search(r'/assets/(N\d{2}E\d{3})-[^/]+\.js$',u.path)
        if u.netloc==preview_host and match:
            responses[match.group(1)]=r
    page.on('response',on_response)
    try:
        page.goto(preview)
        expect(page.locator('#map-status')).to_contain_text('Map connected',timeout=90000)
        layout=get_fixed_canvas_layout(page,page.locator('canvas.maplibregl-canvas'))
        report['canvas_layout']=layout
        # Reduce 3D GPU workload: this is explicitly the 2D image test.
        page.locator('#terrain').uncheck();page.locator('#buildings').uncheck()
        regional=page.locator('#sentinel-regional')
        # Terrain texture is now enabled by default; isolate legacy 2D on/off comparison.
        expect(regional).to_be_checked()
        regional.uncheck();page.locator('#sentinel-detail').uncheck()
        page.wait_for_timeout(1500)
        for index,(label,button,lat,lng,asset) in enumerate(TOWNS):
            checkpoint('navigate '+label)
            page.locator('.places').get_by_role('button',name=button,exact=True).click()
            expect(page.locator('#lat')).to_have_text(f'{lat:.5f}°')
            expect(page.locator('#lng')).to_have_text(f'{lng:.5f}°')
            page.wait_for_timeout(1400)
            baseline=capture_canvas(page,layout)
            pixels_off=central_pixels(baseline)
            Path(f'sentinel-regional-live-{index+1}-off.png').write_bytes(baseline)
            expect(regional).not_to_be_checked()
            # Initial default viewport may have already loaded all regional modules.
            # Dedicated fixture verifies default entry and disabled fallback.
            meta=expected_receipt(asset)
            west,south,east,north=meta['bounds']
            assert west<=lng<=east and south<=lat<=north,meta
            checkpoint('enable '+label)
            regional.check()
            expect(page.locator('#sentinel-regional-note')).to_contain_text('2021')
            deadline=time.monotonic()+25
            while asset not in responses and time.monotonic()<deadline:page.wait_for_timeout(200)
            assert asset in responses, f'Missing real lazy chunk {asset}'
            response=responses[asset]
            assert response.status==200, response.status
            match=re.search(rb'data:image/webp;base64,([A-Za-z0-9+/=]+)',response.body())
            assert match, f'Not source-derived WebP {response.url}'
            payload=base64.b64decode(match.group(1),validate=True)
            digest=hashlib.sha256(payload).hexdigest()
            assert len(payload)==meta['bytes'] and digest==meta['sha256'], asset
            report['local_asset_receipts'].append({'tile':asset,'url':response.url,'status':response.status,'bytes':len(payload),'sha256':digest,'bounds':meta['bounds']})
            # Bounded screenshot sampling allows the local image to decode and
            # reach the actual map framebuffer; no synthetic or DOM image capture.
            differences=[]
            for _ in range(3):
                page.wait_for_timeout(1200)
                on=capture_canvas(page,layout)
                pixels_on=central_pixels(on)
                change=changed_fraction(pixels_off,pixels_on);differences.append(change)
                if change>=.05:break
            assert change>=.05, (asset,differences)
            filename=f'sentinel-regional-live-{index+1}.png'
            Path(filename).write_bytes(on)
            regional.uncheck()
            page.wait_for_timeout(1000)
            restored=capture_canvas(page,layout)
            off_change=changed_fraction(pixels_on,central_pixels(restored))
            # The reverse switch must also visibly remove the image.
            assert off_change>=.05,(asset,off_change)
            report['towns'].append({'town':label,'selected':[lat,lng],'expected_tile':asset,
               'overlay_on_color_change_fraction':change,'overlay_off_color_change_fraction':off_change,
               'screenshot':filename,'screenshot_sha256':hashlib.sha256(on).hexdigest()})
            checkpoint('qualified '+label)
        # Actual mainland extent view with all overlapping imagery windows.
        page.locator('.places').get_by_role('button',name='Island extent',exact=True).click()
        page.wait_for_timeout(1000)
        overview_off=central_pixels(capture_canvas(page,layout))
        regional.check()
        deadline=time.monotonic()+30
        while len(responses)<8 and time.monotonic()<deadline:page.wait_for_timeout(250)
        assert len(responses)==8, sorted(responses)
        all_receipts=[]
        for asset,response in sorted(responses.items()):
            meta=expected_receipt(asset);assert response.status==200
            match=re.search(rb'data:image/webp;base64,([A-Za-z0-9+/=]+)',response.body())
            assert match,asset
            payload=base64.b64decode(match.group(1),validate=True)
            digest=hashlib.sha256(payload).hexdigest()
            assert len(payload)==meta['bytes'] and digest==meta['sha256'],asset
            all_receipts.append({'tile':asset,'status':response.status,'bytes':len(payload),'sha256':digest,'bounds':meta['bounds']})
        report['all_local_asset_receipts']=all_receipts
        page.wait_for_timeout(1600)
        overview=capture_canvas(page,layout)
        overview_change=changed_fraction(overview_off,central_pixels(overview))
        assert overview_change>=.03,overview_change
        report['overview_color_change_fraction']=overview_change
        Path('sentinel-regional-live-mainland.png').write_bytes(overview)
        report['overview_sha256']=hashlib.sha256(overview).hexdigest()
        report['loaded_tile_ids']=sorted(responses)
        assert any(r['status']==200 and ('vector-tile' in r['type'] or 'protobuf' in r['type']) for r in report['provider_responses'])
        assert not report['page_errors'],report['page_errors']
        checkpoint('qualified all mainland views')
    except Exception as error:
        report['error']=str(error);checkpoint('failed '+report.get('stage','startup'));raise
    finally:
        browser.close()
