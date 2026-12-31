<div align="center">

# QIHyperX

[Project roadmap and handover](ROADMAP.md) · [USGS reference spectra](data/splib07a/README.md)

## Hyperspectral Mineral Exploration Platform for Critical Minerals

**Quality screening:** Keep the matching `QL_QUALITY_*` and `QL_PIXELMASK` TIFFs beside the spectral image or in its ZIP folder. Missing layers trigger a partial-screening notice. Misaligned masks are rejected. For mineral screening the app keeps land and excludes flagged pixels, NDVI > 0.40 when red/NIR bands are available, and incomplete or negative spectra. It removes bands at 1350–1450 and 1800–1950 nm and wholly invalid bands. These are conservative app defaults, not proof of geological suitability. Preview and Results show usable and selected areas separately.

*Detect clay, iron oxide and carbonate minerals from EnMAP satellite imagery — and explore thousands of global rare-earth occurrences from the USGS database — in one full-stack web app.*

<p>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-green.svg"></a>
  <a href="https://www.python.org/"><img alt="Python" src="https://img.shields.io/badge/Python-3.7%2B-3776AB?logo=python&logoColor=white"></a>
  <a href="https://flask.palletsprojects.com/"><img alt="Flask" src="https://img.shields.io/badge/Flask-API-000000?logo=flask&logoColor=white"></a>
  <a href="https://nodejs.org/"><img alt="Node.js" src="https://img.shields.io/badge/Node.js-Express%204-339933?logo=nodedotjs&logoColor=white"></a>
  <a href="https://react.dev/"><img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black"></a>
  <a href="https://vitejs.dev/"><img alt="Vite" src="https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white"></a>
  <a href="https://socket.io/"><img alt="Socket.io" src="https://img.shields.io/badge/Socket.io-progress%20events-010101?logo=socketdotio&logoColor=white"></a>
</p>

<p>
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-usgs-global-ree-dashboard">REE Dashboard</a> •
  <a href="#-the-science">The Science</a> •
  <a href="#-api-reference">API Reference</a>
</p>

</div>

---

## ✨ Feature Highlights

| | Feature | Description |
|---|---------|-------------|
| 🗺️ | **Interactive World Map** | Leaflet map with geocoder search, custom rectangle/polygon ROI drawing, 3 basemaps, and a pre-configured Ambadungar (Gujarat, India) sample site (12 EnMAP scenes when the external Ambadungar dataset is present at the path configured in `app.py` — the imagery is not bundled with the repository) |
| 🧭 | **5-Step Guided Workflow** | Select Data → Preview → Configure → Analyze → Results. The modal waits for the actual response. |
| 🛰️ | **EnMAP L2A Pipeline** | 224-band (420–2450 nm, 30 m) surface-reflectance cubes loaded with rasterio; PRISMA & EMIT listed as *coming soon* |
| 🔬 | **6 selectable web algorithms** | Spectral Angle Mapper, Matched Filtering, Spectral Indices, Absorption Feature Depth, PCA and optional MNF |
| 📊 | **Results** | Downloadable PNG gallery, selected methods, SAM match counts, PCA variance and MNF eigenvalues where applicable. |
| 💎 | **USGS Global REE Explorer** | Clustered world map of thousands of rare-earth deposits, occurrences and showings with filters, a 4-tab statistics sidebar, deposit detail panel and CSV export |
| ⚡ | **One-Click Launch** | `install.bat` + `start.bat` spin up all three services and open the app in your browser |

> [!NOTE]
> Spectral similarity is not confirmation of mineral identity, abundance, grade or tonnage. Validate against independent observations.

---

## 🧱 Architecture

Three cooperating services: a React SPA, a Node.js gateway (uploads, WebSocket progress, reverse proxy), and a Python Flask engine (spectral analysis + REE database API).

```mermaid
flowchart LR
    subgraph FE["⚛️ React 18 + Vite — port 5173"]
        D[Dashboard Map]
        W[Workflow Wizard]
        R[Results Gallery]
        REE["REE Dashboard (/ree)"]
    end

    subgraph NODE["🟩 Node.js + Express + Socket.IO — port 3001"]
        UP["Uploads (multer, 2 GB)"]
        WS[Progress Events]
        PX[Reverse Proxy]
    end

    subgraph PY["🐍 Python + Flask — port 5000"]
        AN["Mineral Analysis Pipeline<br/>SAM · MF · Indices · Absorption · PCA"]
        RS[REE Data Service]
    end

    U([👤 Browser]) -- "http://localhost:5173" --> FE
    FE -- "/api (REST) · /socket.io (WS)" --> NODE
    FE -- "/python-api (proxied)" --> NODE
    PX -- "/python-api/* → /*" --> PY
    AN --> CUBE[("EnMAP L2A cube<br/>spectral.tif")]
    RS --> XLS[("USGS Global REE<br/>Occurrence Database .xlsx")]
```

**Data flow:** the Vite dev server proxies `/api` (Node), `/python-api` (Node → Flask, prefix stripped) and `/socket.io` (WebSocket) to port **3001**; Node forwards `/python-api/*` to Flask on port **5000**.

<div align="center">
  <img src="Hyperspectral-Satellite-Image-Application-Critical-Minerals/workflow_flowchart.png" alt="Analysis workflow flowchart" width="720">
  <p><em>End-to-end hyperspectral analysis workflow</em></p>
</div>

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** (18+ recommended) — https://nodejs.org
- **Python** 3.7+ — https://python.org
- Both on your `PATH`

> [!TIP]
> On Windows, `rasterio` may need GDAL. If `pip install` struggles, use conda: `conda install -c conda-forge gdal rasterio`.

### Option A — One-click (Windows)

```bat
install.bat   :: pip install -r requirements.txt + npm install (backend & frontend)
start.bat     :: launches Flask (5000), Node (3001), Vite (5173) in three windows and opens the browser
```

Then visit **http://localhost:5173**.

### Option B — Manual (3 terminals)

**Terminal 1 — Python Flask API (port 5000):**

```bash
cd Hyperspectral-Satellite-Image-Application-Critical-Minerals
pip install -r requirements.txt
pip install openpyxl        # required by the REE data service (not yet in requirements.txt)
python app.py
```

**Terminal 2 — Node.js server (port 3001):**

```bash
cd backend
npm install
npm start
```

**Terminal 3 — React frontend (port 5173):**

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** — the Dashboard's health pill turns *Live* once the backends respond.

### 🧭 Using the App

1. **Dashboard (`/`)** — search a location or draw a rectangle/polygon ROI, or click the Ambadungar sample marker.
2. **Workflow** — upload an EnMAP ZIP or calibrated GeoTIFF, or select a product under `data/raw/`. Other formats are storage only. The legacy Ambadungar outputs are not bundled.
3. **Preview** — true-color RGB composite (R 650 / G 550 / B 450 nm, 2–98 % stretch) with pan/zoom and scene stats.
4. **Configure** — select any methods. Choose mineral targets for the first four, SAM cutoff (5–30°) and PCA/MNF components (1–10, capped by data). PCA/MNF need no mineral targets.
5. **Analyze** — review the selection and start. Results appear at Step 5 and `/results`. Reconfigure to rerun on the same loaded window.
6. **REE Map (`/ree`)** — explore the global rare-earth database (see below).

---

## 💎 USGS Global REE Dashboard

A dedicated world-map explorer (`/ree`) over the **USGS Global Rare Earth Element Occurrence Database**. The Flask REE service parses the official Excel workbook (openpyxl, parsed once per process and cached) into GeoJSON with 26 cleaned attributes per site; rows with invalid coordinates are skipped.

- 🗺️ **Clustered world map** — Satellite by default, with Streets available. Markers start in By Type mode. Zoom stays above the collapsible legend.
- 🎨 **Two color modes** — *By Status* (Deposit 🟢 / Occurrence 🟠 / Showing 🟣 + uncertain "(?)" variants) or *By Deposit Type* (10 classes: carbonatite, carbonatite + residual enrichment, alkaline igneous, shoreline/alluvial placers, bauxite, supergene, U-deposit, other igneous, unclassified).
- 🔎 **Live filters** — free-text search (name/commodity) plus Region, Status and Deposit-Type dropdowns built from live database stats; server-side filtering via `/api/ree/filter`, with an animated site-count badge. Note: Deposit-Type filtering currently works only for types whose display label is a substring of the database value (carbonatite, alkaline igneous, bauxite, supergene, other igneous, unclassified); the Placer (shore), Placer (alluvial), Carbonatite+ and U-deposit options return no sites.
- 📈 **4-tab stats drawer** — overview with a status donut and region ranking, a searchable full-name country list, ranked deposit types and a discovery timeline. Statistics follow the current map filters. Click or drag the edge handle to open or close the drawer; Escape closes it.
- 📋 **Deposit detail panel** — slide-in card with up to 21 fields: commodities, REE minerals, host lithology, geological age, HREE:LREE notes and ratio, discovery year, operating company, and an Ore Mt / TREO Mt / grade % resource highlight box.
- 📤 **CSV export** — download the currently filtered sites as `ree_deposits.csv`.

---

## 🔬 The Science

HyperMineral maps alteration minerals from their diagnostic absorption features in the visible–shortwave-infrared spectrum.

### Key Wavelengths for Mineral Detection

| Mineral | Diagnostic Absorptions (nm) |
|---------|------------------------------|
| Clay (Alunite) | 2160, 2320 |
| Clay (Kaolinite) | 2160, 2200 |
| Iron Oxide (Hematite) | 850, 900 |
| Iron Oxide (Goethite) | 900, 950 |
| Carbonate (Calcite) | 2330, 2340 |
| Carbonate (Dolomite) | 2320, 2330 |
| Sulfate (Gypsum) | 1490, 1520, 1940, 1980 |

### Mapping Techniques

| Technique | How it works |
|-----------|--------------|
| **SAM** | Spectral angle against measured references. A match is below the selected threshold (default 15°). |
| **Matched Filtering** | Background-centered, regularized covariance filter with unit target response. |
| **Spectral Indices** | Band ratios: clay (2100/2200/2300 nm), iron oxide (900/800 nm), carbonate (2300/2330/2360 nm), OH (2100/2200/2300 nm) |
| **Absorption Feature Depth** | Normalized depression relative to a linear continuum. Both index and depth methods check for distinct bands within 15 nm of required wavelengths. |
| **PCA** | Standardized bands, explained variance by component. |
| **MNF** | Optional noise-adjusted transform using adjacent horizontal and vertical valid pairs. No fallback to PCA. |

> [!IMPORTANT]
> `data/splib07a/` contains USGS kaolinite, hematite and calcite references. These are individual samples, not complete mineral classes.

**Interpretation:** SAM percentages refer to valid matching pixels, not mineral abundance. PCA and MNF are separate outputs, not automatic preprocessing for the other methods.

**Outputs** — RGB and sample spectra plus requested maps only. The run directory also contains `summary.json` with settings and metrics.

**Demo dataset:** Ambadungar, Gujarat, India — a carbonatite–fluorite complex — with 12 EnMAP L2A scenes and pre-computed mineral maps. The imagery and results are **not** bundled with the repository; `app.py` reads them from the hardcoded `AMBADUNGAR_DATA_DIR` path near the top of the file, which you must edit to point at your own copy of the data.

**Exploration tips:** preprocess with MNF/PCA noise removal, cloud/water masking and spectral normalization; prefer field- or lab-measured reference spectra; cross-validate with geological maps and other remote-sensing products; use multi-temporal analysis to reduce false positives.

---

## 📡 API Reference

<details>
<summary><strong>🟩 Node.js endpoints (port 3001)</strong></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/upload` | Multipart `file` field. Stored inside the Python project uploads directory. |
| `GET` | `/api/uploads` | List uploaded files (name, size, modified) |
| `DELETE` | `/api/uploads/:filename` | Delete an uploaded file |
| `GET` | `/api/health` | Health check (`status`, `timestamp`, configured Python API URL) |
| `ANY` | `/python-api/*` | Reverse proxy to Flask on port 5000 (prefix stripped); 502 if Flask is down |
| `WS` | `socket.io` | Legacy simulation event; not used by the analysis UI. |

</details>

<details>
<summary><strong>🐍 Flask endpoints (port 5000) — analysis</strong></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | `{status, data_loaded}` |
| `GET` | `/api/satellite_types` | EnMAP (listed as 244 bands — hardcoded display metadata; real EnMAP L2A products have 224), PRISMA (238), EMIT (285) — demo supports EnMAP only |
| `POST` | `/api/load_demo_data` | Local calibrated spectral.tif, center window up to 256 × 256 pixels. |
| `POST` | `/api/crop_region` | Crop the loaded cube by pixel bounds |
| `POST` | `/api/run_analysis` | JSON switches `runSam`, `runMf`, `runIndices`, `runAbsorption`, `runPca` (default true), `runMnf` (default false). Optional `minerals`, `samThreshold`, `components`. Use explicit booleans for all six to isolate methods. |
| `GET` | `/api/get_rgb_preview` | RGB preview of the currently loaded cube |
| `GET` | `/api/spectral_info` | Wavelength array + band count |
| `POST` | `/api/pixel_spectrum` | Full spectrum at a given `{row, col}` |
| `GET` | `/api/precomputed_results` | Pre-computed Ambadungar maps + exploration report |
| `GET` | `/api/list_scenes` | EnMAP L2A ZIP scenes (filename, size, date) |
| `GET` | `/api/data_status` | Availability of cube, pre-computed results, raw scenes |

</details>

<details>
<summary><strong>💎 Flask endpoints — USGS REE database</strong></summary>

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/ree/all` | Full GeoJSON FeatureCollection of all REE occurrences (26 properties each; cached 1 h) |
| `GET` | `/api/ree/stats` | Totals, all country labels, regions, statuses, top-15 deposit types, discoveries by decade |
| `GET` | `/api/ree/filter` | Query params `region`, `country`, `dep_type`, `status`, `search`, `limit` — case-insensitive substring matching |

</details>

---

## 📁 Project Structure

```
Hyperspectral-Analysis-for-critical-minerals/
├── install.bat                  # One-shot dependency install (pip + 2× npm)
├── start.bat                    # Launch all three services + open browser
├── LICENSE                      # MIT
├── frontend/                    # ⚛️ React 18 + Vite 5 + Tailwind SPA (port 5173)
│   ├── src/
│   │   ├── pages/               #   Dashboard, Workflow, Results, ReeDashboard, About
│   │   ├── components/          #   Map, Workflow wizard, Results gallery, Layout
│   │   ├── store/               #   Zustand global state
│   │   └── api/                 #   Axios clients (/api, /python-api)
│   └── vite.config.js           #   Dev proxy → localhost:3001 (HTTP + WebSocket)
├── backend/                     # 🟩 Node.js Express + Socket.IO gateway (port 3001)
│   └── src/server.js            #   Uploads, health, progress events, Flask proxy
└── Hyperspectral-Satellite-Image-Application-Critical-Minerals/   # 🐍 Python engine (port 5000)
    ├── app.py                   #   Flask API (analysis + REE routes)
    ├── mineral_mapping.py       #   SAM, MF, indices, absorption depth, PCA, MNF
    ├── enmap_data_loader.py     #   EnMAP L2A ZIP extraction + rasterio loading
    ├── visualization.py         #   RGB composites, mineral maps, spectra (300 dpi)
    ├── ree_data_service.py      #   USGS REE Excel → GeoJSON + stats
    ├── requirements.txt
    └── workflow_flowchart.png
```

---

## 🧰 Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | React 18, Vite 5, Tailwind CSS, react-router-dom 6, react-leaflet 4 + Leaflet 1.9, react-leaflet-cluster, Recharts, Framer Motion, Zustand, socket.io-client, react-dropzone, react-hot-toast, Axios, lucide-react |
| **Node gateway** | Express 4, Socket.IO 4, multer, http-proxy-middleware, cors, dotenv, uuid |
| **Python engine** | Flask + flask-cors, NumPy, SciPy, scikit-learn, scikit-image, rasterio, spectral, pandas, geopandas, matplotlib, shapely, pyproj, openpyxl |
| **Data** | EnMAP HSI L2A surface reflectance (GeoTIFF / ENVI), USGS Global REE Occurrence Database (Excel) |

---

## 🩺 Troubleshooting

<details>
<summary><strong>Common issues</strong></summary>

- **"Python backend unavailable" / 502 from `/python-api`** — start Flask first: `python app.py` in `Hyperspectral-Satellite-Image-Application-Critical-Minerals/` (port 5000 must be free).
- **`rasterio` fails to install on Windows** — GDAL is required; use conda: `conda install -c conda-forge gdal rasterio`.
- **REE map is empty / `ModuleNotFoundError: openpyxl`** — the REE service needs `openpyxl`, which is not in `requirements.txt`; run `pip install openpyxl`. Also note that the REE service reads a hardcoded absolute path (`REE_DB_PATH` at the top of `Hyperspectral-Satellite-Image-Application-Critical-Minerals/ree_data_service.py`); edit that constant to point at your local copy of `Global_REE_occurrence_database.xlsx`.
- **Port conflicts** — Flask :5000, Node :3001, Vite :5173 must all be free; adjust `PORT` / `PYTHON_API_URL` in `backend/.env` if needed.
- **Large scenes** — load a scene, choose **Draw region on map**, draw a rectangle or polygon inside the gold outline, then select the matching scene again. Only pixel centers inside the shape are analyzed. The bounding window must fit 256 × 256 source pixels. Without a selection the preview defaults to the center. The run summary retains the CRS, transform and source offsets.
- **Missing wavelength metadata** — the loader falls back to a default 420–2450 nm linear wavelength grid; supply ENVI `.hdr` files for exact band centers.
- **Runtime internet access** — basemap tiles (OSM/Esri), Nominatim geocoding, Google Fonts and the unpkg Leaflet CSS load from external hosts; the map pages need connectivity.

</details>

---

## 📚 References

- **EnMAP Mission** — Environmental Mapping and Analysis Program: https://www.enmap.org/
- **USGS Global REE Occurrence Database** — U.S. Geological Survey, Global Rare Earth Element Occurrence Database (Excel distribution)
- Kruse, F. A., et al. (1993). *The Spectral Image Processing System (SIPS) — interactive visualization and analysis of imaging spectrometer data.* Remote Sensing of Environment.
- Boardman, J. W., & Kruse, F. A. (2011). *Analysis of imaging spectrometer data using N-dimensional geometry and a mixture-tuned matched filtering approach.* IEEE Transactions on Geoscience and Remote Sensing.

---

## 📄 License

Released under the [MIT License](LICENSE) © 2026 oshadhiherath1994.

EnMAP imagery is subject to the [EnMAP data license](https://www.enmap.org/); the USGS REE database is a U.S. Geological Survey data product.

## 👤 Author

**Oshadhi K. Herath** — [@oshadhiherath1994](https://github.com/oshadhiherath1994)

Issues and contributions are welcome via [GitHub](https://github.com/tabish-pro/Hyperspectral-Analysis-for-critical-minerals).

---

<div align="center">
  <sub><em>From orbit to ore — hyperspectral remote sensing for critical-mineral exploration.</em></sub>
</div>
