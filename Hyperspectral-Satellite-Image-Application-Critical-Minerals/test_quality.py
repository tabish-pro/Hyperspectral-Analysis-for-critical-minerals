import tempfile, unittest, zipfile
from pathlib import Path
import numpy as np
import rasterio
from test_import import fixture, bundle
from scene_import import load_scene


def layer(root, key, values, shift=0):
    path = root / ('TEST-L2A-QL_' + key + '.TIF')
    count = 6 if key=='PIXELMASK' else 1
    a = np.zeros((count,12,260),dtype='uint8')
    if key=='QUALITY_CLASSES': a.fill(1)
    for col,value in values.items(): a[-1,1,col]=value
    with rasterio.open(path,'w',driver='GTiff',width=260,height=12,count=count,dtype='uint8',crs='EPSG:32640',transform=rasterio.transform.from_origin(400000+shift,2800000,30,30)) as ds:
        ds.write(a)
    return path


class QualityTest(unittest.TestCase):
    def setUp(self):
        t=tempfile.TemporaryDirectory();self.addCleanup(t.cleanup);self.root=Path(t.name)

    def test_aligned_cloud(self):
        p=fixture(self.root,True)
        layer(self.root,'QUALITY_CLOUD',{1:1,6:1})
        a,m=load_scene(p)
        self.assertTrue(np.isnan(a[1,4]).all())
        self.assertTrue(np.isfinite(a[1,3]).all())
        self.assertEqual(m['quality']['usable'],3070)
        self.assertIn('cloudshadow',m['quality']['missing'])

    def test_zip_overlap(self):
        zpath=bundle(self.root)
        with zipfile.ZipFile(zpath,'a') as z:
            for key,values in [('QUALITY_CLOUD',{4:1}),('QUALITY_CLOUDSHADOW',{4:1,5:1}),('QUALITY_CLASSES',{6:2}),('PIXELMASK',{7:1}),('QUALITY_TESTFLAGS',{8:32})]:
                p=layer(self.root,key,values);z.write(p,'scene/'+p.name)
        a,m=load_scene(zpath);q=m['quality']
        self.assertEqual(q['excluded'],6)
        self.assertEqual(q['reasons']['cloudshadow'],2)
        self.assertEqual(q['reasons']['water'],1)
        self.assertAlmostEqual(q['usable_km2'],3066*.0009)
        self.assertTrue(np.isnan(a[1,2:7]).all())

    def test_shift(self):
        p=fixture(self.root,True);layer(self.root,'QUALITY_HAZE',{5:1},30)
        with self.assertRaisesRegex(ValueError,'grid'):load_scene(p)

    def test_vegetation_and_bands(self):
        p=fixture(self.root,True)
        with rasterio.open(p,'r+') as ds:
            ds.update_tags(wavelength='450,550,650,850,1400,2200')
            nir=ds.read(4);nir[1,5]=900;ds.write(nir,4)
        a,m=load_scene(p)
        self.assertEqual(a.shape[-1],5)
        self.assertEqual(m['wavelengths'],[450,550,650,850,2200])
        self.assertTrue(np.isnan(a[1,3]).all())
        self.assertTrue(np.isfinite(a[1,4]).all())
        self.assertEqual(m['quality']['reasons']['vegetation'],1)

    def test_all_invalid_band(self):
        p=fixture(self.root,True)
        with rasterio.open(p,'r+') as ds:ds.write(np.full((12,260),-9999,dtype='int16'),6)
        a,m=load_scene(p);self.assertEqual(a.shape[-1],5)
        self.assertEqual(m['quality']['bad_nm'],[2200])

    def test_cog(self):
        p=fixture(self.root,True);q=p.with_name('TEST-L2A-SPECTRAL_IMAGE_COG.TIF');p.rename(q)
        f=layer(self.root,'QUALITY_CLOUD',{6:1});f.rename(f.with_name(f.stem+'_COG.TIF'))
        a,m=load_scene(q);self.assertTrue(np.isnan(a[1,4]).all())
