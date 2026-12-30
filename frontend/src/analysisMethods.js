export const methods = [
  { key: 'runSam', label: 'Spectral Angle Mapper (SAM)', desc: 'Compare spectral angles with measured references', target: true },
  { key: 'runMf', label: 'Matched Filtering', desc: 'Score targets relative to the scene background', target: true },
  { key: 'runIndices', label: 'Spectral Indices', desc: 'Map diagnostic band ratios for the selected targets', target: true },
  { key: 'runAbsorption', label: 'Absorption Feature Depth', desc: 'Measure absorption relative to the local continuum', target: true },
  { key: 'runPca', label: 'Principal Component Analysis (PCA)', desc: 'Rank components by explained variance' },
  { key: 'runMnf', label: 'Minimum Noise Fraction (MNF)', desc: 'Estimate noise from adjacent pixels and rank components' }
];
export const selectedMethods = config => methods.filter(m => config[m.key]).map(m => m.label);
export function configError(config) {
  if (!selectedMethods(config).length) return 'Select at least one method.';
  if (!config.minerals.length && methods.some(m => m.target && config[m.key])) return 'Select a target or use only PCA and MNF.';
  return '';
}
