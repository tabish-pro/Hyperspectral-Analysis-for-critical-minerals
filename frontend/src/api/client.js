import axios from 'axios';

const pythonApi = axios.create({ baseURL: '/python-api' });
const nodeApi   = axios.create({ baseURL: '/api' });

// ── Python Flask API wrappers ──────────────────────────────────────────────────
export const loadDemoData = (satelliteType, region) =>
  pythonApi.post('/api/load_demo_data', { satellite_type: satelliteType, region });

export const cropRegion = cropBounds =>
  pythonApi.post('/api/crop_region', { crop_bounds: cropBounds });

export const runAnalysis = config =>
  pythonApi.post('/api/run_analysis', config);

export const getRgbPreview = () =>
  pythonApi.get('/api/get_rgb_preview');

export const localScenes = () => pythonApi.get('/api/enmap/scenes');
export const loadScene = (id, region) => pythonApi.post('/api/enmap/load', { id, region });
export const getSatelliteTypes     = () => pythonApi.get('/api/satellite_types');
export const getPrecomputedResults = () => pythonApi.get('/api/precomputed_results');
export const listScenes            = () => pythonApi.get('/api/list_scenes');
export const getDataStatus         = () => pythonApi.get('/api/data_status');

// ── Node.js API wrappers ──────────────────────────────────────────────────────
export const uploadFile = (file, onProgress) => {
  const form = new FormData();
  form.append('file', file);
  return nodeApi.post('/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: e => onProgress && onProgress(Math.round(e.loaded / e.total * 100))
  });
};

export const listUploads = () => nodeApi.get('/uploads');
export const deleteUpload = filename => nodeApi.delete(`/uploads/${filename}`);
export const healthCheck  = () => nodeApi.get('/health');

export default { loadDemoData, cropRegion, runAnalysis, getRgbPreview, getSatelliteTypes, uploadFile, listUploads, deleteUpload, healthCheck };
