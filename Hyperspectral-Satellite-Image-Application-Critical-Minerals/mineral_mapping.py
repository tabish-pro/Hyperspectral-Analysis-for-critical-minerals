"""
Mineral Mapping Algorithms for Hyperspectral Data
Implements various spectral analysis techniques for mineral exploration
"""

import numpy as np
from sklearn.decomposition import PCA
from sklearn.preprocessing import StandardScaler
from typing import Tuple, Optional, List, Dict
import warnings

warnings.filterwarnings('ignore')


class MineralMapper:
    """Class for mineral mapping using hyperspectral data"""
    
    def __init__(self, wavelengths: np.ndarray):
        """
        Initialize mineral mapper
        
        Parameters:
        -----------
        wavelengths : np.ndarray
            Array of wavelengths in nanometers
        """
        self.wavelengths = np.array(wavelengths)
        self.n_bands = len(wavelengths)
        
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
        try:
            cov_inv = np.linalg.inv(cov)
            mf_response[valid_mask] = np.dot(image_centered[valid_mask], np.dot(cov_inv, target_centered))
        except:
            # Fallback to simpler approach if inversion fails
            mf_response[valid_mask] = np.dot(image_centered[valid_mask], target_centered)
        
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
        pca = PCA(n_components=min(n_components, bands))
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
        rows, cols, bands = image.shape
        
        # Reshape to (pixels, bands)
        image_2d = image.reshape(-1, bands)
        
        # Remove NaN values
        valid_mask = ~np.isnan(image_2d).any(axis=1)
        image_2d_valid = image_2d[valid_mask]
        
        # Estimate noise covariance using spatial differences
        # Simple approach: use difference between adjacent pixels
        noise_estimate = np.diff(image_2d_valid, axis=0)
        noise_cov = np.cov(noise_estimate.T)
        
        # Data covariance
        data_cov = np.cov(image_2d_valid.T)
        
        # Add small value for numerical stability
        noise_cov += np.eye(bands) * 1e-6
        data_cov += np.eye(bands) * 1e-6
        
        # Solve generalized eigenvalue problem
        # data_cov * v = lambda * noise_cov * v
        try:
            eigenvalues, eigenvectors = np.linalg.eig(
                np.linalg.solve(noise_cov, data_cov)
            )
            
            # Sort by eigenvalues (descending)
            idx = np.argsort(eigenvalues)[::-1]
            eigenvalues = eigenvalues[idx]
            eigenvectors = eigenvectors[:, idx]
            
            # Select n_components
            eigenvectors = eigenvectors[:, :n_components]
            eigenvalues = eigenvalues[:n_components]
            
            # Transform data
            mnf_result = np.dot(image_2d_valid, eigenvectors)
            
            # Reshape back to image
            mnf_image = np.full((rows * cols, n_components), np.nan)
            mnf_image[valid_mask] = mnf_result
            mnf_image = mnf_image.reshape(rows, cols, n_components)
            
        except:
            # Fallback to PCA if MNF fails
            print("Warning: MNF failed, using PCA instead")
            mnf_image, eigenvalues = self.principal_component_analysis(image, n_components)
        
        return mnf_image, eigenvalues
    
    def create_mineral_library(self) -> Dict[str, np.ndarray]:
        """
        Create a simple mineral spectral library
        
        Returns:
        --------
        library : dict
            Dictionary of mineral names and their reference spectra
        """
        library = {}
        
        # Create synthetic spectra based on known absorption features
        n_bands = len(self.wavelengths)
        
        # Clay minerals (alunite-like) - create smooth spectrum with absorption features
        clay_spectrum = np.ones(n_bands) * 0.5  # Base reflectance
        # Add absorption features
        for i, wl in enumerate(self.wavelengths):
            # Absorption at 2160nm
            if 2100 <= wl <= 2220:
                depth = 0.3 * np.exp(-((wl - 2160) / 30) ** 2)
                clay_spectrum[i] -= depth
            # Absorption at 2320nm
            if 2280 <= wl <= 2360:
                depth = 0.2 * np.exp(-((wl - 2320) / 40) ** 2)
                clay_spectrum[i] -= depth
        clay_spectrum = np.clip(clay_spectrum, 0.1, 1.0)  # Ensure valid range
        library['clay'] = clay_spectrum
        
        # Iron oxide (hematite-like)
        iron_spectrum = np.ones(n_bands) * 0.4  # Lower base reflectance for iron
        # Add absorption features in visible-NIR
        for i, wl in enumerate(self.wavelengths):
            if 800 <= wl <= 950:
                depth = 0.25 * np.exp(-((wl - 875) / 50) ** 2)
                iron_spectrum[i] -= depth
        iron_spectrum = np.clip(iron_spectrum, 0.1, 1.0)
        library['iron_oxide'] = iron_spectrum
        
        # Carbonate (calcite-like)
        carbonate_spectrum = np.ones(n_bands) * 0.6  # Higher base reflectance
        # Add absorption feature around 2330nm
        for i, wl in enumerate(self.wavelengths):
            if 2300 <= wl <= 2360:
                depth = 0.15 * np.exp(-((wl - 2330) / 30) ** 2)
                carbonate_spectrum[i] -= depth
        carbonate_spectrum = np.clip(carbonate_spectrum, 0.2, 1.0)
        library['carbonate'] = carbonate_spectrum
        
        return library


if __name__ == "__main__":
    # Example usage
    wavelengths = np.linspace(420, 2450, 244)  # EnMAP wavelength range
    mapper = MineralMapper(wavelengths)
    
    print("Mineral mapper initialized")
    print(f"Wavelength range: {wavelengths[0]:.1f} - {wavelengths[-1]:.1f} nm")
    print(f"Number of bands: {len(wavelengths)}")
