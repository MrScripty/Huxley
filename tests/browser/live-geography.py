"""Opt-in geographic qualification against built Huxley, without provider mocks.
One ordinary public town and a nearby countryside view. Network and visual
observations are both required; provider failures cannot become passing evidence.
"""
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

def observed_colors(blob):
    w,h,bpp,rows=png_rgb_rows(blob)
    # Ignore border/controls, sample central canvas rather than sidebar.
    return len({tuple(rows[y][x*bpp:x*bpp+3]) for y in range(h//4,3*h//4,7) for x in range(w//4,3*w//4,7)})

result={'kind':'live-geography-browser','town':'Puerto Princesa','provider_responses':[],'assertions':[]}
# MapLibre loads fonts independently; avoid unrelated DOM font promises.
os.environ['PW_TEST_SCREENSHOT_NO_FONTS_READY']='1'
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    page.set_default_timeout(30000)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    def response(r):
        url=urlparse(r.url);hostname=url.hostname or ''
        if hostname.endswith('openfreemap.org') or hostname=='s3.amazonaws.com' and '/elevation-tiles-prod/' in url.path:
            result['provider_responses'].append({'host':hostname,'path':url.path,'status':r.status,'content_type':r.headers.get('content-type','')})
    page.on('response',response)
    page.goto(os.getenv('HUXLEY_PREVIEW_URL','http://127.0.0.1:4173/'))
    expect(page.locator('#map-status')).to_contain_text('Map connected',timeout=90000)
    canvas=page.locator('canvas.maplibregl-canvas')
    layout=get_fixed_canvas_layout(page,canvas)
    result['canvas_layout']=layout
    def checkpoint(stage, error=None):
        result['last_stage']=stage
        result['page_errors']=errors.copy()
        if error is not None: result['capture_error']=str(error)
        Path('live-geography-evidence.json').write_text(json.dumps(result,indent=2)+'\n')
    def capture(stage):
        checkpoint(stage+' started')
        try: blob=capture_canvas(page,layout)
        except Exception as error:
            checkpoint(stage+' failed',error)
            raise
        checkpoint(stage+' complete')
        return blob
    Path('live-geography-overview.png').write_bytes(capture('overview'))
    page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
    expect(page.locator('#lat')).to_have_text('9.73920°',timeout=30000)
    expect(page.locator('#lng')).to_have_text('118.73840°',timeout=30000)
    expect(page.locator('#elevation')).to_have_text(re.compile(r'^≈ -?\d+(?:\.\d+)? m$'),timeout=45000)
    # Wait only for a bounded, affirmative provider receipt.
    deadline=time.monotonic()+30
    while time.monotonic()<deadline:
        responses=result['provider_responses']
        vector=any(x['status']==200 and x['host'].endswith('openfreemap.org') and ('protobuf' in x['content_type'] or 'vector-tile' in x['content_type'] or re.search(r'/\d+/\d+/\d+\.(pbf|mvt)$',x['path'])) for x in responses)
        dem=any(x['status']==200 and '/elevation-tiles-prod/terrarium/' in x['path'] and 'png' in x['content_type'] for x in responses)
        if vector and dem:break
        page.wait_for_timeout(200)
    assert vector and dem, 'Expected at least one successfully delivered real vector and DEM tile'
    result['assertions']+=['live vector tile HTTP200','live DEM tile HTTP200','selected town with numeric DEM elevation']
    # Map canvas only, actual browser screenshot; require varied map pixels.
    first=capture('town');Path('live-geography-town.png').write_bytes(first)
    colors=observed_colors(first);assert colors>20, f'Map rendered too few distinct colors ({colors})'
    result['town_colors']=colors
    page.get_by_role('button',name='Overview',exact=True).click()
    expect(page.get_by_role('button',name='Overview',exact=True)).to_have_attribute('aria-pressed','true')
    page.wait_for_timeout(650)
    # Same known map rectangle; no locator actionability round trip during tile rendering.
    page.mouse.click(layout['clip']['x']+150,layout['clip']['y']+150)
    page.wait_for_timeout(250)
    before=capture('before movement')
    page.keyboard.down('w');page.wait_for_timeout(600);page.keyboard.up('w')
    page.wait_for_timeout(500)
    after=capture('after movement');Path('live-geography-travel.png').write_bytes(after)
    assert hashlib.sha256(before).digest()!=hashlib.sha256(after).digest(), 'No visible canvas change after navigation'
    result['assertions']+=['rendered map canvas distinct color sample','canvas changed after overview movement']
    result['town_screenshot_sha256']=hashlib.sha256(first).hexdigest()
    result['travel_screenshot_sha256']=hashlib.sha256(after).hexdigest()
    result['observations']='Live provider transport, actual viewport-clipped rendered canvas, numeric DEM and movement. Does not establish each rendered feature identity or visual fidelity.'
    assert not errors,errors
    checkpoint('qualified')
    browser.close()
