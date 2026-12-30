import { create } from 'zustand';

const useAnalysisStore = create((set, get) => ({
  // ── Workflow state ──────────────────────────────────────────────────────────
  currentStep: 1,          // 1=Select, 2=Preview, 3=Configure, 4=Analyze, 5=Results
  setStep: step => set({ currentStep: step }),

  // ── Data state ──────────────────────────────────────────────────────────────
  satelliteType: 'enmap',
  setSatelliteType: t => set({ satelliteType: t }),

  dataLoaded: false,
  imageShape: null,
  wavelengthRange: null,
  nBands: null,
  rgbPreview: null,

  setDataLoaded: ({ imageShape, wavelengthRange, nBands, rgbPreview, sceneInfo = null }) =>
    set({ dataLoaded: true, imageShape, wavelengthRange, nBands, rgbPreview, sceneInfo, analysisComplete: false, analysisResults: null, analysisSummary: null }),

  uploadedFile: null,
  setUploadedFile: f => set({ uploadedFile: f }),

  // ── Analysis state ──────────────────────────────────────────────────────────
  analysisRunning: false,
  analysisProgress: 0,
  analysisStep: '',
  analysisComplete: false,
  analysisResults: null,
  analysisSummary: null,

  setAnalysisRunning: v => set({ analysisRunning: v }),
  setProgress: ({ progress, message }) =>
    set({ analysisProgress: progress, analysisStep: message }),
  setAnalysisComplete: ({ results, summary }) =>
    set({ analysisRunning: false, analysisComplete: true, analysisResults: results, analysisSummary: summary }),

  // ── Config state ────────────────────────────────────────────────────────────
  analysisConfig: {
    minerals: ['clay', 'iron_oxide', 'carbonate'],
    samThreshold: 15,
    components: 5,
    runSam: true,
    runIndices: true,
    runMnf: false,
    runPca: true,
    runMf: true,
    runAbsorption: true
  },
  setConfig: patch => set(s => ({ analysisComplete: false, analysisResults: null, analysisSummary: null, analysisConfig: { ...s.analysisConfig, ...patch } })),

  // ── Selected map region (set from Dashboard WorldMap) ────────────────────────
  selectedRegion: null,
  setSelectedRegion: r => set({ selectedRegion: r }),

  // ── Reset ────────────────────────────────────────────────────────────────────
  reset: () => set({
    currentStep: 1,
    dataLoaded: false,
    imageShape: null,
    wavelengthRange: null,
    nBands: null,
    rgbPreview: null,
    uploadedFile: null,
    analysisRunning: false,
    analysisProgress: 0,
    analysisStep: '',
    analysisComplete: false,
    analysisResults: null,
    analysisSummary: null,
    selectedRegion: null
  })
}));

export default useAnalysisStore;
