"use client";

import { Activity, Radio, RefreshCw } from "lucide-react";

interface HeaderProps {
  lastUpdated: Date | null;
  earthquakeCount: number;
  onRefresh: () => void;
  loading: boolean;
}

export default function Header({
  lastUpdated,
  earthquakeCount,
  onRefresh,
  loading,
}: HeaderProps) {
  return (
    <header className="header">
      <div className="header-left">
        <div className="header-logo">
          <Activity className="header-icon" />
          <div>
            <h1 className="header-title">Indonesia Earthquake Monitor</h1>
            <p className="header-subtitle">
              Real-time seismic activity · BMKG Data
            </p>
          </div>
        </div>
      </div>

      <div className="header-right">
        <div className="header-stats">
          <div className="stat-badge">
            <Radio className="stat-icon" />
            <span>{earthquakeCount} Events</span>
          </div>

          <div className="live-badge">
            <span className="live-dot" />
            <span>LIVE</span>
          </div>
        </div>

        <div className="header-meta">
          {lastUpdated && (
            <span className="last-updated">
              Last updated: {lastUpdated.toLocaleTimeString("id-ID")}
            </span>
          )}
          <button
            onClick={onRefresh}
            className="refresh-btn"
            disabled={loading}
            title="Refresh data"
          >
            <RefreshCw
              className={`refresh-icon ${loading ? "spinning" : ""}`}
            />
          </button>
        </div>
      </div>
    </header>
  );
}
