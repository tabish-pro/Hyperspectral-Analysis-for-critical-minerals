import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapContainer, TileLayer, CircleMarker, Tooltip, useMap, useMapEvents
} from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import {
  XAxis, YAxis, ResponsiveContainer, Cell,
  PieChart, Pie, Tooltip as RTooltip, LineChart, Line
} from 'recharts';
import {
  Globe, Filter, BarChart3, Search, X, ChevronDown, ChevronRight,
  Layers, Satellite, Map as MapIcon, Info, Download, Loader2,
  AlertCircle, TrendingUp, MapPin, Gem, FlaskConical, Zap,
  RefreshCw, SlidersHorizontal, CheckCircle2, ChevronLeft
} from 'lucide-react';
import axios from 'axios';
import L from 'leaflet';

// ── colour helpers ────────────────────────────────────────────────────────────
const STATUS_COLOR = {
  'Deposit':       '#10b981',
  'Deposit(?)':    '#34d399',
  'Occurrence':    '#f59e0b',
  'Occurrence(?)': '#fbbf24',
  'Showing':       '#818cf8',
  'Showing(?)':    '#a5b4fc',
  'Unknown':       '#64748b',
};

const DEP_TYPE_COLOR = {
  'Placer (shore)':    '#0ea5e9',
  'Placer (alluvial)': '#38bdf8',
  'Alkaline igneous':  '#8b5cf6',
  'Carbonatite':       '#ec4899',
  'Carbonatite+':      '#f472b6',
  'Other igneous':     '#6366f1',
  'Bauxite':           '#f59e0b',
  'Supergene':         '#84cc16',
  'U-deposit':         '#f97316',
  'Unclassified':      '#64748b',
};

const TILE_LAYERS = {
  satellite: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', label: 'Satellite' },
  streets:   { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',                   label: 'Streets' },
};

const fmtNum = n => Number(n || 0).toLocaleString('en-US');

// ── custom cluster icon ───────────────────────────────────────────────────────
function createClusterIcon(cluster) {
  const count = cluster.getChildCount();
  const size  = count > 500 ? 52 : count > 100 ? 42 : count > 20 ? 34 : 28;
  const bg = count > 100 ? '#ffcf45' : '#084480';
  return L.divIcon({
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${bg};
           border:2px solid rgba(255,255,255,0.88);display:flex;align-items:center;justify-content:center;
           font-weight:700;font-size:${size > 40 ? 13 : 11}px;color:${count>100?'#102844':'white'};
           box-shadow:0 2px 10px rgba(0,0,0,0.4);">${count}</div>`,
    className: '', iconSize: [size, size], iconAnchor: [size/2, size/2]
  });
}

// ── GeoJSON fetcher ────────────────────────────────────────────────────────────
function useReeData(filters) {
  const [data, setData]       = useState(null);
  const [stats, setStats]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    setLoading(true);
    const params = {};
    if (filters.region   && filters.region   !== 'All') params.region   = filters.region;
    if (filters.country  && filters.country  !== 'All') params.country  = filters.country;
    if (filters.dep_type && filters.dep_type !== 'All') params.dep_type = filters.dep_type;
    if (filters.status   && filters.status   !== 'All') params.status   = filters.status;
    if (filters.search)  params.search = filters.search;

    const hasFilter = Object.keys(params).length > 0;
    const url = hasFilter ? '/python-api/api/ree/filter' : '/python-api/api/ree/all';

    axios.get(url, { params })
      .then(r => setData(r.data))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [JSON.stringify(filters)]);

  useEffect(() => {
    axios.get('/python-api/api/ree/stats')
      .then(r => setStats(r.data))
      .catch(() => {});
  }, []);

  return { data, stats, loading, error };
}

// ── Map component ─────────────────────────────────────────────────────────────
function ReeMap({ features, colorBy, tileKey, onSelect, selected }) {
  const tile = TILE_LAYERS[tileKey];
  const [cursor, setCursor] = useState(null);
  const mapRef = useRef(null);

  const getColor = useCallback((props) => {
    if (colorBy === 'dep_type') return DEP_TYPE_COLOR[props.dep_type_short] || '#64748b';
    return STATUS_COLOR[props.status] || '#64748b';
  }, [colorBy]);

  return (
    <MapContainer
      center={[20, 0]} zoom={2}
      style={{ width: '100%', height: '100%' }}
      zoomControl={false}
      ref={mapRef}
    >
      <TileLayer key={tileKey} url={tile.url} attribution={tileKey==='satellite'?'Tiles © Esri, Maxar, Earthstar Geographics':'© OpenStreetMap contributors'} maxZoom={19} />
      <ZoomButtons />
      <CoordTracker onMove={setCursor} />

      <MarkerClusterGroup
        chunkedLoading
        iconCreateFunction={createClusterIcon}
        maxClusterRadius={40}
        spiderfyOnMaxZoom={true}
        showCoverageOnHover={false}
        zoomToBoundsOnClick={true}
      >
        {features.map((f, i) => {
          const [lon, lat] = f.geometry.coordinates;
          const p = f.properties;
          const isSelected = selected?.properties?.id === p.id;
          const color = getColor(p);

          return (
            <CircleMarker
              key={p.id ?? i}
              center={[lat, lon]}
              radius={isSelected ? 10 : 6}
              pathOptions={{
                color: isSelected ? '#fff' : color,
                fillColor: color,
                fillOpacity: 0.9,
                weight: isSelected ? 3 : 1.5,
              }}
              eventHandlers={{ click: () => onSelect(f) }}
            >
              <Tooltip direction="top" offset={[0, -6]} opacity={0.97}
                className="!bg-slate-900 !border-slate-700 !text-slate-100 !text-xs !rounded-lg !shadow-xl !px-2.5 !py-1.5">
                <strong>{p.name}</strong><br />
                {p.country} · {p.status}
              </Tooltip>
            </CircleMarker>
          );
        })}
      </MarkerClusterGroup>

      {/* Cursor coords */}
      {cursor && (
        <div style={{
          position:'absolute', bottom:24, right:12, zIndex:1000,
          background:'rgba(15,23,42,0.85)', border:'1px solid rgba(51,65,85,0.7)',
          borderRadius:8, padding:'3px 10px', fontFamily:'monospace', fontSize:11, color:'white',pointerEvents:'none'
        }}>
          {cursor.lat.toFixed(4)}°  {cursor.lng.toFixed(4)}°
        </div>
      )}
    </MapContainer>
  );
}

function ZoomButtons() {
  const map = useMap();
  useEffect(()=>{
    const observer=new ResizeObserver(()=>map.invalidateSize({animate:false, debounceMoveend:true}));
    observer.observe(map.getContainer());
    return ()=>observer.disconnect();
  },[map]);
  return <div className="qi-zoom" onDoubleClick={e=>e.stopPropagation()}>
    <button aria-label="Zoom in" onClick={()=>map.zoomIn()}>+</button>
    <button aria-label="Zoom out" onClick={()=>map.zoomOut()}>−</button>
  </div>;
}

function CoordTracker({ onMove }) {
  useMapEvents({ mousemove: e => onMove(e.latlng), mouseout: () => onMove(null) });
  return null;
}

// ── Deposit detail panel ──────────────────────────────────────────────────────
function DepositPanel({ feature, onClose }) {
  if (!feature) return null;
  const p = feature.properties;
  const [lat, lng] = [feature.geometry.coordinates[1], feature.geometry.coordinates[0]];

  const rows = [
    ['Country',         p.country],
    ['Region',          p.region],
    ['State/Province',  p.state_prov],
    ['Status',          p.status],
    ['Deposit Type',    p.dep_type],
    ['Record Type',     p.rec_type],
    ['Commodities',     p.commods],
    ['REE Minerals',    p.ree_mins],
    ['Other Minerals',  p.sig_mins],
    ['REE Grade/Value', p.ree_value],
    ['HREE Note',       p.hree_note],
    ['LREE Note',       p.lree_note],
    ['HREE:LREE Ratio', p.ree_ratio],
    ['Host Lithology',  p.host_lith],
    ['Geological Age',  p.age_mzn],
    ['Discovery Year',  p.discov_yr],
    ['Company',         p.company],
    ['Ore (Mt)',        p.ore_mt],
    ['TREO (Mt)',       p.treo_mt],
    ['TREO Grade (%)',  p.treo_grade],
    ['Production Status',p.p_status],
  ].filter(([, v]) => v != null && v !== '');

  const statusColor = STATUS_COLOR[p.status] || '#64748b';

  return (
    <motion.div
      initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
      transition={{ type: 'spring', stiffness: 320, damping: 32 }}
      className="absolute right-0 top-0 h-full w-80 bg-slate-900 backdrop-blur-md border-l border-slate-700/60 z-[2000] flex flex-col shadow-2xl"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-700/60 flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: statusColor }} />
            <h3 className="font-bold text-sm text-slate-100 truncate">{p.name}</h3>
          </div>
          <p className="text-[11px] text-slate-400">{p.country}{p.state_prov ? ` · ${p.state_prov}` : ''}</p>
          <div className="flex gap-1.5 mt-1.5 flex-wrap">
            <span className="badge-slate text-[10px]">{p.status}</span>
            {p.dep_type && <span className="badge-brand text-[10px]">{p.dep_type_short}</span>}
          </div>
        </div>
        <button onClick={onClose} className="btn-ghost p-1 rounded-lg shrink-0">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Coords */}
      <div className="px-4 py-2 bg-slate-800/50 border-b border-slate-700/40 flex gap-4 text-[11px] font-mono text-slate-400">
        <span>{lat.toFixed(4)}° {lat >= 0 ? 'N' : 'S'}</span>
        <span>{Math.abs(lng).toFixed(4)}° {lng >= 0 ? 'E' : 'W'}</span>
      </div>

      {/* Resource highlight */}
      {(p.ore_mt || p.treo_mt || p.treo_grade) && (
        <div className="mx-4 mt-3 p-3 rounded-xl bg-emerald-900/20 border border-emerald-700/30 grid grid-cols-3 gap-2 text-center">
          {[['Ore', p.ore_mt ? `${p.ore_mt} Mt` : null],
            ['TREO', p.treo_mt ? `${p.treo_mt} Mt` : null],
            ['Grade', p.treo_grade ? `${p.treo_grade}%` : null]
          ].map(([l, v]) => v && (
            <div key={l}>
              <p className="text-lg font-bold text-emerald-300 leading-tight">{v}</p>
              <p className="text-[9px] text-slate-500">{l}</p>
            </div>
          ))}
        </div>
      )}

      {/* All fields */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex gap-2 text-xs">
            <span className="text-slate-500 shrink-0 w-28">{label}</span>
            <span className="text-slate-300 break-words">{String(value)}</span>
          </div>
        ))}

        {p.comments && (
          <div className="mt-3 p-3 rounded-lg bg-slate-800/60 border border-slate-700/40">
            <p className="text-[10px] font-semibold text-slate-500 mb-1">Notes</p>
            <p className="text-[11px] text-slate-400 leading-relaxed">{p.comments}</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ── Stats sidebar ─────────────────────────────────────────────────────────────
function RankedList({ rows }) {
  const max = Math.max(1,...rows.map(r=>r.count));
  return <ol className="qi-ranking">{rows.map(({name,count}) => (
    <li key={name}><span>{name}</span><strong>{fmtNum(count)}</strong>
      <div><i style={{width:`${100*count/max}%`}} /></div>
    </li>))}</ol>;
}

function StatsSidebar({ features }) {
  const [tab, setTab] = useState('overview');
  const [query,setQuery] = useState('');
  const stats = useMemo(() => {
    const s = {countries:{},regions:{},statuses:{},dep_types:{},discoveries_by_decade:{}};
    const add = (bucket,key) => { bucket[key]=(bucket[key] || 0)+1; };
    for (const {properties:p} of features) {
      add(s.countries,p.country || 'Unknown'); add(s.statuses,p.status || 'Unknown');
      add(s.regions,p.region || 'Unknown'); add(s.dep_types,p.dep_type_short || 'Unclassified');
      if (p.discov_yr) add(s.discoveries_by_decade, Math.floor(p.discov_yr/10)*10);
    }
    return s;
  },[features]);
  const rank = obj => Object.entries(obj).map(([name,count])=>({name,count}))
    .sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name));
  const countryData = rank(stats.countries).filter(r=>r.name.toLowerCase().includes(query.trim().toLowerCase()));
  const depTypeData = rank(stats.dep_types);
  const regionData = rank(stats.regions);
  const statusData  = Object.entries(stats.statuses || {}).map(([k, v]) => ({ name: k, value: v }));
  const decadeData  = Object.entries(stats.discoveries_by_decade || {}).map(([k, v]) => ({ year: k, count: v }));

  const STATUS_FILL = { 'Deposit': '#10b981', 'Occurrence': '#f59e0b', 'Showing': '#818cf8', 'Deposit(?)': '#34d399', 'Occurrence(?)': '#fbbf24', 'Showing(?)': '#a5b4fc' };

  const TABS = [
    { id: 'overview', label: 'Overview', icon: Globe },
    { id: 'countries', label: 'Countries', icon: MapPin },
    { id: 'types', label: 'Types', icon: FlaskConical },
    { id: 'timeline', label: 'Timeline', icon: TrendingUp },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Tab bar */}
      <div className="flex border-b border-slate-800 shrink-0">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} aria-pressed={tab===id} onClick={() => setTab(id)}
            className={`flex-1 py-2 flex flex-col items-center gap-0.5 transition-colors text-[10px] font-semibold
              ${tab === id ? 'text-brand-400 border-b-2 border-brand-500' : 'text-slate-500 hover:text-slate-300'}`}>
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      <div key={tab} className="flex-1 overflow-y-auto p-4 space-y-4">

        {tab === 'overview' && (
          <>
            {/* KPI cards */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Total Sites',   value: fmtNum(features.length), icon: MapPin,      color: 'text-brand-400'   },
                { label: 'Countries',     value: fmtNum(Object.keys(stats.countries||{}).length), icon: Globe, color: 'text-sky-400' },
                { label: 'Deposits',      value: fmtNum((stats.statuses||{})['Deposit'] || 0),  icon: Gem,   color: 'text-emerald-400' },
                { label: 'Occurrences',   value: fmtNum((stats.statuses||{})['Occurrence'] || 0), icon: FlaskConical, color: 'text-amber-400' },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="stat-card p-3">
                  <Icon className={`w-4 h-4 ${color} mb-0.5`} />
                  <span className="stat-value text-xl">{value}</span>
                  <span className="stat-label text-[10px]">{label}</span>
                </div>
              ))}
            </div>

            {/* Status pie */}
            <div>
              <p className="label mb-2">By Status</p>
              <ResponsiveContainer width="100%" height={140}>
                <PieChart>
                  <Pie data={statusData} dataKey="value" nameKey="name" cx="50%" cy="50%"
                    outerRadius={55} innerRadius={28} paddingAngle={2}>
                    {statusData.map((d) => <Cell key={d.name} fill={STATUS_FILL[d.name] || '#64748b'} />)}
                  </Pie>
                  <RTooltip formatter={(v, n) => [fmtNum(v), n]}
                    contentStyle={{ background:'#05274d',color:'#fff',border:'1px solid #fff',borderRadius:7,fontSize:13,boxShadow:'0 3px 12px #10284433' }} itemStyle={{color:'#fff',fontWeight:600}} labelStyle={{color:'#ffcf45'}} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {statusData.map(d => (
                  <div key={d.name} className="flex items-center gap-1 text-[10px] text-slate-400">
                    <div className="w-2 h-2 rounded-full" style={{ background: STATUS_FILL[d.name] || '#64748b' }} />
                    {d.name} ({fmtNum(d.value)})
                  </div>
                ))}
              </div>
            </div>

            {/* Regions bar */}
            <div>
              <p className="label mb-2">By Region</p>
              <RankedList rows={regionData} />
            </div>
          </>
        )}

        {tab === 'countries' && (
          <div>
            <label className="label" htmlFor="country-query">Countries ({countryData.length})</label>
            <input id="country-query" className="input mb-4" type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a country…" />
            {countryData.length ? <RankedList rows={countryData}/> : <p className="text-sm">No matching countries.</p>}
          </div>
        )}
        {tab === 'types' && <div><p className="label">Deposit types</p><RankedList rows={depTypeData}/></div>}

        {tab === 'timeline' && (
          <div>
            <p className="label mb-2">Discoveries by Decade</p>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={decadeData} margin={{ left: -10, right: 10, top: 5, bottom: 5 }}>
                <XAxis dataKey="year" tick={{ fill: '#94a3b8', fontSize: 9 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748b', fontSize: 9 }} axisLine={false} tickLine={false} />
                <RTooltip contentStyle={{ background:'#05274d',color:'#fff',border:'1px solid #fff',borderRadius:7,fontSize:13,boxShadow:'0 3px 12px #10284433' }} itemStyle={{color:'#fff',fontWeight:600}} labelStyle={{color:'#ffcf45'}} />
                <Line type="monotone" dataKey="count" stroke="#6366f1" strokeWidth={2}
                  dot={{ fill: '#6366f1', r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
            <p className="text-[10px] text-slate-600 mt-2 text-center">
              Based on {decadeData.reduce((a, b) => a + b.count, 0)} records with discovery year data
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Filter bar ────────────────────────────────────────────────────────────────
function FilterBar({ stats, filters, onChange }) {
  const regions   = stats ? ['All', ...Object.keys(stats.regions || {}).sort()] : ['All'];
  const statuses  = stats ? ['All', ...Object.keys(stats.statuses || {}).sort()] : ['All'];
  const dep_types = stats ? ['All', ...new Set(Object.keys(stats.dep_types || {}))] : ['All'];

  const activeCount = [filters.region, filters.status, filters.dep_type, filters.search]
    .filter(v => v && v !== 'All' && v !== '').length;

  return (
    <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-900/95 border-b border-slate-800 overflow-x-auto shrink-0">
      <div className="flex items-center gap-1.5 shrink-0">
        <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-xs font-semibold text-slate-400">Filters</span>
        {activeCount > 0 && (
          <span className="w-4 h-4 rounded-full bg-brand-600 text-white text-[10px] flex items-center justify-center font-bold">{activeCount}</span>
        )}
      </div>

      {/* Search */}
      <div className="relative shrink-0">
        <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
        <input
          value={filters.search || ''}
          onChange={e => onChange({ ...filters, search: e.target.value })}
          placeholder="Search name, commodity…"
          className="bg-slate-800 border border-slate-700 rounded-lg pl-7 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 outline-none focus:ring-1 focus:ring-brand-500 w-44"
        />
      </div>

      {/* Select filters */}
      {[
        { key: 'region',   label: 'Region',   opts: regions   },
        { key: 'status',   label: 'Status',   opts: statuses  },
        { key: 'dep_type', label: 'Dep. Type',opts: dep_types },
      ].map(({ key, label, opts }) => (
        <select key={key}
          value={filters[key] || 'All'}
          onChange={e => onChange({ ...filters, [key]: e.target.value })}
          className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:ring-1 focus:ring-brand-500 shrink-0 cursor-pointer"
        >
          <option value="All">{label}: All</option>
          {opts.filter(o => o !== 'All').map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      ))}

      {/* Clear */}
      {activeCount > 0 && (
        <button onClick={() => onChange({ region:'All', status:'All', dep_type:'All', search:'' })}
          className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors shrink-0">
          <X className="w-3 h-3" /> Clear
        </button>
      )}

      <div className="flex-1" />

      {/* Result count */}
      <span className="text-[11px] text-slate-500 shrink-0 font-mono">
        {fmtNum(/* will be passed from parent */0)} sites
      </span>
    </div>
  );
}

// ── Legend ────────────────────────────────────────────────────────────────────
function Legend({ colorBy }) {
  const [open,setOpen] = useState(()=>window.innerWidth>760);
  const entries = Object.entries(colorBy==='status' ? STATUS_COLOR : DEP_TYPE_COLOR);
  return <section className="qi-legend">
    <button aria-expanded={open} onClick={()=>setOpen(!open)}>
      {colorBy==='status'?'Status':'Deposit type'} <ChevronDown size={15} className={open?'rotate-180':''}/>
    </button>
    {open && <ul>{entries.map(([name,color])=><li key={name}><i style={{background:color}}/>{name}</li>)}</ul>}
  </section>;
}

export default function ReeDashboard() {
  const [filters, setFilters]     = useState({ region:'All', status:'All', dep_type:'All', search:'' });
  const [colorBy, setColorBy]     = useState('dep_type');   // 'status' | 'dep_type'
  const [tileKey, setTileKey]     = useState('satellite');
  const [selected, setSelected]   = useState(null);
  const [showStats, setShowStats] = useState(()=>window.innerWidth>=960);
  const drag = useRef(0);
  useEffect(()=>{
    const close=e=>{if(e.key==='Escape') { if(selected) setSelected(null); else setShowStats(false); }};
    window.addEventListener('keydown',close);
    return ()=>window.removeEventListener('keydown',close);
  },[selected]);

  const { data, stats, loading, error } = useReeData(filters);
  const features = data?.features || [];

  const downloadCSV = useCallback(() => {
    if (!features.length) return;
    const keys = ['name','country','region','status','dep_type','commods','ree_mins'];
    const header = keys.join(',');
    const rows = features.map(f => keys.map(k => `"${(f.properties[k]||'').toString().replace(/"/g,'""')}"`).join(','));
    const csv = [header, ...rows].join('\n');
    const a = document.createElement('a'); a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    a.download = 'ree_deposits.csv'; a.click();
  }, [features]);

  return (
    <div className="qi-ree flex flex-col flex-1 overflow-hidden bg-slate-950">

      {/* ── Top bar ─────────────────────────────────────────────────────── */}
      <div className="qi-tools shrink-0 flex items-center gap-3 px-4 py-2.5 bg-slate-900/95 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-brand-600 flex items-center justify-center shadow-md">
            <Gem className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-100 leading-none">REE World Map</h1>
            <p className="text-[10px] text-slate-500">USGS Global Rare Earth Element Database</p>
          </div>
        </div>

        <div className="w-px h-5 bg-slate-700" />

        {/* Loading / count badge */}
        {loading
          ? <div className="flex items-center gap-1.5 text-xs text-slate-400"><Loader2 className="w-3.5 h-3.5 animate-spin text-brand-400" />Loading…</div>
          : <div className="badge-green text-xs">{fmtNum(features.length)} sites</div>
        }

        {error && <div className="flex items-center gap-1.5 text-xs text-red-400"><AlertCircle className="w-3.5 h-3.5" />{error}</div>}

        <div className="flex-1" />

        {/* Colour mode */}
        <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-lg p-0.5">
          {[{k:'status',l:'By Status'},{k:'dep_type',l:'By Type'}].map(({k,l})=>(
            <button key={k} aria-pressed={colorBy===k} onClick={() => setColorBy(k)}
              className={`text-[11px] px-2.5 py-1 rounded-md font-medium transition-all
                ${colorBy===k ? 'bg-brand-600 text-white' : 'text-slate-400 hover:text-brand-700'}`}>
              {l}
            </button>
          ))}
        </div>

        {/* Tile layer */}
        <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-lg p-0.5">
          {Object.entries(TILE_LAYERS).map(([k,{label}])=>(
            <button key={k} aria-pressed={tileKey===k} onClick={() => setTileKey(k)}
              className={`text-[11px] px-2 py-1 rounded-md font-medium transition-all
                ${tileKey===k ? 'bg-brand-600 text-white' : 'text-slate-500 hover:text-slate-300'}`}>
              {label}
            </button>
          ))}
        </div>

        {/* Stats toggle */}
        <button aria-controls="ree-stats-body" aria-expanded={showStats} onClick={() => setShowStats(v => !v)}
          className={`btn-ghost text-xs px-3 py-1.5 rounded-lg border ${showStats ? 'border-brand-700/50 text-brand-300' : 'border-slate-700'}`}>
          <BarChart3 className="w-3.5 h-3.5" />
          Stats
        </button>

        {/* Download */}
        <button onClick={downloadCSV} className="btn-secondary text-xs px-3 py-1.5">
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      {/* ── Filter bar ───────────────────────────────────────────────────── */}
      <div className="qi-filters flex items-center gap-2 px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 overflow-x-auto shrink-0">
        <div className="flex items-center gap-1.5 shrink-0">
          <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs font-semibold text-slate-400">Filters</span>
        </div>

        <div className="relative shrink-0">
          <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input value={filters.search || ''} onChange={e => setFilters(f => ({...f, search: e.target.value}))}
            placeholder="Search name, commodity…"
            className="bg-slate-800 border border-slate-700 rounded-lg pl-7 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 outline-none focus:ring-1 focus:ring-brand-500 w-44" />
        </div>

        {stats && [
          { key:'region',   label:'Region',    opts:['All',...Object.keys(stats.regions||{}).sort()] },
          { key:'status',   label:'Status',    opts:['All',...Object.keys(stats.statuses||{}).sort()] },
          { key:'dep_type', label:'Dep. Type', opts:['All',...Object.keys(stats.dep_types||{}).sort()] },
        ].map(({key,label,opts})=>(
          <select key={key} value={filters[key]||'All'} onChange={e=>setFilters(f=>({...f,[key]:e.target.value}))}
            className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:ring-1 focus:ring-brand-500 shrink-0 cursor-pointer">
            <option value="All">{label}: All</option>
            {opts.filter(o=>o!=='All').map(o=><option key={o} value={o}>{o}</option>)}
          </select>
        ))}

        {Object.values(filters).some(v => v && v !== 'All' && v !== '') && (
          <button onClick={()=>setFilters({region:'All',status:'All',dep_type:'All',search:''})}
            className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors shrink-0 ml-1">
            <X className="w-3 h-3" /> Clear
          </button>
        )}
      </div>

      {/* ── Main content ─────────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden relative">

        {/* Map */}
        <div className="flex-1 relative min-w-0 overflow-hidden">
          {loading && (
            <div className="absolute inset-0 bg-slate-950/60 flex items-center justify-center z-[3000]">
              <div className="card px-6 py-4 flex items-center gap-3">
                <Loader2 className="w-5 h-5 text-brand-400 animate-spin" />
                <span className="text-sm text-slate-300">Loading {stats?.total ?? '…'} REE sites…</span>
              </div>
            </div>
          )}

          {!loading && features.length === 0 && !error && (
            <div className="absolute inset-0 flex items-center justify-center z-[500]">
              <div className="card px-8 py-6 text-center">
                <AlertCircle className="w-10 h-10 text-amber-400 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-200 mb-1">No deposits found</p>
                <p className="text-xs text-slate-500">Try adjusting your filters</p>
              </div>
            </div>
          )}

          <ReeMap features={features} colorBy={colorBy} tileKey={tileKey} onSelect={setSelected} selected={selected} />
          <Legend colorBy={colorBy} />
        </div>

        {/* Stats panel */}
        <aside id="ree-stats" className="qi-drawer" data-open={showStats}>
          <button className="qi-pull" type="button" onClick={()=>setShowStats(v=>!v)}
            aria-expanded={showStats} aria-controls="ree-stats-body"
            aria-label={showStats ? 'Collapse statistics' : 'Open statistics'}
            title={showStats ? 'Collapse statistics' : 'Open statistics'}
            onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId); drag.current=e.clientX;}}
            onPointerUp={e=>{const delta=e.clientX-drag.current; if(Math.abs(delta)>24){drag.current=null; setShowStats(delta<0);}}}
            onClickCapture={e=>{if(drag.current===null && e.detail){e.stopPropagation();drag.current=0;}}}>
            {showStats ? <ChevronRight size={18}/> : <ChevronLeft size={18}/>}
            <span>Stats</span>
          </button>
          <div id="ree-stats-body" hidden={!showStats} className="h-full">
            <StatsSidebar features={features} />
          </div>
        </aside>

        {/* Deposit detail panel */}
        <AnimatePresence>
          {selected && <DepositPanel feature={selected} onClose={() => setSelected(null)} />}
        </AnimatePresence>
      </div>
    </div>
  );
}
