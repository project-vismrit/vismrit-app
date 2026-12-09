import { useAuth } from "@clerk/react";
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { calculateMetrics, formatReportDate } from "../features/dashboard/reportMetrics";
import { SAMPLE_API_RESPONSE } from "../features/dashboard/sampleResponse";
import { BrokerEvidence, DataExposureResponse, SourceStat } from "../features/dashboard/types";
import { RemovalCenter } from "../features/removal/components/RemovalCenter";
import { getActiveUser } from "../features/users/userStorage";
import "./DashboardPage.css";

export const DashboardPage: React.FC = () => {
  const { userId } = useAuth();
  const activeUser = getActiveUser(userId);

  // Clean initial phone number
  const rawInitialPhone = activeUser?.phoneNumber || "";
  const initialCleanPhone = useMemo(() => {
    const digits = rawInitialPhone.replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
    return digits.slice(-10);
  }, [rawInitialPhone]);

  // Phone input state
  const [phoneInput, setPhoneInput] = useState<string>(initialCleanPhone || "9876541641");
  const [isUnmasked, setIsUnmasked] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [toast, setToast] = useState<{ message: string; type: "info" | "error" | "success" } | null>(null);

  // Evidence Lightbox Modal state
  const [evidenceModal, setEvidenceModal] = useState<{ sourceName: string; evidence: BrokerEvidence } | null>(null);

  // Statutory Removal Modal state
  const [isRemovalOpen, setIsRemovalOpen] = useState<boolean>(false);

  // Synchronize phone input when active user or phone changes
  useEffect(() => {
    if (initialCleanPhone) {
      setPhoneInput(initialCleanPhone);
    }
  }, [initialCleanPhone]);

  // Active Data Exposure Response scoped to user account
  const [currentResponse, setCurrentResponse] = useState<DataExposureResponse>(() => {
    try {
      if (userId) {
        if (initialCleanPhone) {
          const userSpecific = localStorage.getItem(`vismrit_${userId}_broker_scan_${initialCleanPhone}`);
          if (userSpecific) {
            const parsed = JSON.parse(userSpecific);
            if (parsed && Array.isArray(parsed.results)) return parsed;
          }
        }
        const userLatest = localStorage.getItem(`vismrit_${userId}_latest_broker_scan`);
        if (userLatest) {
          const parsed = JSON.parse(userLatest);
          if (parsed && Array.isArray(parsed.results)) return parsed;
        }
      }
    } catch {}
    return SAMPLE_API_RESPONSE;
  });

  // Calculate metrics directly using the report engine
  const metrics = useMemo(() => {
    return calculateMetrics(currentResponse, {
      searchedPhone: phoneInput,
    });
  }, [currentResponse, phoneInput]);

  const { sources, computedDetails } = metrics;
  const exposedSourcesCount = sources.filter((s) => (metrics.findingsBySource[s.id] || 0) > 0).length;

  const scannedDate = formatReportDate(currentResponse.searchedAt);
  const headline = `${metrics.detailsFoundCount} of ${metrics.totalDetails} details found`;
  const subtitle =
    exposedSourcesCount === metrics.totalSources
      ? `Your information appears in all ${metrics.totalSources} sources we checked.`
      : exposedSourcesCount > 0
        ? `Your information appears in ${exposedSourcesCount} of ${metrics.totalSources} sources we checked.`
        : `No personal data was found across the ${metrics.totalSources} sources we checked.`;

  // Perform Live Scraper Lookup
  const handleLookup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const digits = phoneInput.replace(/\D/g, "");
    const cleanPhone = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits.slice(-10);

    if (cleanPhone.length !== 10) {
      setToast({ message: "Please provide a valid 10-digit mobile number.", type: "error" });
      return;
    }

    setLoading(true);
    setToast(null);

    try {
      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001";

      const res = await fetch(`${apiUrl}/api/lookup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone }),
      });

      const data = (await res.json().catch(() => null)) as DataExposureResponse | null;

      if (!res.ok) {
        throw new Error(
          (data as any)?.error || (data as any)?.message || `Lookup failed with status HTTP ${res.status}`
        );
      }

      if (data && Array.isArray(data.results)) {
        setCurrentResponse(data);
        if (userId) {
          localStorage.setItem(`vismrit_${userId}_broker_scan_${cleanPhone}`, JSON.stringify(data));
          localStorage.setItem(`vismrit_${userId}_latest_broker_scan`, JSON.stringify(data));
        } else {
          localStorage.setItem(`vismrit_broker_scan_${cleanPhone}`, JSON.stringify(data));
          localStorage.setItem("vismrit_latest_broker_scan", JSON.stringify(data));
        }
        setToast({ message: `Lookup complete for +91 ${cleanPhone}.`, type: "success" });
      } else {
        throw new Error("Invalid response received from scraper service.");
      }
    } catch (err: any) {
      setToast({ message: err.message || "Failed to query scraper service.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // Detail SVG icons
  const renderDetailIcon = (id: string) => {
    switch (id) {
      case "name":
        return (
          <svg className="detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        );
      case "phone":
        return (
          <svg className="detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
          </svg>
        );
      case "email":
        return (
          <svg className="detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="2" y="4" width="20" height="16" rx="2" />
            <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
          </svg>
        );
      case "sim":
        return (
          <svg className="detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" />
            <path d="M14 2v6h6" />
            <path d="M9 13v4" />
            <path d="M12 11v6" />
            <path d="M15 13v4" />
          </svg>
        );
      case "address":
        return (
          <svg className="detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
        );
      default:
        return (
          <svg className="detail-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        );
    }
  };

  // Donut chart SVG generator
  const renderDonutChart = (sourceStats: SourceStat[], totalFindings: number) => {
    const size = 180;
    const strokeWidth = 26;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const center = size / 2;
    const gap = sourceStats.length > 1 ? 3 : 0;

    let currentOffset = 0;

    return (
      <div className="donut-container">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="donut-svg">
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="transparent"
            stroke="rgba(255, 255, 255, 0.05)"
            strokeWidth={strokeWidth}
          />
          <g transform={`rotate(-90 ${center} ${center})`}>
            {sourceStats
              .filter((s) => s.count > 0)
              .map((s) => {
                const segmentLength = (s.sharePercent / 100) * circumference;
                const strokeDasharray = `${Math.max(0, segmentLength - gap)} ${circumference}`;
                const strokeDashoffset = -currentOffset;
                currentOffset += segmentLength;

                return (
                  <circle
                    key={s.id}
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="transparent"
                    stroke={s.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    strokeLinecap="round"
                    className="donut-segment"
                  >
                    <title>{`${s.name}: ${s.count} (${s.sharePercent}%)`}</title>
                  </circle>
                );
              })}
          </g>
        </svg>
        <div className="donut-center-text">
          <div className="donut-center-number">{totalFindings}</div>
          <div className="donut-center-label">findings</div>
        </div>
      </div>
    );
  };

  return (
    <div className="vismrit-dashboard-container">
      {/* 1. App Controls Bar (Top Toolbar) */}
      <div className="app-controls-bar">
        <form className="controls-left" onSubmit={handleLookup}>
          <div className="phone-input-wrap">
            <svg className="phone-input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <input
              type="tel"
              className="phone-input"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="Enter 10-digit phone (e.g. 9876541641)"
              disabled={loading}
            />
          </div>
          <button type="submit" className="btn-control btn-primary" disabled={loading}>
            {loading ? (
              <>
                <div className="spinner"></div>
                <span>Looking up...</span>
              </>
            ) : (
              <>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <span>Look up</span>
              </>
            )}
          </button>
        </form>

        <div className="controls-right">
          <button
            type="button"
            className="btn-control"
            onClick={() => setIsUnmasked((prev) => !prev)}
            title="Toggle sensitive identity masking"
          >
            {isUnmasked ? (
              <>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
                <span>Mask Data</span>
              </>
            ) : (
              <>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                <span>Reveal</span>
              </>
            )}
          </button>

          <button type="button" className="btn-control" onClick={() => window.print()} title="Print or export report">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 6 2 18 2 18 9" />
              <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
              <rect x="6" y="14" width="12" height="8" />
            </svg>
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="toast-area">
          <div className={`toast-msg toast-${toast.type}`}>
            <span>{toast.message}</span>
            <button
              type="button"
              style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", fontSize: "1.1rem" }}
              onClick={() => setToast(null)}
            >
              &times;
            </button>
          </div>
        </div>
      )}

      {/* 2. Main Data Exposure Report Card */}
      <main className="vismrit-report-wrapper">
        {/* Report Header */}
        <header className="report-header">
          <div className="brand-left">
            <div className="brand-logo">
              <svg className="brand-shield" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="#6366f1" />
                <polyline points="9 12 11 14 15 10" stroke="#ffffff" strokeWidth="2.5" />
              </svg>
            </div>
            <h1 className="brand-title">Vismrit</h1>
          </div>

          <div className="header-actions-right">
            {metrics.totalFindings > 0 ? (
              <button
                type="button"
                className="btn-start-removal"
                onClick={() => setIsRemovalOpen(true)}
                title="Start digital footprint removal workflow"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
                <span>Start removal</span>
              </button>
            ) : (
              <div className="status-clean-badge" title="No exposure detected across scanned sources">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <polyline points="9 12 11 14 15 10" />
                </svg>
                <span>All Clean</span>
              </div>
            )}
          </div>
        </header>

        {/* Headline Banner */}
        <section className="headline-banner">
          <div className="headline-tag">YOUR DATA EXPOSURE REPORT</div>
          <div className="headline-title-row">
            <h2 className="headline-title">{headline}</h2>
            <span className={`exposure-badge badge-${metrics.exposureLevelKey}`}>
              <span className="badge-dot"></span>
              {metrics.exposureLevel}
            </span>
          </div>
          <div className="headline-subtitle-row">
            <p className="headline-subtitle">{subtitle}</p>
            <span className="scanned-date-pill">{scannedDate}</span>
          </div>
        </section>

        {/* 4 Top KPI Metric Cards */}
        <section className="kpi-grid">
          {/* KPI 1: Exposure Score */}
          <div className="kpi-card">
            <div className="kpi-header">
              <span className="kpi-label">Exposure score</span>
              <div className="kpi-icon-wrap icon-score">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
            </div>
            <div className="kpi-value">{metrics.exposureScore}%</div>
            <div className="kpi-bar-track">
              <div className="kpi-bar-fill bar-score" style={{ width: `${metrics.exposureScore}%` }}></div>
            </div>
            <div className="kpi-subtext">
              {metrics.totalFindings} of {metrics.totalPossible} possible
            </div>
          </div>

          {/* KPI 2: Total Findings */}
          <div className="kpi-card">
            <div className="kpi-header">
              <span className="kpi-label">Total findings</span>
              <div className="kpi-icon-wrap icon-layers">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polygon points="12 2 2 7 12 12 22 7 12 2" />
                  <polyline points="2 17 12 22 22 17" />
                  <polyline points="2 12 12 17 22 12" />
                </svg>
              </div>
            </div>
            <div className="kpi-value">{metrics.totalFindings}</div>
            <div className="kpi-subtext">across {metrics.totalSources} sources</div>
          </div>

          {/* KPI 3: Most Exposing Source */}
          <div className="kpi-card">
            <div className="kpi-header">
              <span className="kpi-label">Most exposing source</span>
              <div className="kpi-icon-wrap icon-globe">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
              </div>
            </div>
            <div className="kpi-value kpi-highlight-name">{metrics.mostExposingSource.name}</div>
            <div className="kpi-subtext">
              {metrics.mostExposingSource.count} of {metrics.mostExposingSource.total} details
            </div>
          </div>

          {/* KPI 4: Least Exposed Detail */}
          <div className="kpi-card">
            <div className="kpi-header">
              <span className="kpi-label">Least exposed detail</span>
              <div className="kpi-icon-wrap icon-lock">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>
            </div>
            <div className="kpi-value kpi-highlight-name">{metrics.leastExposedDetail.label}</div>
            <div className="kpi-subtext">
              {metrics.leastExposedDetail.count} of {metrics.leastExposedDetail.total} sources
            </div>
          </div>
        </section>

        {/* Middle 2 Analytics Cards */}
        <section className="analytics-grid">
          {/* Findings by Source (Donut Chart) */}
          <div className="analytics-card">
            <h3 className="card-title">Findings by source</h3>
            <div className="donut-section-body">
              {renderDonutChart(metrics.sourceStats, metrics.totalFindings)}
              <div className="donut-legend-wrap">
                {metrics.sourceStats.map((s) => (
                  <div key={s.id} className="legend-row">
                    <div className="legend-info">
                      <span className="legend-dot" style={{ backgroundColor: s.color }}></span>
                      <span className="legend-name">{s.name}</span>
                    </div>
                    <div className="legend-stats">
                      <span className="legend-count">{s.count}</span>
                      <span className="legend-bullet">•</span>
                      <span className="legend-percent">{s.sharePercent}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Exposure by Detail (Progress Bars) */}
          <div className="analytics-card">
            <h3 className="card-title">Exposure by detail</h3>
            <div className="exposure-bars-body">
              {computedDetails.map((d) => (
                <div key={d.id} className="exposure-detail-row">
                  <div className="exposure-detail-name">{d.label}</div>
                  <div className="exposure-progress-track">
                    <div className={`exposure-progress-fill bar-${d.severity}`} style={{ width: `${d.percent}%` }}></div>
                  </div>
                  <div className="exposure-detail-ratio">{d.ratioStr}</div>
                </div>
              ))}
            </div>
            <div className="exposure-bars-caption">Number of sources where each detail appears.</div>
          </div>
        </section>

        {/* Bottom Findings Table */}
        <section className="table-card">
          <div className="table-scroll-container">
            <table className="report-table">
              <thead>
                <tr>
                  <th className="col-detail">DETAIL</th>
                  <th className="col-value">WHAT WE FOUND</th>
                  {sources.map((s) => (
                    <th key={s.id} className="col-center">
                      <div className="source-header-cell">
                        <span className="source-name-text">{s.name.toUpperCase()}</span>
                        {s.evidence && (
                          <button
                            type="button"
                            className="btn-evidence-badge"
                            onClick={() => setEvidenceModal({ sourceName: s.name, evidence: s.evidence! })}
                            title={`Inspect verified ${s.name} database screenshot`}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                              <circle cx="8.5" cy="8.5" r="1.5" />
                              <polyline points="21 15 16 10 5 21" />
                            </svg>
                            <span>Evidence</span>
                          </button>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {computedDetails.map((d) => {
                  const displayValue = d.count > 0 ? (isUnmasked ? d.unmasked : d.masked) : "—";

                  return (
                    <tr key={d.id} className="report-table-row">
                      <td className="col-detail">
                        <div className="detail-name-wrap">
                          {renderDetailIcon(d.id)}
                          <span>{d.label}</span>
                        </div>
                      </td>
                      <td className="col-value">
                        <span className={`found-value ${isUnmasked ? "unmasked" : "masked"}`}>{displayValue}</span>
                      </td>
                      {sources.map((s) => {
                        const status = d.sourceStatusMap[s.id];

                        if (status === "FOUND") {
                          return (
                            <td key={s.id} className="col-center">
                              <span className="check-badge" title={`Found in ${s.name}`}>
                                <svg
                                  className="check-icon"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="3"
                                >
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              </span>
                            </td>
                          );
                        } else if (status === "NOT_FOUND") {
                          return (
                            <td key={s.id} className="col-center">
                              <span className="dash-indicator" title={`Not found in ${s.name}`}>
                                —
                              </span>
                            </td>
                          );
                        } else {
                          return (
                            <td key={s.id} className="col-center">
                              <span
                                className="couldnt-check-badge"
                                title={`Could not check ${s.name}: Scraper error or session expired`}
                              >
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  className="warning-mini-icon"
                                >
                                  <circle cx="12" cy="12" r="10" />
                                  <line x1="12" y1="8" x2="12" y2="12" />
                                  <line x1="12" y1="16" x2="12.01" y2="16" />
                                </svg>
                                Couldn’t check
                              </span>
                            </td>
                          );
                        }
                      })}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="table-footer-row">
                  <td className="col-detail">Total found</td>
                  <td className="col-value"></td>
                  {sources.map((s) => {
                    const count = metrics.findingsBySource[s.id] || 0;
                    return (
                      <td key={s.id} className="col-center col-total-count">
                        {count} of {metrics.totalDetails}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Bottom Navigation */}
        <footer className="report-bottom-nav">
          <Link to="/" className="btn-back-bottom" style={{ textDecoration: "none" }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 5 5" />
            </svg>
            <span>Back to Home</span>
          </Link>
        </footer>
      </main>

      {/* 3. Evidence Lightbox Modal */}
      {evidenceModal && (
        <div className="modal-overlay" onClick={() => setEvidenceModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-wrap">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#38bdf8" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                <h3 className="modal-title">{evidenceModal.sourceName} Evidence Capture</h3>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setEvidenceModal(null)}
                aria-label="Close modal"
              >
                &times;
              </button>
            </div>
            <div className="modal-body">
              <img
                src={
                  evidenceModal.evidence.dataUrl ||
                  evidenceModal.evidence.url ||
                  (evidenceModal.evidence.base64
                    ? `data:${evidenceModal.evidence.mimeType || "image/png"};base64,${evidenceModal.evidence.base64}`
                    : "")
                }
                alt={`${evidenceModal.sourceName} evidence screenshot`}
                className="evidence-preview-img"
              />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-control btn-primary" onClick={() => setEvidenceModal(null)}>
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Statutory Removal Option Modal */}
      {isRemovalOpen && (
        <div className="modal-overlay" onClick={() => setIsRemovalOpen(false)}>
          <div
            style={{
              maxWidth: "850px",
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              borderRadius: "var(--radius-lg)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <RemovalCenter
              phone={phoneInput || initialCleanPhone || "9876541641"}
              userName={activeUser?.name || "Verified User"}
              userEmail={activeUser?.email || "user@example.com"}
              sources={currentResponse.results}
              onClose={() => setIsRemovalOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
