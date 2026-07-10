import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, TrendingUp, MapPin, Layers, Tag, CircleDot } from 'lucide-react';

const MINERAL_COLORS = {
  clay:       { bg: 'bg-amber-600/10',  border: 'border-amber-700/40',  text: 'text-amber-400',  badge: 'bg-amber-900/50 text-amber-300' },
  iron_oxide: { bg: 'bg-red-600/10',    border: 'border-red-700/40',    text: 'text-red-400',    badge: 'bg-red-900/50 text-red-300'     },
  carbonate:  { bg: 'bg-blue-600/10',   border: 'border-blue-700/40',   text: 'text-blue-400',   badge: 'bg-blue-900/50 text-blue-300'   }
};

const fmtNum = n => n >= 1e6 ? `${(n/1e6).toFixed(2)}M` : n >= 1e3 ? `${(n/1e3).toFixed(1)}k` : n?.toFixed(0);

export default function MineralCard({ mineralKey, data }) {
  const [expanded, setExpanded] = useState(false);
  const c = MINERAL_COLORS[mineralKey] || MINERAL_COLORS.clay;

  if (!data?.detected) {
    return (
      <div className={`card p-4 border ${c.border} opacity-50`}>
        <div className="flex items-center gap-2">
          <CircleDot className="w-4 h-4 text-slate-600" />
          <span className="text-sm text-slate-500">{data?.name || mineralKey}</span>
          <span className="ml-auto badge-slate text-[10px]">Not detected</span>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`card border ${c.border} ${c.bg} overflow-hidden`}
    >
      {/* Header */}
      <button
        onClick={() => setExpanded(x => !x)}
        className="w-full card-header cursor-pointer hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className={`w-2.5 h-2.5 rounded-full ${c.text.replace('text-', 'bg-')} shadow-lg`} />
          <span className={`font-semibold text-sm ${c.text}`}>{data.name}</span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${c.badge}`}>
            {data.abundance?.percentage?.toFixed(1)}% coverage
          </span>
        </div>
        <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>

      {/* Confidence stats */}
      <div className="card-body pt-3">
        <div className="grid grid-cols-3 gap-2 mb-3">
          {[
            { label: 'High', value: data.confidence?.high,     threshold: '<15°' },
            { label: 'Med',  value: data.confidence?.moderate, threshold: '<20°' },
            { label: 'Low',  value: data.confidence?.low,      threshold: '<25°' }
          ].map(({ label, value, threshold }) => (
            <div key={label} className="text-center p-2 bg-slate-800/50 rounded-lg">
              <div className={`text-lg font-bold ${c.text}`}>{value?.toFixed(1)}%</div>
              <div className="text-[10px] text-slate-400">{label}</div>
              <div className="text-[9px] text-slate-600">{threshold}</div>
            </div>
          ))}
        </div>

        {/* Area */}
        <div className="flex items-center justify-between py-2 border-t border-slate-700/40">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <MapPin className="w-3.5 h-3.5" />
            <span>Detected area</span>
          </div>
          <span className={`text-sm font-semibold ${c.text}`}>
            {data.abundance?.area_km2?.toFixed(1)} km²
          </span>
        </div>

        <div className="flex items-center justify-between py-2 border-t border-slate-700/40">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Est. quantity</span>
          </div>
          <span className="text-sm font-semibold text-slate-200">
            ~{fmtNum(data.estimated_quantity?.tonnes)} t
          </span>
        </div>
      </div>

      {/* Expandable details */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 space-y-3 border-t border-slate-700/40 pt-3">
              {data.types?.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Sub-types</p>
                  <div className="flex flex-wrap gap-1">
                    {data.types.map(t => (
                      <span key={t} className="badge-slate text-[10px]">{t}</span>
                    ))}
                  </div>
                </div>
              )}

              {data.applications?.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Applications</p>
                  <ul className="space-y-1">
                    {data.applications.slice(0, 4).map(a => (
                      <li key={a} className="text-xs text-slate-400 flex items-start gap-1.5">
                        <span className={`mt-1 w-1 h-1 rounded-full shrink-0 ${c.text.replace('text-', 'bg-')}`} />
                        {a}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {data.economic_value && (
                <div className="p-2.5 rounded-lg bg-slate-800/60 border border-slate-700/40">
                  <p className="text-[10px] font-semibold text-slate-500 mb-0.5">Economic Value</p>
                  <p className="text-xs text-slate-300">{data.economic_value}</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
