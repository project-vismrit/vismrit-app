import { generateKeyPairSync } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface WireguardKeyPair {
  privateKey: string;
  publicKey: string;
}

/**
 * Generates a standard Curve25519 (X25519) WireGuard keypair.
 * Returns 32-byte raw keys encoded in base64.
 */
export function generateWireguardKeyPair(): WireguardKeyPair {
  try {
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
  } catch (error) {
    console.error("[WireGuard Key Generation Error]", error);
    throw new Error("Failed to generate cryptographic WireGuard keys.");
  }
}

export interface VpnServerConfig {
  id: string;
  name: string;
  location: string;
  enabled: boolean;
  endpoint: string;
  serverPublicKey: string;
  subnetCidr: string;
  ipPrefix: string;
  dnsServers: string;
  interfaceName: string;
  wanInterface: string;
}

/**
 * Configures the peer on the actual VPN server and enables routing/NAT.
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
