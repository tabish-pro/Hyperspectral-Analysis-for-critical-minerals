import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ZoomIn, ZoomOut, RefreshCw, Maximize2, Download } from 'lucide-react';

export default function ImageViewer({ src, title, className = '' }) {
  const [zoom, setZoom] = useState(1);
  const [dragging, setDragging] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [startPos, setStartPos] = useState(null);

  const handleMouseDown = e => {
    if (zoom > 1) {
      setDragging(true);
      setStartPos({ x: e.clientX - offset.x, y: e.clientY - offset.y });
    }
  };

  const handleMouseMove = e => {
    if (dragging && startPos) {
      setOffset({ x: e.clientX - startPos.x, y: e.clientY - startPos.y });
    }
  };

  const handleMouseUp = () => { setDragging(false); setStartPos(null); };
  const reset = () => { setZoom(1); setOffset({ x: 0, y: 0 }); };

  const download = () => {
    if (!src) return;
    const a = document.createElement('a');
    a.href = src;
    a.download = `${title || 'image'}.png`;
    a.click();
  };

  if (!src) {
    return (
      <div className={`${className} flex items-center justify-center bg-slate-900/60 rounded-xl border border-slate-800`}>
        <div className="text-center py-12">
          <div className="w-14 h-14 rounded-2xl bg-slate-800 flex items-center justify-center mx-auto mb-3">
            <Maximize2 className="w-6 h-6 text-slate-600" />
          </div>
          <p className="text-sm text-slate-500">No image loaded</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${className} flex flex-col`}>
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900/80 rounded-t-xl border border-b-0 border-slate-700/60">
        <span className="text-xs font-medium text-slate-400 truncate">{title}</span>
        <div className="flex items-center gap-1">
          <button onClick={() => setZoom(z => Math.max(0.5, z - 0.25))} className="btn-ghost p-1 rounded">
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10px] text-slate-500 w-10 text-center">{Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom(z => Math.min(4, z + 0.25))} className="btn-ghost p-1 rounded">
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button onClick={reset} className="btn-ghost p-1 rounded" title="Reset view">
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button onClick={download} className="btn-ghost p-1 rounded" title="Download">
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Image canvas */}
      <div
        className="relative flex-1 overflow-hidden bg-slate-950 rounded-b-xl border border-t-0 border-slate-700/60"
        style={{ cursor: zoom > 1 ? (dragging ? 'grabbing' : 'grab') : 'default' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={e => setZoom(z => Math.min(4, Math.max(0.5, z - e.deltaY * 0.001)))}
      >
        <motion.img
          src={src}
          alt={title}
          draggable={false}
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
            transformOrigin: 'center',
            userSelect: 'none',
            transition: dragging ? 'none' : 'transform 0.15s ease'
          }}
          className="w-full h-full object-contain"
        />
      </div>
    </div>
  );
}
