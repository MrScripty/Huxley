"""Synthetic DEM provider fixture to exercise real browser decode/calculation/state wiring.
Does not establish measured elevation or provider availability."""
import re
import struct
import zlib
from playwright.sync_api import sync_playwright, expect

def flat_png():
    # Terrarium opaque RGBA 128,0,0,255 maps to 0 metres. Python stdlib only.
    def chunk(name, payload):
        return struct.pack('>I',len(payload))+name+payload+struct.pack('>I',zlib.crc32(name+payload)&0xffffffff)
    raw=(b'\x00'+bytes((128,0,0,255))*256)*256
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')

def extract(pattern, text):
    value=re.search(pattern,text)
    assert value, (pattern,text)
    return tuple(float(v) for v in value.groups())

with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
    png=flat_png()
    delayed_dem=[]
    hold_dem=False
    def dem_route(route):
        if hold_dem: delayed_dem.append(route)
        else: route.fulfill(body=png,content_type='image/png',headers={'access-control-allow-origin':'*'})
    page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',dem_route)
    page.goto('http://127.0.0.1:4173/')
    expect(page.locator('#map-status')).to_contain_text('Map connected',timeout=30000)
    freshwater=page.locator('#resources').filter(has=page.get_by_role('heading',name='Freshwater catchments — Puerto Princesa City'))
    expect(freshwater).to_contain_text('115,610 ha')
    freshwater.get_by_text('Compare 11 reported basins',exact=True).click()
    expect(freshwater).to_contain_text('Babuyan River · 28,786 ha · 24.90%')
    expect(freshwater.locator('[data-watershed-list] > div')).to_have_count(11)
    expect(freshwater).to_contain_text('underlying boundary-survey year not reported')
    expect(page.locator('#elevation')).to_have_text('≈ 0 m',timeout=30000)
    expect(page.locator('#flood-result')).to_contain_text('Below',timeout=15000)
    terrain=page.locator('section').filter(has=page.get_by_role('heading',name='Terrain analysis',exact=True))
    terrain.get_by_role('button',name='Load local terrain').click()
    expect(terrain.locator('[data-info]')).to_contain_text('DEM tile z12',timeout=30000)
    terrain.get_by_label('Seed column (west to east)').fill('128')
    terrain.get_by_label('Seed row (north to south)').fill('128')
    terrain.get_by_role('button',name='Set water seed from grid coordinates').click()
    terrain.get_by_label('Water level above DEM datum (m)').fill('0')
    terrain.get_by_role('button',name='Screen coastal connectivity').click()
    expect(terrain.locator('[data-info]')).to_contain_text('Confirm this seed interpretation')
    terrain.get_by_label('I interpret this selected cell as a water source for this hypothetical screening scenario.').check()
    terrain.get_by_role('button',name='Screen coastal connectivity').click()
    expect(terrain.locator('[data-info]')).to_contain_text('Connected area including existing water:',timeout=30000)
    expect(terrain.locator('[data-info]')).to_contain_text('Missing: 0 cells.')
    area=extract(r'Connected area including existing water:\s*([\d.]+) km²',terrain.locator('[data-info]').inner_text())[0]
    # Whole tile with approximately 37–38 m samples, area ~90–96 km².
    assert 85 < area < 100, area
    terrain.get_by_label('Water level above DEM datum (m)').fill('-1')
    expect(terrain.locator('[data-info]')).to_contain_text('Water level changed')
    expect(terrain.get_by_label('I interpret this selected cell as a water source for this hypothetical screening scenario.')).not_to_be_checked()
    terrain.get_by_label('I interpret this selected cell as a water source for this hypothetical screening scenario.').check()
    terrain.get_by_role('button',name='Screen coastal connectivity').click()
    expect(terrain.locator('[data-info]')).to_contain_text('missing or above',timeout=15000)
    solar=page.locator('section').filter(has=page.get_by_role('heading',name='Daily terrain sunlight screening',exact=True))
    solar.get_by_label('Philippine local date').fill('2026-03-20')
    solar.get_by_role('button',name='Evaluate selected point').click()
    expect(solar.locator('[data-intervals] span')).to_have_count(144,timeout=30000)
    text=solar.locator('[role=status]').inner_text()
    daylight=extract(r'geometric daylight ([\d.]+) h',text)[0]
    clear_low,clear_high=extract(r'locally clear ([\d.]+)–([\d.]+) h',text)
    blocked=extract(r'known terrain-shadowed ([\d.]+) h',text)[0]
    unresolved=extract(r'unresolved daylight ([\d.]+) h',text)[0]
    assert 11.5 < daylight < 12.5 and blocked==0,text
    assert abs(clear_low+blocked+unresolved-daylight)<=.2 and abs(clear_low+unresolved-clear_high)<=.2,text
    lo,hi=extract(r'Direct incidence equivalent ([\d.]+)–([\d.]+) h',text)
    assert 0<lo<=hi<=daylight,text
    assert 'Slope 0.0°' in text,text
    solar.get_by_label('Philippine local date').fill('2026-06-20')
    expect(solar.locator('[data-intervals] span')).to_have_count(0)
    solar.get_by_role('button',name='Evaluate selected point').click()
    expect(solar.locator('[data-intervals] span')).to_have_count(144,timeout=30000)
    solar.get_by_role('button',name='Compare 12 representative dates').click()
    expect(solar.locator('[data-seasonal] tbody tr')).to_have_count(12,timeout=30000)
    expect(solar.locator('[data-seasonal]')).to_contain_text('not monthly averages or annual energy')
    climate=page.locator('section').filter(has=page.get_by_role('heading',name='Climate & rainfall seasonality',exact=True))
    climate.locator('select[data-station]').select_option(label='Coron')
    climate.locator('select[data-month]').select_option(label='Jul')
    climate.get_by_label('Horizontal catchment or roof area (m²)').fill('100')
    expect(climate.locator('[data-summary]')).to_contain_text('521.5 mm')
    assert re.search(r'52[,. ]?150 L',climate.locator('[data-water]').inner_text())
    page.locator('.places').get_by_role('button',name='El Nido',exact=True).click()
    expect(solar.locator('[role=status]')).to_contain_text('Map point changed',timeout=10000)
    expect(solar.locator('[data-intervals] span')).to_have_count(0)
    expect(solar.locator('[data-seasonal] tbody tr')).to_have_count(0)
    expect(terrain.locator('[data-info]')).to_contain_text('Selected map point changed',timeout=10000)
    rain=page.locator('section').filter(has=page.get_by_role('heading',name='Closed rainfall redistribution sandbox',exact=True))
    rain.get_by_role('button',name='Run local rain scenario').click()
    expect(rain.locator('[data-status]')).to_contain_text('Confirm the dry and sealed-domain assumption')
    rain.locator('[data-accept]').check()
    rain.locator('[data-duration]').fill('30')
    map_overlay=rain.get_by_label('Show current modeled rainfall depth on the geographic map')
    map_overlay.check()
    rain.get_by_role('button',name='Run local rain scenario').click()
    result=rain.locator('[data-status]')
    expect(result).to_contain_text('Completed numerical scenario',timeout=30000)
    expect(result).to_contain_text('max modeled water depth ≈ 0.05 m')
    text=result.inner_text()
    area=extract(r'wet area ≈ (\d+) m²',text)[0]
    volume=extract(r'rain volume ≈ (\d+) m³',text)[0]
    final=extract(r'final volume ≈ (\d+) m³',text)[0]
    assert 1_200_000<area<1_700_000 and abs(volume-final)<=1 and abs(volume-area*.05)<2,(area,volume,final)
    map_preview=rain.locator('[data-rain-map-status]')
    expect(map_preview).to_contain_text('Map-aligned completed rainfall model at 30.00 of 30.00 min')
    expect(map_preview).to_contain_text('outside this crop is unmodeled')
    map_overlay.uncheck()
    expect(map_preview).to_have_text('')
    map_overlay.check()
    expect(map_preview).to_contain_text('Map-aligned completed rainfall model')
    reading=rain.locator('[data-depth-reading]')
    depth_row=rain.get_by_label('Depth grid row')
    depth_col=rain.get_by_label('Depth grid column')
    expect(depth_row).to_be_enabled()
    depth_row.fill('1')
    depth_col.fill('1')
    expect(reading).to_contain_text('Row 1, column 1; source cell centre')
    expect(reading).to_contain_text('Modeled water depth 0.050 m')
    expect(reading).to_contain_text('Completed scenario at 30.00 of 30.00 min')
    depth_row.press('ArrowUp')
    expect(reading).to_contain_text('Row 2, column 1; source cell centre')
    depth_row.fill('25')
    depth_col.fill('25')
    keyboard_reading=reading.inner_text()
    depth_row.fill('1')
    depth_col.fill('1')
    canvas=rain.locator('[data-depth]')
    canvas.scroll_into_view_if_needed()
    rect=canvas.bounding_box()
    assert rect and rect['width']>0 and rect['height']>0
    page.mouse.click(rect['x']+rect['width']*.765625,rect['y']+rect['height']*.765625)
    expect(depth_row).to_have_value('25')
    expect(depth_col).to_have_value('25')
    expect(reading).to_contain_text('Row 25, column 25; source cell centre')
    expect(reading).to_have_text(keyboard_reading)
    rain.locator('[data-rain]').fill('150')
    expect(map_preview).to_have_text('')
    expect(depth_row).to_be_disabled()
    expect(reading).to_have_text('No current scenario to inspect.')
    expect(result).to_contain_text('Scenario changed; run again')
    hold_dem=True
    rain.get_by_role('button',name='Run local rain scenario').click()
    expect(result).to_contain_text('Loading local DEM')
    cancel=rain.get_by_role('button',name='Cancel',exact=True)
    expect(cancel).to_be_enabled()
    cancel.click()
    hold_dem=False
    for pending in delayed_dem:
        try: pending.abort()
        except Exception: pass
    expect(result).to_contain_text('Scenario cancelled; no result retained')
    expect(map_preview).to_have_text('')
    expect(depth_row).to_be_disabled()
    expect(reading).to_have_text('No current scenario to inspect.')
    tides=page.locator('section').filter(has=page.get_by_role('heading',name='Historical coastal gauge record',exact=True))
    tides.get_by_role('button',name='Load archived hourly samples').click()
    expect(tides.locator('[data-tide-status]')).to_contain_text('101/120 hourly readings; 19 unavailable',timeout=15000)
    expect(tides.locator('[data-tide-status]')).to_contain_text('1.160–2.910 m relative to station zero')
    expect(tides.locator('[data-chart] path')).to_have_count(2)
    page.locator('.places').get_by_role('button',name='Aborlan',exact=True).click()
    expect(result).not_to_contain_text('Completed numerical scenario')
    page.screenshot(path='browser-environmental-fixture.png')
    assert not errors, errors
    browser.close()
