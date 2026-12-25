"""Manually refresh the public, unrestricted WMO-core PAGASA Puerto Princesa station snapshot.
No key, scheduler, arbitrary endpoint, or alert inference. One bounded day query each run.
By default the date is the current UTC day; --date permits daytime archive replay.
Use --response with a previously captured official JSON only to reproduce offline.
"""
import argparse
import datetime as dt
import hashlib
import json
import math
import os
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BASE='https://wis.pagasa.dost.gov.ph/oapi/collections/urn:wmo:md:ph-pagasa:core.surface-based-observations.synop/items'
STATION='0-20000-0-98618'
FIELDS={'air_temperature':('Celsius',-273.15,80),'dewpoint_temperature':('Celsius',-273.15,80),'relative_humidity':('%',0,100),'pressure_reduced_to_mean_sea_level':('hPa',800,1100),'horizontal_visibility':('m',0,100000)}
def query(day):
    end=day+dt.timedelta(days=1)
    return BASE+'?'+urlencode({'f':'json','limit':200,'wigos_station_identifier':STATION,'datetime':f'{day}T00:00:00Z/{end}T00:00:00Z'})
def parse_time(value):
    return dt.datetime.fromisoformat(value.replace('Z','+00:00'))
def build(body,day,retrieved):
    root=json.loads(body)
    records=root.get('features')
    if root.get('type')!='FeatureCollection' or not isinstance(records,list) or len(records)!=root.get('numberMatched') or len(records)!=root.get('numberReturned') or not 0<len(records)<=200:
        raise ValueError('No complete bounded station-day response')
    selected=[]
    for feature in records:
        p=feature['properties'];g=feature['geometry']
        if p.get('wigos_station_identifier')!=STATION or g.get('type')!='Point':raise ValueError('Station identity mismatch')
        if p.get('name') not in FIELDS:continue  # omit interval quantities and ambiguous code fields
        stamp=parse_time(p['phenomenonTime'])
        if stamp.tzinfo is None or stamp.utcoffset()!=dt.timedelta(0) or stamp.date()!=day or stamp>retrieved+dt.timedelta(minutes=5):raise ValueError('Station observation time outside UTC query or future')
        selected.append((stamp,p,g))
    if not selected:raise ValueError('No supported instantaneous station observations')
    latest=max(x[0] for x in selected)
    readings={}
    coords=set()
    reports=set()
    for stamp,p,g in selected:
        if stamp!=latest:continue
        x,y=g['coordinates'][:2]
        if not all(isinstance(v,(int,float)) and math.isfinite(v) for v in (x,y)) or abs(x-118.75861)>.05 or abs(y-9.74013)>.05:raise ValueError('Unexpected station location')
        coords.add((x,y));reports.add(p.get('reportId'))
        name=p.get('name')
        if name not in FIELDS:continue
        unit,minimum,maximum=FIELDS[name];v=p.get('value')
        if p.get('units')!=unit or not isinstance(v,(int,float)) or isinstance(v,bool) or not math.isfinite(v) or not minimum<=v<=maximum:continue
        if name in readings:raise ValueError('Ambiguous repeated supported station field')
        readings[name]={'value':v,'unit':unit,'recordId':p['id']}
    if len(coords)!=1 or len(reports)!=1 or None in reports or not readings:raise ValueError('Latest report has inconsistent station or no accepted fields')
    lon,lat=coords.pop()
    return {'schema':1,'stationId':STATION,'stationName':'Puerto Princesa','latitude':lat,'longitude':lon,'sourceUrl':query(day),'queryDateUtc':str(day),'retrievedAtUtc':retrieved.isoformat(timespec='seconds').replace('+00:00','Z'),'observedAtUtc':latest.isoformat(timespec='seconds').replace('+00:00','Z'),'reportId':reports.pop(),'numberMatched':len(records),'responseSha256':hashlib.sha256(body).hexdigest(),'dataPolicy':'WMO core, free and unrestricted','publisher':'PAGASA WIS2','readings':readings}
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--date',type=dt.date.fromisoformat,default=dt.datetime.now(dt.timezone.utc).date())
    parser.add_argument('--response',type=Path);parser.add_argument('--retrieved-at')
    parser.add_argument('--output',type=Path,default=Path('public/data/pagasa-station-observation.json'))
    args=parser.parse_args()
    if args.response:
        if not args.retrieved_at:parser.error('--response requires original --retrieved-at UTC')
        retrieved=parse_time(args.retrieved_at);body=args.response.read_bytes()
    else:
        if args.retrieved_at:parser.error('retrieval timestamp is generated for network responses')
        request=Request(query(args.date),headers={'User-Agent':'Huxley public station snapshot','Accept':'application/geo+json, application/json'})
        with urlopen(request,timeout=40) as response:
            body=response.read(2_000_001)
        if len(body)>2_000_000:raise ValueError('Station response exceeded size cap')
        retrieved=dt.datetime.now(dt.timezone.utc)
    if retrieved.tzinfo is None or retrieved.utcoffset()!=dt.timedelta(0):raise ValueError('Retrieval time must be UTC')
    snapshot=build(body,args.date,retrieved)
    if not args.response and (retrieved-parse_time(snapshot['observedAtUtc']))>dt.timedelta(hours=6):raise ValueError('Newest station reading is too old for refresh; prior dated snapshot preserved')
    if args.output.exists():
        prior=json.loads(args.output.read_text())
        if prior.get('schema')!=1 or prior.get('stationId')!=STATION:
            raise ValueError('Existing output is not the expected station snapshot; choose another output')
        if parse_time(prior['observedAtUtc'])>parse_time(snapshot['observedAtUtc']):
            raise ValueError('Archive would replace a newer dated station observation; choose another output')
    args.output.parent.mkdir(parents=True,exist_ok=True)
    temporary=args.output.with_suffix('.tmp')
    temporary.write_text(json.dumps(snapshot,indent=2)+'\n')
    os.replace(temporary,args.output)
    print('Saved dated station observation '+snapshot['observedAtUtc'])
if __name__=='__main__':main()
