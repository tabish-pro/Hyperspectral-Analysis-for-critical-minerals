import React from 'react';
import { Loader2 } from 'lucide-react';

export default function ProgressModal({ visible, methods }) {
  if (!visible) return null;
  return (
    <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-slate-950/80 p-6">
      <div className="card p-7 text-center max-w-md">
        <Loader2 className="mx-auto mb-3 animate-spin text-brand-400" />
        <h2 className="font-semibold">Analyzing the loaded window</h2>
        <p className="mt-2 text-sm text-slate-300">{methods.join(' · ')}</p>
        <p className="mt-3 text-xs text-slate-400">Waiting for maps from the analysis engine…</p>
      </div>
    </div>
  );
}
