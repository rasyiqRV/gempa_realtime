"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Shield,
  Activity,
  MapPin,
  Building2,
  GraduationCap,
  Siren,
  Flame,
  Stethoscope,
  Target,
  Loader2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Radar,
  X,
} from "lucide-react";
import type { Earthquake } from "@/types/earthquake";

// ─── TYPES ──────────────────────────────────────────────────

interface InfrastructurePoint {
  id: number;
  name: string;
  type: string;
  type_label: string;
  lat: number;
  lng: number;
  distance_km: number;
  mmi_zone: string;
}

interface BufferZone {
  mmi: number;
  mmi_roman: string;
  mmi_label: string;
  radius_km: number;
  color: string;
  fill_opacity: number;
  description: string;
  geojson: any;
  infrastructure_at_risk: InfrastructurePoint[];
}

interface SpatialData {
  epicenter: { lat: number; lng: number };
  magnitude: number;
  depth_km: number;
  peak_mmi: number;
  peak_mmi_roman: string;
  peak_mmi_description: string;
  buffer_zones: BufferZone[];
  total_infrastructure_at_risk: number;
  summary: Record<string, number>;
}

// ─── HELPERS ────────────────────────────────────────────────

function getInfraIcon(type: string) {
  switch (type) {
    case "hospital": return <Building2 size={13} />;
    case "school": return <GraduationCap size={13} />;
    case "police": return <Siren size={13} />;
    case "fire_station": return <Flame size={13} />;
    case "clinic": return <Stethoscope size={13} />;
    default: return <MapPin size={13} />;
  }
}

function getInfraColor(type: string): string {
  switch (type) {
    case "hospital": return "#ef4444";
    case "school": return "#f59e0b";
    case "police": return "#3b82f6";
    case "fire_station": return "#f97316";
    case "clinic": return "#10b981";
    default: return "#8b5cf6";
  }
}

// ─── SUBCOMPONENTS ──────────────────────────────────────────

function MMIRingRow({ zone }: { zone: BufferZone }) {
  const [expanded, setExpanded] = useState(false);
  const count = zone.infrastructure_at_risk.length;

  return (
    <div className="mmi-ring-row">
      <button
        className="mmi-ring-header"
        onClick={() => setExpanded(!expanded)}
        style={{ borderLeftColor: zone.color }}
      >
        <div className="mmi-ring-info">
          <span
            className="mmi-badge"
            style={{
              background: zone.color,
              boxShadow: `0 0 12px ${zone.color}66`,
            }}
          >
            {zone.mmi_roman}
          </span>
          <div className="mmi-ring-details">
            <span className="mmi-label">{zone.mmi_label}</span>
            <span className="mmi-radius">{zone.radius_km} km radius</span>
          </div>
        </div>
        <div className="mmi-ring-right">
          <span className="mmi-count" style={{ color: zone.color }}>
            {count}
          </span>
          {count > 0 &&
            (expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
        </div>
      </button>

      {expanded && count > 0 && (
        <div className="mmi-infra-list">
          {zone.infrastructure_at_risk.map((infra) => (
            <div key={infra.id} className="infra-item">
              <div
                className="infra-icon"
                style={{ color: getInfraColor(infra.type) }}
              >
                {getInfraIcon(infra.type)}
              </div>
              <div className="infra-details">
                <span className="infra-name">{infra.name}</span>
                <span className="infra-meta">
                  {infra.type_label} · {infra.distance_km} km from epicenter
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryGrid({ summary }: { summary: Record<string, number> }) {
  const entries = Object.entries(summary);
  if (entries.length === 0) return null;

  return (
    <div className="impact-summary-grid">
      {entries.map(([type, count]) => (
        <div key={type} className="impact-summary-item">
          <div
            className="impact-summary-icon"
            style={{ color: getInfraColor(type) }}
          >
            {getInfraIcon(type)}
          </div>
          <span className="impact-summary-count">{count}</span>
          <span className="impact-summary-label">
            {type.replace(/_/g, " ")}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── MAIN COMPONENT ─────────────────────────────────────────

interface ImpactAnalysisPanelProps {
  earthquake: Earthquake | null;
  onBufferZonesGenerated: (zones: BufferZone[] | null) => void;
  onClose: () => void;
}

export default function ImpactAnalysisPanel({
  earthquake,
  onBufferZonesGenerated,
  onClose,
}: ImpactAnalysisPanelProps) {
  const [data, setData] = useState<SpatialData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  const runAnalysis = useCallback(async () => {
    if (!earthquake) return;

    setLoading(true);
    setError(null);
    setData(null);
    onBufferZonesGenerated(null);

    try {
      // Extract depth as a number from "XX km" string
      const depthNum = parseFloat(earthquake.depth) || 10;

      const params = new URLSearchParams({
        lat: String(earthquake.lat),
        lng: String(earthquake.lng),
        magnitude: String(earthquake.magnitude),
        depth: String(depthNum),
      });

      const res = await fetch(`/api/spatial-analysis?${params}`);
      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(errBody || `API error: ${res.status}`);
      }

      const result: SpatialData = await res.json();
      setData(result);
      onBufferZonesGenerated(result.buffer_zones);
    } catch (err) {
      console.error("[ImpactAnalysis] Error:", err);
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [earthquake, onBufferZonesGenerated]);

  // Reset when earthquake changes
  useEffect(() => {
    setData(null);
    setError(null);
    setIsVisible(false);
    onBufferZonesGenerated(null);
  }, [earthquake?.id, onBufferZonesGenerated]);

  // Animate visibility
  useEffect(() => {
    if (data) {
      const timer = setTimeout(() => setIsVisible(true), 50);
      return () => clearTimeout(timer);
    } else {
      setIsVisible(false);
    }
  }, [data]);

  const handleClose = useCallback(() => {
    setIsVisible(false);
    onBufferZonesGenerated(null);
    setTimeout(() => {
      setData(null);
      onClose();
    }, 200);
  }, [onClose, onBufferZonesGenerated]);

  if (!earthquake) return null;

  // ── Trigger Button (shown in TacticalIntelPanel area) ─────
  if (!data && !loading && !error) {
    return (
      <div className="impact-trigger-container">
        <button className="impact-trigger-btn" onClick={runAnalysis}>
          <Radar size={16} className="impact-trigger-icon" />
          <span>RUN SPATIAL ANALYSIS</span>
          <div className="impact-trigger-glow" />
        </button>
      </div>
    );
  }

  // ── Loading State ─────────────────────────────────────────
  if (loading) {
    return (
      <div className="impact-panel-loading">
        <div className="impact-loading-content">
          <Loader2 size={24} className="animate-spin" />
          <div className="impact-loading-text">
            <span className="impact-loading-title">
              COMPUTING IMPACT ZONES...
            </span>
            <span className="impact-loading-sub">
              Querying infrastructure databases
            </span>
          </div>
        </div>
        <div className="impact-loading-bar">
          <div className="impact-loading-fill" />
        </div>
      </div>
    );
  }

  // ── Error State ───────────────────────────────────────────
  if (error) {
    return (
      <div className="impact-panel-error">
        <AlertTriangle size={16} />
        <span>ANALYSIS FAILED: {error}</span>
        <button onClick={runAnalysis} className="impact-retry-btn">
          RETRY
        </button>
      </div>
    );
  }

  if (!data) return null;

  // ── Results Panel ─────────────────────────────────────────
  return (
    <div className={`impact-panel ${isVisible ? "impact-panel-visible" : ""}`}>
      {/* Scanline */}
      <div className="scanline-overlay" style={{ opacity: 0.03 }} />

      {/* Close */}
      <button className="impact-close" onClick={handleClose}>
        <X size={16} />
      </button>

      {/* Header */}
      <div className="impact-header">
        <div className="impact-header-badge">
          <Shield size={13} />
          <span>IMPACT ASSESSMENT</span>
        </div>
        <h3 className="impact-title">SPATIAL ANALYSIS REPORT</h3>
        <div className="impact-header-line" />
      </div>

      {/* Peak MMI Display */}
      <div className="impact-mmi-hero">
        <div className="impact-mmi-circle">
          <span className="impact-mmi-value">{data.peak_mmi_roman}</span>
          <span className="impact-mmi-sub">MMI</span>
        </div>
        <div className="impact-mmi-info">
          <span className="impact-mmi-label">{data.peak_mmi_description}</span>
          <span className="impact-mmi-detail">
            Peak intensity at epicenter
          </span>
        </div>
      </div>

      {/* Total at risk */}
      <div className="impact-total-bar">
        <Target size={14} />
        <span className="impact-total-count">
          {data.total_infrastructure_at_risk}
        </span>
        <span className="impact-total-label">
          critical facilities in hazard zones
        </span>
      </div>

      {/* Summary Grid */}
      <SummaryGrid summary={data.summary} />

      {/* MMI Zone Breakdown */}
      <div className="impact-zones-section">
        <div className="impact-section-label">
          <Activity size={12} />
          <span>CONCENTRIC IMPACT ZONES</span>
        </div>
        <div className="impact-zones-list">
          {data.buffer_zones.map((zone) => (
            <MMIRingRow key={zone.mmi} zone={zone} />
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="impact-footer">
        <span className="impact-footer-text">
          Data: OpenStreetMap · Analysis: Turf.js · Model: Worden et al. (2012)
        </span>
      </div>
    </div>
  );
}
