import { useAuth } from "@clerk/react";
import { useAction } from "convex/react";
import React, { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { setActiveUser } from "../userStorage";
import { OtpField, normalizePhoneNumber } from "./OtpField";

interface UserFormProps {
  onUserAdded?: () => void;
}

export const UserForm: React.FC<UserFormProps> = ({ onUserAdded }) => {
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
  const [success, setSuccess] = useState("");

  const createUser = useAction(api.encryption.createUser);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSuccess("");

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
        "Please verify both your email address and mobile number with OTP before adding the identity."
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

      // Sync with VisMrit-ME active user record
      setActiveUser(
        {
          id: userId,
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phoneNumber: normalizedPhone,
        },
        clerkUserId
      );

      setName("");
      setEmail("");
      setPhoneNumber("");
      setPinCode("");
      setState("");
      setCity("");
      setIsEmailVerified(false);
      setIsPhoneVerified(false);

      setSuccess("User added and set as active VisMrit-ME identity!");
      onUserAdded?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to add user. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const allVerified = isEmailVerified && isPhoneVerified;

  return (
    <form onSubmit={handleSubmit}>
      {error && (
        <p className="home-modal-error" role="alert" style={{ marginBottom: "1rem" }}>
          {error}
        </p>
      )}
      {success && (
        <p
          className="badge-success"
          role="status"
          style={{
            padding: "0.75rem 1rem",
            borderRadius: "var(--radius-sm)",
            marginBottom: "1rem",
          }}
        >
          {success}
        </p>
      )}

      <div className="form-group">
        <label className="form-label" htmlFor="name">
          Full Name *
        </label>
        <input
          id="name"
          className="form-input"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          required
          disabled={loading}
        />
      </div>

      <div className="form-group">
        <OtpField
          channel="email"
          label="Email Address"
          id="user-form-email"
          value={email}
          onChange={setEmail}
          placeholder="Email Address"
          type="email"
          isVerified={isEmailVerified}
          onVerifiedChange={setIsEmailVerified}
          disabled={loading}
          required
        />
      </div>

      <div className="form-group">
        <OtpField
          channel="sms"
          label="Phone Number"
          id="user-form-phone"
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
        <label className="form-label" htmlFor="pinCode">
          PIN Code *
        </label>
        <input
          id="pinCode"
          className="form-input"
          type="text"
          value={pinCode}
          onChange={(e) => setPinCode(e.target.value)}
          placeholder="PIN Code"
          required
          disabled={loading}
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="state">
          State *
        </label>
        <input
          id="state"
          className="form-input"
          type="text"
          value={state}
          onChange={(e) => setState(e.target.value)}
          placeholder="State"
          required
          disabled={loading}
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="city">
          City *
        </label>
        <input
          id="city"
          className="form-input"
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City"
          required
          disabled={loading}
        />
      </div>

      <div
        className={`otp-form-summary ${allVerified ? "all-verified" : ""}`}
        style={{ marginBottom: "1.25rem" }}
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

      <button
        type="submit"
        className="btn btn-primary"
        style={{ width: "100%" }}
        disabled={loading || !allVerified}
        title={
          !allVerified
            ? "Verify both email and mobile number with OTP to continue"
            : "Add User"
        }
      >
        {loading ? "Adding User..." : "Add User"}
      </button>
    </form>
  );
};
