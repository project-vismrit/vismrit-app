import { useAuth } from "@clerk/react";
import { useAction } from "convex/react";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import { DeleteDataModal } from "../features/users/components/DeleteDataModal";
import {
  StoredUser,
  VismritInputModal,
} from "../features/users/components/VismritInputModal";
import {
  getActiveUser,
  setActiveUser,
  USER_UPDATED_EVENT,
} from "../features/users/userStorage";
import "./HomePage.css";

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { userId } = useAuth();
  const [currentUser, setCurrentUser] = useState<StoredUser | null>(() =>
    getActiveUser(userId),
  );
  const [isInputModalOpen, setIsInputModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const getUsers = useAction(api.encryption.getUsers);

  // Sync active user when userId changes
  useEffect(() => {
    setCurrentUser(getActiveUser(userId));
  }, [userId]);

  // Sync active user from storage & global events
  useEffect(() => {
    const syncUser = () => {
      setCurrentUser(getActiveUser(userId));
    };

    window.addEventListener(USER_UPDATED_EVENT, syncUser);
    window.addEventListener("storage", syncUser);

    return () => {
      window.removeEventListener(USER_UPDATED_EVENT, syncUser);
      window.removeEventListener("storage", syncUser);
    };
  }, [userId]);

  // Re-hydrate active user from Convex database if missing or out of sync
  useEffect(() => {
    let isMounted = true;
    if (userId) {
      getUsers({ ownerId: userId })
        .then((users) => {
          if (!isMounted || !users) return;
          if (users.length > 0) {
            const current = getActiveUser(userId);
            if (!current || !users.some((u) => u._id === current.id)) {
              const latest = users[0];
              const record: StoredUser = {
                id: latest._id,
                name: latest.name,
                email: latest.email,
                phoneNumber: latest.phoneNumber,
              };
              setActiveUser(record, userId);
              setCurrentUser(record);
            }
          }
        })
        .catch((err) => {
          console.warn("Could not sync active user from Convex:", err);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [getUsers, userId]);

  const handleInputSuccess = (userRecord: StoredUser) => {
    setActiveUser(userRecord, userId);

    setFeedback({
      type: "success",
      message: `Data encrypted & stored for ${userRecord.name}! Record ID: ${userRecord.id}`,
    });
  };

  const handleDeleteSuccess = (
    deletedUserName?: string,
    deletedId?: string,
  ) => {
    if (currentUser?.id === deletedId) {
      setActiveUser(null, userId);
    }

    setFeedback({
      type: "info",
      message: deletedUserName
        ? `User data for "${deletedUserName}" has been Forgotten.`
        : `Record ${deletedId} has been permanently deleted from VisMrit.`,
    });
  };

  return (
    <div className="home-container">
      {/* Global Notification Feedback */}
      {feedback && (
        <div
          className={`home-feedback alert-banner ${
            feedback.type === "success"
              ? "badge-success"
              : feedback.type === "error"
                ? "badge-warning"
                : "alert-info"
          }`}
        >
          <span>{feedback.message}</span>
          <button
            className="home-feedback-close"
            onClick={() => setFeedback(null)}
          >
            &times;
          </button>
        </div>
      )}

      {/* Active VisMrit-ME User ONLY - visible when user is added */}
      {currentUser && (
        <div className="home-record-banner">
          <div>
            <div className="home-record-tag">Active VisMrit Identity</div>
            <div className="home-record-title">
              {currentUser.name}{" "}
              <span className="home-record-email">({currentUser.email})</span>
            </div>
            <div className="home-record-id">ID: {currentUser.id}</div>
          </div>
          <button
            className="btn btn-danger btn-sm"
            onClick={() => setIsDeleteModalOpen(true)}
          >
            Delete This Record
          </button>
        </div>
      )}

      {/* Action Buttons */}
      <div className="home-actions">
        <button
          className="button-49 button-49-vismrit"
          role="button"
          data-text="VISMRIT-ME"
          onClick={() => setIsInputModalOpen(true)}
        >
          VisMrit-ME
        </button>

        <button
          className="button-49 button-49-delete"
          role="button"
          data-text="DELETE DATA"
          onClick={() => setIsDeleteModalOpen(true)}
        >
          DeleteMyData
        </button>

        {/* VPN button redirects to the dedicated VPN page */}
        <button
          className="button-49 button-49-vpn"
          role="button"
          data-text="VPN"
          onClick={() => navigate("/vpn")}
        >
          VPN
        </button>

        {/* Email Breaches Check button redirects to a blank breach-check page */}
        <button
          className="button-49 button-49-breach"
          role="button"
          data-text="BREACH CHECK"
          onClick={() => navigate("/breach-check")}
        >
          Breach Check
        </button>
        <button
          className="button-49 button-49-dashboard"
          role="button"
          data-text="DASHBOARD"
          onClick={() => navigate("/dashboard")}
        >
          Dashboard
        </button>
        {/* Cyber Safety Alerts button redirects to alerts page */}
        <button
          className="button-49 button-49-alerts"
          role="button"
          data-text="ALERTS"
          onClick={() => navigate("/alerts")}
        >
          Alerts
        </button>
        {/* Erase Me button redirects to erase-me page */}
        <button
          className="button-49 button-49-erase"
          role="button"
          data-text="ERASE ME"
          onClick={() => navigate("/erase-me")}
        >
          Erase Me
        </button>
      </div>

      {/* Data Entry Modal */}
      <VismritInputModal
        isOpen={isInputModalOpen}
        onClose={() => setIsInputModalOpen(false)}
        onSuccess={handleInputSuccess}
      />

      {/* Data Deletion Modal */}
      <DeleteDataModal
        isOpen={isDeleteModalOpen}
        currentUser={currentUser}
        onClose={() => setIsDeleteModalOpen(false)}
        onSuccess={handleDeleteSuccess}
        onSwitchToInput={() => {
          setIsDeleteModalOpen(false);
          setIsInputModalOpen(true);
        }}
      />
    </div>
  );
};

export default HomePage;
