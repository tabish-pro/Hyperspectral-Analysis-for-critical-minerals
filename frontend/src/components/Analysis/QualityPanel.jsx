import React from 'react';

const labels = {cloudshadow:'cloud shadow', classes:'land / water', pixelmask:'defective pixels', testflags:'quality flags'};
const label = k => labels[k] || k;
const area = x => Number.isFinite(x) ? `${x.toPrecision(4)} km²` : '';

export default function QualityPanel({ quality: q }) {
  if (!q) return null;
  const pct = 100*q.usable/q.selected;
  return <section aria-label="Data quality" className="card p-4 space-y-3 text-xs text-slate-300">
    <div className="flex justify-between gap-3"><h3 className="font-semibold text-slate-100">Data quality</h3>
      <span className="text-emerald-300">{pct.toFixed(1)}% usable</span></div>
    <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden"><div className="bg-emerald-400 h-full" style={{width:`${pct}%`}} /></div>
    <div className="grid grid-cols-3 gap-2">
      {['selected','usable','excluded'].map(k => <div key={k}><p className="capitalize text-slate-400">{k}</p><strong>{q[k].toLocaleString()}</strong><p>{area(q[k+'_km2'])}</p></div>)}
    </div>
    <p>{q.retained_bands} of {q.source_bands} bands retained · {q.atmospheric_nm.length} atmospheric and {q.bad_nm.length} unusable bands removed</p>
    {q.missing.length>0 && <p className="text-amber-300">Partial screening. Missing masks: {q.missing.map(label).join(', ')}.</p>}
    <p>{q.ndvi ? 'Vegetation filter: NDVI above 0.40' : 'Vegetation not checked: red or near-infrared band unavailable.'}</p>
    <details><summary className="cursor-pointer text-brand-300">Screening details</summary>
      <p className="mt-2">Product masks applied: {q.applied.map(label).join(', ') || 'none'}</p>
      {Object.entries(q.reasons).map(([key,n]) => <p className="flex justify-between capitalize" key={key}>{label(key)} <span>{n.toLocaleString()}</span></p>)}
      <p className="text-slate-400 mt-2">Reasons can overlap. Each excluded pixel is counted only once.</p>
    </details>
  </section>;
}
