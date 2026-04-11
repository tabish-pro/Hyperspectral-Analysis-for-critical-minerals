"""
EnMAP Hyperspectral Data Loader
Handles reading and extracting EnMAP L2A hyperspectral data from ZIP files
"""

import zipfile
import os
import numpy as np
import rasterio
from pathlib import Path
import xml.etree.ElementTree as ET
from typing import Tuple, Optional, List, Dict
import warnings

warnings.filterwarnings('ignore')


class EnMAPDataLoader:
    """Class to load and manage EnMAP hyperspectral data"""
    
    def __init__(self, data_dir: str):
        """
        Initialize the EnMAP data loader
        
        Parameters:
        -----------
        data_dir : str
            Path to the directory containing EnMAP data
        """
        self.data_dir = Path(data_dir)
        self.l2a_dir = self.data_dir / "dims_op_oc_oc-en_703088011_1" / "EnMAP_Ambadungar_1" / "ENMAP.HSI.L2A"
        self.iif_dir = self.data_dir / "dims_op_oc_oc-en_703088011_1" / "EnMAP_Ambadungar_1" / "iif"
        
    def list_available_scenes(self) -> List[Dict]:
        """
        List all available EnMAP scenes
        
        Returns:
        --------
        List of dictionaries containing scene information
        """
        scenes = []
        if self.l2a_dir.exists():
            zip_files = list(self.l2a_dir.glob("*.ZIP"))
            for zip_file in zip_files:
                scenes.append({
                    'filename': zip_file.name,
                    'path': str(zip_file),
                    'size_mb': zip_file.stat().st_size / (1024 * 1024)
                })
        return scenes
    
    def extract_zip(self, zip_path: str, extract_to: Optional[str] = None) -> str:
        """
        Extract EnMAP ZIP file
        
        Parameters:
        -----------
        zip_path : str
            Path to the ZIP file
        extract_to : str, optional
            Directory to extract to. If None, extracts to same directory as ZIP
            
        Returns:
        --------
        Path to extracted directory
        """
        zip_path = Path(zip_path)
        if extract_to is None:
            extract_to = zip_path.parent / zip_path.stem
        else:
            extract_to = Path(extract_to)
        
        extract_to.mkdir(parents=True, exist_ok=True)
        
        # Handle Windows path length limitations by extracting files individually
        with zipfile.ZipFile(zip_path, 'r') as zip_ref:
            for member in zip_ref.namelist():
                try:
                    # Create parent directories if needed
                    target_path = extract_to / member
                    if member.endswith('/'):
                        target_path.mkdir(parents=True, exist_ok=True)
                    else:
                        target_path.parent.mkdir(parents=True, exist_ok=True)
                        # Extract file
                        with zip_ref.open(member) as source:
                            with open(target_path, 'wb') as target:
                                target.write(source.read())
                except Exception as e:
                    # Try with shorter path if original fails
                    if len(str(target_path)) > 260:
                        # Use a shorter name
                        short_name = Path(member).name
                        short_path = extract_to / short_name
                        try:
                            with zip_ref.open(member) as source:
                                with open(short_path, 'wb') as target:
                                    target.write(source.read())
                        except:
                            print(f"Warning: Could not extract {member}")
                    else:
                        print(f"Warning: Could not extract {member}: {e}")
        
        return str(extract_to)
    
    def find_spectral_files(self, extracted_dir: str) -> Dict[str, str]:
        """
        Find spectral data files in extracted directory
        
        Parameters:
        -----------
        extracted_dir : str
            Path to extracted directory
            
        Returns:
        --------
        Dictionary with file paths for different data types
        """
        extracted_path = Path(extracted_dir)
        files = {}
        
        # Look for common EnMAP file patterns
        # EnMAP typically uses ENVI format (.img/.hdr or .tif)
        for pattern in ['*.img', '*.tif', '*.TIF', '*.IMG']:
            found = list(extracted_path.rglob(pattern))
            if found:
                files['spectral'] = str(found[0])
                break
        
        # Look for header files
        for pattern in ['*.hdr', '*.HDR']:
            found = list(extracted_path.rglob(pattern))
            if found:
                files['header'] = str(found[0])
                break
        
        # Look for metadata XML files
        for pattern in ['*.xml', '*.XML']:
            found = list(extracted_path.rglob(pattern))
            if found:
                files['metadata'] = str(found[0])
                break
        
        return files
    
    def load_hyperspectral_cube(self, file_path: str, 
                                bands: Optional[List[int]] = None,
                                subset: Optional[Tuple[slice, slice]] = None) -> Tuple[np.ndarray, Dict]:
        """
        Load hyperspectral data cube
        
        Parameters:
        -----------
        file_path : str
            Path to the hyperspectral image file
        bands : list of int, optional
            Specific bands to load. If None, loads all bands
        subset : tuple of slices, optional
            Spatial subset (row_slice, col_slice)
            
        Returns:
        --------
        data : np.ndarray
            Hyperspectral cube (rows, cols, bands)
        metadata : dict
            Metadata dictionary with wavelength, geotransform, etc.
        """
        with rasterio.open(file_path) as src:
            # Get metadata
            metadata = {
                'width': src.width,
                'height': src.height,
                'count': src.count,
                'crs': src.crs,
                'transform': src.transform,
                'dtype': src.dtypes[0]
            }
            
            # Try to get wavelength information from tags
            if 'wavelength' in src.tags():
                try:
                    wavelengths = [float(w) for w in src.tags()['wavelength'].split(',')]
                    metadata['wavelengths'] = wavelengths
                except:
                    pass
            
            # Determine which bands to read
            if bands is None:
                bands_to_read = list(range(1, src.count + 1))
            else:
                bands_to_read = [b + 1 for b in bands]  # rasterio uses 1-based indexing
            
            # Read data
            if subset is None:
                data = src.read(bands_to_read)
            else:
                row_slice, col_slice = subset
                window = rasterio.windows.Window.from_slices(
                    (row_slice.start, row_slice.stop),
                    (col_slice.start, col_slice.stop)
                )
                data = src.read(bands_to_read, window=window)
            
            # Convert from (bands, rows, cols) to (rows, cols, bands)
            data = np.moveaxis(data, 0, -1)
            
            # Handle no-data values (convert to float first if needed)
            if src.nodata is not None:
                if data.dtype.kind in ['i', 'u']:  # Integer types
                    data = data.astype(np.float32)
                data[data == src.nodata] = np.nan
            
            return data, metadata
    
    def get_wavelengths_from_header(self, header_path: str) -> Optional[np.ndarray]:
        """
        Extract wavelength information from ENVI header file
        
        Parameters:
        -----------
        header_path : str
            Path to ENVI header file
            
        Returns:
        --------
        wavelengths : np.ndarray or None
            Array of wavelengths in nanometers
        """
        wavelengths = None
        try:
            with open(header_path, 'r') as f:
                content = f.read()
                
            # Look for wavelength information
            for line in content.split('\n'):
                if 'wavelength' in line.lower():
                    # Extract wavelength values
                    if '=' in line:
                        values_str = line.split('=')[1].strip()
                        # Remove brackets if present
                        values_str = values_str.replace('{', '').replace('}', '')
                        try:
                            wavelengths = np.array([float(v.strip()) for v in values_str.split(',')])
                            break
                        except:
                            continue
        except Exception as e:
            print(f"Warning: Could not read wavelengths from header: {e}")
        
        return wavelengths
    
    def load_scene(self, zip_filename: str, 
                   extract: bool = True,
                   bands: Optional[List[int]] = None,
                   subset: Optional[Tuple[slice, slice]] = None) -> Tuple[np.ndarray, Dict]:
        """
        Complete workflow to load an EnMAP scene
        
        Parameters:
        -----------
        zip_filename : str
            Name of the ZIP file to load
        extract : bool
            Whether to extract the ZIP file
        bands : list of int, optional
            Specific bands to load
        subset : tuple of slices, optional
            Spatial subset
            
        Returns:
        --------
        data : np.ndarray
            Hyperspectral cube
        metadata : dict
            Metadata dictionary
        """
        zip_path = self.l2a_dir / zip_filename
        
        if not zip_path.exists():
            raise FileNotFoundError(f"ZIP file not found: {zip_path}")
        
        # Extract if needed
        if extract:
            extracted_dir = self.extract_zip(str(zip_path))
        else:
            # Try to find already extracted directory
            extracted_dir = zip_path.parent / zip_path.stem
            if not extracted_dir.exists():
                extracted_dir = self.extract_zip(str(zip_path))
        
        # Find spectral files
        files = self.find_spectral_files(str(extracted_dir))
        
        if 'spectral' not in files:
            raise FileNotFoundError("Could not find spectral data file in extracted archive")
        
        # Load hyperspectral cube
        data, metadata = self.load_hyperspectral_cube(
            files['spectral'], 
            bands=bands,
            subset=subset
        )
        
        # Try to get wavelengths from header
        if 'header' in files:
            wavelengths = self.get_wavelengths_from_header(files['header'])
            if wavelengths is not None:
                metadata['wavelengths'] = wavelengths
        
        metadata['extracted_dir'] = str(extracted_dir)
        metadata['source_file'] = str(zip_path)
        
        return data, metadata


if __name__ == "__main__":
    # Example usage
    loader = EnMAPDataLoader(".")
    scenes = loader.list_available_scenes()
    print(f"Found {len(scenes)} EnMAP scenes:")
    for scene in scenes[:3]:  # Show first 3
        print(f"  - {scene['filename']} ({scene['size_mb']:.1f} MB)")
