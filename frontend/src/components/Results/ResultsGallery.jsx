import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import ImageViewer from '../Viewer/ImageViewer';

const LABEL_MAP = {
  rgb_composite:      'RGB Composite',
  spectral_indices:   'Spectral Indices',
  sam_clay:           'SAM – Clay Minerals',
  sam_iron_oxide:     'SAM – Iron Oxides',
  sam_carbonate:      'SAM – Carbonates',
  mf_clay:            'Matched Filter – Clay',
  mf_iron_oxide:      'Matched Filter – Iron',
  mf_carbonate:       'Matched Filter – Carbonate',
  absorption_depths:  'Absorption Feature Depths',
  pca_components:     'PCA Components',
  mnf_components:     'Minimum Noise Fraction (MNF)',
  sample_spectra:     'Sample Spectra'
};

export default function ResultsGallery({ results }) {
  const [lightbox, setLightbox] = useState(null);

  if (!results) return null;

  const entries = Object.entries(results);
  const lightboxIdx = lightbox !== null ? entries.findIndex(([k]) => k === lightbox) : -1;

  const prev = () => {
    if (lightboxIdx > 0) setLightbox(entries[lightboxIdx - 1][0]);
  };
  const next = () => {
    if (lightboxIdx < entries.length - 1) setLightbox(entries[lightboxIdx + 1][0]);
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {entries.map(([key, src], i) => (
          <motion.div
            key={key}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05 }}
            className="group cursor-pointer rounded-xl overflow-hidden border border-slate-700/60 hover:border-brand-700/50 transition-colors"
            onClick={() => setLightbox(key)}
          >
            <div className="bg-slate-900 p-1.5 pb-0">
              <img src={src} alt={LABEL_MAP[key] || key} className="w-full h-32 object-contain rounded-t-lg" />
            </div>
            <div className="px-3 py-2 bg-slate-800/60 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300 truncate">
                {LABEL_MAP[key] || key}
              </span>
              <button
                onClick={e => { e.stopPropagation(); const a = document.createElement('a'); a.href = src; a.download = `${key}.png`; a.click(); }}
                className="btn-ghost p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {lightbox && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md" onClick={() => setLightbox(null)} />

            <motion.div
              className="relative w-full max-w-4xl"
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
            >
              <button onClick={() => setLightbox(null)} className="absolute -top-10 right-0 btn-ghost rounded-lg">
                <X className="w-5 h-5" />
                <span className="text-sm">Close</span>
              </button>

              <ImageViewer
                src={results[lightbox]}
                title={LABEL_MAP[lightbox] || lightbox}
                className="h-[70vh]"
              />

              {/* Navigation */}
              <div className="flex items-center justify-between mt-3">
                <button onClick={prev} disabled={lightboxIdx <= 0} className="btn-secondary">
                  <ChevronLeft className="w-4 h-4" /> Previous
                </button>
                <span className="text-xs text-slate-500">{lightboxIdx + 1} / {entries.length}</span>
                <button onClick={next} disabled={lightboxIdx >= entries.length - 1} className="btn-secondary">
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
