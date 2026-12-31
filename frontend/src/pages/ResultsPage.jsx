import React from 'react';
import QualityPanel from '../components/Analysis/QualityPanel';
import { methods } from '../analysisMethods';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Download, RefreshCw, ArrowRight, Map, FileText, TrendingUp, Info } from 'lucide-react';
import useAnalysisStore from '../store/analysisStore';
import MineralCard from '../components/Results/MineralCard';
import ResultsGallery from '../components/Results/ResultsGallery';
import MineralAbundanceChart from '../components/Results/MineralAbundanceChart';

function downloadAllResults(results) {
  if (!results) return;
  Object.entries(results).forEach(([key, src]) => {
    setTimeout(() => {
      const a = document.createElement('a');
      a.href = src;
      a.download = `${key}.png`;
      a.click();
    }, 100);
  });
}

export default function ResultsPage() {
  const navigate = useNavigate();
  const { analysisComplete, analysisResults, analysisSummary, reset } = useAnalysisStore();

  if (!analysisComplete) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center max-w-sm">
          <div className="w-16 h-16 rounded-2xl bg-slate-800 flex items-center justify-center mx-auto mb-4">
            <BarChart3 className="w-8 h-8 text-slate-500" />
          </div>
          <h2 className="text-lg font-bold text-slate-300 mb-2">No Results Yet</h2>
          <p className="text-sm text-slate-500 mb-6">Run the analysis workflow to generate mineral maps and statistics.</p>
          <button onClick={() => navigate('/workflow')} className="btn-primary mx-auto">
            Start Workflow <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const minerals = analysisSummary?.minerals ?? {};
  const imgInfo  = analysisSummary?.image_info ?? {};

  return (
    <div className="flex-1 overflow-y-auto">
      {/* Top toolbar */}
      <div className="sticky top-0 z-10 bg-slate-900/95 backdrop-blur-sm border-b border-slate-800 px-6 py-3 flex items-center gap-3">
        <BarChart3 className="w-4 h-4 text-brand-400" />
        <span className="text-sm font-semibold text-slate-200">Analysis Results</span>
        <div className="flex-1" />
        <button onClick={() => downloadAllResults(analysisResults)} className="btn-secondary text-xs">
          <Download className="w-3.5 h-3.5" /> Download All
        </button>
        <button onClick={() => { reset(); navigate('/workflow'); }} className="btn-ghost text-xs">
          <RefreshCw className="w-3.5 h-3.5" /> New Analysis
        </button>
      </div>

      <div className="max-w-7xl mx-auto p-6 grid grid-cols-3 gap-6">

        {/* LEFT: Summary stats + mineral cards */}
        <div className="space-y-5">
          {/* Overview stats */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">Scene Overview</h3>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Dimensions',   value: imgInfo.dimensions ?? '–' },
                { label: 'Area (km²)',   value: imgInfo.estimated_area_km2?.toPrecision(4) ?? '–' },
                { label: 'Pixels',       value: imgInfo.total_pixels?.toLocaleString() ?? '–' },
                { label: 'Pixel Size',   value: imgInfo.pixel_size_m ? `${imgInfo.pixel_size_m} m` : '–' }
              ].map(({ label, value }) => (
                <div key={label} className="stat-card">
                  <span className="stat-label">{label}</span>
                  <span className="stat-value text-base">{value}</span>
                </div>
              ))}
            </div>
          </div>

          <QualityPanel quality={analysisSummary?.quality} />
          {analysisSummary?.geo && <p className="text-xs text-slate-400 break-all">{analysisSummary.geo.scene} · {analysisSummary.geo.type} · {analysisSummary.geo.crs} · row {analysisSummary.geo.row}, column {analysisSummary.geo.col}</p>}
          {/* Overall assessment */}
          {analysisSummary?.overall_assessment && (
            <div className="card p-4 bg-brand-900/20 border-brand-700/30">
              <div className="flex items-start gap-2.5">
                <Info className="w-4 h-4 text-brand-400 shrink-0 mt-0.5" />
                <p className="text-xs text-slate-400 leading-relaxed">{analysisSummary.overall_assessment}</p>
              </div>
            </div>
          )}

          {analysisSummary?.algorithms ? (
            <div className="space-y-3 text-xs text-slate-300">
              <h3 className="label">Completed methods</h3>
              {methods.filter(m => analysisSummary.algorithms.includes(m.key)).map(m => <p key={m.key}>{m.label}</p>)}
              {analysisSummary.sam_matches && <section className="card p-3 space-y-2">
                <h4>SAM matches below {analysisSummary.config.samThreshold}°</h4>
                {Object.entries(analysisSummary.sam_matches).map(([key,v]) => <p key={key}>{key.replace('_',' ')}: {v.pixels} / {v.valid} valid pixels ({v.percentage}%)</p>)}
              </section>}
              {analysisSummary.pca_variance_ratio && <p>PCA variance: {analysisSummary.pca_variance_ratio.map(v => (v*100).toFixed(1)+'%').join(' · ')}</p>}
              {analysisSummary.mnf_eigenvalues && <p>MNF eigenvalues: {analysisSummary.mnf_eigenvalues.map(v => v.toPrecision(3)).join(' · ')}</p>}
            </div>
          ) : <>

          <div>
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">Detected Minerals</h3>
            <div className="space-y-3">
              {Object.entries(minerals).map(([key, data]) => (
                <MineralCard key={key} mineralKey={key} data={data} />
              ))}
            </div>
          </div>

          {/* Charts */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">Abundance Analysis</h3>
            <div className="card p-4">
              <MineralAbundanceChart summary={analysisSummary} />
            </div>
          </div>
          </>}
        </div>

        {/* RIGHT (2 cols): Image gallery */}
        <div className="col-span-2">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">Generated Maps</h3>
          <ResultsGallery results={analysisResults} />
        </div>
      </div>
    </div>
  );
}
