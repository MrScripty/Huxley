"""Controlled fixture proves local directory ingestion and renderer elevation change.
No survey or geographic correctness claim. No external survey data is requested.
"""
import json,os,struct,tempfile,zlib
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

def png(height):
    def chunk(name,payload):return struct.pack('>I',len(payload))+name+payload+struct.pack('>I',zlib.crc32(name+payload)&0xffffffff)
    val=height+32768;pixel=bytes([val//256,val%256,0]);rows=(b'\0'+pixel*256)*256
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(rows))+chunk(b'IEND',b'')

with tempfile.TemporaryDirectory() as tmp:
    p=Path(tmp);meta={'schemaVersion':1,'source':'Synthetic controlled fixture (not a survey)','license':'Test only','surveyDate':'2025-01-01','verticalDatum':'Synthetic','nativeSpacingM':1,'zoom':14,'minX':13593,'maxX':13597,'minY':7744,'maxY':7748}
    base=png(25);local=png(125);(p/'survey.json').write_text(json.dumps(meta))
    for x in range(meta['minX'],meta['maxX']+1):
        for y in range(meta['minY'],meta['maxY']+1):
            tile=p/str(meta['zoom'])/str(x)/f'{y}.png';tile.parent.mkdir(parents=True,exist_ok=True);tile.write_bytes(local)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        page=browser.new_page(viewport={'width':1024,'height':768})
        errors=[];requests=[]
        page.on('pageerror',lambda error:errors.append(str(error)));page.on('request',lambda r:requests.append(r.url))
        page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
        page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(body=base,content_type='image/png',headers={'access-control-allow-origin':'*'}))
        page.goto(os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/'));expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=30000)
        status=page.locator('#survey-status');expect(status).to_contain_text('Default AWS terrain')
        page.get_by_text('Load your own higher-resolution elevation tiles',exact=True).click()
        page.locator('#survey-pack').set_input_files(str(p));expect(status).to_have_attribute('data-state','loaded',timeout=20000)
        expect(page.locator('#survey-proof')).to_contain_text('25 complete tiles at z14');expect(page.locator('#survey-proof')).to_contain_text('Synthetic controlled fixture')
        page.locator('#survey-enable').check();expect(status).to_have_attribute('data-state','fallback')
        page.locator('#survey-locate').click();expect(status).to_have_attribute('data-state','active',timeout=30000)
        try:
            page.wait_for_function("Math.abs(Number(document.querySelector('#survey-status').dataset.renderedElevation)-125) < .25",timeout=45000)
        finally:
            print('Local renderer receipt',status.evaluate('(e)=>({text:e.textContent,receipt:{...e.dataset}})'), 'page errors',errors,flush=True)
        expect(page.locator('#elevation')).to_have_text('≈ 25 m',timeout=30000)
        before=float(status.get_attribute('data-rendered-elevation'));assert abs(before-125)<.25,before
        canvas=page.locator('canvas.maplibregl-canvas');box=canvas.bounding_box();assert box
        page.screenshot(path='browser-local-survey.png',clip=box)
        # Travel mode must switch terrain back before starting AWS camera.
        page.get_by_role('button',name='Fly',exact=True).click();expect(status).to_have_attribute('data-state','fallback',timeout=30000)
        expect(status).to_contain_text('AWS terrain in travel modes')
        page.get_by_role('button',name='Overview',exact=True).click();page.locator('#survey-locate').click()
        expect(status).to_have_attribute('data-state','active',timeout=30000)
        page.locator('#terrain').uncheck();expect(status).to_have_attribute('data-state','fallback');expect(status).to_contain_text('Enable Terrain in 3D')
        page.locator('#terrain').check();expect(status).to_have_attribute('data-state','active',timeout=30000)
        page.locator('.places').get_by_role('button',name='El Nido',exact=True).click();expect(status).to_have_attribute('data-state','fallback',timeout=30000)
        page.locator('#survey-clear').click();expect(status).to_have_attribute('data-state','default');expect(page.locator('#survey-enable')).to_be_disabled()
        # The local protocol is consumed internally by MapLibre without HTTP.
        assert not any('huxley-survey://' in req or '/survey.json' in req for req in requests),requests
        # Malformed/partial replacement must be refused without changing the public source.
        (p/'14'/'13593'/'7744.png').unlink();page.locator('#survey-pack').set_input_files(str(p));expect(status).to_have_attribute('data-state','rejected',timeout=20000);expect(page.locator('#survey-enable')).to_be_disabled()
        assert not errors,errors
        print('User-supplied controlled local terrain 125 m renderer elevation, unchanged 25 m AWS analysis; outside, travel, toggle, unload fallback passed.')
        browser.close()
