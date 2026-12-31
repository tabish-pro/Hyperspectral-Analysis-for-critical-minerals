"""Explicit web runs: never substitute methods or publish a partial gallery."""
from copy import copy
from pathlib import Path
from threading import Lock
import numpy as np
import matplotlib.pyplot as plt
from mineral_mapping import USGS_SAMPLES

RUN_LOCK = Lock()  # matplotlib state is shared by Flask threads
FLAGS = ('runSam','runMf','runIndices','runAbsorption','runPca','runMnf')
DEFAULT = {**{k: k != 'runMnf' for k in FLAGS}, 'minerals':list(USGS_SAMPLES),
           'samThreshold':15, 'components':5}
INDICES = {'clay':(2100,2200,2300), 'iron_oxide':(800,900), 'carbonate':(2300,2330,2360)}
FEATURES = {'clay': [(2160,2100,2220),(2320,2280,2360),(2200,2100,2300)],
            'iron_oxide': [(850,800,900),(900,850,950)], 'carbonate': [(2330,2300,2360)]}


def configuration(body):
    if not isinstance(body, dict) or body.keys() - DEFAULT.keys():
        raise ValueError('Expected a JSON object with supported analysis options.')
    c = {**DEFAULT, **body}
    if any(type(c[k]) is not bool for k in FLAGS) or not any(c[k] for k in FLAGS):
        raise ValueError('Select at least one analysis method using boolean switches.')
    targets = c['minerals']
    if not isinstance(targets,list) or any(not isinstance(t,str) or t not in USGS_SAMPLES for t in targets) or len(set(targets)) != len(targets):
        raise ValueError('Invalid or repeated mineral targets.')
    if not targets and any(c[k] for k in FLAGS[:4]):
        raise ValueError('Select a target for mineral analysis, or choose only PCA/MNF.')
    for key, lo, hi in [('samThreshold',5,30),('components',1,10)]:
        if type(c[key]) is not int or not lo <= c[key] <= hi:
            raise ValueError(f'{key} must be an integer between {lo} and {hi}.')
    return c


def execute(scene, c, directory):
    # Preprocessing mutates its input. Preserve the calibrated source across reruns.
    a = copy(scene)
    a.image_data = scene.image_data.copy()
    a.preprocess_data()
    x, mapper, viz = a.image_data, a.mapper, a.visualizer
    rows, cols, bands = x.shape
    if bands < 2 or not np.isfinite(x).all(axis=2).any():
        raise ValueError('No usable spectra in this window.')
    targets = c['minerals']
    geo = (a.metadata or {}).get('geo')
    pixels = geo['pixels'] if geo else rows*cols
    info = dict(dimensions=f'{rows} × {cols} pixels',total_pixels=pixels, bands=bands)
    transform = (a.metadata or {}).get('transform')
    crs = (a.metadata or {}).get('crs')
    if transform and crs and crs.is_projected and crs.linear_units in ('metre','meter'):
        area = abs(transform.determinant)
        info.update(estimated_area_km2=pixels*area/1e6, pixel_size_m=round(area**.5,2))
    summary = dict(quality=(a.metadata or {}).get('quality'),geo=geo,image_info=info, config=c, algorithms=[k for k in FLAGS if c[k]],
                   overall_assessment='Exploratory spectral outputs. Similarity is not mineral abundance, grade or reserves.')
    if c['runSam'] or c['runMf']:
        mapper.create_mineral_library()
        summary['usgs_splib07a'] = {t:USGS_SAMPLES[t] for t in targets}

    def check_bands(required):
        idx = [np.argmin(abs(a.wavelengths - w)) for w in required]
        if len(set(idx)) != len(idx) or any(abs(a.wavelengths[i]-w)>15 for i,w in zip(idx,required)):
            raise ValueError(f'No distinct bands within 15 nm of {required}. Disable the affected index or depth method, or change targets.')

    def save(key, fig):
        try:
            fig.savefig(Path(directory) / (key+'.png'), dpi=120, bbox_inches='tight')
        finally:
            plt.close(fig)

    def grid(key, maps):
        if not all(np.isfinite(m).any() for m in maps.values()):
            raise ValueError(f'{key}: insufficient valid data.')
        save(key, viz.plot_multiple_maps(maps,ncols=min(3,len(maps))))

    save('rgb_composite',viz.plot_rgb_composite(x,a.wavelengths))
    if c['runSam']:
        summary['sam_matches'] = {}
        for t in targets:
            angles = a.perform_sam_analysis(t)
            valid = int(np.isfinite(angles).sum())
            if not valid:
                raise ValueError('SAM requires non-zero spectra.')
            count = int((np.degrees(angles)<c['samThreshold']).sum())
            summary['sam_matches'][t] = dict(pixels=count,valid=valid,percentage=round(100*count/valid,2))
            save('sam_'+t,viz.plot_sam_map(angles,threshold=np.radians(c['samThreshold'])))
    if c['runMf']:
        for t in targets:
            response = a.perform_matched_filtering(t)
            if not np.isfinite(response).any():
                raise ValueError('Matched filtering requires a valid background.')
            save('mf_'+t,viz.plot_mineral_map(response,title='Matched filtering: '+t,cmap='hot'))
    if c['runIndices']:
        maps = {}
        for t in targets:
            check_bands(INDICES[t])
            maps[t] = mapper.calculate_spectral_indices(x,t)
            if t == 'clay':
                maps['oh'] = mapper.calculate_spectral_indices(x,'oh')
        grid('spectral_indices',maps)
    if c['runAbsorption']:
        maps = {}
        for t in targets:
            for feature in FEATURES[t]:
                check_bands(feature)
                maps[f'{t} {feature[0]} nm'] = mapper.absorption_depth(x,*feature)
        grid('absorption_depths',maps)
    if c['runPca']:
        pc, ratios = mapper.principal_component_analysis(x,c['components'])
        summary['pca_variance_ratio'] = ratios.tolist()
        grid('pca_components',{f'PC {i+1} ({v:.1%})':pc[:,:,i] for i,v in enumerate(ratios)})
    if c['runMnf']:
        mnf, eigen = mapper.minimum_noise_fraction(x,c['components'])
        summary['mnf_eigenvalues'] = eigen.tolist()
        grid('mnf_components',{f'MNF {i+1} (λ={v:.3g})':mnf[:,:,i] for i,v in enumerate(eigen)})
    valid_points = np.argwhere(np.isfinite(x).all(axis=2))
    points = [tuple(valid_points[len(valid_points)*i//4]) for i in (1,2,3)]
    save('sample_spectra',viz.plot_absorption_features(x,a.wavelengths,points,labels=['Sample 1','Sample 2','Sample 3']))
    return summary
