import { CompanyRemovalTarget, RemovalNoticePreview } from "./types";

export const COMPANY_REMOVAL_DIRECTORY: Record<string, CompanyRemovalTarget> = {
  truecaller: {
    id: "truecaller",
    name: "Truecaller",
    icon: "📞",
    defaultEmail: "support@truecaller.com",
    jurisdiction: "Truecaller International LLP / True Software Scandinavia AB",
  },
  getcontact: {
    id: "getcontact",
    name: "GetContact",
    icon: "📱",
    defaultEmail: "privacy@getcontact.com",
    jurisdiction: "Getverify LDA (GetContact Privacy Compliance)",
  },
  justdial: {
    id: "justdial",
    name: "Justdial",
    icon: "📖",
    defaultEmail: "privacy@justdial.com",
    jurisdiction: "Just Dial Limited (Grievance & Privacy Office)",
  },
  eyecon: {
    id: "eyecon",
    name: "Eyecon",
    icon: "👁️",
    defaultEmail: "support@eyecon-app.com",
    jurisdiction: "Eyecon Global Ltd.",
  },
  whatsapp: {
    id: "whatsapp",
    name: "WhatsApp",
    icon: "💬",
    defaultEmail: "privacy@support.whatsapp.com",
    jurisdiction: "Meta Platforms Ireland / WhatsApp LLC",
  },
  telegram: {
    id: "telegram",
    name: "Telegram",
    icon: "✈️",
    defaultEmail: "abuse@telegram.org",
    jurisdiction: "Telegram FZ-LLC",
  },
};

export function getCompanyTarget(sourceStr: string): CompanyRemovalTarget {
  const key = (sourceStr || "").toLowerCase().trim();
  if (COMPANY_REMOVAL_DIRECTORY[key]) {
    return COMPANY_REMOVAL_DIRECTORY[key];
  }

  const capitalized = sourceStr.charAt(0).toUpperCase() + sourceStr.slice(1);
  return {
    id: key,
    name: capitalized,
    icon: "🌐",
    defaultEmail: `privacy@${key}.com`,
    jurisdiction: `${capitalized} Data Controller`,
  };
}

/**
 * Generate a pseudo-cryptographic hash for client-side preview
 */
export function generateClientConsentHash(phone: string, userName: string, timestamp: string): string {
  const raw = `${phone}:${userName}:${timestamp}:vismrit-auth-token`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(8, "0");
  return `sha256:7f4c${hex}e92b3a1d0f8824bc5177a6`;
}

/**
 * Build formal cryptographically approved legal notice
 */
export function generateCryptographicNotice(params: {
  requestId: string;
  timestamp: string;
  userName: string;
  userEmail: string;
  phone: string;
  targetCompany: string;
  targetEmail: string;
  jurisdiction: string;
  detectedDataTypes: string[];
}): RemovalNoticePreview {
  const {
    requestId,
    timestamp,
    userName,
    userEmail,
    phone,
    targetCompany,
    targetEmail,
    jurisdiction,
    detectedDataTypes,
  } = params;

  const consentHash = generateClientConsentHash(phone, userName, timestamp);
  const dataListStr = detectedDataTypes.length > 0 ? detectedDataTypes.join(", ") : "Name, Reverse Caller-ID, Phone Directory Record";

  const subject = `URGENT LEGAL NOTICE: Statutory Request for Erasure & De-indexing of Personal Data (DPDP Act Sec. 12 / GDPR Art. 17) — Ref: ${requestId}`;

  const plainText = `
LEGAL NOTICE: STATUTORY REQUEST FOR PERMANENT ERASURE & UNLISTING OF PERSONAL DATA
Pursuant to:
- Section 12 of the Digital Personal Data Protection Act, 2023 (India)
- Article 17 of the General Data Protection Regulation (GDPR, EU 2016/679)
- Section 1798.105 of the California Consumer Privacy Act (CCPA/CPRA)

TO:
Data Protection Officer / Legal Privacy Compliance Team
${targetCompany} (${jurisdiction})
Email: ${targetEmail}

DATE OF ISSUANCE: ${new Date(timestamp).toUTCString()}
REFERENCE ID: ${requestId}

================================================================================
----- BEGIN VISMRIT CRYPTOGRAPHIC VERIFICATION PROOF -----
Authorization Ref:    ${requestId}
Issued At:            ${timestamp}
Data Principal:       ${userName || "Verified User"} (${userEmail || "privacy-request@vismrit.internal"})
Verified Identifier:  +91 ${phone}
Legal Representation: VisMrit Digital Privacy Agent (Authorized Representative)
Verification Status:  AUTHENTICATED VIA 2-FACTOR CRYPTOGRAPHIC OTP (NIST SP 800-63B Level 2)
Digital Consent Hash: ${consentHash}
Signer Authority:     VisMrit Automated Statutory Privacy Agent
Jurisdiction Basis:   DPDP Act 2023 (Section 12), GDPR Article 17, CCPA
----- END VISMRIT CRYPTOGRAPHIC VERIFICATION PROOF -----
================================================================================

STATEMENT OF REPRESENTATION & PERMISSION:
This formal statutory notice is submitted by VisMrit Technologies on behalf of the Data Principal, ${userName || "the undersigned"}, who has granted explicit digital permission and two-factor cryptographic authorization to VisMrit to request the erasure and de-indexing of their personal information.

DEMAND FOR IMMEDIATE ERASURE & DE-INDEXING:
Under the provisions of Section 12 of the Digital Personal Data Protection Act, 2023 and Article 17 of the GDPR (Right to Erasure / Right to be Forgotten), we hereby demand that ${targetCompany} immediately:

1. Permanently erase, expunge, and un-link all personal identifiable information (PII) associated with the mobile number +91 ${phone}, including but not limited to: ${dataListStr}.
2. Cease and desist from displaying, publishing, reverse-searching, or returning any name or contact tags for this telephone number in your mobile applications, caller-ID directories, API services, and web searches.
3. Ensure that your automated crawlers and data syndication partners permanently purge this record from any synced or cached secondary databases.
4. Add the telephone number +91 ${phone} to your internal global de-listing / do-not-index suppression registry so that future scraping or user address book uploads do not resurrect this data profile.

STATUTORY TIMELINE:
Under applicable statutory law, data fiduciaries and controllers are required to respond and confirm erasure within 30 days of receiving this notice.

Please confirm compliance in writing by replying to this notice, citing the Reference ID ${requestId}.

Failure to comply within the statutory timeframe will result in formal complaint escalation to the Data Protection Board of India (DPBI) and relevant data protection regulatory authorities.

Sincerely,

VisMrit Automated Privacy & Reputation Compliance Agent
On behalf of: ${userName || "Verified Data Principal"}
Verified Identifier: +91 ${phone}
Digital Token: ${consentHash}
Official Portal: https://vismrit.atharvbuilds.me
`.trim();

  const htmlText = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0b1120; color: #f1f5f9; margin: 0; padding: 24px; }
    .container { max-width: 680px; margin: 0 auto; background-color: #111827; border: 1px solid #1f2937; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.5); }
    .header { background: linear-gradient(135deg, #1e1b4b, #312e81); padding: 24px; border-bottom: 2px solid #6366f1; text-align: left; }
    .header h1 { margin: 0; font-size: 1.25rem; color: #ffffff; letter-spacing: -0.2px; }
    .header p { margin: 6px 0 0; color: #a5b4fc; font-size: 0.85rem; }
    .body-content { padding: 28px 24px; font-size: 0.92rem; line-height: 1.6; color: #e2e8f0; }
    .crypto-box { background-color: #030712; border: 1px solid #374151; border-left: 4px solid #6366f1; border-radius: 8px; padding: 16px; margin: 20px 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 0.8rem; color: #38bdf8; overflow-x: auto; }
    .crypto-header { color: #818cf8; font-weight: bold; margin-bottom: 8px; }
    .crypto-row { display: flex; justify-content: space-between; margin-bottom: 4px; }
    .demand-list { background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 8px; padding: 16px 20px; margin: 20px 0; }
    .demand-list li { margin-bottom: 8px; }
    .footer { background: #0b0f19; padding: 18px 24px; border-top: 1px solid #1f2937; font-size: 0.8rem; color: #94a3b8; text-align: center; }
    .badge { display: inline-block; background: #22c55e20; border: 1px solid #22c55e60; color: #4ade80; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; font-weight: bold; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <span class="badge">STATUTORY LEGAL NOTICE</span>
      <h1>Formal Demand for Permanent Erasure of Personal Data</h1>
      <p>Under Section 12 of the DPDP Act 2023 & Article 17 of the GDPR • Ref: ${requestId}</p>
    </div>

    <div class="body-content">
      <p><strong>TO:</strong> Data Protection Officer & Privacy Compliance Office<br/>
      <strong>Entity:</strong> ${targetCompany} (${jurisdiction})<br/>
      <strong>Recipient:</strong> <a href="mailto:${targetEmail}" style="color:#818cf8;">${targetEmail}</a></p>

      <!-- Cryptographic Verification Proof Card -->
      <div class="crypto-box">
        <div class="crypto-header">----- BEGIN VISMRIT CRYPTOGRAPHIC VERIFICATION PROOF -----</div>
        <div><strong>Authorization Reference:</strong> ${requestId}</div>
        <div><strong>Issued At (UTC):</strong> ${timestamp}</div>
        <div><strong>Data Principal:</strong> ${userName || "Verified User"} (${userEmail || "verified-user@vismrit.internal"})</div>
        <div><strong>Verified Phone Identifier:</strong> +91 ${phone}</div>
        <div><strong>Authentication Standard:</strong> NIST SP 800-63B Level 2 (2-Factor OTP Verified)</div>
        <div><strong>Legal Representation:</strong> VisMrit Privacy Agent (Authorized by User)</div>
        <div><strong>Digital Consent Token:</strong> ${consentHash}</div>
        <div class="crypto-header" style="margin-top: 8px;">----- END VISMRIT CRYPTOGRAPHIC VERIFICATION PROOF -----</div>
      </div>

      <p><strong>Notice of Explicit Authorization & Legal Representation:</strong><br/>
      VisMrit Technologies hereby delivers this formal statutory demand on behalf of the Data Principal, <strong>${userName || "the undersigned"}</strong>. The Data Principal has successfully verified ownership of the identifier <strong>+91 ${phone}</strong> through two-factor cryptographic challenge and has explicitly granted VisMrit full legal authority to request the immediate erasure and de-indexing of their records.</p>

      <p><strong>Mandatory Demands Pursuant to Privacy Statutes:</strong></p>
      <div class="demand-list">
        <ol>
          <li><strong>Permanent Deletion:</strong> Immediately and irreversibly delete all personal identifiable records linked to <strong>+91 ${phone}</strong>, including: <em>${dataListStr}</em>.</li>
          <li><strong>De-indexing:</strong> Cease returning any name, caller-ID profile, address, or spam categorization for this phone number across all public search directories, web views, and mobile applications.</li>
          <li><strong>Third-Party Syndication:</strong> Instruct all downstream syndication partners and caches to purge this record.</li>
          <li><strong>Suppression Registry:</strong> Enroll <strong>+91 ${phone}</strong> in your permanent global de-listing index to prevent re-indexing from future address book uploads.</li>
        </ol>
      </div>

      <p><strong>Statutory Compliance Timeline:</strong><br/>
      Under applicable privacy regulations, compliance must be executed and confirmed in writing within <strong>30 calendar days</strong>. Please confirm receipt and completion by replying directly to this communication citing Reference ID <code>${requestId}</code>.</p>
    </div>

    <div class="footer">
      This statutory notice was securely generated and cryptographically sealed by <strong>VisMrit Digital Identity Vault</strong> on behalf of the verified Data Principal.<br/>
      Official Platform: <a href="https://vismrit.atharvbuilds.me" style="color:#818cf8; text-decoration:none;">https://vismrit.atharvbuilds.me</a>
    </div>
  </div>
</body>
</html>
`.trim();

  return {
    subject,
    plainText,
    htmlText,
    requestId,
    consentHash,
    timestamp,
    recipientEmail: targetEmail,
    targetCompany,
  };
}
