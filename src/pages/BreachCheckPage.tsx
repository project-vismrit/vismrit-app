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
  breaches: string[];
  email: string;
}

export const BreachCheckPage: React.FC = () => {
  const { user } = useUser();
  const activeUser = getActiveUser();

  const defaultEmail =
    user?.primaryEmailAddress?.emailAddress || activeUser?.email || "";

  const [email, setEmail] = useState<string>(defaultEmail);
  const [loading, setLoading] = useState<boolean>(false);
  const [modalLoading, setModalLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [detailsMap, setDetailsMap] = useState<Record<string, BreachItem>>({});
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
      // 1. Fetch from breach-analytics to get breach names and all details in one request
      const analyticsRes = await fetch(
        `https://api.xposedornot.com/v1/breach-analytics?email=${encodeURIComponent(cleanEmail)}`,
      );

      if (analyticsRes.status === 404) {
        setResult({ status: "safe", breaches: [], email: cleanEmail });
        return;
      }

      if (analyticsRes.ok) {
        const data = await analyticsRes.json();
        const detailsList: BreachItem[] =
          data.ExposedBreaches?.breaches_details || [];

        if (detailsList.length > 0) {
          const map: Record<string, BreachItem> = {};
          const names: string[] = [];

          for (const item of detailsList) {
            map[item.breach.toLowerCase()] = item;
            names.push(item.breach);
          }

          setDetailsMap(map);
          setResult({
            status: "breached",
            breaches: names,
            email: cleanEmail,
          });
          return;
        }
      }

      // 2. Fallback: check-email endpoint
      const checkRes = await fetch(
        `https://api.xposedornot.com/v1/check-email/${encodeURIComponent(cleanEmail)}`,
      );

      if (checkRes.status === 404) {
        setResult({ status: "safe", breaches: [], email: cleanEmail });
        return;
      }

      if (!checkRes.ok) {
        throw new Error(`API responded with status: ${checkRes.status}`);
      }

      const checkData = await checkRes.json();

      if (checkData.Error === "Not found") {
        setResult({ status: "safe", breaches: [], email: cleanEmail });
      } else if (checkData.breaches) {
        const breachList: string[] = Array.isArray(checkData.breaches[0])
          ? checkData.breaches[0]
          : checkData.breaches;

        setResult({
          status: breachList.length > 0 ? "breached" : "safe",
          breaches: breachList,
          email: cleanEmail,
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
          ? "Network error (possibly CORS blocked). Please check connection."
          : msg,
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSelectBreach = async (breachName: string) => {
    const key = breachName.toLowerCase();
    const existing = detailsMap[key];

    if (existing) {
      setSelectedBreach(existing);
      return;
    }

    // If details not pre-cached, open modal and fetch breach detail from XposedOrNot
    setSelectedBreach({
      breach: breachName,
      details: "",
      domain: "",
      logo: `https://xposedornot.com/static/logos/${encodeURIComponent(breachName)}.png`,
      xposed_data: "",
      xposed_date: "",
      xposed_records: 0,
    });
    setModalLoading(true);

    try {
      const res = await fetch(
        `https://api.xposedornot.com/v1/breaches?breach_id=${encodeURIComponent(breachName)}`,
      );
      if (res.ok) {
        const d = await res.json();
        const single = d.exposedBreaches?.[0];
        if (single) {
          const detailItem: BreachItem = {
            breach: single.breachID || breachName,
            details: single.exposureDescription || "",
            domain: single.domain || "",
            industry: single.industry || "",
            logo:
              single.logo ||
              `https://xposedornot.com/static/logos/${encodeURIComponent(breachName)}.png`,
            password_risk: single.passwordRisk || "unknown",
            references: single.referenceURL || "",
            xposed_data: (single.exposedData || []).join(";"),
            xposed_date: single.breachedDate
              ? single.breachedDate.split("-")[0]
              : "",
            xposed_records: single.exposedRecords || 0,
          };
          setDetailsMap((prev) => ({ ...prev, [key]: detailItem }));
          setSelectedBreach(detailItem);
        }
      }
    } catch (err) {
      console.error("Failed to load breach info:", err);
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: "700px", margin: "2.5rem auto", padding: "0 1rem" }}>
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

      {/* Result: Breached (Grid of Clickable Badges as shown in screenshot) */}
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
              alignItems: "center",
              gap: "0.75rem",
              marginBottom: "1.25rem",
            }}
          >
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
                incidents:
              </p>
            </div>
          </div>

          {/* Breach Badges in flex wrap layout */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.5rem",
              marginTop: "0.75rem",
            }}
          >
            {result.breaches.map((breachName) => (
              <button
                key={breachName}
                type="button"
                onClick={() => handleSelectBreach(breachName)}
                className="badge badge-warning breach-badge-btn"
                title={`Click to view ${breachName} breach details`}
                style={{
                  fontSize: "0.85rem",
                  padding: "0.4rem 0.75rem",
                  borderRadius: "4px",
                  cursor: "pointer",
                  border: "1px solid rgba(245, 158, 11, 0.5)",
                  background: "rgba(245, 158, 11, 0.12)",
                  color: "#f59e0b",
                  fontWeight: 600,
                  letterSpacing: "0.5px",
                  textTransform: "uppercase",
                  transition: "all 0.15s ease",
                  outline: "none",
                }}
              >
                {breachName}
              </button>
            ))}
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
                {selectedBreach.logo && (
                  <img
                    src={selectedBreach.logo}
                    alt={selectedBreach.breach}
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
                    }}
                  />
                )}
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

            {modalLoading ? (
              <div
                style={{
                  padding: "2rem",
                  textAlign: "center",
                  color: "var(--text-secondary)",
                }}
              >
                Fetching incident details from XposedOrNot...
              </div>
            ) : (
              <>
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
                    <div
                      style={{
                        fontWeight: 600,
                        marginTop: "0.25rem",
                        fontSize: "0.95rem",
                      }}
                    >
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
                    <div
                      style={{
                        fontWeight: 600,
                        marginTop: "0.25rem",
                        fontSize: "0.95rem",
                      }}
                    >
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
                              selectedBreach.password_risk
                                .toLowerCase()
                                .includes("easy") ||
                              selectedBreach.password_risk
                                .toLowerCase()
                                .includes("plain")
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
                      <div
                        style={{
                          fontWeight: 600,
                          marginTop: "0.25rem",
                          fontSize: "0.95rem",
                        }}
                      >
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
              </>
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
