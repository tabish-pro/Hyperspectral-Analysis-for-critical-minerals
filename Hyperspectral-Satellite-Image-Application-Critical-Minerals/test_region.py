import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import numpy as np
from pyproj import Transformer
import rasterio
import app
from test_import import fixture

class RegionTests(unittest.TestCase):
    def setUp(self):
        t=tempfile.TemporaryDirectory(); self.addCleanup(t.cleanup)
        root=Path(t.name)
        p=patch.multiple(app,SCENE_ROOTS=[root],demo_analysis=None,RESULTS_FOLDER=t.name)
        p.start();self.addCleanup(p.stop)
        self.client=app.app.test_client()
        with rasterio.open(fixture(root,True),'r+') as ds:
            for i in range(1,7):
                ds.write((100*i+np.indices((12,260))[1]).astype('int16'),i)
        self.id=self.client.get('/api/enmap/scenes').json['scenes'][0]['id']
        self.xy=Transformer.from_crs(32640,4326,always_xy=True)

    def point(self,x,y):
        return list(self.xy.transform(400000+30*x,2800000-30*y))[::-1]

    def load(self,region):
        return self.client.post('/api/enmap/load',json={'id':self.id,'region':region})

    def test_rectangle(self):
        d=self.load(dict(type='rectangle',bounds=[self.point(30.1,7.9),self.point(34.9,3.1)])).json
        self.assertEqual(d['image_shape'],[5,5,6]);self.assertEqual(d['geo']['pixels'],25)
        self.assertEqual(app.demo_analysis.metadata['transform'].c,400900)
        self.assertAlmostEqual(app.demo_analysis.image_data[0,0,0],.13,places=5)
        p=self.client.post('/api/pixel_spectrum',json={'row':0,'col':0}).json
        np.testing.assert_allclose([p['latitude'],p['longitude']],self.point(30.5,3.5))

    def test_polygon(self):
        r=self.load(dict(type='polygon',coords=[self.point(2.1,1.1),self.point(7.8,1.1),self.point(2.1,6.8)]))
        self.assertEqual(r.status_code,200);self.assertEqual(r.json['geo']['pixels'],15)
        self.assertTrue(np.isnan(app.demo_analysis.image_data[-1,-1]).all())
        run=self.client.post('/api/run_analysis',json=dict(runIndices=False,runMf=False,runPca=False,runAbsorption=False,minerals=['clay'],windowId=r.json['window_id']))
        self.assertEqual(run.status_code,200,run.json.get('message'))
        s=run.json['summary']; self.assertEqual(s['image_info']['total_pixels'],15)
        self.assertAlmostEqual(s['image_info']['estimated_area_km2'],.0135)
        self.assertEqual(s['sam_matches']['clay']['valid'],15)
        self.assertEqual(s['geo']['type'],'polygon')

    def test_rejections(self):
        for x,y in [(-9,-2),(-1,3),(2,2.1),(0,260)]:
            with self.subTest(x=x):self.assertEqual(self.load(dict(type='rectangle',bounds=[self.point(x,8),self.point(y,2)])).status_code,422)
        for region in [{},dict(type='polygon',coords=[[1,1],[2,2],[2,1],[1,2]]),dict(type='rectangle',bounds=[[91,0],[92,2]])]:
            self.assertEqual(self.load(region).status_code,422)

    def test_stale_window(self):
        old=self.load(None).json['window_id'];self.load(None)
        self.assertEqual(self.client.post('/api/run_analysis',json={'windowId':old}).status_code,409)
