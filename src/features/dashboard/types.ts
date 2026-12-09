export interface BrokerEvidence {
  mimeType?: string;
  dataUrl?: string;
  url?: string;
  base64?: string;
}

export interface BrokerData {
  name?: string | null;
  carrier?: string | null;
  address?: string | null;
  email?: string | null;
  sim?: string | null;
  phone?: string | null;
  [key: string]: unknown;
}

export interface BrokerResultItem {
  source: string;
  status: string; // "FOUND" | "NOT_FOUND" | "COULD_NOT_CHECK" | "ERROR"
  data?: BrokerData | null;
  evidence?: BrokerEvidence | null;
  searchedAt?: string;
  message?: string | null;
}

export interface DataExposureResponse {
  phone?: string;
  searchedAt?: string;
  results: BrokerResultItem[];
  error?: string;
  message?: string;
}

export interface SourcePaletteItem {
  name: string;
  color: string;
}

export interface ComputedDetail {
  id: string;
  label: string;
  unmasked: string;
  masked: string;
  count: number;
  totalSources: number;
  ratioStr: string;
  percent: number;
  severity: "low" | "medium" | "high";
  sourceStatusMap: Record<string, string>;
}

export interface SourceStat {
  id: string;
  rawSource: string;
  name: string;
  color: string;
  status: string;
  evidence?: BrokerEvidence | null;
  data?: BrokerData;
  message?: string | null;
  count: number;
  sharePercent: number;
}

export interface ReportMetrics {
  sources: SourceStat[];
  computedDetails: ComputedDetail[];
  totalSources: number;
  totalDetails: number;
  totalPossible: number;
  totalFindings: number;
  detailsFoundCount: number;
  exposureScore: number;
  exposureLevel: string;
  exposureLevelKey: "low" | "medium" | "high";
  mostExposingSource: { name: string; count: number; total: number };
  leastExposedDetail: { label: string; count: number; total: number };
  findingsBySource: Record<string, number>;
  sourceStats: SourceStat[];
  topMaskedPhone: string;
}
