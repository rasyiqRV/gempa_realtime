"use client";

import { AlertTriangle, ChevronDown, MapPin, Clock, Layers } from "lucide-react";
import type { Earthquake } from "@/types/earthquake";

interface SidebarProps {
  earthquakes: Earthquake[];
  selectedId: string | null;
  onSelect: (eq: Earthquake) => void;
  isOpen: boolean;
  onToggle: () => void;
}

function getMagnitudeColor(mag: number): string {
  if (mag >= 6.0) return "var(--color-danger)";
  if (mag >= 5.5) return "var(--color-warning-hot)";
  return "var(--color-warning)";
}

function getMagnitudeClass(mag: number): string {
  if (mag >= 6.0) return "mag-critical";
  if (mag >= 5.5) return "mag-high";
  return "mag-moderate";
}

export default function EarthquakeSidebar({
  earthquakes,
  selectedId,
  onSelect,
  isOpen,
  onToggle,
}: SidebarProps) {
  return (
    <>
      {/* Mobile toggle button */}
      <button className="sidebar-toggle" onClick={onToggle} aria-label="Toggle sidebar">
        <Layers size={20} />
        <span className="sidebar-toggle-count">{earthquakes.length}</span>
      </button>

      {/* Overlay for mobile */}
      {isOpen && <div className="sidebar-overlay" onClick={onToggle} />}

      <aside className={`sidebar ${isOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-header">
          <div className="sidebar-title-row">
            <h2 className="sidebar-title">Recent Earthquakes</h2>
            <button className="sidebar-close" onClick={onToggle}>
              <ChevronDown size={20} />
            </button>
          </div>
          <p className="sidebar-count">{earthquakes.length} events recorded</p>
        </div>

        <div className="sidebar-list">
          {earthquakes.map((eq) => (
            <button
              key={eq.id}
              className={`eq-card ${selectedId === eq.id ? "eq-card-selected" : ""} ${getMagnitudeClass(eq.magnitude)}`}
              onClick={() => onSelect(eq)}
              style={
                {
                  "--card-accent": getMagnitudeColor(eq.magnitude),
                } as React.CSSProperties
              }
            >
              <div className="eq-card-top">
                <div
                  className="eq-mag-badge"
                  style={{ background: getMagnitudeColor(eq.magnitude) }}
                >
                  <span className="eq-mag-value">{eq.magnitude.toFixed(1)}</span>
                  <span className="eq-mag-label">MAG</span>
                </div>

                <div className="eq-info">
                  <h3 className="eq-location">{eq.location}</h3>
                  <div className="eq-meta">
                    <span className="eq-meta-item">
                      <Clock size={12} />
                      {eq.date} · {eq.time}
                    </span>
                    <span className="eq-meta-item">
                      <MapPin size={12} />
                      Depth: {eq.depth}
                    </span>
                  </div>
                </div>

                {eq.magnitude >= 5.5 && (
                  <AlertTriangle
                    className="eq-warning-icon"
                    size={18}
                    color="var(--color-danger)"
                  />
                )}
              </div>

              {(eq.tsunami === "1" || eq.tsunami === "UNKNOWN" || (eq.tsunami !== "0" && eq.tsunami !== "Tidak berpotensi tsunami")) && (
                <div className={`eq-tsunami-warning ${eq.tsunami === "UNKNOWN" ? "text-amber-500" : ""}`}>
                  <AlertTriangle size={14} />
                  <span>
                    {eq.tsunami === "1" || eq.tsunami.toLowerCase().includes("berpotensi tsunami")
                      ? "TSUNAMI THREAT: CONFIRMED"
                      : eq.tsunami === "UNKNOWN"
                      ? "TSUNAMI DATA: UNKNOWN"
                      : eq.tsunami}
                  </span>
                </div>
              )}
            </button>
          ))}
        </div>
      </aside>
    </>
  );
}
