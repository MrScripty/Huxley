"""Actual bundled imagery on a pitched, nonflat synthetic DEM.
This proves rendering and visual light controls, not geographic terrain accuracy.
The 2021 textures are authentic source-derived bytes. All provider geometry is controlled.
"""
import hashlib, os, struct, zlib
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
# Reuse the independent PNG decoder from the other fixture without running its script.
import ast
src=Path(__file__).with_name('worldcover-100m.py'); definitions=ast.parse(src.read_text())
exec(compile(ast.Module(body=[n for n in definitions.body if isinstance(n,ast.FunctionDef) and n.name in ('rgb_samples','difference')],type_ignores=[]),str(src),'exec'))

def slope_png():
    def chunk(n,v):return struct.pack('>I',len(v))+n+v+struct.pack('>I',zlib.crc32(n+v)&0xffffffff)
    def px(x,y):
        h=50+int(100*x/255)+int(50*y/255)
        return struct.pack('>BBBB',(h+32768)//256,(h+32768)%256,0,255)
    raw=b''.join(b'\0'+b''.join(px(x,y) for x in range(256)) for y in range(256))
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')

if __name__=='__main__':
    terrain=slope_png()
    with sync_playwright() as p:
        browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        page=browser.new_page(viewport={'width':1120,'height':820})
        errors=[];dem=[];regional=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        def response(r):
            if '/terrarium/' in r.url and r.status==200:dem.append(r.url)
            if '/assets/N09E118-' in r.url and r.status==200:regional.append(r)
        page.on('response',response)
        page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
        page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(body=terrain,content_type='image/png',headers={'access-control-allow-origin':'*'}))
        page.goto(os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/'))
        expect(page.locator('#travel-status')).to_contain_text('Ready',timeout=30000)
        expect(page.locator('#terrain')).to_be_checked();expect(page.locator('#sentinel-regional')).to_be_checked();expect(page.locator('#sentinel-detail')).to_be_checked()
        page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
        date=page.locator('#sun-date');date.fill('2026-06-21T12:00');date.dispatch_event('change')
        # Local noon: test only positive solar elevation, not a hardcoded model-specific angle.
        page.wait_for_function("Number(document.querySelector('#sun-elev').textContent.replace('°',''))>60",timeout=30000)
        expect(page.locator('#elevation')).to_have_text(__import__('re').compile(r'^≈ \d+ m$'),timeout=30000)
        for _ in range(60):
            if regional and dem:break
            page.wait_for_timeout(200)
        assert regional and dem
        import base64,re
        payload=re.search(rb'data:image/webp;base64,([A-Za-z0-9+/=]+)',regional[-1].body());assert payload
        assert hashlib.sha256(base64.b64decode(payload.group(1))).hexdigest()=='f4f825eba19b1fae8848b374ed667dc8faacf4e32b18fe48e13f55c1f8254101'
        canvas=page.locator('canvas.maplibregl-canvas');box=canvas.bounding_box();assert box
        page.wait_for_timeout(1000)
        day=page.screenshot(clip=box);Path('browser-terrain-textured.png').write_bytes(day)
        page.locator('#sentinel-detail').uncheck();page.locator('#sentinel-regional').uncheck()
        page.wait_for_timeout(700)
        flat=page.screenshot(clip=box);Path('browser-terrain-map.png').write_bytes(flat)
        color_change=difference(rgb_samples(day),rgb_samples(flat));assert color_change>=.05,color_change
        page.locator('#sentinel-regional').check();page.locator('#sentinel-detail').check()
        date.fill('2026-06-21T00:00');date.dispatch_event('change')
        page.wait_for_function("Number(document.querySelector('#sun-elev').textContent.replace('°',''))<-18",timeout=30000)
        # Terrain's render-to-texture cache applies zero-transition paint on style update.
        page.wait_for_timeout(1400)
        night=page.screenshot(clip=box);Path('browser-terrain-night.png').write_bytes(night)
        night_change=difference(rgb_samples(day),rgb_samples(night));assert night_change>=.05,night_change
        assert not errors,errors
        print(f'Actual historical image on pitched synthetic DEM: {color_change:.3%} map-texture change, {night_change:.3%} daylight change, {len(dem)} fixture responses.')
        browser.close()
