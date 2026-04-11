# EnMAP Hyperspectral Mineral Exploration Analysis

This project provides a comprehensive workflow for mineral exploration analysis using EnMAP (Environmental Mapping and Analysis Program) hyperspectral satellite data for the Ambadungar area in India.

This folder (`Hyperspectral-Satellite-Image-Application-Critical-Minerals`) bundles the **Flask web application** plus the **Python modules** it depends on, with supporting documentation (`README_WEB_APP.md`, `START_APPLICATION.md`) and a workflow overview figure (`workflow_flowchart.png`). Place extracted EnMAP products next to these files as described below when using demo or local data modes.

## Overview

The EnMAP satellite provides hyperspectral imagery with 244 spectral bands covering wavelengths from 420 to 2450 nm, making it ideal for mineral mapping and exploration. This toolkit implements various spectral analysis techniques commonly used in mineral exploration.

## Features

- **Web application**: Browser UI for exploration workflows (see [README_WEB_APP.md](README_WEB_APP.md); run with `python run_web_app.py`)
- **Data Loading**: Extract and load EnMAP L2A hyperspectral data from ZIP archives
- **Spectral Indices**: Calculate mineral-specific spectral indices (clay, iron oxide, carbonate, OH)
- **Spectral Angle Mapper (SAM)**: Identify pixels with spectra similar to reference mineral spectra
- **Matched Filtering**: Detect target minerals using statistical filtering
- **Absorption Depth Analysis**: Quantify mineral absorption features
- **Principal Component Analysis (PCA)**: Dimensionality reduction and feature extraction
- **Visualization**: Generate RGB composites, mineral maps, and spectral plots

## Installation

1. Install required Python packages:

```bash
pip install -r requirements.txt
```

2. Ensure GDAL is properly installed (required for rasterio). On Windows, you may need to install it separately or use conda:

```bash
conda install -c conda-forge gdal
```

## Project Structure

```
.
├── app.py                         # Flask web application
├── run_web_app.py                 # Entry point for the web server
├── start_app.bat                  # Windows helper to start the app
├── templates/                     # HTML templates
├── static/                        # Static assets (e.g. logos)
├── enmap_data_loader.py           # Data loading and extraction utilities
├── mineral_mapping.py             # Mineral mapping algorithms
├── visualization.py               # Visualization functions
├── mineral_exploration_analysis.py # Main analysis workflow (used by the web app)
├── requirements.txt               # Python dependencies
├── workflow_flowchart.png         # Workflow overview diagram
├── README_WEB_APP.md              # Web app usage
├── START_APPLICATION.md           # Quick start for the application
└── README.md                      # This file
```

## Usage

### Web application

From this directory:

```bash
pip install -r requirements.txt
python run_web_app.py
```

Then open [http://localhost:5000](http://localhost:5000). For demo mode with packaged EnMAP data, extract your scene under `extracted_enmap_data/` (see `README_WEB_APP.md`).

### Quick Start (scripted analysis)

Run the main analysis script:

```python
python mineral_exploration_analysis.py
```

This will:
1. List available EnMAP scenes
2. Load the first scene
3. Perform preprocessing
4. Generate comprehensive mineral maps
5. Save results to `mineral_mapping_results/` directory

### Custom Analysis

For more control, use the classes directly:

```python
from enmap_data_loader import EnMAPDataLoader
from mineral_mapping import MineralMapper
from visualization import HyperspectralVisualizer

# Load data
loader = EnMAPDataLoader(".")
scenes = loader.list_available_scenes()
data, metadata = loader.load_scene(scenes[0]['filename'])

# Initialize mapper
wavelengths = metadata['wavelengths']
mapper = MineralMapper(wavelengths)

# Calculate spectral indices
clay_index = mapper.calculate_spectral_indices(data, 'clay')
iron_index = mapper.calculate_spectral_indices(data, 'iron_oxide')

# Perform SAM analysis
library = mapper.create_mineral_library()
sam_map = mapper.spectral_angle_mapper(data, library['clay'])

# Visualize results
visualizer = HyperspectralVisualizer()
fig = visualizer.plot_mineral_map(clay_index, title="Clay Index")
```

### Processing Large Scenes

For large scenes, use spatial subsets to reduce memory usage:

```python
from mineral_exploration_analysis import MineralExplorationAnalysis

analysis = MineralExplorationAnalysis()
# Process only first 2000x2000 pixels
subset = (slice(0, 2000), slice(0, 2000))
analysis.load_scene("scene_name.ZIP", subset=subset)
analysis.preprocess_data()
analysis.create_mineral_maps()
```

## Mineral Mapping Techniques

### 1. Spectral Indices

Quick indicators for specific minerals:
- **Clay Index**: Detects clay minerals using absorption at ~2200 nm
- **Iron Oxide Index**: Identifies iron-bearing minerals using ~850-900 nm features
- **Carbonate Index**: Detects carbonate minerals using ~2330 nm absorption
- **OH Index**: Hydroxyl-bearing minerals using ~2200 nm feature

### 2. Spectral Angle Mapper (SAM)

Measures spectral similarity between image pixels and reference spectra. Lower angles indicate better matches.

### 3. Matched Filtering

Statistical approach to detect target minerals by maximizing signal-to-noise ratio.

### 4. Absorption Depth

Quantifies the depth of mineral absorption features, useful for mapping mineral abundance.

## Output Files

The analysis generates several output files:

- `rgb_composite.png`: True-color RGB composite
- `spectral_indices.png`: Grid of all calculated spectral indices
- `sam_*.png`: SAM maps for different minerals
- `mf_*.png`: Matched filtering results
- `absorption_depths.png`: Absorption depth maps
- `pca_components.png`: Principal component images
- `sample_spectra.png`: Example pixel spectra with absorption features

## Data Format

EnMAP L2A data comes in ZIP archives containing:
- Hyperspectral imagery (typically ENVI format: .img/.hdr or GeoTIFF)
- Metadata XML files
- Quality assessment files

The loader automatically extracts and identifies the correct files.

## Key Wavelengths for Mineral Detection

| Mineral | Absorption Wavelengths (nm) |
|---------|----------------------------|
| Clay (Alunite) | 2160, 2320 |
| Clay (Kaolinite) | 2160, 2200 |
| Iron Oxide (Hematite) | 850, 900 |
| Iron Oxide (Goethite) | 900, 950 |
| Carbonate (Calcite) | 2330, 2340 |
| Carbonate (Dolomite) | 2320, 2330 |
| Sulfate (Gypsum) | 1490, 1520, 1940, 1980 |

## Tips for Mineral Exploration

1. **Preprocessing**: L2A data is atmospherically corrected, but you may need to:
   - Remove noise using MNF or PCA
   - Mask clouds and water bodies
   - Normalize spectra for comparison

2. **Reference Spectra**: For best results, use field-measured or laboratory reference spectra specific to your study area.

3. **Validation**: Always validate results with:
   - Field observations
   - Geological maps
   - Other remote sensing data

4. **Multi-temporal Analysis**: Use multiple acquisition dates to:
   - Reduce false positives
   - Account for seasonal variations
   - Improve detection confidence

## Troubleshooting

### Memory Issues
- Use spatial subsets for large scenes
- Process scenes individually
- Reduce number of bands if needed

### Missing Wavelengths
- The loader will use default wavelengths if not found in metadata
- Check header files manually if needed

### GDAL/Rasterio Errors
- Ensure GDAL is properly installed
- On Windows, consider using conda instead of pip

## References

- EnMAP Mission: https://www.enmap.org/
- Kruse, F. A., et al. (1993). The spectral image processing system (SIPS)—interactive visualization and analysis of imaging spectrometer data.
- Boardman, J. W., & Kruse, F. A. (2011). Analysis of imaging spectrometer data using N-dimensional geometry and a mixture-tuned matched filtering approach.

## License

This code is provided for research and educational purposes. Please refer to the EnMAP data license for usage restrictions on the hyperspectral data.

## Contact

For questions or issues, please refer to the project repository or contact the development team.
