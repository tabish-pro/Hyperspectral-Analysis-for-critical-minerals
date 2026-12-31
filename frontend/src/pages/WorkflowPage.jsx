import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ArrowLeft, Play, Loader2, Database, CheckCircle, Info, Zap, FileStack, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';

import WorkflowSidebar from '../components/Layout/WorkflowSidebar';
import SatelliteSelector from '../components/DataLoader/SatelliteSelector';
import FileUploadZone from '../components/DataLoader/FileUploadZone';
import ImageViewer from '../components/Viewer/ImageViewer';
import AnalysisConfig from '../components/Analysis/AnalysisConfig';
import ResultsPage from './ResultsPage';
import { selectedMethods, configError } from '../analysisMethods';
import { Link } from 'react-router-dom';
import QualityPanel from '../components/Analysis/QualityPanel';
import ProgressModal from '../components/Analysis/ProgressModal';

import useAnalysisStore from '../store/analysisStore';
import { loadDemoData, runAnalysis, getPrecomputedResults, getDataStatus, localScenes, loadScene } from '../api/client';

// ── Step 1: Select Data ───────────────────────────────────────────────────────
function StepSelectData() {
  const [loading, setLoading]         = useState(false);
  const [loadingPrecomp, setLoadingPrecomp] = useState(false);
  const [dataStatus, setDataStatus]   = useState(null);
  const [scenes, setScenes]           = useState([]);
  const { selectedRegion, reset, satelliteType, setDataLoaded, setStep, setAnalysisComplete } = useAnalysisStore();

  const refresh = async filename => {
    try {
      const { data } = await localScenes();
      setScenes(data.scenes);
      const uploaded = data.scenes.find(s => s.filename === filename);
      if (uploaded) await handleLoadDemo(uploaded.id);
    } catch { toast.error('Cannot read local scenes. Check the Python service.'); }
  };

  useEffect(() => {
    getDataStatus().then(r => setDataStatus(r.data)).catch(() => {});
    refresh();
  }, []);

  const handleLoadDemo = async id => {
    setLoading(true);
    try {
      const res = id ? await loadScene(id, selectedRegion) : await loadDemoData(satelliteType, selectedRegion);
      const d = res.data;
      if (d.success) {
        setDataLoaded({ imageShape: d.image_shape, wavelengthRange: d.wavelength_range, nBands: d.n_bands, rgbPreview: d.rgb_preview, sceneInfo: { quality: d.quality, geo: d.geo, token: d.window_id, name: d.scene, crs: d.crs, shape: d.source_shape, calibration: d.calibration } });
        toast.success('EnMAP window loaded');
        setStep(2);
      } else {
        toast.error(d.message || 'Failed to load data');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Could not load local data.');
    } finally {
      setLoading(false);
    }
  };

  const handlePrecomputed = async () => {
    setLoadingPrecomp(true);
    try {
      const res = await getPrecomputedResults();
      const d = res.data;
      if (d.success && d.result_count > 0) {
        setDataLoaded({ imageShape: [2000, 2000, 224], wavelengthRange: [420, 2450], nBands: 224, rgbPreview: d.results?.rgb_composite || null });
        setAnalysisComplete({ results: d.results, summary: d.summary });
        toast.success(`Loaded ${d.result_count} pre-computed maps from Ambadungar dataset`);
        setStep(5);
      } else {
        toast.error(d.message || 'Pre-computed results not found');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Could not load local data.');
    } finally {
      setLoadingPrecomp(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-8 space-y-8 animate-slide-up">
      <div>
        <h2 className="text-xl font-bold text-slate-100 mb-1">Select Satellite Data</h2>
        <p className="text-sm text-slate-400">Choose a local spectral cube or pre-computed mineral maps.</p>
      </div>

      {selectedRegion && <div className="card p-4 text-sm text-amber-200 flex flex-wrap gap-4">
        <span>Map selection: {selectedRegion.type} · Choose a scene covering the entire shape. Maximum 256 × 256 pixels.</span>
        <button disabled={loading} className="underline" onClick={reset}>Clear region</button>
        <Link className="underline" to="/">Redraw on map</Link>
      </div>}
      {/* Data status banner */}
      {dataStatus && (
        <div className="card p-4 bg-emerald-900/20 border-emerald-700/30 flex flex-wrap gap-4">
          {[
            { label: 'Spectral cube', ok: dataStatus.spectral_tif_available },
            { label: `${dataStatus.precomputed_result_count} pre-computed maps`, ok: dataStatus.precomputed_results_available },
            { label: `${scenes.length} local scene files`, ok: scenes.length > 0 }
          ].map(({ label, ok }) => (
            <div key={label} className="flex items-center gap-1.5 text-xs">
              <div className={`w-2 h-2 rounded-full ${ok ? 'bg-emerald-400' : 'bg-slate-600'}`} />
              <span className={ok ? 'text-emerald-300' : 'text-slate-500'}>{label}</span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-8">
        {/* Satellite selection */}
        <div>
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">Sensor</h3>
          <SatelliteSelector />

          <div className="card mt-5 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">EnMAP L2A scenes</h3>
              <button className="btn-ghost text-xs" disabled={loading} onClick={() => refresh()}>Refresh</button>
            </div>
            <p className="text-xs text-slate-400">Upload a product ZIP or put an unpacked spectral GeoTIFF and its matching XML in <code>data/raw/</code>. {selectedRegion ? 'Only pixels inside your selection will be analyzed.' : 'Preview the center, then choose Draw region on map.'}</p>
            {loading && <p role="status">Reading spectral data…</p>}
            {scenes.map(s => <button key={s.id} title={s.filename} disabled={loading || loadingPrecomp} onClick={() => handleLoadDemo(s.id)} className="block w-full text-left break-all text-xs text-brand-300 hover:underline"><FileStack className="inline w-4 h-4 mr-2" />{s.filename} · {(s.size/1048576).toFixed(1)} MB</button>)}
          </div>
        </div>

        {/* Data source */}
        <div className="space-y-4">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Data Source</h3>

          {/* ⚡ Pre-computed results – instant */}
          <div className="card p-5 border-emerald-700/40 bg-emerald-900/10">
            <div className="flex items-start gap-3 mb-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-600/10 border border-emerald-700/30 flex items-center justify-center shrink-0">
                <Zap className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-emerald-200">Use Pre-computed Results</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {!dataStatus ? 'Load saved mineral maps from disk.' : dataStatus.precomputed_result_count > 0
                    ? `Load ${dataStatus.precomputed_result_count} saved mineral maps.`
                    : <>No pre-computed maps found. Add PNG maps to <code className="break-all text-slate-300">{dataStatus.ambadungar_data_dir}&#92;mineral_mapping_results</code> and click Load again.</>}
                </p>
              </div>
            </div>
            <button onClick={handlePrecomputed} disabled={!!selectedRegion || loadingPrecomp || loading} className="w-full justify-center btn bg-emerald-700 hover:bg-emerald-600 text-white focus:ring-emerald-500 shadow-lg">
              {loadingPrecomp ? <><Loader2 className="w-4 h-4 animate-spin" /> Loading…</> : <><Zap className="w-4 h-4" /> Load Pre-computed Results</>}
            </button>
          </div>

          {/* Load spectral cube for fresh analysis */}
          <div className="card p-5">
            <div className="flex items-start gap-3 mb-3">
              <div className="w-8 h-8 rounded-lg bg-brand-600/10 border border-brand-700/30 flex items-center justify-center shrink-0">
                <Database className="w-4 h-4 text-brand-400" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-200">Load Spectral Cube</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Load <code className="text-slate-400 font-mono text-[10px]">spectral.tif</code> for a fresh configurable analysis run.
                </p>
              </div>
            </div>
            <button onClick={() => handleLoadDemo()} disabled={loading || loadingPrecomp || !dataStatus?.spectral_tif_available} className="btn-primary w-full justify-center">
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Loading…</> : <><Database className="w-4 h-4" /> Load local spectral.tif</>}
            </button>
          </div>

          {/* Upload custom file */}
          <div className="card p-5">
            <h4 className="text-sm font-semibold text-slate-200 mb-3">Upload Your Own File</h4>
            <FileUploadZone onUploaded={refresh} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Step 2: Preview ───────────────────────────────────────────────────────────
function StepPreview() {
  const { sceneInfo, rgbPreview, imageShape, wavelengthRange, nBands, setStep } = useAnalysisStore();

  return (
    <div className="flex-1 overflow-y-auto p-8 space-y-6 animate-slide-up">
      <div>
        <h2 className="text-xl font-bold text-slate-100 mb-1">Data Preview</h2>
        <p className="text-sm text-slate-400">{sceneInfo ? `${sceneInfo.name} · ${sceneInfo.crs} · ${sceneInfo.calibration} · ${sceneInfo.geo?.type} · ${sceneInfo.geo?.pixels} selected pixels · Source ${sceneInfo.shape.join(' × ')} px` : 'Review the RGB composite.'}</p>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* RGB Preview */}
        <ImageViewer src={rgbPreview} title="RGB Composite (R:650nm, G:550nm, B:450nm)" className="h-96" />

        {/* Data info */}
        <div className="space-y-3">
          <QualityPanel quality={sceneInfo?.quality} />
          {sceneInfo?.geo && <Link to="/" className="btn-secondary">Draw region on map</Link>}
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Data Properties</h3>
          {imageShape && (
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Dimensions', value: `${imageShape[0]} × ${imageShape[1]} px` },
                { label: 'Spectral Bands', value: nBands?.toString() ?? '–' },
                { label: 'Min Wavelength', value: `${wavelengthRange?.[0]?.toFixed(0) ?? '–'} nm` },
                { label: 'Max Wavelength', value: `${wavelengthRange?.[1]?.toFixed(0) ?? '–'} nm` }
              ].map(({ label, value }) => (
                <div key={label} className="stat-card">
                  <span className="stat-label">{label}</span>
                  <span className="stat-value text-lg">{value}</span>
                </div>
              ))}
            </div>
          )}

          <div className="card p-4 bg-brand-900/20 border-brand-700/30">
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 text-brand-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-400 leading-relaxed">
                <p className="font-semibold text-brand-300 mb-1">About the RGB Preview</p>
                The preview uses bands closest to 650nm (Red), 550nm (Green), and 450nm (Blue)
                with a 2–98% histogram stretch. This window is exploratory. Usable pixels passed the available checks, not geological validation.
              </div>
            </div>
          </div>

          <button onClick={() => setStep(3)} className="btn-primary w-full justify-center mt-2">
            Proceed to Configuration <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Step 3: Configure ─────────────────────────────────────────────────────────
function StepConfigure() {
  const { setStep, analysisConfig } = useAnalysisStore();
  const problem = configError(analysisConfig);

  return (
    <div className="flex-1 overflow-y-auto p-8 animate-slide-up">
      <div className="max-w-2xl mx-auto">
        <h2 className="text-xl font-bold text-slate-100 mb-1">Configure Analysis</h2>
        <p className="text-sm text-slate-400 mb-6">Select target minerals and tune analysis parameters.</p>
        <div className="card p-6 mb-6">
          <AnalysisConfig />
        </div>
        <p role="status" className="text-amber-300 text-sm mb-2">{problem}</p>
        <button disabled={!!problem} onClick={() => setStep(4)} className="btn-primary w-full justify-center">
          Review Analysis <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// ── Step 4: Analyze ───────────────────────────────────────────────────────────
function StepAnalyze() {
  const { sceneInfo, analysisConfig, analysisRunning, analysisComplete, setAnalysisRunning, setAnalysisComplete, setStep, setProgress } = useAnalysisStore();
  const [modalVisible, setModalVisible] = useState(false);

  const startAnalysis = async () => {
    setAnalysisRunning(true);
    setModalVisible(true);
    setProgress({ progress: 0, message: 'Starting analysis…' });

    try {
      const res = await runAnalysis({...analysisConfig, windowId:sceneInfo?.token});
      const d = res.data;
      if (d.success) {
        setAnalysisComplete({ results: d.results, summary: d.summary });
        toast.success('Analysis complete!');
        setProgress({progress:100,message:'Complete'});
        setModalVisible(false);
        setStep(5);
      } else {
        toast.error(d.message || 'Analysis failed');
        setAnalysisRunning(false);
        setModalVisible(false);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Analysis failed', {duration:7000});
      setAnalysisRunning(false);
      setModalVisible(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-8 flex items-center justify-center animate-slide-up">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 rounded-3xl bg-brand-600/10 border border-brand-700/30 flex items-center justify-center mx-auto mb-6">
          {analysisComplete
            ? <CheckCircle className="w-10 h-10 text-emerald-400" />
            : <Play className="w-10 h-10 text-brand-400" />
          }
        </div>

        <h2 className="text-xl font-bold text-slate-100 mb-2">
          {analysisComplete ? 'Analysis Complete' : 'Ready to Analyze'}
        </h2>
        <p className="text-sm text-slate-400 mb-8 leading-relaxed">
          {analysisComplete
            ? 'Results are ready. Navigate to the Results step to explore mineral maps and statistics.'
            : configError(analysisConfig) || selectedMethods(analysisConfig).join(' · ')}
        </p>

        {analysisComplete ? (
          <button onClick={() => setStep(5)} className="btn-primary mx-auto">
            View Results <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button onClick={startAnalysis} disabled={analysisRunning || !!configError(analysisConfig)} className="btn-primary mx-auto">
            {analysisRunning
              ? <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing…</>
              : <><Play className="w-4 h-4" /> Start Analysis</>
            }
          </button>
        )}
      </div>

      <ProgressModal visible={modalVisible} methods={selectedMethods(analysisConfig)} />
    </div>
  );
}

// ── Main WorkflowPage ─────────────────────────────────────────────────────────
const STEP_COMPONENTS = {
  1: StepSelectData,
  2: StepPreview,
  3: StepConfigure,
  4: StepAnalyze,
  5: ResultsPage
};

export default function WorkflowPage() {
  const { currentStep, setStep } = useAnalysisStore();
  const StepComponent = STEP_COMPONENTS[currentStep] || StepSelectData;

  return (
    <div className="flex flex-1 overflow-hidden">
      <WorkflowSidebar />

      <div className="flex flex-col flex-1 overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            className="flex flex-col flex-1 min-h-0"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25 }}
          >
            <StepComponent />
          </motion.div>
        </AnimatePresence>

        {/* Bottom navigation */}
        {currentStep > 1 && currentStep < 4 && (
          <div className="shrink-0 border-t border-slate-800 px-8 py-4 flex items-center justify-between bg-slate-900/60">
            <button onClick={() => setStep(currentStep - 1)} className="btn-secondary">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <span className="text-xs text-slate-500">Step {currentStep} of 5</span>
          </div>
        )}
      </div>
    </div>
  );
}
