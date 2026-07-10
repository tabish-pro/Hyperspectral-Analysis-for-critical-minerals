import React from 'react';
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar,
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell
} from 'recharts';

const COLORS = { clay: '#f59e0b', iron_oxide: '#ef4444', carbonate: '#3b82f6' };

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="card px-3 py-2 text-xs shadow-xl">
      <p className="font-semibold text-slate-200 mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }} className="font-mono">
          {p.name}: {p.value?.toFixed(1)}%
        </p>
      ))}
    </div>
  );
};

export default function MineralAbundanceChart({ summary }) {
  if (!summary?.minerals) return null;

  const barData = Object.entries(summary.minerals)
    .filter(([, d]) => d.detected)
    .map(([key, d]) => ({
      name: d.name || key,
      coverage: d.abundance?.percentage ?? 0,
      high: d.confidence?.high ?? 0,
      moderate: d.confidence?.moderate ?? 0,
      fill: COLORS[key] ?? '#6366f1'
    }));

  const radarData = ['High (< 15°)', 'Moderate (< 20°)', 'Low (< 25°)'].map((angle, i) => {
    const pt = { subject: angle };
    Object.entries(summary.minerals).filter(([, d]) => d.detected).forEach(([key, d]) => {
      pt[d.name] = [d.confidence?.high, d.confidence?.moderate, d.confidence?.low][i] ?? 0;
    });
    return pt;
  });

  if (barData.length === 0) return (
    <div className="text-center py-8 text-slate-500 text-sm">No minerals detected above threshold.</div>
  );

  return (
    <div className="space-y-6">
      {/* Coverage bar chart */}
      <div>
        <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Coverage by Mineral</h4>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={barData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} unit="%" />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
            <Bar dataKey="coverage" radius={[4, 4, 0, 0]} maxBarSize={60}>
              {barData.map((d, i) => <Cell key={i} fill={d.fill} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Confidence radar */}
      {barData.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Confidence Distribution</h4>
          <ResponsiveContainer width="100%" height={200}>
            <RadarChart data={radarData} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
              <PolarGrid stroke="#334155" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#94a3b8', fontSize: 10 }} />
              {Object.entries(summary.minerals)
                .filter(([, d]) => d.detected)
                .map(([key, d]) => (
                  <Radar
                    key={key}
                    name={d.name}
                    dataKey={d.name}
                    stroke={COLORS[key]}
                    fill={COLORS[key]}
                    fillOpacity={0.15}
                  />
                ))}
            </RadarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
