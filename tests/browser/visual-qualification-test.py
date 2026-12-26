"""Unit tests for the paired-screenshot evidence gate; no browser/network."""
import importlib.util
import io
from pathlib import Path
import struct
import tempfile
import unittest
import json
import zlib

path=Path(__file__).with_name('visual-qualification.py')
spec=importlib.util.spec_from_file_location('visual_qualification',path)
visual=importlib.util.module_from_spec(spec)
spec.loader.exec_module(visual)

def sample_png(rgb):
    width,height=80,60
    def chunk(tag,data):
        return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data)&0xffffffff)
    raw=(b'\x00'+bytes(rgb)*width)*height
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',width,height,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw))+chunk(b'IEND',b'')

class EvidenceTest(unittest.TestCase):
    def receipt(self,kind='street'):
        return {'scene':kind,'revision':'test','status':'captured','probe':{'lat':'a'},'solar':{'input':'date'},
                'pose':{k:30 for k in ('cameraLat','cameraLng','cameraAgl','actualPitch','subjectLat','subjectLng')},
                'providers':[{'kind':k,'host':'test.example','path':'/'+k,'status':200} for k in ('vector','dem')]}
    def comparison(self,a,b,with_images=True):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            for variant,receipt,color in [('baseline',a,(10,20,30)),('candidate',b,(60,50,40))]:
                (root/(variant+'.json')).write_text(json.dumps(receipt))
                if with_images:
                    (root/(variant+'.png')).write_bytes(sample_png(color))
            try:
                visual.compare(root)
                succeeded=True
            except RuntimeError:
                succeeded=False
            return succeeded,json.loads((root/'comparison.json').read_text())
    def test_sample_decoder(self):
        extent,pixels=visual.sampled_pixels(sample_png((12,34,56)))
        self.assertEqual(extent,(80,60)); self.assertEqual(set(pixels),{(12,34,56)})
    def test_match_records_pixel_change_not_realism(self):
        success,report=self.comparison(self.receipt(),self.receipt())
        self.assertTrue(success)
        self.assertEqual(report['changed_sample_percent'],100)
        self.assertTrue(report['source_bytes_identical_not_established'])
        self.assertIn('not a realism',report['interpretation'])
    def test_refuses_different_camera(self):
        a,b=self.receipt(),self.receipt(); b['pose']['cameraLat']+=.005
        success,report=self.comparison(a,b)
        self.assertFalse(success); self.assertFalse(report['pose_matches'])
    def test_requires_both_provider_kinds(self):
        a,b=self.receipt(),self.receipt(); b['providers']=b['providers'][:1]
        self.assertFalse(self.comparison(a,b)[0])
    def test_requires_both_images(self):
        self.assertFalse(self.comparison(self.receipt(),self.receipt(),False)[0])
    def test_rejects_unqualified_capture_status(self):
        a,b=self.receipt(),self.receipt(); b['status']='failed'
        self.assertFalse(self.comparison(a,b)[0])
    def test_partial_missing_metadata_is_not_a_pass(self):
        a,b=self.receipt(),self.receipt(); b.pop('solar'); b.pop('pose')
        self.assertFalse(self.comparison(a,b)[0])
    def test_same_probe_different_solar_refused(self):
        a,b=self.receipt(),self.receipt(); b['solar']['input']='another'
        self.assertFalse(self.comparison(a,b)[0])

if __name__=='__main__':
    unittest.main()
