import unittest
import numpy as np
from mineral_mapping import MineralMapper

class LibraryTest(unittest.TestCase):
    def test_lab_samples_at_650(self):
        lib = MineralMapper(np.array([650.])).create_mineral_library()
        for mineral, expected in [('carbonate', .92540765), ('clay', .90673041), ('iron_oxide', .097735345)]:
            self.assertAlmostEqual(lib[mineral][0], expected, places=6)

    def test_no_extrapolation(self):
        with self.assertRaises(ValueError):
            MineralMapper(np.array([2800.])).create_mineral_library()

    def test_bandwidth(self):
        center = np.array([2200., 2330.])
        wide = MineralMapper(center, [12., 10.]).create_mineral_library()
        narrow = MineralMapper(center).create_mineral_library()
        self.assertFalse(np.allclose(wide['clay'], narrow['clay']))
        self.assertTrue(all(np.all(np.isfinite(a)) for a in wide.values()))
