"""Conservative EnMAP L2A land screening; verify mask encodings against each product version."""
from pathlib import Path
import shutil
import numpy as np
import rasterio

LAYERS = ('cloud','cloudshadow','classes','cirrus','haze','snow','testflags','pixelmask')


def associated(name, members, archive=None, directory=None):
    prefix = Path(name).stem.upper().removesuffix('_COG').removesuffix('-SPECTRAL_IMAGE') + '-QL_'
    names = {prefix + ('PIXELMASK' if key=='pixelmask' else 'QUALITY_'+key.upper()):key for key in LAYERS}
    files = {}
    for item in members:
        path = Path(item.filename if archive else item)
        key = names.get(path.stem.upper().removesuffix('_COG'))
        if not key or path.suffix.lower() not in ('.tif','.tiff'):
            continue
        if archive and path.parent != Path(name).parent:
            continue
        if key in files:
            raise ValueError(f'Duplicate {key} mask.')
        if archive:
            if item.file_size > (512 if key=='pixelmask' else 32)*1024**2:
                raise ValueError(f'Oversized {key} mask.')
            path = Path(directory)/(key+'.tif')
            with archive.open(item) as inp, path.open('wb') as out:
                shutil.copyfileobj(inp,out,1024**2)
        elif path.is_symlink() or not path.is_file():
            raise ValueError(f'Invalid {key} mask.')
        files[key] = path
    return files


def report(masks, details, crs, transform):
    selected = masks['selected']
    usable = selected.copy()
    counts = {}
    for key,mask in masks.items():
        if key != 'selected':
            counts[key] = int((selected & mask).sum())
            usable &= ~mask
    n,k = int(selected.sum()),int(usable.sum())
    result = dict(**details, selected=n, usable=k, excluded=n-k, reasons=counts)
    if crs.is_projected:
        size = abs(transform.determinant)*crs.linear_units_factor[1]**2/1e6
        result.update(selected_km2=n*size, usable_km2=k*size)
    return usable,result


def screen(src,window,inside,a,centers,files):
    masks = {'selected':inside}
    for key,path in files.items():
        with rasterio.open(path,driver='GTiff') as ds:
            if (ds.crs!=src.crs or ds.shape!=src.shape or not ds.transform.almost_equals(src.transform)
                    or ds.count!=(src.count if key=='pixelmask' else 1) or ds.dtypes[0]!='uint8'):
                raise ValueError(f'{key} mask does not match the spectral grid or format.')
            if key=='pixelmask':
                a[ds.read(window=window)!=0]=np.nan
                continue
            layer=ds.read(1,window=window)
            if key=='classes':
                masks['water']=layer==2
                masks['background or unclassified']=~np.isin(layer,[1,2])
            else:
                masks[key]=layer!=0
    # Mineral screening defaults, not product quality flags.
    atmospheric = ((centers>=1350)&(centers<=1450)) | ((centers>=1800)&(centers<=1950))
    valid = np.isfinite(a) & (a>=0)
    bad = ~valid.any(axis=(1,2)) & ~atmospheric
    keep = ~(atmospheric | bad)
    if keep.sum()<3 or any(not np.any(keep & (abs(centers-w)<=50)) for w in (450,550,650)):
        raise ValueError('Insufficient valid visible bands after quality screening.')
    masks['invalid spectrum']=~valid[keep].all(axis=0)
    red,nir = [int(np.argmin(np.where(keep,abs(centers-w),np.inf))) for w in (660,850)]
    ndvi = bool(abs(centers[red]-660)<=30 and abs(centers[nir]-850)<=40)
    if ndvi:
        denom=a[nir]+a[red]
        index=np.divide(a[nir]-a[red],denom,out=np.zeros_like(denom),where=denom>0)
        masks['vegetation']=index>0.4
    details=dict(applied=sorted(files),missing=sorted(set(LAYERS)-set(files)),
                 bad_nm=centers[bad].tolist(), atmospheric_nm=centers[atmospheric].tolist(),
                 ndvi=ndvi, source_bands=len(centers), retained_bands=int(keep.sum()))
    usable,quality=report(masks,details,src.crs,src.transform)
    if not usable.any():
        raise ValueError('No usable pixels remain after quality screening. Try another region.')
    a[:,~usable]=np.nan
    return quality,masks,keep
