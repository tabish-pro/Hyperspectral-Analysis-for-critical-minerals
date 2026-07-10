import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Layers, Github, Info, Satellite } from 'lucide-react';
import useAnalysisStore from '../../store/analysisStore';

const NAV = [
  { to: '/',         label: 'Dashboard'  },
  { to: '/workflow', label: 'Workflow'   },
  { to: '/results',  label: 'Results'    },
  { to: '/ree',      label: 'REE Map', highlight: true },
  { to: '/about',    label: 'About'      }
];

export default function Header() {
  const { pathname } = useLocation();
  const dataLoaded = useAnalysisStore(s => s.dataLoaded);
  const satelliteType = useAnalysisStore(s => s.satelliteType);

  return (
    <header className="h-14 shrink-0 bg-slate-900/95 border-b border-slate-800 backdrop-blur-sm flex items-center px-4 gap-4 z-50">
      {/* Logo */}
      <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-500 to-violet-500 flex items-center justify-center shadow-lg shadow-brand-900/50 group-hover:shadow-brand-700/50 transition-shadow">
          <Layers className="w-4 h-4 text-white" />
        </div>
        <span className="font-bold text-sm tracking-tight text-gradient">HyperMineral</span>
      </Link>

      <div className="w-px h-5 bg-slate-700 shrink-0" />

      {/* Nav links */}
      <nav className="flex items-center gap-1">
        {NAV.map(({ to, label, highlight }) => (
          <Link
            key={to}
            to={to}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              pathname === to
                ? 'bg-brand-600/20 text-brand-300'
                : highlight
                ? 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-900/20 ring-1 ring-emerald-700/40'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="flex-1" />

      {/* Status pills */}
      {dataLoaded && (
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-900/30 border border-emerald-700/40">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs text-emerald-300 font-medium uppercase tracking-wider">
            {satelliteType.toUpperCase()} Loaded
          </span>
        </div>
      )}

      {/* GitHub */}
      <a
        href="https://github.com/oshadhiherath1994/Hyperspectral-Analysis-for-critical-minerals"
        target="_blank"
        rel="noreferrer"
        className="btn-ghost p-2 rounded-lg"
        title="View on GitHub"
      >
        <Github className="w-4 h-4" />
      </a>
    </header>
  );
}
