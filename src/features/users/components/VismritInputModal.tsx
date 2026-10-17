import { useAction } from "convex/react";
import React, { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { ActiveUser, setActiveUser } from "../userStorage";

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
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");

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

    try {
      setLoading(true);

      const userId = await createUser({
        name: name.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        pinCode: pinCode.trim(),
        state: state.trim(),
        city: city.trim(),
      });

      const userRecord: StoredUser = {
        id: userId,
        name: name.trim(),
        email: email.trim(),
      };

      // Sync active VisMrit identity
      setActiveUser(userRecord);

      // Reset form
      setName("");
      setEmail("");
      setPhoneNumber("");
      setPinCode("");
      setState("");
      setCity("");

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
              />
            </div>

            <div className="form-group home-form-full">
              <label className="form-label" htmlFor="input-email">
                Email Address *
              </label>
              <input
                id="input-email"
                className="form-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. shivam@example.com"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="input-phone">
                Phone Number *
              </label>
              <input
                id="input-phone"
                className="form-input"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+91 9876543210"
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
              />
            </div>

            <div className="form-group">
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
              />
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
              disabled={loading}
            >
              {loading ? "Encrypting & Storing..." : "Encrypt & Store Data"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
