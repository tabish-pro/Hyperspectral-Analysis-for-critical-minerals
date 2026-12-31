import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Header from './components/Layout/Header';
import Dashboard from './pages/Dashboard';
import WorkflowPage from './pages/WorkflowPage';
import ResultsPage from './pages/ResultsPage';
import AboutPage from './pages/AboutPage';
import ReeDashboard from './pages/ReeDashboard';

export default function App() {
  return (
    <div className="flex flex-col h-full">
      <Header />
      <main className="flex flex-1 overflow-hidden">
        <Routes>
          <Route path="/"         element={<Dashboard />} />
          <Route path="/workflow"  element={<WorkflowPage />} />
          <Route path="/results"   element={<ResultsPage />} />
          <Route path="/ree"       element={<ReeDashboard />} />
          <Route path="/about"     element={<AboutPage />} />
          <Route path="*"          element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="qi-footer">
        <span><strong>QI Lab</strong><span className="hidden sm:inline"> &nbsp; / &nbsp; Hyperspectral mineral exploration</span></span>
        <span>QIHyperX &nbsp; · &nbsp; Research edition</span>
      </footer>
    </div>
  );
}
