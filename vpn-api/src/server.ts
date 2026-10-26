import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import dotenv from "dotenv";
import { generateKeyPairSync } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createClerkClient, verifyToken } from "@clerk/backend";

import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables (supports launching from root or vpn-api/)
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(__dirname, "../../.env.local") });
dotenv.config({ path: path.resolve(__dirname, "../.env.local") });
dotenv.config();

const execFileAsync = promisify(execFile);

const app = express();
const PORT = process.env.PORT || 3001;
const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY;

if (!CLERK_SECRET_KEY) {
  console.warn(
    "[WireGuard VPN API] Warning: CLERK_SECRET_KEY is not configured in environment."
  );
}

const clerkClient = createClerkClient({ secretKey: CLERK_SECRET_KEY });

// CORS Configuration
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
      ].filter(Boolean) as string[];
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  })
);

app.use(express.json());

// =========================================================================
// Server Registry (Operation 2: Real and Enabled Server Definitions)
// =========================================================================
export interface VpnServerConfig {
  id: string;
  name: string;
  location: string;
  enabled: boolean;
  endpoint: string; // Public Host:Port
  serverPublicKey: string; // Server's WireGuard public key (base64)
  subnetCidr: string; // e.g. "10.8.0.0/24"
  ipPrefix: string; // e.g. "10.8.0"
  dnsServers: string;
  interfaceName: string; // wg0
  wanInterface: string; // eth0
}

export const VPN_SERVERS: Record<string, VpnServerConfig> = {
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
export interface PeerAllocation {
  userId: string;
  clientPublicKey: string;
  allocatedIp: string;
  serverId: string;
  createdAt: string;
}

// Track active allocations per server: serverId -> Map(hostSuffix -> PeerAllocation)
const allocatedIpPool = new Map<string, Map<number, PeerAllocation>>();

for (const serverId of Object.keys(VPN_SERVERS)) {
  allocatedIpPool.set(serverId, new Map());
}

/**
 * Operation 3: Generates a standard Curve25519 (X25519) WireGuard keypair.
 * Returns 32-byte raw keys encoded in base64.
 */
export function generateWireguardKeyPair(): {
  privateKey: string;
  publicKey: string;
} {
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
export function allocateTunnelIp(
  serverId: string,
  userId: string,
  clientPublicKey: string
): string {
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
export async function configureServerPeerAndNat(
  server: VpnServerConfig,
  clientPublicKey: string,
  allocatedIp: string
): Promise<void> {
  const tunnelCidr = `${allocatedIp}/32`;
  const isLinux = process.platform === "linux";

  if (!isLinux) {
    // Development fallback (Windows / macOS / Local simulation)
    console.log(
      `[WireGuard Simulation] Added peer on ${server.id} (${server.interfaceName}):`
    );
    console.log(`  -> Peer PublicKey: ${clientPublicKey}`);
    console.log(`  -> AllowedIPs:     ${tunnelCidr}`);
    console.log(
      `  -> NAT Rule:       iptables -t nat -A POSTROUTING -s ${server.subnetCidr} -o ${server.wanInterface} -j MASQUERADE`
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
      "Failed to configure peer on the VPN server network interface."
    );
  }
}

// Extend Request type with authenticated userId
export interface AuthenticatedRequest extends Request {
  userId?: string;
}

// =========================================================================
// Operation 1: Clerk Session Verification Middleware
// =========================================================================
export async function verifyClerkSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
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
app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "healthy", timestamp: new Date().toISOString() });
});

// List all available & enabled VPN servers
app.get("/api/vpn/servers", (_req: Request, res: Response) => {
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
app.post(
  "/api/vpn/config",
  verifyClerkSession,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { serverId } = req.body;
      const userId = req.userId!;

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
      const allocatedIp = allocateTunnelIp(server.id, userId, clientKeys.publicKey);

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
        "no-store, no-cache, must-revalidate, private"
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
  }
);

app.listen(PORT, () => {
  console.log(`[Vismrit WireGuard API] Running on port ${PORT}`);
  console.log(`[Vismrit WireGuard API] Ready to handle VPN requests.`);
});

export default app;
