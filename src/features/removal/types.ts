export interface CompanyRemovalTarget {
  id: string;
  name: string;
  icon: string;
  defaultEmail: string;
  jurisdiction: string;
}

export interface RemovalSiteItem {
  id: string;
  name: string;
  icon: string;
  defaultEmail: string;
  jurisdiction: string;
  status: string; // "FOUND" | "NOT_FOUND" | "UNKNOWN"
  detectedDataTypes: string[];
  selected: boolean;
  dispatchStatus?: "idle" | "sending" | "sent" | "failed";
  requestId?: string;
  error?: string;
}

export interface RemovalNoticePreview {
  subject: string;
  plainText: string;
  htmlText: string;
  requestId: string;
  consentHash: string;
  timestamp: string;
  recipientEmail: string;
  targetCompany: string;
}

export interface RemovalDispatchResponse {
  success: boolean;
  dispatchedCount: number;
  results: Array<{
    targetId: string;
    targetName: string;
    recipientEmail: string;
    status: "sent" | "simulated" | "failed";
    requestId: string;
    timestamp: string;
    error?: string;
  }>;
  preview?: {
    subject: string;
    text: string;
    html: string;
  };
  error?: string;
}
