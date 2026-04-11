# How to Start the Hyperspectral Mineral Exploration Web Application

## Quick Start

### Option 1: Using the run script (Recommended)
```bash
python run_web_app.py
```

### Option 2: Direct Python command
```bash
python app.py
```

### Option 3: Using Flask command
```bash
flask run
```

## Steps to Run on Any Day

1. **Navigate to the project directory:**
   ```bash
   cd "EnMAP_Ambadungardata_1"
   ```

2. **Activate your Python environment** (if using virtual environment):
   ```bash
   # For conda:
   conda activate your_environment_name
   
   # For venv:
   # Windows:
   venv\Scripts\activate
   # Linux/Mac:
   source venv/bin/activate
   ```

3. **Install dependencies** (if not already installed):
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the application:**
   ```bash
   python run_web_app.py
   ```

5. **Open your web browser** and navigate to:
   ```
   http://localhost:5000
   ```

## Troubleshooting

### Port Already in Use
If you get an error that port 5000 is already in use:
- Change the port in `app.py` or `run_web_app.py`:
  ```python
  app.run(debug=True, host='0.0.0.0', port=5001)  # Use different port
  ```
- Or kill the process using port 5000:
  ```bash
  # Windows:
  netstat -ano | findstr :5000
  taskkill /PID <PID> /F
  
  # Linux/Mac:
  lsof -ti:5000 | xargs kill
  ```

### Missing Dependencies
If you get import errors, install missing packages:
```bash
pip install flask flask-cors pillow numpy scipy scikit-learn matplotlib rasterio
```

### Logo Not Showing
Make sure the GSCO logo file exists:
- Check that `static/gsco_logo.jpg` exists
- If the file has a different name, update the path in `templates/index.html`

## Application Features

Once running, the web application provides:
- Satellite data selection (EnMAP, PRISMA, EMIT)
- Interactive world map with location search
- Rectangle drawing for area selection
- Data preview and cropping
- Comprehensive mineral exploration analysis
- Detailed mineral summary with estimates and usage information

## Stopping the Application

Press `Ctrl+C` in the terminal where the application is running.
