import { useAuth } from "@clerk/react";
import { useMutation } from "convex/react";
import React, { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import { Id } from "../../../../convex/_generated/dataModel";
import { StoredUser } from "./VismritInputModal";
import { removeVerifiedUser, setActiveUser } from "../userStorage";

interface DeleteDataModalProps {
  isOpen: boolean;
  currentUser: StoredUser | null;
  onClose: () => void;
  onSuccess: (deletedUserName?: string, deletedId?: Id<"users">) => void;
  onSwitchToInput: () => void;
}

export const DeleteDataModal: React.FC<DeleteDataModalProps> = ({
  isOpen,
  currentUser,
  onClose,
  onSuccess,
  onSwitchToInput,
}) => {
  const { userId: clerkUserId } = useAuth();
  const [manualId, setManualId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const deleteUser = useMutation(api.users.deleteUser);

  if (!isOpen) return null;

  const handleDelete = async () => {
    const idToDelete =
      currentUser?.id || (manualId.trim() as Id<"users">);

    if (!idToDelete) {
      setError("No user ID found to delete.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      await deleteUser({ id: idToDelete, ownerId: clerkUserId || undefined });

      const deletedName = currentUser?.name;

      if (currentUser?.id === idToDelete) {
        setActiveUser(null, clerkUserId);
      }
      removeVerifiedUser(idToDelete, clerkUserId);

      setManualId("");
      onSuccess(deletedName, idToDelete);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete user data."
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
        className="modal-container home-modal-delete"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="home-modal-header">
          <h2 className="home-modal-title-delete">
            Delete My Data (VisMrit)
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

        {currentUser ? (
          <div>
            <p style={{ color: "var(--text-primary)", marginBottom: "1rem" }}>
              Are you sure you want to permanently erase the encrypted user
              data entered via <strong>VisMrit-ME</strong>?
            </p>

            <div className="home-delete-box">
              <div className="home-delete-name">{currentUser.name}</div>
              <div className="home-delete-email">{currentUser.email}</div>
              <div className="home-delete-id">ID: {currentUser.id}</div>
            </div>

            <p className="home-delete-warning">
              This action is irreversible. The record will be permanently purged
              from the database.
            </p>

            <div
              className="home-modal-footer"
              style={{ borderTop: "none", paddingTop: 0 }}
            >
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleDelete}
                disabled={loading}
              >
                {loading ? "Deleting Data..." : "Permanently Delete Data"}
              </button>
            </div>
          </div>
        ) : (
          <div>
            <p
              style={{
                color: "var(--text-secondary)",
                marginBottom: "1.25rem",
              }}
            >
              No active user record was found in this browser session. You can
              enter your data first using <strong>VisMrit-ME</strong>, or specify
              a User ID manually below:
            </p>

            <div className="form-group">
              <label className="form-label" htmlFor="manual-id">
                User Record ID
              </label>
              <input
                id="manual-id"
                className="form-input"
                type="text"
                value={manualId}
                onChange={(e) => setManualId(e.target.value)}
                placeholder="e.g. k57... or enter ID"
              />
            </div>

            <div className="home-delete-manual-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onSwitchToInput}
              >
                Enter Data (VisMrit-ME)
              </button>

              <div className="home-delete-manual-btns">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={onClose}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleDelete}
                  disabled={loading || !manualId.trim()}
                >
                  {loading ? "Deleting..." : "Delete by ID"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
