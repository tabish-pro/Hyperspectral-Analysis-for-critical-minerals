# Hyperspectral Mineral Exploration Web Application

## Quick Start Guide

### Windows Users (Easiest Method)
1. Double-click `start_app.bat`
2. Wait for the server to start
3. Your browser will automatically open to `http://localhost:5000`

### All Platforms
1. Open terminal/command prompt
2. Navigate to this folder:
   ```bash
   cd EnMAP_Ambadungardata_1
   ```
3. Run:
   ```bash
   python run_web_app.py
   ```
4. Open browser and go to: `http://localhost:5000`

## What You Need

- Python 3.7 or higher
- All dependencies from `requirements.txt` installed
- Demo data in `extracted_enmap_data/spectral.tif`

## First Time Setup

If running for the first time, install dependencies:
```bash
pip install -r requirements.txt
```

## Application Workflow

1. **Select Satellite Type**: Choose EnMAP, PRISMA, or EMIT
2. **Select Location**: 
   - Search for a location using the search bar
   - OR click on the map
   - OR draw a rectangle on the map to define the area
3. **Load Data**: Click "Load Demo Data"
4. **Crop Region** (Optional): Adjust the area of interest
5. **Run Analysis**: Click "Run Analysis" to perform mineral exploration
6. **View Results**: See mineral maps and detailed summary with:
   - Detected minerals
   - Abundance estimates
   - Quantity estimates (tonnes)
   - Applications and usage
   - Economic value information

## Troubleshooting

See `START_APPLICATION.md` for detailed troubleshooting guide.
