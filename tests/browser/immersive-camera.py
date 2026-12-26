"""Actual browser camera geometry on deterministic flat DEM and optional real public data.
Synthetic mode verifies a numerical elevation/pose contract, not real geographic elevation.
Live mode verifies provider and ground-relative control without claiming survey accuracy.
"""
import os, math, struct, zlib, json, time, hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
live=os.getenv('HUXLEY_LIVE_BROWSER')=='1'
def flat_png():
    def chunk(n,v):return struct.pack('>I',len(v))+n+v+struct.pack('>I',zlib.crc32(n+v)&0xffffffff)
    raw=(b'\0'+bytes((128,120,0,255))*256)*256
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
# Small source-backed synthetic MVT fixture, deliberately places selected point
# inside a footprint and a mapped road about 33 m east. Nothing here is a real
# Puerto Princesa road, footprint, elevation or geographical validation.
def varint(n):
    out=bytearray()
    while n>127:out.append((n&127)|128);n>>=7
    out.append(n);return bytes(out)
def value_field(tag,value):return varint(tag<<3)+varint(value)
def bytes_field(tag,data):return varint(tag<<3|2)+varint(len(data))+data
def zigzag(n):return n*2 if n>=0 else -2*n-1
def fixture_tile(url):
    z,x,y=map(int,re.search(r'/(\d+)/(\d+)/(\d+)\.pbf$',url).groups())
    def xy(p):
        lng,lat=p; n=2**z;return round(((lng+180)/360*n-x)*4096),round(((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n-y)*4096)
    def feature(points,polygon=False,has_tag=False):
        points=[xy(p) for p in points]
        if max(p[0] for p in points)<-256 or min(p[0] for p in points)>4352 or max(p[1] for p in points)<-256 or min(p[1] for p in points)>4352:return b''
        coords=[9,zigzag(points[0][0]),zigzag(points[0][1]),(len(points)-1)<<3|2]
        for a,b in zip(points,points[1:]):coords.extend([zigzag(b[0]-a[0]),zigzag(b[1]-a[1])])
        if polygon:coords.append(15)
        return bytes_field(2,(bytes_field(2,b'\x00\x00') if has_tag else b'')+value_field(3,3 if polygon else 2)+bytes_field(4,b''.join(varint(v) for v in coords)))
    def layer(name,points=None,polygon=False,road=False):
        result=bytes_field(1,name.encode())
        if points:result+=feature(points,polygon,road)
        if road:result+=bytes_field(3,b'class')+bytes_field(4,bytes_field(1,b'minor'))
        return bytes_field(3,result+value_field(5,4096)+value_field(15,2))
    return (layer('transportation',[(118.7387,9.7381),(118.7387,9.7403)],road=True)+
      layer('building',[(118.73832,9.73928),(118.73848,9.73928),(118.73848,9.73912),(118.73832,9.73912)],polygon=True)+
      layer('water'))
fixture_style={'version':8,'sources':{'openmaptiles':{'type':'vector','tiles':['https://huxley-fixture.local/{z}/{x}/{y}.pbf'],'maxzoom':16}},'layers':[
    {'id':'background','type':'background','paint':{'background-color':'#495b53'}},
    {'id':'road_minor','type':'line','source':'openmaptiles','source-layer':'transportation','paint':{'line-color':'#e4d9aa','line-width':6}},
    {'id':'fixture-water','type':'fill','source':'openmaptiles','source-layer':'water','paint':{'fill-color':'#477cb2'}},
    {'id':'fixture-building','type':'fill','source':'openmaptiles','source-layer':'building','paint':{'fill-color':'#ab8f62'}}]}
def number(hud,name):return float(hud.get_attribute(name))
def snapshot(hud):
    expect(hud).to_have_attribute('data-camera-agl',pattern,timeout=60000)
    return {k:number(hud,'data-'+k) for k in ['camera-agl','subject-lat','subject-lng','camera-lat','camera-lng','actual-pitch','target-pitch']}
import re
pattern=re.compile(r'^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$')
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    errors=[];responses=[];vector_responses=[];warnings=[]
    result={'kind':'live immersive browser' if live else 'controlled immersive browser','poses':{},'screenshots':{},'capture_failures':[],'last_stage':'start'}
    def checkpoint(stage):
      result.update(last_stage=stage,dem_responses=len(responses),vector_responses=len(vector_responses),page_errors=errors.copy(),warnings=warnings[-20:])
      Path('immersive-live-evidence.json' if live else 'immersive-controlled-evidence.json').write_text(json.dumps(result,indent=2)+'\n')
    def capture(name):
      checkpoint(name+' screenshot started')
      try:
        # Actual fixed-size viewport pixels, not a synthetic render or locator action.
        blob=page.screenshot(clip={'x':0,'y':0,'width':1280,'height':850},scale='css',timeout=40000)
        assert blob[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',blob[16:24])==(1280,850)
        Path('immersive-live-'+name+'.png').write_bytes(blob)
        result['screenshots'][name]={'width':1280,'height':850,'sha256':hashlib.sha256(blob).hexdigest()}
      except Exception as error:
        result['capture_failures'].append({'stage':name,'error':str(error)})
      checkpoint(name+' screenshot attempted')
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('response',lambda r:responses.append(r.url) if 'elevation-tiles-prod/terrarium/' in r.url and r.status==200 else (vector_responses.append(r.url) if r.status==200 and (r.url.endswith('.pbf') or '.mvt' in r.url) else None))
    page.on('console',lambda entry:warnings.append(entry.text) if entry.type in ('warning','error') and len(warnings)<500 else None)
    if not live:
      page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json=fixture_style,headers={'access-control-allow-origin':'*'}))
      page.route('https://huxley-fixture.local/**',lambda route:route.fulfill(body=fixture_tile(route.request.url),content_type='application/x-protobuf',headers={'access-control-allow-origin':'*'}))
      page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(body=flat_png(),content_type='image/png',headers={'access-control-allow-origin':'*'}))
    page.goto('http://127.0.0.1:4173/')
    expect(page.locator('#map-status')).to_contain_text('Map connected',timeout=90000)
    page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
    expect(page.locator('#elevation')).to_have_text(re.compile(r'^≈ -?\d+ m$'),timeout=45000)
    note=page.locator('#travel-camera-note')
    original_probe=(page.locator('#lat').inner_text(),page.locator('#lng').inner_text())
    result['probe']=original_probe;checkpoint('probe selected')
    page.get_by_role('button',name='Walk',exact=True).click()
    hud=page.locator('#travel-readout')
    try: walk=snapshot(hud)
    except Exception:
      for field in ('travel-status','travel-readout','map-status','survey-status','map-layer-warning'):
        try: result[field]=page.locator('#'+field).inner_text(timeout=2000)
        except Exception as error: result[field]=str(error)[:300]
      try: result['terrain_checkbox']=page.locator('#terrain').is_checked(timeout=2000)
      except Exception as error: result['terrain_checkbox']=str(error)[:300]
      checkpoint('walk numerical pose unavailable');print('Walk failure receipt:',json.dumps(result),flush=True);raise
    expect(note).to_have_attribute('data-road-material-layers',re.compile(r'^[1-9]\d*$'))
    expect(note).to_contain_text('pavement, width, lane count and accessibility are not measured')
    assert .5<walk['camera-agl']<4,walk
    assert abs(walk['camera-lat']-walk['subject-lat'])<.00003 and abs(walk['camera-lng']-walk['subject-lng'])<.00003,walk
    assert abs(walk['actual-pitch']-walk['target-pitch'])<1,walk
    assert (page.locator('#lat').inner_text(),page.locator('#lng').inner_text())==original_probe
    expect(page.locator('#travel-status')).to_contain_text('location probe unchanged')
    if not live:
      assert abs(walk['subject-lng']-118.7387)<.00002,walk
      assert abs(walk['subject-lng']-118.7384)>.0002,walk
      page.locator('#terrain').uncheck()
      expect(hud).to_have_text('Waiting for terrain-relative camera',timeout=10000)
      page.locator('#terrain').check()
      expect(hud).to_contain_text('First person',timeout=30000)
      restored=snapshot(hud);assert .5<restored['camera-agl']<4,restored
    if live:
      result['poses']['walk']=walk;result['walk_start_status']=page.locator('#travel-status').inner_text()
      checkpoint('walk numeric checks passed')
      capture('walk')
    page.get_by_label('View',exact=True).select_option('third')
    expect(hud).to_contain_text('Third person',timeout=30000)
    third=snapshot(hud);assert 2.5<third['camera-agl']<7,third
    assert abs(third['camera-lat']-third['subject-lat'])+abs(third['camera-lng']-third['subject-lng'])>.00002,third
    result['poses']['third']=third;checkpoint('third numeric checks passed')
    page.get_by_label('View',exact=True).select_option('first')
    expect(hud).to_contain_text('First person',timeout=30000)
    first_again=snapshot(hud);assert .5<first_again['camera-agl']<4,first_again
    result['poses']['first_again']=first_again;checkpoint('first restored numeric checks passed')
    page.get_by_role('button',name='Fly',exact=True).click()
    expect(note).to_have_attribute('data-road-material-layers','0')
    expect(note).not_to_contain_text('Illustrative street materials')
    expect(hud).to_contain_text('fly',timeout=60000)
    fly=snapshot(hud);assert 180<fly['camera-agl']<350,fly
    assert abs(fly['subject-lat']-first_again['subject-lat'])<.00001 and abs(fly['subject-lng']-first_again['subject-lng'])<.00001,(first_again,fly)
    result['poses']['flight']=fly;checkpoint('flight numeric checks passed')
    ascend=page.get_by_role('button',name='Ascend',exact=True)
    ascend.focus()
    ascend.press('Enter')
    page.wait_for_function('(old)=>Number(document.querySelector("#travel-readout").dataset.cameraAgl)>old',arg=fly['camera-agl'],timeout=30000)
    ascent=snapshot(hud);assert ascent['camera-agl']>fly['camera-agl'],(fly,ascent)
    if live:
      result['poses']['ascent']=ascent;checkpoint('ascent numeric checks passed')
      capture('flight')
    expect(page.locator('canvas.maplibregl-canvas')).to_have_count(1)
    page.get_by_role('button',name='Overview',exact=True).click()
    expect(hud).not_to_be_visible()
    assert responses and not errors,(responses,errors)
    if live:
      # Retain legacy pose keys for existing receipt consumers alongside stage evidence.
      result.update(result['poses']);checkpoint('numeric checks complete')
      assert not result['capture_failures'] and set(result['screenshots'])=={'walk','flight'},result['capture_failures']
      checkpoint('qualified')
    else:
      result['poses']['walk']=walk;result['poses']['ascent']=ascent;checkpoint('controlled qualified');page.screenshot(path='browser-immersive-fixture.png')
    browser.close()
