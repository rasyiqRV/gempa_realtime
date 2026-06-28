"use client";

import { useState, useCallback } from "react";
import Header from "@/components/Header";
import EarthquakeSidebar from "@/components/EarthquakeSidebar";
import MapWrapper from "@/components/MapWrapper";
import TacticalIntelPanel from "@/components/TacticalIntelPanel";

import TacticalTimeFilter from "@/components/TacticalTimeFilter";
import ImpactAnalysisPanel from "@/components/ImpactAnalysisPanel";
import NewsNarrativePanel from "@/components/NewsNarrativePanel";
import { useEarthquakes } from "@/hooks/useEarthquakes";
import type { Earthquake } from "@/types/earthquake";
import { AlertCircle, Loader2 } from "lucide-react";

export default function Home() {
  const { earthquakes, loading, error, lastUpdated, refetch } =
    useEarthquakes();
  const [selectedEarthquake, setSelectedEarthquake] =
    useState<Earthquake | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Buffer zone state for map rendering
  const [bufferZones, setBufferZones] = useState<any[] | null>(null);

  const handleSelectEarthquake = useCallback((eq: Earthquake) => {
    setSelectedEarthquake(eq);
    setSidebarOpen(false);
    setBufferZones(null); // Reset buffer zones when selecting new earthquake
  }, []);

  const handleClosePanel = useCallback(() => {
    setSelectedEarthquake(null);
    setBufferZones(null);
  }, []);

  const handleBufferZonesGenerated = useCallback((zones: any[] | null) => {
    setBufferZones(zones);
  }, []);

  const [historicalData, setHistoricalData] = useState<Earthquake[] | null>(null);
  const [isHistoricalLoading, setIsHistoricalLoading] = useState(false);

  const activeEarthquakes = historicalData || earthquakes;

  if (loading && earthquakes.length === 0) {
    return (
      <div className="loading-screen">
        <div className="loading-content">
          <Loader2 className="loading-spinner" size={48} />
          <h2 className="loading-title">Loading Seismic Data</h2>
          <p className="loading-subtitle">
            Fetching latest earthquake data from BMKG...
          </p>
        </div>
      </div>
    );
  }

  if (error && earthquakes.length === 0) {
    return (
      <div className="error-screen">
        <div className="error-content">
          <AlertCircle className="error-icon" size={48} />
          <h2 className="error-title">Connection Error</h2>
          <p className="error-subtitle">{error}</p>
          <button onClick={refetch} className="error-retry-btn">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (isHistoricalLoading) {
    return (
      <div className="loading-screen">
        <div className="loading-content">
          <Loader2 className="loading-spinner" size={48} />
          <h2 className="loading-title text-amber-500">ACCESSING ARCHIVAL SEISMIC DATA...</h2>
          <p className="loading-subtitle">
            Querying USGS Historical Database...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <Header
        lastUpdated={lastUpdated}
        earthquakeCount={earthquakes.length}
        onRefresh={refetch}
        loading={loading}
      />
      <main className="dashboard-main">
        <EarthquakeSidebar
          earthquakes={activeEarthquakes}
          selectedId={selectedEarthquake?.id ?? null}
          onSelect={handleSelectEarthquake}
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen(!sidebarOpen)}
        />
        <MapWrapper
          earthquakes={activeEarthquakes}
          selectedEarthquake={selectedEarthquake}
          onMarkerClick={handleSelectEarthquake}
          bufferZones={bufferZones}
        />
        <TacticalIntelPanel
          earthquake={selectedEarthquake}
          onClose={handleClosePanel}
        />
        {/* Spatial Analysis Panel — triggered via button */}
        <ImpactAnalysisPanel
          earthquake={selectedEarthquake}
          onBufferZonesGenerated={handleBufferZonesGenerated}
          onClose={() => setBufferZones(null)}
        />
        {/* AI News Narrative — Groq/LLaMA powered */}
        <NewsNarrativePanel earthquake={selectedEarthquake} />

        <TacticalTimeFilter 
          isLoading={isHistoricalLoading}
          onFetchStart={() => setIsHistoricalLoading(true)}
          onFetchComplete={(data) => {
             setHistoricalData(data);
             setIsHistoricalLoading(false);
          }}
          onReset={() => {
             setHistoricalData(null);
             setIsHistoricalLoading(false);
          }}
        />
      </main>
    </div>
  );
}

