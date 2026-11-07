const fs = require('fs');
const path = require('path');
const dns = require('dns');
const net = require('net');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

// Secure identifier: only allow alphanumeric, dash, and underscore (1-32 chars)
const SAFE_NAME_REGEX = /^[a-zA-Z0-9_-]{1,32}$/;

// WireGuard Base64 32-byte key check (44 chars ending with '=')
const WG_KEY_REGEX = /^[A-Za-z0-9+/]{42,43}={1,2}$/;

// Endpoint check: host/ip:port
const ENDPOINT_REGEX = /^(\[[0-9a-fA-F:]+\]|[a-zA-Z0-9.-]+):[0-9]{1,5}$/;

class WireGuardManager {
  constructor(configsDir) {
    this.configsDir = configsDir;
    this.wireguardPath = this.resolveWireguardPath();
  }

  resolveWireguardPath() {
    const defaultPaths = [
      process.env.WIREGUARD_PATH,
      'C:\\Program Files\\WireGuard\\wireguard.exe',
      'C:\\Program Files (x86)\\WireGuard\\wireguard.exe',
      'wireguard.exe'
    ].filter(Boolean);

    for (const testPath of defaultPaths) {
      if (fs.existsSync(testPath)) {
        return testPath;
      }
    }
    return 'wireguard.exe';
  }

  isWireguardInstalled() {
    if (fs.existsSync(this.wireguardPath)) return true;
    return false;
  }

  /**
   * Checks if current process possesses elevated Administrator rights.
   */
  async isElevated() {
    try {
      await execFileAsync('fltmc.exe');
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Executes a command on WireGuard. If the app is not running as Administrator,
   * invokes Windows UAC elevation via PowerShell Start-Process -Verb RunAs.
   */
  async runElevatedWireGuard(args) {
    if (!this.isWireguardInstalled()) {
      throw new Error(
        `WireGuard for Windows executable not found at "${this.wireguardPath}". Please install WireGuard from https://www.wireguard.com/install/`
      );
    }

    const elevated = await this.isElevated();

    if (elevated) {
      // Direct execution when already elevated
      const { stdout, stderr } = await execFileAsync(this.wireguardPath, args);
      const output = `${stdout || ''} ${stderr || ''}`.trim();

      // Official wireguard.exe may exit with code 0 while printing errors
      if (output.includes('Error:')) {
        throw new Error(output);
      }
      return output;
    }

    // When not elevated, invoke via Windows UAC (RunAs verb)
    const escapedArgs = args.map((a) => `'${a.replace(/'/g, "''")}'`).join(', ');
    const psScript = `$p = Start-Process -FilePath '${this.wireguardPath}' -ArgumentList @(${escapedArgs}) -Verb RunAs -Wait -PassThru; if ($p) { exit $p.ExitCode } else { exit 1 }`;

    try {
      await execFileAsync('powershell.exe', [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        psScript
      ]);
    } catch (err) {
      const msg = err.message || '';
      if (msg.includes('canceled by the user') || msg.includes('cancelled by the user')) {
        throw new Error('Administrator approval (UAC) is required to manage WireGuard tunnel services.');
      }
      throw new Error(`WireGuard elevation failed: ${msg}`);
    }
  }

  /**
   * Parses a WireGuard .conf file into structured sections and keys.
   */
  parseConfigFile(filePath) {
    try {
      if (!fs.existsSync(filePath)) return null;
      const content = fs.readFileSync(filePath, 'utf8');
      if (!content || !content.trim()) return null;

      const lines = content.split(/\r?\n/).map((l) => l.trim());
      let currentSection = null;
      const config = {
        interface: {},
        peer: {}
      };

      for (const line of lines) {
        if (!line || line.startsWith('#') || line.startsWith(';')) continue;

        if (line.startsWith('[') && line.endsWith(']')) {
          currentSection = line.slice(1, -1).trim().toLowerCase();
          continue;
        }

        if (currentSection && line.includes('=')) {
          const eqIdx = line.indexOf('=');
          const key = line.slice(0, eqIdx).trim().toLowerCase();
          const val = line.slice(eqIdx + 1).trim();

          if (config[currentSection]) {
            config[currentSection][key] = val;
          }
        }
      }

      return config;
    } catch {
      return null;
    }
  }

  /**
   * Validates if a .conf file contains required, well-formed WireGuard directives.
   */
  validateConfigFile(filePath) {
    try {
      const config = this.parseConfigFile(filePath);
      if (!config) return false;

      // Check [Interface] requirements
      const privateKey = config.interface?.privatekey;
      if (!privateKey || !WG_KEY_REGEX.test(privateKey)) {
        return false;
      }

      // Check [Peer] requirements
      const publicKey = config.peer?.publickey;
      if (!publicKey || !WG_KEY_REGEX.test(publicKey)) {
        return false;
      }

      const endpoint = config.peer?.endpoint;
      if (!endpoint || !ENDPOINT_REGEX.test(endpoint)) {
        return false;
      }

      return true;
    } catch (err) {
      console.warn(`Configuration validation failed for ${filePath}:`, err.message);
      return false;
    }
  }

  /**
   * Local server registry: lists only servers for which valid configurations exist.
   */
  async listServers() {
    try {
      if (!fs.existsSync(this.configsDir)) {
        fs.mkdirSync(this.configsDir, { recursive: true });
        return [];
      }

      const files = fs.readdirSync(this.configsDir);
      const validServers = [];

      for (const file of files) {
        if (!file.endsWith('.conf')) continue;

        const id = path.basename(file, '.conf');
        if (!SAFE_NAME_REGEX.test(id)) continue;

        const fullPath = path.join(this.configsDir, file);

        if (this.validateConfigFile(fullPath)) {
          validServers.push({
            id,
            name: id.replace(/[-_]/g, ' ').toUpperCase(),
            filePath: fullPath
          });
        }
      }

      return validServers;
    } catch (err) {
      console.error('Error querying local server registry:', err);
      return [];
    }
  }

  /**
   * Direct Windows Service Controller query for a specific WireGuard tunnel.
   */
  async queryServiceState(tunnelName) {
    if (!tunnelName || !SAFE_NAME_REGEX.test(tunnelName)) return null;

    try {
      const { stdout } = await execFileAsync('sc.exe', ['query', `WireGuardTunnel$${tunnelName}`]);
      return stdout;
    } catch {
      return null;
    }
  }

  async queryServiceIsRunning(tunnelName) {
    const output = await this.queryServiceState(tunnelName);
    return Boolean(output && output.includes('STATE') && output.includes('RUNNING'));
  }

  /**
   * Real status check: queries the actual Windows tunnel/service state.
   */
  async getRealStatus() {
    const servers = await this.listServers();

    // Check if any registered server has its WireGuard tunnel service actively running
    for (const server of servers) {
      const isRunning = await this.queryServiceIsRunning(server.id);
      if (isRunning) {
        return {
          connected: true,
          state: 'CONNECTED',
          serverId: server.id
        };
      }
    }

    // Also scan for any other active WireGuardTunnel service in Windows
    try {
      const { stdout } = await execFileAsync('sc.exe', ['query', 'type=', 'service', 'state=', 'all']);
      const serviceBlocks = stdout.split(/SERVICE_NAME:\s*/);
      for (const block of serviceBlocks) {
        if (block.startsWith('WireGuardTunnel$')) {
          const match = block.match(/^WireGuardTunnel\$([a-zA-Z0-9_-]+)/);
          const isRunning = /STATE\s*:\s*4\s+RUNNING/i.test(block);
          if (match && isRunning) {
            return {
              connected: true,
              state: 'CONNECTED',
              serverId: match[1]
            };
          }
        }
      }
    } catch {
      // Ignore general query failures
    }

    return {
      connected: false,
      state: 'DISCONNECTED',
      serverId: null
    };
  }

  /**
   * Find any WireGuardTunnel services that are left behind in STOPPED state.
   */
  async getOrphanedTunnelServices() {
    try {
      const { stdout } = await execFileAsync('sc.exe', ['query', 'type=', 'service', 'state=', 'all']);
      const serviceBlocks = stdout.split(/SERVICE_NAME:\s*/);
      const stoppedServices = [];
      for (const block of serviceBlocks) {
        if (block.startsWith('WireGuardTunnel$')) {
          const match = block.match(/^WireGuardTunnel\$([a-zA-Z0-9_-]+)/);
          const isStopped = /STATE\s*:\s*1\s+STOPPED/i.test(block);
          if (match && isStopped) {
            stoppedServices.push(match[1]);
          }
        }
      }
      return stoppedServices;
    } catch {
      return [];
    }
  }

  /**
   * Connects to a server: executes WireGuard with proper administrator elevation
   * and verifies the Windows service reaches RUNNING state.
   */
  async connect(serverId) {
    if (!SAFE_NAME_REGEX.test(serverId)) {
      throw new Error(`Invalid server identifier: "${serverId}"`);
    }

    const confPath = path.resolve(this.configsDir, `${serverId}.conf`);
    if (!fs.existsSync(confPath) || !this.validateConfigFile(confPath)) {
      throw new Error(`Valid WireGuard configuration not found for: ${serverId}`);
    }

    // Pre-check: Validate that Endpoint hostname is resolvable before invoking UAC or WireGuard
    const config = this.parseConfigFile(confPath);
    const endpoint = config?.peer?.endpoint;
    if (endpoint) {
      const lastColon = endpoint.lastIndexOf(':');
      const host = (lastColon !== -1 ? endpoint.substring(0, lastColon) : endpoint).replace(/^\[|\]$/g, '').trim();

      if (net.isIP(host) === 0) {
        try {
          await dns.promises.lookup(host);
        } catch (dnsErr) {
          throw new Error(
            `Unable to resolve server address "${host}" (DNS error: ${dnsErr.code || 'ENOTFOUND'}). ` +
            `Please update "configs/${serverId}.conf" with a valid server IP address or an active domain name.`
          );
        }
      }
    }

    // Disconnect any currently running tunnel first
    const current = await this.getRealStatus();
    if (current.connected && current.serverId && current.serverId !== serverId) {
      await this.disconnect(current.serverId);
    }

    // Clean up any lingering stopped tunnel services from previous failed attempts
    const orphanedServices = await this.getOrphanedTunnelServices();
    for (const orphanId of orphanedServices) {
      try {
        await this.runElevatedWireGuard(['/uninstalltunnelservice', orphanId]);
        await new Promise((resolve) => setTimeout(resolve, 300));
      } catch (err) {
        console.warn(`Could not clear orphaned service for ${orphanId}:`, err.message);
      }
    }

    // Ensure any previously existing service for this specific serverId is removed before reinstalling
    const existingService = await this.queryServiceState(serverId);
    if (existingService) {
      try {
        await this.runElevatedWireGuard(['/uninstalltunnelservice', serverId]);
        await new Promise((resolve) => setTimeout(resolve, 500));
      } catch (err) {
        console.warn(`Could not clear previous service for ${serverId}:`, err.message);
      }
    }

    // Run official WireGuard tunnel installer with administrator elevation
    await this.runElevatedWireGuard(['/installtunnelservice', confPath]);

    // Authoritative verification: Poll Windows Service Controller until RUNNING
    const startTime = Date.now();
    let isRunning = false;
    let failureOutput = null;

    while (Date.now() - startTime < 6000) {
      const stateOutput = await this.queryServiceState(serverId);
      if (stateOutput) {
        if (stateOutput.includes('STATE') && stateOutput.includes('RUNNING')) {
          isRunning = true;
          break;
        }
        if (stateOutput.includes('STOPPED')) {
          const match = stateOutput.match(/WIN32_EXIT_CODE\s*:\s*(\d+)/);
          if (match && match[1] !== '0') {
            failureOutput = stateOutput;
            break;
          }
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 300));
    }

    if (!isRunning) {
      // Clean up the failed/stopped service so it doesn't linger in Windows Services
      try {
        await this.runElevatedWireGuard(['/uninstalltunnelservice', serverId]);
      } catch {}

      if (failureOutput) {
        if (failureOutput.includes('11001') || failureOutput.includes('2af9')) {
          throw new Error(
            `WireGuard service failed to start: The endpoint host could not be resolved (Windows DNS error 11001). Please check "configs/${serverId}.conf".`
          );
        }
        throw new Error(`WireGuard service failed to start:\n${failureOutput.trim()}`);
      }

      throw new Error(
        'WireGuard tunnel service was not installed by Windows. Please ensure WireGuard is installed and Administrator permissions are granted.'
      );
    }

    return {
      success: true,
      serverId,
      state: 'CONNECTED'
    };
  }

  /**
   * Disconnects tunnel: uninstalls the Windows service with administrator elevation
   * and verifies service stopped.
   */
  async disconnect(serverId) {
    let target = serverId;
    if (!target) {
      const current = await this.getRealStatus();
      target = current.serverId;
    }

    if (!target) {
      return { success: true, state: 'DISCONNECTED' };
    }

    if (!SAFE_NAME_REGEX.test(target)) {
      throw new Error(`Invalid tunnel name: "${target}"`);
    }

    try {
      await this.runElevatedWireGuard(['/uninstalltunnelservice', target]);
    } catch (err) {
      // If service already ceased, verify below
    }

    // Verify service stopped or uninstalled in Windows
    const startTime = Date.now();
    let stillRunning = true;

    while (Date.now() - startTime < 4000) {
      stillRunning = await this.queryServiceIsRunning(target);
      if (!stillRunning) break;
      await new Promise((resolve) => setTimeout(resolve, 300));
    }

    return {
      success: !stillRunning,
      state: stillRunning ? 'CONNECTED' : 'DISCONNECTED'
    };
  }

  /**
   * Imports or updates a WireGuard configuration file directly from string content.
   */
  async importConfig(serverId, configContent) {
    if (!SAFE_NAME_REGEX.test(serverId)) {
      throw new Error(`Invalid server identifier: "${serverId}"`);
    }

    if (!fs.existsSync(this.configsDir)) {
      fs.mkdirSync(this.configsDir, { recursive: true });
    }

    const confPath = path.resolve(this.configsDir, `${serverId}.conf`);
    fs.writeFileSync(confPath, configContent.trim() + '\n', 'utf8');

    if (!this.validateConfigFile(confPath)) {
      try {
        fs.unlinkSync(confPath);
      } catch {}
      throw new Error(
        `Imported configuration for "${serverId}" is missing required WireGuard keys or endpoint.`
      );
    }

    return {
      success: true,
      serverId,
      filePath: confPath
    };
  }
}

module.exports = WireGuardManager;
