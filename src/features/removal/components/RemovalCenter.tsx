import React, { useState, useEffect } from "react";
import {
  RemovalSiteItem,
  RemovalNoticePreview,
  RemovalDispatchResponse,
} from "../types";
import {
  COMPANY_REMOVAL_DIRECTORY,
  getCompanyTarget,
  generateCryptographicNotice,
} from "../legalTemplates";
import "./RemovalCenter.css";

export interface RemovalCenterProps {
  phone: string;
  userName?: string;
  userEmail?: string;
  sources?: Array<{
    source: string;
    status?: string;
    data?: any;
  }>;
  onClose?: () => void;
  title?: string;
}

export const RemovalCenter: React.FC<RemovalCenterProps> = ({
  phone,
  userName = "Verified User",
  userEmail = "compliance-request@vismrit.internal",
  sources = [],
  onClose,
  title,
}) => {
  const [items, setItems] = useState<RemovalSiteItem[]>([]);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [previewNotice, setPreviewNotice] = useState<RemovalNoticePreview | null>(null);
  const [dispatchResult, setDispatchResult] = useState<RemovalDispatchResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Initialize removal site items: merge scanned sources with all directory companies
  useEffect(() => {
    // 1. Build map of scanned results
    const scannedMap = new Map<string, { source: string; status?: string; data?: any }>();
    if (sources && sources.length > 0) {
      sources.forEach((s) => {
        const key = (s.source || "").toLowerCase().trim();
        scannedMap.set(key, s);
      });
    }

    // 2. Start with all companies in COMPANY_REMOVAL_DIRECTORY
    const allTargetsMap = new Map<string, typeof COMPANY_REMOVAL_DIRECTORY[string]>();
    Object.values(COMPANY_REMOVAL_DIRECTORY).forEach((t) => {
      allTargetsMap.set(t.id.toLowerCase(), t);
    });

    // Also include any custom scanned source not in the directory
    if (sources && sources.length > 0) {
      sources.forEach((s) => {
        const key = (s.source || "").toLowerCase().trim();
        if (!allTargetsMap.has(key)) {
          allTargetsMap.set(key, getCompanyTarget(s.source));
        }
      });
    }

    const isSingleFilteredTarget = sources.length === 1;

    const siteList: RemovalSiteItem[] = Array.from(allTargetsMap.values()).map((target) => {
      const scanned = scannedMap.get(target.id.toLowerCase());
      const isFound = scanned?.status?.toUpperCase() === "FOUND";

      // Extract detected data types
      const dataTypes: string[] = [];
      if (scanned?.data) {
        if (scanned.data.name) dataTypes.push(`Indexed Name (${scanned.data.name})`);
        if (scanned.data.carrier) dataTypes.push(`Carrier (${scanned.data.carrier})`);
        if (scanned.data.address) dataTypes.push(`Location (${scanned.data.address})`);
        if (scanned.data.email) dataTypes.push(`Email (${scanned.data.email})`);
        if (scanned.data.sim) dataTypes.push(`SIM (${scanned.data.sim})`);
      }
      if (dataTypes.length === 0) {
        dataTypes.push(isFound ? "Public Reverse Directory Record" : "Public Directory Unlisting Demand");
      }

      // Selection logic:
      // If a single target was specifically requested, pre-select only that target
      // Otherwise, pre-select all found items (or all items if none found)
      let shouldSelect = false;
      if (isSingleFilteredTarget) {
        shouldSelect = scannedMap.has(target.id.toLowerCase());
      } else {
        shouldSelect = isFound || !scanned;
      }

      const status = isFound ? "FOUND" : scanned ? "NOT_FOUND" : "DIRECTORY";

      return {
        id: target.id,
        name: target.name,
        icon: target.icon,
        defaultEmail: target.defaultEmail,
        jurisdiction: target.jurisdiction,
        status,
        detectedDataTypes: dataTypes,
        selected: shouldSelect,
        dispatchStatus: "idle",
      };
    });

    setItems(siteList);
  }, [sources]);

  // Compute selection stats
  const totalCount = items.length;
  const selectedItems = items.filter((item) => item.selected);
  const selectedCount = selectedItems.length;
  const allSelected = totalCount > 0 && selectedCount === totalCount;

  // Toggle single item selection
  const handleToggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item
      )
    );
  };

  // Toggle Select All
  const handleToggleSelectAll = () => {
    const nextState = !allSelected;
    setItems((prev) =>
      prev.map((item) => ({ ...item, selected: nextState }))
    );
  };

  // Open Preview Modal
  const handleOpenPreview = () => {
    const targetItem = selectedItems[0] || items[0];
    if (!targetItem) return;

    const notice = generateCryptographicNotice({
      requestId: `VSM-DEL-${Date.now().toString(36).toUpperCase()}-PREVIEW`,
      timestamp: new Date().toISOString(),
      userName,
      userEmail,
      phone,
      targetCompany: targetItem.name,
      targetEmail: targetItem.defaultEmail,
      jurisdiction: targetItem.jurisdiction,
      detectedDataTypes: targetItem.detectedDataTypes,
    });

    setPreviewNotice(notice);
  };

  // Dispatch removal requests
  const handleSendRemovalRequests = async () => {
    if (selectedCount === 0) return;

    setIsSending(true);
    setErrorMessage(null);
    setDispatchResult(null);

    // Update statuses to sending
    setItems((prev) =>
      prev.map((item) =>
        item.selected ? { ...item, dispatchStatus: "sending" } : item
      )
    );

    try {
      const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001";
      const payload = {
        phone,
        userName,
        userEmail,
        targets: selectedItems.map((item) => ({
          id: item.id,
          name: item.name,
          targetEmail: item.defaultEmail,
          dataTypes: item.detectedDataTypes,
        })),
      };

      const res = await fetch(`${apiUrl}/api/removal/send-request`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data: RemovalDispatchResponse = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `HTTP error ${res.status}`);
      }

      setDispatchResult(data);

      // Update per-item status from server results
      setItems((prev) =>
        prev.map((item) => {
          const match = data.results?.find((r) => r.targetId === item.id);
          if (match) {
            return {
              ...item,
              dispatchStatus: match.status === "failed" ? "failed" : "sent",
              requestId: match.requestId,
              error: match.error,
            };
          }
          return item;
        })
      );
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to dispatch removal requests.");
      setItems((prev) =>
        prev.map((item) =>
          item.selected && item.dispatchStatus === "sending"
            ? { ...item, dispatchStatus: "failed" }
            : item
        )
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="removal-center-card">
      {/* 1. Top Header (Fixed at top) */}
      <div className="removal-center-head">
        <div className="removal-title-wrap">
          <span style={{ fontSize: "1.3rem" }}>🛡️</span>
          <div>
            <h3 className="removal-title">
              {title || "Statutory Data Erasure & Unlisting Center"}
            </h3>
            <div className="removal-subtitle">
              Send legally binding, cryptographically approved erasure demands under DPDP Act 2023 & GDPR Art. 17
            </div>
          </div>
        </div>

        <div className="removal-head-actions">
          <button
            type="button"
            className="btn-select-all"
            onClick={handleToggleSelectAll}
          >
            {allSelected ? "Deselect All" : "Select All Sites"}
          </button>
          {onClose && (
            <button
              type="button"
              className="btn-select-all"
              onClick={onClose}
              style={{ color: "var(--muted)" }}
            >
              ✕ Close
            </button>
          )}
        </div>
      </div>

      {/* 2. Scrollable Body */}
      <div className="removal-center-body">
        {/* Dispatched Summary Success Banner */}
        {dispatchResult && (
          <div
            style={{
              padding: "16px 20px",
              borderRadius: "10px",
              background: "rgba(16, 185, 129, 0.12)",
              border: "1px solid rgba(16, 185, 129, 0.4)",
              color: "#34d399",
            }}
          >
            <div style={{ fontWeight: 700, fontSize: "1rem", marginBottom: "4px" }}>
              ✓ Legal Erasure Notices Successfully Dispatched ({dispatchResult.dispatchedCount} targets)
            </div>
            <div style={{ fontSize: "0.85rem", color: "#a7f3d0" }}>
              Formal representation notices with cryptographic proof seals have been delivered to privacy compliance officers.
              Target entities are mandated by Section 12 of the DPDP Act 2023 to expunge and de-index records within 30 days.
            </div>
          </div>
        )}

        {/* Error Banner */}
        {errorMessage && (
          <div
            style={{
              padding: "14px 18px",
              borderRadius: "10px",
              background: "rgba(239, 68, 68, 0.15)",
              border: "1px solid rgba(239, 68, 68, 0.4)",
              color: "#f87171",
              fontSize: "0.9rem",
            }}
          >
            ⚠️ {errorMessage}
          </div>
        )}

        {/* Representation Notice Banner */}
        <div
          style={{
            padding: "12px 16px",
            background: "rgba(99, 102, 241, 0.08)",
            border: "1px solid rgba(99, 102, 241, 0.25)",
            borderRadius: "8px",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            fontSize: "0.84rem",
            color: "#c7d2fe",
          }}
        >
          <span>📜</span>
          <div>
            <strong>Authorized Representation:</strong> VisMrit will dispatch statutory notices to each selected company on behalf of{" "}
            <strong>{userName}</strong> (+91 {phone}) using cryptographic consent verification proof.
          </div>
        </div>

        {/* Site List */}
        <div className="removal-sites-list">
          {items.map((item) => {
            const isItemFound = item.status === "FOUND";
            const isClean = item.status === "NOT_FOUND";

            return (
              <div
                key={item.id}
                className={`removal-site-row ${item.selected ? "selected" : ""}`}
                onClick={() => handleToggleItem(item.id)}
                role="checkbox"
                aria-checked={item.selected}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === " " || e.key === "Enter") {
                    e.preventDefault();
                    handleToggleItem(item.id);
                  }
                }}
              >
                <div className="site-left">
                  <input
                    type="checkbox"
                    className="site-checkbox"
                    checked={item.selected}
                    readOnly
                    tabIndex={-1}
                    style={{ pointerEvents: "none" }}
                  />
                  <span style={{ fontSize: "1.2rem" }}>{item.icon}</span>
                  <div className="site-name-wrap">
                    <span className="site-name">{item.name}</span>
                    <span className="site-meta">
                      Recipient: {item.defaultEmail} • {item.jurisdiction}
                    </span>
                    {item.detectedDataTypes.length > 0 && (
                      <span className="site-meta" style={{ color: isItemFound ? "#fca5a5" : "#94a3b8" }}>
                        {isItemFound ? "Exposed" : "Coverage"}: {item.detectedDataTypes.join(", ")}
                      </span>
                    )}
                  </div>
                </div>

                <div className="site-right">
                  <span
                    className={`badge-exposure-status ${
                      isItemFound ? "badge-found" : isClean ? "badge-clean" : "badge-dir"
                    }`}
                  >
                    {isItemFound ? "Public Profile Found" : isClean ? "Clean — Not Found" : "Directory Target"}
                  </span>

                  {item.dispatchStatus === "sending" && (
                    <span className="dispatch-status-badge status-sending">
                      ⏳ Sending...
                    </span>
                  )}

                  {item.dispatchStatus === "sent" && (
                    <span className="dispatch-status-badge status-sent" title={`Ref: ${item.requestId}`}>
                      ✓ Dispatched
                    </span>
                  )}

                  {item.dispatchStatus === "failed" && (
                    <span className="dispatch-status-badge status-failed">
                      ✕ Failed
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Bottom Actions Bar (Pinned at bottom) */}
      <div className="removal-actions-bar">
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            type="button"
            className="btn-preview-notice"
            onClick={handleOpenPreview}
            title="Preview the exact cryptographically approved legal notice"
          >
            <span>👁️</span>
            <span>Preview Cryptographic Notice</span>
          </button>
          <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>
            {selectedCount} of {totalCount} site{totalCount === 1 ? "" : "s"} selected
          </span>
        </div>

        <button
          type="button"
          className="btn-send-removal"
          disabled={isSending || selectedCount === 0}
          onClick={handleSendRemovalRequests}
        >
          {isSending ? (
            <>
              <span>⏳</span>
              <span>Dispatching Statutory Requests...</span>
            </>
          ) : (
            <>
              <span>🚀</span>
              <span>Send Statutory Removal Requests ({selectedCount})</span>
            </>
          )}
        </button>
      </div>

      {/* Legal Preview Modal */}
      {previewNotice && (
        <div
          className="removal-preview-modal-overlay"
          onClick={() => setPreviewNotice(null)}
        >
          <div
            className="removal-preview-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="removal-preview-head">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span>🔒</span>
                <h4 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "#fca5a5" }}>
                  Cryptographically Approved Statutory Legal Notice
                </h4>
              </div>
              <button
                type="button"
                className="btn-select-all"
                onClick={() => setPreviewNotice(null)}
              >
                ✕ Close
              </button>
            </div>

            <div className="removal-preview-body">
              <div style={{ marginBottom: "14px", fontSize: "0.85rem", color: "var(--muted)" }}>
                <div><strong>Subject:</strong> {previewNotice.subject}</div>
                <div><strong>Recipient DPO:</strong> {previewNotice.recipientEmail}</div>
                <div><strong>Governing Laws:</strong> Indian DPDP Act 2023 (Sec. 12), EU GDPR (Art. 17), CCPA</div>
              </div>

              <div className="removal-preview-raw-box">
                {previewNotice.plainText}
              </div>

              <div
                style={{
                  marginTop: "16px",
                  padding: "12px 14px",
                  borderRadius: "8px",
                  background: "rgba(16, 185, 129, 0.08)",
                  border: "1px solid rgba(16, 185, 129, 0.25)",
                  fontSize: "0.8rem",
                  color: "#6ee7b7",
                }}
              >
                🔒 <strong>Cryptographic Seal Verification:</strong> This notice is digitally bound to the verified phone (+91 {phone}) and authenticated user authorization hash (NIST SP 800-63B Level 2).
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default RemovalCenter;
