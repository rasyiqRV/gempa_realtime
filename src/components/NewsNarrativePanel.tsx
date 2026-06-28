"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Newspaper,
  Globe,
  Languages,
  AlertTriangle,
  Shield,
  Loader2,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  X,
  Zap,
} from "lucide-react";
import type { Earthquake } from "@/types/earthquake";

// ─── TYPES ──────────────────────────────────────────────────

interface Narrative {
  headline: string;
  article_en: string;
  article_id: string;
  safety_alert_id: string;
  severity: string;
  tectonic_context: string;
}

interface NarrativeResponse {
  narrative: Narrative;
  model: string;
  usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
}

// ─── HELPERS ────────────────────────────────────────────────

function getSeverityConfig(severity: string) {
  switch (severity?.toUpperCase()) {
    case "CATASTROPHIC":
      return { color: "#dc2626", bg: "rgba(220, 38, 38, 0.12)", label: "CATASTROPHIC", icon: "🔴" };
    case "MAJOR":
      return { color: "#ef4444", bg: "rgba(239, 68, 68, 0.10)", label: "MAJOR", icon: "🟠" };
    case "SIGNIFICANT":
      return { color: "#f97316", bg: "rgba(249, 115, 22, 0.10)", label: "SIGNIFICANT", icon: "🟡" };
    case "MODERATE":
      return { color: "#eab308", bg: "rgba(234, 179, 8, 0.10)", label: "MODERATE", icon: "🟢" };
    default:
      return { color: "#22c55e", bg: "rgba(34, 197, 94, 0.08)", label: "MINOR", icon: "⚪" };
  }
}

// ─── COPY BUTTON ────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement("textarea");
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [text]);

  return (
    <button
      onClick={handleCopy}
      className="narrative-copy-btn"
      title={copied ? "Copied!" : "Copy to clipboard"}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
    </button>
  );
}

// ─── COLLAPSIBLE SECTION ────────────────────────────────────

function ArticleSection({
  title,
  icon,
  content,
  accentColor,
  defaultOpen = false,
}: {
  title: string;
  icon: React.ReactNode;
  content: string;
  accentColor: string;
  defaultOpen?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultOpen);

  return (
    <div className="narrative-section" style={{ borderLeftColor: accentColor }}>
      <div
        className="narrative-section-header"
        onClick={() => setExpanded(!expanded)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setExpanded(!expanded); }}
      >
        <div className="narrative-section-title" style={{ color: accentColor }}>
          {icon}
          <span>{title}</span>
        </div>
        <div className="narrative-section-actions">
          {expanded && <CopyButton text={content} />}
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </div>
      </div>
      {expanded && (
        <div className="narrative-section-body">
          {content.split("\n").map((paragraph, i) => (
            <p key={i} className="narrative-paragraph">
              {paragraph}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── MAIN COMPONENT ─────────────────────────────────────────

interface NewsNarrativePanelProps {
  earthquake: Earthquake | null;
}

export default function NewsNarrativePanel({
  earthquake,
}: NewsNarrativePanelProps) {
  const [data, setData] = useState<NarrativeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [showPanel, setShowPanel] = useState(false);

  const generateNarrative = useCallback(async () => {
    if (!earthquake) return;
    setLoading(true);
    setError(null);
    setData(null);
    setShowPanel(true);

    try {
      const res = await fetch("/api/news-narrative", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ earthquake }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(errBody || `API error: ${res.status}`);
      }

      const result: NarrativeResponse = await res.json();
      setData(result);
    } catch (err) {
      console.error("[NewsNarrative] Error:", err);
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [earthquake]);

  // Reset when earthquake changes
  useEffect(() => {
    setData(null);
    setError(null);
    setShowPanel(false);
    setIsVisible(false);
  }, [earthquake?.id]);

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
    setTimeout(() => {
      setData(null);
      setShowPanel(false);
    }, 200);
  }, []);

  if (!earthquake) return null;

  // ── Trigger Button ────────────────────────────────────────
  if (!showPanel) {
    return (
      <div className="narrative-trigger-container">
        <button className="narrative-trigger-btn" onClick={generateNarrative}>
          <Newspaper size={16} className="narrative-trigger-icon" />
          <span>GENERATE NEWS BRIEF</span>
          <div className="narrative-trigger-glow" />
        </button>
      </div>
    );
  }

  // ── Loading State ─────────────────────────────────────────
  if (loading) {
    return (
      <div className="narrative-panel-loading">
        <div className="narrative-loading-content">
          <Loader2 size={22} className="animate-spin" style={{ color: "#6366f1" }} />
          <div className="narrative-loading-text">
            <span className="narrative-loading-title">
              GENERATING NEWS NARRATIVE...
            </span>
            <span className="narrative-loading-sub">
              LLaMA is analyzing seismic data
            </span>
          </div>
        </div>
        <div className="narrative-loading-bar">
          <div className="narrative-loading-fill" />
        </div>
      </div>
    );
  }

  // ── Error State ───────────────────────────────────────────
  if (error) {
    return (
      <div className="narrative-panel-error">
        <AlertTriangle size={16} />
        <span>NARRATIVE GENERATION FAILED</span>
        <button onClick={generateNarrative} className="narrative-retry-btn">
          RETRY
        </button>
        <button onClick={handleClose} className="narrative-retry-btn">
          CLOSE
        </button>
      </div>
    );
  }

  if (!data) return null;

  const { narrative } = data;
  const severity = getSeverityConfig(narrative.severity);

  // ── Results Panel ─────────────────────────────────────────
  return (
    <div
      className={`narrative-panel ${isVisible ? "narrative-panel-visible" : ""}`}
    >
      {/* Scanline */}
      <div className="scanline-overlay" style={{ opacity: 0.02 }} />

      {/* Close */}
      <button className="narrative-close" onClick={handleClose}>
        <X size={16} />
      </button>

      {/* Header */}
      <div className="narrative-header">
        <div className="narrative-header-badge">
          <Newspaper size={12} />
          <span>AI NEWS WIRE</span>
        </div>
        <h3 className="narrative-headline">{narrative.headline}</h3>
        <div className="narrative-header-meta">
          <span
            className="narrative-severity-badge"
            style={{ color: severity.color, background: severity.bg, borderColor: severity.color }}
          >
            {severity.icon} {severity.label}
          </span>
          <span className="narrative-model-badge">
            <Zap size={10} />
            {data.model}
          </span>
        </div>
        <div className="narrative-header-line" />
      </div>

      {/* Tectonic Context */}
      {narrative.tectonic_context && (
        <div className="narrative-tectonic">
          <Globe size={12} />
          <span>{narrative.tectonic_context}</span>
        </div>
      )}

      {/* Safety Alert */}
      {narrative.safety_alert_id && (
        <div className="narrative-safety-alert">
          <div className="narrative-safety-header">
            <AlertTriangle size={13} className="animate-pulse" />
            <span>PERINGATAN DARURAT</span>
            <CopyButton text={narrative.safety_alert_id} />
          </div>
          <p className="narrative-safety-text">{narrative.safety_alert_id}</p>
        </div>
      )}

      {/* Article Sections */}
      <div className="narrative-articles">
        <ArticleSection
          title="ENGLISH REPORT"
          icon={<Globe size={13} />}
          content={narrative.article_en}
          accentColor="#6366f1"
          defaultOpen={true}
        />
        <ArticleSection
          title="LAPORAN BAHASA INDONESIA"
          icon={<Languages size={13} />}
          content={narrative.article_id}
          accentColor="#22c55e"
          defaultOpen={false}
        />
      </div>

      {/* Footer */}
      <div className="narrative-footer">
        <span className="narrative-footer-text">
          Generated by LLaMA via Groq · {data.usage?.total_tokens ?? "?"} tokens ·
          Automated — Verify before publishing
        </span>
      </div>
    </div>
  );
}
