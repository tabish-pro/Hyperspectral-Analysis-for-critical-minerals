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
import warnings
warnings.filterwarnings('ignore')

app = Flask(__name__, static_folder='static', static_url_path='/static')
CORS(app)

# Configuration
UPLOAD_FOLDER = 'uploads'
RESULTS_FOLDER = 'web_results'
DEMO_DATA_DIR = 'extracted_enmap_data'

# Create necessary directories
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

@app.route('/api/load_demo_data', methods=['POST'])
def load_demo_data():
    """Load demo data for the selected location"""
    global demo_analysis
    
    try:
        data = request.json
        satellite_type = data.get('satellite_type', 'enmap')
        bounds = data.get('bounds')  # [min_lat, min_lon, max_lat, max_lon]
        
        # For demo, use existing EnMAP data
        if satellite_type != 'enmap':
            return jsonify({
                'success': False,
                'message': f'Demo mode currently supports EnMAP only. {satellite_type} support coming soon.'
            }), 400
        
        # Initialize analysis with demo data
        demo_analysis = MineralExplorationAnalysis(data_dir=".")
        
        # Load from extracted data
        extract_dir = Path(DEMO_DATA_DIR)
        spectral_file = extract_dir / "spectral.tif"
        
        if not spectral_file.exists():
            return jsonify({
                'success': False,
                'message': 'Demo data not found. Please ensure extracted_enmap_data/spectral.tif exists.'
            }), 404
        
        # Load data (use subset for web demo to reduce processing time)
        subset = (slice(0, 2000), slice(0, 2000))
        data, metadata = demo_analysis.loader.load_hyperspectral_cube(
            str(spectral_file),
            subset=subset
        )
        
        demo_analysis.image_data = data
        demo_analysis.metadata = metadata
        
        # Get wavelengths
        if 'wavelengths' in metadata:
            demo_analysis.wavelengths = np.array(metadata['wavelengths'])
        else:
            n_bands = data.shape[2]
            demo_analysis.wavelengths = np.linspace(420, 2450, n_bands)
        
        from mineral_mapping import MineralMapper
        demo_analysis.mapper = MineralMapper(demo_analysis.wavelengths)
        
        # Generate RGB preview
        rgb_data = generate_rgb_preview(demo_analysis.image_data, demo_analysis.wavelengths)
        
        return jsonify({
            'success': True,
            'message': 'Demo data loaded successfully',
            'image_shape': list(data.shape),
            'wavelength_range': [float(demo_analysis.wavelengths[0]), float(demo_analysis.wavelengths[-1])],
            'n_bands': len(demo_analysis.wavelengths),
            'rgb_preview': rgb_data
        })
    
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({
            'success': False,
            'message': f'Error loading demo data: {str(e)}'
        }), 500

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
        demo_analysis.image_data = cropped_data
        
        # Generate RGB preview of cropped region
        rgb_data = generate_rgb_preview(cropped_data, demo_analysis.wavelengths)
        
        return jsonify({
            'success': True,
            'message': 'Region cropped successfully',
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
    global demo_analysis
    
    try:
        if demo_analysis is None or demo_analysis.image_data is None:
            return jsonify({
                'success': False,
                'message': 'No data loaded. Please load data first.'
            }), 400
        
        # Preprocess data
        demo_analysis.preprocess_data()
        
        # Create output directory for this analysis
        output_dir = Path(RESULTS_FOLDER) / f"analysis_{os.urandom(4).hex()}"
        output_dir.mkdir(exist_ok=True)
        
        # Run analysis
        demo_analysis.create_mineral_maps(output_dir=str(output_dir))
        
        # Calculate mineral statistics and summary
        summary = calculate_mineral_summary(demo_analysis)
        
        # Get list of generated files
        result_files = {}
        for file_path in output_dir.glob("*.png"):
            # Convert images to base64 for web display
            with open(file_path, 'rb') as f:
                img_data = base64.b64encode(f.read()).decode('utf-8')
                result_files[file_path.stem] = f"data:image/png;base64,{img_data}"
        
        return jsonify({
            'success': True,
            'message': 'Analysis completed successfully',
            'results': result_files,
            'summary': summary,
            'output_dir': str(output_dir)
        })
    
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({
            'success': False,
            'message': f'Error running analysis: {str(e)}'
        }), 500

def calculate_mineral_summary(analysis):
    """Calculate comprehensive mineral summary with statistics"""
    summary = {
        'image_info': {},
        'minerals': {},
        'overall_assessment': ''
    }
    
    try:
        rows, cols, bands = analysis.image_data.shape
        pixel_size_m = 30  # Approximate EnMAP pixel size in meters (adjust based on actual data)
        area_per_pixel = (pixel_size_m ** 2) / 1000000  # Convert to km²
        
        total_area_km2 = rows * cols * area_per_pixel
        total_pixels = rows * cols
        
        summary['image_info'] = {
            'dimensions': f'{rows} × {cols} pixels',
            'total_pixels': int(total_pixels),
            'estimated_area_km2': round(total_area_km2, 2),
            'pixel_size_m': pixel_size_m
        }
        
        # Calculate spectral indices
        indices = analysis.calculate_spectral_indices()
        
        # Perform SAM analysis for each mineral
        for mineral_type in ['clay', 'iron_oxide', 'carbonate']:
            try:
                # SAM analysis
                sam_map = analysis.perform_sam_analysis(mineral_type)
                sam_deg = np.rad2deg(sam_map)
                valid_mask = ~np.isnan(sam_deg)
                
                if np.sum(valid_mask) > 0:
                    valid_sam = sam_deg[valid_mask]
                    
                    # Classification thresholds
                    threshold_15 = np.sum(valid_sam < 15)
                    threshold_20 = np.sum(valid_sam < 20)
                    threshold_25 = np.sum(valid_sam < 25)
                    total_valid = len(valid_sam)
                    
                    # Calculate percentages
                    pct_15 = 100 * threshold_15 / total_valid
                    pct_20 = 100 * threshold_20 / total_valid
                    pct_25 = 100 * threshold_25 / total_valid
                    
                    # Estimate abundance (using 20° threshold as moderate confidence)
                    detected_pixels = threshold_20
                    detected_area_km2 = detected_pixels * area_per_pixel
                    abundance_pct = pct_20
                    
                    # Estimate quantity (rough estimate based on typical mineral densities)
                    # This is a simplified model - actual estimates would require ground truth
                    density_kg_m3 = {
                        'clay': 2000,
                        'iron_oxide': 5000,
                        'carbonate': 2700
                    }
                    
                    # Assume average depth of 1 meter for surface minerals
                    depth_m = 1.0
                    volume_m3 = detected_area_km2 * 1000000 * depth_m  # Convert km² to m²
                    estimated_tonnes = (volume_m3 * density_kg_m3.get(mineral_type, 2500)) / 1000
                    
                    # Get mineral info
                    mineral_info = MINERAL_INFO.get(mineral_type, {})
                    
                    summary['minerals'][mineral_type] = {
                        'name': mineral_info.get('name', mineral_type),
                        'detected': True,
                        'confidence': {
                            'high': round(pct_15, 2),  # < 15°
                            'moderate': round(pct_20, 2),  # < 20°
                            'low': round(pct_25, 2)  # < 25°
                        },
                        'abundance': {
                            'percentage': round(abundance_pct, 2),
                            'pixels': int(detected_pixels),
                            'area_km2': round(detected_area_km2, 2)
                        },
                        'estimated_quantity': {
                            'tonnes': round(estimated_tonnes, 0),
                            'note': 'Rough estimate assuming 1m average depth'
                        },
                        'mean_spectral_angle': round(float(np.mean(valid_sam)), 2),
                        'types': mineral_info.get('types', []),
                        'applications': mineral_info.get('applications', []),
                        'economic_value': mineral_info.get('economic_value', ''),
                        'description': mineral_info.get('description', '')
                    }
                else:
                    summary['minerals'][mineral_type] = {
                        'name': MINERAL_INFO.get(mineral_type, {}).get('name', mineral_type),
                        'detected': False
                    }
            except Exception as e:
                print(f"Error analyzing {mineral_type}: {e}")
                summary['minerals'][mineral_type] = {
                    'name': MINERAL_INFO.get(mineral_type, {}).get('name', mineral_type),
                    'detected': False,
                    'error': str(e)
                }
        
        # Create overall assessment
        detected_minerals = [m for m, data in summary['minerals'].items() 
                           if data.get('detected', False)]
        
        if detected_minerals:
            summary['overall_assessment'] = (
                f"Analysis identified {len(detected_minerals)} mineral type(s): "
                f"{', '.join([summary['minerals'][m]['name'] for m in detected_minerals])}. "
                f"Total analyzed area: {summary['image_info']['estimated_area_km2']} km². "
                "Results are based on spectral analysis and should be validated with ground truth data."
            )
        else:
            summary['overall_assessment'] = (
                "No significant mineral signatures detected above confidence thresholds. "
                "This may indicate absence of target minerals or need for different analysis parameters."
            )
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        summary['error'] = str(e)
    
    return summary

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

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
