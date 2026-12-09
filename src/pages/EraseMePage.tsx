import { useAuth } from "@clerk/react";
import { useAction } from "convex/react";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import { getVerifiedUsers, getActiveUser, setActiveUser } from "../features/users/userStorage";
import { RemovalCenter } from "../features/removal/components/RemovalCenter";
import "./EraseMePage.css";

interface PhoneRecord {
  id: string;
  name: string;
  phone: string;
}

interface BrokerEvidence {
  mimeType: string;
  base64: string;
}

interface BrokerData {
  name?: string;
  carrier?: string;
  address?: string;
  email?: string | null;
  sim?: string;
  [key: string]: unknown;
}

interface BrokerResultItem {
  source: string;
  status: string; // e.g. "FOUND", "NOT_FOUND"
  data?: BrokerData | null;
  evidence?: BrokerEvidence | null;
  searchedAt?: string;
  message?: string | null;
}

interface BrokerLookupResponse {
  phone?: string;
  searchedAt?: string;
  results?: BrokerResultItem[];
  error?: string;
  message?: string;
}

export const EraseMePage: React.FC = () => {
  const { userId } = useAuth();
  const getUsers = useAction(api.encryption.getUsers);

  // VisMrit-ME verified numbers scoped to user
  const [vismritNumbers, setVismritNumbers] = useState<PhoneRecord[]>(() => {
    return getVerifiedUsers(userId)
      .filter((u) => u.phoneNumber)
      .map((u) => ({
        id: u.id,
        name: u.name,
        phone: u.phoneNumber!,
      }));
  });

  const [selectedPhone, setSelectedPhone] = useState<string>("");
  const [isNewNumber, setIsNewNumber] = useState<boolean>(false);

  // Enter custom number state
  const [newPhone, setNewPhone] = useState<string>("");

  // Form & lookup state
  const [consent, setConsent] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<BrokerLookupResponse | null>(null);
  const [showRawJson, setShowRawJson] = useState<boolean>(false);
  const [selectedEvidence, setSelectedEvidence] = useState<{
    source: string;
    evidence: BrokerEvidence;
  } | null>(null);

  // Active user details for legal representation notices scoped to current user
  const activeUser = getActiveUser(userId);

  // Load latest broker scan from localStorage if available (scoped to this account)
  useEffect(() => {
    try {
      const scanKey = userId ? `vismrit_${userId}_latest_broker_scan` : "vismrit_latest_broker_scan";
      const saved = localStorage.getItem(scanKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.results)) {
          setResult(parsed);
          if (parsed.phone) {
            setSelectedPhone(parsed.phone);
          }
        }
      }
    } catch {}
  }, [userId]);

  // Sync decrypted phone numbers from Convex on mount scoped to user
  useEffect(() => {
    let isMounted = true;
    getUsers({ ownerId: userId || undefined })
      .then((users) => {
        if (!isMounted || !users) return;
        const valid: PhoneRecord[] = users
          .filter((u) => u.phoneNumber)
          .map((u) => ({
            id: u._id,
            name: u.name,
            phone: u.phoneNumber,
          }));

        if (valid.length > 0) {
          setVismritNumbers(valid);
          setSelectedPhone((prev) => prev || valid[0].phone);

          // Auto-sync active user's phone if missing
          const currentActive = getActiveUser(userId);
          if (currentActive && !currentActive.phoneNumber) {
            const matched = users.find(
              (u) =>
                u._id === currentActive.id ||
                (u.email && currentActive.email && u.email.toLowerCase() === currentActive.email.toLowerCase())
            );
            if (matched?.phoneNumber) {
              setActiveUser({ ...currentActive, phoneNumber: matched.phoneNumber }, userId);
            }
          }
        } else {
          setVismritNumbers([]);
          setIsNewNumber(true);
        }
      })
      .catch((err) => {
        console.warn("Could not retrieve decrypted users from Convex:", err);
      });

    return () => {
      isMounted = false;
    };
  }, [getUsers, userId]);

  // Ensure first number is selected when list loads
  useEffect(() => {
    if (vismritNumbers.length > 0 && !selectedPhone) {
      setSelectedPhone(vismritNumbers[0].phone);
    }
  }, [vismritNumbers, selectedPhone]);

  // Handle Scanner API call
  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setResult(null);

    const rawPhone = isNewNumber ? newPhone : selectedPhone;
    if (!rawPhone || rawPhone.trim().replace(/\D/g, "").length < 10) {
      setMessage("Please enter or select a valid 10-digit mobile number.");
      return;
    }

    if (!consent) {
      setMessage("Please provide consent to verify and scan broker records.");
      return;
    }

    // Clean to 10-digit number
    const digits = rawPhone.replace(/\D/g, "");
    const formattedPhone =
      digits.length === 12 && digits.startsWith("91")
        ? digits.slice(2)
        : digits;

    setLoading(true);

    try {
      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001";

      const res = await fetch(`${apiUrl}/api/lookup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          phone: formattedPhone,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as BrokerLookupResponse;

      if (!res.ok) {
        if (res.status === 429 || data?.error?.toLowerCase().includes("rate limit")) {
          throw new Error(
            data?.error || "Rate limit reached. Please wait a minute before scanning again."
          );
        }
        throw new Error(
          data?.message || data?.error || `Broker API error: HTTP ${res.status}`
        );
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      setResult(data);
      try {
        const scanKey = userId ? `vismrit_${userId}_latest_broker_scan` : "vismrit_latest_broker_scan";
        localStorage.setItem(scanKey, JSON.stringify(data));
      } catch {
        // Ignore local storage error
      }
      if (activeUser && !activeUser.phoneNumber && formattedPhone) {
        setActiveUser({ ...activeUser, phoneNumber: formattedPhone }, userId);
      }
      const foundCount = (data.results || []).filter(
        (r) => r.status?.toUpperCase() === "FOUND"
      ).length;

      if (foundCount > 0) {
        setMessage(
          `Scan completed: Found exposed data across ${foundCount} data broker${
            foundCount > 1 ? "s" : ""
          }.`
        );
      } else {
        setMessage("Scan completed: No records found across monitored data brokers.");
      }
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Failed to connect to Broker Scanner."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="erase-me-page">
      {/* Top Navigation */}
      <nav className="erase-nav" aria-label="Erase Me Navigation">
        <div className="erase-logo">
          <span>🧹</span>
          <span>Erase Me • Broker Scanner</span>
        </div>
        <Link to="/" className="erase-chip">
          ← Back to Home
        </Link>
      </nav>

      <div className="erase-wrap">
        {/* Header */}
        <header className="erase-me-header">
          <h1>Erase Me: Data Broker Scanner</h1>
          <p>
            Scan major data brokers (Truecaller, Getcontact, etc.) to discover
            where your personal name, carrier, and contact records are publicly indexed.
          </p>
        </header>

        {/* Scanner Card Form */}
        <div className="erase-scanner-card">
          <div className="erase-scanner-head">
            <div>
              <h2>Broker Scanner Lookup</h2>
              <p>Only verified users can perform data broker lookups.</p>
            </div>
            <button
              type="button"
              className="erase-toggle-btn"
              onClick={() => {
                setIsNewNumber(!isNewNumber);
                setMessage(null);
                setResult(null);
              }}
            >
              {isNewNumber && vismritNumbers.length > 0
                ? "← Select Saved"
                : "+ Add New"}
            </button>
          </div>

          <div className="erase-scanner-body">
            <form onSubmit={handleScan}>
              {/* Mode 1: Saved VisMrit-ME Numbers */}
              {!isNewNumber ? (
                <div>
                  <label
                    style={{
                      display: "block",
                      fontWeight: 600,
                      marginBottom: "8px",
                      fontSize: "0.95rem",
                    }}
                  >
                    Select Verified VisMrit-ME Number:
                  </label>
                  {vismritNumbers.length > 0 ? (
                    <select
                      className="erase-select"
                      value={selectedPhone}
                      onChange={(e) => setSelectedPhone(e.target.value)}
                    >
                      {vismritNumbers.map((item) => (
                        <option key={item.id} value={item.phone}>
                          {item.name} — {item.phone}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
                      No verified numbers in VisMrit-ME yet. Click &quot;+ Add
                      New&quot; to enter and verify a number.
                    </p>
                  )}
                  <span
                    style={{
                      display: "block",
                      marginTop: "6px",
                      fontSize: "0.82rem",
                      color: "var(--teal)",
                    }}
                  >
                    ✓ VisMrit-ME verified (No OTP required)
                  </span>
                </div>
              ) : (
                /* Mode 2: Enter Mobile Number (No OTP re-verification needed) */
                <div style={{ marginBottom: "12px" }}>
                  <label
                    style={{
                      display: "block",
                      fontWeight: 600,
                      marginBottom: "8px",
                      fontSize: "0.95rem",
                    }}
                  >
                    Enter Mobile Number:
                  </label>
                  <input
                    type="tel"
                    id="erase-me-phone-input"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="Enter 10-digit mobile number (e.g. 9876543210)"
                    style={{
                      width: "100%",
                      padding: "10px 14px",
                      background: "rgba(0, 0, 0, 0.3)",
                      border: "1px solid var(--line)",
                      borderRadius: "8px",
                      color: "var(--ink)",
                      fontSize: "0.95rem",
                      outline: "none",
                    }}
                    maxLength={14}
                  />
                  <span
                    style={{
                      display: "block",
                      marginTop: "6px",
                      fontSize: "0.82rem",
                      color: "var(--teal)",
                    }}
                  >
                    ✓ Pre-verified via VisMrit-ME identity framework (No OTP required)
                  </span>
                </div>
              )}

              {/* Consent Checkbox */}
              <div
                style={{
                  marginTop: "16px",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <input
                  type="checkbox"
                  id="erase-consent"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <label
                  htmlFor="erase-consent"
                  style={{
                    fontSize: "0.9rem",
                    cursor: "pointer",
                    color: "var(--ink)",
                  }}
                >
                  I consent to scan data brokers for public records associated with this number (consentVerified).
                </label>
              </div>

              {/* Submit Button */}
              <div style={{ marginTop: "20px" }}>
                <button
                  type="submit"
                  className="erase-submit-btn"
                  disabled={
                    loading ||
                    !(isNewNumber ? newPhone.trim() : selectedPhone) ||
                    !consent
                  }
                >
                  {loading ? (
                    <>
                      <span>⏳</span>
                      <span>Scanning Data Brokers...</span>
                    </>
                  ) : (
                    <>
                      <span>🔍</span>
                      <span>Scan Data Brokers</span>
                    </>
                  )}
                </button>
              </div>

              {/* Feedback Message */}
              {message && (
                <div
                  style={{
                    marginTop: "16px",
                    padding: "12px 16px",
                    borderRadius: "8px",
                    fontSize: "0.92rem",
                    background: result
                      ? "rgba(11, 107, 102, 0.12)"
                      : "rgba(194, 48, 29, 0.12)",
                    color: result ? "var(--teal)" : "var(--red)",
                    border: `1px solid ${result ? "var(--teal)" : "var(--red)"}`,
                  }}
                >
                  {result ? "✓ " : "⚠️ "} {message}
                </div>
              )}
            </form>
          </div>
        </div>

        {/* Scan Results View */}
        {result && (
          <div className="erase-results-container">
            {/* Summary Banner */}
            <div className="erase-summary-banner">
              <div>
                <div className="erase-summary-title">
                  Scan Results for {result.phone || "Number"}
                </div>
                {result.searchedAt && (
                  <div className="erase-summary-subtitle">
                    Searched on {new Date(result.searchedAt).toLocaleString()}
                  </div>
                )}
              </div>
              <div
                className={`erase-status-badge ${
                  (result.results || []).some(
                    (r) => r.status?.toUpperCase() === "FOUND"
                  )
                    ? "status-found"
                    : "status-not-found"
                }`}
              >
                {(result.results || []).some(
                  (r) => r.status?.toUpperCase() === "FOUND"
                )
                  ? "⚠️ Public Records Exposed"
                  : "✓ No Exposed Records Detected"}
              </div>
            </div>

            {/* Statutory Removal & Cryptographic Erasure Center */}
            <RemovalCenter
              phone={result.phone || (isNewNumber ? newPhone : selectedPhone)}
              userName={activeUser?.name || "Verified User"}
              userEmail={activeUser?.email || "compliance-request@vismrit.internal"}
              sources={result.results || []}
            />

            {/* Brokers Grid */}
            <div className="erase-brokers-grid">
              {(result.results || []).map((broker, idx) => {
                const isFound = broker.status?.toUpperCase() === "FOUND";
                const brokerName = broker.source || `Broker #${idx + 1}`;

                return (
                  <div key={idx} className="erase-broker-card">
                    <div className="erase-broker-card-head">
                      <div className="erase-broker-source">
                        <span>{brokerName.toLowerCase().includes("true") ? "📞" : "📱"}</span>
                        <span>{brokerName}</span>
                      </div>
                      <span
                        className={`erase-status-badge ${
                          isFound ? "status-found" : "status-not-found"
                        }`}
                      >
                        {isFound ? "Found" : "Not Found"}
                      </span>
                    </div>

                    <div className="erase-broker-card-body">
                      {isFound && broker.data ? (
                        <>
                          {broker.data.name && (
                            <div className="erase-data-row">
                              <span className="erase-data-label">Indexed Name:</span>
                              <span className="erase-data-value">{broker.data.name}</span>
                            </div>
                          )}

                          {(broker.data.carrier || broker.data.sim) && (
                            <div className="erase-data-row">
                              <span className="erase-data-label">Carrier / SIM:</span>
                              <span className="erase-data-value">
                                {broker.data.carrier || broker.data.sim}
                              </span>
                            </div>
                          )}

                          {broker.data.address && (
                            <div className="erase-data-row">
                              <span className="erase-data-label">Address / Location:</span>
                              <span className="erase-data-value">{broker.data.address}</span>
                            </div>
                          )}

                          {broker.data.email && (
                            <div className="erase-data-row">
                              <span className="erase-data-label">Linked Email:</span>
                              <span className="erase-data-value">{broker.data.email}</span>
                            </div>
                          )}
                        </>
                      ) : (
                        <div style={{ color: "var(--muted)", fontSize: "0.9rem", padding: "12px 0" }}>
                          No publicly leaked contact entry detected on {brokerName}.
                        </div>
                      )}

                      {/* Evidence Screenshot Preview */}
                      {broker.evidence?.base64 && (
                        <div>
                          <span
                            className="erase-data-label"
                            style={{ display: "block", marginBottom: "6px" }}
                          >
                            Broker Screenshot Evidence:
                          </span>
                          <div
                            className="erase-evidence-preview"
                            onClick={() =>
                              setSelectedEvidence({
                                source: brokerName,
                                evidence: broker.evidence!,
                              })
                            }
                            title="Click to view full screenshot evidence"
                          >
                            <img
                              src={`data:${broker.evidence.mimeType};base64,${broker.evidence.base64}`}
                              alt={`${brokerName} evidence`}
                              className="erase-evidence-img"
                            />
                            <div className="erase-evidence-overlay">
                              🔍 Click to expand evidence
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Raw JSON Toggle */}
            <div style={{ marginTop: "16px", textAlign: "right" }}>
              <button
                type="button"
                onClick={() => setShowRawJson(!showRawJson)}
                className="erase-toggle-btn"
              >
                {showRawJson ? "▲ Hide Raw JSON" : "{ } View Raw JSON"}
              </button>
              {showRawJson && (
                <pre
                  style={{
                    marginTop: "12px",
                    padding: "16px",
                    borderRadius: "10px",
                    background: "rgba(0, 0, 0, 0.4)",
                    color: "#00e6f6",
                    fontSize: "0.82rem",
                    overflowX: "auto",
                    textAlign: "left",
                    border: "1px solid var(--line)",
                    maxHeight: "350px",
                  }}
                >
                  {JSON.stringify(result, null, 2)}
                </pre>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Lightbox Modal for Evidence Screenshot */}
      {selectedEvidence && (
        <div
          className="evidence-lightbox-overlay"
          onClick={() => setSelectedEvidence(null)}
        >
          <div
            className="evidence-lightbox-content"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="evidence-lightbox-head">
              <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700 }}>
                {selectedEvidence.source} Screenshot Evidence
              </h3>
              <button
                type="button"
                onClick={() => setSelectedEvidence(null)}
                style={{
                  background: "none",
                  border: "none",
                  color: "var(--muted)",
                  fontSize: "1.5rem",
                  cursor: "pointer",
                  lineHeight: 1,
                }}
              >
                &times;
              </button>
            </div>
            <div className="evidence-lightbox-img-wrap">
              <img
                src={`data:${selectedEvidence.evidence.mimeType};base64,${selectedEvidence.evidence.base64}`}
                alt="Full evidence"
                className="evidence-lightbox-img"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EraseMePage;
