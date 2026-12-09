import {
  DataExposureResponse,
  ReportMetrics,
  SourcePaletteItem,
  SourceStat,
} from "./types";

const SOURCE_PALETTE: Record<string, SourcePaletteItem> = {
  truecaller: { name: "Truecaller", color: "#2dd4bf" },
  justdial: { name: "Justdial", color: "#818cf8" },
  getcontact: { name: "GetContact", color: "#38bdf8" },
  whatsapp: { name: "WhatsApp", color: "#22c55e" },
  telegram: { name: "Telegram", color: "#a855f7" },
};

const DYNAMIC_COLORS = [
  "#2dd4bf", // Teal
  "#38bdf8", // Sky Blue
  "#818cf8", // Indigo
  "#f43f5e", // Rose
  "#fb923c", // Orange
  "#a855f7", // Purple
  "#eab308", // Yellow
  "#10b981", // Emerald
];

export function formatSourceName(sourceStr?: string): string {
  if (!sourceStr) return "Unknown";
  const key = sourceStr.toLowerCase().trim();
  if (key === "custom" || key === "getcontact") return "GetContact";
  if (SOURCE_PALETTE[key]) return SOURCE_PALETTE[key].name;
  return sourceStr.charAt(0).toUpperCase() + sourceStr.slice(1);
}

export function getSourceColor(sourceStr?: string, index = 0): string {
  const key = (sourceStr || "").toLowerCase().trim();
  if (key === "custom" || key === "getcontact") return SOURCE_PALETTE.getcontact.color;
  if (SOURCE_PALETTE[key]) return SOURCE_PALETTE[key].color;
  return DYNAMIC_COLORS[index % DYNAMIC_COLORS.length];
}

export function maskValue(val?: string | null, type: "text" | "name" | "email" | "phone" | "sim" | "address" = "text"): string {
  if (!val || typeof val !== "string") return "—";
  const trimmed = val.trim();
  if (!trimmed) return "—";

  if (trimmed.includes("***") || trimmed.includes("******") || /^[\.\/\*\s_-]+$/.test(trimmed)) {
    return trimmed;
  }

  if (type === "email") {
    if (trimmed.includes("@")) {
      const parts = trimmed.split("@");
      if (parts.length === 2) {
        const user = parts[0];
        const domain = parts[1];
        const maskedUser = user.length > 2 
          ? `${user[0]}***${user.slice(-1)}` 
          : `${user[0]}***`;
        return `${maskedUser}@${domain}`;
      }
    }
    return trimmed;
  }

  if (type === "phone") {
    const digits = trimmed.replace(/\D/g, "");
    if (digits.length >= 10) {
      const last10 = digits.slice(-10);
      return `+91 ${last10.slice(0, 2)}******${last10.slice(-2)}`;
    }
    return trimmed;
  }

  if (type === "sim") {
    const dashParts = trimmed.split(" - ");
    if (dashParts.length === 2) {
      const carrier = dashParts[0];
      const num = dashParts[1].replace(/\D/g, "");
      if (num.length >= 10) {
        return `${carrier} - ${num.slice(0, 2)}******${num.slice(-2)}`;
      }
      return `${carrier} - 87******32`;
    }
    return trimmed
      .split(/[\s_]+/)
      .map((w) => (w.length <= 2 ? `${w[0]}*` : `${w[0]}${"*".repeat(Math.min(3, w.length - 1))}`))
      .join(" ");
  }

  if (type === "address") {
    const commaParts = trimmed.split(",");
    return commaParts
      .map((part) => {
        const words = part.trim().split(/\s+/);
        return words
          .map((w) => {
            if (w.length <= 1) return w;
            return `${w[0]}${"*".repeat(Math.min(4, Math.max(3, w.length - 1)))}`;
          })
          .join(" ");
      })
      .join(", ");
  }

  return trimmed
    .split(/\s+/)
    .map((word) => {
      if (word.length <= 2) return `${word[0]}*`;
      return `${word[0]}${"*".repeat(3)}`;
    })
    .join(" ");
}

export function formatReportDate(isoString?: string): string {
  if (!isoString) return "Scanned Recently";
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return "Scanned Recently";
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const day = date.getDate();
    const month = months[date.getMonth()];
    const year = date.getFullYear();
    return `Scanned ${day} ${month} ${year}`;
  } catch {
    return "Scanned Recently";
  }
}

export function calculateMetrics(
  apiResponse: DataExposureResponse,
  options: { searchedPhone?: string } = {}
): ReportMetrics {
  const rawResults = apiResponse.results || [];
  const totalSources = rawResults.length;

  const sources: SourceStat[] = rawResults.map((r, idx) => ({
    id: (r.source || `source-${idx}`).toLowerCase().replace(/\s+/g, "-"),
    rawSource: r.source || `Source ${idx + 1}`,
    name: formatSourceName(r.source),
    color: getSourceColor(r.source, idx),
    status: (r.status || "").toUpperCase(),
    evidence: r.evidence,
    data: r.data || {},
    message: r.message,
    count: 0,
    sharePercent: 0,
  }));

  let rawName: string | null = null;
  let rawPhone = options.searchedPhone || apiResponse.phone || null;
  let rawEmail: string | null = null;
  let rawSim: string | null = null;
  let rawAddress: string | null = null;

  sources.forEach((s) => {
    const d = s.data || {};
    if (d.name && !rawName) rawName = String(d.name);
    if (d.phone && (!rawPhone || rawPhone.includes("*"))) rawPhone = String(d.phone);
    if (d.email && !rawEmail) rawEmail = String(d.email);
    const simVal = d.sim || d.carrier;
    if (simVal && !rawSim) rawSim = String(simVal);
    if (d.address && !rawAddress) rawAddress = String(d.address);
  });

  let displayUnmaskedPhone = rawPhone || "+91 ****1641";
  if (options.searchedPhone) {
    const digitsOnly = options.searchedPhone.replace(/\D/g, "");
    if (digitsOnly.length >= 10) {
      const last10 = digitsOnly.slice(-10);
      displayUnmaskedPhone = `+91 ${last10.slice(0, 5)} ${last10.slice(5)}`;
    }
  }

  const topMaskedPhone = apiResponse.phone || (rawPhone ? maskValue(rawPhone, "phone") : "+91 ****1641");

  const DETAIL_DEFS = [
    {
      id: "name",
      label: "Name",
      unmasked: rawName || "user_name",
      masked: rawName ? maskValue(rawName, "name") : "u**** n****",
      check: (s: SourceStat) => s.status === "FOUND" && Boolean(s.data && s.data.name),
    },
    {
      id: "phone",
      label: "Phone",
      unmasked: displayUnmaskedPhone,
      masked: topMaskedPhone,
      check: (s: SourceStat) => s.status === "FOUND",
    },
    {
      id: "email",
      label: "Email",
      unmasked: rawEmail || "//.......",
      masked: rawEmail ? maskValue(rawEmail, "email") : "//.......",
      check: (s: SourceStat) => s.status === "FOUND" && Boolean(s.data && s.data.email),
    },
    {
      id: "sim",
      label: "SIM",
      unmasked: rawSim || "sim_name",
      masked: rawSim ? maskValue(rawSim, "sim") : "s*** n***",
      check: (s: SourceStat) => s.status === "FOUND" && Boolean(s.data && (s.data.sim || s.data.carrier)),
    },
    {
      id: "address",
      label: "Address",
      unmasked: rawAddress || "..........",
      masked: rawAddress ? maskValue(rawAddress, "address") : "..........",
      check: (s: SourceStat) => s.status === "FOUND" && Boolean(s.data && s.data.address),
    },
  ];

  const totalDetails = DETAIL_DEFS.length;
  const totalPossible = totalSources * totalDetails;

  const findingsBySource: Record<string, number> = {};
  sources.forEach((s) => {
    findingsBySource[s.id] = 0;
  });

  let detailsFoundCount = 0;

  const computedDetails = DETAIL_DEFS.map((def) => {
    let count = 0;
    const sourceStatusMap: Record<string, string> = {};

    sources.forEach((s) => {
      if (s.status === "FOUND") {
        const isFound = def.check(s);
        sourceStatusMap[s.id] = isFound ? "FOUND" : "NOT_FOUND";
        if (isFound) {
          count++;
          findingsBySource[s.id] = (findingsBySource[s.id] || 0) + 1;
        }
      } else if (s.status === "NOT_FOUND") {
        sourceStatusMap[s.id] = "NOT_FOUND";
      } else {
        sourceStatusMap[s.id] = "COULD_NOT_CHECK";
      }
    });

    if (count > 0) {
      detailsFoundCount++;
    }

    const percent = totalSources > 0 ? (count / totalSources) * 100 : 0;
    let severity: "low" | "medium" | "high" = "low";
    if (percent >= 70) severity = "high";
    else if (percent >= 40) severity = "medium";

    return {
      ...def,
      count,
      totalSources,
      ratioStr: `${count}/${totalSources}`,
      percent,
      severity,
      sourceStatusMap,
    };
  });

  const totalFindings = Object.values(findingsBySource).reduce((a, b) => a + b, 0);
  const exposureScore = totalPossible > 0 ? Math.round((totalFindings / totalPossible) * 100) : 0;

  let exposureLevel = "Low exposure";
  let exposureLevelKey: "low" | "medium" | "high" = "low";
  if (exposureScore >= 65 || detailsFoundCount >= 4) {
    exposureLevel = "High exposure";
    exposureLevelKey = "high";
  } else if (exposureScore >= 35 || detailsFoundCount >= 2) {
    exposureLevel = "Moderate exposure";
    exposureLevelKey = "medium";
  }

  let mostExposingSource = { name: sources[0]?.name || "None", count: 0, total: totalDetails };
  sources.forEach((s) => {
    const cnt = findingsBySource[s.id] || 0;
    if (cnt > mostExposingSource.count) {
      mostExposingSource = { name: s.name, count: cnt, total: totalDetails };
    }
  });

  let leastExposedDetail = { label: computedDetails[0]?.label || "None", count: totalSources, total: totalSources };
  computedDetails.forEach((d) => {
    if (d.count <= leastExposedDetail.count) {
      leastExposedDetail = { label: d.label, count: d.count, total: totalSources };
    }
  });

  const sourceStats = sources.map((s) => {
    const count = findingsBySource[s.id] || 0;
    const sharePercent = totalFindings > 0 ? Math.round((count / totalFindings) * 100) : 0;
    return {
      ...s,
      count,
      sharePercent,
    };
  });

  return {
    sources,
    computedDetails,
    totalSources,
    totalDetails,
    totalPossible,
    totalFindings,
    detailsFoundCount,
    exposureScore,
    exposureLevel,
    exposureLevelKey,
    mostExposingSource,
    leastExposedDetail,
    findingsBySource,
    sourceStats,
    topMaskedPhone,
  };
}
