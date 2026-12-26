"""Real source canopy-height scale versus procedural fallback with controlled WebGL basemap and DEM."""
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

# Same genuine Meta/WRI & WorldCover source, deliberately controlled basemap and DEM.
with sync_playwright() as p:
 options={'args':['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']}
 if os.getenv('HUXLEY_LOCAL_CHROMIUM'):options['executable_path']=os.environ['HUXLEY_LOCAL_CHROMIUM']
 browser=p.chromium.launch(**options)
 page=browser.new_page(viewport={'width':1280,'height':850})
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('https://tiles.openfreemap.org/styles/liberty',lambda r:r.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#80966d'}}]},headers={'access-control-allow-origin':'*'}))
 page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda r:r.fulfill(body=png(),content_type='image/png',headers={'access-control-allow-origin':'*'}))
 page.goto(BASE);expect(page.locator('#map-status')).to_contain_text('Map connected',timeout=90000)
 page.locator('#canopy-guide-place').click()
 note=page.locator('#tree-note');guide=page.locator('#canopy-guide-status');expect(page.locator('#canopy-guide')).to_be_checked()
 native=page.locator('#native-forest-status');expect(native).to_have_attribute('data-ready',re.compile(r'^[1-9]\d*$'),timeout=90000);expect(native).to_have_attribute('data-pending','0',timeout=90000)
 expect(guide).to_have_attribute('data-modeled-trees',re.compile(r'^[1-9]\d*$'),timeout=90000)
 expect(guide).to_have_attribute('data-refined-trees',re.compile(r'^[1-9]\d*$'),timeout=90000)
 expect(page.locator('#canopy-placement-guide')).to_be_checked()
 expect(note).to_have_attribute('data-tree-state','geometry-available',timeout=30000)
 expect(guide).to_contain_text('rendered illustrative trees')
 expect(page.locator('#canopy-guide-note')).to_contain_text('12 Dec 2016')
 count=int(note.get_attribute('data-tree-count'));vertices=int(note.get_attribute('data-tree-vertices'));modeled=int(guide.get_attribute('data-modeled-trees'));maxh=int(guide.get_attribute('data-max-modeled-height'));refined=int(guide.get_attribute('data-refined-trees'));assert 0<refined<=modeled;assert 0<modeled<=count<=590 and 0<vertices<=420000 and maxh>=20,(count,vertices,modeled,maxh)
 canvas=page.locator('canvas.maplibregl-canvas');box=canvas.bounding_box();assert box
 page.wait_for_timeout(1200);before=page.screenshot(clip=box,timeout=45000);Path('canopy-guide-source.png').write_bytes(before)
 # Compare the same source-backed scene with historical heights still enabled, only placement refining off.
 page.locator('#canopy-placement-guide').evaluate('(x)=>{x.checked=false;x.dispatchEvent(new Event("change"));}')
 expect(guide).to_have_attribute('data-refined-trees','0',timeout=30000)
 expect(guide).to_have_attribute('data-modeled-trees',re.compile(r'^[1-9]\d*$'))
 expect(note).to_have_attribute('data-tree-count',str(count));expect(note).to_have_attribute('data-tree-vertices',str(vertices));page.wait_for_timeout(800)
 heights=page.screenshot(clip=box,timeout=45000);Path('canopy-guide-height-only.png').write_bytes(heights)
 placement_delta=rgb_diff(before,heights);assert placement_delta>.001,placement_delta
 page.locator('#canopy-placement-guide').evaluate('(x)=>{x.checked=true;x.dispatchEvent(new Event("change"));}')
 expect(guide).to_have_attribute('data-refined-trees',str(refined),timeout=30000)
 page.locator('#canopy-guide').uncheck();expect(guide).to_have_attribute('data-modeled-trees','0',timeout=30000);expect(guide).to_have_attribute('data-refined-trees','0');expect(guide).to_contain_text('disabled')
 expect(note).to_have_attribute('data-tree-count',str(count));expect(note).to_have_attribute('data-tree-vertices',str(vertices));page.wait_for_timeout(800);after=page.screenshot(clip=box,timeout=45000);Path('canopy-guide-fallback.png').write_bytes(after)
 delta=rgb_diff(before,after);print('Source-backed CHMv2 trees:',modeled,'of',count,'max scale',maxh,'vertices',vertices,'changed pixels',delta,flush=True)
 assert delta>.001,delta
 page.locator('#canopy-guide').check();expect(guide).to_have_attribute('data-modeled-trees',str(modeled),timeout=30000)
 page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click();expect(guide).to_have_attribute('data-modeled-trees','0',timeout=30000)
 assert not errors,errors
 import json
 Path('canopy-guide-evidence.json').write_text(json.dumps({'renderedTrees':count,'modeledTrees':modeled,'refinedTrees':refined,'placementChangedSampleFraction':placement_delta,'maximumModeledScaleM':maxh,'vertices':vertices,'changedSampleFraction':delta,'controlledBasemapAndDem':True,'realBundledWorldCoverAndCHMv2':True,'pageErrors':errors},indent=2)+'\n')
 browser.close()
