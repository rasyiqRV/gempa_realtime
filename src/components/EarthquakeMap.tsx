"use client";

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  GeoJSON,
  useMap,
} from "react-leaflet";
import type { Earthquake } from "@/types/earthquake";
import "leaflet/dist/leaflet.css";

// Indonesia center
const INDONESIA_CENTER: [number, number] = [-0.789, 113.921];
const DEFAULT_ZOOM = 5;

interface BufferZoneData {
  mmi: number;
  mmi_roman: string;
  mmi_label: string;
  radius_km: number;
  color: string;
  fill_opacity: number;
  geojson: any;
}

interface MapProps {
  earthquakes: Earthquake[];
  selectedEarthquake: Earthquake | null;
  onMarkerClick: (eq: Earthquake) => void;
  bufferZones?: BufferZoneData[] | null;
}

function getMarkerColor(mag: number): string {
  if (mag >= 6.0) return "#ef4444";
  if (mag >= 5.5) return "#f97316";
  return "#eab308";
}

function getMarkerRadius(mag: number): number {
  return Math.max(8, mag * 2.5);
}

function EarthquakeMarkers({
  earthquakes,
  selectedId,
  onMarkerClick,
}: {
  earthquakes: Earthquake[];
  selectedId: string | null;
  onMarkerClick: (eq: Earthquake) => void;
}) {
  return (
    <>
      {earthquakes.map((eq) => {
        const isSelected = eq.id === selectedId;
        const color = getMarkerColor(eq.magnitude);
        
        return (
          <CircleMarker
            key={eq.id}
            center={[eq.lat, eq.lng]}
            radius={getMarkerRadius(eq.magnitude)}
            pathOptions={{
              color: color,
              fillColor: color,
              fillOpacity: isSelected ? 0.8 : 0.4,
              weight: isSelected ? 4 : 2,
              opacity: isSelected ? 1 : 0.8,
              className: `clean-pulse-marker ${isSelected ? 'marker-selected' : ''}`
            }}
            eventHandlers={{
              click: () => onMarkerClick(eq),
            }}
          />
        );
      })}
    </>
  );
}

function BufferZoneLayers({ zones }: { zones: BufferZoneData[] }) {
  // Render from outermost (lowest MMI) to innermost (highest MMI)
  // so inner zones render on top
  const reversed = [...zones].reverse();

  return (
    <>
      {reversed.map((zone) => (
        <GeoJSON
          key={`buffer-${zone.mmi}-${JSON.stringify(zone.geojson?.geometry?.coordinates?.[0]?.[0] ?? zone.mmi)}`}
          data={zone.geojson}
          style={{
            color: zone.color,
            weight: 2,
            opacity: 0.7,
            fillColor: zone.color,
            fillOpacity: zone.fill_opacity,
            dashArray: zone.mmi >= 8 ? "" : "6 4",
          }}
          onEachFeature={(_feature, layer) => {
            layer.bindTooltip(
              `<div style="font-family:monospace;font-size:11px;">
                <strong>MMI ${zone.mmi_roman}</strong> — ${zone.mmi_label}<br/>
                Radius: ${zone.radius_km} km
              </div>`,
              { sticky: true, className: "buffer-tooltip" }
            );
          }}
        />
      ))}
    </>
  );
}

function MapController({
  selectedEarthquake,
}: {
  selectedEarthquake: Earthquake | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (selectedEarthquake) {
      // Dramatic satellite lock-on: slow flyTo with high zoom
      map.flyTo([selectedEarthquake.lat, selectedEarthquake.lng], 9, {
        duration: 2.5,
        easeLinearity: 0.15,
      });
    }
  }, [selectedEarthquake, map]);

  return null;
}

export default function EarthquakeMap({
  earthquakes,
  selectedEarthquake,
  onMarkerClick,
  bufferZones,
}: MapProps) {
  return (
    <div className="map-wrapper">
      <MapContainer
        center={INDONESIA_CENTER}
        zoom={DEFAULT_ZOOM}
        className="map-container"
        zoomControl={false}
        attributionControl={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://carto.com/">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />
        {/* Buffer zones rendered below markers */}
        {bufferZones && bufferZones.length > 0 && (
          <BufferZoneLayers zones={bufferZones} />
        )}
        <EarthquakeMarkers
          earthquakes={earthquakes}
          selectedId={selectedEarthquake?.id ?? null}
          onMarkerClick={onMarkerClick}
        />
        <MapController selectedEarthquake={selectedEarthquake} />
      </MapContainer>

      {/* Map overlay gradients */}
      <div className="map-overlay-top" />
      <div className="map-overlay-left" />

      {/* Tactical HUD corner brackets */}
      <div className="hud-corner hud-corner-tl" />
      <div className="hud-corner hud-corner-tr" />
      <div className="hud-corner hud-corner-bl" />
      <div className="hud-corner hud-corner-br" />
    </div>
  );
}
