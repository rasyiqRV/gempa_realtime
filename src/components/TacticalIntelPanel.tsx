"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  X,
  AlertTriangle,
  Crosshair,
  Waves,
  Timer,
  MapPin,
  Activity,
  Shield,
  Radio,
  TriangleAlert,
  Loader2,
  Skull,
  History,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { Earthquake } from "@/types/earthquake";

// ─── HOOKS ───────────────────────────────────────────────

function useTypewriter(text: string, speed: number = 30, startDelay: number = 0) {
  const [displayed, setDisplayed] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    setDisplayed("");
    setDone(false);
    if (!text) return;

    let i = 0;
    let timeout: NodeJS.Timeout;

    const startTimeout = setTimeout(() => {
      const tick = () => {
        if (i < text.length) {
          setDisplayed(text.slice(0, i + 1));
          i++;
          timeout = setTimeout(tick, speed);
        } else {
          setDone(true);
        }
      };
      tick();
    }, startDelay);

    return () => {
      clearTimeout(startTimeout);
      clearTimeout(timeout);
    };
  }, [text, speed, startDelay]);

  return { displayed, done };
}

function useHexDecode(finalValue: string, duration: number = 800, startDelay: number = 0) {
  const [display, setDisplay] = useState("");
  const [settled, setSettled] = useState(false);
  const chars = "0123456789ABCDEF";

  useEffect(() => {
    setSettled(false);
    setDisplay("");
    if (!finalValue) return;

    const len = finalValue.length;
    let frame = 0;
    const totalFrames = Math.floor(duration / 30);
    let raf: number;

    const startTimeout = setTimeout(() => {
      const animate = () => {
        const progress = frame / totalFrames;
        let result = "";
        for (let i = 0; i < len; i++) {
          if (i / len < progress) {
            result += finalValue[i];
          } else {
            result += chars[Math.floor(Math.random() * chars.length)];
          }
        }
        setDisplay(result);
        frame++;
        if (frame <= totalFrames) {
          raf = requestAnimationFrame(animate);
        } else {
          setDisplay(finalValue);
          setSettled(true);
        }
      };
      animate();
    }, startDelay);

    return () => {
      clearTimeout(startTimeout);
      cancelAnimationFrame(raf);
    };
  }, [finalValue, duration, startDelay]);

  return { display, settled };
}

function useRandomTelemetry() {
  const [values, setValues] = useState({ freq: 0, amp: 0, sig: 0 });

  useEffect(() => {
    const interval = setInterval(() => {
      setValues({
        freq: Math.random() * 100,
        amp: Math.random() * 50 + 20,
        sig: Math.random() * 100,
      });
    }, 150);
    return () => clearInterval(interval);
  }, []);

  return values;
}

// ─── OSINT COMPONENT ──────────────────────────────────────

interface OsintNews {
  title: string;
  source: string;
  publishedAt: string;
  url: string;
}

interface OsintVideo {
  id: string;
  title: string;
  channel: string;
}

interface OsintData {
  news: OsintNews[];
  videos: OsintVideo[];
  tsunamiNews: OsintNews[];
}

function OsintFeed({ location }: { location: string }) {
  const [data, setData] = useState<OsintData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(false);

    // Clean location string slightly for better search (e.g. removing "Pusat gempa berada di laut")
    const cleanLocation = location.replace(/Pusat gempa berada di (laut|darat)\s*/i, "").split(",")[0];

    fetch(`/api/osint?location=${encodeURIComponent(cleanLocation)}`)
      .then((res) => {
        if (!res.ok) throw new Error("OSINT API Error");
        return res.json();
      })
      .then((json) => {
        if (isMounted) {
          setData(json);
          setLoading(false);
          if ((!json.news || json.news.length === 0) && (!json.videos || json.videos.length === 0)) {
            setError(true);
          }
        }
      })
      .catch(() => {
        if (isMounted) {
          setError(true);
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [location]);

  if (loading) {
    return (
      <div className="mt-3 font-mono text-xs text-amber-500/80 animate-pulse bg-amber-950/20 p-2 border border-amber-500/30">
        SCANNING GLOBAL NETWORKS...<span className="cursor-blink">█</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mt-3 font-mono text-xs text-red-500 bg-red-950/30 p-2 border border-red-500/50">
        [ ERR: SATELLITE LINK LOST - NO RECENT INTEL AVAILABLE ]
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-col gap-3 font-mono">
      {/* News Section */}
      {data.news?.length > 0 && (
        <div className="flex flex-col gap-2">
          {data.news.map((item, i) => (
            <a
              key={i}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block bg-black/60 border border-green-500/30 hover:border-green-400 p-2 transition-colors relative group"
              style={{ boxShadow: "inset 0 0 10px rgba(34, 197, 94, 0.05)" }}
            >
              <div className="absolute top-0 left-0 w-1 h-full bg-green-500/50 group-hover:bg-green-400"></div>
              <h4 className="text-green-400 text-xs mb-1 truncate pl-2">{item.title}</h4>
              <div className="flex justify-between text-[10px] text-green-600/70 pl-2">
                <span>{item.source}</span>
                <span>{new Date(item.publishedAt).toLocaleDateString()}</span>
              </div>
            </a>
          ))}
        </div>
      )}

      {/* Videos Section */}
      {data.videos?.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 mt-1 custom-scrollbar">
          {data.videos.map((video) => (
            <div key={video.id} className="relative w-48 flex-shrink-0 bg-black/80 p-1 border border-amber-500/20 group">
              {/* Tactical Targeting Brackets */}
              <div className="absolute top-0 left-0 w-2 h-2 border-t-2 border-l-2 border-amber-500/70 group-hover:border-amber-400 transition-colors"></div>
              <div className="absolute top-0 right-0 w-2 h-2 border-t-2 border-r-2 border-amber-500/70 group-hover:border-amber-400 transition-colors"></div>
              <div className="absolute bottom-0 left-0 w-2 h-2 border-b-2 border-l-2 border-amber-500/70 group-hover:border-amber-400 transition-colors"></div>
              <div className="absolute bottom-0 right-0 w-2 h-2 border-b-2 border-r-2 border-amber-500/70 group-hover:border-amber-400 transition-colors"></div>

              <div className="aspect-video w-full bg-black/40">
                <iframe
                  className="w-full h-full opacity-80 group-hover:opacity-100 transition-opacity"
                  src={`https://www.youtube.com/embed/${video.id}`}
                  title={video.title}
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── MARINE THREAT INTEL // TSUNAMI REPORTS ── */}
      <div className="mt-2">
        {/* Section Header */}
        <div
          className="flex items-center gap-2 text-[10px] font-mono font-bold text-red-400 uppercase tracking-widest mb-2 pb-1"
          style={{ borderBottom: "1px solid rgba(239,68,68,0.3)" }}
        >
          <Waves size={11} className="text-red-500 animate-pulse" />
          <span>[ MARINE THREAT INTEL // TSUNAMI REPORTS ]</span>
        </div>

        {data.tsunamiNews && data.tsunamiNews.length > 0 ? (
          <div className="flex flex-col gap-2">
            {data.tsunamiNews.map((item, i) => (
              <a
                key={i}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block bg-red-950/20 border border-red-500/50 hover:border-red-400 p-2 transition-all relative group"
                style={{
                  boxShadow:
                    "0 0 15px rgba(239,68,68,0.15), inset 0 0 12px rgba(239,68,68,0.05)",
                }}
              >
                {/* Left danger stripe */}
                <div className="absolute top-0 left-0 w-1 h-full bg-red-500/70 group-hover:bg-red-400 transition-colors" />
                {/* Title row with warning icon */}
                <div className="flex items-start gap-1.5 pl-2 mb-1">
                  <TriangleAlert
                    size={11}
                    className="text-red-500 mt-0.5 flex-shrink-0 animate-pulse"
                  />
                  <h4 className="text-red-300 text-xs leading-tight line-clamp-2 font-mono group-hover:text-red-200 transition-colors">
                    {item.title}
                  </h4>
                </div>
                {/* Meta row */}
                <div className="flex justify-between text-[10px] text-red-600/70 pl-2 font-mono">
                  <span className="uppercase tracking-wide">{item.source}</span>
                  <span>{new Date(item.publishedAt).toLocaleDateString()}</span>
                </div>
              </a>
            ))}
          </div>
        ) : (
          /* Clear / No Threat State */
          <div
            className="flex items-center gap-2 p-2 font-mono text-[11px] font-bold tracking-widest"
            style={{
              color: "rgba(34,211,170,0.9)",
              border: "1px solid rgba(34,211,170,0.25)",
              background: "rgba(34,211,170,0.04)",
              textShadow: "0 0 12px rgba(34,211,170,0.6)",
              boxShadow: "0 0 10px rgba(34,211,170,0.08)",
            }}
          >
            <Waves size={12} className="flex-shrink-0" />
            <span>[ CLEAR: NO ANOMALOUS MARINE ACTIVITY REPORTED ]</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── SUBCOMPONENTS ───────────────────────────────────────

function TelemetryBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="telemetry-bar">
      <span className="telemetry-label">{label}</span>
      <div className="telemetry-track">
        <div
          className="telemetry-fill"
          style={{ width: `${value}%`, background: color }}
        />
      </div>
      <span className="telemetry-value">{value.toFixed(1)}%</span>
    </div>
  );
}

function RotatingCrosshair() {
  return (
    <svg
      className="rotating-crosshair"
      viewBox="0 0 100 100"
      width="60"
      height="60"
    >
      <circle
        cx="50"
        cy="50"
        r="40"
        fill="none"
        stroke="rgba(239,68,68,0.3)"
        strokeWidth="1"
        strokeDasharray="8 4"
      />
      <circle
        cx="50"
        cy="50"
        r="28"
        fill="none"
        stroke="rgba(239,68,68,0.5)"
        strokeWidth="0.8"
      />
      <line x1="50" y1="5" x2="50" y2="25" stroke="rgba(239,68,68,0.6)" strokeWidth="1" />
      <line x1="50" y1="75" x2="50" y2="95" stroke="rgba(239,68,68,0.6)" strokeWidth="1" />
      <line x1="5" y1="50" x2="25" y2="50" stroke="rgba(239,68,68,0.6)" strokeWidth="1" />
      <line x1="75" y1="50" x2="95" y2="50" stroke="rgba(239,68,68,0.6)" strokeWidth="1" />
      <circle cx="50" cy="50" r="3" fill="#ef4444" opacity="0.8" />
    </svg>
  );
}

function SeismicWaveform() {
  const [points, setPoints] = useState<string>("");

  useEffect(() => {
    const interval = setInterval(() => {
      const pts: string[] = [];
      for (let x = 0; x < 120; x += 2) {
        const y = 20 + Math.sin(x * 0.15 + Date.now() * 0.005) * 12 +
          (Math.random() - 0.5) * 6;
        pts.push(`${x},${y}`);
      }
      setPoints(pts.join(" "));
    }, 60);
    return () => clearInterval(interval);
  }, []);

  return (
    <svg className="seismic-waveform" viewBox="0 0 120 40" preserveAspectRatio="none">
      <polyline
        points={points}
        fill="none"
        stroke="#ef4444"
        strokeWidth="1.5"
        opacity="0.7"
      />
      <polyline
        points={points}
        fill="none"
        stroke="#ef4444"
        strokeWidth="0.5"
        opacity="0.3"
        transform="translate(0, 2)"
      />
    </svg>
  );
}

// ─── MAIN COMPONENT ──────────────────────────────────────

// ─── TSUNAMI HISTORY SECTION ────────────────────────────────

interface TsunamiHistoryEvent {
  id: number;
  date: string;
  year: number;
  location: string;
  country: string;
  magnitude: number | null;
  max_wave_height_m: number | null;
  deaths: number | null;
  damage_million_usd: number | null;
  houses_destroyed: number | null;
  cause: string;
  validity: string;
}

interface TsunamiHistoryData {
  total_events: number;
  total_deaths: number;
  highest_wave_m: number;
  deadliest_event: TsunamiHistoryEvent | null;
  events: TsunamiHistoryEvent[];
  by_decade: Record<string, number>;
  source: string;
}

function TsunamiHistorySection({ lat, lng, onDataLoaded }: { lat: number; lng: number; onDataLoaded?: (data: TsunamiHistoryData | null) => void }) {
  const [data, setData] = useState<TsunamiHistoryData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const fetchedRef = useRef<string | null>(null);

  useEffect(() => {
    const key = `${lat.toFixed(1)}_${lng.toFixed(1)}`;
    if (fetchedRef.current === key) return;
    fetchedRef.current = key;

    setLoading(true);
    setError(null);

    fetch(`/api/tsunami-history?lat=${lat}&lng=${lng}&radius=4`)
      .then((res) => {
        if (!res.ok) throw new Error(`Status ${res.status}`);
        return res.json();
      })
      .then((result) => {
        setData(result);
        setLoading(false);
        onDataLoaded?.(result);
      })
      .catch((err) => {
        console.error("[TsunamiHistory] Fetch error:", err);
        setError(err.message);
        setLoading(false);
      });
  }, [lat, lng]);

  if (loading) {
    return (
      <div className="tsunami-history-section">
        <div className="tactical-section-label">
          <History size={12} />
          <span>HISTORICAL TSUNAMI INTEL</span>
        </div>
        <div className="tsunami-history-loading">
          <Loader2 size={14} className="animate-spin" />
          <span>QUERYING NOAA DATABASE...</span>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="tsunami-history-section">
        <div className="tactical-section-label">
          <History size={12} />
          <span>HISTORICAL TSUNAMI INTEL</span>
        </div>
        <div className="tsunami-history-empty">
          {error ? `DATABASE ERROR: ${error}` : "NO DATA AVAILABLE"}
        </div>
      </div>
    );
  }

  if (data.total_events === 0) {
    return (
      <div className="tsunami-history-section">
        <div className="tactical-section-label">
          <History size={12} />
          <span>HISTORICAL TSUNAMI INTEL</span>
        </div>
        <div className="tsunami-history-clear">
          <Shield size={14} />
          <span>NO HISTORICAL TSUNAMIS RECORDED IN THIS REGION (NOAA/NCEI)</span>
        </div>
      </div>
    );
  }

  const deadliest = data.deadliest_event;

  return (
    <div className="tsunami-history-section">
      <div className="tactical-section-label">
        <History size={12} />
        <span>HISTORICAL TSUNAMI INTEL // NOAA/NCEI</span>
      </div>

      {/* Summary stats */}
      <div className="tsunami-stats-grid">
        <div className="tsunami-stat-item">
          <span className="tsunami-stat-value tsunami-stat-danger">{data.total_events}</span>
          <span className="tsunami-stat-label">EVENTS<br/>RECORDED</span>
        </div>
        <div className="tsunami-stat-item">
          <span className="tsunami-stat-value">{data.total_deaths > 0 ? data.total_deaths.toLocaleString() : "0"}</span>
          <span className="tsunami-stat-label">TOTAL<br/>FATALITIES</span>
        </div>
        <div className="tsunami-stat-item">
          <span className="tsunami-stat-value">{data.highest_wave_m > 0 ? `${data.highest_wave_m}m` : "N/A"}</span>
          <span className="tsunami-stat-label">HIGHEST<br/>WAVE</span>
        </div>
      </div>

      {/* Deadliest event highlight */}
      {deadliest && (deadliest.deaths || 0) > 0 && (
        <div className="tsunami-deadliest">
          <div className="tsunami-deadliest-header">
            <Skull size={12} />
            <span>DEADLIEST EVENT IN REGION</span>
          </div>
          <div className="tsunami-deadliest-body">
            <span className="tsunami-deadliest-year">{deadliest.date}</span>
            <span className="tsunami-deadliest-location">{deadliest.location}</span>
            <div className="tsunami-deadliest-stats">
              {deadliest.magnitude && (
                <span>M{deadliest.magnitude}</span>
              )}
              {deadliest.deaths && (
                <span className="tsunami-stat-danger">☠ {deadliest.deaths.toLocaleString()} deaths</span>
              )}
              {deadliest.max_wave_height_m && (
                <span>🌊 {deadliest.max_wave_height_m}m wave</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Expandable event list */}
      <div
        className="tsunami-expand-btn"
        onClick={() => setExpanded(!expanded)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setExpanded(!expanded); }}
      >
        <span>{expanded ? "HIDE" : "SHOW"} {data.events.length} EVENTS</span>
        {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      </div>

      {expanded && (
        <div className="tsunami-events-list">
          {data.events.map((event) => (
            <div key={event.id} className="tsunami-event-row">
              <span className="tsunami-event-date">{event.date}</span>
              <span className="tsunami-event-location">{event.location}</span>
              <div className="tsunami-event-meta">
                {event.magnitude && <span>M{event.magnitude}</span>}
                {event.max_wave_height_m && <span>🌊{event.max_wave_height_m}m</span>}
                {event.deaths ? <span className="tsunami-stat-danger">☠{event.deaths.toLocaleString()}</span> : null}
                <span className="tsunami-event-cause">{event.cause}</span>
              </div>
            </div>
          ))}
          <div className="tsunami-source">
            Source: {data.source}
          </div>
        </div>
      )}
    </div>
  );
}

interface TacticalIntelPanelProps {
  earthquake: Earthquake | null;
  onClose: () => void;
}

export default function TacticalIntelPanel({
  earthquake,
  onClose,
}: TacticalIntelPanelProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [showContent, setShowContent] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const [noaaTsunamiData, setNoaaTsunamiData] = useState<TsunamiHistoryData | null>(null);

  const telemetry = useRandomTelemetry();

  // Animate open
  useEffect(() => {
    if (earthquake) {
      setIsVisible(true);
      const timer = setTimeout(() => setShowContent(true), 300);
      return () => clearTimeout(timer);
    } else {
      setShowContent(false);
      const timer = setTimeout(() => setIsVisible(false), 300);
      return () => clearTimeout(timer);
    }
  }, [earthquake]);

  // Typewriter hooks — always called, only produce output when earthquake exists
  const headerText = useTypewriter(
    earthquake ? "SEISMIC INTEL REPORT" : "",
    40,
    200
  );
  const locationText = useTypewriter(
    earthquake ? earthquake.location : "",
    25,
    600
  );
  const magDecode = useHexDecode(
    earthquake ? `M ${earthquake.magnitude.toFixed(1)}` : "",
    1000,
    400
  );
  const depthDecode = useHexDecode(
    earthquake ? earthquake.depth : "",
    800,
    700
  );
  const coordDecode = useHexDecode(
    earthquake ? earthquake.coordinates : "",
    900,
    900
  );
  let tsunamiStatusText = "";
  let isTsunamiDanger = false;
  let isTsunamiUnknown = false;

  if (earthquake) {
    // --- BMKG data (live feed) ---
    const bmkgTsunami = earthquake.tsunami;
    const isBMKGPositive = bmkgTsunami === "1" || bmkgTsunami === "Berpotensi tsunami" || (bmkgTsunami && bmkgTsunami.toLowerCase().includes("berpotensi tsunami"));
    const isBMKGNegative = bmkgTsunami === "0" || bmkgTsunami === "Tidak berpotensi tsunami";

    // --- Cross-reference with NOAA historical data ---
    // NOAA data is the ground truth for whether a tsunami actually occurred
    const noaaHasEvents = noaaTsunamiData && noaaTsunamiData.total_events > 0;
    const noaaHasDeaths = noaaTsunamiData && noaaTsunamiData.total_deaths > 0;

    // For historical events (USGS), the `tsunami` flag is unreliable (often 0 even for real tsunamis).
    // We check if NOAA records any matching tsunami event for the same year and location.
    let noaaConfirmsTsunami = false;
    if (noaaTsunamiData && earthquake.dateTime) {
      const eqYear = new Date(earthquake.dateTime).getFullYear();
      const matchingEvent = noaaTsunamiData.events.find(
        (evt) => evt.year === eqYear
      );
      if (matchingEvent) {
        noaaConfirmsTsunami = true;
      }
    }

    if (isBMKGPositive || noaaConfirmsTsunami) {
      tsunamiStatusText = "[ TSUNAMI THREAT: CONFIRMED ]";
      isTsunamiDanger = true;
      if (noaaConfirmsTsunami && noaaTsunamiData) {
        const eqYear = new Date(earthquake.dateTime).getFullYear();
        const match = noaaTsunamiData.events.find((evt) => evt.year === eqYear);
        if (match) {
          const details: string[] = [];
          if (match.max_wave_height_m) details.push(`${match.max_wave_height_m}m wave`);
          if (match.deaths) details.push(`${match.deaths.toLocaleString()} fatalities`);
          if (details.length > 0) {
            tsunamiStatusText = `[ TSUNAMI CONFIRMED: ${details.join(", ")} ]`;
          }
        }
      }
    } else if (isBMKGNegative && !noaaConfirmsTsunami) {
      tsunamiStatusText = "[ TSUNAMI THREAT: NEGATIVE ]";
    } else {
      tsunamiStatusText = "[ TSUNAMI DATA: PENDING VERIFICATION ]";
      isTsunamiUnknown = true;
    }
  }

  const tsunamiText = useTypewriter(
    tsunamiStatusText,
    20,
    1100
  );
  const dateText = useTypewriter(
    earthquake ? `${earthquake.date} · ${earthquake.time}` : "",
    20,
    500
  );

  const handleClose = useCallback(() => {
    setShowContent(false);
    setTimeout(() => onClose(), 200);
  }, [onClose]);

  if (!isVisible && !earthquake) return null;

  const magColor =
    earthquake && earthquake.magnitude >= 6.0
      ? "#ef4444"
      : earthquake && earthquake.magnitude >= 5.5
        ? "#f97316"
        : "#eab308";

  return (
    <div className={`tactical-panel-backdrop ${earthquake ? "tactical-panel-backdrop-visible" : ""}`}>
      <div
        ref={panelRef}
        className={`tactical-panel ${showContent ? "tactical-panel-open" : ""}`}
      >
        {/* Scanline overlay */}
        <div className="scanline-overlay" />

        {/* Close button */}
        <button className="tactical-close" onClick={handleClose}>
          <X size={18} />
        </button>

        {/* Header with glitch */}
        <div className="tactical-header">
          <div className="tactical-header-badge">
            <Shield size={14} />
            <span>CLASSIFIED</span>
          </div>
          <h2 className="tactical-title glitch-text" data-text={headerText.displayed}>
            {headerText.displayed}
            {!headerText.done && <span className="cursor-blink">█</span>}
          </h2>
          <div className="tactical-header-line" />
        </div>

        {showContent && earthquake && (
          <div className="tactical-body">
            {/* Top section: Crosshair + Magnitude */}
            <div className="tactical-top-row">
              <div className="tactical-crosshair-container">
                <RotatingCrosshair />
              </div>
              <div className="tactical-mag-display">
                <span
                  className="tactical-mag-value"
                  style={{
                    color: magColor,
                    textShadow: `0 0 20px ${magColor}, 0 0 40px ${magColor}`,
                  }}
                >
                  {magDecode.display}
                </span>
                <span className="tactical-mag-label">MAGNITUDE READING</span>
              </div>
            </div>

            {/* Seismic waveform */}
            <div className="tactical-waveform-section">
              <div className="tactical-section-label">
                <Activity size={12} />
                <span>LIVE SEISMIC WAVEFORM</span>
              </div>
              <SeismicWaveform />
            </div>

            {/* Data rows */}
            <div className="tactical-data-grid">
              <div className="tactical-data-row">
                <div className="tactical-data-icon">
                  <MapPin size={14} />
                </div>
                <div className="tactical-data-content">
                  <span className="tactical-data-label">TARGET LOCATION</span>
                  <span className="tactical-data-value">
                    {locationText.displayed}
                    {!locationText.done && <span className="cursor-blink">█</span>}
                  </span>
                </div>
              </div>

              <div className="tactical-data-row">
                <div className="tactical-data-icon">
                  <Timer size={14} />
                </div>
                <div className="tactical-data-content">
                  <span className="tactical-data-label">TIMESTAMP</span>
                  <span className="tactical-data-value">
                    {dateText.displayed}
                    {!dateText.done && <span className="cursor-blink">█</span>}
                  </span>
                </div>
              </div>

              <div className="tactical-data-row">
                <div className="tactical-data-icon">
                  <Crosshair size={14} />
                </div>
                <div className="tactical-data-content">
                  <span className="tactical-data-label">COORDINATES</span>
                  <span className="tactical-data-value hex-decode">
                    {coordDecode.display}
                  </span>
                </div>
              </div>

              <div className="tactical-data-row">
                <div className="tactical-data-icon">
                  <Waves size={14} />
                </div>
                <div className="tactical-data-content">
                  <span className="tactical-data-label">DEPTH ANALYSIS</span>
                  <span className="tactical-data-value hex-decode">
                    {depthDecode.display}
                  </span>
                </div>
              </div>

              <div className={`tactical-data-row ${isTsunamiDanger ? "tactical-danger-row" : ""}`}>
                <div className="tactical-data-icon">
                  <AlertTriangle size={14} />
                </div>
                <div className="tactical-data-content">
                  <span className="tactical-data-label">TSUNAMI ASSESSMENT</span>
                  <span
                    className={`tactical-data-value ${
                      isTsunamiDanger ? "tactical-danger-text animate-pulse" : isTsunamiUnknown ? "text-amber-500 font-bold drop-shadow-[0_0_8px_rgba(245,158,11,0.5)]" : "tactical-safe-text"
                    }`}
                  >
                    {tsunamiText.displayed}
                    {!tsunamiText.done && <span className="cursor-blink">█</span>}
                  </span>
                </div>
              </div>
            </div>

            {/* Tsunami History — real NOAA/NCEI data */}
            <TsunamiHistorySection lat={earthquake.lat} lng={earthquake.lng} onDataLoaded={setNoaaTsunamiData} />

            {/* OSINT Section */}
            <div className="tactical-osint mt-4 mb-2">
              <div className="tactical-section-label">
                <Radio size={12} />
                <span>[ SIGNAL INTERCEPT // OSINT ]</span>
              </div>
              <OsintFeed location={earthquake.location} />
            </div>

            {/* Telemetry section */}
            <div className="tactical-telemetry">
              <div className="tactical-section-label">
                <Activity size={12} />
                <span>SIGNAL TELEMETRY</span>
              </div>
              <div className="telemetry-bars">
                <TelemetryBar label="FREQ" value={telemetry.freq} color="#ef4444" />
                <TelemetryBar label="AMP" value={telemetry.amp} color="#f97316" />
                <TelemetryBar label="SIG" value={telemetry.sig} color="#22c55e" />
              </div>
            </div>

            {/* Bottom HEX cycling */}
            <div className="tactical-footer-hex">
              <HexCycler />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Random hex cycling footer
function HexCycler() {
  const [hex, setHex] = useState("");

  useEffect(() => {
    const interval = setInterval(() => {
      const segments: string[] = [];
      for (let i = 0; i < 8; i++) {
        segments.push(
          Math.floor(Math.random() * 0xffff)
            .toString(16)
            .toUpperCase()
            .padStart(4, "0")
        );
      }
      setHex(segments.join(" "));
    }, 80);
    return () => clearInterval(interval);
  }, []);

  return <span className="hex-stream">{hex}</span>;
}
