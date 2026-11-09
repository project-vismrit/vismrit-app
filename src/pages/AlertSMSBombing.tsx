import { useAction } from "convex/react";
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import { OtpField } from "../features/users/components/OtpField";
import { getVerifiedUsers } from "../features/users/userStorage";
import "./AlertSMSBombing.css";

interface VerifiedPhoneUser {
  id: string;
  name: string;
  phone: string;
}

export const AlertSMSBombing: React.FC = () => {
  const getUsers = useAction(api.encryption.getUsers);

  // VisMrit-ME verified numbers
  const [savedNumbers, setSavedNumbers] = useState<VerifiedPhoneUser[]>(() => {
    return getVerifiedUsers()
      .filter((u) => u.phoneNumber)
      .map((u) => ({
        id: u.id,
        name: u.name,
        phone: u.phoneNumber!,
      }));
  });

  const [selectedPhone, setSelectedPhone] = useState<string>("");
  const [isAddingNew, setIsAddingNew] = useState<boolean>(false);

  // New number verification state
  const [manualPhone, setManualPhone] = useState<string>("");
  const [isPhoneVerified, setIsPhoneVerified] = useState<boolean>(false);

  // Consent & API submission state
  const [consent, setConsent] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [apiResponse, setApiResponse] = useState<unknown | null>(null);

  // Broker API endpoint configuration (supports custom IP/port from another laptop)
  const [endpointUrl, setEndpointUrl] = useState<string>(() => {
    return (
      localStorage.getItem("sms_broker_url") ||
      import.meta.env.VITE_SMS_BROKER_URL ||
      "http://localhost:5000/api/protect"
    );
  });
  const [showConfig, setShowConfig] = useState<boolean>(false);

  // Sync decrypted phone numbers from Convex on mount
  useEffect(() => {
    let isMounted = true;
    getUsers({})
      .then((users) => {
        if (!isMounted || !users) return;
        const valid: VerifiedPhoneUser[] = users
          .filter((u) => u.phoneNumber)
          .map((u) => ({
            id: u._id,
            name: u.name,
            phone: u.phoneNumber,
          }));

        if (valid.length > 0) {
          setSavedNumbers(valid);
          setSelectedPhone((prev) => prev || valid[0].phone);
        } else {
          // If no saved numbers exist, default to adding new
          setIsAddingNew(true);
        }
      })
      .catch((err) => {
        console.warn("Could not retrieve decrypted users from Convex:", err);
      });

    return () => {
      isMounted = false;
    };
  }, [getUsers]);

  // Set initial selected phone if saved numbers exist
  useEffect(() => {
    if (savedNumbers.length > 0 && !selectedPhone) {
      setSelectedPhone(savedNumbers[0].phone);
    }
  }, [savedNumbers, selectedPhone]);

  // Handle Protection Trigger
  const handleProtect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setApiResponse(null);

    const raw = isAddingNew ? manualPhone : selectedPhone;
    if (!raw) {
      setError("Please select or enter a mobile number.");
      return;
    }

    if (isAddingNew && !isPhoneVerified) {
      setError("Please verify your mobile number with OTP first.");
      return;
    }

    if (!consent) {
      setError("Consent is required to register with SMS Broker.");
      return;
    }

    // Extract 10-digit clean phone number (matches sample: "9876543210")
    const digits = raw.replace(/\D/g, "");
    const formattedPhone =
      digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;

    if (!/^\d{10}$/.test(formattedPhone)) {
      setError("Please ensure the phone number contains a valid 10-digit mobile number.");
      return;
    }

    setLoading(true);

    try {
      const targetUrl = endpointUrl.trim();
      const payload = {
        phoneNumber: formattedPhone,
        consent: true,
      };

      const response = await fetch(targetUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key":
            "f9821c41756340d3cbc5da20223bcb4f5a7500ca61a3e5733b6fe96850726d2e",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const errorMsg =
          data?.message ||
          data?.error ||
          `Server returned error HTTP ${response.status}`;
        throw new Error(errorMsg);
      }

      setApiResponse(data || { success: true, status: "Protection Activated" });
      setSuccess(
        `SMS Bombing Protection active for +91 ${formattedPhone}! The broker has registered your number.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to connect to SMS Broker.";
      if (
        msg.toLowerCase().includes("failed to fetch") ||
        msg.toLowerCase().includes("networkerror") ||
        msg.toLowerCase().includes("load failed")
      ) {
        setError(
          `Unable to reach the SMS broker API at ${endpointUrl}. Please ensure the server on your other laptop is running and accessible on your network.`
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUrlChange = (newUrl: string) => {
    setEndpointUrl(newUrl);
    localStorage.setItem("sms_broker_url", newUrl);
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

        {/* Secure from SMS Bombing Action Card */}
        <section className="protect-card">
          <div className="protect-card-header">
            <div>
              <h2 className="protect-card-title">
                <span>🛡️</span> Secure from SMS Bombing
              </h2>
              <p className="protect-card-subtitle">
                Shield your mobile number from flooding attacks by registering with our SMS Broker protection service.
              </p>
            </div>

            <button
              type="button"
              className="toggle-mode-btn"
              onClick={() => {
                setIsAddingNew(!isAddingNew);
                setError(null);
                setSuccess(null);
              }}
            >
              {isAddingNew && savedNumbers.length > 0
                ? "← Select VisMrit-ME Number"
                : "+ Add New Number"}
            </button>
          </div>

          <form onSubmit={handleProtect}>
            {/* Mode 1: Select Verified Number from VisMrit-ME */}
            {!isAddingNew && (
              <div>
                <label className="form-label-custom" htmlFor="vismrit-number-select">
                  Select Verified Number from VisMrit-ME
                </label>
                <div className="protect-form-grid">
                  <div>
                    {savedNumbers.length > 0 ? (
                      <select
                        id="vismrit-number-select"
                        className="form-select-custom"
                        value={selectedPhone}
                        onChange={(e) => setSelectedPhone(e.target.value)}
                        disabled={loading}
                      >
                        {savedNumbers.map((user) => (
                          <option key={user.id} value={user.phone}>
                            {user.name} — {user.phone}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div
                        style={{
                          padding: "10px 14px",
                          borderRadius: "10px",
                          background: "var(--bg)",
                          border: "1px dashed var(--line)",
                          fontSize: "0.9rem",
                          color: "var(--muted)",
                        }}
                      >
                        No saved phone numbers found in VisMrit-ME. Click &quot;+ Add New Number&quot; to verify and protect.
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="btn-submit-protect"
                    disabled={loading || !consent || savedNumbers.length === 0}
                  >
                    {loading ? "Protecting..." : "⚡ Activate Protection"}
                  </button>
                </div>

                <div style={{ marginTop: "8px", fontSize: "0.82rem", color: "var(--teal)" }}>
                  ✓ VisMrit-ME Verified identity (No OTP verification required)
                </div>
              </div>
            )}

            {/* Mode 2: Add New Number with Mandatory OTP Verification */}
            {isAddingNew && (
              <div>
                <div style={{ marginBottom: "12px" }}>
                  <OtpField
                    channel="sms"
                    label="Mobile Number to Protect"
                    id="sms-protect-manual-phone"
                    value={manualPhone}
                    onChange={(val) => {
                      setManualPhone(val);
                      setIsPhoneVerified(false);
                      setError(null);
                    }}
                    placeholder="Enter 10-digit mobile number"
                    type="tel"
                    isVerified={isPhoneVerified}
                    onVerifiedChange={setIsPhoneVerified}
                    disabled={loading}
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="submit"
                    className="btn-submit-protect"
                    disabled={loading || !consent || !isPhoneVerified}
                  >
                    {loading ? "Protecting..." : "⚡ Activate Protection"}
                  </button>
                </div>
              </div>
            )}

            {/* Consent Checkbox */}
            <label className="consent-row">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                disabled={loading}
              />
              <span>
                I give consent to register this phone number with the SMS Broker shield to mitigate flooding attacks.
              </span>
            </label>

            {/* Error Message */}
            {error && (
              <div
                style={{
                  marginTop: "14px",
                  padding: "10px 14px",
                  borderRadius: "8px",
                  background: "rgba(194, 48, 29, 0.12)",
                  border: "1px solid var(--red)",
                  color: "var(--red)",
                  fontSize: "0.88rem",
                }}
                role="alert"
              >
                ⚠️ {error}
              </div>
            )}

            {/* Success Message & API JSON Response */}
            {success && (
              <div
                style={{
                  marginTop: "14px",
                  padding: "12px 16px",
                  borderRadius: "8px",
                  background: "rgba(11, 107, 102, 0.15)",
                  border: "1px solid var(--teal)",
                  color: "var(--teal)",
                  fontSize: "0.92rem",
                  fontWeight: 600,
                }}
              >
                ✓ {success}
              </div>
            )}

            {apiResponse != null && (
              <div className="result-box">
                <div className="result-box-header">
                  <strong style={{ fontSize: "0.85rem", color: "var(--ink)" }}>
                    📡 SMS Broker API Response:
                  </strong>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      padding: "2px 8px",
                      borderRadius: "6px",
                      background: "var(--teal)",
                      color: "#fff",
                    }}
                  >
                    HTTP 200 OK
                  </span>
                </div>
                <pre>{JSON.stringify(apiResponse, null, 2)}</pre>
              </div>
            )}

            {/* Configurable Endpoint Drawer */}
            <div style={{ marginTop: "12px" }}>
              <button
                type="button"
                className="endpoint-toggle-link"
                onClick={() => setShowConfig(!showConfig)}
              >
                {showConfig ? "▾ Hide Broker API Endpoint" : "⚙️ Configure Broker API Endpoint (IP/Port)"}
              </button>

              {showConfig && (
                <div style={{ marginTop: "6px" }}>
                  <input
                    type="text"
                    className="endpoint-input"
                    value={endpointUrl}
                    onChange={(e) => handleUrlChange(e.target.value)}
                    placeholder="http://<laptop-ip>:<port>/api/protect"
                  />
                  <span style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                    Default: {import.meta.env.VITE_SMS_BROKER_URL || "http://localhost:5000/api/protect"}. Stored in local preferences.
                  </span>
                </div>
              )}
            </div>
          </form>
        </section>

        {/* Existing Content: Columns (Preserved 100%) */}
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
