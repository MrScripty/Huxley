"""Actual browser camera geometry on deterministic flat DEM and optional real public data.
Synthetic mode verifies a numerical elevation/pose contract, not real geographic elevation.
Live mode verifies provider and ground-relative control without claiming survey accuracy.
"""
import os, math, struct, zlib, json, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
live=os.getenv('HUXLEY_LIVE_BROWSER')=='1'
def flat_png():
    def chunk(n,v):return struct.pack('>I',len(v))+n+v+struct.pack('>I',zlib.crc32(n+v)&0xffffffff)
    raw=(b'\0'+bytes((128,120,0,255))*256)*256
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')
def number(hud,name):return float(hud.get_attribute(name))
def snapshot(hud):
    expect(hud).to_have_attribute('data-camera-agl',pattern,timeout=60000)
    return {k:number(hud,'data-'+k) for k in ['camera-agl','subject-lat','subject-lng','camera-lat','camera-lng','actual-pitch','target-pitch']}
import re
pattern=re.compile(r'^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$')
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1280,'height':850})
    errors=[];responses=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.on('response',lambda r:responses.append(r.url) if 'elevation-tiles-prod/terrarium/' in r.url and r.status==200 else None)
    if not live:
      page.route('https://tiles.openfreemap.org/styles/liberty',lambda route:route.fulfill(json={'version':8,'sources':{},'layers':[{'id':'background','type':'background','paint':{'background-color':'#495b53'}}]},headers={'access-control-allow-origin':'*'}))
      page.route('https://s3.amazonaws.com/elevation-tiles-prod/**',lambda route:route.fulfill(body=flat_png(),content_type='image/png',headers={'access-control-allow-origin':'*'}))
    page.goto('http://127.0.0.1:4173/')
    expect(page.locator('#map-status')).to_contain_text('Map connected',timeout=90000)
    page.locator('.places').get_by_role('button',name='Puerto Princesa',exact=True).click()
    expect(page.locator('#elevation')).to_have_text(re.compile(r'^≈ -?\d+ m$'),timeout=45000)
    page.get_by_role('button',name='Walk',exact=True).click()
    hud=page.locator('#travel-readout');walk=snapshot(hud)
    assert .5<walk['camera-agl']<4,walk
    assert abs(walk['camera-lat']-walk['subject-lat'])<.00003 and abs(walk['camera-lng']-walk['subject-lng'])<.00003,walk
    assert abs(walk['actual-pitch']-walk['target-pitch'])<1,walk
    if not live:
      page.locator('#terrain').uncheck()
      expect(hud).to_have_text('Waiting for terrain-relative camera',timeout=10000)
      page.locator('#terrain').check()
      expect(hud).to_contain_text('First person',timeout=30000)
      restored=snapshot(hud);assert .5<restored['camera-agl']<4,restored
    if live: page.screenshot(path='immersive-live-walk.png',timeout=40000)
    page.get_by_label('View',exact=True).select_option('third')
    expect(hud).to_contain_text('Third person',timeout=30000)
    third=snapshot(hud);assert 2.5<third['camera-agl']<7,third
    assert abs(third['camera-lat']-third['subject-lat'])+abs(third['camera-lng']-third['subject-lng'])>.00002,third
    page.get_by_label('View',exact=True).select_option('first')
    expect(hud).to_contain_text('First person',timeout=30000)
    first_again=snapshot(hud);assert .5<first_again['camera-agl']<4,first_again
    page.get_by_role('button',name='Fly',exact=True).click()
    expect(hud).to_contain_text('fly',timeout=60000)
    fly=snapshot(hud);assert 180<fly['camera-agl']<350,fly
    assert abs(fly['subject-lat']-first_again['subject-lat'])<.00001 and abs(fly['subject-lng']-first_again['subject-lng'])<.00001,(first_again,fly)
    ascend=page.get_by_role('button',name='Ascend',exact=True)
    ascend.focus()
    ascend.press('Enter')
    page.wait_for_function('(old)=>Number(document.querySelector("#travel-readout").dataset.cameraAgl)>old',arg=fly['camera-agl'],timeout=30000)
    ascent=snapshot(hud);assert ascent['camera-agl']>fly['camera-agl'],(fly,ascent)
    if live: page.screenshot(path='immersive-live-flight.png',timeout=40000)
    expect(page.locator('canvas.maplibregl-canvas')).to_have_count(1)
    page.get_by_role('button',name='Overview',exact=True).click()
    expect(hud).not_to_be_visible()
    assert responses and not errors,(responses,errors)
    if live:Path('immersive-live-evidence.json').write_text(json.dumps({'walk':walk,'third':third,'flight':fly,'ascent':ascent,'dem_responses':len(responses)},indent=2)+'\n')
    else: page.screenshot(path='browser-immersive-fixture.png')
    browser.close()
