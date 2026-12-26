"""Native extruded material browser regression with controlled MVT geometry.
The footprints, heights and colours in this test are synthetic, not a real survey.
"""
import os, math, re, struct, zlib, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

def varint(n):
    out=bytearray()
    while n>127:out.append((n&127)|128);n>>=7
    out.append(n);return bytes(out)
def vint(tag,value):return varint(tag<<3)+varint(value)
def blob(tag,data):return varint(tag<<3|2)+varint(len(data))+data
def zigzag(n):return n*2 if n>=0 else -2*n-1

def tile(url,extent=4096):
    z,tx,ty=map(int,re.search(r'/(\d+)/(\d+)/(\d+)\.pbf$',url).groups())
    def xy(lng,lat):
        n=2**z
        return (round(((lng+180)/360*n-tx)*extent),round(((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n-ty)*extent))
    # Separate blocks around the usual test viewpoint. Real geographic assertions use a different workflow.
    configs=[(-.00044,-.00024,.00029,.00028,12,0,2,5),(.00008,-.00027,.00026,.00040,18,0,3,6),(-.00052,.00014,.00033,.00024,7,0,4,7)]
    features=[]
    for dx,dy,w,h,top,bottom,wall,roof in configs:
        x,y=118.7384+dx,9.7392+dy
        points=[xy(x,y+h),xy(x+w,y+h),xy(x+w,y),xy(x,y)]
        if max(p[0] for p in points)<-256 or min(p[0] for p in points)>4352 or max(p[1] for p in points)<-256 or min(p[1] for p in points)>4352:continue
        commands=[9,zigzag(points[0][0]),zigzag(points[0][1]),(len(points)-1)<<3|2]
        for a,b in zip(points,points[1:]): commands.extend([zigzag(b[0]-a[0]),zigzag(b[1]-a[1])])
        commands.append(15)
        height_index={12:0,18:8,7:9}[top]
        tags=[0,height_index,1,1,2,wall,3,roof]
        features.append(blob(2,blob(2,bytes(tags))+vint(3,3)+blob(4,b''.join(varint(v) for v in commands))))
    layer=blob(1,b'building')+b''.join(features)
    for k in ['render_height','render_min_height','colour','roof:colour']:layer+=blob(3,k.encode())
    for v in [12,0,'white','green','red','red','grey','silver',18,7]:
        layer+=blob(4,vint(5,v) if isinstance(v,int) else blob(1,v.encode()))
    return blob(3,layer+vint(5,extent)+vint(15,2))

STYLE={'version':8,'sources':{'openmaptiles':{'type':'vector','tiles':['https://huxley-building-fixture.local/{z}/{x}/{y}.pbf'],'maxzoom':16}},
'layers':[
 {'id':'background','type':'background','paint':{'background-color':'#536652'}},
 {'id':'building','type':'fill','source':'openmaptiles','source-layer':'building','paint':{'fill-color':'#b2ab99'}},
 {'id':'building-3d','type':'fill-extrusion','source':'openmaptiles','source-layer':'building','paint':{'fill-extrusion-height':['get','render_height'],'fill-extrusion-color':'#ff00ff'}}
]}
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

def sampled(blob):
    w,h,bpp,rows=png_rgb_rows(blob)
    return [tuple(rows[y][x*bpp:x*bpp+3]) for y in range(0,h,3) for x in range(0,w,3)]
def changed(a,b):
    x,y=sampled(a),sampled(b)
    assert len(x)==len(y)
    return sum(1 for u,v in zip(x,y) if max(abs(i-j) for i,j in zip(u,v))>15)/len(x)
with sync_playwright() as p:
    args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
    launch={'args':args}
    if os.getenv('HUXLEY_LOCAL_CHROMIUM'):launch['executable_path']=os.environ['HUXLEY_LOCAL_CHROMIUM']
    browser=p.chromium.launch(**launch)
    page=browser.new_page(viewport={'width':1280,'height':850})
    pages=[];map_errors=[];tiles=[];image_chunks=[]
    page.on('pageerror',lambda error:pages.append(str(error)))
    page.on('response',lambda response:image_chunks.append(response.url) if response.status==200 and re.search(r'/assets/N09E118-[^/]+\.js$',response.url) else None)
    page.on('console',lambda msg:map_errors.append(msg.text) if msg.type=='error' and ('huxley-building-' in msg.text or 'fill-extrusion' in msg.text) else None)
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json=STYLE,headers={'access-control-allow-origin':'*'}))
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(status=503,headers={'access-control-allow-origin':'*'}))
    page.route('https://huxley-building-fixture.local/**',lambda route:(tiles.append(route.request.url),route.fulfill(body=tile(route.request.url),content_type='application/x-protobuf',headers={'access-control-allow-origin':'*'})))
    page.goto(os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/'))
    expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=45000)
    page.locator('#terrain').uncheck()
    # Fixed geometric daytime makes comparison independent of runner clock.
    page.locator('#sun-date').fill('2026-12-26T11:00')
    page.locator('#sun-date').dispatch_event('change')
    expect(page.locator('#sentinel-regional')).to_be_checked()
    expect(page.locator('#sentinel-detail')).to_be_checked()
    expect(page.locator('#sentinel-detail-note')).to_contain_text('Historical 2021')
    page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
    for _ in range(4):page.get_by_role('button',name='Zoom in').click();page.wait_for_timeout(300)
    expect(page.locator('#buildings').locator('..')).to_contain_text('illustrative wall/roof finishes')
    expect(page.locator('#buildings')).to_be_enabled()
    # Keep authentic historical imagery enabled in this controlled geometry fixture.
    # Require the source-derived regional lazy texture JS to load, then wait for paint.
    for _ in range(30):
        if image_chunks:break
        page.wait_for_timeout(200)
    assert image_chunks,'Puerto Princesa regional source texture not loaded'
    page.wait_for_timeout(1800)
    canvas=page.locator('canvas.maplibregl-canvas')
    box=canvas.bounding_box();assert box
    on=page.screenshot(clip=box)
    Path('browser-building-material-fixture.png').write_bytes(on)
    colors=sampled(on)
    assert not any(r>220 and b>220 and g<40 for r,g,b in colors),'duplicate magenta provider extrusion visible'
    page.locator('#buildings').uncheck();page.wait_for_timeout(700)
    off=page.screenshot(clip=box)
    Path('browser-building-material-off.png').write_bytes(off)
    change=changed(on,off)
    Path('browser-building-material-evidence.json').write_text(json.dumps({'kind':'controlled MVT, actual bundled Sentinel layer','changed_fraction':change,'image_chunks':image_chunks,'tiles':len(tiles),'page_errors':pages,'material_errors':map_errors},indent=2)+'\n')
    assert change>.006,change
    page.locator('#buildings').check();page.wait_for_timeout(1000)
    restored=page.screenshot(clip=box)
    assert changed(restored,off)>.006
    assert changed(on,restored)<.015
    assert tiles and not pages and not map_errors,(tiles,pages,map_errors)
    print('native styled geometry toggle changed {:.2%} of canvas pixels with >15 RGB-channel difference'.format(change))
    browser.close()
