"""Actual El Nido provider path; verify positive procedural geometry without screenshot.
No mock style, vector or elevation. This validates generated geometry, not measured
individual trees or photographed visual fidelity.
"""
import os,re,json
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
base=os.getenv('HUXLEY_BROWSER_URL','http://127.0.0.1:4173/')
receipt={'scene':'El Nido','providers':[],'status':'started','errors':[]}
path=Path('vegetation-live-evidence.json')
def save():path.write_text(json.dumps(receipt,indent=2))
with sync_playwright() as p:
 browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1024,'height':640})
 page.on('pageerror',lambda e:receipt['errors'].append(str(e)))
 def response(r):
  if r.status==200 and (('openfreemap.org/planet/' in r.url and r.url.endswith('.pbf')) or ('elevation-tiles-prod/terrarium/' in r.url and r.url.endswith('.png'))):
   receipt['providers'].append({'kind':'vector' if r.url.endswith('.pbf') else 'dem','url':r.url,'status':r.status})
  if r.status==200 and re.search(r'/assets/vegetation-mask-[01]-[01]-[^/]+\.js$',r.url):receipt.setdefault('maskAssets',[]).append(r.url)
 page.on('response',response)
 save()
 try:
  page.goto(base);expect(page.locator('#map-status')).to_contain_text('Map connected',timeout=90000)
  page.locator('.places').get_by_role('button',name='El Nido',exact=True).click(timeout=30000)
  note=page.locator('#tree-note')
  page.eval_on_selector('[data-mode="fly"]','button=>button.click()')
  expect(page.locator('#travel-readout')).to_contain_text('fly',timeout=60000)
  receipt['pose']=page.locator('#travel-readout').evaluate('el=>({...el.dataset})')
  receipt['status']='pose';save()
  expect(note).to_have_attribute('data-tree-count',re.compile(r'^[1-9]\d*$'),timeout=50000)
  receipt['geometry']=note.evaluate('el=>({...el.dataset})')
  assert int(receipt['geometry']['treeVertices'])>0
  assert any(r['kind']=='vector' for r in receipt['providers']) and any(r['kind']=='dem' for r in receipt['providers'])
  assert not receipt['errors'],receipt['errors']
  receipt['status']='passed';save()
  print('Actual El Nido vegetation geometry receipt:',receipt['geometry'],flush=True)
 except Exception as e:
  receipt['status']='failed';receipt['failure']=str(e)
  try:receipt['geometry']=note.evaluate('el=>({...el.dataset})')
  except Exception:pass
  save();raise
 finally:browser.close()
