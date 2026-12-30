import unittest
import tempfile
from unittest.mock import patch
import numpy as np
from mineral_mapping import MineralMapper
import app

FLAGS = ['runSam','runMf','runIndices','runAbsorption','runPca','runMnf']

class AnalysisTest(unittest.TestCase):
    def setUp(self):
        scene = app.MineralExplorationAnalysis(data_dir='.')
        scene.wavelengths = np.array([450,550,650,800,850,900,950,2100,2160,2200,2220,2280,2300,2320,2330,2360])
        scene.mapper = MineralMapper(scene.wavelengths)
        scene.image_data = np.random.default_rng(6).uniform(.25,.8,(12,14,len(scene.wavelengths)))
        scene.metadata = {'calibration':'test'}
        scene.image_data[0,0] = np.nan
        self.scene = scene
        t = tempfile.TemporaryDirectory(); self.addCleanup(t.cleanup)
        p = patch.multiple(app, demo_analysis=scene, RESULTS_FOLDER=t.name); p.start(); self.addCleanup(p.stop)
        self.c = app.app.test_client()

    def run_only(self,*names,**options):
        config = {flag:flag in names for flag in FLAGS}
        config.update(options)
        return self.c.post('/api/run_analysis',json=config)

    def test_empty(self):
        self.assertEqual(self.run_only().status_code,400)
        self.assertEqual(self.run_only('runSam',minerals=[]).status_code,400)
        self.assertEqual(self.run_only('runSam',samThreshold=60).status_code,400)
        self.assertEqual(self.run_only('runMnf',runPca='false').status_code,400)

    def test_individual(self):
        for flag,key in zip(FLAGS,['sam_clay','mf_clay','spectral_indices','absorption_depths','pca_components','mnf_components']):
            with self.subTest(flag=flag):
                r=self.run_only(flag,minerals=[] if flag in FLAGS[-2:] else ['clay'],components=1)
                self.assertEqual(r.status_code,200,r.json.get('message'))
                self.assertEqual(set(r.json['results'])-{'rgb_composite','sample_spectra'},{key})
                self.assertEqual(r.json['summary']['algorithms'],[flag])

    def test_threshold(self):
        for angle in [5,30]:
            r=self.run_only('runSam',minerals=['carbonate'],samThreshold=angle)
            expected=int((np.degrees(self.scene.perform_sam_analysis('carbonate'))<angle).sum())
            self.assertEqual(r.json['summary']['sam_matches']['carbonate']['pixels'],expected)

    def test_all(self):
        r=self.run_only(*FLAGS)
        self.assertEqual(r.status_code,200,r.json.get('message'))
        self.assertEqual(r.json['summary']['algorithms'],FLAGS)
        self.assertEqual(len(r.json['results']),12)
        self.assertEqual(len(r.json['summary']['mnf_eigenvalues']),5)

    def test_mnf_no_neighbors(self):
        cube=self.scene.image_data.copy();cube[::2]=np.nan;cube[:,::2]=np.nan
        with self.assertRaises(ValueError):self.scene.mapper.minimum_noise_fraction(cube,3)

    def test_mnf(self):
        m,e=self.scene.mapper.minimum_noise_fraction(self.scene.image_data,30)
        self.assertEqual(m.shape,self.scene.image_data.shape)
        self.assertTrue(np.isnan(m[0,0]).all() and np.isrealobj(m))
        self.assertTrue(np.all(np.diff(e)<=0))
        np.testing.assert_allclose(np.nanmean(m,axis=(0,1)),0,atol=1e-8)
