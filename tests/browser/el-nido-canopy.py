"""Actual bundled historical canopy data rendered by the browser. Basemap alone is a controlled fixture; no live map provider claim."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as playwright:
    browser=playwright.chromium.launch(args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":1280,"height":850})
    errors=[]
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.route("https://tiles.openfreemap.org/styles/liberty",lambda route:route.fulfill(json={"version":8,"sources":{},"layers":[{"id":"background","type":"background","paint":{"background-color":"#495b53"}}]},headers={"access-control-allow-origin":"*"}))
    page.route("https://s3.amazonaws.com/elevation-tiles-prod/**",lambda route:route.fulfill(status=503,headers={"access-control-allow-origin":"*"}))
    page.goto(os.getenv("HUXLEY_BROWSER_URL","http://127.0.0.1:4173/"))
    expect(page.locator("#travel-status")).to_contain_text("Ready",timeout=30000)
    panel=page.locator("section").filter(has=page.get_by_role("heading",name="El Nido modeled canopy height",exact=True))
    expect(panel).to_have_count(1)
    expect(panel).to_contain_text("12 Dec 2016")
    expect(panel).to_contain_text("not surveyed individual tree heights")
    expect(panel).to_contain_text("zero means reported zero and is not proof of absent trees")
    expect(panel.locator("[data-canopy-summary]")).to_contain_text("5,291/16,384")
    expect(panel.locator("[data-canopy-summary]")).to_contain_text("max 16 m")
    probe=panel.locator("[data-canopy-probe]")
    expect(probe).to_contain_text("outside this historical sample")
    page.locator(".places").get_by_role("button",name="El Nido",exact=True).click()
    expect(probe).to_contain_text("0 m modeled canopy height, source cell row 64, column 64")
    canvas=panel.locator("[data-canopy-grid]")
    pixels=canvas.evaluate("(c)=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return {width:c.width,height:c.height,zero:Array.from(d.slice(0,4)),positive:Array.from(d.slice(4,8)),center:Array.from(d.slice(4*(64*128+64),4*(64*128+64)+4))}}")
    assert pixels=={"width":128,"height":128,"zero":[24,36,32,255],"positive":[43,73,34,255],"center":[24,36,32,255]},pixels
    Path("browser-canopy-source.png").write_bytes(panel.screenshot())
    page.locator(".places").get_by_role("button",name="Puerto Princesa",exact=True).click()
    expect(probe).to_contain_text("outside this historical sample")
    expect(probe).not_to_contain_text("row 64")
    assert not errors,errors
    browser.close()
