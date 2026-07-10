import React from 'react';
import { motion } from 'framer-motion';
import { Satellite, Check } from 'lucide-react';
import useAnalysisStore from '../../store/analysisStore';

const SATELLITES = [
  {
    id: 'enmap',
    name: 'EnMAP',
    fullName: 'Environmental Mapping and Analysis Program',
    agency: 'DLR / Germany',
    wavelength: '420–2450 nm',
    bands: 244,
    resolution: '30 m',
    status: 'available',
    color: 'brand'
  },
  {
    id: 'prisma',
    name: 'PRISMA',
    fullName: 'PRecursore IperSpettrale della Missione Applicativa',
    agency: 'ASI / Italy',
    wavelength: '400–2500 nm',
    bands: 238,
    resolution: '30 m',
    status: 'coming-soon',
    color: 'violet'
  },
  {
    id: 'emit',
    name: 'EMIT',
    fullName: 'Earth Surface Mineral Dust Source Investigation',
    agency: 'NASA / USA',
    wavelength: '380–2500 nm',
    bands: 285,
    resolution: '60 m',
    status: 'coming-soon',
    color: 'sky'
  }
];

const colorMap = {
  brand: { ring: 'ring-brand-600', bg: 'bg-brand-600/10', text: 'text-brand-400', border: 'border-brand-700/50' },
  violet:{ ring: 'ring-violet-600', bg: 'bg-violet-600/10', text: 'text-violet-400', border: 'border-violet-700/50' },
  sky:   { ring: 'ring-sky-600', bg: 'bg-sky-600/10', text: 'text-sky-400', border: 'border-sky-700/50' }
};

export default function SatelliteSelector() {
  const { satelliteType, setSatelliteType } = useAnalysisStore();

  return (
    <div className="space-y-3">
      {SATELLITES.map((sat, i) => {
        const selected = satelliteType === sat.id;
        const c = colorMap[sat.color];

        return (
          <motion.button
            key={sat.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            disabled={sat.status !== 'available'}
            onClick={() => sat.status === 'available' && setSatelliteType(sat.id)}
            className={`w-full text-left rounded-xl border p-4 transition-all duration-200
              ${selected
                ? `${c.bg} ${c.border} ring-2 ${c.ring}`
                : 'bg-slate-800/40 border-slate-700/50 hover:border-slate-600'
              }
              ${sat.status !== 'available' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
            `}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`font-bold text-base ${selected ? c.text : 'text-slate-200'}`}>
                    {sat.name}
                  </span>
                  {sat.status === 'coming-soon' && (
                    <span className="badge-slate text-[10px]">Coming soon</span>
                  )}
                  {selected && (
                    <span className="badge-green text-[10px]">Selected</span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mb-2 truncate">{sat.fullName}</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: sat.wavelength,      key: 'λ' },
                    { label: `${sat.bands} bands`, key: 'B' },
                    { label: sat.resolution,       key: 'R' },
                    { label: sat.agency,           key: '🛰' }
                  ].map(({ label, key }) => (
                    <span key={key} className="inline-flex items-center gap-1 text-[10px] text-slate-400 bg-slate-700/50 px-2 py-0.5 rounded-full">
                      <span className="text-slate-500">{key}</span> {label}
                    </span>
                  ))}
                </div>
              </div>

              <div className={`shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all
                ${selected ? `${c.ring.replace('ring-', 'border-')} ${c.bg}` : 'border-slate-600'}`}>
                {selected && <Check className={`w-3 h-3 ${c.text}`} />}
              </div>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}
