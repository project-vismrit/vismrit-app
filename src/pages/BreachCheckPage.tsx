import { useUser } from "@clerk/react";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getActiveUser } from "../features/users/userStorage";

export interface BreachItem {
  breach: string;
  details: string;
  domain: string;
  industry?: string;
  logo: string;
  password_risk?: string;
  references?: string;
  searchable?: string;
  verified?: string;
  xposed_data: string;
  xposed_date: string;
  xposed_records: number;
}

interface CheckResult {
  status: "safe" | "breached";
  breaches: BreachItem[];
  email: string;
  riskLabel?: string;
  riskScore?: number;
}

export const BreachCheckPage: React.FC = () => {
  const { user } = useUser();
  const activeUser = getActiveUser();

  const defaultEmail =
    user?.primaryEmailAddress?.emailAddress || activeUser?.email || "";

  const [email, setEmail] = useState<string>(defaultEmail);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [selectedBreach, setSelectedBreach] = useState<BreachItem | null>(null);

  // Close modal on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedBreach(null);
      }
    };
    if (selectedBreach) {
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [selectedBreach]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;

    setLoading(true);
    setError(null);
    setResult(null);
    setSelectedBreach(null);

    try {
      // Query XposedOrNot Breach Analytics endpoint for rich breach data
      const response = await fetch(
        `https://api.xposedornot.com/v1/breach-analytics?email=${encodeURIComponent(cleanEmail)}`,
      );

      // 404 indicates email was not found in any known breach
      if (response.status === 404) {
        setResult({ status: "safe", breaches: [], email: cleanEmail });
        return;
      }

      if (!response.ok) {
        throw new Error(`API responded with status: ${response.status}`);
      }

      const data = await response.json();
      let breachList: BreachItem[] = data.ExposedBreaches?.breaches_details || [];
      const risk = data.BreachMetrics?.risk?.[0];

      // Fallback check: if breach-analytics returned empty, check the check-email endpoint
      if (breachList.length === 0) {
        const checkRes = await fetch(
          `https://api.xposedornot.com/v1/check-email/${encodeURIComponent(cleanEmail)}`,
        );
        if (checkRes.ok) {
          const checkData = await checkRes.json();
          if (checkData.breaches) {
            const rawList: string[] = Array.isArray(checkData.breaches[0])
              ? checkData.breaches[0]
              : checkData.breaches;

            breachList = rawList.map((name) => ({
              breach: name,
              details: "Detailed incident information available on XposedOrNot.",
              domain: "",
              industry: "Unknown",
              logo: `https://xposedornot.com/static/logos/${encodeURIComponent(name)}.png`,
              password_risk: "unknown",
              references: "",
              xposed_data: "Email addresses",
              xposed_date: "Unknown",
              xposed_records: 0,
            }));
          }
        }
      }

      if (breachList.length > 0) {
        setResult({
          status: "breached",
          breaches: breachList,
          email: cleanEmail,
          riskLabel: risk?.risk_label,
          riskScore: risk?.risk_score,
        });
      } else {
        setResult({ status: "safe", breaches: [], email: cleanEmail });
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to connect to breach check service.";
      setError(
        msg.includes("Failed to fetch")
          ? "Network error (possibly CORS blocked). Please verify network connectivity."
          : msg,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSelectBreach = async (item: BreachItem) => {
    setSelectedBreach(item);

    // If item details are sparse (e.g. from fallback), fetch single breach details on-demand
    if (!item.domain && item.breach) {
      try {
        const res = await fetch(
          `https://api.xposedornot.com/v1/breaches?breach_id=${encodeURIComponent(item.breach)}`,
        );
        if (res.ok) {
          const d = await res.json();
          const single = d.exposedBreaches?.[0];
          if (single) {
            setSelectedBreach({
              breach: single.breachID || item.breach,
              details: single.exposureDescription || item.details,
              domain: single.domain || "",
              industry: single.industry || item.industry || "",
              logo: single.logo || item.logo,
              password_risk: single.passwordRisk || item.password_risk,
              references: single.referenceURL || "",
              xposed_data: (single.exposedData || []).join(";") || item.xposed_data,
              xposed_date: single.breachedDate
                ? single.breachedDate.split("-")[0]
                : item.xposed_date,
              xposed_records: single.exposedRecords || item.xposed_records,
            });
          }
        }
      } catch {
        // Keep existing item info on network error
      }
    }
  };

  return (
    <div style={{ maxWidth: "720px", margin: "2.5rem auto", padding: "0 1rem" }}>
      {/* Back button */}
      <div style={{ marginBottom: "1.5rem" }}>
        <Link
          to="/"
          style={{
            color: "var(--text-secondary)",
            textDecoration: "none",
            fontSize: "0.9rem",
            display: "inline-flex",
            alignItems: "center",
            gap: "0.4rem",
          }}
        >
          &larr; Back to Home
        </Link>
      </div>

      {/* Header */}
      <div style={{ marginBottom: "2rem" }}>
        <h1 style={{ fontSize: "2rem", fontWeight: 800, marginBottom: "0.5rem" }}>
          Email Breach Checker
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.95rem" }}>
          Check if your email address has been compromised in known public data
          breaches using XposedOrNot.
        </p>
      </div>

      {/* Search Card */}
      <div className="card" style={{ padding: "1.75rem", marginBottom: "1.5rem" }}>
        <form onSubmit={handleSubmit}>
          <div className="form-group" style={{ marginBottom: "1.25rem" }}>
            <label
              htmlFor="breach-email"
              className="form-label"
              style={{ fontWeight: 600, display: "block", marginBottom: "0.5rem" }}
            >
              Email Address
            </label>
            <input
              id="breach-email"
              type="email"
              className="form-input"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
              style={{ width: "100%", padding: "0.75rem 1rem" }}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            style={{ width: "100%", padding: "0.75rem", fontWeight: 600 }}
          >
            {loading ? "Checking breaches..." : "Check Breaches"}
          </button>
        </form>
      </div>

      {/* Error Message */}
      {error && (
        <div
          className="card"
          style={{
            padding: "1rem 1.25rem",
            borderColor: "rgba(239, 68, 68, 0.4)",
            background: "rgba(239, 68, 68, 0.1)",
            color: "#f87171",
            marginBottom: "1.5rem",
          }}
        >
          <strong>Error: </strong> {error}
        </div>
      )}

      {/* Result: Safe */}
      {result && result.status === "safe" && (
        <div
          className="card"
          style={{
            padding: "1.5rem",
            borderColor: "rgba(34, 197, 94, 0.4)",
            background: "rgba(34, 197, 94, 0.08)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <span style={{ fontSize: "1.8rem" }}>🛡️</span>
            <div>
              <h3 style={{ fontSize: "1.2rem", color: "#4ade80", margin: 0 }}>
                No Breaches Found!
              </h3>
              <p
                style={{
                  color: "var(--text-secondary)",
                  margin: "0.25rem 0 0",
                  fontSize: "0.9rem",
                }}
              >
                Good news! <strong>{result.email}</strong> was not found in any
                known public data breaches indexed by XposedOrNot.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Result: Breached */}
      {result && result.status === "breached" && (
        <div
          className="card"
          style={{
            padding: "1.5rem",
            borderColor: "rgba(239, 68, 68, 0.4)",
            background: "rgba(239, 68, 68, 0.08)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "1rem",
              marginBottom: "1rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <span style={{ fontSize: "1.8rem" }}>⚠️</span>
              <div>
                <h3 style={{ fontSize: "1.2rem", color: "#f87171", margin: 0 }}>
                  Email Found in {result.breaches.length} Breach
                  {result.breaches.length > 1 ? "es" : ""}!
                </h3>
                <p
                  style={{
                    color: "var(--text-secondary)",
                    margin: "0.25rem 0 0",
                    fontSize: "0.9rem",
                  }}
                >
                  <strong>{result.email}</strong> was detected in the following
                  incidents. Click any breach to view details.
                </p>
              </div>
            </div>

            {/* Risk Badge if available */}
            {result.riskLabel && (
              <span
                className={`badge ${
                  result.riskLabel.toLowerCase() === "critical" ||
                  result.riskLabel.toLowerCase() === "high"
                    ? "badge-danger"
                    : "badge-warning"
                }`}
                style={{ fontSize: "0.85rem", padding: "0.35rem 0.75rem" }}
              >
                Risk: {result.riskLabel}
                {result.riskScore !== undefined ? ` (${result.riskScore}/100)` : ""}
              </span>
            )}
          </div>

          {/* List of Clickable Breach Cards */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.75rem",
              marginTop: "1.25rem",
            }}
          >
            {result.breaches.map((item) => {
              const exposedDataTags = item.xposed_data
                ? item.xposed_data.split(";").filter(Boolean)
                : [];

              return (
                <div
                  key={item.breach}
                  onClick={() => handleSelectBreach(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelectBreach(item);
                    }
                  }}
                  className="breach-item-card"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "1rem",
                    padding: "0.9rem 1.1rem",
                    borderRadius: "var(--radius-md)",
                    background: "rgba(255, 255, 255, 0.04)",
                    border: "1px solid var(--border-color)",
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                  }}
                >
                  {/* Logo */}
                  <img
                    src={item.logo}
                    alt={item.breach}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "8px",
                      objectFit: "contain",
                      background: "rgba(255, 255, 255, 0.06)",
                      padding: "4px",
                      flexShrink: 0,
                    }}
                  />

                  {/* Breach Card Content */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "0.5rem",
                        flexWrap: "wrap",
                        marginBottom: "0.2rem",
                      }}
                    >
                      <strong
                        style={{
                          fontSize: "1.05rem",
                          color: "var(--text-primary)",
                        }}
                      >
                        {item.breach}
                      </strong>
                      {item.xposed_date && item.xposed_date !== "Unknown" && (
                        <span
                          style={{
                            fontSize: "0.75rem",
                            color: "var(--text-secondary)",
                            background: "rgba(255, 255, 255, 0.06)",
                            padding: "0.15rem 0.5rem",
                            borderRadius: "4px",
                          }}
                        >
                          {item.xposed_date}
                        </span>
                      )}
                    </div>

                    <div
                      style={{
                        fontSize: "0.85rem",
                        color: "var(--text-secondary)",
                        marginBottom: "0.4rem",
                      }}
                    >
                      {item.domain && <span>{item.domain}</span>}
                      {item.domain && item.xposed_records > 0 && " • "}
                      {item.xposed_records > 0 && (
                        <span>
                          {item.xposed_records.toLocaleString()} accounts exposed
                        </span>
                      )}
                    </div>

                    {exposedDataTags.length > 0 && (
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "0.35rem",
                        }}
                      >
                        {exposedDataTags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="badge badge-warning"
                            style={{
                              fontSize: "0.75rem",
                              padding: "0.2rem 0.5rem",
                              borderRadius: "4px",
                            }}
                          >
                            {tag}
                          </span>
                        ))}
                        {exposedDataTags.length > 3 && (
                          <span
                            style={{
                              fontSize: "0.75rem",
                              color: "var(--text-secondary)",
                              alignSelf: "center",
                            }}
                          >
                            +{exposedDataTags.length - 3} more
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <span
                    style={{
                      color: "var(--text-secondary)",
                      fontSize: "1.25rem",
                      marginLeft: "0.25rem",
                    }}
                  >
                    &rsaquo;
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Breach Detail Popup Modal */}
      {selectedBreach && (
        <div
          className="modal-overlay"
          onClick={() => setSelectedBreach(null)}
        >
          <div
            className="modal-container"
            style={{ maxWidth: "580px", width: "95%" }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "1.25rem",
                paddingBottom: "1rem",
                borderBottom: "1px solid var(--border-color)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                <img
                  src={selectedBreach.logo}
                  alt={selectedBreach.breach}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                  style={{
                    width: "48px",
                    height: "48px",
                    borderRadius: "8px",
                    objectFit: "contain",
                    background: "rgba(255, 255, 255, 0.06)",
                    padding: "4px",
                  }}
                />
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.3rem", fontWeight: 700 }}>
                    {selectedBreach.breach}
                  </h3>
                  {selectedBreach.domain && (
                    <span
                      style={{
                        fontSize: "0.85rem",
                        color: "var(--text-secondary)",
                      }}
                    >
                      {selectedBreach.domain}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedBreach(null)}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--text-secondary)",
                  fontSize: "1.6rem",
                  cursor: "pointer",
                  padding: "0.25rem",
                  lineHeight: 1,
                }}
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            {/* Key Information Badges */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                gap: "0.75rem",
                marginBottom: "1.25rem",
              }}
            >
              <div
                style={{
                  padding: "0.75rem",
                  borderRadius: "var(--radius-sm)",
                  background: "rgba(255, 255, 255, 0.03)",
                  border: "1px solid var(--border-color)",
                }}
              >
                <div
                  style={{
                    fontSize: "0.72rem",
                    color: "var(--text-secondary)",
                    textTransform: "uppercase",
                    fontWeight: 600,
                  }}
                >
                  Breach Date
                </div>
                <div style={{ fontWeight: 600, marginTop: "0.25rem", fontSize: "0.95rem" }}>
                  {selectedBreach.xposed_date || "Unknown"}
                </div>
              </div>

              <div
                style={{
                  padding: "0.75rem",
                  borderRadius: "var(--radius-sm)",
                  background: "rgba(255, 255, 255, 0.03)",
                  border: "1px solid var(--border-color)",
                }}
              >
                <div
                  style={{
                    fontSize: "0.72rem",
                    color: "var(--text-secondary)",
                    textTransform: "uppercase",
                    fontWeight: 600,
                  }}
                >
                  Compromised Records
                </div>
                <div style={{ fontWeight: 600, marginTop: "0.25rem", fontSize: "0.95rem" }}>
                  {selectedBreach.xposed_records > 0
                    ? selectedBreach.xposed_records.toLocaleString()
                    : "Not Disclosed"}
                </div>
              </div>

              {selectedBreach.password_risk &&
                selectedBreach.password_risk !== "unknown" && (
                  <div
                    style={{
                      padding: "0.75rem",
                      borderRadius: "var(--radius-sm)",
                      background: "rgba(255, 255, 255, 0.03)",
                      border: "1px solid var(--border-color)",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "0.72rem",
                        color: "var(--text-secondary)",
                        textTransform: "uppercase",
                        fontWeight: 600,
                      }}
                    >
                      Password Risk
                    </div>
                    <div
                      style={{
                        fontWeight: 600,
                        marginTop: "0.25rem",
                        fontSize: "0.95rem",
                        textTransform: "capitalize",
                        color:
                          selectedBreach.password_risk.toLowerCase().includes("easy") ||
                          selectedBreach.password_risk.toLowerCase().includes("plain")
                            ? "#f87171"
                            : "#facc15",
                      }}
                    >
                      {selectedBreach.password_risk}
                    </div>
                  </div>
                )}

              {selectedBreach.industry && (
                <div
                  style={{
                    padding: "0.75rem",
                    borderRadius: "var(--radius-sm)",
                    background: "rgba(255, 255, 255, 0.03)",
                    border: "1px solid var(--border-color)",
                  }}
                >
                  <div
                    style={{
                      fontSize: "0.72rem",
                      color: "var(--text-secondary)",
                      textTransform: "uppercase",
                      fontWeight: 600,
                    }}
                  >
                    Industry
                  </div>
                  <div style={{ fontWeight: 600, marginTop: "0.25rem", fontSize: "0.95rem" }}>
                    {selectedBreach.industry}
                  </div>
                </div>
              )}
            </div>

            {/* Exposed Data Details */}
            {selectedBreach.xposed_data && (
              <div style={{ marginBottom: "1.25rem" }}>
                <div
                  style={{
                    fontSize: "0.85rem",
                    fontWeight: 600,
                    color: "var(--text-secondary)",
                    marginBottom: "0.5rem",
                  }}
                >
                  Compromised Data Types:
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
                  {selectedBreach.xposed_data
                    .split(";")
                    .filter(Boolean)
                    .map((tag) => (
                      <span
                        key={tag}
                        className="badge badge-warning"
                        style={{
                          fontSize: "0.8rem",
                          padding: "0.3rem 0.6rem",
                          borderRadius: "4px",
                        }}
                      >
                        {tag}
                      </span>
                    ))}
                </div>
              </div>
            )}

            {/* Incident Description */}
            {selectedBreach.details && (
              <div style={{ marginBottom: "1.25rem" }}>
                <div
                  style={{
                    fontSize: "0.85rem",
                    fontWeight: 600,
                    color: "var(--text-secondary)",
                    marginBottom: "0.5rem",
                  }}
                >
                  Incident Overview:
                </div>
                <p
                  style={{
                    fontSize: "0.9rem",
                    lineHeight: 1.6,
                    color: "var(--text-primary)",
                    margin: 0,
                  }}
                >
                  {selectedBreach.details}
                </p>
              </div>
            )}

            {/* Source Reference Link */}
            {selectedBreach.references && (
              <div style={{ marginBottom: "1.5rem" }}>
                <a
                  href={selectedBreach.references}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    fontSize: "0.85rem",
                    color: "#00e6f6",
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.3rem",
                  }}
                >
                  Official Reference / Disclosure Link &rarr;
                </a>
              </div>
            )}

            {/* Modal Footer */}
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                borderTop: "1px solid var(--border-color)",
                paddingTop: "1rem",
              }}
            >
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedBreach(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BreachCheckPage;
