import React from 'react';
import { motion } from 'framer-motion';
import { Database, Eye, Settings, Play, BarChart3, CheckCircle2, Circle, Loader2 } from 'lucide-react';
import useAnalysisStore from '../../store/analysisStore';

const STEPS = [
  { id: 1, icon: Database,   label: 'Select Data',  desc: 'Choose satellite & data source'  },
  { id: 2, icon: Eye,        label: 'Preview',      desc: 'View RGB composite & crop region' },
  { id: 3, icon: Settings,   label: 'Configure',    desc: 'Set analysis parameters'          },
  { id: 4, icon: Play,       label: 'Analyze',      desc: 'Run spectral analysis'            },
  { id: 5, icon: BarChart3,  label: 'Results',      desc: 'Explore maps & statistics'        }
];

export default function WorkflowSidebar() {
  const { currentStep, setStep, dataLoaded, analysisComplete, analysisRunning } = useAnalysisStore();

  const canNavigateTo = (id) => {
    if (id === 1) return true;
    if (id === 2) return dataLoaded;
    if (id === 3) return dataLoaded;
    if (id === 4) return dataLoaded;
    if (id === 5) return analysisComplete;
    return false;
  };

  return (
    <aside className="w-56 shrink-0 bg-slate-900/60 border-r border-slate-800 flex flex-col py-6 px-3">
      <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-widest px-2 mb-3">
        Workflow
      </p>

      <nav className="flex flex-col gap-1">
        {STEPS.map(({ id, icon: Icon, label, desc }) => {
          const done    = id < currentStep && (id !== 4 || analysisComplete);
          const active  = id === currentStep;
          const locked  = !canNavigateTo(id);
          const running = id === 4 && analysisRunning;

          return (
            <button
              key={id}
              disabled={locked}
              onClick={() => canNavigateTo(id) && setStep(id)}
              className={`w-full text-left rounded-lg px-3 py-2.5 transition-all duration-200 group
                ${active  ? 'bg-brand-600/20 border border-brand-700/40 shadow-sm' : ''}
                ${!active && !locked ? 'hover:bg-slate-800 border border-transparent' : ''}
                ${locked  ? 'opacity-40 cursor-not-allowed border border-transparent' : ''}
              `}
            >
              <div className="flex items-start gap-2.5">
                {/* Status icon */}
                <div className={`mt-0.5 shrink-0 w-5 h-5 flex items-center justify-center
                  ${active ? 'text-brand-400' : done ? 'text-emerald-400' : 'text-slate-500'}`}
                >
                  {running ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : done ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Icon className="w-4 h-4" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className={`text-xs font-semibold leading-tight truncate
                    ${active ? 'text-brand-300' : done ? 'text-emerald-300' : 'text-slate-400'}`}>
                    {label}
                  </div>
                  <div className="text-[10px] text-slate-500 leading-tight mt-0.5 truncate">{desc}</div>
                </div>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Step counter */}
      <div className="mt-auto px-2">
        <div className="progress-bar mb-1">
          <motion.div
            className="progress-fill"
            initial={{ width: 0 }}
            animate={{ width: `${(currentStep / STEPS.length) * 100}%` }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        </div>
        <p className="text-[10px] text-slate-500">
          Step {currentStep} of {STEPS.length}
        </p>
      </div>
    </aside>
  );
}
