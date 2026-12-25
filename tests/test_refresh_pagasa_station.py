"""Offline refresh failure and non-regression checks using synthetic provider response rows."""
import datetime as dt
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

SCRIPT=Path(__file__).resolve().parents[1]/'scripts'/'refresh-pagasa-station.py'
spec=importlib.util.spec_from_file_location('station_refresh',SCRIPT)
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
DAY=dt.date(2026,12,25)
RETRIEVED=dt.datetime(2026,12,25,23,47,7,tzinfo=dt.timezone.utc)
def row(name='air_temperature',value=25,unit='Celsius',stamp='2026-12-25T21:00:00Z',ident='0-20000-0-98618'):
    return {'type':'Feature','geometry':{'type':'Point','coordinates':[118.75861,9.74013]},'properties':{'name':name,'value':value,'units':unit,'phenomenonTime':stamp,'wigos_station_identifier':ident,'reportId':'0-20000-0-98618-202612252100','id':'0-20000-0-98618-202612252100-3'}}
def payload(rows,matched=None):
    return json.dumps({'type':'FeatureCollection','features':rows,'numberMatched':len(rows) if matched is None else matched,'numberReturned':len(rows)}).encode()
class RefreshTests(unittest.TestCase):
    def test_refuses_incomplete_or_wrong_station_response(self):
        for body in [payload([row()],2),payload([row(ident='other')]),payload([row(unit='K')]),payload([row(value=-300)]),payload([row(stamp='2026-12-26T00:00:00Z')]),payload([row(),row()])]:
            with self.assertRaises(ValueError):m.build(body,DAY,RETRIEVED)
    def test_offline_archive_cannot_overwrite_newer_snapshot(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory);raw=path/'raw.json';raw.write_bytes(payload([row()]))
            output=path/'snapshot.json';before={'schema':1,'stationId':m.STATION,'observedAtUtc':'2026-12-25T23:00:00Z'}
            output.write_text(json.dumps(before))
            args=['script','--date','2026-12-25','--response',str(raw),'--retrieved-at','2026-12-25T23:47:07Z','--output',str(output)]
            with patch('sys.argv',args):
                with self.assertRaisesRegex(ValueError,'newer dated station'):m.main()
            self.assertEqual(json.loads(output.read_text()),before)
if __name__=='__main__':unittest.main()
