"""Same-camera native WorldCover vs coarse historical mask with explicitly controlled map and DEM."""
import os,math,re,struct,zlib
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
BASE=os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/')
def png():
 def chunk(n,b):return struct.pack('>I',len(b))+n+b+struct.pack('>I',zlib.crc32(n+b)&0xffffffff)
 raw=(b'\0'+bytes((128,120,0,255))*256)*256
 return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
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

def rgb_diff(a,b):
    a,b=rgb_samples(a),rgb_samples(b)
    assert len(a)==len(b)
    return sum(max(abs(x-y) for x,y in zip(p,q))>=20 for p,q in zip(a,b))/len(a)

# Source-backed 2021 forest mask only; map vectors and elevation deliberately controlled.
with sync_playwright() as p:
 options={'args':['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']}
 if os.getenv('HUXLEY_LOCAL_CHROMIUM'):options['executable_path']=os.environ['HUXLEY_LOCAL_CHROMIUM']
 browser=p.chromium.launch(**options);page=browser.new_page(viewport={'width':1280,'height':850})
 errors=[];assets=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('response',lambda r:assets.append(r.url) if r.status==200 and '/data/forest-native/' in r.url else None)
 page.route('https://tiles.openfreemap.org/styles/liberty',lambda r:r.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#80966d'}}]},headers={'access-control-allow-origin':'*'}))
 page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda r:r.fulfill(body=png(),content_type='image/png',headers={'access-control-allow-origin':'*'}))
 page.goto(BASE);expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=90000);assert not assets,'unexpected overview forest asset acquisition'
 # Select El Nido (source-native test covers mangrove/forest/settled boundary east of town); disable separate 2016 local canopy-scale guide to isolate classification.
 page.locator('#canopy-guide').evaluate('(x)=>{x.checked=false;x.dispatchEvent(new Event("change"));}')
 page.locator('.places').get_by_role('button',name='El Nido',exact=True).click()
 page.locator('#sun-date').evaluate('(x)=>{x.value="2026-12-26T10:00";x.dispatchEvent(new Event("change"));}')
 for _ in range(4):page.get_by_role('button',name='Zoom in').evaluate('(x)=>x.click()');page.wait_for_timeout(450)
 note=page.locator('#tree-note');native=page.locator('#native-forest-status');expect(page.locator('#native-forest')).to_be_checked()
 expect(native).to_have_attribute('data-ready',re.compile(r'^[1-9]\d*$'),timeout=90000);expect(native).to_have_attribute('data-pending','0',timeout=90000)
 expect(native).to_have_attribute('data-native-candidates',re.compile(r'^[1-9]\d*$'),timeout=90000);expect(note).to_have_attribute('data-tree-count',re.compile(r'^[1-9]\d*$'),timeout=30000)
 assert 1<=len(set(assets))<=4,assets
 result=native.evaluate('(x)=>({...x.dataset})');assert int(result['decodedBytes'])<=3240000 and int(result['coarseCandidates'])==0 and int(result['failed'])==0,result
 canvas=page.locator('canvas.maplibregl-canvas');box=canvas.bounding_box();assert box
 cdp=page.context.new_cdp_session(page);import base64,json
 def capture(name):
  raw=base64.b64decode(cdp.send('Page.captureScreenshot',{'format':'png','clip':{**box,'scale':1},'fromSurface':True,'captureBeyondViewport':False})['data']);Path(name).write_bytes(raw);return raw
 def geometry():
  count=int(note.get_attribute('data-tree-count'));vertices=int(note.get_attribute('data-tree-vertices'));state=native.evaluate('(x)=>({...x.dataset})');zoom=float(state['zoom']);detailed=state['detailed']=='true';cap=int(state['treeCap']);budget=int(state['vertexCap']);assert detailed==(zoom>=17),state;assert cap==(590 if detailed else 900) and budget==420000,state
  assert 0<count<=cap and 0<vertices<=budget,(state,count,vertices)
  assert count*642<=vertices<=count*690 if detailed else vertices==count*174,(state,count,vertices)
  return {'count':count,'vertices':vertices,'zoom':zoom,'detail':detailed,'cap':cap,'budget':budget}
 page.wait_for_timeout(1100);before=capture('native-forest-source.png');native_geometry=geometry();native_count=native_geometry['count'];probe=(page.locator('#lat').inner_text(),page.locator('#lng').inner_text());print('Native source LOD',native_geometry,'native status',result,'probe',probe,flush=True)
 page.locator('#native-forest').evaluate('(x)=>{x.checked=false;x.dispatchEvent(new Event("change"));}')
 expect(native).to_have_attribute('data-native-candidates','0',timeout=30000);expect(native).to_have_attribute('data-coarse-candidates',re.compile(r'^[1-9]\d*$'),timeout=30000);expect(native).to_have_attribute('data-decoded-bytes','0',timeout=30000)
 page.wait_for_timeout(850);after=capture('native-forest-coarse.png');coarse_geometry=geometry();coarse_count=coarse_geometry['count'];assert native_geometry['zoom']==coarse_geometry['zoom'] and probe==(page.locator('#lat').inner_text(),page.locator('#lng').inner_text());delta=rgb_diff(before,after);print('Coarse LOD',coarse_geometry,'delta',delta,flush=True)
 page.locator('#native-forest').evaluate('(x)=>{x.checked=true;x.dispatchEvent(new Event("change"));}')
 expect(native).to_have_attribute('data-native-candidates',result['nativeCandidates'],timeout=30000);expect(note).to_have_attribute('data-tree-count',str(native_count),timeout=30000);assert len(assets)==len(set(assets)),'avoidable repeated group fetch'
 receipt={'native':result,'nativeTreeCount':native_count,'coarseTreeCount':coarse_count,'nativeGeometry':native_geometry,'coarseGeometry':coarse_geometry,'solarDate':'2026-12-26T10:00 Philippine time','probe':probe,'changedSampleFraction':delta,'assets':assets,'source':'actual bundled ESA WorldCover 2021 native and 100m modes; controlled vector/DEM','errors':errors};Path('native-forest-evidence.json').write_text(json.dumps(receipt,indent=2)+'\n');print(receipt,flush=True);assert delta>.0005,delta;assert not errors,errors;browser.close()
