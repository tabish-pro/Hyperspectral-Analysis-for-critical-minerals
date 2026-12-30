"""
Main script for mineral exploration analysis using EnMAP hyperspectral data
"""

import numpy as np
import os
from pathlib import Path
import matplotlib.pyplot as plt
from enmap_data_loader import EnMAPDataLoader
from mineral_mapping import MineralMapper
from visualization import HyperspectralVisualizer
import warnings

warnings.filterwarnings('ignore')


class MineralExplorationAnalysis:
    """Main class for mineral exploration analysis workflow"""
    
    def __init__(self, data_dir: str = "."):
        """
        Initialize the analysis workflow
        
        Parameters:
        -----------
        data_dir : str
            Path to the directory containing EnMAP data
        """
        self.data_dir = data_dir
        self.loader = EnMAPDataLoader(data_dir)
        self.visualizer = HyperspectralVisualizer()
        self.mapper = None
        self.image_data = None
        self.metadata = None
        self.wavelengths = None
        
    def load_scene(self, zip_filename: str, 
                   subset: tuple = None,
                   max_size_mb: float = 500):
        """
        Load an EnMAP scene
        
        Parameters:
        -----------
        zip_filename : str
            Name of the ZIP file to load
        subset : tuple of slices, optional
            Spatial subset (row_slice, col_slice) to reduce memory usage
        max_size_mb : float
            Maximum size in MB. If scene is larger, will use subset
        """
        print(f"Loading scene: {zip_filename}")
        
        # Check file size
        zip_path = self.loader.l2a_dir / zip_filename
        if zip_path.exists():
            size_mb = zip_path.stat().st_size / (1024 * 1024)
            print(f"  File size: {size_mb:.1f} MB")
            
            # Use subset if file is too large
            if size_mb > max_size_mb and subset is None:
                print(f"  Warning: File is large. Consider using a subset.")
        
        # Load data
        self.image_data, self.metadata = self.loader.load_scene(
            zip_filename,
            extract=True,
            subset=subset
        )
        
        print(f"  Loaded image shape: {self.image_data.shape}")
        print(f"  Data type: {self.image_data.dtype}")
        
        # Get wavelengths
        if 'wavelengths' in self.metadata:
            self.wavelengths = np.array(self.metadata['wavelengths'])
            print(f"  Wavelength range: {self.wavelengths[0]:.1f} - {self.wavelengths[-1]:.1f} nm")
            print(f"  Number of bands: {len(self.wavelengths)}")
        else:
            # Create default wavelength array for EnMAP (420-2450 nm, ~244 bands)
            n_bands = self.image_data.shape[2]
            self.wavelengths = np.linspace(420, 2450, n_bands)
            print(f"  Using default wavelength range: {self.wavelengths[0]:.1f} - {self.wavelengths[-1]:.1f} nm")
        
        # Initialize mineral mapper
        self.mapper = MineralMapper(self.wavelengths)
        
        print("Scene loaded successfully!")
    
    def preprocess_data(self):
        """Preprocess the hyperspectral data"""
        print("\nPreprocessing data...")
        
        # Remove negative values (shouldn't exist in reflectance data)
        self.image_data[self.image_data < 0] = np.nan
        
        # Check if values are reasonable
        max_val = np.nanmax(self.image_data)
        min_val = np.nanmin(self.image_data)
        print(f"  Value range: {min_val:.4f} - {max_val:.4f}")
        
        # If values are very large, they might be in DN or scaled reflectance
        # EnMAP L2A data is typically in reflectance units (0-1) or scaled (0-10000)
        if max_val > 10 and not (self.metadata or {}).get('calibration'):
            print("  Note: Values appear to be in DN or scaled units")
            print("  Normalizing to 0-1 range for analysis...")
            # Normalize band by band to preserve spectral shape
            # Use 99th percentile per band to avoid outliers
            for band_idx in range(self.image_data.shape[2]):
                band_data = self.image_data[:, :, band_idx]
                if np.sum(~np.isnan(band_data)) > 0:  # Only normalize if band has valid data
                    p99 = np.nanpercentile(band_data, 99)
                    if p99 > 0:
                        self.image_data[:, :, band_idx] = band_data / p99
                        # Clip to reasonable range
                        self.image_data[:, :, band_idx] = np.clip(self.image_data[:, :, band_idx], 0, 1)
            print(f"  Normalized each band using 99th percentile")
        
        # Remove any remaining invalid values
        self.image_data[np.isinf(self.image_data)] = np.nan
        
        # Check for bands that are entirely NaN and remove them
        valid_bands = []
        for band_idx in range(self.image_data.shape[2]):
            band_data = self.image_data[:, :, band_idx]
            if np.sum(~np.isnan(band_data)) > 0:
                valid_bands.append(band_idx)
        
        if len(valid_bands) < self.image_data.shape[2]:
            print(f"  Removing {self.image_data.shape[2] - len(valid_bands)} bands with all NaN values")
            original_n_bands = self.image_data.shape[2]
            self.image_data = self.image_data[:, :, valid_bands]
            # Update wavelengths
            if self.wavelengths is not None and len(self.wavelengths) == original_n_bands:
                self.wavelengths = self.wavelengths[valid_bands]
                print(f"  Updated wavelengths array: {len(self.wavelengths)} bands")
                # Re-initialize mapper with updated wavelengths
                if self.mapper is not None:
                    widths = self.mapper.fwhm
                    if widths is not None:
                        widths = np.asarray(widths)[valid_bands]
                    self.mapper = MineralMapper(self.wavelengths, widths)
                    print(f"  Re-initialized mineral mapper with {len(self.wavelengths)} bands")
        
        # Check final range
        final_max = np.nanmax(self.image_data)
        final_min = np.nanmin(self.image_data)
        print(f"  Final value range: {final_min:.4f} - {final_max:.4f}")
        print(f"  Valid pixels: {np.sum(~np.isnan(self.image_data[:,:,0]))} / {self.image_data.shape[0] * self.image_data.shape[1]}")
        
        print("Preprocessing complete!")
    
    def generate_rgb_composite(self, save_path: str = None):
        """Generate and display RGB composite"""
        print("\nGenerating RGB composite...")
        
        fig = self.visualizer.plot_rgb_composite(
            self.image_data,
            self.wavelengths
        )
        
        if save_path:
            self.visualizer.save_figure(fig, save_path)
        else:
            plt.show()
        
        plt.close()
    
    def calculate_spectral_indices(self) -> dict:
        """Calculate spectral indices for mineral detection"""
        print("\nCalculating spectral indices...")
        
        indices = {}
        
        # Calculate various mineral indices
        index_names = ['clay', 'iron_oxide', 'carbonate', 'oh']
        
        for idx_name in index_names:
            try:
                print(f"  Calculating {idx_name} index...")
                index_map = self.mapper.calculate_spectral_indices(
                    self.image_data,
                    idx_name
                )
                indices[idx_name] = index_map
            except Exception as e:
                print(f"  Warning: Could not calculate {idx_name} index: {e}")
        
        print("Spectral indices calculated!")
        return indices
    
    def perform_sam_analysis(self, mineral_type: str = 'clay') -> np.ndarray:
        """
        Perform Spectral Angle Mapper analysis
        
        Parameters:
        -----------
        mineral_type : str
            Type of mineral to map ('clay', 'iron_oxide', 'carbonate')
            
        Returns:
        --------
        sam_map : np.ndarray
            SAM angle map
        """
        print(f"\nPerforming SAM analysis for {mineral_type}...")
        
        # Get reference spectrum from library
        library = self.mapper.create_mineral_library()
        
        if mineral_type not in library:
            raise ValueError(f'No measured sample for {mineral_type}')
        
        reference_spectrum = library[mineral_type]
        
        # Perform SAM
        sam_map = self.mapper.spectral_angle_mapper(
            self.image_data,
            reference_spectrum,
            normalize=True
        )
        
        sam_min = np.nanmin(sam_map)
        sam_max = np.nanmax(sam_map)
        if not np.isnan(sam_min) and not np.isnan(sam_max):
            print(f"  SAM angle range: {sam_min:.3f} - {sam_max:.3f} radians")
            print(f"  SAM angle range: {np.rad2deg(sam_min):.1f} - {np.rad2deg(sam_max):.1f} degrees")
        else:
            valid_pixels = np.sum(~np.isnan(sam_map))
            total_pixels = sam_map.size
            print(f"  Warning: SAM map contains NaN values ({valid_pixels}/{total_pixels} valid pixels)")
        
        return sam_map
    
    def perform_matched_filtering(self, mineral_type: str = 'clay') -> np.ndarray:
        """
        Perform Matched Filtering analysis
        
        Parameters:
        -----------
        mineral_type : str
            Type of mineral to detect
            
        Returns:
        --------
        mf_map : np.ndarray
            Matched filter response map
        """
        print(f"\nPerforming Matched Filtering for {mineral_type}...")
        
        # Get reference spectrum
        library = self.mapper.create_mineral_library()
        
        if mineral_type not in library:
            raise ValueError(f'No measured sample for {mineral_type}')
        
        target_spectrum = library[mineral_type]
        
        # Perform matched filtering
        mf_map = self.mapper.matched_filtering(
            self.image_data,
            target_spectrum
        )
        
        mf_min = np.nanmin(mf_map)
        mf_max = np.nanmax(mf_map)
        if not np.isnan(mf_min) and not np.isnan(mf_max):
            print(f"  MF response range: {mf_min:.3f} - {mf_max:.3f}")
        else:
            valid_pixels = np.sum(~np.isnan(mf_map))
            total_pixels = mf_map.size
            print(f"  Warning: MF map contains NaN values ({valid_pixels}/{total_pixels} valid pixels)")
        
        return mf_map
    
    def calculate_absorption_depths(self) -> dict:
        """Calculate absorption depths for key mineral features"""
        print("\nCalculating absorption depths...")
        
        absorption_maps = {}
        
        # Key absorption features
        features = {
            'clay_2160': (2160, 2100, 2220),
            'clay_2320': (2320, 2280, 2360),
            'iron_850': (850, 800, 900),
            'iron_900': (900, 850, 950),
            'carbonate_2330': (2330, 2300, 2360),
            'oh_2200': (2200, 2100, 2300)
        }
        
        for name, (center, left, right) in features.items():
            try:
                print(f"  Calculating {name} absorption depth...")
                depth_map = self.mapper.absorption_depth(
                    self.image_data,
                    center, left, right
                )
                absorption_maps[name] = depth_map
            except Exception as e:
                print(f"  Warning: Could not calculate {name}: {e}")
        
        print("Absorption depths calculated!")
        return absorption_maps
    
    def perform_pca(self, n_components: int = 10):
        """Perform Principal Component Analysis"""
        print(f"\nPerforming PCA with {n_components} components...")
        
        pca_components, explained_variance = self.mapper.principal_component_analysis(
            self.image_data,
            n_components=n_components
        )
        
        print("  Explained variance:")
        for i, var in enumerate(explained_variance[:5]):
            print(f"    PC{i+1}: {var*100:.2f}%")
        
        return pca_components, explained_variance
    
    def create_mineral_maps(self, output_dir: str = "output"):
        """
        Create comprehensive mineral maps
        
        Parameters:
        -----------
        output_dir : str
            Directory to save output maps
        """
        print("\n" + "="*60)
        print("Creating Mineral Maps")
        print("="*60)
        
        # Create output directory
        output_path = Path(output_dir)
        output_path.mkdir(exist_ok=True)
        
        # 1. RGB Composite
        print("\n1. Generating RGB composite...")
        self.generate_rgb_composite(
            save_path=str(output_path / "rgb_composite.png")
        )
        
        # 2. Spectral Indices
        print("\n2. Calculating spectral indices...")
        indices = self.calculate_spectral_indices()
        
        # Plot indices
        if indices:
            fig = self.visualizer.plot_multiple_maps(indices)
            self.visualizer.save_figure(fig, str(output_path / "spectral_indices.png"))
            plt.close()
        
        # 3. SAM Analysis
        print("\n3. Performing SAM analysis...")
        sam_maps = {}
        for mineral in ['clay', 'iron_oxide', 'carbonate']:
            try:
                sam_map = self.perform_sam_analysis(mineral)
                sam_maps[f'SAM_{mineral}'] = sam_map
                
                # Plot SAM map
                fig = self.visualizer.plot_sam_map(sam_map, threshold=np.radians(15))
                self.visualizer.save_figure(fig, str(output_path / f"sam_{mineral}.png"))
                plt.close()
            except Exception as e:
                print(f"  Warning: SAM failed for {mineral}: {e}")
        
        # 4. Matched Filtering
        print("\n4. Performing Matched Filtering...")
        mf_maps = {}
        for mineral in ['clay', 'iron_oxide', 'carbonate']:
            try:
                mf_map = self.perform_matched_filtering(mineral)
                mf_maps[f'MF_{mineral}'] = mf_map
                
                # Plot MF map
                fig = self.visualizer.plot_mineral_map(
                    mf_map,
                    title=f"Matched Filtering: {mineral}",
                    cmap='hot'
                )
                self.visualizer.save_figure(fig, str(output_path / f"mf_{mineral}.png"))
                plt.close()
            except Exception as e:
                print(f"  Warning: MF failed for {mineral}: {e}")
        
        # 5. Absorption Depths
        print("\n5. Calculating absorption depths...")
        absorption_maps = self.calculate_absorption_depths()
        
        if absorption_maps:
            fig = self.visualizer.plot_multiple_maps(absorption_maps)
            self.visualizer.save_figure(fig, str(output_path / "absorption_depths.png"))
            plt.close()
        
        # 6. PCA
        print("\n6. Performing PCA...")
        try:
            pca_components, explained_var = self.perform_pca(n_components=5)
            
            # Plot first 5 PCs
            pc_maps = {f'PC{i+1}': pca_components[:, :, i] 
                      for i in range(min(5, pca_components.shape[2]))}
            fig = self.visualizer.plot_multiple_maps(pc_maps)
            self.visualizer.save_figure(fig, str(output_path / "pca_components.png"))
            plt.close()
        except Exception as e:
            print(f"  Warning: PCA failed: {e}")
        
        # 7. Sample Spectra
        print("\n7. Extracting sample spectra...")
        rows, cols, _ = self.image_data.shape
        sample_coords = [
            (rows//4, cols//4),
            (rows//2, cols//2),
            (3*rows//4, 3*cols//4)
        ]
        
        fig = self.visualizer.plot_absorption_features(
            self.image_data,
            self.wavelengths,
            sample_coords,
            labels=[f'Sample {i+1}' for i in range(len(sample_coords))]
        )
        self.visualizer.save_figure(fig, str(output_path / "sample_spectra.png"))
        plt.close()
        
        print("\n" + "="*60)
        print(f"Analysis complete! Results saved to: {output_dir}")
        print("="*60)


def main():
    """Main execution function"""
    print("="*60)
    print("EnMAP Hyperspectral Mineral Exploration Analysis")
    print("="*60)
    
    # Initialize analysis
    analysis = MineralExplorationAnalysis(data_dir=".")
    
    # List available scenes
    scenes = analysis.loader.list_available_scenes()
    print(f"\nFound {len(scenes)} available scenes:")
    for i, scene in enumerate(scenes[:5], 1):  # Show first 5
        print(f"  {i}. {scene['filename']} ({scene['size_mb']:.1f} MB)")
    
    if len(scenes) == 0:
        print("No scenes found! Please check the data directory.")
        return
    
    # Use first scene (or specify a different one)
    selected_scene = scenes[0]['filename']
    print(f"\nUsing scene: {selected_scene}")
    
    # Load scene (with subset to reduce memory if needed)
    # Uncomment and modify subset if you want to process only part of the image
    # subset = (slice(0, 1000), slice(0, 1000))  # First 1000x1000 pixels
    # analysis.load_scene(selected_scene, subset=subset)
    analysis.load_scene(selected_scene)
    
    # Preprocess
    analysis.preprocess_data()
    
    # Create mineral maps
    analysis.create_mineral_maps(output_dir="mineral_mapping_results")
    
    print("\nAnalysis workflow completed successfully!")


if __name__ == "__main__":
    main()
