"""
Visualization utilities for hyperspectral mineral mapping
"""

import numpy as np
import matplotlib.pyplot as plt
import matplotlib.colors as mcolors
from matplotlib.colors import LinearSegmentedColormap
from typing import Optional, Tuple, List, Dict
import warnings

warnings.filterwarnings('ignore')


class HyperspectralVisualizer:
    """Class for visualizing hyperspectral data and mineral maps"""
    
    def __init__(self):
        """Initialize visualizer"""
        # Create custom colormaps for mineral mapping
        self.mineral_colormaps = {
            'clay': plt.cm.YlOrBr,
            'iron_oxide': plt.cm.Reds,
            'carbonate': plt.cm.Blues,
            'sam': plt.cm.viridis_r,  # Reversed for SAM (low = good match)
            'mf': plt.cm.hot
        }
    
    def plot_rgb_composite(self, image: np.ndarray,
                          wavelengths: np.ndarray,
                          r_band: Optional[int] = None,
                          g_band: Optional[int] = None,
                          b_band: Optional[int] = None,
                          stretch: str = 'linear',
                          percentile: Tuple[float, float] = (2, 98)) -> plt.Figure:
        """
        Create RGB composite from hyperspectral data
        
        Parameters:
        -----------
        image : np.ndarray
            Hyperspectral cube (rows, cols, bands)
        wavelengths : np.ndarray
            Wavelength array
        r_band, g_band, b_band : int, optional
            Band indices for RGB. If None, uses closest to 650nm, 550nm, 450nm
        stretch : str
            Stretch type ('linear', 'histogram')
        percentile : tuple
            Percentile values for stretching
            
        Returns:
        --------
        fig : matplotlib Figure
        """
        rows, cols, bands = image.shape
        
        # Find bands if not specified
        if r_band is None:
            r_band = np.argmin(np.abs(wavelengths - 650))
        if g_band is None:
            g_band = np.argmin(np.abs(wavelengths - 550))
        if b_band is None:
            b_band = np.argmin(np.abs(wavelengths - 450))
        
        # Extract RGB bands
        r = image[:, :, r_band].copy()
        g = image[:, :, g_band].copy()
        b = image[:, :, b_band].copy()
        
        # Handle NaN values
        r = np.nan_to_num(r, nan=0)
        g = np.nan_to_num(g, nan=0)
        b = np.nan_to_num(b, nan=0)
        
        # Stretch values
        def stretch_band(band):
            if stretch == 'linear':
                p_low, p_high = np.percentile(band[band > 0], percentile)
                band = np.clip((band - p_low) / (p_high - p_low + 1e-6), 0, 1)
            elif stretch == 'histogram':
                # Histogram equalization
                band_flat = band.flatten()
                band_flat = band_flat[band_flat > 0]
                if len(band_flat) > 0:
                    sorted_vals = np.sort(band_flat)
                    band = np.interp(band, sorted_vals, np.linspace(0, 1, len(sorted_vals)))
            return band
        
        r = stretch_band(r)
        g = stretch_band(g)
        b = stretch_band(b)
        
        # Create RGB composite
        rgb = np.dstack([r, g, b])
        
        # Plot
        fig, ax = plt.subplots(figsize=(12, 10))
        ax.imshow(rgb)
        ax.set_title(f'RGB Composite (R:{wavelengths[r_band]:.0f}nm, '
                    f'G:{wavelengths[g_band]:.0f}nm, '
                    f'B:{wavelengths[b_band]:.0f}nm)')
        ax.axis('off')
        
        return fig
    
    def plot_spectrum(self, spectrum: np.ndarray,
                     wavelengths: np.ndarray,
                     label: Optional[str] = None,
                     ax: Optional[plt.Axes] = None) -> plt.Figure:
        """
        Plot a single spectrum
        
        Parameters:
        -----------
        spectrum : np.ndarray
            Spectrum values
        wavelengths : np.ndarray
            Wavelength array
        label : str, optional
            Label for the spectrum
        ax : matplotlib Axes, optional
            Axes to plot on
            
        Returns:
        --------
        fig : matplotlib Figure
        """
        if ax is None:
            fig, ax = plt.subplots(figsize=(10, 6))
        else:
            fig = ax.figure
        
        ax.plot(wavelengths, spectrum, label=label, linewidth=2)
        ax.set_xlabel('Wavelength (nm)', fontsize=12)
        ax.set_ylabel('Reflectance', fontsize=12)
        ax.set_title('Spectrum' if label is None else f'Spectrum: {label}', fontsize=14)
        ax.grid(True, alpha=0.3)
        if label:
            ax.legend()
        
        return fig
    
    def plot_mineral_map(self, mineral_map: np.ndarray,
                        title: str = "Mineral Map",
                        cmap: Optional[str] = None,
                        vmin: Optional[float] = None,
                        vmax: Optional[float] = None,
                        colorbar_label: str = "Value") -> plt.Figure:
        """
        Plot a mineral map
        
        Parameters:
        -----------
        mineral_map : np.ndarray
            2D mineral map
        title : str
            Plot title
        cmap : str, optional
            Colormap name
        vmin, vmax : float, optional
            Value range for colormap
        colorbar_label : str
            Label for colorbar
            
        Returns:
        --------
        fig : matplotlib Figure
        """
        fig, ax = plt.subplots(figsize=(12, 10))
        
        # Handle NaN values
        map_clean = np.nan_to_num(mineral_map, nan=0)
        
        # Set default colormap
        if cmap is None:
            cmap = 'viridis'
        
        # Set value range
        if vmin is None:
            vmin = np.nanpercentile(map_clean, 2)
        if vmax is None:
            vmax = np.nanpercentile(map_clean, 98)
        
        # Plot
        im = ax.imshow(map_clean, cmap=cmap, vmin=vmin, vmax=vmax)
        ax.set_title(title, fontsize=14, fontweight='bold')
        ax.axis('off')
        
        # Add colorbar
        cbar = plt.colorbar(im, ax=ax, fraction=0.046, pad=0.04)
        cbar.set_label(colorbar_label, fontsize=12)
        
        return fig
    
    def plot_sam_map(self, sam_map: np.ndarray,
                    threshold: Optional[float] = None) -> plt.Figure:
        """
        Plot Spectral Angle Mapper result
        
        Parameters:
        -----------
        sam_map : np.ndarray
            SAM angle map (radians)
        threshold : float, optional
            Threshold angle in radians for classification
            
        Returns:
        --------
        fig : matplotlib Figure
        """
        # Convert to degrees for display
        sam_deg = np.rad2deg(sam_map)
        
        fig, ax = plt.subplots(figsize=(12, 10))
        
        # Plot SAM map
        im = ax.imshow(sam_deg, cmap='viridis_r', vmin=0, vmax=45)
        ax.set_title('Spectral Angle Mapper (SAM)', fontsize=14, fontweight='bold')
        ax.axis('off')
        
        # Add colorbar
        cbar = plt.colorbar(im, ax=ax, fraction=0.046, pad=0.04)
        cbar.set_label('Spectral Angle (degrees)', fontsize=12)
        
        # Add threshold line if provided
        if threshold is not None:
            threshold_deg = np.rad2deg(threshold)
            ax.contour(sam_deg, levels=[threshold_deg], colors='red', 
                      linewidths=2, linestyles='dashed')
            ax.text(0.02, 0.98, f'Threshold: {threshold_deg:.1f}°', 
                   transform=ax.transAxes, fontsize=12,
                   verticalalignment='top', bbox=dict(boxstyle='round', 
                   facecolor='white', alpha=0.8))
        
        return fig
    
    def plot_multiple_maps(self, maps: Dict[str, np.ndarray],
                          titles: Optional[Dict[str, str]] = None,
                          ncols: int = 3) -> plt.Figure:
        """
        Plot multiple mineral maps in a grid
        
        Parameters:
        -----------
        maps : dict
            Dictionary of map names and arrays
        titles : dict, optional
            Dictionary of custom titles
        ncols : int
            Number of columns in grid
            
        Returns:
        --------
        fig : matplotlib Figure
        """
        n_maps = len(maps)
        nrows = int(np.ceil(n_maps / ncols))
        
        fig, axes = plt.subplots(nrows, ncols, figsize=(5*ncols, 5*nrows))
        axes = axes.flatten() if n_maps > 1 else [axes]
        
        for idx, (name, map_data) in enumerate(maps.items()):
            ax = axes[idx]
            
            title = titles[name] if titles and name in titles else name
            map_clean = np.nan_to_num(map_data, nan=0)
            
            vmin = np.nanpercentile(map_clean, 2)
            vmax = np.nanpercentile(map_clean, 98)
            
            im = ax.imshow(map_clean, cmap='viridis', vmin=vmin, vmax=vmax)
            ax.set_title(title, fontsize=12, fontweight='bold')
            ax.axis('off')
            
            plt.colorbar(im, ax=ax, fraction=0.046, pad=0.04)
        
        # Hide unused subplots
        for idx in range(n_maps, len(axes)):
            axes[idx].axis('off')
        
        plt.tight_layout()
        return fig
    
    def plot_absorption_features(self, image: np.ndarray,
                                wavelengths: np.ndarray,
                                pixel_coords: List[Tuple[int, int]],
                                labels: Optional[List[str]] = None) -> plt.Figure:
        """
        Plot spectra from specific pixels with absorption features highlighted
        
        Parameters:
        -----------
        image : np.ndarray
            Hyperspectral cube
        wavelengths : np.ndarray
            Wavelength array
        pixel_coords : list of tuples
            List of (row, col) pixel coordinates
        labels : list of str, optional
            Labels for each pixel
            
        Returns:
        --------
        fig : matplotlib Figure
        """
        fig, ax = plt.subplots(figsize=(12, 8))
        
        # Common absorption wavelengths
        absorption_wls = {
            'Clay (2160nm)': 2160,
            'Clay (2320nm)': 2320,
            'Iron Oxide (850nm)': 850,
            'Iron Oxide (900nm)': 900,
            'Carbonate (2330nm)': 2330,
            'OH (2200nm)': 2200
        }
        
        colors = plt.cm.tab10(np.linspace(0, 1, len(pixel_coords)))
        
        for idx, (row, col) in enumerate(pixel_coords):
            spectrum = image[row, col, :]
            label = labels[idx] if labels and idx < len(labels) else f'Pixel ({row}, {col})'
            ax.plot(wavelengths, spectrum, label=label, color=colors[idx], linewidth=2)
        
        # Add vertical lines for absorption features
        for name, wl in absorption_wls.items():
            if wavelengths[0] <= wl <= wavelengths[-1]:
                ax.axvline(wl, color='gray', linestyle='--', alpha=0.5, linewidth=1)
                ax.text(wl, ax.get_ylim()[1] * 0.95, name, rotation=90, 
                       verticalalignment='bottom', fontsize=8, alpha=0.7)
        
        ax.set_xlabel('Wavelength (nm)', fontsize=12)
        ax.set_ylabel('Reflectance', fontsize=12)
        ax.set_title('Pixel Spectra with Absorption Features', fontsize=14, fontweight='bold')
        ax.grid(True, alpha=0.3)
        ax.legend()
        
        return fig
    
    def save_figure(self, fig: plt.Figure, filename: str, dpi: int = 300):
        """
        Save figure to file
        
        Parameters:
        -----------
        fig : matplotlib Figure
            Figure to save
        filename : str
            Output filename
        dpi : int
            Resolution for saved figure
        """
        fig.savefig(filename, dpi=dpi, bbox_inches='tight', facecolor='white')
        print(f"Figure saved to {filename}")


if __name__ == "__main__":
    print("Hyperspectral visualizer initialized")
    print("Available visualization functions:")
    print("  - plot_rgb_composite")
    print("  - plot_spectrum")
    print("  - plot_mineral_map")
    print("  - plot_sam_map")
    print("  - plot_multiple_maps")
    print("  - plot_absorption_features")
