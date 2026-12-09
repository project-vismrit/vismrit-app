import { useAuth } from "@clerk/react";
import { useAction } from "convex/react";
import React, { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { ActiveUser, setActiveUser } from "../userStorage";
import { OtpField, normalizePhoneNumber } from "./OtpField";

export type StoredUser = ActiveUser;

interface VismritInputModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: StoredUser) => void;
}

export const VismritInputModal: React.FC<VismritInputModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { userId: clerkUserId } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");

  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const createUser = useAction(api.encryption.createUser);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (
      !name.trim() ||
      !email.trim() ||
      !phoneNumber.trim() ||
      !pinCode.trim() ||
      !state.trim() ||
      !city.trim()
    ) {
      setError("Please fill in all fields.");
      return;
    }

    if (!isEmailVerified || !isPhoneVerified) {
      setError(
        "Please verify both your email address and mobile number with OTP before continuing."
      );
      return;
    }

    try {
      setLoading(true);

      const normalizedPhone = normalizePhoneNumber(phoneNumber.trim());

      const userId = await createUser({
        ownerId: clerkUserId || undefined,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phoneNumber: normalizedPhone,
        pinCode: pinCode.trim(),
        state: state.trim(),
        city: city.trim(),
      });

      const userRecord: StoredUser = {
        id: userId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phoneNumber: normalizedPhone,
      };

      // Sync active VisMrit identity scoped to authenticated user
      setActiveUser(userRecord, clerkUserId);

      // Reset form
      setName("");
      setEmail("");
      setPhoneNumber("");
      setPinCode("");
      setState("");
      setCity("");
      setIsEmailVerified(false);
      setIsPhoneVerified(false);

      onSuccess(userRecord);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to encrypt and store data."
      );
    } finally {
      setLoading(false);
    }
  };

  const allVerified = isEmailVerified && isPhoneVerified;

  return (
    <div
      className="modal-overlay"
      onClick={() => !loading && onClose()}
    >
      <div
        className="modal-container home-modal-input"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="home-modal-header">
          <h2 className="home-modal-title-input">
            VisMrit-ME: Enter Your Data
          </h2>
          <button
            type="button"
            className="home-modal-close-btn"
            onClick={onClose}
            disabled={loading}
          >
            &times;
          </button>
        </div>

        {error && (
          <p className="home-modal-error" role="alert">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit}>
          <div className="home-form-grid">
            <div className="form-group home-form-full">
              <label className="form-label" htmlFor="input-name">
                Full Name *
              </label>
              <input
                id="input-name"
                className="form-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Shivam Kumar"
                required
                disabled={loading}
              />
            </div>

            <div className="form-group home-form-full">
              <OtpField
                channel="email"
                label="Email Address"
                id="input-email"
                value={email}
                onChange={setEmail}
                placeholder="e.g. shivam@example.com"
                type="email"
                isVerified={isEmailVerified}
                onVerifiedChange={setIsEmailVerified}
                disabled={loading}
                required
              />
            </div>

            <div className="form-group home-form-full">
              <OtpField
                channel="sms"
                label="Phone Number"
                id="input-phone"
                value={phoneNumber}
                onChange={setPhoneNumber}
                placeholder="+91 9876543210"
                type="tel"
                isVerified={isPhoneVerified}
                onVerifiedChange={setIsPhoneVerified}
                disabled={loading}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="input-pincode">
                PIN Code *
              </label>
              <input
                id="input-pincode"
                className="form-input"
                type="text"
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                placeholder="110001"
                required
                disabled={loading}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="input-state">
                State *
              </label>
              <input
                id="input-state"
                className="form-input"
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="e.g. Delhi"
                required
                disabled={loading}
              />
            </div>

            <div className="form-group home-form-full">
              <label className="form-label" htmlFor="input-city">
                City *
              </label>
              <input
                id="input-city"
                className="form-input"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. New Delhi"
                required
                disabled={loading}
              />
            </div>
          </div>

          <div
            className={`otp-form-summary ${allVerified ? "all-verified" : ""}`}
          >
            <div className="otp-summary-item">
              <span className={isEmailVerified ? "otp-check-icon" : "otp-cross-icon"}>
                {isEmailVerified ? "✓" : "○"}
              </span>
              <span>
                Email OTP: <strong>{isEmailVerified ? "Verified" : "Pending"}</strong>
              </span>
            </div>
            <div className="otp-summary-item">
              <span className={isPhoneVerified ? "otp-check-icon" : "otp-cross-icon"}>
                {isPhoneVerified ? "✓" : "○"}
              </span>
              <span>
                Mobile OTP: <strong>{isPhoneVerified ? "Verified" : "Pending"}</strong>
              </span>
            </div>
          </div>

          <div className="home-modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || !allVerified}
              title={
                !allVerified
                  ? "Verify both email and mobile number with OTP to continue"
                  : "Encrypt and store identity"
              }
            >
              {loading ? "Encrypting & Storing..." : "Encrypt & Store Data"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
