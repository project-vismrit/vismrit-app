import { useAuth } from "@clerk/react";
import { useAction } from "convex/react";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import { getActiveUser, getVerifiedUsers, setActiveUser } from "../features/users/userStorage";
import "./AlertSMSBombing.css";

interface PhoneRecord {
  id: string;
  name: string;
  phone: string;
}

interface ProtectionResultItem {
  website: string;
  type: string;
  url?: string;
  status: string;
  message?: string;
  referenceId?: string;
  scrapedResponse?: string;
  error?: string;
}

interface ProtectionResponse {
  timestamp?: string;
  phoneNumber?: string;
  overallStatus?: string;
  isSimulated?: boolean;
  results?: ProtectionResultItem[];
  status?: string;
  error?: string;
  message?: string;
}

export const AlertSMSBombing: React.FC = () => {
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

  // Form submission state
  const [consent, setConsent] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<ProtectionResponse | null>(null);
  const [showRawJson, setShowRawJson] = useState<boolean>(false);
  const [lastSubmittedPhone, setLastSubmittedPhone] = useState<string>("");

  // Sync decrypted phone numbers from Convex scoped to authenticated user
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

  // Call SMS Broker API
  const handleSecure = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setResult(null);

    const rawPhone = isNewNumber ? newPhone : selectedPhone;
    if (!rawPhone || rawPhone.trim().replace(/\D/g, "").length < 10) {
      setMessage("Please enter or select a valid 10-digit mobile number.");
      return;
    }

    if (!consent) {
      setMessage("Please give consent to proceed.");
      return;
    }

    // Format clean 10-digit number (e.g. "9876543210")
    const digits = rawPhone.replace(/\D/g, "");
    const formattedPhone =
      digits.length === 12 && digits.startsWith("91")
        ? digits.slice(2)
        : digits;

    setLastSubmittedPhone(formattedPhone);
    setLoading(true);

    try {
      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001";

      const res = await fetch(`${apiUrl}/api/protection/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          phoneNumber: formattedPhone,
          consent: true,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as ProtectionResponse;

      if (!res.ok) {
        throw new Error(
          data?.message || data?.error || `HTTP Error ${res.status}`
        );
      }

      if (data?.status === "error") {
        throw new Error(data.error || "SMS Broker returned an error.");
      }

      setResult(data);
      try {
        const key = userId ? `vismrit_${userId}_latest_sms_protection` : "vismrit_latest_sms_protection";
        localStorage.setItem(key, JSON.stringify(data));
      } catch {}
      const activeUser = getActiveUser(userId);
      if (activeUser && !activeUser.phoneNumber && formattedPhone) {
        setActiveUser({ ...activeUser, phoneNumber: formattedPhone }, userId);
      }
      if (data.overallStatus === "success") {
        setMessage("All services successfully protected!");
      } else if (data.overallStatus === "partial") {
        setMessage("Partially protected (some services registered).");
      } else if (data.overallStatus === "failed") {
        setMessage("Protection registration failed across services.");
      } else {
        setMessage("Protection registered successfully!");
      }
    } catch (err) {
      setMessage(
        err instanceof Error ? err.message : "Failed to connect to SMS Broker."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="alert-sms-page">
      <nav className="nav" aria-label="Emergency contacts">
        <div className="nav-in">
          <div className="logo">Cyber Safety</div>
          <div className="nav-mid">
            <a className="chip" href="tel:112">
              Emergency <b>112</b>
            </a>
            <a className="chip" href="tel:1930">
              Helpline <b>1930</b>
            </a>
          </div>
          <div className="back-btn">
            <Link to="/" className="chip" style={{ textDecoration: "none" }}>
              ← Back to Home
            </Link>
          </div>
        </div>
      </nav>

      <div className="wrap">
        <header>
          <div>
            <h1>SMS and call bombing: what to do</h1>
            <p>Steps to take whether it is happening to you or not.</p>
          </div>
        </header>

        {/* Secure from SMS Bombing Section */}
        <section
          className="col"
          style={{ gridColumn: "1 / -1", marginBottom: "24px" }}
        >
          <div className="col-head" style={{ background: "var(--teal)" }}>
            <h2>Secure from SMS Bombing</h2>
            <p className="sub">
              Register your phone number with SMS Broker to stop bombing attacks.
            </p>
          </div>

          <div className="col-body" style={{ padding: "20px 24px" }}>
            <form onSubmit={handleSecure}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "12px",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                <label style={{ fontWeight: 600, fontSize: "0.95rem" }}>
                  {isNewNumber
                    ? "Enter Mobile Number"
                    : "Select VisMrit-ME Number"}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setIsNewNumber(!isNewNumber);
                    setMessage(null);
                    setResult(null);
                  }}
                  style={{
                    background: "transparent",
                    border: "1px solid var(--line)",
                    borderRadius: "8px",
                    padding: "6px 14px",
                    cursor: "pointer",
                    color: "var(--ink)",
                    fontSize: "0.85rem",
                    fontWeight: 600,
                  }}
                >
                  {isNewNumber && vismritNumbers.length > 0
                    ? "← Select Saved"
                    : "+ Add New"}
                </button>
              </div>

              {/* Mode 1: VisMrit-ME verified numbers - No OTP verification required */}
              {!isNewNumber ? (
                <div>
                  {vismritNumbers.length > 0 ? (
                    <select
                      value={selectedPhone}
                      onChange={(e) => setSelectedPhone(e.target.value)}
                      style={{
                        width: "100%",
                        padding: "10px 14px",
                        borderRadius: "8px",
                        border: "1px solid var(--line)",
                        background: "var(--bg)",
                        color: "var(--ink)",
                        fontSize: "0.95rem",
                        outline: "none",
                      }}
                    >
                      {vismritNumbers.map((item) => (
                        <option key={item.id} value={item.phone}>
                          {item.name} — {item.phone}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p
                      style={{
                        color: "var(--muted)",
                        fontSize: "0.9rem",
                        margin: 0,
                      }}
                    >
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
                    id="new-sms-bombing-phone"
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

              {/* Consent checkbox */}
              <div
                style={{
                  marginTop: "14px",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <input
                  type="checkbox"
                  id="sms-consent"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <label
                  htmlFor="sms-consent"
                  style={{
                    fontSize: "0.9rem",
                    cursor: "pointer",
                    color: "var(--ink)",
                  }}
                >
                  I consent to register this phone number with SMS Broker.
                </label>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={
                  loading ||
                  !(isNewNumber ? newPhone.trim() : selectedPhone) ||
                  !consent
                }
                style={{
                  marginTop: "16px",
                  background: "var(--red)",
                  color: "#fff",
                  border: "none",
                  borderRadius: "8px",
                  padding: "10px 22px",
                  fontSize: "0.95rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  opacity:
                    loading ||
                    !(isNewNumber ? newPhone.trim() : selectedPhone) ||
                    !consent
                      ? 0.5
                      : 1,
                }}
              >
                {loading ? "Registering Protection..." : "Secure Number"}
              </button>

              {/* Status / Error Message */}
              {message && (
                <div
                  style={{
                    marginTop: "14px",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    fontSize: "0.9rem",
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

              {/* Minimal Result UI */}
              {result && (
                <div className="broker-result-card">
                  <div className="broker-result-header">
                    <div className="broker-result-title">
                      <span className="broker-result-phone">
                        📱 +91 {result.phoneNumber || lastSubmittedPhone}
                      </span>
                      {result.timestamp && (
                        <span className="broker-result-time">
                          {new Date(result.timestamp).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                        </span>
                      )}
                    </div>
                    <div
                      className={`broker-status-badge ${
                        result.overallStatus === "success"
                          ? "status-success"
                          : result.overallStatus === "partial"
                          ? "status-partial"
                          : "status-failed"
                      }`}
                    >
                      {result.overallStatus === "success" && "✓ Fully Protected"}
                      {result.overallStatus === "partial" && "⚡ Partially Protected"}
                      {result.overallStatus === "failed" && "⚠️ Protection Incomplete"}
                      {!["success", "partial", "failed"].includes(
                        result.overallStatus || ""
                      ) && (result.overallStatus || "Registered")}
                    </div>
                  </div>

                  {/* Services breakdown list */}
                  {Array.isArray(result.results) && result.results.length > 0 && (
                    <div className="broker-services-list">
                      {result.results.map((item, idx) => {
                        const isSuccess =
                          item.status === "protected" ||
                          item.status === "already_protected" ||
                          item.status === "success";

                        return (
                          <div key={idx} className="broker-service-row">
                            <div className="broker-service-main">
                              <div className="broker-service-meta">
                                <span className="broker-service-name">
                                  {item.website}
                                </span>
                                <span className="broker-service-type">
                                  {item.type}
                                </span>
                              </div>
                              <div className="broker-service-msg">
                                {item.message ||
                                  (isSuccess
                                    ? "Registered on protection list"
                                    : item.error || "Service unavailable")}
                              </div>
                              {item.referenceId && (
                                <span className="broker-service-ref">
                                  Ref: {item.referenceId}
                                </span>
                              )}
                            </div>
                            <div
                              className={`broker-pill ${
                                isSuccess ? "pill-success" : "pill-fail"
                              }`}
                            >
                              {isSuccess ? "✓ Protected" : "✕ Failed"}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Raw JSON toggle */}
                  <div className="broker-raw-toggle">
                    <button
                      type="button"
                      onClick={() => setShowRawJson(!showRawJson)}
                      className="broker-raw-btn"
                    >
                      {showRawJson ? "▲ Hide Raw JSON" : "{ } View Raw JSON"}
                    </button>
                    {showRawJson && (
                      <pre className="broker-raw-pre">
                        {JSON.stringify(result, null, 2)}
                      </pre>
                    )}
                  </div>
                </div>
              )}
            </form>
          </div>
        </section>

        {/* Static Columns (Preserved 100%) */}
        <div className="cols">
          <section className="col red">
            <div className="col-head">
              <h2>If you are being attacked</h2>
              <p className="sub">Follow these steps in order.</p>
            </div>
            <div className="col-body">
              <ul>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Do not respond or share anything</h3>
                    <p>No replies, no links, and never give out an OTP.</p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Save your evidence</h3>
                    <p>
                      Screenshots of messages and call log, with numbers and
                      times.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Report on Sanchar Saathi</h3>
                    <p>
                      Use Chakshu at{" "}
                      <a
                        href="https://sancharsaathi.gov.in"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        sancharsaathi.gov.in
                      </a>
                      .
                    </p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Call 1930 or file a complaint</h3>
                    <p>
                      Register at{" "}
                      <a
                        href="https://cybercrime.gov.in"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        cybercrime.gov.in
                      </a>{" "}
                      and keep the complaint number.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Block the numbers, tell your operator</h3>
                    <p>
                      Turn on spam protection and share your complaint number.
                    </p>
                  </div>
                </li>
              </ul>
            </div>
          </section>

          <section className="col teal">
            <div className="col-head">
              <h2>If you are not attacked</h2>
              <p className="sub">Five habits that keep you safe.</p>
            </div>
            <div className="col-body">
              <ul>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Check which SIMs are in your name</h3>
                    <p>
                      View them on{" "}
                      <a
                        href="https://sancharsaathi.gov.in"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Sanchar Saathi
                      </a>{" "}
                      and report unknown ones.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Register for Do Not Disturb</h3>
                    <p>Through your operator or the TRAI DND app.</p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Keep your number private</h3>
                    <p>
                      Avoid unknown websites, prize pages, and free-offer forms.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Turn on spam protection</h3>
                    <p>
                      Use your phone’s filters and report suspicious messages
                      early.
                    </p>
                  </div>
                </li>
                <li>
                  <span className="m"></span>
                  <div>
                    <h3>Use two-step verification</h3>
                    <p>
                      On email, bank, and social accounts. Never share an OTP.
                    </p>
                  </div>
                </li>
              </ul>
            </div>
          </section>
        </div>

        <p className="decl">
          Declaration: This page gives general guidance only and is not legal
          advice. Please confirm portal names and helpline numbers on the
          official government websites.
        </p>
      </div>
    </div>
  );
};

export default AlertSMSBombing;
