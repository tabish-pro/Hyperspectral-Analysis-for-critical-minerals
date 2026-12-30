import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, File, X, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { uploadFile } from '../../api/client';
import useAnalysisStore from '../../store/analysisStore';

const ACCEPTED_EXTS = '.tif,.tiff,.zip,.he5,.h5,.hdf5,.nc,.img,.hdr';
const fmt = b => b > 1e9 ? `${(b/1e9).toFixed(1)} GB` : b > 1e6 ? `${(b/1e6).toFixed(1)} MB` : `${(b/1e3).toFixed(0)} KB`;

export default function FileUploadZone({ onUploaded }) {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedFile, setLocalFile] = useState(null);
  const { setUploadedFile } = useAnalysisStore();

  const onDrop = useCallback(async (accepted) => {
    if (!accepted.length) return;
    const file = accepted[0];
    setUploading(true);
    setUploadProgress(0);

    try {
      const res = await uploadFile(file, pct => setUploadProgress(pct));
      const info = { ...res.data, localName: file.name, localSize: file.size };
      setLocalFile(info);
      setUploadedFile(info);
      toast.success(`Uploaded ${file.name}`);
      onUploaded?.(info.filename);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  }, [setUploadedFile, onUploaded]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/*': ACCEPTED_EXTS.split(',') },
    maxFiles: 1, maxSize: 2 * 1024 ** 3,
    onDropRejected: () => toast.error('Select one supported file up to 2 GB.'),
    disabled: uploading
  });

  const clear = () => { setLocalFile(null); setUploadedFile(null); setUploadProgress(0); };

  return (
    <div className="space-y-3">
      <AnimatePresence mode="wait">
        {!uploadedFile ? (
          <motion.div
            key="dropzone"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            {...getRootProps()}
            className={`relative rounded-xl border-2 border-dashed p-8 text-center cursor-pointer transition-all duration-200
              ${isDragActive
                ? 'border-brand-500 bg-brand-500/10 shadow-lg shadow-brand-900/30'
                : 'border-slate-600 hover:border-slate-500 hover:bg-slate-800/30'
              }
              ${uploading ? 'pointer-events-none' : ''}
            `}
          >
            <input {...getInputProps()} />

            {uploading ? (
              <div className="space-y-3">
                <Loader2 className="w-10 h-10 text-brand-400 mx-auto animate-spin" />
                <p className="text-sm text-slate-300">Uploading… {uploadProgress}%</p>
                <div className="progress-bar max-w-xs mx-auto">
                  <div className="progress-fill" style={{ width: `${uploadProgress}%` }} />
                </div>
              </div>
            ) : isDragActive ? (
              <div className="space-y-2">
                <Upload className="w-10 h-10 text-brand-400 mx-auto" />
                <p className="text-sm font-medium text-brand-300">Drop to upload</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-brand-600/10 border border-brand-700/30 flex items-center justify-center mx-auto">
                  <Upload className="w-7 h-7 text-brand-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-200">
                    Drag & drop your hyperspectral file
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    or <span className="text-brand-400 underline">browse files</span>
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-1">
                  {['TIFF', 'ZIP', 'HDF5', 'NetCDF', 'ENVI'].map(ext => (
                    <span key={ext} className="badge-slate text-[10px]">{ext}</span>
                  ))}
                </div>
                <p className="text-[10px] text-slate-600">Max size: 2 GB</p>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="file-card"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="card p-4 flex items-center gap-3"
          >
            <div className="w-10 h-10 rounded-lg bg-emerald-600/10 border border-emerald-700/30 flex items-center justify-center shrink-0">
              <CheckCircle className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-200 truncate">{uploadedFile.localName}</p>
              <p className="text-xs text-slate-500">{fmt(uploadedFile.localSize)} · Uploaded</p>
            </div>
            <button onClick={clear} className="btn-ghost p-1.5 rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="text-[10px] text-slate-600 text-center">
        Only EnMAP ZIP and calibrated GeoTIFF support preview. Other uploads are stored only: {ACCEPTED_EXTS}
      </p>
    </div>
  );
}
