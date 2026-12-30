require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { createProxyMiddleware } = require('http-proxy-middleware');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

const PYTHON_API = process.env.PYTHON_API_URL || 'http://127.0.0.1:5000';
const PORT = process.env.PORT || 3001;
const PYTHON_BACKEND_DIR = path.join(__dirname, '../../Hyperspectral-Satellite-Image-Application-Critical-Minerals');
const UPLOAD_DIR = path.join(PYTHON_BACKEND_DIR, 'uploads');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

app.use(cors({ origin: '*' }));
app.use('/api', express.json({ limit: '50mb' }));
app.use('/api', express.urlencoded({ extended: true, limit: '50mb' }));

// ── File Upload ───────────────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`)
});
const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 * 1024 }, // 2 GB
  fileFilter: (_req, file, cb) => {
    const allowed = ['.tif', '.tiff', '.zip', '.he5', '.h5', '.hdf5', '.nc', '.img', '.hdr'];
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, allowed.includes(ext));
  }
});

app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded or unsupported format' });
  res.json({
    success: true,
    fileId: uuidv4(),
    filename: req.file.filename,
    originalname: req.file.originalname,
    size: req.file.size,
    path: req.file.path
  });
});

app.get('/api/uploads', (_req, res) => {
  try {
    const files = fs.readdirSync(UPLOAD_DIR).map(name => {
      const stat = fs.statSync(path.join(UPLOAD_DIR, name));
      return { name, size: stat.size, modified: stat.mtime };
    });
    res.json({ success: true, files });
  } catch {
    res.json({ success: true, files: [] });
  }
});

app.delete('/api/uploads/:filename', (req, res) => {
  if (path.basename(req.params.filename) !== req.params.filename) return res.sendStatus(400);
  const filePath = path.join(UPLOAD_DIR, req.params.filename);
  try {
    fs.unlinkSync(filePath);
    res.json({ success: true });
  } catch {
    res.status(404).json({ success: false, message: 'File not found' });
  }
});

// ── WebSocket – Real-time Analysis Progress ──────────────────────────────────
const ANALYSIS_STEPS = [
  { id: 1, label: 'Initializing',         message: 'Initializing analysis engine…',              progress: 5  },
  { id: 2, label: 'Loading Data',         message: 'Loading hyperspectral data cube…',            progress: 15 },
  { id: 3, label: 'Preprocessing',        message: 'Preprocessing bands & removing noise…',       progress: 28 },
  { id: 4, label: 'RGB Composite',        message: 'Generating RGB composite image…',             progress: 38 },
  { id: 5, label: 'Spectral Indices',     message: 'Calculating clay, iron-oxide & carbonate indices…', progress: 50 },
  { id: 6, label: 'SAM Analysis',         message: 'Running Spectral Angle Mapper (SAM)…',        progress: 63 },
  { id: 7, label: 'Matched Filtering',    message: 'Applying matched filtering for each mineral…',progress: 75 },
  { id: 8, label: 'Absorption Depths',    message: 'Extracting absorption feature depths…',       progress: 83 },
  { id: 9, label: 'PCA',                  message: 'Performing Principal Component Analysis…',    progress: 91 },
  { id: 10, label: 'Finalizing',          message: 'Compiling results & generating reports…',     progress: 100 }
];

io.on('connection', socket => {
  console.log(`[WS] Client connected: ${socket.id}`);

  socket.on('start_progress_simulation', () => {
    let i = 0;
    const tick = setInterval(() => {
      if (i >= ANALYSIS_STEPS.length) { clearInterval(tick); return; }
      socket.emit('analysis_progress', ANALYSIS_STEPS[i]);
      i++;
    }, 800);
  });

  socket.on('disconnect', () => console.log(`[WS] Disconnected: ${socket.id}`));
});

// ── Health Check ──────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), pythonApi: PYTHON_API });
});

// ── Proxy to Python Flask (all /api/* that don't match above) ─────────────────
app.use(
  '/python-api',
  createProxyMiddleware({
    target: PYTHON_API,
    changeOrigin: true,
    pathRewrite: { '^/python-api': '' },
    on: {
      error: (err, _req, res) => {
        console.error('[Proxy error]', err.message);
        res.status(502).json({ success: false, message: 'Python backend unavailable. Start it on port 5000.' });
      }
    }
  })
);

// ── Serve React build in production ──────────────────────────────────────────
const DIST = path.join(__dirname, '../../frontend/dist');
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST));
  app.get('*', (_req, res) => res.sendFile(path.join(DIST, 'index.html')));
}

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n🚀 Node.js server ready → http://localhost:${PORT}`);
  console.log(`🐍 Proxying Python API  → ${PYTHON_API}\n`);
});
