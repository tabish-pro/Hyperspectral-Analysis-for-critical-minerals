import React from 'react';
import { motion } from 'framer-motion';
import { Github, BookOpen, Layers, Cpu, Globe, FlaskConical } from 'lucide-react';

const TECH_STACK = [
  { icon: Layers,      label: 'React 18 + Vite',   desc: 'Frontend framework'     },
  { icon: Cpu,         label: 'Node.js + Express',  desc: 'Backend API server'     },
  { icon: FlaskConical,label: 'Python + Flask',     desc: 'Spectral analysis'      },
  { icon: Globe,       label: 'Socket.io',          desc: 'Real-time progress'     }
];

const ALGORITHMS = [
  { name: 'Spectral Angle Mapper (SAM)', desc: 'Measures spectral similarity between pixel and reference spectra using cosine of angle.', badge: 'Classification' },
  { name: 'Matched Filtering', desc: 'Detects sub-pixel mineral abundance using covariance-based background suppression.', badge: 'Detection' },
  { name: 'Spectral Indices', desc: 'Band-ratio indices targeting clay (2200nm), iron-oxide (900nm), and carbonate (2330nm) features.', badge: 'Indexing' },
  { name: 'Absorption Feature Depth', desc: 'Measures continuum-removed absorption depth at diagnostic mineral wavelengths.', badge: 'Feature' },
  { name: 'Principal Component Analysis (PCA)', desc: 'Dimensionality reduction to capture maximum spectral variance in few components.', badge: 'Dimensionality' },
  { name: 'Minimum Noise Fraction (MNF)', desc: 'Noise-adjusted PCA transformation for improved signal-to-noise ratio.', badge: 'Preprocessing' }
];

export default function AboutPage() {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-4xl mx-auto px-8 py-10 space-y-10">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-2xl font-bold text-gradient mb-2">About HyperMineral</h1>
          <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
            HyperMineral is an open-source platform for hyperspectral satellite data analysis focused
            on critical mineral exploration. It wraps a Python spectral analysis engine (originally a
            Flask app) with a modern Node.js + React interface.
          </p>
        </motion.div>

        {/* Tech stack */}
        <div>
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">Technology Stack</h2>
          <div className="grid grid-cols-4 gap-3">
            {TECH_STACK.map(({ icon: Icon, label, desc }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
                className="card p-4 text-center"
              >
                <div className="w-9 h-9 rounded-lg bg-brand-600/10 border border-brand-700/30 flex items-center justify-center mx-auto mb-2">
                  <Icon className="w-4.5 h-4.5 text-brand-400" />
                </div>
                <p className="text-xs font-semibold text-slate-200">{label}</p>
                <p className="text-[10px] text-slate-500">{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Algorithms */}
        <div>
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">Implemented Algorithms</h2>
          <div className="grid grid-cols-2 gap-3">
            {ALGORITHMS.map(({ name, desc, badge }, i) => (
              <motion.div
                key={name}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.05 }}
                className="card p-4"
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <h3 className="text-sm font-semibold text-slate-200 leading-tight">{name}</h3>
                  <span className="badge-brand text-[10px] shrink-0">{badge}</span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Supported sensors */}
        <div>
          <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-4">Supported Sensors</h2>
          <div className="grid grid-cols-3 gap-3">
            {[
              { name: 'EnMAP', status: 'Supported', detail: 'DLR Environmental Mapping & Analysis Program. 244 bands, 420–2450nm, 30m.' },
              { name: 'PRISMA', status: 'Coming Soon', detail: 'ASI Precursor of Application Mission. 238 bands, 400–2500nm, 30m.' },
              { name: 'EMIT',  status: 'Coming Soon', detail: 'NASA Earth Surface Mineral Dust Source Investigation. 285 bands, 380–2500nm, 60m.' }
            ].map(({ name, status, detail }) => (
              <div key={name} className="card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-bold text-slate-200">{name}</span>
                  <span className={status === 'Supported' ? 'badge-green text-[10px]' : 'badge-slate text-[10px]'}>{status}</span>
                </div>
                <p className="text-[10px] text-slate-500 leading-relaxed">{detail}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Links */}
        <div className="flex items-center gap-3">
          <a
            href="https://github.com/oshadhiherath1994/Hyperspectral-Analysis-for-critical-minerals"
            target="_blank"
            rel="noreferrer"
            className="btn-secondary text-xs"
          >
            <Github className="w-4 h-4" /> View on GitHub
          </a>
          <a
            href="https://www.enmap.org/"
            target="_blank"
            rel="noreferrer"
            className="btn-ghost text-xs"
          >
            <BookOpen className="w-4 h-4" /> EnMAP Documentation
          </a>
        </div>
      </div>
    </div>
  );
}
