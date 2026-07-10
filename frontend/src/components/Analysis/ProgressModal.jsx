import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, CheckCircle2, XCircle, Cpu, Activity } from 'lucide-react';
import useAnalysisStore from '../../store/analysisStore';
import useSocket from '../../hooks/useSocket';

export default function ProgressModal({ visible }) {
  const { analysisProgress, analysisStep, analysisComplete } = useAnalysisStore();
  const { on, off, emit } = useSocket();

  useEffect(() => {
    if (!visible) return;
    const handleProg = data => useAnalysisStore.getState().setProgress({ progress: data.progress, message: data.message });
    on('analysis_progress', handleProg);
    emit('start_progress_simulation');
    return () => off('analysis_progress', handleProg);
  }, [visible, on, off, emit]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" />

          {/* Modal */}
          <motion.div
            className="relative card p-8 w-full max-w-md"
            initial={{ scale: 0.92, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.92, y: 20 }}
          >
            {/* Icon */}
            <div className="flex justify-center mb-6">
              {analysisComplete ? (
                <div className="w-16 h-16 rounded-2xl bg-emerald-600/10 border border-emerald-700/30 flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                </div>
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-brand-600/10 border border-brand-700/30 flex items-center justify-center">
                  <Cpu className="w-8 h-8 text-brand-400 animate-pulse" />
                </div>
              )}
            </div>

            <h2 className="text-lg font-bold text-center mb-1">
              {analysisComplete ? 'Analysis Complete!' : 'Analyzing Hyperspectral Data'}
            </h2>
            <p className="text-sm text-slate-400 text-center mb-6">
              {analysisComplete
                ? 'Mineral maps and statistics are ready to explore.'
                : analysisStep || 'Processing spectral data…'}
            </p>

            {/* Progress bar */}
            <div className="progress-bar mb-3">
              <motion.div
                className="progress-fill"
                animate={{ width: `${analysisProgress}%` }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-slate-500">
              <span className="font-mono">{analysisProgress}%</span>
              <span>{analysisComplete ? 'Done' : 'Running…'}</span>
            </div>

            {/* Animated steps indicator */}
            {!analysisComplete && (
              <div className="mt-6 flex items-center gap-2 text-xs text-slate-400">
                <Activity className="w-3.5 h-3.5 text-brand-400 shrink-0" />
                <span className="truncate">{analysisStep}</span>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
