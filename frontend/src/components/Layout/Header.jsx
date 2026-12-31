import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Github } from 'lucide-react';
import useAnalysisStore from '../../store/analysisStore';

const NAV = [
  { to: '/',         label: 'Dashboard'  },
  { to: '/workflow', label: 'Workflow'   },
  { to: '/results',  label: 'Results'    },
  { to: '/ree',      label: 'REE Map'   },
  { to: '/about',    label: 'About'      }
];

export default function Header() {
  const { pathname } = useLocation();
  const dataLoaded = useAnalysisStore(s => s.dataLoaded);
  const satelliteType = useAnalysisStore(s => s.satelliteType);

  return (
    <header className="qi-header">
      {/* Logo */}
      <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
        <img src="/qilablogo.png" alt="QI Lab" className="w-10 h-10 rounded-lg bg-white object-contain" />
        <span className="qi-name">QIHyperX</span>
      </Link>

      <div className="w-px h-5 bg-slate-700 shrink-0" />

      {/* Nav links */}
      <nav aria-label="Main navigation">
        {NAV.map(({ to, label }) => (
          <Link
            key={to}
            to={to}
            aria-current={pathname === to ? 'page' : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="flex-1" />

      {/* Status pills */}
      {dataLoaded && (
        <div className="qi-loaded">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs text-emerald-300 font-medium uppercase tracking-wider">
            {satelliteType.toUpperCase()} Loaded
          </span>
        </div>
      )}

      {/* GitHub */}
      <a
        href="https://github.com/tabish-pro/Hyperspectral-Analysis-for-critical-minerals"
        target="_blank"
        rel="noreferrer"
        className="qi-github"
        title="View on GitHub"
      >
        <Github className="w-4 h-4" />
      </a>
    </header>
  );
}
