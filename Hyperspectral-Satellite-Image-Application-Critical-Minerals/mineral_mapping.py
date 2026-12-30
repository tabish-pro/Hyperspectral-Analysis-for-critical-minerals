"""
Mineral Mapping Algorithms for Hyperspectral Data
Implements various spectral analysis techniques for mineral exploration
"""

import numpy as np
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler
from typing import Tuple, Optional, List, Dict
import warnings
from pathlib import Path

USGS_SAMPLES = {
    'clay': 'Kaolinite_KGa-1_(wxl)_ASDNGb_AREF',
    'iron_oxide': 'Hematite_HS45.3_ASDFRb_AREF',
    'carbonate': 'Calcite_WS272_ASDNGa_AREF',
}

warnings.filterwarnings('ignore')


class MineralMapper:
    """Class for mineral mapping using hyperspectral data"""
    
    def __init__(self, wavelengths: np.ndarray, fwhm=None):
        """
        Initialize mineral mapper
        
        Parameters:
        -----------
        wavelengths : np.ndarray
            Array of wavelengths in nanometers
        """
        self.wavelengths = np.array(wavelengths)
        self.n_bands = len(wavelengths)
        self.fwhm = fwhm
        self._library = None
        
        # Common mineral absorption features (wavelengths in nm)
        self.mineral_features = {
            'clay': {'alunite': [2160, 2320], 'kaolinite': [2160, 2200], 
                    'montmorillonite': [2200, 2300]},
            'iron_oxide': {'hematite': [850, 900], 'goethite': [900, 950]},
            'carbonate': {'calcite': [2330, 2340], 'dolomite': [2320, 2330]},
            'sulfate': {'gypsum': [1490, 1520, 1940, 1980]},
            'silicate': {'muscovite': [2200, 2350], 'biotite': [2300, 2400]}
        }
    
    def normalize_spectrum(self, spectrum: np.ndarray, method: str = 'l2') -> np.ndarray:
        """
        Normalize spectrum
        
        Parameters:
        -----------
        spectrum : np.ndarray
            Input spectrum
        method : str
            Normalization method ('l2', 'minmax', 'snv')
            
        Returns:
        --------
        normalized : np.ndarray
            Normalized spectrum
        """
        spectrum = np.array(spectrum)
        
        if method == 'l2':
            norm = np.linalg.norm(spectrum)
            if norm > 0:
                return spectrum / norm
            return spectrum
        elif method == 'minmax':
            min_val = np.nanmin(spectrum)
            max_val = np.nanmax(spectrum)
            if max_val > min_val:
                return (spectrum - min_val) / (max_val - min_val)
            return spectrum
        elif method == 'snv':  # Standard Normal Variate
            mean = np.nanmean(spectrum)
            std = np.nanstd(spectrum)
            if std > 0:
                return (spectrum - mean) / std
            return spectrum
        else:
            return spectrum
    
    def spectral_angle_mapper(self, image: np.ndarray, 
                             reference_spectrum: np.ndarray,
                             normalize: bool = True) -> np.ndarray:
        """
        Spectral Angle Mapper (SAM) classification
        
        Parameters:
        -----------
        image : np.ndarray
            Hyperspectral cube (rows, cols, bands)
        reference_spectrum : np.ndarray
            Reference spectrum for comparison
        normalize : bool
            Whether to normalize spectra before comparison
            
        Returns:
        --------
        sam_map : np.ndarray
            SAM angle map (lower values = better match)
        """
        rows, cols, bands = image.shape
        
        if normalize:
            ref_spectrum = self.normalize_spectrum(reference_spectrum)
        else:
            ref_spectrum = reference_spectrum.copy()
        
        # Reshape image to (pixels, bands)
        image_2d = image.reshape(-1, bands)
        
        # Handle NaN values - create mask for valid pixels
        valid_mask = ~np.isnan(image_2d).any(axis=1)
        
        # Normalize image spectra if needed
        if normalize:
            norms = np.linalg.norm(image_2d, axis=1, keepdims=True)
            valid_mask &= norms[:,0] > 0
            norms[norms == 0] = 1  # Avoid division by zero
            image_2d_norm = image_2d / norms
        else:
            image_2d_norm = image_2d
        
        # Calculate spectral angle
        # SAM = arccos(dot product of normalized vectors)
        dot_product = np.full(image_2d_norm.shape[0], np.nan)
        dot_product[valid_mask] = np.dot(image_2d_norm[valid_mask], ref_spectrum)
        dot_product = np.clip(dot_product, -1.0, 1.0)  # Ensure valid range for arccos
        sam_angles = np.arccos(dot_product)
        
        # Reshape back to image dimensions
        sam_map = sam_angles.reshape(rows, cols)
        
        return sam_map
    
    def matched_filtering(self, image: np.ndarray,
                         target_spectrum: np.ndarray,
                         background_mean: Optional[np.ndarray] = None) -> np.ndarray:
        """
        Matched Filtering for target detection
        
        Parameters:
        -----------
        image : np.ndarray
            Hyperspectral cube (rows, cols, bands)
        target_spectrum : np.ndarray
            Target spectrum to detect
        background_mean : np.ndarray, optional
            Background mean spectrum. If None, uses image mean
            
        Returns:
        --------
        mf_map : np.ndarray
            Matched filter response map
        """
        rows, cols, bands = image.shape
        
        # Reshape image
        image_2d = image.reshape(-1, bands)
        
        # Handle NaN values - create mask for valid pixels
        valid_mask = ~np.isnan(image_2d).any(axis=1)
        
        if np.sum(valid_mask) == 0:
            # No valid pixels
            return np.full((rows, cols), np.nan)
        
        # Calculate background mean if not provided (using only valid pixels)
        if background_mean is None:
            background_mean = np.nanmean(image_2d[valid_mask], axis=0)
        
        # Center the data
        image_centered = image_2d - background_mean
        target_centered = target_spectrum - background_mean
        
        # Calculate covariance matrix (using only valid pixels)
        valid_data = image_centered[valid_mask]
        if valid_data.shape[0] < 2:
            # Not enough valid pixels for covariance
            return np.full((rows, cols), np.nan)
        
        cov = np.cov(valid_data.T)
        
        # Add small value to diagonal for numerical stability
        cov += np.eye(bands) * 1e-6
        
        # Calculate matched filter
        mf_response = np.full(image_2d.shape[0], np.nan)
        weights = np.linalg.solve(cov,target_centered)
        norm = float(target_centered @ weights)
        if not np.isfinite(norm) or norm <= 0:
            raise ValueError('Reference is indistinguishable from the background.')
        mf_response[valid_mask] = image_centered[valid_mask] @ (weights/norm)

        # Reshape back to image dimensions
        mf_map = mf_response.reshape(rows, cols)
        
        return mf_map
    
    def calculate_spectral_indices(self, image: np.ndarray,
                                  index_name: str) -> np.ndarray:
        """
        Calculate spectral indices for mineral detection
        
        Parameters:
        -----------
        image : np.ndarray
            Hyperspectral cube (rows, cols, bands)
        index_name : str
            Name of the index to calculate
            
        Returns:
        --------
        index_map : np.ndarray
            Spectral index map
        """
        # Find closest band indices for given wavelengths
        def find_band(wl):
            return np.argmin(np.abs(self.wavelengths - wl))
        
        rows, cols, bands = image.shape
        
        if index_name.lower() == 'clay':
            # Clay index using bands around 2200nm
            band1_idx = find_band(2100)
            band2_idx = find_band(2200)
            band3_idx = find_band(2300)
            if band1_idx < bands and band2_idx < bands and band3_idx < bands:
                index = (image[:, :, band2_idx] - image[:, :, band1_idx]) / \
                        (image[:, :, band2_idx] - image[:, :, band3_idx] + 1e-6)
            else:
                index = np.zeros((rows, cols))
        
        elif index_name.lower() == 'iron_oxide':
            # Iron oxide index using bands around 850-900nm
            band1_idx = find_band(800)
            band2_idx = find_band(900)
            if band1_idx < bands and band2_idx < bands:
                index = image[:, :, band2_idx] / (image[:, :, band1_idx] + 1e-6)
            else:
                index = np.zeros((rows, cols))
        
        elif index_name.lower() == 'carbonate':
            # Carbonate index using bands around 2330nm
            band1_idx = find_band(2300)
            band2_idx = find_band(2330)
            band3_idx = find_band(2360)
            if band1_idx < bands and band2_idx < bands and band3_idx < bands:
                index = (image[:, :, band2_idx] - image[:, :, band1_idx]) / \
                        (image[:, :, band3_idx] - image[:, :, band1_idx] + 1e-6)
            else:
                index = np.zeros((rows, cols))
        
        elif index_name.lower() == 'oh':
            # Hydroxyl index around 2200nm
            band1_idx = find_band(2100)
            band2_idx = find_band(2200)
            band3_idx = find_band(2300)
            if band1_idx < bands and band2_idx < bands and band3_idx < bands:
                index = (image[:, :, band2_idx] - image[:, :, band1_idx]) / \
                        (image[:, :, band2_idx] + image[:, :, band3_idx] + 1e-6)
            else:
                index = np.zeros((rows, cols))
        
        else:
            raise ValueError(f"Unknown index: {index_name}")
        
        return index
    
    def absorption_depth(self, image: np.ndarray,
                        center_wl: float,
                        left_wl: float,
                        right_wl: float) -> np.ndarray:
        """
        Calculate absorption depth at a specific wavelength
        
        Parameters:
        -----------
        image : np.ndarray
            Hyperspectral cube
        center_wl : float
            Center wavelength of absorption feature (nm)
        left_wl : float
            Left shoulder wavelength (nm)
        right_wl : float
            Right shoulder wavelength (nm)
            
        Returns:
        --------
        depth_map : np.ndarray
            Absorption depth map
        """
        def find_band(wl):
            return np.argmin(np.abs(self.wavelengths - wl))
        
        center_idx = find_band(center_wl)
        left_idx = find_band(left_wl)
        right_idx = find_band(right_wl)
        
        rows, cols, bands = image.shape
        
        if center_idx >= bands or left_idx >= bands or right_idx >= bands:
            return np.zeros((rows, cols))
        
        # Calculate continuum line
        continuum = (image[:, :, right_idx] - image[:, :, left_idx]) / \
                   (self.wavelengths[right_idx] - self.wavelengths[left_idx]) * \
                   (self.wavelengths[center_idx] - self.wavelengths[left_idx]) + \
                   image[:, :, left_idx]
        
        # Calculate absorption depth
        depth = continuum - image[:, :, center_idx]
        
        # Normalize by continuum
        depth_normalized = depth / (continuum + 1e-6)
        
        return depth_normalized
    
    def principal_component_analysis(self, image: np.ndarray,
                                    n_components: int = 10) -> Tuple[np.ndarray, np.ndarray]:
        """
        Perform Principal Component Analysis
        
        Parameters:
        -----------
        image : np.ndarray
            Hyperspectral cube (rows, cols, bands)
        n_components : int
            Number of principal components to compute
            
        Returns:
        --------
        pca_components : np.ndarray
            Principal component images (rows, cols, n_components)
        explained_variance : np.ndarray
            Explained variance ratio for each component
        """
        rows, cols, bands = image.shape
        
        # Reshape to (pixels, bands)
        image_2d = image.reshape(-1, bands)
        
        # Remove NaN values
        valid_mask = ~np.isnan(image_2d).any(axis=1)
        image_2d_valid = image_2d[valid_mask]
        
        # Standardize
        scaler = StandardScaler()
        image_2d_scaled = scaler.fit_transform(image_2d_valid)
        
        # Perform PCA
        if len(image_2d_valid)<2 or not np.any(np.ptp(image_2d_valid, axis=0)):
            raise ValueError('PCA requires two or more distinct spectra.')
        n_components = min(n_components, bands, len(image_2d_valid)-1)
        pca = PCA(n_components=n_components, random_state=0)
        pca_result = pca.fit_transform(image_2d_scaled)
        
        # Reshape back to image
        pca_image = np.full((rows * cols, n_components), np.nan)
        pca_image[valid_mask] = pca_result
        pca_image = pca_image.reshape(rows, cols, n_components)
        
        explained_variance = pca.explained_variance_ratio_
        
        return pca_image, explained_variance
    
    def minimum_noise_fraction(self, image: np.ndarray,
                              n_components: int = 10) -> Tuple[np.ndarray, np.ndarray]:
        """
        Minimum Noise Fraction (MNF) transformation
        
        Parameters:
        -----------
        image : np.ndarray
            Hyperspectral cube (rows, cols, bands)
        n_components : int
            Number of MNF components to compute
            
        Returns:
        --------
        mnf_components : np.ndarray
            MNF component images (rows, cols, n_components)
        eigenvalues : np.ndarray
            Eigenvalues for each component
        """
        from scipy.linalg import eigh
        rows, cols, bands = image.shape
        mask = np.isfinite(image).all(axis=2)
        pixels = image[mask].astype(float)
        if len(pixels) < 3 or not np.any(np.ptp(pixels,axis=0)):
            raise ValueError('MNF needs at least three valid pixels with variation.')
        # Estimate per-pixel noise from real neighbours, never across rows or gaps.
        pairs = []
        for axis in (0,1):
            good = mask[:-1] & mask[1:] if axis == 0 else mask[:,:-1] & mask[:,1:]
            pairs.append(np.diff(image,axis=axis)[good])
        diffs = np.concatenate(pairs)
        if len(diffs) < 2:
            raise ValueError('MNF needs at least two valid adjacent pixel pairs.')
        noise = np.atleast_2d(np.cov(diffs,rowvar=False)) / 2
        covariance = np.atleast_2d(np.cov(pixels,rowvar=False))
        ridge = max(float(np.trace(covariance))/bands * 1e-6, 1e-12)
        values, vectors = eigh(covariance, noise + ridge*np.eye(bands))
        count = min(n_components, bands, len(pixels)-1)
        result = np.full((rows,cols,count),np.nan)
        result[mask] = (pixels-pixels.mean(axis=0)) @ vectors[:,::-1][:,:count]
        return result, values[::-1][:count]

    def create_mineral_library(self) -> Dict[str, np.ndarray]:
        """USGS splib07a ASD absolute reflectance. Gaussian approximation when FWHM is known."""
        if self._library is not None:
            return self._library
        root = Path(__file__).resolve().parent.parent / 'data' / 'splib07a'
        def read(name):
            return np.loadtxt(root / ('splib07a_' + name + '.txt'), skiprows=1)
        grid = np.round(read('Wavelengths_ASD_0.35-2.5_microns_2151_ch') * 1000, 3)
        target = self.wavelengths
        if not np.isfinite(target).all() or target.min() < grid.min() or target.max() > grid.max():
            raise ValueError('Wavelengths outside the USGS reference range (350–2500 nm).')
        response = None
        if self.fwhm is not None:
            widths = np.asarray(self.fwhm, dtype=float)
            if widths.shape != target.shape or not np.all(np.isfinite(widths) & (widths > 0)):
                raise ValueError('Expected one positive bandwidth per wavelength.')
            response = np.exp(-4 * np.log(2) * ((grid - target[:, None]) / widths[:, None])**2)
            if np.any(response.sum(axis=1) == 0):
                raise ValueError('Reference grid cannot resolve the band.')
            response /= response.sum(axis=1, keepdims=True)
        library = {}
        for mineral, sample in USGS_SAMPLES.items():
            y = read(sample)
            if y.shape != grid.shape or not np.all(np.isfinite(y) & (y >= 0)):
                raise ValueError(f'Invalid reference data: {sample}')
            library[mineral] = response @ y if response is not None else np.interp(target, grid, y)
        self._library = library
        return library


if __name__ == "__main__":
    # Example usage
    wavelengths = np.linspace(420, 2450, 244)  # EnMAP wavelength range
    mapper = MineralMapper(wavelengths)
    
    print("Mineral mapper initialized")
    print(f"Wavelength range: {wavelengths[0]:.1f} - {wavelengths[-1]:.1f} nm")
    print(f"Number of bands: {len(wavelengths)}")
