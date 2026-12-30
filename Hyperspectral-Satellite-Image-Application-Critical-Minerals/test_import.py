import unittest, tempfile, zipfile
from pathlib import Path
from unittest.mock import patch
import numpy as np
import rasterio
import app


def fixture(root, tagged=False):
    p = root/'TEST-L2A-SPECTRAL_IMAGE.TIF'
    with rasterio.open(p,'w',driver='GTiff',width=260,height=12,count=6,dtype='int16',nodata=-9999,crs='EPSG:32640',transform=rasterio.transform.from_origin(400000,2800000,30,30)) as ds:
        for i in range(1,7):
            a=np.full((12,260),i*100,dtype='int16'); a[0,2]=-9999
            ds.write(a,i)
        if tagged:
            ds.update_tags(wavelength='450,550,650,900,1600,2200')
            ds.scales=[.001]*6
    return p


def bundle(root):
    p=fixture(root)
    xml='<specific><bandCharacterisation>'+''.join(f'<bandID number="{i}"><wavelengthCenterOfBand>{w}</wavelengthCenterOfBand><FWHMOfBand>8</FWHMOfBand><GainOfBand>0.001</GainOfBand><OffsetOfBand>0.01</OffsetOfBand></bandID>' for i,w in enumerate([450,550,650,900,1600,2200],1))+'</bandCharacterisation></specific>'
    z=root/'fixture.zip'
    with zipfile.ZipFile(z,'w') as out:
        out.writestr('scene/TEST-L2A-QL_QUALITY.TIF',b'not the cube')
        out.write(p,'scene/'+p.name); out.writestr('scene/TEST-L2A-METADATA.XML',xml)
    p.unlink(); return z


class ImportTest(unittest.TestCase):
    def setUp(self):
        t=tempfile.TemporaryDirectory(); self.addCleanup(t.cleanup); self.root=Path(t.name)
        self.client=app.app.test_client()
        for key,value in [('SCENE_ROOTS',[self.root]),('demo_analysis',None)]:
            m=patch.object(app,key,value,create=True);m.start();self.addCleanup(m.stop)

    def load(self):
        r=self.client.get('/api/enmap/scenes');self.assertEqual(r.status_code,200)
        scenes=r.json['scenes']; self.assertEqual(len(scenes),1)
        return self.client.post('/api/enmap/load',json={'id':scenes[0]['id']})

    def test_zip(self):
        bundle(self.root); d=self.load().json;self.assertTrue(d['success'],d)
        self.assertEqual(d['image_shape'],[12,256,6]);self.assertTrue(d['rgb_preview'].startswith('data:image/png'))
        self.assertEqual(app.demo_analysis.metadata['transform'].c,400060)
        self.assertAlmostEqual(app.demo_analysis.image_data[1,1,2],.31,places=5)
        self.assertEqual(self.client.post('/api/pixel_spectrum',json={'row':0,'col':0}).status_code,422)
        self.assertEqual(self.client.post('/api/pixel_spectrum',json={'row':-1}).status_code,400)

    def test_tiff(self):
        fixture(self.root,True); self.assertEqual(self.load().status_code,200)
        self.assertAlmostEqual(app.demo_analysis.image_data[1,1,2],.3,places=5)

    def test_no_guess(self):
        fixture(self.root);self.assertEqual(self.load().status_code,422); self.assertIsNone(app.demo_analysis)

    def test_unknown(self):
        self.assertEqual(self.client.post('/api/enmap/load',json={'id':'../other.tif'}).status_code,404)

    def test_ambiguous(self):
        with zipfile.ZipFile(bundle(self.root),'a') as z:z.writestr('other-SPECTRAL_IMAGE.TIF',b'bad')
        self.assertEqual(self.load().status_code,422)
