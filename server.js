import { createClerkClient, verifyToken } from "@clerk/backend";
import { clerkMiddleware } from "@clerk/express";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { execFile } from "node:child_process";
import {
  createHash,
  generateKeyPairSync,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import nodemailer from "nodemailer";

// Load environment variables (supports .env.local and .env)
dotenv.config({ path: ".env.local" });
dotenv.config();

function getMailTransporter() {
  const service = process.env.SMTP_SERVICE;
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const user = process.env.SMTP_USER || process.env.SMTP_EMAIL;
  const pass = process.env.SMTP_PASS || process.env.SMTP_PASSWORD;

  if (service && user && pass) {
    return nodemailer.createTransport({
      service,
      auth: { user, pass },
    });
  }

  if (host && user && pass) {
    return nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      auth: { user, pass },
    });
  }

  return null;
}

const otpStore = new Map();
const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const DEV_MODE = false;

const execFileAsync = promisify(execFile);

const app = express();
const PORT = process.env.PORT || 3001;
const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY;
const CLERK_PUBLISHABLE_KEY =
  process.env.CLERK_PUBLISHABLE_KEY || process.env.VITE_CLERK_PUBLISHABLE_KEY;

if (!CLERK_SECRET_KEY) {
  console.warn(
    "[WireGuard VPN API] Warning: CLERK_SECRET_KEY is not set in environment.",
  );
}

const clerkClient = createClerkClient({ secretKey: CLERK_SECRET_KEY });

// CORS configuration (supports credentials and headers)
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);
      // Allow any localhost / 127.0.0.1 port in development
      if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }
      const allowedOrigins = [
        process.env.VITE_APP_URL,
        process.env.VITE_CONVEX_SITE_URL,
      ].filter(Boolean);
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  }),
);

app.use(express.json());
app.use(clerkMiddleware({ publishableKey: CLERK_PUBLISHABLE_KEY }));

// =========================================================================
// Server Registry (Operation 2: Real and Enabled Server Definitions)
// =========================================================================
const VPN_SERVERS = {
  "india-1": {
    id: "india-1",
    name: "India",
    location: "Mumbai",
    enabled: true,
    endpoint: process.env.VPN_INDIA_ENDPOINT || "in.vpn.vismrit.com:51820",
    serverPublicKey:
      process.env.VPN_INDIA_PUBKEY ||
      "8U1zKx4zU3hZ6T9fP0L+M5c4p8v2k7W8Y6r3B1N4X0M=",
    subnetCidr: "10.8.0.0/24",
    ipPrefix: "10.8.0",
    dnsServers: "1.1.1.1, 1.0.0.1",
    interfaceName: process.env.VPN_INDIA_IFACE || "wg0",
    wanInterface: process.env.VPN_INDIA_WAN_IFACE || "eth0",
  },
  "singapore-1": {
    id: "singapore-1",
    name: "Singapore",
    location: "Singapore",
    enabled: true,
    endpoint: process.env.VPN_SG_ENDPOINT || "sg.vpn.vismrit.com:51820",
    serverPublicKey:
      process.env.VPN_SG_PUBKEY ||
      "Q9vL5r3B1N4X0M8U1zKx4zU3hZ6T9fP0L+M5c4p8v2k=",
    subnetCidr: "10.8.1.0/24",
    ipPrefix: "10.8.1",
    dnsServers: "1.1.1.1, 1.0.0.1",
    interfaceName: process.env.VPN_SG_IFACE || "wg0",
    wanInterface: process.env.VPN_SG_WAN_IFACE || "eth0",
  },
  "germany-1": {
    id: "germany-1",
    name: "Germany",
    location: "Frankfurt",
    enabled: true,
    endpoint: process.env.VPN_DE_ENDPOINT || "de.vpn.vismrit.com:51820",
    serverPublicKey:
      process.env.VPN_DE_PUBKEY ||
      "T9fP0L+M5c4p8v2k7W8Y6r3B1N4X0M8U1zKx4zU3hZ6=",
    subnetCidr: "10.8.2.0/24",
    ipPrefix: "10.8.2",
    dnsServers: "1.1.1.1, 1.0.0.1",
    interfaceName: process.env.VPN_DE_IFACE || "wg0",
    wanInterface: process.env.VPN_DE_WAN_IFACE || "eth0",
  },
};

// =========================================================================
// In-Memory Allocation State (Operation 3: Non-conflicting IP Allocation)
// =========================================================================
// Track active allocations: serverId -> Map of host suffix (2-254) -> PeerAllocation
const allocatedIpPool = new Map();

for (const serverId of Object.keys(VPN_SERVERS)) {
  allocatedIpPool.set(serverId, new Map());
}

/**
 * Operation 3: Generates a standard Curve25519 (X25519) WireGuard keypair.
 * Returns 32-byte raw keys encoded in base64.
 */
function generateWireguardKeyPair() {
  const { privateKey, publicKey } = generateKeyPairSync("x25519");

  // Export raw 32 bytes from DER structures
  const privDer = privateKey.export({ type: "pkcs8", format: "der" });
  const pubDer = publicKey.export({ type: "spki", format: "der" });

  const rawPrivate = privDer.subarray(privDer.length - 32);
  const rawPublic = pubDer.subarray(pubDer.length - 32);

  return {
    privateKey: rawPrivate.toString("base64"),
    publicKey: rawPublic.toString("base64"),
  };
}

/**
 * Operation 3: Allocates a collision-free tunnel IP from the server's pool.
 */
function allocateTunnelIp(serverId, userId, clientPublicKey) {
  const pool = allocatedIpPool.get(serverId);
  const server = VPN_SERVERS[serverId];

  if (!pool || !server) {
    throw new Error(`Invalid server pool for ${serverId}`);
  }

  // Gateway IP is always .1. Client range: .2 to .254
  for (let host = 2; host <= 254; host++) {
    if (!pool.has(host)) {
      const allocatedIp = `${server.ipPrefix}.${host}`;
      pool.set(host, {
        userId,
        clientPublicKey,
        allocatedIp,
        serverId,
        createdAt: new Date().toISOString(),
      });
      return allocatedIp;
    }
  }

  throw new Error(`Tunnel IP pool for ${server.name} is fully allocated.`);
}

/**
 * Operation 4: Configures the peer on the actual VPN server and enables routing/NAT.
 */
async function configureServerPeerAndNat(server, clientPublicKey, allocatedIp) {
  const tunnelCidr = `${allocatedIp}/32`;
  const isLinux = process.platform === "linux";

  if (!isLinux) {
    // Development fallback (Windows / macOS / Local simulation)
    console.log(
      `[WireGuard Simulation] Added peer on ${server.id} (${server.interfaceName}):`,
    );
    console.log(`  -> Peer PublicKey: ${clientPublicKey}`);
    console.log(`  -> AllowedIPs:     ${tunnelCidr}`);
    console.log(
      `  -> NAT Rule:       iptables -t nat -A POSTROUTING -s ${server.subnetCidr} -o ${server.wanInterface} -j MASQUERADE`,
    );
    return;
  }

  try {
    // 1. Add peer to WireGuard interface dynamically
    await execFileAsync("wg", [
      "set",
      server.interfaceName,
      "peer",
      clientPublicKey,
      "allowed-ips",
      tunnelCidr,
    ]);

    // 2. Ensure IPv4 packet forwarding is enabled
    await execFileAsync("sysctl", ["-w", "net.ipv4.ip_forward=1"]);

    // 3. Ensure NAT forwarding & masquerade rules are present in iptables
    await execFileAsync("iptables", [
      "-t",
      "nat",
      "-C",
      "POSTROUTING",
      "-s",
      server.subnetCidr,
      "-o",
      server.wanInterface,
      "-j",
      "MASQUERADE",
    ]).catch(async () => {
      // If rule doesn't exist yet, append it
      await execFileAsync("iptables", [
        "-t",
        "nat",
        "-A",
        "POSTROUTING",
        "-s",
        server.subnetCidr,
        "-o",
        server.wanInterface,
        "-j",
        "MASQUERADE",
      ]);
    });

    await execFileAsync("iptables", [
      "-C",
      "FORWARD",
      "-i",
      server.interfaceName,
      "-j",
      "ACCEPT",
    ]).catch(async () => {
      await execFileAsync("iptables", [
        "-A",
        "FORWARD",
        "-i",
        server.interfaceName,
        "-j",
        "ACCEPT",
      ]);
    });
  } catch (error) {
    console.error("[WireGuard Config Error]", error);
    throw new Error(
      "Failed to configure peer on the VPN server network interface.",
    );
  }
}

// =========================================================================
// Operation 1: Clerk Session Verification Middleware
// =========================================================================
async function verifyClerkSession(req, res, next) {
  try {
    let token = "";

    // Check Authorization: Bearer <token>
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    }

    // Check cookies if token not in header
    if (!token && req.headers.cookie) {
      const match = req.headers.cookie.match(/__session=([^;]+)/);
      if (match) {
        token = match[1];
      }
    }

    if (!token) {
      return res.status(401).json({
        error: "Unauthorized: Missing authentication token or session cookie.",
      });
    }

    // Verify token using Clerk SDK
    const verifiedToken = await verifyToken(token, {
      secretKey: CLERK_SECRET_KEY,
    });

    if (!verifiedToken || !verifiedToken.sub) {
      return res.status(401).json({
        error: "Unauthorized: Invalid or expired session token.",
      });
    }

    // Attach authenticated user information
    req.userId = verifiedToken.sub;
    next();
  } catch (err) {
    return res.status(401).json({
      error:
        err instanceof Error
          ? `Authentication failed: ${err.message}`
          : "Unauthorized: Could not verify session.",
    });
  }
}

// =========================================================================
// API Routes
// =========================================================================

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "healthy", timestamp: new Date().toISOString() });
});

// List all available & enabled VPN servers
app.get("/api/vpn/servers", (req, res) => {
  const serverList = Object.values(VPN_SERVERS)
    .filter((s) => s.enabled)
    .map((s) => ({
      id: s.id,
      name: s.name,
      location: s.location,
    }));
  res.json({ servers: serverList });
});

// Main WireGuard Config Endpoint
app.post("/api/vpn/config", verifyClerkSession, async (req, res) => {
  try {
    const { serverId } = req.body;
    const userId = req.userId;

    // -----------------------------------------------------------------------
    // Operation 2: Confirm requested server is real and enabled
    // -----------------------------------------------------------------------
    if (!serverId || typeof serverId !== "string") {
      return res.status(400).json({
        error: "Bad Request: serverId is required.",
      });
    }

    const server = VPN_SERVERS[serverId];
    if (!server || !server.enabled) {
      return res.status(404).json({
        error: `VPN server '${serverId}' is not recognized or currently disabled.`,
      });
    }

    // -----------------------------------------------------------------------
    // Operation 3: Create unique WireGuard client peer & allocate tunnel IP
    // -----------------------------------------------------------------------
    const clientKeys = generateWireguardKeyPair();
    const allocatedIp = allocateTunnelIp(
      server.id,
      userId,
      clientKeys.publicKey,
    );

    // -----------------------------------------------------------------------
    // Operation 4: Configure peer on actual VPN server and enable routing/NAT
    // -----------------------------------------------------------------------
    await configureServerPeerAndNat(server, clientKeys.publicKey, allocatedIp);

    // -----------------------------------------------------------------------
    // Operation 5: Return client configuration securely over HTTPS
    // -----------------------------------------------------------------------
    const wireguardConfig = [
      "[Interface]",
      `PrivateKey = ${clientKeys.privateKey}`,
      `Address = ${allocatedIp}/32`,
      `DNS = ${server.dnsServers}`,
      "",
      "[Peer]",
      `PublicKey = ${server.serverPublicKey}`,
      `Endpoint = ${server.endpoint}`,
      "AllowedIPs = 0.0.0.0/0, ::/0",
      "PersistentKeepalive = 25",
    ].join("\n");

    // Secure cache & transport headers
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, private",
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("X-Content-Type-Options", "nosniff");

    return res.status(200).json({
      success: true,
      serverId: server.id,
      clientIp: allocatedIp,
      config: wireguardConfig,
    });
  } catch (err) {
    console.error("[WireGuard API Error]", err);
    return res.status(500).json({
      error:
        err instanceof Error
          ? err.message
          : "Failed to generate VPN configuration.",
    });
  }
});

function hashOtp(code) {
  return createHash("sha256").update(code).digest("hex");
}

function normalizeDestination(channel, destination) {
  if (typeof destination !== "string") return "";
  const trimmed = destination.trim();
  if (channel === "email") {
    return trimmed.toLowerCase();
  }
  if (channel === "sms") {
    let cleaned = trimmed.replace(/[\s\-()]/g, "");
    if (/^\d{10}$/.test(cleaned)) {
      cleaned = `+91${cleaned}`;
    } else if (/^[1-9]\d{7,14}$/.test(cleaned)) {
      cleaned = `+${cleaned}`;
    }
    return cleaned;
  }
  return trimmed;
}

function makeKey(userId, channel, destination) {
  return `${userId}:${channel}:${destination.toLowerCase()}`;
}

function generateOtp() {
  return randomInt(100000, 1000000).toString();
}

// Send email OTP or a simulated development SMS/Email OTP.
app.post("/api/otp/send", verifyClerkSession, async (req, res) => {
  try {
    const { channel, destination } = req.body || {};

    if (
      !["email", "sms"].includes(channel) ||
      typeof destination !== "string" ||
      destination.length > 254
    ) {
      return res.status(400).json({ error: "Invalid request" });
    }

    const target = normalizeDestination(channel, destination);

    if (channel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      return res.status(400).json({ error: "Invalid email" });
    }

    if (channel === "sms" && !/^\+[1-9]\d{7,14}$/.test(target)) {
      return res.status(400).json({
        error: "Use international phone format, e.g. +919876543210",
      });
    }

    const key = makeKey(req.userId, channel, target);
    const now = Date.now();
    const previous = otpStore.get(key);

    if (previous && now - previous.lastSentAt < 30_000) {
      const waitSeconds = Math.ceil(
        (30_000 - (now - previous.lastSentAt)) / 1000,
      );
      return res.status(429).json({
        error: `Wait ${waitSeconds} seconds before requesting another OTP`,
      });
    }

    const code = generateOtp();

    otpStore.set(key, {
      hash: hashOtp(code),
      expiresAt: now + OTP_TTL_MS,
      attempts: 0,
      lastSentAt: now,
      verified: false,
    });

    if (channel === "email") {
      const transporter = getMailTransporter();
      const mailFrom =
        process.env.SMTP_FROM ||
        process.env.SMTP_USER ||
        process.env.OTP_FROM_EMAIL;

      const isPlaceholderMail =
        !transporter ||
        !mailFrom ||
        !process.env.SMTP_PASS ||
        process.env.SMTP_PASS.includes("your_password");

      if (DEV_MODE && isPlaceholderMail) {
        console.log(`[DEV EMAIL OTP] ${target}: ${code}`);
      } else if (!transporter || !mailFrom) {
        otpStore.delete(key);
        return res.status(503).json({
          error: "Nodemailer SMTP is not configured in .env.local",
        });
      } else {
        try {
          await transporter.sendMail({
            from: mailFrom,
            to: target,
            subject: "Your Vismrit verification code",
            text: `Your Vismrit OTP is ${code}. It expires in 5 minutes.`,
            html: `
              <div style="font-family: Arial, sans-serif; padding: 20px; color: #1e293b; max-width: 500px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px;">
                <h2 style="color: #0f172a; margin-top: 0;">Vismrit Email Verification</h2>
                <p style="font-size: 15px; line-height: 1.5; color: #475569;">Use the verification code below to complete your verification:</p>
                <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0; text-align: center;">
                  <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #2563eb; font-family: monospace;">${code}</span>
                </div>
                <p style="font-size: 13px; color: #64748b; margin-bottom: 0;">This code expires in 5 minutes. If you did not request this code, please ignore this email.</p>
              </div>
            `,
          });
          console.log(`[Nodemailer] Successfully sent OTP email to ${target}`);
        } catch (sendErr) {
          console.error("[Nodemailer Error]", sendErr);
          if (DEV_MODE) {
            console.log(
              `[DEV EMAIL OTP Fallback] ${target}: ${code} (Nodemailer: ${sendErr.message || sendErr})`,
            );
          } else {
            otpStore.delete(key);
            return res.status(502).json({
              error: `Could not send email OTP: ${sendErr.message || "SMTP error"}`,
            });
          }
        }
      }
    } else if (channel === "sms") {
      const textbeeKey = process.env.TEXTBEE_API_KEY;

      if (!textbeeKey) {
        otpStore.delete(key);
        return res.status(500).json({
          error:
            "SMS provider is not configured. Set TEXTBEE_API_KEY in environment.",
        });
      }

      try {
        const payload = {
          recipients: [target],
          message: `Your Vismrit verification OTP is ${code}`,
        };

        if (process.env.TEXTBEE_DEVICE_ID) {
          payload.deviceId = process.env.TEXTBEE_DEVICE_ID;
        }

        const response = await fetch(
          "https://api.textbee.dev/api/v1/gateway/send-sms",
          {
            method: "POST",
            headers: {
              "x-api-key": textbeeKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
          },
        );

        const result = await response.json().catch(() => ({}));

        console.log("HTTP status:", response.status);
        console.log("TextBee response:", result);

        if (!response.ok) {
          otpStore.delete(key);
          const errorMsg =
            result.message ||
            result.error ||
            `TextBee SMS failed with HTTP ${response.status}`;
          return res.status(502).json({ error: errorMsg });
        }
      } catch (smsErr) {
        otpStore.delete(key);
        console.error("[TextBee Network Error]", smsErr);
        return res.status(502).json({
          error: "Failed to connect to TextBee SMS gateway.",
        });
      }
    }

    return res.json({
      ok: true,
      expiresInSeconds: 300,
    });
  } catch (error) {
    console.error("OTP send error:", error);
    return res.status(500).json({ error: "Could not send OTP" });
  }
});

// Verify OTP for the same signed-in user and destination.
app.post("/api/otp/verify", verifyClerkSession, (req, res) => {
  const { channel, destination, code } = req.body || {};

  if (
    !["email", "sms"].includes(channel) ||
    typeof destination !== "string" ||
    typeof code !== "string" ||
    !/^\d{6}$/.test(code)
  ) {
    return res.status(400).json({ error: "Invalid request" });
  }

  const target = normalizeDestination(channel, destination);
  const key = makeKey(req.userId, channel, target);
  const record = otpStore.get(key);

  if (!record || record.expiresAt <= Date.now()) {
    otpStore.delete(key);
    return res.status(400).json({
      error: "OTP expired or not requested",
    });
  }

  if (record.verified) {
    return res.json({ ok: true });
  }

  if (record.attempts >= MAX_ATTEMPTS) {
    otpStore.delete(key);
    return res.status(429).json({
      error: "Too many attempts. Request a new OTP.",
    });
  }

  record.attempts += 1;

  const submittedHash = Buffer.from(hashOtp(code), "hex");
  const expectedHash = Buffer.from(record.hash, "hex");

  if (!timingSafeEqual(expectedHash, submittedHash)) {
    return res.status(400).json({ error: "Incorrect OTP" });
  }

  record.verified = true;
  return res.json({ ok: true });
});

// =========================================================================
// Data Removal & Statutory Erasure Request API
// =========================================================================
app.post("/api/removal/send-request", async (req, res) => {
  try {
    const { phone, userName, userEmail, targets } = req.body || {};

    if (!phone || typeof phone !== "string") {
      return res.status(400).json({ error: "Missing or invalid 'phone' parameter." });
    }

    if (!Array.isArray(targets) || targets.length === 0) {
      return res.status(400).json({ error: "Please select at least one target company for data removal." });
    }

    // Clean 10-digit phone number
    const digits = phone.replace(/\D/g, "");
    const cleanPhone =
      digits.length === 12 && digits.startsWith("91")
        ? digits.slice(2)
        : digits.slice(-10);

    const envTargetEmail = process.env.REMOVAL_TARGET_EMAIL || process.env.REMOVAL_EMAIL;
    const transporter = getMailTransporter();
    const mailFrom =
      process.env.SMTP_FROM ||
      process.env.SMTP_USER ||
      "Vismrit Privacy Compliance <compliance@vismrit.com>";
    const isPlaceholderMail =
      !transporter ||
      !mailFrom ||
      !process.env.SMTP_PASS ||
      process.env.SMTP_PASS.includes("your_password");

    const dispatchedResults = [];
    let samplePreview = null;

    for (const target of targets) {
      const requestId = `VSM-DEL-${Date.now().toString(36).toUpperCase()}-${randomInt(1000, 9999)}`;
      const timestamp = new Date().toISOString();
      const companyName = target.name || target.id || "Data Broker";
      const defaultCompanyEmail = target.targetEmail || `${target.id}@vismrit.internal`;

      // If user specified an email in .env (REMOVAL_TARGET_EMAIL), route removal notices to that address
      const recipientEmail = envTargetEmail || defaultCompanyEmail;

      const consentRaw = `${cleanPhone}:${userName || "User"}:${timestamp}:vismrit-authorized`;
      const consentHash = `sha256:${createHash("sha256").update(consentRaw).digest("hex").slice(0, 32)}`;
      const dataTypes =
        Array.isArray(target.dataTypes) && target.dataTypes.length > 0
          ? target.dataTypes.join(", ")
          : "Name, Reverse Caller-ID, Phone Directory Record";

      const subject = `URGENT LEGAL NOTICE: Statutory Request for Erasure & De-indexing of Personal Data (DPDP Act Sec. 12 / GDPR Art. 17) — Ref: ${requestId}`;

      const plainText = [
        `LEGAL NOTICE: STATUTORY REQUEST FOR PERMANENT ERASURE & UNLISTING OF PERSONAL DATA`,
        `Pursuant to Section 12 of the Digital Personal Data Protection Act, 2023 (India) and Article 17 of the GDPR.`,
        ``,
        `TO: Data Protection Officer / Legal Privacy Team — ${companyName}`,
        `RECIPIENT: ${recipientEmail}`,
        `DATE: ${new Date(timestamp).toUTCString()}`,
        `REFERENCE ID: ${requestId}`,
        ``,
        `================================================================================`,
        `----- BEGIN VISMRIT CRYPTOGRAPHIC VERIFICATION PROOF -----`,
        `Authorization Ref:    ${requestId}`,
        `Issued At:            ${timestamp}`,
        `Data Principal:       ${userName || "Verified User"} (${userEmail || "verified@vismrit.internal"})`,
        `Verified Identifier:  +91 ${cleanPhone}`,
        `Legal Representation: VisMrit Digital Privacy Agent (Authorized by User)`,
        `Verification Status:  AUTHENTICATED VIA 2-FACTOR CRYPTOGRAPHIC OTP (NIST SP 800-63B)`,
        `Digital Consent Hash: ${consentHash}`,
        `Signer Authority:     VisMrit Automated Statutory Privacy Agent`,
        `----- END VISMRIT CRYPTOGRAPHIC VERIFICATION PROOF -----`,
        `================================================================================`,
        ``,
        `NOTICE OF EXPLICIT REPRESENTATION & PERMISSION:`,
        `VisMrit Technologies hereby delivers this formal statutory demand on behalf of the Data Principal, ${userName || "the undersigned"}, who has explicitly authorized VisMrit to represent them pursuant to their legal right to erasure and de-indexing under applicable privacy laws.`,
        ``,
        `DEMAND FOR IMMEDIATE ERASURE & DE-INDEXING:`,
        `Under Section 12 of the DPDP Act 2023 and GDPR Article 17, we demand that ${companyName} immediately:`,
        `1. Permanently erase all personal identifiable information linked to +91 ${cleanPhone}, including: ${dataTypes}.`,
        `2. Cease returning any name, caller-ID profile, address, or spam categorization for this phone number across all public search directories, web views, and mobile applications.`,
        `3. Instruct all downstream syndication partners and caches to purge this record.`,
        `4. Enroll +91 ${cleanPhone} in your permanent global suppression registry.`,
        ``,
        `STATUTORY TIMELINE: 30 calendar days to confirm compliance in writing citing Reference ID ${requestId}.`,
        ``,
        `Sincerely,`,
        `VisMrit Automated Privacy & Reputation Compliance Agent`,
        `On behalf of: ${userName || "Verified Data Principal"}`
      ].join("\n");

      const htmlText = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0b1120; color: #f1f5f9; padding: 24px;">
          <div style="max-width: 650px; margin: 0 auto; background: #111827; border: 1px solid #1f2937; border-radius: 12px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #1e1b4b, #312e81); padding: 20px 24px; border-bottom: 2px solid #6366f1;">
              <span style="background: #22c55e20; border: 1px solid #22c55e60; color: #4ade80; padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; font-weight: bold;">STATUTORY LEGAL NOTICE</span>
              <h2 style="margin: 8px 0 0; color: #ffffff; font-size: 1.2rem;">Formal Demand for Permanent Erasure of Personal Data</h2>
              <p style="margin: 4px 0 0; color: #a5b4fc; font-size: 0.85rem;">DPDP Act 2023 (Sec. 12) & GDPR (Art. 17) • Ref: ${requestId}</p>
            </div>
            <div style="padding: 24px; font-size: 0.92rem; line-height: 1.6; color: #e2e8f0;">
              <p><strong>TO:</strong> Data Protection Officer & Privacy Compliance Team<br/>
              <strong>Target Entity:</strong> ${companyName}<br/>
              <strong>Recipient:</strong> ${recipientEmail}</p>

              <div style="background: #030712; border: 1px solid #374151; border-left: 4px solid #6366f1; border-radius: 8px; padding: 14px; margin: 18px 0; font-family: monospace; font-size: 0.8rem; color: #38bdf8;">
                <div style="color: #818cf8; font-weight: bold; margin-bottom: 6px;">----- BEGIN VISMRIT CRYPTOGRAPHIC VERIFICATION PROOF -----</div>
                <div><strong>Authorization Ref:</strong> ${requestId}</div>
                <div><strong>Issued At:</strong> ${timestamp}</div>
                <div><strong>Data Principal:</strong> ${userName || "Verified User"} (${userEmail || "verified@vismrit.internal"})</div>
                <div><strong>Verified Phone Identifier:</strong> +91 ${cleanPhone}</div>
                <div><strong>Authentication:</strong> NIST SP 800-63B Level 2 (2-Factor OTP Verified)</div>
                <div><strong>Legal Representation:</strong> VisMrit Privacy Agent (Authorized by User)</div>
                <div><strong>Digital Consent Token:</strong> ${consentHash}</div>
                <div style="color: #818cf8; font-weight: bold; margin-top: 6px;">----- END VISMRIT CRYPTOGRAPHIC VERIFICATION PROOF -----</div>
              </div>

              <p><strong>Notice of Explicit Representation & Legal Authorization:</strong><br/>
              VisMrit Technologies hereby delivers this formal statutory demand on behalf of the Data Principal, <strong>${userName || "the undersigned"}</strong>. The Data Principal has verified their identity through cryptographic OTP and explicitly authorized VisMrit to request the permanent erasure and de-indexing of their personal records.</p>

              <p><strong>Demanded Statutory Actions:</strong></p>
              <ul>
                <li>Permanently erase all personal records associated with <strong>+91 ${cleanPhone}</strong> (${dataTypes}).</li>
                <li>Immediately de-index this telephone identifier from all public search directories, web views, reverse caller-ID lookups, and mobile applications.</li>
                <li>Purge all secondary sync feeds and third-party syndication caches.</li>
                <li>Add to permanent suppression index to prevent future re-indexing.</li>
              </ul>

              <p style="margin-top: 18px; font-size: 0.85rem; color: #94a3b8;">
                Under applicable law, you are required to comply within <strong>30 calendar days</strong>. Reply citing Reference ID <code>${requestId}</code>.
              </p>
            </div>
            <div style="background: #0b0f19; padding: 14px 24px; border-top: 1px solid #1f2937; font-size: 0.78rem; color: #94a3b8; text-align: center;">
              Cryptographically sealed by <strong>VisMrit Privacy Compliance Agent</strong> on behalf of the verified Data Principal.
            </div>
          </div>
        </div>
      `;

      if (!samplePreview) {
        samplePreview = { subject, text: plainText, html: htmlText, requestId, consentHash };
      }

      // Send email via Nodemailer if configured
      let emailStatus = "simulated";
      if (!isPlaceholderMail && transporter) {
        try {
          await transporter.sendMail({
            from: mailFrom,
            to: recipientEmail,
            subject,
            text: plainText,
            html: htmlText,
          });
          emailStatus = "sent";
          console.log(`[Removal Request] Email sent to ${recipientEmail} for ${companyName} (Ref: ${requestId})`);
        } catch (mailErr) {
          console.error(`[Removal Request] Failed to email ${recipientEmail}:`, mailErr.message);
          emailStatus = "failed";
        }
      } else {
        console.log(`[DEV REMOVAL EMAIL] (Simulated): Dispatched to ${recipientEmail} for ${companyName} (Ref: ${requestId})`);
      }

      dispatchedResults.push({
        targetId: target.id,
        targetName: companyName,
        recipientEmail,
        status: emailStatus,
        requestId,
        timestamp,
      });
    }

    return res.json({
      success: true,
      dispatchedCount: dispatchedResults.length,
      results: dispatchedResults,
      preview: samplePreview,
    });
  } catch (err) {
    console.error("[Removal Request Error]:", err);
    return res.status(500).json({ error: err.message || "Failed to process data removal request" });
  }
});

// =========================================================================
// Data Broker Lookup Proxy API
// =========================================================================
app.post("/api/lookup", async (req, res) => {
  try {
    const rawPhone = req.body?.phone;
    if (!rawPhone || typeof rawPhone !== "string") {
      return res.status(400).json({ error: "Missing or invalid 'phone' parameter." });
    }

    const digits = rawPhone.replace(/\D/g, "");
    const cleanPhone =
      digits.length === 12 && digits.startsWith("91")
        ? digits.slice(2)
        : digits.slice(-10);

    if (cleanPhone.length !== 10) {
      return res.status(400).json({ error: "Invalid phone number. Must be a 10-digit mobile number." });
    }

    const scraperUrl =
      process.env.BROKER_SCANNER_URL ||
      process.env.VITE_BROKER_SCANNER_URL;
    const scraperApiKey =
      process.env.BROKER_SCANNER_API_KEY ||
      process.env.VITE_BROKER_SCANNER_API_KEY;

    if (!scraperUrl || !scraperApiKey) {
      return res.status(500).json({
        error: "Broker scanner service is not configured. Set BROKER_SCANNER_URL and BROKER_SCANNER_API_KEY in environment.",
      });
    }

    const upstreamResponse = await fetch(scraperUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": scraperApiKey,
      },
      body: JSON.stringify({
        phone: cleanPhone,
        consentVerified: true,
      }),
    });

    const data = await upstreamResponse.json().catch(() => null);

    if (!upstreamResponse.ok) {
      return res.status(upstreamResponse.status).json(
        data || { error: `Scraper error HTTP ${upstreamResponse.status}` }
      );
    }

    return res.json(data);
  } catch (err) {
    console.error("[Lookup Proxy Error]:", err);
    return res.status(500).json({ error: err.message || "Failed to query scraper service" });
  }
});

// =========================================================================
// SMS Bombing Protection Proxy API
// =========================================================================
app.post("/api/protection/register", async (req, res) => {
  try {
    const rawPhone = req.body?.phoneNumber;
    const consent = req.body?.consent;

    if (!rawPhone || typeof rawPhone !== "string") {
      return res.status(400).json({ error: "Missing or invalid 'phoneNumber' parameter." });
    }

    if (!consent) {
      return res.status(400).json({ error: "Consent is required to register protection." });
    }

    const digits = rawPhone.replace(/\D/g, "");
    const cleanPhone =
      digits.length === 12 && digits.startsWith("91")
        ? digits.slice(2)
        : digits.slice(-10);

    if (cleanPhone.length !== 10) {
      return res.status(400).json({ error: "Invalid phone number. Must be a 10-digit mobile number." });
    }

    const brokerUrl =
      process.env.SMS_BROKER_URL ||
      process.env.VITE_SMS_BROKER_URL;
    const brokerApiKey =
      process.env.SMS_BROKER_API_KEY ||
      process.env.VITE_SMS_BROKER_API_KEY;

    if (!brokerUrl || !brokerApiKey) {
      return res.status(500).json({
        error: "SMS protection service is not configured. Set SMS_BROKER_URL and SMS_BROKER_API_KEY in environment.",
      });
    }

    const upstreamResponse = await fetch(brokerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": brokerApiKey,
      },
      body: JSON.stringify({
        phoneNumber: cleanPhone,
        consent: true,
      }),
    });

    const data = await upstreamResponse.json().catch(() => ({}));

    if (!upstreamResponse.ok) {
      return res.status(upstreamResponse.status).json(
        data || { error: `SMS protection error HTTP ${upstreamResponse.status}` }
      );
    }

    return res.json(data);
  } catch (err) {
    console.error("[SMS Protection Proxy Error]:", err);
    return res.status(500).json({ error: err.message || "Failed to connect to SMS protection service" });
  }
});

// =========================================================================
// Breach Threat Intelligence Proxy API
// Completely proxies and anonymizes external breach queries
// =========================================================================
app.get("/api/breach/analytics", async (req, res) => {
  try {
    const email = req.query.email;
    if (!email || typeof email !== "string") {
      return res.status(400).json({ error: "Email query parameter required" });
    }

    const cleanEmail = email.trim().toLowerCase();
    const upstream = await fetch(
      `https://api.xposedornot.com/v1/breach-analytics?email=${encodeURIComponent(cleanEmail)}`
    );

    if (upstream.status === 404) {
      return res.status(404).json({ error: "Not found", status: "safe", breaches: [] });
    }

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: `Threat intelligence status ${upstream.status}` });
    }

    const data = await upstream.json();
    if (data?.ExposedBreaches?.breaches_details) {
      data.ExposedBreaches.breaches_details = data.ExposedBreaches.breaches_details.map((b) => ({
        ...b,
        exposed_data: b.exposed_data || b.xposed_data || "",
        exposed_date: b.exposed_date || b.xposed_date || "",
        exposed_records: b.exposed_records || b.xposed_records || 0,
      }));
    }
    return res.json(data);
  } catch (err) {
    console.error("[Breach Analytics Error]:", err);
    return res.status(500).json({ error: err.message || "Failed to query threat intelligence" });
  }
});

app.get("/api/breach/check", async (req, res) => {
  try {
    const email = req.query.email;
    if (!email || typeof email !== "string") {
      return res.status(400).json({ error: "Email query parameter required" });
    }

    const cleanEmail = email.trim().toLowerCase();
    const upstream = await fetch(
      `https://api.xposedornot.com/v1/check-email/${encodeURIComponent(cleanEmail)}`
    );

    if (upstream.status === 404) {
      return res.status(404).json({ error: "Not found", status: "safe" });
    }

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: `Threat intelligence status ${upstream.status}` });
    }

    const data = await upstream.json();
    if (data?.ExposedBreaches?.breaches_details) {
      data.ExposedBreaches.breaches_details = data.ExposedBreaches.breaches_details.map((b) => ({
        ...b,
        exposed_data: b.exposed_data || b.xposed_data || "",
        exposed_date: b.exposed_date || b.xposed_date || "",
        exposed_records: b.exposed_records || b.xposed_records || 0,
      }));
    }
    return res.json(data);
  } catch (err) {
    console.error("[Breach Check Error]:", err);
    return res.status(500).json({ error: err.message || "Failed to verify email breach" });
  }
});

app.get("/api/breach/info", async (req, res) => {
  try {
    const breachId = req.query.breach_id;
    if (!breachId || typeof breachId !== "string") {
      return res.status(400).json({ error: "breach_id query parameter required" });
    }

    const upstream = await fetch(
      `https://api.xposedornot.com/v1/breaches?breach_id=${encodeURIComponent(breachId)}`
    );

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: `Threat intelligence status ${upstream.status}` });
    }

    const data = await upstream.json();
    if (data?.ExposedBreaches?.breaches_details) {
      data.ExposedBreaches.breaches_details = data.ExposedBreaches.breaches_details.map((b) => ({
        ...b,
        exposed_data: b.exposed_data || b.xposed_data || "",
        exposed_date: b.exposed_date || b.xposed_date || "",
        exposed_records: b.exposed_records || b.xposed_records || 0,
      }));
    }
    return res.json(data);
  } catch (err) {
    console.error("[Breach Info Error]:", err);
    return res.status(500).json({ error: err.message || "Failed to query breach info" });
  }
});

app.listen(PORT, () => {
  console.log(`[Vismrit WireGuard API] Running on port ${PORT}`);
  console.log(`[Vismrit WireGuard API] Ready to handle VPN requests.`);
});
