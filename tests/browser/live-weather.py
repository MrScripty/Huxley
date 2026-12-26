"""Opt-in real Open-Meteo browser acceptance, unlike deterministic weather freshness.
Exactly two explicit forecast requests at a public town / nearby coast. No API
credentials, no provider mocking, no inference from HTTP alone. Failure is
not success: a rejected marine response is recorded, then the script fails.
"""
import datetime as dt
import hashlib
import struct
import json
import math
import os
import re
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

POINT=(9.7392,118.7384)
URL=os.getenv('HUXLEY_PREVIEW_URL','http://127.0.0.1:4173/')
HOSTS={'weather':'api.open-meteo.com','marine':'marine-api.open-meteo.com'}
report={'kind':'live-weather-browser','run_at':dt.datetime.now(dt.timezone.utc).isoformat(),'observations':{},'failures':[],'screenshots':{},'capture_failures':[]}
def checkpoint(stage):
    report['last_stage']=stage
    Path('live-weather-evidence.json').write_text(json.dumps(report,indent=2)+'\n')
def capture(page,name):
    checkpoint(name+' screenshot started')
    try:
        panel=page.locator('#live-feeds')
        bounds=panel.evaluate("""element => {
            element.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
            const r=element.getBoundingClientRect();
            return {x:r.x,y:r.y,width:r.width,height:r.height};
        }""",timeout=20000)
        viewport=page.viewport_size
        assert bounds and viewport and bounds['width']>0 and bounds['height']>0
        # Capture a fixed, bounded viewport rectangle, retaining actual displayed panel pixels.
        x=max(0,math.floor(bounds['x']));y=max(0,math.floor(bounds['y']))
        width=min(viewport['width']-x,math.ceil(bounds['x']+bounds['width'])-x)
        height=min(viewport['height']-y,math.ceil(bounds['y']+bounds['height'])-y)
        assert width>0 and height>0 and width>=bounds['width']-1 and height>=bounds['height']-1,(bounds,viewport)
        blob=page.screenshot(clip={'x':x,'y':y,'width':width,'height':height},scale='css',timeout=20000)
        assert blob[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',blob[16:24])==(width,height)
        Path('live-weather-'+name+'.png').write_bytes(blob)
        report['screenshots'][name]={'width':width,'height':height,'sha256':hashlib.sha256(blob).hexdigest()}
    except Exception as error:
        report['capture_failures'].append({'stage':name,'error':str(error)})
    checkpoint(name+' screenshot attempted')
def utc(s):
    return dt.datetime.fromisoformat(s.replace('Z','+00:00'))
def coordinate(a,b):
    return f'{a:.3f}, {b:.3f}'
def verify(kind,response,text):
    assert response.status==200,f'{kind}: HTTP {response.status}'
    raw=response.json()
    query=parse_qs(urlparse(response.url).query)
    assert abs(float(query['latitude'][0])-POINT[0])<1e-7
    assert abs(float(query['longitude'][0])-POINT[1])<1e-7
    assert query['timezone']==['GMT']
    assert raw.get('utc_offset_seconds')==0
    grid=(raw['latitude'],raw['longitude'])
    assert all(isinstance(v,(int,float)) and math.isfinite(v) for v in grid)
    assert -90<=grid[0]<=90 and -180<=grid[1]<=180
    stamp=utc(raw['current']['time']+'Z')
    # A rendered label must represent actual provider timestamp, not fetch time.
    assert stamp.strftime('%Y-%m-%dT%H:%M:%S.000Z') in text,text
    assert 'Requested: '+coordinate(*POINT) in text,text
    assert 'Model grid: '+coordinate(*grid) in text,text
    assert re.search(r'Retrieved \d{4}-\d\d-\d\dT',text),text
    symbols={'weather':('temperature_2m','Temperature'),'marine':('wave_height','Significant wave height')}
    key,label=symbols[kind]
    value=raw['current'].get(key)
    assert isinstance(value,(int,float)) and math.isfinite(value),f'{kind}: no affirmative {key} coverage'
    # UI uses locale-aware numbers (en-US explicitly selected below).
    present=re.search(rf'{label}:\s*(-?[\d,.]+)\s+([^\n]+)',text)
    assert present,text
    assert abs(float(present.group(1).replace(',',''))-value)<0.011
    assert present.group(2).strip()==raw['current_units'][key]
    return {'host':urlparse(response.url).hostname,'http_status':response.status,'valid_at_utc':stamp.isoformat(),'requested':POINT,'model_grid':grid,'validated_reading':{'key':key,'value':value,'unit':raw['current_units'][key]},'rendered':text}

try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('HUXLEY_CHROMIUM_PATH'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        page=browser.new_page(viewport={'width':1280,'height':850},locale='en-US')
        page.set_default_timeout(20000)
        provider_requests=[]
        page.on('request',lambda request:provider_requests.append(request.url) if urlparse(request.url).hostname in HOSTS.values() else None)
        page.goto(URL,wait_until='domcontentloaded')
        expect(page.locator('#map-status')).to_contain_text('Map connected',timeout=90000)
        page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
        expect(page.locator('#lat')).to_contain_text('9.73920',timeout=20000)
        expect(page.locator('#lng')).to_contain_text('118.73840',timeout=20000)
        for idx,(kind,button) in enumerate([('weather','Refresh land weather'),('marine','Refresh marine model')]):
            out=page.locator('#live-feeds .callout').nth(idx)
            try:
                with page.expect_response(lambda response:urlparse(response.url).hostname==HOSTS[kind],timeout=35000) as received:
                    page.get_by_role('button',name=button,exact=True).click()
                expect(out).not_to_contain_text('Requesting',timeout=35000)
                text=out.inner_text()
                report['observations'][kind]=verify(kind,received.value,text)
            except Exception as error:
                report['failures'].append({'kind':kind,'error':str(error),'rendered':out.inner_text()})
        assert len(provider_requests)==2,provider_requests
        checkpoint('weather and marine provider checks complete')
        capture(page,'panel')
        page.locator('.places').get_by_role('button',name='El Nido',exact=True).click()
        for idx in range(2):
            expect(page.locator('#live-feeds .callout').nth(idx)).to_contain_text('Selected point changed',timeout=20000)
        assert len(provider_requests)==2,provider_requests
        report['point_invalidation']='Both results invalidated at new point; no automatic provider calls'
        checkpoint('point invalidation checks complete')
        capture(page,'invalidated')
        browser.close()
        assert not report['failures'],report['failures']
        assert not report['capture_failures'] and set(report['screenshots'])=={'panel','invalidated'},report['capture_failures']
        checkpoint('qualified')
finally:
    Path('live-weather-evidence.json').write_text(json.dumps(report,indent=2)+'\n')
