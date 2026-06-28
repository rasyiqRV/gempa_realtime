"use client";

import dynamic from "next/dynamic";
import type { Earthquake } from "@/types/earthquake";

const EarthquakeMap = dynamic(
  () => import("@/components/EarthquakeMap"),
  {
    ssr: false,
    loading: () => (
      <div className="map-loading">
        <div className="map-loading-spinner" />
        <p>Loading map...</p>
      </div>
    ),
  }
);

export default function MapWrapper({
  earthquakes,
  selectedEarthquake,
  onMarkerClick,
  bufferZones,
}: {
  earthquakes: Earthquake[];
  selectedEarthquake: Earthquake | null;
  onMarkerClick: (eq: Earthquake) => void;
  bufferZones?: any[] | null;
}) {
  return (
    <EarthquakeMap
      earthquakes={earthquakes}
      selectedEarthquake={selectedEarthquake}
      onMarkerClick={onMarkerClick}
      bufferZones={bufferZones}
    />
  );
}

