"""Assert actual Huxley WebGL vegetation geometry using explicitly synthetic mapped woodland/DEM."""
import os,math,re,struct,zlib
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
BASE=os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/')
SOURCE=os.getenv('HUXLEY_REAL_FOREST_SOURCE')=='1'
def u(n):
 out=bytearray()
 while n>127:out.append((n&127)|128);n>>=7
 out.append(n);return bytes(out)
def v(tag,n):return u(tag<<3)+u(n)
def blob(tag,data):return u((tag<<3)|2)+u(len(data))+data
def zz(n):return n*2 if n>=0 else -2*n-1
def tile(url):
 z,x,y=map(int,re.search(r'/(\d+)/(\d+)/(\d+)\.pbf$',url).groups())
 corners=[(118.729,9.745),(118.748,9.745),(118.748,9.732),(118.729,9.732)]
 def xy(p):
  lng,lat=p;n=2**z
  return round(((lng+180)/360*n-x)*4096),round(((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n-y)*4096)
 coords=[xy(p) for p in corners]
 if max(p[0] for p in coords)<-256 or min(p[0] for p in coords)>4352 or max(p[1] for p in coords)<-256 or min(p[1] for p in coords)>4352:return b''
 coords=[(max(-128,min(4224,p[0])),max(-128,min(4224,p[1]))) for p in coords]
 points=[9,zz(coords[0][0]),zz(coords[0][1]),26]
 for a,b in zip(coords,coords[1:]):points.extend([zz(b[0]-a[0]),zz(b[1]-a[1])])
 points.append(15)
 feature=blob(2,b'\0\0')+v(3,3)+blob(4,b''.join(u(p) for p in points))
 return blob(3,blob(1,b'landcover')+blob(2,feature)+blob(3,b'class')+blob(4,blob(1,b'wood'))+v(5,4096)+v(15,2))
def png():
 def chunk(n,b):return struct.pack('>I',len(b))+n+b+struct.pack('>I',zlib.crc32(n+b)&0xffffffff)
 raw=(b'\0'+bytes((128,120,0,255))*256)*256
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
style={'version':8,'sources':{'openmaptiles':{'type':'vector','tiles':['https://huxley-vegetation-fixture.local/{z}/{x}/{y}.pbf'],'maxzoom':16}},'layers':[
 {'id':'background','type':'background','paint':{'background-color':'#495b53'}},
 {'id':'landcover_wood','type':'fill','source':'openmaptiles','source-layer':'landcover','paint':{'fill-color':'#80966d'}}]}
def rgb_samples(blob,full=False):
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
        if (full or h//4<=y<3*h//4) and y%8==0:
            result.extend(tuple(row[x*bpp:x*bpp+3]) for x in range(0 if full else w//4,w if full else 3*w//4,8))
        previous=row
    return result

def rgb_diff(a,b,full=False):
    a,b=rgb_samples(a,full),rgb_samples(b,full)
    assert len(a)==len(b)
    return sum(max(abs(x-y) for x,y in zip(p,q))>=20 for p,q in zip(a,b))/len(a)

with sync_playwright() as p:
 options={'args':['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']}
 if os.getenv('HUXLEY_LOCAL_CHROMIUM'):options['executable_path']=os.environ['HUXLEY_LOCAL_CHROMIUM']
 browser=p.chromium.launch(**options)
 page=browser.new_page(viewport={'width':1280,'height':850})
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('https://tiles.openfreemap.org/styles/liberty',lambda r:r.fulfill(json=({'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#80966d'}}]} if SOURCE else style),headers={'access-control-allow-origin':'*'}))
 page.route('https://huxley-vegetation-fixture.local/**',lambda r:r.fulfill(body=tile(r.request.url),content_type='application/x-protobuf',headers={'access-control-allow-origin':'*'}))
 page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda r:r.fulfill(body=png(),content_type='image/png',headers={'access-control-allow-origin':'*'}))
 page.goto(BASE);expect(page.locator('#map-status')).to_contain_text('Map connected',timeout=90000)
 page.locator('.places').get_by_role('button',name='El Nido' if SOURCE else 'Puerto Princesa',exact=True).click()
 # Wall-clock time made the same coastal forest test run at Philippine midnight; pin daylight without changing the original location, viewpoint, or gate.
 page.locator('#sun-date').evaluate('(x)=>{x.value="2026-12-26T10:00";x.dispatchEvent(new Event("change"));}')
 # Fly enters 3D camera terrain view, not fixture-only injected rendering.
 page.get_by_role('button',name='Fly',exact=True).click()
 expect(page.locator('#travel-readout')).to_contain_text('fly',timeout=60000)
 note=page.locator('#tree-note');expect(page.locator('#canopy')).to_be_checked()
 expect(note).to_have_attribute('data-tree-count',re.compile(r'^[1-9]\d*$'),timeout=60000)
 count=int(note.get_attribute('data-tree-count'));vertices=int(note.get_attribute('data-tree-vertices'))
 if SOURCE:
  native=page.locator('#native-forest-status');expect(native).to_have_attribute('data-ready',re.compile(r'^[1-9]\d*$'),timeout=90000);expect(native).to_have_attribute('data-pending','0',timeout=90000)
  expect(note).to_have_attribute('data-tree-count',re.compile(r'^[1-9]\d*$'),timeout=30000)
  count=int(note.get_attribute('data-tree-count'));vertices=int(note.get_attribute('data-tree-vertices'))
  assert int(note.get_attribute('data-historical-candidates'))>0
  assert int(note.get_attribute('data-osm-candidates'))==0
  expect(note).to_contain_text('ESA WorldCover 2021')
 assert 0<count<=1000 and vertices>count*120 and vertices<=420000
 pose=page.locator('#travel-readout').evaluate('(x)=>({...x.dataset})');probe=(page.locator('#lat').inner_text(),page.locator('#lng').inner_text());sun=page.locator('#sun-date').input_value();assert sun=='2026-12-26T10:00'
 canvas=page.locator('canvas.maplibregl-canvas');box=canvas.bounding_box();assert box
 page.wait_for_timeout(1200);before=page.screenshot(clip=box,timeout=45000)
 Path('vegetation-enabled-source.png' if SOURCE else 'vegetation-enabled-fixture.png').write_bytes(before)
 page.locator('#canopy').uncheck();expect(note).to_have_attribute('data-tree-count','0',timeout=30000)
 page.wait_for_timeout(800);after=page.screenshot(clip=box,timeout=45000)
 Path('vegetation-disabled-source.png' if SOURCE else 'vegetation-disabled-fixture.png').write_bytes(after)
 assert pose==page.locator('#travel-readout').evaluate('(x)=>({...x.dataset})') and probe==(page.locator('#lat').inner_text(),page.locator('#lng').inner_text())
 delta=rgb_diff(before,after);full=rgb_diff(before,after,True);print('Illustrative mapped fixture trees:',count,'vertices:',vertices,'changed pixels:',delta,'full-canvas diagnostic:',full,'pose:',pose,'probe:',probe,'solar:',sun,flush=True)
 if SOURCE:
  import json
  Path('vegetation-controlled-source-evidence.json').write_text(json.dumps({'trees':count,'vertices':vertices,'centralChangedSampleFraction':delta,'fullChangedSampleFraction':full,'fixedPose':pose,'fixedProbe':probe,'solarDate':sun},indent=2)+'\n')
 assert delta>(.002 if SOURCE else .005),delta
 assert not errors,errors
 browser.close()
