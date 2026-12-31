"""Local EnMAP L2A catalogue and bounded, calibrated preview windows."""
import hashlib
import re
import shutil
import tempfile
import zipfile
from contextlib import contextmanager
from pathlib import Path
from xml.etree import ElementTree as ET

import numpy as np
import rasterio
from regions import source_window
from quality import associated,screen

TIFF = ('.tif', '.tiff')
XML_LIMIT = 16 * 1024**2


def catalogue(roots):
    entries = {}
    for root in roots:
        for p in sorted(root.rglob('*')):
            if p.suffix.lower() not in (*TIFF, '.zip') or not p.is_file():
                continue
            if not p.resolve().is_relative_to(root.resolve()) or re.search(r'-(QL_|QUALITY_|QUICKLOOK|TESTFLAGS)', p.name, re.I):
                continue
            stat = p.stat()
            key = hashlib.sha256(f'{p}:{stat.st_size}:{stat.st_mtime_ns}'.encode()).hexdigest()[:24]
            entries[key] = p
    return entries


def metadata_name(name):
    return re.sub(r'-SPECTRAL_IMAGE(?:_COG)?$', '', str(Path(name).with_suffix('')), flags=re.I).lower() + '-metadata.xml'


@contextmanager
def product(path):
    if path.suffix.lower() != '.zip':
        xml = next((p for p in path.parent.iterdir() if p.name.lower() == metadata_name(path.name)), None)
        if xml and (xml.is_symlink() or xml.stat().st_size > XML_LIMIT):
            raise ValueError('Invalid metadata file.')
        yield path, xml.read_bytes() if xml else None, path.name, associated(path.name,path.parent.iterdir())
        return
    with zipfile.ZipFile(path) as z, tempfile.TemporaryDirectory() as tmp:
        rasters = [m for m in z.infolist() if m.filename.lower().endswith(TIFF)]
        cubes = [m for m in rasters if Path(m.filename).stem.upper().removesuffix('_COG').endswith('-SPECTRAL_IMAGE')] or rasters
        if len(cubes) != 1:
            raise ValueError('Select a single L2A product ZIP containing one spectral GeoTIFF.')
        cube = cubes[0]
        xml = [m for m in z.infolist() if m.filename.lower().replace('/', '\\') == metadata_name(cube.filename).replace('/', '\\')]
        if len(xml) > 1 or any(m.file_size > XML_LIMIT for m in xml):
            raise ValueError('Ambiguous or oversized metadata.')
        if cube.file_size > min(4 * 1024**3, shutil.disk_usage(tmp).free // 2):
            raise ValueError('Not enough scratch space. Use an unpacked product in data/raw.')
        # Never extract a user-controlled member path.
        dst = Path(tmp) / 'cube.tif'
        with z.open(cube) as src, dst.open('wb') as out:
            shutil.copyfileobj(src, out, 1024**2)
        yield dst, z.read(xml[0]) if xml else None, Path(cube.filename).name, associated(cube.filename,rasters,z,tmp)


def calibration(src, xml):
    n = src.count
    widths = None
    if xml:
        if b'<!DOCTYPE' in xml.upper():
            raise ValueError('Unsupported XML declaration.')
        tree = ET.fromstring(xml)
        bands = tree.findall('.//{*}bandCharacterisation/{*}bandID')
        if len(bands) != n:
            raise ValueError('XML band count does not match the raster.')
        def values(tag):
            return np.array([float(b.findtext('{*}' + tag, default='nan')) for b in bands])
        centers = values('wavelengthCenterOfBand')
        widths = values('FWHMOfBand')
        gains, offsets = values('GainOfBand'), values('OffsetOfBand')
        if not np.isfinite(widths).all() or np.any(widths <= 0):
            raise ValueError('Missing or invalid XML bandwidths.')
    else:
        tags = {k.lower(): v for k, v in src.tags().items()}
        raw = tags.get('wavelength', tags.get('wavelengths', ''))
        if not raw:
            raise ValueError('No wavelength metadata. Use the original ZIP with matching METADATA.XML.')
        centers = np.array([float(v) for v in re.split(r'[,\s]+', raw.strip(' {}[]'))])
        gains, offsets = np.array(src.scales), np.array(src.offsets)
        if src.dtypes[0][0] != 'f' and np.all(gains == 1) and not offsets.any():
            raise ValueError('Missing reflectance scaling. Supply the original EnMAP product ZIP.')
    if len(centers) != n or not np.isfinite([centers, gains, offsets]).all() or np.any(gains <= 0):
        raise ValueError('Invalid wavelengths, band count or reflectance scale.')
    if centers.min() < 350 or centers.max() > 2600 or len(set(centers)) != n:
        raise ValueError('Expected distinct EnMAP wavelengths in nanometres.')
    if any(np.min(abs(centers - target)) > 50 for target in (450,550,650)):
        raise ValueError('Missing visible bands for the RGB preview.')
    return centers, widths, gains, offsets


def load_scene(path, region=None):
    with product(path) as (tif, xml, name, files), rasterio.open(tif, driver='GTiff') as src:
        if not src.crs or src.transform.is_identity or not 4 <= src.count <= 300:
            raise ValueError('Expected a georeferenced hyperspectral GeoTIFF, not a quicklook or mask.')
        centers, widths, gains, offsets = calibration(src, xml)
        window, inside, geo = source_window(src, region)
        w,h = int(window.width),int(window.height)
        a = src.read(window=window, masked=True, out_dtype='float32').filled(np.nan)
        a[:,~inside] = np.nan
        a *= gains[:, None, None]
        a += offsets[:, None, None]
        a[~np.isfinite(a)] = np.nan
        quality,masks,keep = screen(src,window,inside,a,centers,files)
        order = np.argsort(centers)
        order = order[keep[order]]
        meta = dict(quality=quality, masks=masks, geo=geo, width=w, height=h, count=len(order), transform=src.window_transform(window),
                    crs=src.crs, dtype='float32', wavelengths=centers[order].tolist(),
                    fwhm=widths[order].tolist() if widths is not None else None,
                    scene=name, source_shape=[src.height, src.width],
                    calibration='EnMAP XML' if xml else 'GeoTIFF tags')
        return np.moveaxis(a[order], 0, -1), meta
