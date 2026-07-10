import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap, Satellite, Layers, BarChart3, ArrowRight,
  CheckCircle, AlertCircle, MapPin, Globe, Microscope,
  TrendingUp, FileStack, ChevronRight
} from 'lucide-react';
import { healthCheck } from '../api/client';
import useAnalysisStore from '../store/analysisStore';
import WorldMap from '../components/Map/WorldMap';

// ── Capability pills shown under the hero ────────────────────────────────────
const CAPS = [
  { icon: Satellite, label: 'EnMAP · PRISMA · EMIT' },
  { icon: Microscope, label: 'SAM · Matched Filter · PCA' },
  { icon: BarChart3,  label: 'Mineral Abundance Stats' },
  { icon: Globe,      label: 'Geospatial Quantification' },
  { icon: FileStack,  label: '12 Ambadungar Scenes' },
  { icon: TrendingUp, label: 'Export & Download' },
];

// ── Compact how-it-works steps ───────────────────────────────────────────────
const HOW = [
  { n: '01', title: 'Pick a Location', body: 'Search anywhere on the map or click a pre-loaded sample site.' },
  { n: '02', title: 'Draw Your Region', body: 'Use the rectangle or polygon tool to mark your area of interest.' },
  { n: '03', title: 'Run the Analysis', body: 'Configure mineral targets and let the spectral engine do the work.' },
  { n: '04', title: 'Explore Results',  body: 'Browse SAM maps, absorption depths, PCA, and mineral statistics.' },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const { reset, setSelectedRegion } = useAnalysisStore();
  const [serverStatus, setServerStatus] = useState('checking');

  useEffect(() => {
    healthCheck()
      .then(() => setServerStatus('online'))
      .catch(() => setServerStatus('offline'));
  }, []);

  const handleRegionSelected = (region) => {
    reset();
    setSelectedRegion(region);
    navigate('/workflow');
  };

  return (
    <div className="flex flex-col flex-1 overflow-hidden">

      {/* ── Top hero strip ─────────────────────────────────────────────── */}
      <div className="shrink-0 bg-gradient-to-r from-slate-900 via-slate-900 to-brand-950 border-b border-slate-800 px-6 py-4 flex items-center justify-between gap-6">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-500 to-violet-500 flex items-center justify-center shadow-md">
              <Layers className="w-3.5 h-3.5 text-white" />
            </div>
            <h1 className="text-lg font-extrabold text-gradient leading-none">HyperMineral</h1>
            <span className="badge-brand text-[10px] ml-1">Beta</span>
          </div>
          <p className="text-xs text-slate-400 max-w-xl">
            AI-powered hyperspectral satellite analysis for critical mineral exploration.
            Search a location, draw your region, and discover what's beneath the surface.
          </p>
        </div>

        {/* Capability pills */}
        <div className="hidden xl:flex flex-wrap gap-1.5 justify-end max-w-xs">
          {CAPS.map(({ icon: Icon, label }) => (
            <div key={label} className="flex items-center gap-1 bg-slate-800/60 border border-slate-700/40 rounded-full px-2 py-0.5">
              <Icon className="w-3 h-3 text-brand-400" />
              <span className="text-[10px] text-slate-400">{label}</span>
            </div>
          ))}
        </div>

        {/* Server status + CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium
            ${serverStatus === 'online'
              ? 'bg-emerald-900/30 border-emerald-700/40 text-emerald-300'
              : serverStatus === 'offline'
              ? 'bg-red-900/30 border-red-700/40 text-red-300'
              : 'bg-slate-800 border-slate-700 text-slate-400'}`}>
            {serverStatus === 'online'
              ? <><div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Live</>
              : serverStatus === 'offline'
              ? <><AlertCircle className="w-3 h-3" /> Start Python backend</>
              : <><div className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-pulse" /> Checking…</>}
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}
            onClick={() => { reset(); navigate('/workflow'); }}
            className="btn-primary text-xs px-4 py-2"
          >
            <Zap className="w-3.5 h-3.5" /> Quick Start <ArrowRight className="w-3.5 h-3.5" />
          </motion.button>
        </div>
      </div>

      {/* ── Main content: Map left, sidebar right ───────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {/* ═══ World Map ════════════════════════════════════════════════════ */}
        <div className="flex-1 relative p-3">
          <WorldMap onRegionSelected={handleRegionSelected} />

          {/* Map instruction overlay — only shown until user interacts */}
          <MapInstructionHint />
        </div>

        {/* ═══ Right sidebar ════════════════════════════════════════════════ */}
        <div className="w-72 shrink-0 border-l border-slate-800 overflow-y-auto flex flex-col">

          {/* How it works */}
          <div className="p-4 border-b border-slate-800">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-3">How It Works</p>
            <div className="space-y-3">
              {HOW.map(({ n, title, body }, i) => (
                <motion.div
                  key={n}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="flex gap-3"
                >
                  <div className="w-6 h-6 rounded-lg bg-brand-600/15 border border-brand-700/30 flex items-center justify-center shrink-0 mt-0.5">
                    <span className="text-[10px] font-bold text-brand-400">{n}</span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-200">{title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{body}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Sample dataset */}
          <div className="p-4 border-b border-slate-800">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-3">Sample Dataset</p>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
              className="card border-emerald-700/30 bg-emerald-900/10 p-3.5 cursor-pointer hover:border-emerald-600/50 transition-colors group"
              onClick={() => { reset(); navigate('/workflow'); }}
            >
              <div className="flex items-start gap-2.5 mb-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-600/10 border border-emerald-700/30 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-300 truncate">Ambadungar, Gujarat</p>
                  <p className="text-[10px] text-slate-500">India · Carbonatite Complex</p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-emerald-400 transition-colors ml-auto shrink-0" />
              </div>

              <div className="flex flex-wrap gap-1 mb-2.5">
                {['Clay', 'Iron Oxide', 'Carbonate'].map(m => (
                  <span key={m} className="text-[10px] bg-slate-800/60 text-slate-400 border border-slate-700/40 rounded-full px-2 py-0.5">{m}</span>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-center">
                {[['12', 'Scenes'], ['22', 'Maps'], ['244', 'Bands']].map(([v, l]) => (
                  <div key={l} className="bg-slate-800/40 rounded-lg py-1.5">
                    <p className="text-sm font-bold text-emerald-300">{v}</p>
                    <p className="text-[9px] text-slate-500">{l}</p>
                  </div>
                ))}
              </div>

              <button className="w-full mt-2.5 text-xs bg-emerald-700/80 hover:bg-emerald-600 text-white rounded-lg py-1.5 flex items-center justify-center gap-1.5 transition-colors">
                <Zap className="w-3.5 h-3.5" /> Load & Analyse
              </button>
            </motion.div>
          </div>

          {/* Spectral capabilities */}
          <div className="p-4">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-3">Analysis Methods</p>
            <div className="space-y-2">
              {[
                { name: 'Spectral Angle Mapper',    abbr: 'SAM',    color: 'text-amber-400',   desc: 'Mineral classification by spectral similarity' },
                { name: 'Matched Filtering',         abbr: 'MF',     color: 'text-red-400',     desc: 'Sub-pixel abundance detection' },
                { name: 'Principal Component Analysis', abbr: 'PCA', color: 'text-blue-400',    desc: 'Spectral variance decomposition' },
                { name: 'Absorption Feature Depth',  abbr: 'AFD',    color: 'text-violet-400',  desc: 'Diagnostic wavelength analysis' },
                { name: 'Spectral Indices',           abbr: 'IDX',    color: 'text-emerald-400', desc: 'Clay · Iron oxide · Carbonate ratios' },
              ].map(({ name, abbr, color, desc }) => (
                <div key={abbr} className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-800/40 transition-colors">
                  <span className={`text-[10px] font-bold font-mono w-8 shrink-0 mt-0.5 ${color}`}>{abbr}</span>
                  <div>
                    <p className="text-[11px] font-semibold text-slate-300">{name}</p>
                    <p className="text-[10px] text-slate-600 leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Small animated hint that fades after first interaction
function MapInstructionHint() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setVisible(false), 6000);
    const hide = () => setVisible(false);
    window.addEventListener('click', hide, { once: true });
    return () => { clearTimeout(t); window.removeEventListener('click', hide); };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none z-[500]"
        >
          <div className="bg-slate-900/90 backdrop-blur-sm border border-slate-700/60 rounded-2xl px-5 py-3 text-center shadow-2xl">
            <Globe className="w-6 h-6 text-brand-400 mx-auto mb-1.5" />
            <p className="text-sm font-semibold text-slate-100">Explore the world map</p>
            <p className="text-xs text-slate-400 mt-0.5">Search a location · Use tools to draw your ROI</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

