import React from 'react';
import { methods } from '../../analysisMethods';
import useAnalysisStore from '../../store/analysisStore';

const MINERAL_OPTIONS = [
  { id: 'clay',      label: 'Clay Minerals',   color: 'amber',  desc: 'USGS kaolinite KGa-1' },
  { id: 'iron_oxide',label: 'Iron Oxides',     color: 'red',    desc: 'USGS hematite HS45.3'     },
  { id: 'carbonate', label: 'Carbonates',      color: 'blue',   desc: 'USGS calcite WS272'       }
];

const colorClass = {
  amber: { bg: 'bg-amber-600/10',  border: 'border-amber-700/40',  text: 'text-amber-400',  ring: 'ring-amber-600'  },
  red:   { bg: 'bg-red-600/10',    border: 'border-red-700/40',    text: 'text-red-400',    ring: 'ring-red-600'    },
  blue:  { bg: 'bg-blue-600/10',   border: 'border-blue-700/40',   text: 'text-blue-400',   ring: 'ring-blue-600'   }
};

export default function AnalysisConfig() {
  const { analysisConfig, setConfig } = useAnalysisStore();
  const { minerals, samThreshold, components } = analysisConfig;

  const toggleMineral = id => setConfig({
    minerals: minerals.includes(id) ? minerals.filter(m => m !== id) : [...minerals, id]
  });

  return (
    <div className="space-y-6">
      {/* Mineral targets */}
      <div>
        <label className="label">Target Minerals</label>
        <div className="space-y-2">
          {MINERAL_OPTIONS.map(({ id, label, color, desc }) => {
            const selected = minerals.includes(id);
            const c = colorClass[color];
            return (
              <button
                key={id} aria-pressed={selected}
                onClick={() => toggleMineral(id)}
                className={`w-full text-left rounded-lg border p-3 transition-all duration-150
                  ${selected ? `${c.bg} ${c.border} ring-1 ${c.ring}` : 'bg-slate-800/40 border-slate-700/50 hover:border-slate-600'}`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className={`text-sm font-medium ${selected ? c.text : 'text-slate-300'}`}>{label}</span>
                    <p className="text-[10px] text-slate-500 mt-0.5">{desc}</p>
                  </div>
                  <div className={`w-4 h-4 rounded border-2 transition-all
                    ${selected ? `${c.ring.replace('ring-', 'border-')} ${c.bg}` : 'border-slate-600'}`}>
                    {selected && <div className={`w-full h-full rounded-sm ${c.text.replace('text-', 'bg-').replace('400', '500')}`} />}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {analysisConfig.runSam && <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="label mb-0">SAM Threshold</label>
          <span className="text-xs font-mono text-brand-400">{samThreshold}°</span>
        </div>
        <input
          type="range"
          min={5}
          max={30}
          step={1}
          value={samThreshold}
          onChange={e => setConfig({ samThreshold: +e.target.value })}
          className="w-full accent-brand-500 cursor-pointer"
        />
        <div className="flex justify-between text-[10px] text-slate-600 mt-0.5">
          <span>5° (strict)</span>
          <span>30° (relaxed)</span>
        </div>
      </div>}
      {(analysisConfig.runPca || analysisConfig.runMnf) && (
        <label className="block text-sm text-slate-300">PCA / MNF components per method
          <select className="ml-3 bg-slate-800 rounded px-3 py-1" value={components} onChange={e => setConfig({components: Number(e.target.value)})}>
            {Array.from({length:10},(_,i) => <option key={i} value={i+1}>{i+1}</option>)}
          </select>
          <span className="block text-xs text-slate-400 mt-1">Limited by available bands and valid pixels. Uses the loaded window.</span>
        </label>
      )}
      <div>
        <h3 className="label">Analysis methods</h3>
        <div className="space-y-2">
          {methods.map(({ key, label, desc }) => (
            <button
              key={key} aria-pressed={analysisConfig[key]}
              onClick={() => setConfig({ [key]: !analysisConfig[key] })}
              className={`w-full text-left rounded-lg border p-3 transition-all duration-150 flex items-center gap-3
                ${analysisConfig[key]
                  ? 'bg-brand-600/10 border-brand-700/40 ring-1 ring-brand-600'
                  : 'bg-slate-800/40 border-slate-700/50 hover:border-slate-600'
                }`}
            >
              <div className={`w-4 h-4 rounded border-2 shrink-0 flex items-center justify-center transition-all
                ${analysisConfig[key] ? 'border-brand-500 bg-brand-500' : 'border-slate-600'}`}>
                {analysisConfig[key] && <div className="w-2 h-2 bg-white rounded-sm" />}
              </div>
              <div>
                <p className={`text-xs font-medium ${analysisConfig[key] ? 'text-brand-300' : 'text-slate-300'}`}>{label}</p>
                <p className="text-[10px] text-slate-500">{desc}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
