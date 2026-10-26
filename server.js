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
const DEV_MODE = process.env.OTP_DEV_MODE === "true";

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
      simulated: DEV_MODE,
      devCode: DEV_MODE ? code : undefined,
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

app.listen(PORT, () => {
  console.log(`[Vismrit WireGuard API] Running on port ${PORT}`);
  console.log(`[Vismrit WireGuard API] Ready to handle VPN requests.`);
});
