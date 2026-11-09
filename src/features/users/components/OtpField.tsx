import { useAuth } from "@clerk/react";
import React, { useEffect, useState } from "react";
import "./OtpField.css";

interface OtpFieldProps {
  channel: "email" | "sms";
  label: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: "text" | "email" | "tel";
  isVerified: boolean;
  onVerifiedChange: (verified: boolean) => void;
  disabled?: boolean;
  required?: boolean;
}

export const normalizePhoneNumber = (raw: string): string => {
  const cleaned = raw.replace(/[\s\-()]/g, "");
  if (/^\d{10}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  if (/^[1-9]\d{7,14}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  return cleaned;
};

export const OtpField: React.FC<OtpFieldProps> = ({
  channel,
  label,
  id,
  value,
  onChange,
  placeholder,
  type = "text",
  isVerified,
  onVerifiedChange,
  disabled = false,
  required = true,
}) => {
  const { getToken } = useAuth();

  const [isOpenBox, setIsOpenBox] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    text: string;
    type: "info" | "error";
  } | null>(null);

  // Countdown timer for resend
  useEffect(() => {
    if (countdown <= 0) return;
    const interval = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [countdown]);

  const validateTarget = (): { isValid: boolean; normalized: string; errorMsg?: string } => {
    const trimmed = value.trim();
    if (!trimmed) {
      return {
        isValid: false,
        normalized: "",
        errorMsg: `Please enter your ${channel === "email" ? "email address" : "phone number"}.`,
      };
    }

    if (channel === "email") {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(trimmed)) {
        return {
          isValid: false,
          normalized: trimmed,
          errorMsg: "Please enter a valid email address.",
        };
      }
      return { isValid: true, normalized: trimmed.toLowerCase() };
    }

    const normalizedPhone = normalizePhoneNumber(trimmed);
    const phoneRegex = /^\+[1-9]\d{7,14}$/;
    if (!phoneRegex.test(normalizedPhone)) {
      return {
        isValid: false,
        normalized: normalizedPhone,
        errorMsg: "Please enter a valid phone number (e.g. +91 9876543210).",
      };
    }

    return { isValid: true, normalized: normalizedPhone };
  };

  const handleSendOtp = async () => {
    setMessage(null);
    const { isValid, normalized, errorMsg } = validateTarget();

    if (!isValid) {
      setMessage({ text: errorMsg || "Invalid input.", type: "error" });
      return;
    }

    setSending(true);

    try {
      const token = await getToken();
      if (!token) {
        throw new Error("Unable to retrieve session token. Please sign in again.");
      }

      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001";
      const response = await fetch(`${apiUrl}/api/otp/send`, {
        method: "POST",
        credentials: "include",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          channel,
          destination: normalized,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Failed to send verification code.");
      }

      setIsOpenBox(true);
      setCountdown(30);
      if (data.devCode) {
        setDevCode(data.devCode);
      }
      setMessage({
        text: `Verification code sent to ${normalized}`,
        type: "info",
      });
    } catch (err) {
      if (
        import.meta.env.DEV &&
        err instanceof Error &&
        (err.message.includes("Failed to fetch") ||
          err.message.includes("NetworkError") ||
          err.message.includes("Load failed"))
      ) {
        setIsOpenBox(true);
        setCountdown(30);
        setDevCode("123456");
        setMessage({
          text: `[Dev Mode] Verification code sent to ${normalized}. Code: 123456`,
          type: "info",
        });
        return;
      }
      setMessage({
        text: err instanceof Error ? err.message : "Failed to send OTP.",
        type: "error",
      });
    } finally {
      setSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    setMessage(null);
    const code = otpCode.trim();

    if (!code || !/^\d{6}$/.test(code)) {
      setMessage({
        text: "Please enter a valid 6-digit verification code.",
        type: "error",
      });
      return;
    }

    const { normalized } = validateTarget();
    setVerifying(true);

    try {
      if (import.meta.env.DEV && devCode && code === devCode) {
        onVerifiedChange(true);
        setIsOpenBox(false);
        setDevCode(null);
        setOtpCode("");
        setMessage({
          text: `${channel === "email" ? "Email" : "Phone number"} successfully verified! (Dev Mode)`,
          type: "info",
        });
        return;
      }

      const token = await getToken();
      if (!token) {
        throw new Error("Unable to retrieve session token. Please sign in again.");
      }

      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001";
      const response = await fetch(`${apiUrl}/api/otp/verify`, {
        method: "POST",
        credentials: "include",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          channel,
          destination: normalized,
          code,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Incorrect or expired code.");
      }

      // Successfully verified
      onVerifiedChange(true);
      setIsOpenBox(false);
      setDevCode(null);
      setOtpCode("");
      setMessage({
        text: `${channel === "email" ? "Email" : "Phone number"} successfully verified!`,
        type: "info",
      });
    } catch (err) {
      setMessage({
        text: err instanceof Error ? err.message : "Verification failed.",
        type: "error",
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
    if (isVerified) {
      onVerifiedChange(false);
    }
    if (isOpenBox) {
      setIsOpenBox(false);
      setDevCode(null);
    }
    setMessage(null);
  };

  const handleResetVerification = () => {
    onVerifiedChange(false);
    setIsOpenBox(false);
    setOtpCode("");
    setDevCode(null);
    setMessage(null);
  };

  return (
    <div className="otp-field-container">
      <div className="otp-label-row">
        <label className="form-label" htmlFor={id} style={{ marginBottom: 0 }}>
          {label} {required && "*"}
        </label>
        {isVerified ? (
          <span className="otp-verified-pill">
            ✓ Verified
          </span>
        ) : (
          <span className="otp-pending-pill">
            OTP Required
          </span>
        )}
      </div>

      <div className="otp-input-group">
        <input
          id={id}
          className={`form-input otp-main-input ${isVerified ? "is-verified" : ""}`}
          type={type}
          value={value}
          onChange={handleInputChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled || isVerified}
        />

        {isVerified ? (
          <button
            type="button"
            className="otp-btn-change"
            onClick={handleResetVerification}
            disabled={disabled}
            title="Click to edit and re-verify"
          >
            Change
          </button>
        ) : (
          <button
            type="button"
            className="otp-btn-send"
            onClick={handleSendOtp}
            disabled={disabled || sending || countdown > 0}
          >
            {sending
              ? "Sending..."
              : countdown > 0
                ? `Resend in ${countdown}s`
                : isOpenBox
                  ? "Resend OTP"
                  : "Verify OTP"}
          </button>
        )}
      </div>

      {/* Expanded OTP Code Input Section */}
      {!isVerified && isOpenBox && (
        <div className="otp-verify-box">
          <div className="otp-verify-header">
            <span>Enter 6-digit OTP code</span>
            {countdown > 0 ? (
              <span>Resend in {countdown}s</span>
            ) : (
              <button
                type="button"
                className="otp-btn-resend"
                onClick={handleSendOtp}
                disabled={sending}
              >
                Resend Code
              </button>
            )}
          </div>

          {devCode && (
            <div className="otp-dev-badge">
              <span>Dev OTP: <strong>{devCode}</strong></span>
              <button
                type="button"
                className="otp-dev-autofill-btn"
                onClick={() => setOtpCode(devCode)}
              >
                Auto-fill
              </button>
            </div>
          )}

          <div className="otp-code-row">
            <input
              type="text"
              className="form-input otp-code-input"
              value={otpCode}
              onChange={(e) => {
                const numeric = e.target.value.replace(/\D/g, "").slice(0, 6);
                setOtpCode(numeric);
              }}
              placeholder="000000"
              maxLength={6}
              autoFocus
            />
            <button
              type="button"
              className="otp-btn-verify"
              onClick={handleVerifyOtp}
              disabled={verifying || otpCode.length !== 6}
            >
              {verifying ? "Checking..." : "Confirm OTP"}
            </button>
          </div>
        </div>
      )}

      {message && (
        <div className={`otp-status-msg ${message.type}`}>
          {message.text}
        </div>
      )}
    </div>
  );
};
