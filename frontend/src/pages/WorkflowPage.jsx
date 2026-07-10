import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ArrowLeft, Play, Loader2, Database, CheckCircle, Info, Zap, FileStack, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';

import WorkflowSidebar from '../components/Layout/WorkflowSidebar';
import SatelliteSelector from '../components/DataLoader/SatelliteSelector';
import FileUploadZone from '../components/DataLoader/FileUploadZone';
import ImageViewer from '../components/Viewer/ImageViewer';
import AnalysisConfig from '../components/Analysis/AnalysisConfig';
import ProgressModal from '../components/Analysis/ProgressModal';

import useAnalysisStore from '../store/analysisStore';
import { loadDemoData, runAnalysis, getPrecomputedResults, getDataStatus, listScenes } from '../api/client';

// ── Step 1: Select Data ───────────────────────────────────────────────────────
function StepSelectData() {
  const [loading, setLoading]         = useState(false);
  const [loadingPrecomp, setLoadingPrecomp] = useState(false);
  const [dataStatus, setDataStatus]   = useState(null);
  const [scenes, setScenes]           = useState([]);
  const { satelliteType, setDataLoaded, setStep, setAnalysisComplete } = useAnalysisStore();

  useEffect(() => {
    getDataStatus().then(r => setDataStatus(r.data)).catch(() => {});
    listScenes().then(r => setScenes(r.data.scenes || [])).catch(() => {});
  }, []);

  const handleLoadDemo = async () => {
    setLoading(true);
    try {
      const res = await loadDemoData(satelliteType);
      const d = res.data;
      if (d.success) {
        setDataLoaded({ imageShape: d.image_shape, wavelengthRange: d.wavelength_range, nBands: d.n_bands, rgbPreview: d.rgb_preview });
        toast.success('Ambadungar EnMAP data loaded!');
        setStep(2);
      } else {
        toast.error(d.message || 'Failed to load data');
      }
    } catch {
      toast.error('Python backend unavailable. Start app.py on port 5000.');
    } finally {
      setLoading(false);
    }
  };

  const handlePrecomputed = async () => {
    setLoadingPrecomp(true);
    try {
      const res = await getPrecomputedResults();
      const d = res.data;
      if (d.success) {
        // Mark data as loaded (use dummy shape) and jump straight to results
        setDataLoaded({ imageShape: [2000, 2000, 224], wavelengthRange: [420, 2450], nBands: 224, rgbPreview: d.results?.rgb_composite || null });
        setAnalysisComplete({ results: d.results, summary: d.summary });
        toast.success(`Loaded ${d.result_count} pre-computed maps from Ambadungar dataset`);
        setStep(5);
      } else {
        toast.error(d.message || 'Pre-computed results not found');
      }
    } catch {
      toast.error('Python backend unavailable. Start app.py on port 5000.');
    } finally {
      setLoadingPrecomp(false);
    }
  };

  const parseDate = filename => {
    const m = filename.match(/(\d{8})T/);
    if (!m) return '';
    const s = m[1];
    return `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`;
  };

  return (
    <div className="flex-1 overflow-y-auto p-8 space-y-8 animate-slide-up">
      <div>
        <h2 className="text-xl font-bold text-slate-100 mb-1">Select Satellite Data</h2>
        <p className="text-sm text-slate-400">Ambadungar EnMAP dataset detected. Load spectral data or jump straight to pre-computed results.</p>
      </div>

      {/* Data status banner */}
      {dataStatus && (
        <div className="card p-4 bg-emerald-900/20 border-emerald-700/30 flex flex-wrap gap-4">
          {[
            { label: 'Spectral cube', ok: dataStatus.spectral_tif_available },
            { label: `${dataStatus.precomputed_result_count} pre-computed maps`, ok: dataStatus.precomputed_results_available },
            { label: `${dataStatus.raw_scene_count} raw ZIP scenes`, ok: dataStatus.raw_scene_count > 0 }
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

          {/* Available scenes */}
          {scenes.length > 0 && (
            <div className="mt-4">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <FileStack className="w-3.5 h-3.5" /> Available Scenes ({scenes.length})
              </h3>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {scenes.map(s => (
                  <div key={s.filename} className="card p-2.5 flex items-center gap-2 text-xs">
                    <Calendar className="w-3.5 h-3.5 text-brand-400 shrink-0" />
                    <span className="text-slate-300 font-mono truncate flex-1">{parseDate(s.filename) || s.filename.slice(0,30)}</span>
                    <span className="text-slate-500 shrink-0">{s.size_mb} MB</span>
                  </div>
                ))}
              </div>
            </div>
          )}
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
                  Load the {dataStatus?.precomputed_result_count || 15}+ mineral maps already computed from the Ambadungar dataset — instant, no processing needed.
                </p>
              </div>
            </div>
            <button onClick={handlePrecomputed} disabled={loadingPrecomp} className="w-full justify-center btn bg-emerald-700 hover:bg-emerald-600 text-white focus:ring-emerald-500 shadow-lg">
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
            <button onClick={handleLoadDemo} disabled={loading} className="btn-primary w-full justify-center">
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Loading…</> : <><Database className="w-4 h-4" /> Load Ambadungar Cube</>}
            </button>
          </div>

          {/* Upload custom file */}
          <div className="card p-5">
            <h4 className="text-sm font-semibold text-slate-200 mb-3">Upload Your Own File</h4>
            <FileUploadZone />
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Step 2: Preview ───────────────────────────────────────────────────────────
function StepPreview() {
  const { rgbPreview, imageShape, wavelengthRange, nBands, setStep } = useAnalysisStore();

  return (
    <div className="flex-1 overflow-y-auto p-8 space-y-6 animate-slide-up">
      <div>
        <h2 className="text-xl font-bold text-slate-100 mb-1">Data Preview</h2>
        <p className="text-sm text-slate-400">Review the RGB composite and data properties before analysis.</p>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* RGB Preview */}
        <ImageViewer src={rgbPreview} title="RGB Composite (R:650nm, G:550nm, B:450nm)" className="h-96" />

        {/* Data info */}
        <div className="space-y-3">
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
                with a 2–98% histogram stretch. The actual analysis uses all {nBands} spectral bands.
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
  const { setStep } = useAnalysisStore();

  return (
    <div className="flex-1 overflow-y-auto p-8 animate-slide-up">
      <div className="max-w-2xl mx-auto">
        <h2 className="text-xl font-bold text-slate-100 mb-1">Configure Analysis</h2>
        <p className="text-sm text-slate-400 mb-6">Select target minerals and tune analysis parameters.</p>
        <div className="card p-6 mb-6">
          <AnalysisConfig />
        </div>
        <button onClick={() => setStep(4)} className="btn-primary w-full justify-center">
          Run Analysis <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// ── Step 4: Analyze ───────────────────────────────────────────────────────────
function StepAnalyze() {
  const { analysisRunning, analysisComplete, setAnalysisRunning, setAnalysisComplete, setStep, setProgress } = useAnalysisStore();
  const [modalVisible, setModalVisible] = useState(false);

  const startAnalysis = async () => {
    setAnalysisRunning(true);
    setModalVisible(true);
    setProgress({ progress: 0, message: 'Starting analysis…' });

    try {
      const res = await runAnalysis();
      const d = res.data;
      if (d.success) {
        setAnalysisComplete({ results: d.results, summary: d.summary });
        toast.success('Analysis complete!');
        setTimeout(() => { setModalVisible(false); setStep(5); }, 1500);
      } else {
        toast.error(d.message || 'Analysis failed');
        setAnalysisRunning(false);
        setModalVisible(false);
      }
    } catch (err) {
      toast.error('Analysis failed. Is the Python backend running?');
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
            : 'The analysis pipeline will run SAM, matched filtering, PCA, spectral indices, and absorption feature extraction across all selected minerals.'}
        </p>

        {analysisComplete ? (
          <button onClick={() => setStep(5)} className="btn-primary mx-auto">
            View Results <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button onClick={startAnalysis} disabled={analysisRunning} className="btn-primary mx-auto">
            {analysisRunning
              ? <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing…</>
              : <><Play className="w-4 h-4" /> Start Analysis</>
            }
          </button>
        )}
      </div>

      <ProgressModal visible={modalVisible} />
    </div>
  );
}

// ── Main WorkflowPage ─────────────────────────────────────────────────────────
const STEP_COMPONENTS = {
  1: StepSelectData,
  2: StepPreview,
  3: StepConfigure,
  4: StepAnalyze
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
            className="flex flex-col flex-1"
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
            <button onClick={() => setStep(s => s - 1)} className="btn-secondary">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <span className="text-xs text-slate-500">Step {currentStep} of 5</span>
          </div>
        )}
      </div>
    </div>
  );
}
