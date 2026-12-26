"""Controlled basemap and actual source GIS bytes; no survey/flood claims."""
from pathlib import Path
import hashlib,os
from playwright.sync_api import sync_playwright,expect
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
    browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    errors=[];assets=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('response',lambda r:assets.append(r) if r.url.endswith('/data/philippines-2023-palawan-catchments.geojson') else None)
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.goto(BASE)
    expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=30000)
    page.locator('#terrain').uncheck()
    for ident in ['sentinel-regional','sentinel-detail']:
        page.locator('#'+ident).uncheck()
    assert not assets
    page.locator('#modeled-catchments').check()
    expect(page.locator('#modeled-catchments-status')).to_contain_text('Loaded 3 of 128 national studied catchments',timeout=20000)
    assert len(assets)==1 and assets[0].status==200
    assert hashlib.sha256(assets[0].body()).hexdigest()=='a0fb408b8663c00c94164898a6b906e7c1fc190abe1621febcc2ff134928083c'
    for name,area in [('Ilian','343.945'),('Roxas','282.941'),('Rizal','362.11')]:
        page.get_by_role('button',name='Visit '+name+' catchment',exact=True).click()
        expect(page.locator('#modeled-catchment-probe')).to_contain_text(name+' · modeled catchment')
        expect(page.locator('#modeled-catchment-probe')).to_contain_text('Published drainage area: '+area+' km²')
    expect(page.locator('#modeled-catchment-probe')).to_contain_text('Drainage density: 0.765 km/km²')
    canvas=page.locator('canvas.maplibregl-canvas');box=canvas.bounding_box();assert box
    page.wait_for_timeout(1000)
    enabled=page.screenshot(clip=box)
    Path('browser-modeled-catchment-on.png').write_bytes(enabled)
    page.locator('#modeled-catchments').uncheck()
    page.wait_for_timeout(500)
    disabled=page.screenshot(clip=box)
    fraction=difference(rgb_samples(enabled),rgb_samples(disabled));assert fraction>=.03,fraction
    page.locator('#modeled-catchments').check()
    page.wait_for_timeout(500)
    reverse=difference(rgb_samples(disabled),rgb_samples(page.screenshot(clip=box)));assert reverse>=.03,reverse
    assert len(assets)==1
    page.locator('.places').get_by_role('button',name='Island extent',exact=True).click()
    expect(page.locator('#modeled-catchment-probe')).to_contain_text('No matching source catchment here')
    assert not errors,errors
    print(f'Actual GIS source SHA and three named probes verified; visible pixel change {fraction:.3%}, reverse {reverse:.3%}.')
    browser.close()
