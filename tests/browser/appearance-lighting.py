"""Controlled WebGL scene: synthetic geometry and DEM exercise material rendering,
not real Palawan texture, depth or measured daylight. No external network needed.
"""
import math,os,struct,zlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

def varint(n):
    out=bytearray()
    while n>127:out.append((n&127)|128);n>>=7
    out.append(n);return bytes(out)
def fmt(field,n):return varint(field<<3)+varint(n)
def buf(field,b):return varint(field<<3|2)+varint(len(b))+b
def zz(n):return n*2 if n>=0 else -n*2-1
# Every controlled vector tile represents a single mapped water polygon. The
# source is fixture-only; no synthetic location is represented as Palawan water.
def water_tile():
    polygon=[9,0,0,26,zz(4096),0,0,zz(4096),zz(-4096),0,15]
    feature=fmt(3,3)+buf(4,b''.join(varint(n) for n in polygon))
    return buf(3,buf(1,b'water')+buf(2,feature)+fmt(5,4096)+fmt(15,2))
def flat_png():
    def chunk(k,v):return struct.pack('>I',len(v))+k+v+struct.pack('>I',zlib.crc32(k+v)&0xffffffff)
    raw=(b'\0'+bytes((128,0,0,255))*256)*256
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
style={'version':8,'sources':{'openmaptiles':{'type':'vector','tiles':['https://huxley-fixture.local/{z}/{x}/{y}.pbf'],'maxzoom':16}},'layers':[
    {'id':'background','type':'background','paint':{'background-color':'#f8f4f0'}},
    {'id':'water','type':'fill','source':'openmaptiles','source-layer':'water','paint':{'fill-color':'#9ebdff'}}]}
def png_colors(data):
    # Decode actual RGB/RGBA PNG bytes without external packages.
    c=8;raw=b''
    while c+12<=len(data):
        n=struct.unpack('>I',data[c:c+4])[0];k=data[c+4:c+8];b=data[c+8:c+8+n];c+=n+12
        if k==b'IHDR':w,h,depth,typ,*_=struct.unpack('>IIBBBBB',b)
        if k==b'IDAT':raw+=b
    assert depth==8 and typ in (2,6)
    bpp=3 if typ==2 else 4;stride=w*bpp;raw=zlib.decompress(raw);prior=bytearray(stride);pixels=[]
    for y in range(h):
        start=y*(stride+1);mode=raw[start];row=bytearray(raw[start+1:start+stride+1])
        for x,n in enumerate(row):
            a=row[x-bpp] if x>=bpp else 0;b=prior[x];c=prior[x-bpp] if x>=bpp else 0
            p=a+b-c;da,db,dc=abs(p-a),abs(p-b),abs(p-c)
            q=[0,a,b,(a+b)//2,a if da<=db and da<=dc else b if db<=dc else c][mode]
            row[x]=(n+q)&255
        if h//3<y<2*h//3 and y%3==0:
            pixels.extend(tuple(row[x*bpp:x*bpp+3]) for x in range(w//4,3*w//4,3))
        prior=row
    return pixels
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('HUXLEY_CHROMIUM') or None,args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850});errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda r:r.fulfill(json=style,headers={'access-control-allow-origin':'*'}))
    page.route('https://huxley-fixture.local/**',lambda r:r.fulfill(body=water_tile(),content_type='application/x-protobuf',headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda r:r.fulfill(body=flat_png(),content_type='image/png',headers={'access-control-allow-origin':'*'}))
    # Block optional live services in the fixture; do not assert external data.
    page.route('https://api.open-meteo.com/**',lambda r:r.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.goto(os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/'))
    expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=60000)
    page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
    page.wait_for_timeout(1600)
    def set_time(value,name):
        page.locator('#sun-date').fill(value);page.locator('#sun-date').dispatch_event('change');page.wait_for_timeout(1600)
        expect(page.locator('#sun-note')).to_contain_text('Surface detail is decorative')
        print(name,'input',page.locator('#sun-date').input_value(),'solar',page.locator('#sun-elev').inner_text(),'azimuth',page.locator('#sun-az').inner_text(),flush=True)
        pixels=page.locator('canvas.maplibregl-canvas').screenshot(timeout=40000)
        Path('browser-appearance-'+name+'.png').write_bytes(pixels)
        return pixels
    morning=set_time('2026-12-25T08:30','day')
    night=set_time('2026-12-25T01:00','night')
    day,night_colors=png_colors(morning),png_colors(night)
    # Both actual framebuffer captures render source-masked water and varying
    # solar material. Tolerance does not require exact driver-dependent pixels.
    day_water=[rgb for rgb in day if rgb[2]-rgb[0]>30 and rgb[1]>60]
    assert len(day_water)>len(day)*.12,(len(day_water),len(day))
    assert len(set(day_water))>12,len(set(day_water))
    changed=sum(any(abs(a-b)>15 for a,b in zip(x,y)) for x,y in zip(day,night_colors))/len(day)
    print('day median',sorted(day)[len(day)//2],'night median',sorted(night_colors)[len(night_colors)//2], 'changed fraction:',changed,flush=True)
    assert changed>.15,changed
    print('Controlled actual framebuffer water pixels:',len(day_water),'unique water colors:',len(set(day_water)),'changed fraction:',changed)
    assert not errors,errors
    browser.close()
