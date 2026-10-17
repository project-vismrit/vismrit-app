import { useAction } from "convex/react";
import React, { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { setActiveUser } from "../userStorage";

interface UserFormProps {
  onUserAdded?: () => void;
}

export const UserForm: React.FC<UserFormProps> = ({ onUserAdded }) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");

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

      // Sync with VisMrit-ME active user record
      setActiveUser({
        id: userId,
        name: name.trim(),
        email: email.trim(),
      });

      setName("");
      setEmail("");
      setPhoneNumber("");
      setPinCode("");
      setState("");
      setCity("");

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

  return (
    <form onSubmit={handleSubmit}>
      {error && <p role="alert">{error}</p>}
      {success && <p role="status">{success}</p>}

      <div className="form-group">
        <label className="form-label" htmlFor="name">
          Name
        </label>
        <input
          id="name"
          className="form-input"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          required
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          className="form-input"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          required
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="phoneNumber">
          Phone Number
        </label>
        <input
          id="phoneNumber"
          className="form-input"
          type="tel"
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
          placeholder="Phone Number"
          required
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="pinCode">
          PIN Code
        </label>
        <input
          id="pinCode"
          className="form-input"
          type="text"
          value={pinCode}
          onChange={(e) => setPinCode(e.target.value)}
          placeholder="PIN Code"
          required
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="state">
          State
        </label>
        <input
          id="state"
          className="form-input"
          type="text"
          value={state}
          onChange={(e) => setState(e.target.value)}
          placeholder="State"
          required
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="city">
          City
        </label>
        <input
          id="city"
          className="form-input"
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City"
          required
        />
      </div>

      <button
        type="submit"
        className="btn btn-primary"
        style={{ width: "100%" }}
        disabled={loading}
      >
        {loading ? "Adding User..." : "Add User"}
      </button>
    </form>
  );
};
