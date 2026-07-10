import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  MapContainer, TileLayer, Rectangle, Polygon,
  useMapEvents, useMap, Marker, Popup, CircleMarker, Tooltip
} from 'react-leaflet';
import L from 'leaflet';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Square, PenLine, X, MapPin, Layers, Target,
  ArrowRight, Info, ChevronDown, Crosshair, RotateCcw,
  CheckCircle2, Navigation, Satellite, Map as MapIcon, Loader2
} from 'lucide-react';
import axios from 'axios';

// ── Leaflet icon fix ──────────────────────────────────────────────────────────
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// ── Known sample datasets ─────────────────────────────────────────────────────
const SAMPLE_LOCATIONS = [
  {
    id: 'ambadungar',
    name: 'Ambadungar, Gujarat',
    country: 'India',
    center: [22.05, 73.85],
    bounds: [[21.5, 73.2], [22.6, 74.5]],
    description: 'Carbonatite-alkaline complex rich in clay minerals, iron oxides & carbonates',
    minerals: ['Clay Minerals', 'Iron Oxides', 'Carbonates'],
    dataAvailable: true,
    scenes: 12,
    color: '#10b981'
  },
];

// ── Tile layers ───────────────────────────────────────────────────────────────
const TILE_LAYERS = {
  streets: {
    label: 'Streets',
    icon: MapIcon,
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19
  },
  satellite: {
    label: 'Satellite',
    icon: Satellite,
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '© Esri',
    maxZoom: 19
  },
  dark: {
    label: 'Dark',
    icon: Layers,
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '© CartoDB',
    maxZoom: 19
  },
};

// ── Drawing event handler (inner map component) ───────────────────────────────
function DrawingHandler({ mode, onUpdate, isDrawing, setIsDrawing }) {
  const [points, setPoints]         = useState([]);
  const [previewPt, setPreviewPt]   = useState(null);
  const [rectStart, setRectStart]   = useState(null);
  const clickTimerRef               = useRef(null);
  const map                         = useMap();

  // Disable/enable map drag while drawing
  useEffect(() => {
    if (mode !== 'none') {
      map.dragging.disable();
      map.getContainer().style.cursor = mode === 'select' ? 'crosshair' : 'cell';
    } else {
      map.dragging.enable();
      map.getContainer().style.cursor = '';
    }
    return () => { map.dragging.enable(); map.getContainer().style.cursor = ''; };
  }, [mode, map]);

  useMapEvents({
    click(e) {
      if (mode === 'none') return;
      const { lat, lng } = e.latlng;

      if (mode === 'select') {
        if (!rectStart) {
          setRectStart([lat, lng]);
          setIsDrawing(true);
        } else {
          // Finalise rectangle
          const bounds = [[
            Math.min(rectStart[0], lat), Math.min(rectStart[1], lng)
          ], [
            Math.max(rectStart[0], lat), Math.max(rectStart[1], lng)
          ]];
          onUpdate({ type: 'rectangle', bounds, center: [
            (bounds[0][0] + bounds[1][0]) / 2,
            (bounds[0][1] + bounds[1][1]) / 2
          ]});
          setRectStart(null);
          setIsDrawing(false);
        }
      }

      if (mode === 'draw') {
        // Debounce: ignore second click of dblclick
        if (clickTimerRef.current) return;
        clickTimerRef.current = setTimeout(() => {
          setPoints(prev => [...prev, [lat, lng]]);
          setIsDrawing(true);
          clickTimerRef.current = null;
        }, 200);
      }
    },

    dblclick(e) {
      if (mode !== 'draw') return;
      clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
      const { lat, lng } = e.latlng;
      const finalPts = [...points, [lat, lng]];
      if (finalPts.length >= 3) {
        const lats = finalPts.map(p => p[0]);
        const lngs = finalPts.map(p => p[1]);
        onUpdate({ type: 'polygon', coords: finalPts, bounds: [[
          Math.min(...lats), Math.min(...lngs)
        ], [
          Math.max(...lats), Math.max(...lngs)
        ]], center: [
          lats.reduce((a, b) => a + b) / lats.length,
          lngs.reduce((a, b) => a + b) / lngs.length
        ]});
      }
      setPoints([]);
      setIsDrawing(false);
    },

    mousemove(e) {
      if (mode === 'none') return;
      setPreviewPt([e.latlng.lat, e.latlng.lng]);
    },
  });

  const previewBounds = rectStart && previewPt
    ? [[Math.min(rectStart[0], previewPt[0]), Math.min(rectStart[1], previewPt[1])],
       [Math.max(rectStart[0], previewPt[0]), Math.max(rectStart[1], previewPt[1])]]
    : null;

  const previewPolyline = mode === 'draw' && points.length > 0 && previewPt
    ? [...points, previewPt]
    : null;

  return (
    <>
      {/* Rectangle preview */}
      {previewBounds && (
        <Rectangle bounds={previewBounds}
          pathOptions={{ color: '#6366f1', weight: 2, dashArray: '6 4', fillColor: '#6366f1', fillOpacity: 0.12 }} />
      )}
      {/* Polygon preview line */}
      {previewPolyline && previewPolyline.length >= 2 && (
        <Polygon positions={previewPolyline}
          pathOptions={{ color: '#8b5cf6', weight: 2, dashArray: '6 4', fillColor: '#8b5cf6', fillOpacity: 0.08 }} />
      )}
      {/* Placed polygon dots */}
      {mode === 'draw' && points.map((pt, i) => (
        <CircleMarker key={i} center={pt} radius={5}
          pathOptions={{ color: '#8b5cf6', fillColor: '#8b5cf6', fillOpacity: 1, weight: 2 }} />
      ))}
    </>
  );
}

// ── Map fly-to helper ─────────────────────────────────────────────────────────
function FlyTo({ target }) {
  const map = useMap();
  useEffect(() => {
    if (!target) return;
    if (target.bounds) map.flyToBounds(target.bounds, { padding: [40, 40], duration: 1.2 });
    else if (target.center) map.flyTo(target.center, target.zoom || 10, { duration: 1.2 });
  }, [target, map]);
  return null;
}

// ── Nominatim search ──────────────────────────────────────────────────────────
function useGeocoder() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef(null);

  const search = useCallback((q) => {
    clearTimeout(timerRef.current);
    if (!q.trim()) { setResults([]); return; }
    timerRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await axios.get('https://nominatim.openstreetmap.org/search', {
          params: { q, format: 'json', limit: 6, addressdetails: 1 },
          headers: { 'Accept-Language': 'en' }
        });
        setResults(res.data);
      } catch { setResults([]); }
      finally { setLoading(false); }
    }, 420);
  }, []);

  return { results, loading, search, clear: () => setResults([]) };
}

// ── Area calculation ──────────────────────────────────────────────────────────
function calcArea(bounds) {
  if (!bounds) return null;
  const [[s, w], [n, e]] = bounds;
  const R = 6371;
  const dLat = (n - s) * Math.PI / 180;
  const dLng = (e - w) * Math.PI / 180;
  const mLat = ((n + s) / 2) * Math.PI / 180;
  const km2 = R * R * dLat * dLng * Math.cos(mLat);
  return Math.abs(km2).toFixed(1);
}

function fmtCoord(v, axis) {
  const dir = axis === 'lat' ? (v >= 0 ? 'N' : 'S') : (v >= 0 ? 'E' : 'W');
  return `${Math.abs(v).toFixed(4)}° ${dir}`;
}

// ── Main WorldMap ─────────────────────────────────────────────────────────────
export default function WorldMap({ onRegionSelected }) {
  const [mode, setMode]           = useState('none');  // 'none' | 'select' | 'draw'
  const [selection, setSelection] = useState(null);    // finalised region
  const [tileKey, setTileKey]     = useState('streets');
  const [flyTarget, setFlyTarget] = useState(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [showLayers, setShowLayers] = useState(false);
  const [query, setQuery]         = useState('');
  const [showResults, setShowResults] = useState(false);
  const geocoder                  = useGeocoder();
  const searchRef                 = useRef(null);

  const tile = TILE_LAYERS[tileKey];

  const handleQuery = (v) => {
    setQuery(v);
    geocoder.search(v);
    setShowResults(true);
  };

  const pickResult = (r) => {
    setQuery(r.display_name.split(',').slice(0, 2).join(','));
    setShowResults(false);
    geocoder.clear();
    if (r.boundingbox) {
      const [s, n, w, e] = r.boundingbox.map(Number);
      setFlyTarget({ bounds: [[s, w], [n, e]] });
    } else {
      setFlyTarget({ center: [+r.lat, +r.lon], zoom: 12 });
    }
  };

  const selectLocation = (loc) => {
    setFlyTarget({ bounds: loc.bounds, duration: 1.5 });
    setSelection({ type: 'rectangle', bounds: loc.bounds, center: loc.center, name: loc.name });
  };

  const activateMode = (m) => {
    setMode(prev => prev === m ? 'none' : m);
    setSelection(null);
    setIsDrawing(false);
  };

  const clear = () => { setSelection(null); setMode('none'); setIsDrawing(false); };

  const handleUpdate = useCallback((region) => {
    setSelection(region);
    setMode('none');
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (!e.target.closest('[data-search-box]')) setShowResults(false);
      if (!e.target.closest('[data-layers-box]')) setShowLayers(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden shadow-2xl border border-slate-700/60">

      {/* ── Search bar ─────────────────────────────────────────────────── */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] w-full max-w-lg px-4" data-search-box>
        <div className="relative">
          <div className="flex items-center bg-slate-900/95 backdrop-blur-md rounded-xl border border-slate-600/60 shadow-xl shadow-slate-950/60 overflow-hidden">
            <div className="pl-3.5 pr-2 shrink-0">
              {geocoder.loading
                ? <Loader2 className="w-4 h-4 text-brand-400 animate-spin" />
                : <Search className="w-4 h-4 text-slate-400" />}
            </div>
            <input
              ref={searchRef}
              value={query}
              onChange={e => handleQuery(e.target.value)}
              onFocus={() => query && setShowResults(true)}
              placeholder="Search any location on Earth…"
              className="flex-1 bg-transparent py-3 pr-2 text-sm text-slate-100 placeholder-slate-500 outline-none"
            />
            {query && (
              <button onClick={() => { setQuery(''); geocoder.clear(); setShowResults(false); }}
                className="px-3 text-slate-500 hover:text-slate-300 transition-colors">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Autocomplete results */}
          <AnimatePresence>
            {showResults && geocoder.results.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                className="absolute top-full mt-1.5 w-full bg-slate-900/98 border border-slate-700/60 rounded-xl shadow-2xl overflow-hidden z-50">
                {geocoder.results.map((r, i) => (
                  <button key={i} onClick={() => pickResult(r)}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-800 transition-colors flex items-start gap-2.5 border-b border-slate-800 last:border-0">
                    <MapPin className="w-3.5 h-3.5 text-brand-400 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm text-slate-200 truncate">
                        {r.display_name.split(',').slice(0, 3).join(', ')}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">{r.type} · {r.addresstype}</p>
                    </div>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ── Drawing toolbar (left) ──────────────────────────────────────── */}
      <div className="absolute left-4 top-1/2 -translate-y-1/2 z-[1000] flex flex-col gap-2">
        {[
          { m: 'select', Icon: Square,  label: 'Select Area',   sub: 'Click two corners'  },
          { m: 'draw',   Icon: PenLine, label: 'Draw Polygon',  sub: 'Click vertices, double-click to finish' },
        ].map(({ m, Icon, label, sub }) => (
          <div key={m} className="group relative">
            <button
              onClick={() => activateMode(m)}
              className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transition-all duration-200
                ${mode === m
                  ? 'bg-brand-600 text-white ring-2 ring-brand-400 ring-offset-1 ring-offset-slate-900'
                  : 'bg-slate-900/90 backdrop-blur-sm text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700/60'
                }`}
            >
              <Icon className="w-4 h-4" />
            </button>
            {/* Tooltip */}
            <div className="absolute left-12 top-1/2 -translate-y-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity pl-1">
              <div className="bg-slate-900/95 border border-slate-700 rounded-lg px-3 py-2 shadow-xl whitespace-nowrap">
                <p className="text-xs font-semibold text-slate-100">{label}</p>
                <p className="text-[10px] text-slate-500 mt-0.5">{sub}</p>
              </div>
            </div>
          </div>
        ))}

        {/* Clear */}
        {(selection || mode !== 'none') && (
          <motion.button initial={{ scale: 0 }} animate={{ scale: 1 }}
            onClick={clear}
            className="w-10 h-10 rounded-xl bg-red-900/80 backdrop-blur-sm text-red-300 hover:bg-red-800 border border-red-700/40 flex items-center justify-center shadow-lg transition-all"
          >
            <RotateCcw className="w-4 h-4" />
          </motion.button>
        )}
      </div>

      {/* ── Layer switcher (top-right) ──────────────────────────────────── */}
      <div className="absolute top-4 right-4 z-[1000]" data-layers-box>
        <button onClick={() => setShowLayers(v => !v)}
          className="flex items-center gap-2 bg-slate-900/90 backdrop-blur-sm border border-slate-700/60 rounded-xl px-3 py-2 text-xs text-slate-300 hover:text-white shadow-lg transition-all">
          <Layers className="w-3.5 h-3.5" />
          <span>{tile.label}</span>
          <ChevronDown className={`w-3 h-3 transition-transform ${showLayers ? 'rotate-180' : ''}`} />
        </button>

        <AnimatePresence>
          {showLayers && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              className="absolute top-full right-0 mt-1.5 bg-slate-900/98 border border-slate-700/60 rounded-xl shadow-2xl overflow-hidden min-w-[130px]">
              {Object.entries(TILE_LAYERS).map(([k, { label, icon: Icon }]) => (
                <button key={k} onClick={() => { setTileKey(k); setShowLayers(false); }}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs transition-colors
                    ${tileKey === k ? 'bg-brand-600/20 text-brand-300' : 'text-slate-300 hover:bg-slate-800'}`}>
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                  {tileKey === k && <CheckCircle2 className="w-3 h-3 ml-auto text-brand-400" />}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Map ────────────────────────────────────────────────────────── */}
      <MapContainer
        center={[20, 0]} zoom={2}
        style={{ width: '100%', height: '100%' }}
        zoomControl={false}
        doubleClickZoom={mode === 'draw' ? false : true}
        className="z-0"
      >
        <TileLayer key={tileKey} url={tile.url} attribution={tile.attribution} maxZoom={tile.maxZoom} />

        <DrawingHandler
          mode={mode}
          onUpdate={handleUpdate}
          isDrawing={isDrawing}
          setIsDrawing={setIsDrawing}
        />

        <FlyTo target={flyTarget} />

        {/* Finalised rectangle */}
        {selection?.type === 'rectangle' && (
          <Rectangle bounds={selection.bounds}
            pathOptions={{ color: '#6366f1', weight: 2.5, fillColor: '#6366f1', fillOpacity: 0.15 }} />
        )}

        {/* Finalised polygon */}
        {selection?.type === 'polygon' && (
          <Polygon positions={selection.coords}
            pathOptions={{ color: '#8b5cf6', weight: 2.5, fillColor: '#8b5cf6', fillOpacity: 0.15 }} />
        )}

        {/* Coordinate cursor display (inside MapContainer so useMapEvents works) */}
        <CoordDisplay />

        {/* Sample dataset markers */}
        {SAMPLE_LOCATIONS.map(loc => (
          <CircleMarker key={loc.id} center={loc.center} radius={10}
            pathOptions={{ color: loc.color, fillColor: loc.color, fillOpacity: 0.85, weight: 3 }}
            eventHandlers={{ click: () => selectLocation(loc) }}
          >
            <Tooltip permanent direction="top" offset={[0, -12]}
              className="!bg-slate-900 !border-emerald-700 !text-emerald-300 !text-xs !font-semibold !rounded-lg !px-2 !py-1 !shadow-xl"
            >
              {loc.name}
            </Tooltip>
            <Popup className="!bg-transparent !border-0 !shadow-none">
              <div className="bg-slate-900 border border-slate-700 rounded-xl p-3 min-w-[200px] shadow-2xl">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span className="text-sm font-bold text-emerald-300">{loc.name}</span>
                </div>
                <p className="text-[11px] text-slate-400 mb-2 leading-relaxed">{loc.description}</p>
                <div className="flex flex-wrap gap-1 mb-2.5">
                  {loc.minerals.map(m => (
                    <span key={m} className="text-[10px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded-full border border-slate-700">{m}</span>
                  ))}
                </div>
                <div className="text-[10px] text-slate-500 mb-2">{loc.scenes} EnMAP scenes available</div>
                <button onClick={() => selectLocation(loc)}
                  className="w-full text-xs bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg py-1.5 flex items-center justify-center gap-1.5 transition-colors">
                  <Target className="w-3 h-3" /> Select This Region
                </button>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>

      {/* ── Mode hint banner ───────────────────────────────────────────── */}
      <AnimatePresence>
        {mode !== 'none' && !selection && (
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-28 left-1/2 -translate-x-1/2 z-[1000]"
          >
            <div className="bg-brand-900/95 backdrop-blur-sm border border-brand-700/50 rounded-full px-5 py-2.5 shadow-xl flex items-center gap-2.5">
              <div className="w-2 h-2 rounded-full bg-brand-400 animate-pulse" />
              <span className="text-sm text-brand-200 font-medium">
                {mode === 'select'
                  ? isDrawing ? 'Click the second corner to finish' : 'Click the first corner of your region'
                  : isDrawing ? 'Keep clicking — double-click to finish' : 'Click to place polygon vertices'}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Selection result panel ─────────────────────────────────────── */}
      <AnimatePresence>
        {selection && (
          <motion.div
            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }}
            className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[1000] w-full max-w-xl px-4"
          >
            <div className="bg-slate-900/97 backdrop-blur-md border border-brand-700/50 rounded-2xl p-4 shadow-2xl shadow-slate-950/80">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-brand-600/20 border border-brand-700/40 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4 text-brand-400" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-100">
                      {selection.name || 'Region Selected'}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {selection.type === 'rectangle' ? 'Bounding box' : 'Custom polygon'}
                      {selection.bounds && ` · ~${calcArea(selection.bounds)} km²`}
                    </p>
                  </div>
                </div>
                <button onClick={clear} className="text-slate-500 hover:text-slate-300 transition-colors p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Coordinates */}
              {selection.bounds && (
                <div className="grid grid-cols-2 gap-2 mb-3 text-[11px] font-mono">
                  {[
                    { label: 'SW', v: selection.bounds[0] },
                    { label: 'NE', v: selection.bounds[1] }
                  ].map(({ label, v }) => (
                    <div key={label} className="bg-slate-800/60 rounded-lg px-3 py-2">
                      <span className="text-slate-500 mr-1.5">{label}</span>
                      <span className="text-slate-200">{fmtCoord(v[0], 'lat')}, {fmtCoord(v[1], 'lng')}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Ambadungar data coverage check */}
              {(() => {
                const match = selection.bounds && SAMPLE_LOCATIONS.find(l => {
                  const [[s,w],[n,e]] = l.bounds;
                  const [[ss,sw],[sn,se]] = selection.bounds;
                  return !(sn < s || ss > n || se < w || sw > e);
                });
                return match ? (
                  <div className="flex items-center gap-2 mb-3 bg-emerald-900/30 border border-emerald-700/40 rounded-lg px-3 py-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <p className="text-[11px] text-emerald-300">
                      Overlaps <strong>{match.name}</strong> — {match.scenes} EnMAP scenes ready
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 mb-3 bg-amber-900/20 border border-amber-700/30 rounded-lg px-3 py-2">
                    <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <p className="text-[11px] text-amber-300">
                      No local data for this region. Upload your own EnMAP file.
                    </p>
                  </div>
                );
              })()}

              <button
                onClick={() => onRegionSelected && onRegionSelected(selection)}
                className="w-full btn-primary justify-center py-2.5 text-sm"
              >
                <Navigation className="w-4 h-4" />
                Start Analysis for This Region
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}

function CoordDisplay() {
  const [pos, setPos] = useState(null);
  const map = useMap();
  useMapEvents({ mousemove: e => setPos(e.latlng) });

  useEffect(() => {
    if (!map) return;
    const el = L.DomUtil.create('div', '');
    el.style.cssText = `
      position:absolute;bottom:12px;right:12px;z-index:1000;
      background:rgba(15,23,42,0.85);backdrop-filter:blur(6px);
      border:1px solid rgba(51,65,85,0.6);border-radius:8px;
      padding:4px 10px;font-family:monospace;font-size:10px;
      color:#94a3b8;pointer-events:none;
    `;
    el.id = 'coord-display';
    map.getContainer().appendChild(el);
    return () => { try { map.getContainer().removeChild(el); } catch {} };
  }, [map]);

  useEffect(() => {
    const el = map?.getContainer()?.querySelector('#coord-display');
    if (el && pos) el.textContent = `${fmtCoord(pos.lat, 'lat')}  ${fmtCoord(pos.lng, 'lng')}`;
  }, [pos, map]);

  return null;
}
