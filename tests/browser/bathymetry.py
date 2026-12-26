"""Actual official-source bytes, selected offshore cell and visible browser overlay.
Use a controlled flat basemap to isolate this raster; not live navigation proof.
"""
from pathlib import Path
import hashlib
import os
from playwright.sync_api import sync_playwright, expect
import struct,zlib
def rgb_samples(blob):
    # Read 8-bit RGB(A) screenshot samples, not DOM screenshot metadata.
    cursor=8;compressed=[]
    while cursor+12<=len(blob):
        size=struct.unpack('>I',blob[cursor:cursor+4])[0];kind=blob[cursor+4:cursor+8];body=blob[cursor+8:cursor+8+size]
        if kind==b'IHDR':w,h,depth,color,*_=struct.unpack('>IIBBBBB',body)
        if kind==b'IDAT':compressed.append(body)
        cursor+=size+12
    assert depth==8 and color in (2,6)
    bpp=3 if color==2 else 4;stride=w*bpp;raw=zlib.decompress(b''.join(compressed));previous=bytearray(stride);result=[]
    for y in range(h):
        idx=y*(stride+1);kind=raw[idx];row=bytearray(raw[idx+1:idx+stride+1])
        for j,v in enumerate(row):
            a=row[j-bpp] if j>=bpp else 0;b=previous[j];c=previous[j-bpp] if j>=bpp else 0
            if kind==1:q=a
            elif kind==2:q=b
            elif kind==3:q=(a+b)//2
            elif kind==4:
                p=a+b-c;pa,pb,pc=abs(p-a),abs(p-b),abs(p-c);q=a if pa<=pb and pa<=pc else b if pb<=pc else c
            else:
                assert kind==0;q=0
            row[j]=(v+q)&255
        if h//4<=y<3*h//4 and y%8==0:
            result.extend(tuple(row[x*bpp:x*bpp+3]) for x in range(w//4,3*w//4,8))
        previous=row
    return result

def difference(a,b):
    assert len(a)==len(b)
    return sum(max(abs(x-y) for x,y in zip(p,q))>=20 for p,q in zip(a,b))/len(a)

BASE=os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('HUXLEY_CHROMIUM'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    errors=[];assets=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('response',lambda r:assets.append(r) if r.url.endswith('/data/gebco-2026-offshore.bin.gz') else None)
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.goto(BASE)
    expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=30000)
    page.locator('#terrain').uncheck()
    for ident in ['sentinel-regional','sentinel-detail']:
        page.locator('#'+ident).uncheck()
    page.locator('.places').get_by_role('button',name='Island extent',exact=True).click()
    canvas=page.locator('canvas.maplibregl-canvas');box=canvas.bounding_box();assert box
    page.wait_for_timeout(800)
    before=page.screenshot(clip=box)
    assert not assets,'offshore source was fetched with toggle off'
    page.locator('#bathymetry').check()
    expect(page.locator('#bathymetry-status')).to_contain_text('218,233 qualified',timeout=20000)
    expect(page.locator('#bathymetry-probe')).to_contain_text('unknown here')
    assert len(assets)==1 and assets[0].status==200
    assert hashlib.sha256(assets[0].body()).hexdigest()=='72c570bd2018369689e0bb3e45a68f01e40bc80ecb5006080f95edad1b8609e0'
    page.wait_for_timeout(1000)
    after=page.screenshot(clip=box)
    changed=difference(rgb_samples(before),rgb_samples(after));assert changed>=.15,changed
    Path('browser-gebco-offshore-on.png').write_bytes(after)
    page.locator('#bathymetry').uncheck()
    page.wait_for_timeout(500)
    restored=page.screenshot(clip=box)
    reversed_fraction=difference(rgb_samples(restored),rgb_samples(after));assert reversed_fraction>=.15,reversed_fraction
    page.locator('#bathymetry-example').click()
    expect(page.locator('#bathymetry-probe')).to_contain_text('1,536 m (signed elevation -1,536 m)')
    expect(page.locator('#bathymetry-probe')).to_contain_text('10.69375° N, 117.79792° E')
    expect(page.locator('#bathymetry-probe')).to_contain_text('11 · Multibeam echosounder (direct source-type class)')
    assert len(assets)==1,'cached data should not fetch again'
    page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
    expect(page.locator('#bathymetry-probe')).to_contain_text('Nearshore/local depths are unavailable')
    assert not errors,errors
    print(f'Actual source SHA verified, visible pixel change {changed:.3%}, reverse {reversed_fraction:.3%}; exact negative source probe and nearshore/local unavailable.')
    browser.close()
