# QIHyperX — UAE EnMAP demonstration | Implementation Plan

Start with the updated engineering checkpoint at the end of this document.

**Goal:** Demonstrate a real satellite scene from Al-Uyaynah, Fujairah, UAE, from import through a reproducible surface mineral indicator map and export. Start here before expanding to Oman.

**Architecture:** The React interface calls a Node gateway that forwards science requests to Python. Keep the original scene and metadata together; produce maps and reports specific to that scene. The existing Indian demonstration is not a UAE data source.

**Tech stack:** React 18, Vite, Leaflet, Node.js 22, Flask, Python 3.11, Rasterio, NumPy.  Checkpoint: 29 December 2026. **Real scene acquisition pending.**

---

## Paste this into the next session

> Resume QIHyperX from this roadmap and the modified project files. Keep the QI Lab branding and working rare-earth map. First verify the local baseline, then locate the April 2024 Al-Uyaynah EnMAP L2A product in Phase 1. Tell me if I need to sign in. Do not assume the scene has been downloaded. Start with a small, correctly located RGB preview and a measured pixel spectrum, not a full analysis. Check these against the source product before generating mineral indicators. Never substitute synthetic data for real results. Update this checklist with tests, file paths and the next unfinished step before pausing.

**Moving between machines:** Clone this repository, including the USGS reference files in `data/`. Recreate the environments below. Raw imagery, private settings and local analysis runs are not versioned.

## Historical baseline before importer development

- [x] QIHyperX title, header, dashboard, About page and QI Lab favicon. Frontend build passed. React Leaflet clustering pinned to `3.1.1`; Python requirements include `openpyxl`.
- [x] Local-only services: UI `http://127.0.0.1:5173`, Node `3001`, Python `5000`. On the configured Windows machine run `start.bat`. Fresh Windows setup: install Node and uv, run `install.bat` then `start.bat`. Do not assume old processes survive a move.
- [x] USGS occurrence map loaded 3,114 features from `data/Global_REE_occurrence_database.xlsx` ([source](https://www.sciencebase.gov/catalog/item/5a0c5a0de4b09af898cd15d2)). This is a global reference layer, not satellite imagery or validation for Fujairah.
- [x] Fixed misleading Python outage message. An absent or empty `data/mineral_mapping_results/` now correctly reports no PNG maps. Missing, empty and single-file test cases passed. No real demo maps were generated.
- [ ] **Missing:** EnMAP cube, local map outputs and original Ambadungar results. The old loader expects `data/extracted_enmap_data/spectral.tif`. The new importer supports EnMAP ZIP and calibrated GeoTIFF. Renaming a new scene to `spectral.tif` is not a complete import.

### Rebuild and check on a different OS

From project root, use the following POSIX shell commands. `SCI` below means the Python source folder. Start each service in a separate terminal from the root after installation.

```sh
SCI=Hyperspectral-Satellite-Image-Application-Critical-Minerals
uv venv --python 3.11 .venv
uv pip install --python .venv/bin/python -r "$SCI/requirements.txt" 'numpy<2.3' 'pandas<3'
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix frontend run build
# Terminal 1
(cd Hyperspectral-Satellite-Image-Application-Critical-Minerals && ../.venv/bin/python -X utf8 app.py)
# Terminal 2
npm --prefix backend start
# Terminal 3
npm --prefix frontend run dev
```

Check `http://127.0.0.1:5173/api/health` and `/python-api/api/health` for `status: ok`. Inspect `/python-api/api/data_status`. Expected at handoff: no spectral file, zero maps, zero raw scenes. `/python-api/api/precomputed_results` should return 404 with missing-map guidance, not 502. Confirm `/ree` renders markers. These are restart checks, not evidence of scientific validation.

## Phase 1 — Obtain one defensible benchmark

**First action:** Search the [DLR EnMAP L2A archive](https://geoservice.dlr.de/eoc/ogc/stac/v1/collections/ENMAP_HSI_L2A) for `ENMAP01-L2A-DT0000070441_20240424T073011Z_005`. The research paper confirms use of this product; availability to this account has not been verified.

| Search field | Value |
|---|---|
| Acquisition | 24 April 2024, 07:30:11 UTC; processor in paper 01.05.06 |
| Location | Al-Uyaynah carbonatite belt, Fujairah, UAE; 25°25′–25°29′ N, 56°09′–56°13′ E |
| Product | EnMAP Level-2A land surface reflectance, 30 m |
| Published subset | WGS 84 / UTM 40N, EPSG:32640; 265 × 217 pixels, 51.8 km² |
| Published processing | 219 delivered bands, 209 retained. Compare; do not hardcode. |

Source: [Frontiers in Remote Sensing, DOI 10.3389/frsen.2026.2016431](https://www.frontiersin.org/journals/remote-sensing/articles/10.3389/frsen.2026.2016431/full), sections 3.1–3.3 and Table 3. The grid describes a crop, not the full scene. The paper provides a comparison, not independent ground truth for our results.

- [ ] Follow [official access guidance](https://www.enmap.org/data_access/). Register or sign in via [IPS](https://planning.enmap.org/) and check EOWEB permissions if required. Try EOC Geoservice for direct L2A retrieval, EOWEB for archive ordering. Prior Python query hit a certificate-chain error; use a trusted browser or repair the trust chain, never disable TLS verification.
- [ ] If exact ID is absent, search by date and coordinates. Record any replacement processor/version, cloud cover and actual overlap. Do not claim the same acquisition without matching metadata.
- [ ] Save original reflectance GeoTIFF, XML, wavelength/bandwidth metadata, quality masks and acquisition information under proposed `data/raw/<product-id>/`. Record provenance, license, checksums and processing version. Keep restricted files out of public repositories.
- [ ] Check RAM and free disk first. Planning allowance: 16–32 GB RAM and 20–50 GB free disk, not measured requirements. Start on CPU with a small window. GPU optional.

**Exit check:** Raster opens, overlaps the target, has readable georeferencing, usable bands and quality masks. Record actual dimensions, scale, offset, nodata and valid pixel count. If access is blocked, document the exact missing permission; do not invent a substitute scene.

## Phase 2 — Make the analysis use the selected scene

For each change, first reproduce the failure in a small test, implement the fix and rerun it. Suggested tests: `SCI/tests/test_enmap_import.py` and `SCI/tests/test_scene_workflow.py`.

- [ ] `SCI/enmap_data_loader.py`, `SCI/app.py`: read each band's actual wavelength and full width at half maximum, scale and offset. Reject missing metadata for scientific runs instead of silently spacing wavelengths evenly. Apply reflectance scale once. Mask invalid, cloudy, hazy, shadowed and noisy observations. Document exclusions and detector overlap.
- [ ] `frontend/src/pages/WorkflowPage.jsx`, `frontend/src/api/client.js`, `backend/src/server.js`, `SCI/app.py`: connect uploaded product and map selection to a scene ID and georeferenced crop. Replace fixed 2,000-pixel demo window, Ambadungar labels and dummy band counts. Prevent cached maps from another scene appearing as current results.
- [ ] Compare RGB orientation, bounds and spectra at several recorded coordinates against QGIS/EnMAP-Box. Test a point outside the scene, a masked pixel and an invalid product. No full analysis until these checks pass.
- [ ] `SCI/mineral_mapping.py` and `SCI/mineral_exploration_analysis.py`: replace synthetic reference spectra for scientific runs with measured USGS Spectral Library samples resampled to sensor response. Record sample IDs, band masks, algorithm and thresholds. Compare spectral matching, absorption depths and mineral indices before advanced classification.

**Exit check:** A real selected pixel returns the expected location and measured reflectance. Changing the crop changes the data. Missing wavelengths fail clearly. The UI displays the actual product ID and band count.

## Phase 3 — Demonstrate, validate and export

- [ ] Produce true- and false-colour composites, interactive spectra, carbonate, iron oxide, Al-OH/clay and Mg-OH indicators where justified. Show uncertainty, mixed pixels and unclassified areas. Carbonate alone cannot distinguish carbonatite from limestone or marble.
- [ ] Compare with published geological maps and independent field observations. If training a classifier, reserve geographically separate validation areas. Report disagreements, not just attractive matches. If labels are unavailable, call outputs exploratory, not validated.
- [ ] Save outputs under proposed `data/results/<product-id>/<run-id>/` with settings, source ID, map legends and coordinate system. Connect the pre-computed button to the selected run. Existing reader expects PNGs in `data/mineral_mapping_results/` and optional `data/mineral_exploration_report.json`; remove its fixed India attribution before sharing UAE maps.
- [ ] Export georeferenced GeoTIFF layers, GeoJSON targets, CSV coordinates and a PDF explaining methods and limits. Confirm exports reopen in GIS and align with the source scene.

**Demo passes when:** From a clean restart, select Fujairah → draw a region → inspect spectra → run an indicator map → export → reload matching saved results. Record the test evidence. Do not infer underground deposits, ore grade, tonnage or reserves from surface spectra. Suppress assumption-based resource estimates in the demo. Confirmatory claims require sampling, laboratory assays and geological investigation.

## Phase 4 — Expand only after the first scene works

- [ ] Add elevation/terrain checks, Sentinel-2 visual context and ASTER alteration comparisons. Consider magnetic and gravity surveys separately for subsurface interpretation.
- [ ] Check archive coverage for the Semail Ophiolite / Samail Massif in Oman (serpentine, Mg-bearing minerals, mafic and ultramafic rocks), then Hajar Mountains and Dibba (alteration and carbonates). These are candidates, not confirmed downloads.
- [ ] Automate authorized scene discovery, quality screening and retrieval. Build reusable site profiles and reporting templates. Keep the first successful run as a regression benchmark.

## Updated engineering checkpoint — takes precedence over earlier baseline

**Web algorithm update:** `SCI/web_analysis.py` and `frontend/src/analysisMethods.js` expose all six methods, including optional MNF. The first five are on by default. SAM map and match counts share the chosen angle. New runs do not report tonnage. Settings and metrics saved in `summary.json`. Run `python -m unittest -b test_import test_library test_web_analysis` from SCI in the project venv. All 14 tests passed. Browser check on a temporary 16-band fixture: all six produced 12 images, MNF alone produced three including RGB and sample spectra. Real-scene validation, QA masking and real-scene geographic checks are still pending.

Phase 1 acquisition remains open. Phase 2 implementation has started. The first four capabilities have working initial versions, not real-scene validation.

- [x] `SCI/scene_import.py`: local single-product ZIP or georeferenced spectral TIFF from `data/raw/` or `SCI/uploads/`. XML calibration or tagged wavelengths and scale. Fixed 256 × 256 maximum center window. Other upload formats remain storage only.
- [x] Fixed gateway upload directory and JSON forwarding. Live test: multipart ZIP through port 5173 → Refresh → scene selection → preview → pixel spectrum (0.31 at 650 nm). Test files removed.
- [x] `data/splib07a/`: keep all four original USGS ASCII files when moving the project. Kaolinite KGa-1, hematite HS45.3 and calcite WS272 replace synthetic library curves. FWHM-based Gaussian approximation or center interpolation. `SCI/test_import.py` and `SCI/test_library.py`: eight tests passed. Temporary GeoTIFF analysis returned 11 plot outputs; this verifies plumbing only. No geological findings.
- [x] Geographic selection: `SCI/regions.py`, `SCI/test_region.py`. Preview → Draw region on map → select inside gold scene outline → select matching file → configure. Latitude/longitude in Leaflet order. Strict footprint containment and 256 × 256 bounding limit. Pixel centers inside the polygon only. Summary JSON retains polygon, footprint, affine transform, CRS, pixel count and source offsets. The web client sends a window token to reject stale analysis. No GeoTIFF export yet.
- [x] 18 tests passed including `test_region`. Edge browser: projected 16-band fixture, rectangle 2,303 pixels, triangle 1,155 pixels, all six methods, 12 plots. Test data removed. Without a selection the center preview remains the default.
- [x] Initial quality engine: same-grid EnMAP sidecars and ZIPs, NDVI vegetation filter, atmospheric and invalid-band screening. Preview and Results show selected versus usable area, overlapping exclusion reasons and missing masks. All 24 tests passed; browser fixture retained 3,069 of 3,072 pixels across all six methods. Streets and Satellite only. Repository links point to tabish-pro.
- [x] Light workspace: navy header and footer, gold wordmark, Satellite / By Type defaults, non-overlapping map controls, draggable stats drawer, complete searchable country list and high-contrast chart tooltips. Checked in Edge at desktop and narrow widths.
- [ ] Next: validate against an actual EnMAP L2A scene, compare flags and pixel counts with independent GIS software, and evaluate local thresholds. Shared process state remains single-user. Do not use legacy tonnage estimates.
- [ ] In parallel: obtain the Phase 1 scene. Then validate, save scene-specific results, remove unsupported resource estimates and implement GIS/report export.