"""Chromium rendering/click regression using actual bundled geometry/statistics.
Only external basemap style and DEM are replaced/unavailable. No live tile claim.
Run with built app served at http://127.0.0.1:4173/ (or HUXLEY_BROWSER_URL).
"""
import os
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("HUXLEY_BROWSER_URL", "http://127.0.0.1:4173/")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=[
        "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    ])
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    errors = []
    data_responses = {}
    page.on("pageerror", lambda error: errors.append(str(error)))
    def record_response(response):
        for name in ("administrative-boundaries.geojson", "socioeconomic.json", "administrative-crosswalk.json"):
            if response.url.endswith("/data/" + name):
                data_responses[name] = response.status
    page.on("response", record_response)
    page.route("https://tiles.openfreemap.org/styles/liberty", lambda route: route.fulfill(json={
        "version": 8, "sources": {},
        "layers": [{"id":"background","type":"background","paint":{"background-color":"#495b53"}}],
    }, headers={"access-control-allow-origin":"*"}))
    page.route("https://s3.amazonaws.com/elevation-tiles-prod/**", lambda route: route.fulfill(
        status=503, headers={"access-control-allow-origin":"*"}))
    page.goto(BASE)
    expect(page.locator("canvas.maplibregl-canvas")).to_have_count(1, timeout=30000)
    expect(page.locator("#travel-status")).to_contain_text("Ready", timeout=30000)
    page.locator("#terrain").uncheck()
    page.locator("#administrative").check()
    status = page.locator("#administrative-status")
    expect(status).to_contain_text("23 simplified areas", timeout=30000)
    expect(status).to_contain_text("Kalayaan")
    expect(status).to_contain_text("Puerto Princesa HUC is separate")
    assert all(data_responses.get(name)==200 for name in (
        "administrative-boundaries.geojson","socioeconomic.json","administrative-crosswalk.json"
    )), data_responses
    # Use sourced town view, then click a modest offset from selected map center
    # to avoid the probe marker; source simplification is not legal accuracy.
    cases = [
        ("Aborlan", "39,972", "municipality"),
        ("Puerto Princesa", "316,384", "independent HUC"),
    ]
    canvas = page.locator("canvas.maplibregl-canvas")
    for city, count, scope in cases:
        page.locator(".places").get_by_role("button", name=city, exact=True).click()
        # Wait actual map animation; click lies close to verified interior town
        # center, not on a synthetic fixture geometry or an injected event.
        page.wait_for_timeout(1800)
        bounds = canvas.bounding_box()
        assert bounds
        page.mouse.click(bounds["x"]+bounds["width"]/2-28, bounds["y"]+bounds["height"]/2-10)
        expect(status).to_contain_text(city, timeout=10000)
        expect(status).to_contain_text(count)
        expect(status).to_contain_text("2024-07-01")
        expect(status).to_contain_text(scope)
        expect(status).to_contain_text("simplified area")
    # Census summary remains separate; no geometry for the unavailable Kalayaan.
    selector = page.get_by_role("combobox", name="Official statistical area")
    selector.select_option("kalayaan")
    expect(page.locator("#economy")).to_contain_text("406")
    expect(page.locator("#economy")).to_contain_text("Municipal GDP not available")
    assert not errors, errors
    browser.close()
