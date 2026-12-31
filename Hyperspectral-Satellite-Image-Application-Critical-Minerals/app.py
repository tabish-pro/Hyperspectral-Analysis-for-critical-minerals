"""
Flask web application for hyperspectral mineral exploration analysis
"""

from flask import Flask, render_template, request, jsonify, send_file
from flask_cors import CORS
import os
import json
import numpy as np
from pathlib import Path
import base64
import io
from PIL import Image
import matplotlib
matplotlib.use('Agg')  # Use non-interactive backend
import matplotlib.pyplot as plt

from mineral_exploration_analysis import MineralExplorationAnalysis
from enmap_data_loader import EnMAPDataLoader
import ree_data_service as ree_svc
from regions import latlon
from scene_import import catalogue, load_scene
from zipfile import BadZipFile
from xml.etree.ElementTree import ParseError
import warnings
warnings.filterwarnings('ignore')

app = Flask(__name__, static_folder='static', static_url_path='/static')
CORS(app)

# ── Paths ─────────────────────────────────────────────────────────────────────
# Ambadungar dataset directory (Previous Student Projects)
AMBADUNGAR_DATA_DIR = Path(__file__).resolve().parent.parent / 'data'

UPLOAD_FOLDER   = 'uploads'
RESULTS_FOLDER  = 'web_results'

# Use the Ambadungar extracted_enmap_data if it exists, else fallback to local
_ambadungar_extract = AMBADUNGAR_DATA_DIR / 'extracted_enmap_data'
DEMO_DATA_DIR = str(_ambadungar_extract) if _ambadungar_extract.exists() else 'extracted_enmap_data'

# Pre-computed mineral mapping results from the Ambadungar project
PRECOMPUTED_RESULTS_DIR = AMBADUNGAR_DATA_DIR / 'mineral_mapping_results'

for folder in [UPLOAD_FOLDER, RESULTS_FOLDER]:
    os.makedirs(folder, exist_ok=True)

# Global analysis instance (for demo mode)
demo_analysis = None

# Mineral information database
MINERAL_INFO = {
    'clay': {
        'name': 'Clay Minerals',
        'types': ['Kaolinite', 'Montmorillonite', 'Illite', 'Alunite'],
        'description': 'Phyllosilicate minerals with layered structures',
        'applications': [
            'Ceramics and pottery production',
            'Construction materials (bricks, tiles)',
            'Paper coating and filling',
            'Drilling mud in oil exploration',
            'Water treatment and filtration',
            'Pharmaceuticals and cosmetics',
            'Catalyst supports'
        ],
        'economic_value': 'High - Essential for construction and industrial applications',
        'typical_abundance': 'Common in sedimentary and weathered rocks'
    },
    'iron_oxide': {
        'name': 'Iron Oxides',
        'types': ['Hematite', 'Goethite', 'Magnetite', 'Limonite'],
        'description': 'Iron-bearing oxide minerals',
        'applications': [
            'Iron and steel production',
            'Pigments (red, yellow, brown)',
            'Magnetic materials',
            'Catalysts in chemical processes',
            'Jewelry and gemstones (hematite)',
            'Radiation shielding',
            'Water treatment'
        ],
        'economic_value': 'Very High - Critical for steel industry',
        'typical_abundance': 'Common in iron ore deposits and lateritic soils'
    },
    'carbonate': {
        'name': 'Carbonate Minerals',
        'types': ['Calcite', 'Dolomite', 'Aragonite', 'Siderite'],
        'description': 'Minerals containing carbonate ion (CO3)',
        'applications': [
            'Cement and concrete production',
            'Lime manufacturing',
            'Steel production (flux)',
            'Glass manufacturing',
            'Soil pH adjustment (agriculture)',
            'Pharmaceuticals (calcium supplements)',
            'Construction aggregates',
            'Neutralizing agents'
        ],
        'economic_value': 'High - Essential for construction and industry',
        'typical_abundance': 'Common in sedimentary rocks (limestone, dolomite)'
    }
}

@app.route('/')
def index():
    """Main page"""
    return render_template('index.html')

@app.route('/api/satellite_types', methods=['GET'])
def get_satellite_types():
    """Get available satellite types"""
    return jsonify({
        'satellites': [
            {
                'id': 'enmap',
                'name': 'EnMAP',
                'description': 'Environmental Mapping and Analysis Program',
                'wavelength_range': '420-2450 nm',
                'bands': 244
            },
            {
                'id': 'prisma',
                'name': 'PRISMA',
                'description': 'PRecursore IperSpettrale della Missione Applicativa',
                'wavelength_range': '400-2500 nm',
                'bands': 238
            },
            {
                'id': 'emit',
                'name': 'EMIT',
                'description': 'Earth Surface Mineral Dust Source Investigation',
                'wavelength_range': '380-2500 nm',
                'bands': 285
            }
        ]
    })

SCENE_ROOTS = [AMBADUNGAR_DATA_DIR / 'raw', Path(__file__).resolve().parent / 'uploads']


@app.get('/api/enmap/scenes')
def enmap_scenes():
    return jsonify(scenes=[dict(id=k, filename=p.name, size=p.stat().st_size)
                           for k, p in catalogue(SCENE_ROOTS).items()])


@app.post('/api/enmap/load')
@app.post('/api/load_demo_data')
def open_scene():
    global demo_analysis
    body = request.get_json(silent=True)
    if not isinstance(body, dict) or body.get('satellite_type', 'enmap') != 'enmap':
        return jsonify(success=False, message='Select an EnMAP product.'), 400
    if request.path.endswith('load_demo_data'):
        path = Path(DEMO_DATA_DIR) / 'spectral.tif'
    else:
        path = catalogue(SCENE_ROOTS).get(str(body.get('id')))
    if not path or not path.is_file():
        return jsonify(success=False, message='Scene not found. Refresh the local scene list or upload an EnMAP ZIP.'), 404
    try:
        region = body.get('region')
        if region is None and body.get('bounds') is not None:
            bounds = body['bounds']
            if not isinstance(bounds,list) or len(bounds)!=4:
                raise ValueError('Expected south, west, north, east.')
            region = dict(type='rectangle',bounds=[bounds[:2],bounds[2:]])
        data, meta = load_scene(path,region)
        meta['window_id'] = os.urandom(16).hex()
        meta['geo']['scene'] = meta['scene']
        scene = MineralExplorationAnalysis(data_dir=str(AMBADUNGAR_DATA_DIR))
        scene.image_data, scene.metadata = data, meta
        scene.wavelengths = np.asarray(meta['wavelengths'])
        from mineral_mapping import MineralMapper
        scene.mapper = MineralMapper(scene.wavelengths, meta['fwhm'])
        rgb = generate_rgb_preview(data, scene.wavelengths)
        if not rgb:
            raise ValueError('No usable RGB preview in this window.')
        response = jsonify(success=True, image_shape=list(data.shape), n_bands=data.shape[2],
                           wavelength_range=[meta['wavelengths'][0], meta['wavelengths'][-1]],
                           rgb_preview=rgb, scene=meta['scene'], crs=str(meta['crs']),
                           quality=meta['quality'],geo=meta['geo'],window_id=meta['window_id'], source_shape=meta['source_shape'], calibration=meta['calibration'])
        demo_analysis = scene
        return response
    except (ValueError, OSError, RuntimeError, BadZipFile, ParseError) as exc:
        return jsonify(success=False, message=f'Cannot import scene: {exc}'), 422


@app.route('/api/crop_region', methods=['POST'])
def crop_region():
    """Crop the selected region from the loaded data"""
    global demo_analysis
    
    try:
        data = request.json
        crop_bounds = data.get('crop_bounds')  # [min_row, min_col, max_row, max_col] in pixels
        
        if demo_analysis is None or demo_analysis.image_data is None:
            return jsonify({
                'success': False,
                'message': 'No data loaded. Please load data first.'
            }), 400
        
        min_row, min_col, max_row, max_col = crop_bounds
        
        # Validate bounds
        rows, cols, bands = demo_analysis.image_data.shape
        min_row = max(0, int(min_row))
        min_col = max(0, int(min_col))
        max_row = min(rows, int(max_row))
        max_col = min(cols, int(max_col))
        
        # Crop the data
        cropped_data = demo_analysis.image_data[min_row:max_row, min_col:max_col, :]
        if not cropped_data.size or not np.isfinite(cropped_data).all(axis=2).any():
            return jsonify(success=False,message='Empty crop.'),400
        from affine import Affine
        meta = demo_analysis.metadata
        meta['transform'] = meta['transform'] * Affine.translation(min_col,min_row)
        meta.update(height=cropped_data.shape[0],width=cropped_data.shape[1],window_id=os.urandom(16).hex())
        from quality import report
        meta['masks'] = {k:m[min_row:max_row,min_col:max_col] for k,m in meta['masks'].items()}
        _,meta['quality'] = report(meta['masks'],meta['quality'],meta['crs'],meta['transform'])
        geo = meta['geo']
        geo.update(row=geo['row']+min_row,col=geo['col']+min_col,transform=list(meta['transform'])[:6],
                   pixels=meta['quality']['selected'],type='pixel crop',outline=None)
        demo_analysis.image_data = cropped_data
        
        # Generate RGB preview of cropped region
        rgb_data = generate_rgb_preview(cropped_data, demo_analysis.wavelengths)
        
        return jsonify({
            'success': True,
            'message': 'Region cropped successfully', 'quality':meta['quality'], 'window_id':meta['window_id'], 'geo':geo,
            'image_shape': list(cropped_data.shape),
            'rgb_preview': rgb_data
        })
    
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({
            'success': False,
            'message': f'Error cropping region: {str(e)}'
        }), 500

@app.route('/api/run_analysis', methods=['POST'])
def run_analysis():
    """Run mineral exploration analysis"""
    from web_analysis import configuration, execute, RUN_LOCK
    import shutil
    scene = demo_analysis
    if scene is None or scene.image_data is None:
        return jsonify(success=False,message='Load a scene before analysis.'), 400
    try:
        body = request.get_json(silent=True) if request.data else {}
        token = body.pop('windowId',None) if isinstance(body,dict) else None
        if token is not None and token != (scene.metadata or {}).get('window_id'):
            return jsonify(success=False,message='The loaded region changed. Reload your scene before analyzing.'),409
        config = configuration(body)
    except ValueError as exc:
        return jsonify(success=False,message=str(exc)), 400
    output = Path(RESULTS_FOLDER) / ('analysis_' + os.urandom(8).hex())
    with RUN_LOCK:
        try:
            output.mkdir()
            summary = execute(scene,config,output)
            results = {p.stem:'data:image/png;base64,' + base64.b64encode(p.read_bytes()).decode('ascii')
                       for p in sorted(output.glob('*.png'))}
            response = jsonify(success=True,results=results,summary=summary,output_dir=str(output))
            (output/'summary.json').write_text(json.dumps(summary,allow_nan=False),encoding='utf8')
            return response
        except Exception as exc:
            shutil.rmtree(output,ignore_errors=True)
            if isinstance(exc,(ValueError,np.linalg.LinAlgError)):
                return jsonify(success=False,message=str(exc)),422
            app.logger.exception('Analysis failed')
            return jsonify(success=False,message='Analysis failed. See Python log for details.'),500
        finally:
            plt.close('all')

@app.route('/api/get_rgb_preview', methods=['GET'])
def get_rgb_preview():
    """Get RGB preview of current data"""
    global demo_analysis
    
    if demo_analysis is None or demo_analysis.image_data is None:
        return jsonify({
            'success': False,
            'message': 'No data loaded'
        }), 400
    
    rgb_data = generate_rgb_preview(demo_analysis.image_data, demo_analysis.wavelengths)
    
    return jsonify({
        'success': True,
        'rgb_preview': rgb_data
    })

def generate_rgb_preview(image_data, wavelengths):
    """Generate RGB preview as base64 string"""
    try:
        rows, cols, bands = image_data.shape
        
        # Find RGB bands
        r_band = np.argmin(np.abs(wavelengths - 650))
        g_band = np.argmin(np.abs(wavelengths - 550))
        b_band = np.argmin(np.abs(wavelengths - 450))
        
        # Extract RGB bands
        r = image_data[:, :, r_band]
        g = image_data[:, :, g_band]
        b = image_data[:, :, b_band]
        
        # Handle NaN
        r = np.nan_to_num(r, nan=0)
        g = np.nan_to_num(g, nan=0)
        b = np.nan_to_num(b, nan=0)
        
        # Stretch to 0-1 range
        for band in [r, g, b]:
            if not (band > 0).any():
                raise ValueError("No valid visible reflectance")
            p_low, p_high = np.percentile(band[band > 0], [2, 98])
            if p_high > p_low:
                band[:] = np.clip((band - p_low) / (p_high - p_low), 0, 1)
        
        # Create RGB composite
        rgb = np.dstack([r, g, b])
        
        # Convert to uint8
        rgb_uint8 = (rgb * 255).astype(np.uint8)
        
        # Convert to PIL Image
        img = Image.fromarray(rgb_uint8)
        
        # Resize if too large (max 1000px)
        max_size = 1000
        if max(rows, cols) > max_size:
            scale = max_size / max(rows, cols)
            new_size = (int(cols * scale), int(rows * scale))
            img = img.resize(new_size, Image.Resampling.LANCZOS)
        
        # Convert to base64
        buffer = io.BytesIO()
        img.save(buffer, format='PNG')
        img_str = base64.b64encode(buffer.getvalue()).decode('utf-8')
        
        return f"data:image/png;base64,{img_str}"
    
    except Exception as e:
        print(f"Error generating RGB preview: {e}")
        import traceback
        traceback.print_exc()
        return None

@app.route('/api/health', methods=['GET'])
def health():
    """Health-check endpoint"""
    return jsonify({'status': 'ok', 'data_loaded': demo_analysis is not None})


@app.route('/api/spectral_info', methods=['GET'])
def spectral_info():
    """Return wavelength array for current data"""
    global demo_analysis
    if demo_analysis is None or demo_analysis.wavelengths is None:
        return jsonify({'success': False, 'message': 'No data loaded'}), 400
    return jsonify({
        'success': True,
        'wavelengths': demo_analysis.wavelengths.tolist(),
        'n_bands': len(demo_analysis.wavelengths)
    })


@app.route('/api/pixel_spectrum', methods=['POST'])
def pixel_spectrum():
    """Return spectrum for a given pixel coordinate"""
    global demo_analysis
    if demo_analysis is None or demo_analysis.image_data is None:
        return jsonify({'success': False, 'message': 'No data loaded'}), 400
    try:
        data = request.json
        row = int(data.get('row', 0))
        col = int(data.get('col', 0))
        rows, cols, _ = demo_analysis.image_data.shape
        if not (0 <= row < rows and 0 <= col < cols):
            return jsonify(success=False, message="Outside loaded window."), 400
        if not np.isfinite(demo_analysis.image_data[row, col]).all():
            return jsonify(success=False, message="No complete spectrum at this pixel."), 422
        meta = demo_analysis.metadata
        latitude,longitude = latlon(meta['crs'],meta['transform']*(col+.5,row+.5))
        spectrum = demo_analysis.image_data[row, col, :].tolist()
        return jsonify({
            'success': True,
            'row': row,
            'col': col,
            'spectrum': spectrum, 'latitude':latitude, 'longitude':longitude,
            'wavelengths': demo_analysis.wavelengths.tolist()
        })
    except Exception as e:
        return jsonify({'success': False, 'message': str(e)}), 500


@app.route('/api/precomputed_results', methods=['GET'])
def precomputed_results():
    """Return pre-computed mineral mapping results from the Ambadungar project."""
    result_files = {}
    png_files = sorted(p for p in PRECOMPUTED_RESULTS_DIR.glob('*.png') if p.is_file())
    if not png_files:
        return jsonify(success=False, message='No pre-computed maps found. Add PNG maps to data/mineral_mapping_results and try again.'), 404
    for fp in png_files:
        with open(fp, 'rb') as f:
            img_data = base64.b64encode(f.read()).decode('utf-8')
        result_files[fp.stem] = f'data:image/png;base64,{img_data}'

    # Load the pre-computed report JSON if available
    report_json = AMBADUNGAR_DATA_DIR / 'mineral_exploration_report.json'
    summary = {}
    if report_json.exists():
        try:
            with open(report_json) as f:
                summary = json.load(f)
        except Exception:
            pass

    return jsonify({
        'success': True,
        'source': 'Ambadungar EnMAP Dataset (pre-computed)',
        'results': result_files,
        'summary': summary,
        'result_count': len(result_files)
    })


@app.route('/api/list_scenes', methods=['GET'])
def list_scenes():
    """List all available EnMAP ZIP scenes from the Ambadungar dataset."""
    l2a_dir = AMBADUNGAR_DATA_DIR / 'dims_op_oc_oc-en_703088011_1' / 'EnMAP_Ambadungar_1' / 'ENMAP.HSI.L2A'
    scenes = []
    if l2a_dir.exists():
        for zf in sorted(l2a_dir.glob('*.ZIP')):
            scenes.append({
                'filename': zf.name,
                'size_mb': round(zf.stat().st_size / (1024 * 1024), 1),
                'date': zf.name.split('_')[2] if '_' in zf.name else ''
            })
    return jsonify({'success': True, 'scenes': scenes, 'count': len(scenes)})


@app.route('/api/data_status', methods=['GET'])
def data_status():
    """Report what data is available on disk."""
    spectral_exists  = (Path(DEMO_DATA_DIR) / 'spectral.tif').exists()
    precomp_count    = sum(p.is_file() for p in PRECOMPUTED_RESULTS_DIR.glob('*.png'))
    l2a_dir = AMBADUNGAR_DATA_DIR / 'dims_op_oc_oc-en_703088011_1' / 'EnMAP_Ambadungar_1' / 'ENMAP.HSI.L2A'
    scene_count = len(list(l2a_dir.glob('*.ZIP'))) if l2a_dir.exists() else 0

    return jsonify({
        'success': True,
        'ambadungar_data_dir': str(AMBADUNGAR_DATA_DIR),
        'spectral_tif_available': spectral_exists,
        'precomputed_results_available': precomp_count > 0,
        'precomputed_result_count': precomp_count,
        'raw_scene_count': scene_count,
        'demo_data_dir': DEMO_DATA_DIR
    })


# ── REE Database API ──────────────────────────────────────────────────────────

@app.route('/api/ree/all', methods=['GET'])
def ree_all():
    """Return full GeoJSON FeatureCollection of all REE deposits."""
    try:
        data = ree_svc.load_all()
        resp = jsonify(data)
        resp.headers['Cache-Control'] = 'public, max-age=3600'
        return resp
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/ree/stats', methods=['GET'])
def ree_stats():
    """Aggregate statistics for charts."""
    try:
        return jsonify(ree_svc.get_stats())
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/ree/filter', methods=['GET'])
def ree_filter():
    """Filtered subset of deposits."""
    try:
        region   = request.args.get('region')
        country  = request.args.get('country')
        dep_type = request.args.get('dep_type')
        status   = request.args.get('status')
        search   = request.args.get('search')
        limit    = request.args.get('limit', type=int)

        features = ree_svc.filter_features(
            region=region, country=country, dep_type=dep_type,
            status=status, search=search, limit=limit
        )
        return jsonify({
            'type': 'FeatureCollection',
            'features': features,
            'count': len(features)
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


if __name__ == '__main__':
    app.run(debug=False, host='127.0.0.1', port=5000)
