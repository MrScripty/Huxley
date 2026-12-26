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
        # Wait bounded map render; click lies close to verified interior town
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
    # Search from near the top of the sidebar, keyboard-open the collapsed
    # index, and navigate actual source-backed results using the real selector.
    # Missing Kalayaan polygon does not make its census unavailable.
    search_summary = page.locator("aside summary").filter(has_text="Find data & sources")
    expect(search_summary).to_have_count(1)
    assert search_summary.evaluate(
        "(el) => el.closest('section').previousElementSibling.classList.contains('aside-head')"
    ), "Discovery must remain immediately below the sidebar heading"
    search_summary.focus()
    search_summary.press("Enter")
    search = page.get_by_role("searchbox", name="Search atlas data")
    expect(search).to_be_visible()
    search.fill("Kalayaan")
    result = page.get_by_role("button", name="Open panel for Kalayaan population")
    expect(result).to_be_visible(timeout=15000)
    expect(page.get_by_text("Kalayaan mapped boundary", exact=True)).to_have_count(0)
    selector = page.get_by_role("combobox", name="Official statistical area")
    # Activate via keyboard; no direct change of the statistical area in test.
    result.focus()
    result.press("Enter")
    expect(selector).to_have_value("kalayaan")
    expect(page.locator("#economy h2")).to_be_focused()
    expect(page.locator("aside").get_by_text("Opened Kalayaan population.", exact=True)).to_have_count(1)
    # Search a sourced HUC GDP result and verify it navigates the same selector.
    search.fill("Puerto Princesa HUC GDP")
    city_result = page.get_by_role("button", name="Open panel for Puerto Princesa HUC GDP and sector shares")
    expect(city_result).to_be_visible()
    city_result.focus()
    city_result.press("Enter")
    expect(selector).to_have_value("puerto-princesa")
    expect(page.locator("#economy")).to_contain_text("316,384")
    expect(page.locator("#economy")).to_contain_text("2025 real GDP")
    # Return to absent-geometry Kalayaan through discovery before final assertion.
    search.fill("Kalayaan population")
    result.focus()
    result.press("Enter")
    expect(selector).to_have_value("kalayaan")
    expect(page.locator("#economy")).to_contain_text("406")
    expect(page.locator("#economy")).to_contain_text("Municipal GDP not available")
    # All research views share the exact selected area. Use map click first,
    # then the discovery index (which must dispatch the same selection change).
    workforce = page.locator("#economy details").filter(has=page.locator("summary").get_by_text("Resident workforce • 2020", exact=True))
    comparison = page.locator("#economy details").filter(has=page.locator("summary").get_by_text("Compare two administrative areas", exact=True))
    workforce.locator("summary").click()
    comparison.locator("summary").click()
    # Kalayaan has census/workforce evidence, no boundary or GDP. This state
    # came from keyboard search, not an injected selector event.
    expect(workforce).to_contain_text("56 of 63")
    expect(workforce).to_contain_text("Source dash")
    expect(comparison.locator("thead")).to_contain_text("Kalayaan")
    expect(comparison.locator("tbody tr").filter(has_text="Real GDP").first).to_contain_text("Unavailable for area")
    # Compare province against HUC, never use city GDP to fill province or town.
    search.fill("Puerto Princesa HUC GDP")
    city_result.focus()
    city_result.press("Enter")
    expect(selector).to_have_value("puerto-princesa")
    expect(workforce).to_contain_text("115,712 of 216,515")
    secondary = page.get_by_role("combobox", name="Compare against statistical area")
    secondary.select_option("palawan-province")
    expect(comparison.locator("thead")).to_contain_text("City of Puerto Princesa")
    expect(comparison.locator("thead")).to_contain_text("Palawan Province (excluding Puerto Princesa)")
    gdp = comparison.locator("tbody tr").filter(has=page.get_by_role("rowheader", name="Real GDP", exact=True))
    expect(gdp.locator("td").nth(0)).to_contain_text("68,000,000,000")
    expect(gdp.locator("td").nth(1)).to_contain_text("130,960,000,000")
    # Click a verified ordinary municipality on the real stored polygons.
    page.locator(".places").get_by_role("button", name="Aborlan", exact=True).click()
    page.wait_for_timeout(1800)
    bounds = canvas.bounding_box()
    assert bounds
    page.mouse.click(bounds["x"]+bounds["width"]/2-28, bounds["y"]+bounds["height"]/2-10)
    expect(selector).to_have_value("aborlan")
    # Do not leave city or provincial output in the municipal primary view.
    expect(page.locator("#economy .callout").first).to_contain_text("Municipal GDP not available")
    expect(workforce).to_contain_text("12,317 of 25,927")
    expect(comparison.locator("thead")).to_contain_text("Aborlan")
    expect(gdp.locator("td").nth(0)).to_contain_text("Unavailable for area")
    household=page.locator('#economy details').filter(has=page.locator('summary').get_by_text('Households & historical internet access',exact=True))
    household.locator('summary').click()
    expect(household).to_contain_text('10,291 households')
    expect(household).to_contain_text('4,372 of 9,715')
    expect(household).to_contain_text('45.0%')
    density=comparison.locator('tbody tr').filter(has=page.get_by_role('rowheader',name='Population density (2024 census)',exact=True))
    expect(density.locator('td').nth(0)).to_contain_text('62 persons/km²')
    selector.select_option('')
    expect(household).to_contain_text('No matching reporting area; no substituted values.')
    expect(household).not_to_contain_text('10,291 households')
    assert not errors, errors
    browser.close()
